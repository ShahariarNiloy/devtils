/**
 * Lab harness: runs the stress plan against a local build and writes one
 * CSV row per run.
 *
 *   pnpm perf:run --tools json-formatter --runs 10 --throttle 1,4
 *
 * See perf/README.md for every flag. Browsers are launched by Playwright
 * with a fresh temporary profile; nothing attaches to an existing Chrome.
 */
import { chromium, type Browser, type CDPSession, type Page } from "playwright";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { CACHE, materialise } from "./inputs";
import { installProbe, type InputMethod, type RunMetrics, type StartSpec } from "./probe";
import { planOrder, REGRESSION_SET, MOST_USED, toolBySlug, TOOLS, type CaseDef, type ToolConfig } from "./tools";

const ROOT = path.resolve(__dirname, "..");

// ─── CLI ────────────────────────────────────────────────────────────────

export interface Options {
  base: string;
  tools: string[];
  kinds: Set<CaseDef["kind"]>;
  only: string[];
  throttles: number[];
  runs: number;
  out: string;
  timeoutMs: number;
  maxSize: number;
  /** Stop a case after this many failed runs in a row (the result is already clear). */
  failFast: number;
  /** For the regression check: only the 1 MB and 10 MB ladder cases (or a tool's first two). */
  regression: boolean;
  /** One run of the first ladder case and the first hard case, to check a config. */
  smoke: boolean;
  headed: boolean;
}

export function parseArgs(argv: string[]): Options {
  const get = (name: string, def: string) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : def;
  };
  const has = (name: string) => argv.includes(`--${name}`);
  const toolsArg = get("tools", "all");
  const regression = has("regression");
  const named: Record<string, string[]> = { all: planOrder().map((t) => t.slug), "most-used": MOST_USED, regression: REGRESSION_SET };
  const tools = named[toolsArg] ?? toolsArg.split(",");
  let defaultThrottle = "1,4";
  if (regression) defaultThrottle = "4";
  else if (has("smoke")) defaultThrottle = "1";
  for (const t of tools) if (!toolBySlug(t)) throw new Error(`Unknown tool "${t}". Known: ${TOOLS.map((x) => x.slug).join(", ")}`);
  return {
    base: get("base", process.env.PERF_BASE_URL ?? "http://localhost:3100"),
    tools: regression && toolsArg === "all" ? REGRESSION_SET : tools,
    kinds: new Set(get("kinds", "size,hard,action").split(",") as CaseDef["kind"][]),
    only: get("cases", "").split(",").filter(Boolean),
    throttles: get("throttle", defaultThrottle).split(",").map(Number),
    runs: Number(get("runs", has("smoke") ? "1" : "10")),
    out: path.resolve(get("out", path.join(ROOT, "results", "raw.csv"))),
    timeoutMs: Number(get("timeout", "60000")),
    maxSize: Number(get("max-size", String(Infinity))),
    failFast: Number(get("fail-fast", "3")),
    regression,
    smoke: has("smoke"),
    headed: has("headed"),
  };
}

// ─── Inputs: generated once, cached on disk, served to the page ─────────

const MIME: Record<string, string> = { ".png": "image/png", ".pdf": "application/pdf", ".json": "application/json", ".jpg": "image/jpeg" };

/** A tiny static server on another port; the page fetches inputs before timing starts. */
export function serveInputs(): Promise<{ url: string; close: () => void }> {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const u = new URL(req.url ?? "/", "http://x");
      const key = path.basename(decodeURIComponent(u.pathname));
      const file = path.join(CACHE, key);
      res.setHeader("Access-Control-Allow-Origin", "*");
      if (!fs.existsSync(file)) {
        res.statusCode = 404;
        res.end();
        return;
      }
      res.setHeader("Content-Type", MIME[path.extname(u.searchParams.get("name") ?? "")] ?? "text/plain; charset=utf-8");
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      resolve({ url: `http://127.0.0.1:${port}`, close: () => server.close() });
    });
  });
}

// ─── CSV ────────────────────────────────────────────────────────────────

export const CSV_COLUMNS = [
  "timestamp",
  "tool",
  "class",
  "case_id",
  "case_label",
  "kind",
  "size_bytes",
  "condition",
  "run",
  "status",
  "detail",
  "time_to_result_ms",
  "longest_freeze_ms",
  "total_blocked_ms",
  "long_tasks",
  "input_delay_ms",
  "interactions",
  "peak_heap_mb",
  "window_ms",
] as const;

export type Row = Record<(typeof CSV_COLUMNS)[number], string | number>;

const csvCell = (v: string | number) => {
  let s = v as string;
  if (typeof v === "number") s = Number.isFinite(v) ? String(Math.round(v * 10) / 10) : "";
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function appendRow(file: string, values: Row) {
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, CSV_COLUMNS.join(",") + "\n");
  }
  fs.appendFileSync(file, CSV_COLUMNS.map((c) => csvCell(values[c])).join(",") + "\n");
}

// ─── One run ────────────────────────────────────────────────────────────

export interface RunResult extends RunMetrics {
  peakHeapMb: number;
}

const withTimeout = <T>(p: Promise<T>, ms: number, what: string): Promise<T> =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`${what}: no response in ${ms} ms`)), ms))]);

async function heapSampler(cdp: CDPSession) {
  let peak = 0;
  let stop = false;
  const loop = (async () => {
    while (!stop) {
      try {
        const { metrics } = await cdp.send("Performance.getMetrics");
        const used = metrics.find((m) => m.name === "JSHeapUsedSize")?.value ?? 0;
        peak = Math.max(peak, used);
      } catch {
        break;
      }
      await new Promise((r) => setTimeout(r, 250));
    }
  })();
  return async () => {
    stop = true;
    await Promise.race([loop, new Promise((r) => setTimeout(r, 1000))]);
    return peak / (1024 * 1024);
  };
}

export async function runOnce(browser: Browser, opts: Options, tool: ToolConfig, c: CaseDef, rate: number, inputsUrl: string): Promise<RunResult> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page: Page = await ctx.newPage();
  let crashed = false;
  page.on("crash", () => (crashed = true));
  // No result within 60 s at full speed (120 s at 4×) counts as a failure: the breaking point.
  // A case can ask for longer (c.timeoutMs), e.g. 100 photos.
  const timeout = Math.max(opts.timeoutMs, c.timeoutMs ?? 0) * Math.min(rate, 2);
  const fail = (status: RunMetrics["status"] | "crash" | "hang", detail: string): RunResult => ({
    status: status as RunMetrics["status"],
    detail,
    timeToResult: NaN,
    longestFreeze: NaN,
    totalBlocked: NaN,
    longTasks: NaN,
    inputDelay: NaN,
    interactions: 0,
    windowMs: NaN,
    peakHeapMb: NaN,
  });
  try {
    // tsx keeps function names with a `__name` helper; give the page a no-op one.
    await page.addInitScript({ content: `var __name = (f) => f; (${installProbe.toString()})();` });
    await page.goto(`${opts.base}/tools/${tool.slug}`, { waitUntil: "load", timeout: 60_000 });
    await page.waitForSelector(tool.ready, { timeout: 30_000, state: "attached" });
    await page.waitForTimeout(400);
    if (tool.prepare) await page.evaluate((code) => window.__perf.exec(code), tool.prepare);
    if (c.prepare) await page.evaluate((code) => window.__perf.exec(code), c.prepare);

    const files = await Promise.all(c.payloads.map((p) => materialise(p)));
    const urls = c.payloads.map((p, i) => ({ url: `${inputsUrl}/${encodeURIComponent(path.basename(files[i]))}?name=${encodeURIComponent(p.name)}`, as: p.as, name: p.name }));
    const ids = await page.evaluate((u) => window.__perf.load(u), urls);

    const resolve = async (inp: InputMethod): Promise<InputMethod> => {
      if (inp.kind !== "auto") return inp;
      return (await page.$(inp.textarea)) ? { kind: "value", selector: inp.textarea, payload: inp.payload } : { kind: "cm", selector: inp.cm, payload: inp.payload };
    };
    const focusFor = async (inp: InputMethod) => {
      if (inp.kind === "cm") {
        await page.focus(inp.selector);
        await page.keyboard.press("Control+A");
      }
    };
    if (c.clearInput) {
      const target = await resolve((c.input ?? tool.input)(ids));
      if (target.kind === "cm") {
        await page.focus(target.selector);
        await page.keyboard.press("Control+A");
        await page.keyboard.press("Delete");
      } else if (target.kind === "value") {
        await page.evaluate((sel) => {
          const el = document.querySelector(sel);
          if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
            Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")?.set?.call(el, "");
            el.dispatchEvent(new Event("input", { bubbles: true }));
          }
        }, target.selector);
      }
      await page.waitForTimeout(800);
    }
    for (const step of (c.setup ?? tool.setup)?.(ids) ?? []) {
      step.input = await resolve(step.input);
      await focusFor(step.input);
      await page.evaluate((s) => window.__perf.start(s), { input: step.input, done: step.done } satisfies StartSpec);
      const sm = await page.evaluate((t) => window.__perf.wait(t, 300), timeout);
      if (sm.status !== "ok") return fail("error", `setup step: ${sm.status} ${sm.detail}`.slice(0, 200));
      await page.waitForTimeout(300);
    }

    const disk = c.diskFiles ? await c.diskFiles() : null;
    const input: InputMethod = disk ? { kind: "external", files: disk.length } : await resolve((c.input ?? tool.input)(ids));
    await focusFor(input);
    // Where to click for input-delay probes: the page title (a click there does nothing).
    const h1 = await page.locator("h1").first().boundingBox();

    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Performance.enable");
    if (rate > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    const stopHeap = await heapSampler(cdp);

    const spec: StartSpec = { input, done: c.done ?? tool.done, signature: c.signature ?? tool.signature, anchor: tool.anchor };
    let finished = false;
    const probes = (async () => {
      if (!h1) return;
      for (const at of [50, 300, 300, 300, 300]) {
        await new Promise((r) => setTimeout(r, at));
        if (finished || crashed) return;
        await page.mouse.click(h1.x + 4, h1.y + h1.height / 2).catch(() => {});
      }
    })();

    let m: RunMetrics;
    try {
      await withTimeout(page.evaluate((s) => window.__perf.start(s), spec), timeout + 30_000, "start");
      if (disk) await page.setInputFiles("#tool-body input[type=file]", disk);
      m = await withTimeout(page.evaluate(([t, q]) => window.__perf.wait(t, q), [timeout, 500] as const), timeout + 30_000, "wait");
    } catch (e) {
      finished = true;
      const peak = await stopHeap().catch(() => NaN);
      if (crashed) return { ...fail("crash", "page crashed (out of memory?)"), peakHeapMb: peak };
      const msg = e instanceof Error ? e.message : String(e);
      return { ...fail(/no response/.test(msg) ? "hang" : "error", msg.slice(0, 200)), peakHeapMb: peak };
    }
    finished = true;
    await probes;
    const peakHeapMb = await stopHeap();
    return { ...m, peakHeapMb };
  } catch (e) {
    if (crashed) return fail("crash", "page crashed (out of memory?)");
    return fail("error", (e instanceof Error ? e.message : String(e)).split("\n")[0].slice(0, 200));
  } finally {
    await ctx.close().catch(() => {});
  }
}

// ─── Main ───────────────────────────────────────────────────────────────

export function casesFor(tool: ToolConfig, opts: Options): CaseDef[] {
  let cases = [...tool.ladder, ...tool.hard].filter((c) => opts.kinds.has(c.kind) && c.size <= opts.maxSize);
  if (opts.only.length) cases = cases.filter((c) => opts.only.includes(c.id));
  if (opts.smoke && !opts.only.length) cases = [tool.ladder[0], tool.hard[0]].filter((c): c is CaseDef => !!c);
  if (opts.regression) {
    const mb = tool.ladder.filter((c) => c.id === "size-1MB" || c.id === "size-10MB");
    cases = mb.length ? mb : tool.ladder.slice(0, 2);
  }
  return cases;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const server = await serveInputs();
  const browser = await chromium.launch({ headless: !opts.headed, args: ["--disable-extensions", "--no-first-run"] });
  const env = {
    date: new Date().toISOString(),
    browser: `Chromium ${browser.version()} (Playwright, fresh temporary profile)`,
    os: `${os.type()} ${os.release()}`,
    cpu: `${os.cpus()[0]?.model ?? "unknown"} × ${os.cpus().length}`,
    memoryGb: Math.round(os.totalmem() / 1024 ** 3),
    base: opts.base,
    viewport: "1440×900",
  };
  fs.mkdirSync(path.dirname(opts.out), { recursive: true });
  fs.writeFileSync(path.join(path.dirname(opts.out), "env.json"), JSON.stringify(env, null, 2) + "\n");
  console.log(`# ${env.browser} on ${env.cpu}, ${env.memoryGb} GB — writing ${path.relative(process.cwd(), opts.out)}`);

  try {
    for (const slug of opts.tools) {
      const tool = toolBySlug(slug);
      if (!tool || tool.live === false) continue;
      for (const rate of opts.throttles) {
        const condition = rate > 1 ? `cpu${rate}x` : "desktop";
        let broken: string | null = null;
        for (const c of casesFor(tool, opts)) {
          if (c.kind === "size" && broken) {
            appendRow(opts.out, row(tool, c, condition, 0, { status: "skipped", detail: `above breaking point (${broken} failed)` }));
            console.log(`  ${slug} ${c.id} ${condition}: skipped (above breaking point)`);
            continue;
          }
          let fails = 0;
          let streak = 0;
          let done = 0;
          for (let run = 1; run <= opts.runs; run++) {
            const r = await runOnce(browser, opts, tool, c, rate, server.url);
            done++;
            appendRow(opts.out, row(tool, c, condition, run, r));
            const ok = r.status === "ok";
            fails += ok ? 0 : 1;
            streak = ok ? 0 : streak + 1;
            console.log(
              `  ${slug} ${c.id} ${condition} #${run}: ${r.status}${r.detail ? ` (${r.detail.slice(0, 80)})` : ""} ttr=${fmt(r.timeToResult)} freeze=${fmt(r.longestFreeze)} blocked=${fmt(r.totalBlocked)} delay=${fmt(r.inputDelay)} heap=${fmt(r.peakHeapMb)}MB`,
            );
            if (streak >= opts.failFast) {
              console.log(`  ${slug} ${c.id} ${condition}: ${streak} failures in a row, stopping this case`);
              break;
            }
          }
          if (c.kind === "size" && fails * 2 >= done) broken = c.label;
        }
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
}

const fmt = (n: number) => (Number.isFinite(n) ? String(Math.round(n)) : "-");

export function row(tool: ToolConfig, c: CaseDef, condition: string, run: number, r: Partial<Omit<RunResult, "status">> & { status: string; detail: string }): Row {
  return {
    timestamp: new Date().toISOString(),
    tool: tool.slug,
    class: tool.cls,
    case_id: c.id,
    case_label: c.label,
    kind: c.kind,
    size_bytes: c.size,
    condition,
    run,
    status: r.status,
    detail: r.detail,
    time_to_result_ms: r.timeToResult ?? NaN,
    longest_freeze_ms: r.longestFreeze ?? NaN,
    total_blocked_ms: r.totalBlocked ?? NaN,
    long_tasks: r.longTasks ?? NaN,
    input_delay_ms: r.inputDelay ?? NaN,
    interactions: r.interactions ?? 0,
    peak_heap_mb: r.peakHeapMb ?? NaN,
    window_ms: r.windowMs ?? NaN,
  };
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
