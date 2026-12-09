/**
 * Reads raw run rows and writes:
 *  - perf/results/summary.csv   one row per tool × case × condition (median, p95, pass/fail)
 *  - perf/results/summary.md    the same, readable, plus a per-tool table
 *  - src/lib/perf/benchmarks.json  the compact data the site renders
 *
 *   pnpm perf:summary [--in perf/results/raw.csv]
 *
 * Only the latest run of each (tool, case, condition, run number) counts, so
 * re-running a case after a fix replaces its old numbers.
 */
import fs from "node:fs";
import path from "node:path";
import { barsFor, median, percentile, type Bars } from "./stats";
import { planOrder, toolBySlug, TOOLS, type ToolClass } from "./tools";

const ROOT = path.resolve(__dirname, "..");
const REPO = path.resolve(ROOT, "..");

export interface RawRow {
  timestamp: string;
  tool: string;
  class: ToolClass;
  case_id: string;
  case_label: string;
  kind: "size" | "hard" | "action";
  size_bytes: number;
  condition: string;
  run: number;
  status: string;
  detail: string;
  time_to_result_ms: number;
  longest_freeze_ms: number;
  total_blocked_ms: number;
  long_tasks: number;
  input_delay_ms: number;
  interactions: number;
  peak_heap_mb: number;
  window_ms: number;
}

export function parseCsv(text: string): RawRow[] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      cur.push(cell);
      cell = "";
    } else if (ch === "\n") {
      cur.push(cell);
      rows.push(cur);
      cur = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || cur.length) {
    cur.push(cell);
    rows.push(cur);
  }
  const [head, ...body] = rows;
  const num = new Set(["size_bytes", "run", "time_to_result_ms", "longest_freeze_ms", "total_blocked_ms", "long_tasks", "input_delay_ms", "interactions", "peak_heap_mb", "window_ms"]);
  return body
    .filter((r) => r.length === head.length)
    .map((r) => Object.fromEntries(head.map((h, i) => [h, num.has(h) ? (r[i] === "" ? NaN : Number(r[i])) : r[i]])) as unknown as RawRow);
}

export interface CaseSummary {
  tool: string;
  cls: ToolClass;
  caseId: string;
  label: string;
  kind: RawRow["kind"];
  size: number;
  condition: string;
  runs: number;
  ok: number;
  statuses: string;
  detail: string;
  ttr: { median: number; p95: number };
  freeze: { median: number; p95: number };
  blocked: { median: number; p95: number };
  delay: { median: number; p75: number };
  heap: { median: number; max: number };
  bars: Bars;
  pass: { freeze: boolean; blocked: boolean; ttr: boolean | null; delay: boolean; works: boolean };
  passAll: boolean;
}

/** Keep the latest row per (tool, case, condition, run). */
export function latest(rows: RawRow[]): RawRow[] {
  const m = new Map<string, RawRow>();
  for (const r of rows) {
    const k = `${r.tool}|${r.case_id}|${r.condition}|${r.run}`;
    const prev = m.get(k);
    if (!prev || prev.timestamp <= r.timestamp) m.set(k, r);
  }
  // A re-run with fewer runs (fail-fast) must not leave stale higher-numbered runs behind:
  // drop rows older than the newest batch for the same case.
  const newest = new Map<string, string>();
  for (const r of m.values()) {
    const k = `${r.tool}|${r.case_id}|${r.condition}`;
    if (r.run === 1 || r.run === 0) {
      const prev = newest.get(k);
      if (!prev || prev < r.timestamp) newest.set(k, r.timestamp);
    }
  }
  return [...m.values()].filter((r) => {
    const start = newest.get(`${r.tool}|${r.case_id}|${r.condition}`);
    return !start || r.timestamp >= start;
  });
}

export function summarise(rows: RawRow[]): CaseSummary[] {
  const groups = new Map<string, RawRow[]>();
  for (const r of latest(rows)) {
    const k = `${r.tool}|${r.case_id}|${r.condition}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const out: CaseSummary[] = [];
  for (const rs of groups.values()) {
    const r0 = rs[0];
    const measured = rs.filter((r) => r.run > 0);
    const ok = measured.filter((r) => r.status === "ok");
    const col = (k: keyof RawRow) => ok.map((r) => r[k] as number);
    const bars = barsFor(r0.class, r0.size_bytes, r0.kind);
    const freeze = { median: median(col("longest_freeze_ms")), p95: percentile(col("longest_freeze_ms"), 95) };
    const blocked = { median: median(col("total_blocked_ms")), p95: percentile(col("total_blocked_ms"), 95) };
    const ttr = { median: median(col("time_to_result_ms")), p95: percentile(col("time_to_result_ms"), 95) };
    const delay = { median: median(col("input_delay_ms")), p75: percentile(col("input_delay_ms"), 75) };
    const works = measured.length > 0 && ok.length === measured.length;
    const pass = {
      works,
      freeze: works && freeze.p95 < bars.longestFreeze,
      blocked: works && blocked.p95 < bars.totalBlocked,
      ttr: bars.timeToResult === null ? null : works && ttr.p95 < bars.timeToResult,
      delay: works && delay.p75 < bars.inputDelay,
    };
    const statuses = [...new Set(rs.map((r) => r.status))].join("/");
    out.push({
      tool: r0.tool,
      cls: r0.class,
      caseId: r0.case_id,
      label: r0.case_label,
      kind: r0.kind,
      size: r0.size_bytes,
      condition: r0.condition,
      runs: measured.length,
      ok: ok.length,
      statuses,
      detail: [...new Set(rs.map((r) => r.detail).filter(Boolean))].join("; ").slice(0, 200),
      ttr,
      freeze,
      blocked,
      delay,
      heap: { median: median(col("peak_heap_mb")), max: Math.max(0, ...col("peak_heap_mb").filter(Number.isFinite)) },
      bars,
      pass,
      passAll: pass.works && pass.freeze && pass.blocked && pass.ttr !== false && pass.delay,
    });
  }
  const order = new Map(planOrder().map((t, i) => [t.slug, i]));
  return out.sort(
    (a, b) =>
      (order.get(a.tool) ?? 99) - (order.get(b.tool) ?? 99) ||
      a.condition.localeCompare(b.condition) ||
      (a.kind === b.kind ? 0 : a.kind === "hard" ? 1 : b.kind === "hard" ? -1 : 0) ||
      a.size - b.size,
  );
}

export interface ToolSummary {
  slug: string;
  name: string;
  cls: ToolClass;
  testInput: string;
  topSize: number;
  /** Largest ladder rung where every run worked, per condition. */
  maxOk: Record<string, { label: string; size: number } | null>;
  /** First ladder rung that failed (the breaking point), per condition. */
  breaking: Record<string, { label: string; size: number; why: string } | null>;
  /** Per metric: pass if every measured case passes it (both conditions). */
  metrics: { freeze: boolean | null; blocked: boolean | null; ttr: boolean | null; delay: boolean | null; works: boolean | null };
  /** Passes all five metrics at 1 MB (or its nearest rung) with 4× throttle — the site-wide claim gate. */
  gate1mb: boolean | null;
  cases: number;
  measured: boolean;
}

export function toolSummaries(cases: CaseSummary[]): ToolSummary[] {
  return planOrder()
    .concat(TOOLS.filter((t) => t.live === false))
    .map((t) => {
      const maxOk: ToolSummary["maxOk"] = {};
      const breaking: ToolSummary["breaking"] = {};
      for (const cond of ["desktop", "cpu4x"]) {
        const ladder = cases.filter((c) => c.tool === t.slug && c.condition === cond && c.kind === "size").sort((a, b) => a.size - b.size);
        const firstFail = ladder.find((c) => c.runs > 0 && !c.pass.works);
        const okRungs = ladder.filter((c) => c.pass.works && (!firstFail || c.size < firstFail.size));
        const best = okRungs[okRungs.length - 1];
        maxOk[cond] = best ? { label: best.label, size: best.size } : null;
        breaking[cond] = firstFail ? { label: firstFail.label, size: firstFail.size, why: `${firstFail.statuses}${firstFail.detail ? `: ${firstFail.detail}` : ""}` } : null;
      }
      // Metrics are judged up to the breaking point: a ladder rung at or past it
      // is the breaking point (recorded above), not a failure of the metric.
      const cs = cases.filter((c) => {
        if (c.tool !== t.slug || c.runs === 0) return false;
        const bp = breaking[c.condition];
        return !(c.kind === "size" && bp && c.size >= bp.size);
      });
      const all = (f: (c: CaseSummary) => boolean | null) => {
        if (!cs.length) return null;
        const vals = cs.map(f).filter((v): v is boolean => v !== null);
        return vals.length ? vals.every(Boolean) : null;
      };
      // Gate case: the 1 MB rung at 4× throttle; else the largest rung ≤ 1 MB; else the tool's first case.
      const at4 = cs.filter((c) => c.condition === "cpu4x");
      const gateCase =
        at4.find((c) => c.caseId === "size-1MB") ??
        at4.filter((c) => c.kind !== "hard" && c.size <= 1024 * 1024).sort((a, b) => b.size - a.size)[0] ??
        at4.filter((c) => c.kind !== "hard")[0];
      return {
        slug: t.slug,
        name: t.name,
        cls: t.cls,
        testInput: t.testInput,
        topSize: t.top,
        maxOk,
        breaking,
        metrics: {
          works: all((c) => c.pass.works),
          freeze: all((c) => (c.pass.works ? c.pass.freeze : null)),
          blocked: all((c) => (c.pass.works ? c.pass.blocked : null)),
          ttr: all((c) => (c.pass.works ? c.pass.ttr : null)),
          delay: all((c) => (c.pass.works ? c.pass.delay : null)),
        },
        gate1mb: gateCase ? gateCase.passAll : null,
        cases: cs.length,
        measured: cs.length > 0,
      };
    });
}

// ─── Output ─────────────────────────────────────────────────────────────

const r0 = (n: number) => (Number.isFinite(n) ? String(Math.round(n)) : "–");
const yn = (b: boolean | null) => (b === null ? "–" : b ? "pass" : "FAIL");

function toCsv(cases: CaseSummary[]): string {
  const head = "tool,class,case_id,case_label,kind,size_bytes,condition,runs,ok,statuses,ttr_median_ms,ttr_p95_ms,freeze_median_ms,freeze_p95_ms,blocked_median_ms,blocked_p95_ms,delay_median_ms,delay_p75_ms,heap_median_mb,heap_max_mb,bar_freeze_ms,bar_blocked_ms,bar_ttr_ms,bar_delay_p75_ms,pass_works,pass_freeze,pass_blocked,pass_ttr,pass_delay,pass_all,detail";
  const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = cases.map((c) =>
    [
      c.tool, c.cls, c.caseId, q(c.label), c.kind, c.size, c.condition, c.runs, c.ok, c.statuses,
      r0(c.ttr.median), r0(c.ttr.p95), r0(c.freeze.median), r0(c.freeze.p95), r0(c.blocked.median), r0(c.blocked.p95),
      r0(c.delay.median), r0(c.delay.p75), r0(c.heap.median), r0(c.heap.max),
      c.bars.longestFreeze, c.bars.totalBlocked, c.bars.timeToResult ?? "", c.bars.inputDelay,
      c.pass.works, c.pass.freeze, c.pass.blocked, c.pass.ttr ?? "", c.pass.delay, c.passAll, q(c.detail),
    ].join(","),
  );
  return [head, ...lines].join("\n") + "\n";
}

function toMarkdown(cases: CaseSummary[], tools: ToolSummary[], env: Record<string, unknown>): string {
  const L: string[] = [];
  L.push("# Benchmark summary", "");
  L.push(`Generated ${new Date().toISOString().slice(0, 10)} from \`perf/results/raw.csv\`. ${env.browser ?? ""} on ${env.cpu ?? ""}, ${env.memoryGb ?? "?"} GB, ${env.os ?? ""}.`, "");
  L.push("Median and 95th percentile of the runs that worked; input delay is the 75th percentile. A case passes a metric when its p95 (p75 for input delay) is under the class bar. `cpu4x` is Chrome's 4× CPU throttle.", "");
  L.push("## Tools", "");
  L.push("| Tool | Class | Works | Longest freeze | Total blocked | Time to result | Input delay | Largest size that worked (desktop / 4×) | Breaking point |");
  L.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const t of tools) {
    if (!t.measured) {
      L.push(`| ${t.name} | ${t.cls} | not measured | | | | | | |`);
      continue;
    }
    const bp = t.breaking.desktop ?? t.breaking.cpu4x;
    L.push(
      `| ${t.name} | ${t.cls} | ${yn(t.metrics.works)} | ${yn(t.metrics.freeze)} | ${yn(t.metrics.blocked)} | ${yn(t.metrics.ttr)} | ${yn(t.metrics.delay)} | ${t.maxOk.desktop?.label ?? "–"} / ${t.maxOk.cpu4x?.label ?? "–"} | ${bp ? `${bp.label} (${bp.why.slice(0, 60)})` : "none up to top size"} |`,
    );
  }
  L.push("", "## Cases", "");
  L.push("| Tool | Case | Condition | Runs ok | Time to result p50 / p95 | Longest freeze p50 / p95 | Total blocked p50 / p95 | Input delay p75 | Heap MB | Pass |");
  L.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const c of cases) {
    const fails = [!c.pass.works && "works", c.pass.works && !c.pass.freeze && "freeze", c.pass.works && !c.pass.blocked && "blocked", c.pass.ttr === false && "ttr", c.pass.works && !c.pass.delay && "delay"].filter(Boolean);
    L.push(
      `| ${c.tool} | ${c.label} | ${c.condition} | ${c.ok}/${c.runs}${c.statuses !== "ok" ? ` (${c.statuses})` : ""} | ${r0(c.ttr.median)} / ${r0(c.ttr.p95)} | ${r0(c.freeze.median)} / ${r0(c.freeze.p95)} | ${r0(c.blocked.median)} / ${r0(c.blocked.p95)} | ${r0(c.delay.p75)} | ${r0(c.heap.median)} | ${c.runs === 0 ? "skipped" : fails.length ? `FAIL: ${fails.join(", ")}` : "pass"} |`,
    );
  }
  return L.join("\n") + "\n";
}

/** The compact, site-facing shape (src/lib/perf/benchmarks.json). */
export interface BenchmarksJson {
  generated: string;
  env: Record<string, unknown>;
  method: string;
  gate: { measured: number; passing: number; live: number };
  tools: {
    slug: string;
    name: string;
    cls: ToolClass;
    testInput: string;
    maxOk: ToolSummary["maxOk"];
    breaking: ToolSummary["breaking"];
    metrics: ToolSummary["metrics"];
    gate1mb: boolean | null;
    cases: {
      id: string;
      label: string;
      kind: string;
      size: number;
      condition: string;
      runs: number;
      ok: number;
      ttr: number[];
      freeze: number[];
      blocked: number[];
      delayP75: number;
      passAll: boolean;
      /**
       * Set when some runs didn't work: "refused" when the tool turned the input
       * away on purpose with a message (rejected, or a parse/limit error),
       * "failed" for a crash, hang or timeout; with the first reason seen.
       */
      outcome?: { kind: "refused" | "failed"; why: string };
    }[];
  }[];
}

/** How a case's failing runs ended, for the site (deliberate refusal vs failure). */
function outcomeOf(c: CaseSummary): { kind: "refused" | "failed"; why: string } | undefined {
  if (c.ok === c.runs) return undefined;
  const statuses = c.statuses.split("/").filter((s) => s !== "ok");
  // An "error" from the browser dying (Playwright: "Target page, context or browser has been
  // closed") is a failure too; only the tool's own message is a refusal.
  const browserDied = /has been closed|page crashed|out of memory/i.test(c.detail);
  const failed = browserDied || statuses.some((s) => s === "crash" || s === "hang" || s === "timeout");
  return { kind: failed ? "failed" : "refused", why: c.detail.split("; ")[0] ?? "" };
}

function toJson(cases: CaseSummary[], tools: ToolSummary[], env: Record<string, unknown>): BenchmarksJson {
  const round = (n: number) => (Number.isFinite(n) ? Math.round(n) : -1);
  const measured = tools.filter((t) => t.gate1mb !== null);
  return {
    // The date the runs were measured (from env.json), not the date of this summary.
    generated: typeof env.date === "string" ? env.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
    env,
    method:
      "Playwright drives a local production build in headless Chromium with a fresh profile per run. Inputs are generated deterministically and fetched before timing starts. Freezes are long tasks (PerformanceObserver), time to result runs from setting the input to the first painted frame showing the output, and input delay is the Event Timing duration of clicks sent while the job runs. 10 runs per case, with and without Chrome's 4× CPU throttle.",
    gate: { measured: measured.length, passing: measured.filter((t) => t.gate1mb).length, live: tools.filter((t) => toolBySlug(t.slug)?.live !== false).length },
    tools: tools.map((t) => ({
      slug: t.slug,
      name: t.name,
      cls: t.cls,
      testInput: t.testInput,
      maxOk: t.maxOk,
      breaking: t.breaking,
      metrics: t.metrics,
      gate1mb: t.gate1mb,
      cases: cases
        .filter((c) => c.tool === t.slug && c.runs > 0)
        .map((c) => ({
          id: c.caseId,
          label: c.label,
          kind: c.kind,
          size: c.size,
          condition: c.condition,
          runs: c.runs,
          ok: c.ok,
          ttr: [round(c.ttr.median), round(c.ttr.p95)],
          freeze: [round(c.freeze.median), round(c.freeze.p95)],
          blocked: [round(c.blocked.median), round(c.blocked.p95)],
          delayP75: round(c.delay.p75),
          passAll: c.passAll,
          ...(outcomeOf(c) ? { outcome: outcomeOf(c) } : {}),
        })),
    })),
  };
}

function main() {
  const argv = process.argv.slice(2);
  const i = argv.indexOf("--in");
  const inputs = i >= 0 ? argv[i + 1].split(",") : [path.join(ROOT, "results", "raw.csv")];
  const rows = inputs.flatMap((f) => parseCsv(fs.readFileSync(f, "utf8")));
  // Summary files go to --out (default perf/results). The machine details come from
  // the env.json beside the inputs (written by that run), else perf/results/env.json.
  const o = argv.indexOf("--out");
  const outDir = o >= 0 ? path.resolve(argv[o + 1]) : path.join(ROOT, "results");
  const besideInputs = path.join(path.dirname(path.resolve(inputs[0])), "env.json");
  const envFile = fs.existsSync(besideInputs) ? besideInputs : path.join(ROOT, "results", "env.json");
  const env = fs.existsSync(envFile) ? (JSON.parse(fs.readFileSync(envFile, "utf8")) as Record<string, unknown>) : {};
  const cases = summarise(rows);
  const tools = toolSummaries(cases);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "summary.csv"), toCsv(cases));
  fs.writeFileSync(path.join(outDir, "summary.md"), toMarkdown(cases, tools, env));
  const json = toJson(cases, tools, env);
  fs.mkdirSync(path.join(REPO, "src", "lib", "perf"), { recursive: true });
  fs.writeFileSync(path.join(REPO, "src", "lib", "perf", "benchmarks.json"), JSON.stringify(json) + "\n");
  console.log(`${cases.length} cases, ${tools.filter((t) => t.measured).length} tools measured. Gate (all five metrics at 1 MB, 4×): ${json.gate.passing}/${json.gate.measured} measured tools.`);
  console.log(`Wrote ${path.relative(REPO, outDir)}/summary.{csv,md} and src/lib/perf/benchmarks.json`);
}

if (require.main === module) main();
