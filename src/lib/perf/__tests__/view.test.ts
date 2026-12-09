/**
 * Plain-language views of the benchmark results (/benchmarks).
 * Run: npx tsx src/lib/perf/__tests__/view.test.ts
 */

/* eslint-disable no-console */

import type { BenchCase, BenchTool } from "../results";
import { BENCHMARKS } from "../results";
import { duration, failsAt, failureText, tidyMessage, jobsFor, keyJobsFor, largestFor, limitsFor, overview, parseLimit, scaleFor, shownCases, tierFor, typicalCaseId, typicalFor } from "../view";

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, hint?: string) {
  if (ok) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.error(`  ✗ ${name}`);
    if (hint) console.error(`      ${hint}`);
  }
}

const c = (o: Partial<BenchCase> & Pick<BenchCase, "id" | "size">): BenchCase => ({
  label: o.id,
  kind: "size",
  condition: "desktop",
  runs: 10,
  ok: 10,
  ttr: [100, 120],
  freeze: [0, 0],
  blocked: [0, 0],
  delayP75: 30,
  passAll: true,
  ...o,
});
const tool = (cases: BenchCase[], extra: Partial<BenchTool> = {}): BenchTool => ({
  slug: "t",
  name: "T",
  cls: "A",
  testInput: "Records",
  maxOk: {},
  breaking: {},
  metrics: { works: true, freeze: true, blocked: true, ttr: true, delay: true },
  gate1mb: true,
  cases,
  ...extra,
});

console.log("tiers and durations");
check("99 ms is instant", tierFor(99) === "instant");
check("100 ms is fast", tierFor(100) === "fast");
check("999 ms is fast, 1 s is a few seconds", tierFor(999) === "fast" && tierFor(1000) === "moment");
check("5 s is slow", tierFor(5000) === "slow");
check("no result (-1) is none", tierFor(-1) === "none" && tierFor(undefined) === "none");
check("durations read plainly", duration(42) === "42 ms" && duration(1640) === "1.6 s" && duration(18_117) === "18 s" && duration(-1) === "–");

console.log("typical job");
const text = tool([c({ id: "size-1KB", size: 1024 }), c({ id: "size-1MB", size: 1 << 20, ttr: [210, 300] }), c({ id: "size-1MB", size: 1 << 20, condition: "cpu4x", ttr: [700, 900] })]);
check("text tools are judged at 1 MB", typicalCaseId(text) === "size-1MB");
const ty = typicalFor(text);
check("full speed and slowed times both read", ty?.ms === 210 && ty?.slowMs === 700 && ty?.tier === "fast", JSON.stringify(ty));
const files = tool([c({ id: "photos-10", size: 10 }), c({ id: "photos-1", size: 1 }), c({ id: "mp-50", size: 50, kind: "hard" })], { cls: "B" });
check("file tools use their smallest size case", typicalCaseId(files) === "photos-1");
const form = tool([c({ id: "generate", size: 0, kind: "action" })], { cls: "C" });
check("forms use their action", typicalCaseId(form) === "generate");
const frozen = tool([c({ id: "size-1MB", size: 1 << 20, freeze: [450, 600] })]);
check("a long freeze is reported, a short one isn't", typicalFor(frozen)?.freezeMs === 450 && typicalFor(text)?.freezeMs === undefined);

console.log("limits: refused on purpose vs failed");
check("limits are read from the tool's messages", parseLimit("File too large — maximum 50 MB This file is 100.0 MB.")?.label === "50 MB" && parseLimit("1 file skipped — exceeds 50.0 MB limit")?.bytes === 50 * 1024 ** 2 && parseLimit("Parse error") === null);
const refused = { kind: "refused" as const, why: "File too large — maximum 50 MB This file is 100.0 MB." };
const capped = tool([
  c({ id: "size-10MB", size: 10 * 1024 ** 2, label: "10 MB" }),
  c({ id: "size-49.9MB", size: 49.9 * 1024 ** 2, label: "49.9 MB" }),
  c({ id: "size-100MB", size: 100 * 1024 ** 2, label: "100 MB", ok: 0, ttr: [-1, -1], outcome: refused }),
  c({ id: "size-100MB", size: 100 * 1024 ** 2, label: "100 MB", ok: 0, ttr: [-1, -1], outcome: refused, condition: "cpu4x" }),
  c({ id: "paste-100mb", size: 100 * 1024 ** 2, label: "Paste 100 MB", kind: "hard" }),
  c({ id: "action-format", size: 49.9 * 1024 ** 2, label: "Format (50 MB loaded)", kind: "hard", ttr: [1921, 2400] }),
]);
check("the limit is the size the message names", limitsFor(capped).size?.label === "50 MB" && limitsFor(capped).refusals.length === 1);
check("refused and over-limit tests aren't shown as results", shownCases(capped).every((x) => x.size <= 50 * 1024 ** 2), shownCases(capped).map((x) => x.id).join());
check("the size strip stops at the limit", scaleFor(capped).map((p) => p.label).join() === "10 MB,49.9 MB");
check("largest that worked is under the limit, and nothing 'failed'", largestFor(capped) === "49.9 MB" && failsAt(capped) === null);
check("every job is listed, Format included", jobsFor(capped).map((j) => j.id).join() === "size-10MB,size-49.9MB,action-format");
const fmt = tool(capped.cases, { slug: "json-formatter" });
check("the JSON formatter's row shows Format", keyJobsFor(fmt).map((j) => `${j.label} ${j.ms}`).join() === "Format (50 MB loaded) 1921");
check("size jobs say what they do", typicalFor({ ...fmt, cases: [...fmt.cases, c({ id: "size-1MB", size: 1024 ** 2, label: "1 MB" })] })?.label === "Open and check JSON · 1 MB");
const crashed = tool([c({ id: "size-10MB", size: 10, label: "10 MB" }), c({ id: "size-100MB", size: 100, label: "100 MB", ok: 0, ttr: [-1, -1], outcome: { kind: "failed", why: "page crashed" } })]);
check("a crash is a failure, shown where it happened", failsAt(crashed) === "100 MB" && limitsFor(crashed).refusals.length === 0);
const photos = tool(
  [c({ id: "photos-1", size: 12e6, label: "1 photo" }), c({ id: "photos-10", size: 120e6, label: "10 photos" }), c({ id: "mp-50", size: 50e6, kind: "hard", ok: 0, ttr: [-1, -1], outcome: { kind: "refused", why: "1 file skipped — exceeds 50.0 MB limit" } })],
  { cls: "B" },
);
check("a per-file limit doesn't hide bigger batches", scaleFor(photos).length === 2 && limitsFor(photos).size?.label === "50 MB");

check("run-together messages read as sentences", tidyMessage("File too large — maximum 50 MB This file is 100.0 MB.") === "File too large — maximum 50 MB. This file is 100.0 MB." && tidyMessage("Enable MIME mode or use Strip whitespace firstSwitch") === "Enable MIME mode or use Strip whitespace first.");

check("decimals don't end a sentence", tidyMessage("Too large — maximum 50 MB This CSV is 50.0 MB. Split it into smaller files. More.") === "Too large — maximum 50 MB. This CSV is 50.0 MB.");
check("a per-statement limit isn't a limit on the input", parseLimit("Statements over 150 KB need more memory") === null && parseLimit("1 file is over 50.0 MB")?.label === "50 MB");

check("timeouts say how long we waited", failureText("no result after 60000 ms") === "we stopped waiting after 60 s" && failureText("wait: no response in 90000 ms") === "we stopped waiting after 90 s" && failureText("page crashed (out of memory?)") === "page crashed (out of memory?)");

console.log("the real results file");
const real = BENCHMARKS.tools.filter((t) => t.cases.length > 0);
const ov = overview(real);
const tierSum = Object.values(ov.byTier).reduce((a, b) => a + b, 0);
check("every measured tool lands in exactly one tier", tierSum === ov.measured && ov.measured === real.length, `${tierSum} vs ${ov.measured} vs ${real.length}`);
check("every measured tool has a typical job", real.every((t) => typicalFor(t) !== null));
check("the strip is ordered small to large", real.every((t) => scaleFor(t).every((p, i, a) => i === 0 || a[i - 1].size <= p.size)));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
