import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { HomeFooter } from "@/components/layout/home-footer";
import { cn } from "@/lib/cn";
import { BENCHMARKS, type BenchCase, type BenchTool } from "@/lib/perf/results";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Benchmarks",
  description: `How fast every ${SITE_NAME} tool is, measured: time to result, freezes and the largest input each tool handles, with method, machine and date.`,
  alternates: { canonical: "/benchmarks" },
};

const CLASS_NAME: Record<string, string> = {
  A: "Type and see",
  B: "File in, file out",
  C: "Form and generate",
  D: "Fetches a URL",
};

const BARS: [string, string, string][] = [
  ["Longest freeze", "Longest single stretch where the page can't respond", "Under 50 ms (under 200 ms for inputs over 100 KB and for files)"],
  ["Total blocked time", "All freezes during one action, added up", "Under 200 ms"],
  ["Time to result", "Input change to visible output", "Under 100 ms below 100 KB; under 1 s up to 10 MB"],
  ["Input delay", "Delay on a click while a job runs (75th percentile)", "Under 200 ms"],
  ["Breaking point", "Largest input the tool handles without failing", "Recorded and shown on each tool page"],
];

const ms = (n: number | undefined) => (n === undefined || n < 0 ? "–" : `${n.toLocaleString("en-US")} ms`);

function Verdict({ ok }: { ok: boolean | null }) {
  if (ok === null) return <span className="text-text-ghost">–</span>;
  return <span className={ok ? "text-success-text" : "text-error"}>{ok ? "pass" : "fail"}</span>;
}

function caseFails(c: BenchCase): boolean {
  return c.ok < c.runs || !c.passAll;
}

function ToolCases({ tool }: { tool: BenchTool }) {
  const rows = [...tool.cases].sort((a, b) => (a.condition === b.condition ? 0 : a.condition === "desktop" ? -1 : 1));
  return (
    <div className="overflow-x-auto rounded-xl border border-border-subtle">
      <table className="w-full min-w-[760px] border-collapse text-left text-[13px] tabular-nums">
        <thead className="bg-toolbar text-xs text-text-faint">
          <tr>
            <th className="px-3 py-2 font-semibold">Case</th>
            <th className="px-3 py-2 font-semibold">CPU</th>
            <th className="px-3 py-2 font-semibold">Runs that worked</th>
            <th className="px-3 py-2 font-semibold">Time to result p50 / p95</th>
            <th className="px-3 py-2 font-semibold">Longest freeze p50 / p95</th>
            <th className="px-3 py-2 font-semibold">Total blocked p50 / p95</th>
            <th className="px-3 py-2 font-semibold">Input delay p75</th>
            <th className="px-3 py-2 font-semibold">Result</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={`${c.id}-${c.condition}`} className="border-t border-border-subtle">
              <td className="px-3 py-2 text-text">{c.label}</td>
              <td className="px-3 py-2 text-text-faint">{c.condition === "cpu4x" ? "4× slower" : "Full speed"}</td>
              <td className={cn("px-3 py-2", c.ok < c.runs ? "text-error" : "text-text-muted")}>
                {c.ok} / {c.runs}
              </td>
              <td className="px-3 py-2 text-text-muted">
                {ms(c.ttr[0])} / {ms(c.ttr[1])}
              </td>
              <td className="px-3 py-2 text-text-muted">
                {ms(c.freeze[0])} / {ms(c.freeze[1])}
              </td>
              <td className="px-3 py-2 text-text-muted">
                {ms(c.blocked[0])} / {ms(c.blocked[1])}
              </td>
              <td className="px-3 py-2 text-text-muted">{ms(c.delayP75)}</td>
              <td className="px-3 py-2">
                <Verdict ok={!caseFails(c)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * /benchmarks — generated from the lab harness results
 * (src/lib/perf/benchmarks.json, written by `pnpm perf:summary`). Every
 * speed number on the site links here.
 */
export default function BenchmarksPage() {
  const { env, gate, generated, method } = BENCHMARKS;
  const measured = BENCHMARKS.tools.filter((t) => t.cases.length > 0);
  const unmeasured = BENCHMARKS.tools.filter((t) => t.cases.length === 0);
  const pct = gate.measured ? Math.round((gate.passing / gate.measured) * 100) : 0;

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <Header variant="landing" />
      <main id="main" className="mx-auto w-full max-w-[1160px] flex-1 px-4 pt-10 pb-[72px] sm:px-6 sm:pt-[72px] sm:pb-24">
        <header className="mb-10 flex flex-col items-start gap-3">
          <h1 className="m-0 text-[36px] leading-[1.06] sm:text-[clamp(40px,5vw,56px)]">Benchmarks</h1>
          <p className="m-0 max-w-[680px] text-[17px] text-text-muted">
            Every speed number on {SITE_NAME} comes from this page. Each tool is run 10 times per case, at full speed and with the CPU slowed
            down 4×, and we report the median and the 95th percentile — never a single or best run.
          </p>
          <p className="m-0 text-sm text-text-faint">
            Measured {generated} · {env.browser} · {env.cpu}, {env.memoryGb} GB · {env.os}
          </p>
        </header>

        <section aria-labelledby="gate" className="mb-12 flex flex-col gap-3">
          <h2 id="gate" className="m-0 text-2xl">
            Where we stand
          </h2>
          <p className="m-0 max-w-[720px] text-text-muted">
            {gate.passing} of {gate.measured} measured tools ({pct}%) pass all five measures at 1 MB with the CPU slowed 4×. We only call the
            site as a whole &ldquo;fast&rdquo; once 90% do. {unmeasured.length > 0 && `${unmeasured.length} live tools aren't measured yet.`}
          </p>
        </section>

        <section aria-labelledby="bars" className="mb-12 flex flex-col gap-3">
          <h2 id="bars" className="m-0 text-2xl">
            What we measure
          </h2>
          <div className="overflow-x-auto rounded-xl border border-border-subtle">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="bg-toolbar text-xs text-text-faint">
                <tr>
                  <th className="px-3 py-2 font-semibold">Measure</th>
                  <th className="px-3 py-2 font-semibold">What it is</th>
                  <th className="px-3 py-2 font-semibold">Pass bar</th>
                </tr>
              </thead>
              <tbody>
                {BARS.map(([m, what, bar]) => (
                  <tr key={m} className="border-t border-border-subtle">
                    <td className="px-3 py-2 font-semibold text-text">{m}</td>
                    <td className="px-3 py-2 text-text-muted">{what}</td>
                    <td className="px-3 py-2 text-text-muted">{bar}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="m-0 max-w-[760px] text-sm text-text-faint">{method}</p>
        </section>

        <section aria-labelledby="tools" className="mb-12 flex flex-col gap-3">
          <h2 id="tools" className="m-0 text-2xl">
            Every tool
          </h2>
          <div className="overflow-x-auto rounded-xl border border-border-subtle">
            <table className="w-full min-w-[900px] border-collapse text-left text-[13px]">
              <thead className="bg-toolbar text-xs text-text-faint">
                <tr>
                  <th className="px-3 py-2 font-semibold">Tool</th>
                  <th className="px-3 py-2 font-semibold">Kind</th>
                  <th className="px-3 py-2 font-semibold">Largest input that worked (full speed / 4× slower)</th>
                  <th className="px-3 py-2 font-semibold">Breaking point</th>
                  <th className="px-3 py-2 font-semibold">Freeze</th>
                  <th className="px-3 py-2 font-semibold">Blocked</th>
                  <th className="px-3 py-2 font-semibold">Result time</th>
                  <th className="px-3 py-2 font-semibold">Input delay</th>
                </tr>
              </thead>
              <tbody>
                {measured.map((t) => {
                  const bp = t.breaking.desktop ?? t.breaking.cpu4x;
                  return (
                    <tr key={t.slug} className="border-t border-border-subtle">
                      <td className="px-3 py-2">
                        <a href={`#${t.slug}`} className="font-semibold text-text hover:underline">
                          {t.name}
                        </a>
                      </td>
                      <td className="px-3 py-2 text-text-faint">{CLASS_NAME[t.cls] ?? t.cls}</td>
                      <td className="px-3 py-2 text-text-muted">
                        {t.maxOk.desktop?.label ?? "–"} / {t.maxOk.cpu4x?.label ?? "–"}
                      </td>
                      <td className="px-3 py-2 text-text-muted">{bp ? bp.label : "None up to the top size tested"}</td>
                      <td className="px-3 py-2"><Verdict ok={t.metrics.freeze} /></td>
                      <td className="px-3 py-2"><Verdict ok={t.metrics.blocked} /></td>
                      <td className="px-3 py-2"><Verdict ok={t.metrics.ttr} /></td>
                      <td className="px-3 py-2"><Verdict ok={t.metrics.delay} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="cases" className="flex flex-col gap-10">
          <h2 id="cases" className="m-0 text-2xl">
            Every case
          </h2>
          {measured.map((t) => {
            const bp = t.breaking.desktop ?? t.breaking.cpu4x;
            return (
              <div key={t.slug} id={t.slug} className="flex scroll-mt-6 flex-col gap-3">
                <h3 className="m-0 text-lg">
                  <Link href={`/tools/${t.slug}`} className="text-text hover:underline">
                    {t.name}
                  </Link>{" "}
                  <span className="text-sm font-normal text-text-faint">· {CLASS_NAME[t.cls] ?? t.cls} · {t.testInput}</span>
                </h3>
                {bp && (
                  <p className="m-0 text-sm text-text-muted">
                    Breaking point: {bp.label} — {bp.why}
                  </p>
                )}
                <ToolCases tool={t} />
              </div>
            );
          })}
        </section>
      </main>
      <HomeFooter variant="compact" />
    </div>
  );
}
