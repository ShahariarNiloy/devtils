/**
 * Short regression check (the doc's "Regression check"): the top 10 tools
 * at 1 MB and 10 MB with 4× CPU throttle, 10 runs per case. Fails when any
 * case's median gets more than 10% worse, or a case that worked stops
 * working.
 *
 * Two modes:
 *
 *   # CI: two builds served side by side, runs interleaved on one machine
 *   pnpm perf:regress --base-url http://localhost:3101 --head-url http://localhost:3100
 *
 *   # Local: compare one build against an earlier raw CSV from this machine
 *   pnpm perf:regress --head-url http://localhost:3100 --against perf/results/raw.csv
 *
 * Numbers are only comparable on the same machine, so CI always uses the
 * first mode. Writes perf/results/regress.md and exits 1 on a regression.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { appendRow, casesFor, parseArgs, row, runOnce, serveInputs, type RunResult } from "./run";
import { isRegression, median } from "./stats";
import { parseCsv, latest } from "./summarize";
import { REGRESSION_SET, toolBySlug } from "./tools";

const ROOT = path.resolve(__dirname, "..");
const METRICS = [
  ["timeToResult", "time_to_result_ms", "Time to result"],
  ["longestFreeze", "longest_freeze_ms", "Longest freeze"],
  ["totalBlocked", "total_blocked_ms", "Total blocked"],
  ["inputDelay", "input_delay_ms", "Input delay"],
] as const;

interface Sample {
  ok: boolean;
  values: Record<(typeof METRICS)[number][0], number>;
}

function arg(argv: string[], name: string): string | undefined {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
}

async function main() {
  const argv = process.argv.slice(2);
  const headUrl = arg(argv, "head-url") ?? "http://localhost:3100";
  const baseUrl = arg(argv, "base-url");
  const against = arg(argv, "against");
  if (!baseUrl && !against) throw new Error("Give --base-url (CI) or --against <raw.csv> (local).");
  // --cases switches from the regression set's 1 MB / 10 MB rungs to named cases
  // (used for before/after comparisons of a fix); --name names the report.
  const cases = arg(argv, "cases");
  const opts = parseArgs([
    ...(cases ? ["--cases", cases] : ["--regression"]),
    "--tools", arg(argv, "tools") ?? REGRESSION_SET.join(","),
    "--runs", arg(argv, "runs") ?? "10",
    "--throttle", arg(argv, "throttle") ?? "4",
    "--timeout", arg(argv, "timeout") ?? "60000",
  ]);
  const name = arg(argv, "name") ?? "regress";
  const outDir = path.join(ROOT, "results");
  const headCsv = path.join(outDir, `${name}-head.csv`);
  const baseCsv = path.join(outDir, `${name}-base.csv`);
  for (const f of [headCsv, baseCsv]) if (fs.existsSync(f)) fs.rmSync(f);

  const samples = new Map<string, { base: Sample[]; head: Sample[]; label: string; condition: string }>();
  const toSample = (r: RunResult): Sample => ({
    ok: r.status === "ok",
    values: { timeToResult: r.timeToResult, longestFreeze: r.longestFreeze, totalBlocked: r.totalBlocked, inputDelay: r.inputDelay },
  });

  const server = await serveInputs();
  const browser = await chromium.launch({ args: ["--disable-extensions", "--no-first-run"] });
  try {
    for (const slug of opts.tools) {
      const tool = toolBySlug(slug);
      if (!tool || tool.live === false) continue;
      for (const rate of opts.throttles)
      for (const c of casesFor(tool, opts)) {
        const condition = rate > 1 ? `cpu${rate}x` : "desktop";
        const key = `${slug}|${c.id}|${condition}`;
        const entry = { base: [] as Sample[], head: [] as Sample[], label: `${tool.name} · ${c.label} · ${condition}`, condition };
        samples.set(key, entry);
        for (let run = 1; run <= opts.runs; run++) {
          // Alternate which build goes first so drift on the machine hits both equally.
          const sides = (baseUrl ? (run % 2 ? ["base", "head"] : ["head", "base"]) : ["head"]) as ("base" | "head")[];
          for (const side of sides) {
            const url = side === "base" ? (baseUrl as string) : headUrl;
            const r = await runOnce(browser, { ...opts, base: url }, tool, c, rate, server.url);
            appendRow(side === "base" ? baseCsv : headCsv, row(tool, c, condition, run, r));
            entry[side].push(toSample(r));
            console.log(`  ${side} ${slug} ${c.id} ${condition} #${run}: ${r.status} ttr=${Math.round(r.timeToResult)} freeze=${Math.round(r.longestFreeze)}`);
          }
        }
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (!baseUrl && against) {
    // Baseline from an earlier CSV on this machine: the same cases at 4×.
    const rows = latest(against.split(",").flatMap((f) => parseCsv(fs.readFileSync(f, "utf8")))).filter((r) => r.run > 0);
    for (const [key, entry] of samples) {
      const [tool, caseId, condition] = key.split("|");
      entry.base = rows
        .filter((r) => r.tool === tool && r.case_id === caseId && r.condition === condition)
        .map((r) => ({
          ok: r.status === "ok",
          values: { timeToResult: r.time_to_result_ms, longestFreeze: r.longest_freeze_ms, totalBlocked: r.total_blocked_ms, inputDelay: r.input_delay_ms },
        }));
    }
  }

  const lines = cases
    ? [`# Before / after: ${name}`, "", `Base ${baseUrl ?? against} vs head ${headUrl}, ${opts.runs} runs per case, interleaved on one machine. Medians of the runs that worked; a "regression" is a median more than 10% worse.`, ""]
    : ["# Performance regression check", "", `Top ${opts.tools.length} tools at 1 MB and 10 MB, 4× CPU throttle, ${opts.runs} runs per case. A regression is a median more than 10% worse, or a case that stopped working.`, ""];
  lines.push("| Case | Metric | Base median | Head median | Change | Result |", "| --- | --- | --- | --- | --- | --- |");
  let regressions = 0;
  for (const { base, head, label } of samples.values()) {
    if (!base.length) {
      lines.push(`| ${label} | – | no baseline | | | skipped |`);
      continue;
    }
    const baseOk = base.every((s) => s.ok);
    const headOk = head.every((s) => s.ok);
    const okCount = (xs: Sample[]) => `${xs.filter((x) => x.ok).length}/${xs.length} ok`;
    if (baseOk && !headOk) {
      regressions++;
      lines.push(`| ${label} | works | ${okCount(base)} | ${okCount(head)} | | **REGRESSION** |`);
      continue;
    }
    if (!baseOk || !headOk) lines.push(`| ${label} | works | ${okCount(base)} | ${okCount(head)} | | ${headOk ? "fixed" : "still failing"} |`);
    for (const [k, , name] of METRICS) {
      const b = median(base.filter((s) => s.ok).map((s) => s.values[k]));
      const h = median(head.filter((s) => s.ok).map((s) => s.values[k]));
      const bad = isRegression(b, h);
      if (bad) regressions++;
      const change = Number.isFinite(b) && Number.isFinite(h) ? (b === 0 ? (h === 0 ? "0%" : "from 0") : `${h >= b ? "+" : ""}${Math.round(((h - b) / b) * 100)}%`) : "–";
      lines.push(`| ${label} | ${name} | ${Math.round(b)} ms | ${Math.round(h)} ms | ${change} | ${bad ? "**REGRESSION**" : "ok"} |`);
    }
  }
  lines.push("", regressions ? `**${regressions} regression(s).**` : "No regressions.");
  fs.writeFileSync(path.join(outDir, `${name}.md`), lines.join("\n") + "\n");
  console.log(lines.join("\n"));
  // Named cases are before/after reports (exit 0) unless --fail-on-regression asks for a gate (CI).
  const gate = !cases || argv.includes("--fail-on-regression");
  process.exit(regressions && gate ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
