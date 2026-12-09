import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { HomeFooter } from "@/components/layout/home-footer";
import { cn } from "@/lib/cn";
import { BENCHMARKS, type BenchCase, type BenchTool } from "@/lib/perf/results";
import {
  duration,
  failsAt,
  jobLabel,
  jobsFor,
  keyJobsFor,
  largestFor,
  limitsFor,
  overview,
  scaleFor,
  shownCases,
  TIER_LABEL,
  TIER_MEANS,
  tierFor,
  typicalFor,
  type Job,
  type ScalePoint,
  type Tier,
} from "@/lib/perf/view";
import { SITE_NAME } from "@/lib/site";
import { CATEGORIES, TOOLS } from "@/lib/tools-registry";
import { OpenFromHash } from "./open-from-hash";

export const metadata: Metadata = {
  title: "Benchmarks",
  description: `How long every ${SITE_NAME} tool takes, measured in a real browser: each job we timed, how time grows with input size, and each tool's limits.`,
  alternates: { canonical: "/benchmarks" },
};

/* ------------------------------------------------------------ pieces */

const TIER_TONE: Record<Tier, { dot: string; text: string; bar: string }> = {
  instant: { dot: "bg-success", text: "text-success-text", bar: "fill-success" },
  fast: { dot: "bg-success", text: "text-success-text", bar: "fill-success" },
  moment: { dot: "bg-warning", text: "text-warning-text", bar: "fill-warning" },
  slow: { dot: "bg-error", text: "text-error-text", bar: "fill-error" },
  none: { dot: "bg-error", text: "text-error-text", bar: "fill-error" },
};

function TierBadge({ tier }: { tier: Tier }) {
  const tone = TIER_TONE[tier];
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-medium whitespace-nowrap", tone.text)}>
      <span aria-hidden className={cn("size-2 rounded-full", tone.dot)} />
      {TIER_LABEL[tier]}
    </span>
  );
}

/** Bars on a log scale from 10 ms to 60 s, so 1 KB and 50 MB fit one strip. */
const LOG_MIN = 1; // log10(10 ms)
const LOG_MAX = Math.log10(60_000);
const BAR_H = 28;

function barHeight(ms: number): number {
  const f = (Math.log10(Math.max(ms, 10)) - LOG_MIN) / (LOG_MAX - LOG_MIN);
  return Math.max(3, Math.round(Math.min(1, f) * BAR_H));
}

function ScaleStrip({ points }: { points: ScalePoint[] }) {
  if (points.length < 2) return <span className="text-text-ghost">–</span>;
  const w = 9;
  const gap = 4;
  const width = points.length * (w + gap) - gap;
  const first = points[0];
  const last = points[points.length - 1];
  const lastOk = [...points].reverse().find((p) => p.ms !== undefined);
  const summary = lastOk && first.ms !== undefined ? `${first.label} in ${duration(first.ms)}, ${lastOk.label} in ${duration(lastOk.ms)}` : "Time by input size";
  return (
    <span className="inline-flex items-end gap-2">
      <svg width={width} height={BAR_H} viewBox={`0 0 ${width} ${BAR_H}`} role="img" aria-label={summary} className="shrink-0 overflow-visible">
        {points.map((p, i) => {
          const x = i * (w + gap);
          if (p.ms === undefined) {
            return (
              <g key={p.label}>
                <title>{`${p.label}: didn't finish`}</title>
                <rect x={x + 0.5} y={BAR_H - 10.5} width={w - 1} height={10} rx={1.5} className="fill-none stroke-error" />
              </g>
            );
          }
          const h = barHeight(p.ms);
          return (
            <g key={p.label}>
              <title>{`${p.label}: ${duration(p.ms)}`}</title>
              <rect x={x} y={BAR_H - h} width={w} height={h} rx={1.5} className={TIER_TONE[tierFor(p.ms)].bar} />
            </g>
          );
        })}
      </svg>
      <span className="text-[11px] leading-tight whitespace-nowrap text-text-faint">
        {first.label}
        <br />→ {last.label}
      </span>
    </span>
  );
}

function LargestCell({ tool }: { tool: BenchTool }) {
  const largest = largestFor(tool);
  const { size } = limitsFor(tool);
  const fails = failsAt(tool);
  if (!largest && !size) return <span className="text-text-ghost">–</span>;
  return (
    <span className="flex flex-col leading-snug">
      {largest && (
        <span className="text-text">
          <span className="text-text-faint md:hidden">Largest that worked: </span>
          {largest}
        </span>
      )}
      {size && <span className="text-xs text-text-faint">Limit: {size.label}</span>}
      {fails && <span className="text-xs text-error-text">Didn&apos;t finish at {fails}</span>}
    </span>
  );
}

/** "91 ms", or why it has no time. */
function JobTime({ job }: { job: Job }) {
  if (job.ms !== undefined) return <span className="text-text">{duration(job.ms)}</span>;
  return <span className="text-error-text">didn&apos;t finish</span>;
}

/* ------------------------------------------------------ what we timed */

function pageWhileWorking(j: Job): string {
  if (j.failed) return `Didn't finish in our test (${j.failed})`;
  if (j.freezeMs !== undefined) return `Pauses up to ${duration(j.freezeMs)}`;
  return "Stays responsive";
}

function JobsTable({ tool }: { tool: BenchTool }) {
  const jobs = jobsFor(tool);
  return (
    <div className="overflow-x-auto rounded-lg border border-border-subtle">
      <table className="w-full min-w-[560px] border-collapse text-left text-[13px] tabular-nums">
        <thead className="bg-toolbar text-[11.5px] text-text-faint">
          <tr>
            <th className="px-3 py-2 font-semibold">What we timed</th>
            <th className="px-3 py-2 font-semibold">Full speed</th>
            <th className="px-3 py-2 font-semibold">4× slower computer</th>
            <th className="px-3 py-2 font-semibold">Page while it works</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => (
            <tr key={j.id} className="border-t border-border-subtle">
              <td className="px-3 py-1.5 text-text">{j.label}</td>
              <td className="px-3 py-1.5 whitespace-nowrap">
                <span className={TIER_TONE[j.tier].text}>●</span> <JobTime job={j} />
              </td>
              <td className="px-3 py-1.5 text-text-muted">{duration(j.slowMs)}</td>
              <td className="px-3 py-1.5 text-text-muted">
                {pageWhileWorking(j)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const condLabel = (c: string) => (c === "cpu4x" ? "4× slower" : "Full speed");

/** Every number we have for the tool, for people who want them. */
function RawData({ tool }: { tool: BenchTool }) {
  const rank = (c: BenchCase) => (c.condition === "desktop" ? 0 : 1);
  const rows = [...shownCases(tool)].sort((a, b) => rank(a) - rank(b));
  return (
    <details className="group/raw">
      <summary className="cursor-pointer text-[13px] text-text-faint hover:text-text-muted">All measurements (10 runs each)</summary>
      <div className="mt-2 overflow-x-auto rounded-lg border border-border-subtle">
        <table className="w-full min-w-[720px] border-collapse text-left text-[12.5px] tabular-nums">
          <thead className="bg-toolbar text-[11.5px] text-text-faint">
            <tr>
              <th className="px-3 py-2 font-semibold">Test</th>
              <th className="px-3 py-2 font-semibold">Computer</th>
              <th className="px-3 py-2 font-semibold">Runs that worked</th>
              <th className="px-3 py-2 font-semibold">Time to result (typical / slowest)</th>
              <th className="px-3 py-2 font-semibold">Longest freeze (typical / slowest)</th>
              <th className="px-3 py-2 font-semibold">Freezes added up</th>
              <th className="px-3 py-2 font-semibold">Click delay</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={`${c.id}-${c.condition}`} className="border-t border-border-subtle">
                <td className="px-3 py-1.5 text-text">{jobLabel(tool, c)}</td>
                <td className="px-3 py-1.5 whitespace-nowrap text-text-faint">{condLabel(c.condition)}</td>
                <td className={cn("px-3 py-1.5", c.ok < c.runs ? "text-error-text" : "text-text-muted")}>
                  {c.ok} of {c.runs}
                </td>
                <td className="px-3 py-1.5 text-text-muted">
                  {duration(c.ttr[0])} / {duration(c.ttr[1])}
                </td>
                <td className="px-3 py-1.5 text-text-muted">
                  {duration(c.freeze[0])} / {duration(c.freeze[1])}
                </td>
                <td className="px-3 py-1.5 text-text-muted">{duration(c.blocked[0])}</td>
                <td className="px-3 py-1.5 text-text-muted">{duration(c.delayP75)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/* ---------------------------------------------------------- a tool */

const GRID =
  "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 md:grid-cols-[minmax(140px,1fr)_minmax(110px,0.7fr)_minmax(200px,1.6fr)_100px_minmax(100px,0.8fr)_150px] md:items-center";

function ToolRow({ tool }: { tool: BenchTool }) {
  const ty = typicalFor(tool);
  if (!ty) return null;
  const extra = keyJobsFor(tool);
  const { size, refusals } = limitsFor(tool);
  return (
    <details id={tool.slug} className="group scroll-mt-20 border-t border-border-subtle first:border-t-0">
      <summary className={cn(GRID, "cursor-pointer list-none px-3 py-3 text-[13.5px] transition-colors hover:bg-white/[.025] [&::-webkit-details-marker]:hidden")}>
        <span className="flex items-center gap-2 font-semibold text-text">
          <span aria-hidden className="text-text-faint transition-transform group-open:rotate-90">
            ›
          </span>
          {tool.name}
        </span>
        <span className="justify-self-end md:justify-self-auto">
          <TierBadge tier={ty.tier} />
        </span>
        <span className="col-span-2 flex flex-col gap-0.5 text-text-muted md:col-span-1">
          <span>
            <JobTime job={ty} /> <span className="text-text-faint">· {ty.label}</span>
          </span>
          {extra.map((j) => (
            <span key={j.id} className="text-[12.5px]">
              <JobTime job={j} /> <span className="text-text-faint">· {j.label}</span>
            </span>
          ))}
        </span>
        <span className="text-text-muted">
          <span className="md:hidden">Slow computer: </span>
          {duration(ty.slowMs)}
        </span>
        <span className="justify-self-end text-text-muted md:justify-self-auto">
          <LargestCell tool={tool} />
        </span>
        <span className="col-span-2 md:col-span-1">
          <ScaleStrip points={scaleFor(tool)} />
        </span>
      </summary>
      <div className="flex flex-col gap-3 px-3 pt-1 pb-5 text-sm text-text-muted">
        <p className="m-0">
          Tested with: {tool.testInput.charAt(0).toLowerCase() + tool.testInput.slice(1)}.{" "}
          <Link href={`/tools/${tool.slug}`} className="text-text underline-offset-2 hover:underline">
            Open {tool.name} →
          </Link>
        </p>
        <JobsTable tool={tool} />
        {refusals.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="m-0 font-semibold text-text">{size ? `Limit: ${size.label}` : "Limits"}</p>
            <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
              {refusals.map((r) => (
                <li key={r.label}>
                  {r.label}: refused on purpose, with the message &ldquo;{r.why}&rdquo;
                </li>
              ))}
            </ul>
          </div>
        )}
        <RawData tool={tool} />
      </div>
    </details>
  );
}

/* --------------------------------------------------------- the page */

const STRICT_BAR: [string, string, string][] = [
  ["Longest freeze", "Longest stretch where the page can't respond", "Under 50 ms (200 ms for inputs over 100 KB and for files)"],
  ["Freezes added up", "Every freeze during one job, added up", "Under 200 ms"],
  ["Time to result", "From the input changing to the result on screen", "Under 100 ms below 100 KB; under 1 s up to 10 MB"],
  ["Click delay", "How long a click waits while a job runs (3 in 4 clicks)", "Under 200 ms"],
  ["Works", "Every run finishes, or an input over the limit is refused with a message", "All runs"],
];

interface Group {
  category: string;
  tools: BenchTool[];
}

export default function BenchmarksPage() {
  const { env, gate, generated, method } = BENCHMARKS;
  const measured = BENCHMARKS.tools.filter((t) => t.cases.length > 0);
  const ov = overview(measured);
  const bySlug = new Map(measured.map((t) => [t.slug, t]));
  const groups: Group[] = CATEGORIES.map((category) => ({
    category,
    tools: TOOLS.flatMap((t) => (t.category === category ? (bySlug.get(t.slug) ?? []) : [])),
  })).filter((g) => g.tools.length > 0);
  const grouped = new Set(groups.flatMap((g) => g.tools.map((t) => t.slug)));
  const other = measured.filter((t) => !grouped.has(t.slug));
  if (other.length) groups.push({ category: "Other", tools: other });
  const pct = gate.measured ? Math.round((gate.passing / gate.measured) * 100) : 0;
  const tiers: Exclude<Tier, "none">[] = ["instant", "fast", "moment", "slow"];

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <Header variant="landing" />
      <main id="main" className="mx-auto w-full max-w-[1160px] flex-1 px-4 pt-10 pb-[72px] sm:px-6 sm:pt-[72px] sm:pb-24">
        <header className="mb-10 flex flex-col items-start gap-3">
          <h1 className="m-0 text-[36px] leading-[1.06] sm:text-[clamp(40px,5vw,56px)]">How fast is each tool?</h1>
          <p className="m-0 max-w-[680px] text-[17px] text-text-muted">
            Every tool timed in a real browser, 10 runs per test, at full speed and with the CPU slowed down 4× (like an older laptop). The
            times are the typical run (the median), never the best one.
          </p>
          <p className="m-0 text-sm text-text-faint">
            Measured {generated} · {env.browser} · {env.cpu}, {env.memoryGb} GB · {env.os}
          </p>
        </header>

        <section aria-labelledby="overview" className="mb-12 flex flex-col gap-5 rounded-2xl border border-border-subtle bg-toolbar p-5 sm:p-7">
          <h2 id="overview" className="m-0 max-w-[760px] text-[22px] leading-snug sm:text-[26px]">
            {ov.underSecond} of {ov.measured} tools finish a typical job in under a second.{" "}
            <span className="text-text-muted">On a computer 4× slower, {ov.underSecondSlow} do.</span>
          </h2>
          <ul className="m-0 flex list-none flex-wrap gap-x-7 gap-y-3 p-0">
            {tiers.map((t) => (
              <li key={t} className="flex items-baseline gap-2 text-sm">
                <span className="text-[22px] font-semibold text-text tabular-nums">{ov.byTier[t]}</span>
                <span className="flex flex-col">
                  <TierBadge tier={t} />
                  <span className="text-xs text-text-faint">{TIER_MEANS[t]}</span>
                </span>
              </li>
            ))}
            {ov.byTier.none > 0 && (
              <li className="flex items-baseline gap-2 text-sm">
                <span className="text-[22px] font-semibold text-text tabular-nums">{ov.byTier.none}</span>
                <TierBadge tier="none" />
              </li>
            )}
          </ul>
          <p className="m-0 max-w-[760px] text-sm text-text-faint">
            A typical job is a 1 MB input for text tools, one photo or one document for file tools, and one click for generators. Open any
            tool below for every job we timed, from the smallest input up to the tool&apos;s limit.
          </p>
        </section>

        <section aria-labelledby="tools" className="mb-14 flex flex-col gap-8">
          <h2 id="tools" className="sr-only">
            Every tool
          </h2>
          <div aria-hidden className={cn(GRID, "hidden px-3 text-xs font-semibold text-text-faint md:grid")}>
            <span>Tool</span>
            <span>Speed</span>
            <span>Typical job, full speed</span>
            <span>4× slower</span>
            <span>Largest that worked</span>
            <span>Time as inputs grow</span>
          </div>
          {groups.map((g) => (
            <div key={g.category} className="flex flex-col gap-2">
              <h3 className="m-0 px-3 text-xs font-semibold tracking-[0.06em] text-text-faint uppercase">{g.category}</h3>
              <div className="rounded-xl border border-border-subtle">
                {g.tools.map((t) => (
                  <ToolRow key={t.slug} tool={t} />
                ))}
              </div>
            </div>
          ))}
        </section>

        <section aria-labelledby="method" className="flex flex-col gap-4">
          <h2 id="method" className="m-0 text-2xl">
            How we measure
          </h2>
          <p className="m-0 max-w-[760px] text-text-muted">{method}</p>
          <h3 className="m-0 mt-2 text-lg">The strict bar</h3>
          <p className="m-0 max-w-[760px] text-text-muted">
            Beyond &ldquo;fast enough to use&rdquo;, we hold each tool to five limits at once, on a 1 MB input with the CPU slowed 4×.{" "}
            {gate.passing} of {gate.measured} tools ({pct}%) meet all five today; we&apos;ll call {SITE_NAME} fast across the board when 90%
            do.
          </p>
          <div className="overflow-x-auto rounded-xl border border-border-subtle">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="bg-toolbar text-xs text-text-faint">
                <tr>
                  <th className="px-3 py-2 font-semibold">Measure</th>
                  <th className="px-3 py-2 font-semibold">What it is</th>
                  <th className="px-3 py-2 font-semibold">Limit</th>
                </tr>
              </thead>
              <tbody>
                {STRICT_BAR.map(([m, what, bar]) => (
                  <tr key={m} className="border-t border-border-subtle">
                    <td className="px-3 py-2 font-semibold text-text">{m}</td>
                    <td className="px-3 py-2 text-text-muted">{what}</td>
                    <td className="px-3 py-2 text-text-muted">{bar}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <OpenFromHash />
      </main>
      <HomeFooter variant="compact" />
    </div>
  );
}
