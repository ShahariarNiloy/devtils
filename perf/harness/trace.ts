/**
 * Record a Chrome performance trace for one case and summarise its long
 * tasks: what ran inside each (scripting, layout, style, paint, GC) and the
 * JS functions with the most self time. This is how a failing case's cause
 * is confirmed before a fix (the doc's step "record a performance trace,
 * find the cause").
 *
 *   pnpm perf:trace --tool json-formatter --case size-49.9MB [--throttle 4] [--base URL]
 *
 * Writes perf/traces/<tool>--<case>--<condition>.json (open it in the
 * DevTools Performance panel) and prints the summary.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { installProbe, type StartSpec } from "./probe";
import { serveInputs } from "./run";
import { toolBySlug } from "./tools";

const ROOT = path.resolve(__dirname, "..");

interface TraceEvent {
  name: string;
  ph: string;
  ts: number;
  dur?: number;
  pid: number;
  tid: number;
  cat?: string;
  args?: { name?: string; data?: Record<string, unknown> };
  id?: string;
}

interface ProfileNode {
  id: number;
  callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number };
  parent?: number;
}

function arg(argv: string[], name: string, def?: string): string | undefined {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : def;
}

/**
 * Busy time per thread from the input mark onwards, and the split the
 * formatter work needs: when the worker's last task ended (≈ the result
 * arriving) and how much main-thread work came after it.
 */
export function threadSplit(events: TraceEvent[]): string {
  const inputSet = events.find((e) => e.name === "perf:input-set")?.ts;
  if (inputSet === undefined) return "No input mark in the trace.";
  const names = new Map<string, string>();
  for (const e of events) if (e.name === "thread_name" && e.args?.name) names.set(`${e.pid}:${e.tid}`, e.args.name);
  const tasks = events.filter((e) => e.ph === "X" && (e.name === "RunTask" || e.name === "ThreadControllerImpl::RunTask") && e.ts >= inputSet && (e.dur ?? 0) > 0);
  const byThread = new Map<string, TraceEvent[]>();
  for (const t of tasks) {
    const k = `${t.pid}:${t.tid}`;
    byThread.set(k, [...(byThread.get(k) ?? []), t]);
  }
  const ms = (us: number) => `${Math.round(us / 1000)} ms`;
  const out = ["Busy time per thread after the input (tasks ≥ 1 ms):"];
  let workerEnd = 0;
  let workerBusy = 0;
  let mainKey = "";
  for (const [k, ts] of byThread) {
    const name = names.get(k) ?? k;
    const real = ts.filter((t) => (t.dur ?? 0) >= 1000);
    if (!real.length) continue;
    // Union of intervals: Chrome nests RunTask events, so a plain sum double-counts.
    const iv = real.map((t) => [t.ts, t.ts + (t.dur ?? 0)] as [number, number]).sort((a, b) => a[0] - b[0]);
    let busy = 0;
    let cur: [number, number] | null = null;
    for (const [a, b] of iv) {
      if (!cur || a > cur[1]) {
        if (cur) busy += cur[1] - cur[0];
        cur = [a, b];
      } else cur[1] = Math.max(cur[1], b);
    }
    if (cur) busy += cur[1] - cur[0];
    const first = Math.min(...real.map((t) => t.ts));
    const last = Math.max(...real.map((t) => t.ts + (t.dur ?? 0)));
    out.push(`  ${name}: ${ms(busy)} busy, from +${ms(first - inputSet)} to +${ms(last - inputSet)}`);
    if (/DedicatedWorker/.test(name) && busy > workerBusy) {
      workerBusy = busy;
      workerEnd = last;
    }
    if (name === "CrRendererMain" && real.length > (byThread.get(mainKey)?.length ?? 0)) mainKey = k;
  }
  if (workerEnd && mainKey) {
    const main = (byThread.get(mainKey) ?? []).filter((t) => (t.dur ?? 0) >= 1000);
    const before = main.filter((t) => t.ts + (t.dur ?? 0) <= workerEnd);
    const after = main.filter((t) => t.ts >= workerEnd - 1000);
    // Main-thread top-level tasks only (ThreadControllerImpl::RunTask wraps RunTask).
    const top = (xs: TraceEvent[]) => xs.filter((t) => !xs.some((o) => o !== t && o.ts <= t.ts && o.ts + (o.dur ?? 0) >= t.ts + (t.dur ?? 0) && (o.dur ?? 0) > (t.dur ?? 0)));
    const sum = (xs: TraceEvent[]) => top(xs).reduce((n, t) => n + (t.dur ?? 0), 0);
    const longestAfter = Math.max(0, ...after.map((t) => t.dur ?? 0));
    out.push(
      `Worker (busiest): ${ms(workerBusy)} of work, last task ends at +${ms(workerEnd - inputSet)}.`,
      `Main thread before the result: ${ms(sum(before))}. After the result: ${ms(sum(after))} (longest task ${ms(longestAfter)}).`,
    );
  }
  return out.join("\n");
}

export function summariseTrace(events: TraceEvent[], from = 0): string {
  const mainThread = events.find((e) => e.name === "thread_name" && e.args?.name === "CrRendererMain" && events.some((x) => x.pid === e.pid && x.name === "RunTask" && (x.dur ?? 0) > 50_000));
  if (!mainThread) return "No renderer main thread with long tasks found.";
  const { pid, tid } = mainThread;
  const onMain = events.filter((e) => e.pid === pid && e.tid === tid && e.ph === "X");
  const tasks = onMain.filter((e) => e.name === "RunTask" && (e.dur ?? 0) >= 50_000 && e.ts >= from).sort((a, b) => (b.dur ?? 0) - (a.dur ?? 0));

  // CPU profile samples (ProfileChunk events) → node id per sample time.
  const nodes = new Map<number, ProfileNode>();
  const samples: { ts: number; node: number }[] = [];
  let t = 0;
  // Only the main thread's profile: worker threads have their own, whose
  // samples would otherwise be charged to main-thread tasks.
  const mainProfiles = new Set(events.filter((x) => x.name === "Profile" && x.pid === pid && x.tid === tid).map((x) => x.id));
  for (const e of events.filter((x) => x.pid === pid && (x.name === "Profile" || x.name === "ProfileChunk") && mainProfiles.has(x.id))) {
    const data = e.args?.data as { startTime?: number; cpuProfile?: { nodes?: ProfileNode[]; samples?: number[] }; timeDeltas?: number[] } | undefined;
    if (!data) continue;
    if (e.name === "Profile" && typeof data.startTime === "number") t = data.startTime;
    for (const n of data.cpuProfile?.nodes ?? []) nodes.set(n.id, n);
    const s = data.cpuProfile?.samples ?? [];
    const d = data.timeDeltas ?? [];
    for (let i = 0; i < s.length; i++) {
      t += d[i] ?? 0;
      samples.push({ ts: t, node: s[i] });
    }
  }

  const inputSet = events.find((e) => e.name === "perf:input-set")?.ts;
  const out: string[] = [`${tasks.length} long task(s) ≥ 50 ms on the main thread.`];
  for (const task of tasks.slice(0, 5)) {
    const start = task.ts;
    const end = task.ts + (task.dur ?? 0);
    out.push("", `■ ${Math.round((task.dur ?? 0) / 1000)} ms task at ${inputSet ? `${Math.round((task.ts - inputSet) / 1000)} ms after input` : "?"}`);
    // Inclusive time by event kind (direct and nested) inside the task.
    const kinds = new Map<string, number>();
    for (const e of onMain) {
      if (e.ts < start || e.ts >= end || e === task) continue;
      const k = e.name;
      if (!["FunctionCall", "EvaluateScript", "v8.compile", "Layout", "UpdateLayoutTree", "Paint", "PrePaint", "Layerize", "MajorGC", "MinorGC", "V8.GC_SCAVENGER", "ParseHTML", "HitTest", "TimerFire", "EventDispatch", "FireAnimationFrame", "XHRReadyStateChange", "v8.run", "BlinkGC.AtomicPhase", "V8.GCCompactor", "V8.GCFinalizeMC"].includes(k)) continue;
      kinds.set(k, (kinds.get(k) ?? 0) + (e.dur ?? 0));
    }
    out.push(
      "  events (inclusive): " +
        [...kinds.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([k, v]) => `${k} ${Math.round(v / 1000)}ms`)
          .join(", "),
    );
    // Self time by JS function from samples inside the task.
    const self = new Map<string, number>();
    const inTask = samples.filter((s) => s.ts >= start && s.ts < end);
    for (let i = 0; i < inTask.length; i++) {
      const n = nodes.get(inTask[i].node);
      if (!n) continue;
      const dt = (inTask[i + 1]?.ts ?? end) - inTask[i].ts;
      const f = n.callFrame;
      const file = f.url ? f.url.split("/").pop()?.split("?")[0] : "";
      const key = `${f.functionName || "(anonymous)"} ${file ? `${file}:${f.lineNumber + 1}` : ""}`.trim();
      self.set(key, (self.get(key) ?? 0) + dt);
    }
    const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (top.length) out.push("  JS self time:", ...top.map(([k, v]) => `    ${Math.round(v / 1000)} ms  ${k}`));
  }
  return out.join("\n");
}

async function main() {
  const argv = process.argv.slice(2);
  const slug = arg(argv, "tool");
  const caseId = arg(argv, "case");
  const base = arg(argv, "base", process.env.PERF_BASE_URL ?? "http://localhost:3100") as string;
  const rate = Number(arg(argv, "throttle", "1"));
  const tool = slug ? toolBySlug(slug) : undefined;
  if (!tool) throw new Error("--tool <slug> required");
  const c = [...tool.ladder, ...tool.hard].find((x) => x.id === caseId);
  if (!c) throw new Error(`--case must be one of: ${[...tool.ladder, ...tool.hard].map((x) => x.id).join(", ")}`);

  const server = await serveInputs();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript({ content: `var __name = (f) => f; (${installProbe.toString()})();` });
  await page.goto(`${base}/tools/${tool.slug}`, { waitUntil: "load" });
  await page.waitForSelector(tool.ready, { state: "attached" });
  await page.waitForTimeout(400);
  if (tool.prepare) await page.evaluate((code) => window.__perf.exec(code), tool.prepare);
  if (c.prepare) await page.evaluate((code) => window.__perf.exec(code), c.prepare);
  const { materialiseAll } = await import("./inputs");
  const files = await materialiseAll(c.payloads);
  const urls = c.payloads.map((p, i) => ({ url: `${server.url}/${encodeURIComponent(path.basename(files[i]))}?name=${encodeURIComponent(p.name)}`, as: p.as, name: p.name }));
  const ids = await page.evaluate((u) => window.__perf.load(u), urls);
  for (const step of (c.setup ?? tool.setup)?.(ids) ?? []) {
    if (step.input.kind === "cm") {
      await page.focus(step.input.selector);
      await page.keyboard.press("Control+A");
    }
    await page.evaluate((s) => window.__perf.start(s), { input: step.input, done: step.done } satisfies StartSpec);
    await page.evaluate(() => window.__perf.wait(120_000, 300));
  }
  let input = (c.input ?? tool.input)(ids);
  if (input.kind === "auto") input = (await page.$(input.textarea)) ? { kind: "value", selector: input.textarea, payload: input.payload } : { kind: "cm", selector: input.cm, payload: input.payload };
  if (input.kind === "cm") {
    await page.focus(input.selector);
    await page.keyboard.press("Control+A");
  }
  const cdp = await ctx.newCDPSession(page);
  if (rate > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate });

  await browser.startTracing(page, {
    categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "v8.execute", "disabled-by-default-v8.cpu_profiler", "v8", "blink.user_timing", "toplevel", "disabled-by-default-devtools.timeline.frame"],
  });
  await page.evaluate((s) => window.__perf.start(s), { input, done: c.done ?? tool.done, signature: c.signature ?? tool.signature, anchor: tool.anchor } satisfies StartSpec);
  const m = await page.evaluate(([t, q]) => window.__perf.wait(t, q), [120_000 * rate, 500] as const);
  const buf = await browser.stopTracing();
  await browser.close();
  server.close();

  fs.mkdirSync(path.join(ROOT, "traces"), { recursive: true });
  const file = path.join(ROOT, "traces", `${tool.slug}--${c.id}--${rate > 1 ? `cpu${rate}x` : "desktop"}.json`);
  fs.writeFileSync(file, buf);
  const events = (JSON.parse(buf.toString()) as { traceEvents: TraceEvent[] }).traceEvents;
  console.log(`${tool.slug} · ${c.label} · ${rate > 1 ? `${rate}× throttle` : "desktop"}: ${m.status} ttr=${Math.round(m.timeToResult)} ms, longest freeze ${Math.round(m.longestFreeze)} ms, total blocked ${Math.round(m.totalBlocked)} ms`);
  console.log(threadSplit(events));
  console.log(summariseTrace(events));
  console.log(`\nTrace: ${path.relative(process.cwd(), file)}`);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
