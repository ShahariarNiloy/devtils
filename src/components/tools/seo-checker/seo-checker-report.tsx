"use client";

import {
  ArrowRight,
  Bot,
  Braces,
  FileText,
  Gauge,
  Image as ImageIcon,
  Lock,
  Wrench,
  Zap,
  Check as CheckIcon,
  ChevronDown,
  ClipboardCopy,
  Copy,
  Globe,
  Languages,
  Link2,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/primitives/popover";
import { cn } from "@/lib/cn";
import { CHECK_TONE } from "../seo-shared/seo-tones";
import type { Check } from "../seo-shared/seo.lib";
import { BLOCKED_CAP, guideFor, type FixContext, type Priority, type Score } from "./seo-checker.guide";
import type { LinksInfo, SiteInfo } from "@/lib/seo-fetch/site-types";
import { formatMetric, rate, summarizeLinks, type Strategy, type Vitals } from "./seo-checker.site";

/* ----------------------------------------------------------------- copy */

async function copyText(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Couldn't copy — your browser blocked clipboard access");
  }
}

/* ---------------------------------------------------------------- score */

const SCORE_TONE: Record<Score["label"], { ring: string; text: string }> = {
  Great: { ring: "stroke-success", text: "text-success-text" },
  Good: { ring: "stroke-[#b9cf8e]", text: "text-[#cfe0a8]" },
  "Needs work": { ring: "stroke-clay-light", text: "text-clay-light" },
  Poor: { ring: "stroke-error", text: "text-error-text" },
};

function ScoreRing({ score }: { score: Score }) {
  const r = 26;
  const len = 2 * Math.PI * r;
  const tone = SCORE_TONE[score.label];
  return (
    <div className="relative size-[68px] shrink-0" role="img" aria-label={`Score ${score.value} out of 100, ${score.label}`}>
      <svg viewBox="0 0 64 64" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" className="stroke-white/[.07]" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={len}
          strokeDashoffset={len * (1 - score.value / 100)}
          className={cn("transition-[stroke-dashoffset] duration-500", tone.ring)}
        />
      </svg>
      <span aria-hidden="true" className={cn("absolute inset-0 flex items-center justify-center font-sans text-[20px] font-bold", tone.text)}>
        {score.value}
      </span>
    </div>
  );
}

function HowScored({ score }: { score: Score }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="text-[12.5px] text-text-tertiary underline decoration-white/20 underline-offset-2 hover:text-text">
          How it&apos;s scored
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-w-[340px] p-3.5 text-[13px] leading-relaxed text-text-muted">
        <p className="m-0">
          Starts at 100. Each problem costs points: errors more than warnings, and more when they matter more. A noindex tag costs 18, a missing meta
          description 4, a short title 2.
        </p>
        <p className="m-0 mt-2">Pages search engines can&apos;t index score at most {BLOCKED_CAP}. Passed, info and not-checked items cost nothing.</p>
        {score.partial && <p className="m-0 mt-2 text-text-faint">Some checks didn&apos;t run, so this score only covers the ones that did.</p>}
      </PopoverContent>
    </Popover>
  );
}

interface SummaryProps {
  score: Score;
  indexable: boolean | null;
  blockers: readonly string[];
  url: string;
  meta: string;
  counts: { err: number; warn: number; ok: number; skip: number };
  pending: boolean;
  onRecheck?: () => void;
  busy: boolean;
  markdown: () => string;
  shareUrl?: string;
}

/** Score, verdict, counts and the report's actions. */
export function SummaryCard({ score, indexable, blockers, url, meta, counts, pending, onRecheck, busy, markdown, shareUrl }: SummaryProps) {
  let verdict = "Checked from pasted source";
  if (indexable === true) verdict = "Search engines can index this page";
  if (indexable === false) verdict = `Not indexable — ${blockers.join(", ")}`;
  return (
    <section
      aria-label="Summary"
      className={cn(
        "flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border p-4",
        indexable === false ? "border-[rgba(224,121,95,.35)] bg-[rgba(224,121,95,.07)]" : "border-white/8 bg-[#141413]",
      )}
    >
      <ScoreRing score={score} />
      <div className="flex min-w-0 grow basis-[180px] flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <span className={cn("text-[17px] font-bold", SCORE_TONE[score.label].text)}>{score.label}</span>
          <span className={cn("text-[14.5px] font-semibold", indexable === false ? "text-error-text" : "text-text")}>
            {indexable === true && <CheckIcon size={15} aria-hidden className="mr-1 inline -translate-y-px text-success-text" />}
            {verdict}
          </span>
        </div>
        <span className="min-w-0 truncate font-mono text-[12px] text-text-faint">
          {url || "No URL given"}
          {meta}
        </span>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-bold">
          {counts.err > 0 && <span className="rounded-full bg-[rgba(224,121,95,.15)] px-2.5 py-1 text-[#f0a892]">{counts.err} to fix</span>}
          {counts.warn > 0 && <span className="rounded-full bg-[rgba(224,160,114,.14)] px-2.5 py-1 text-clay-light">{counts.warn} to improve</span>}
          {counts.skip > 0 && <span className="rounded-full bg-white/[.06] px-2.5 py-1 text-text-muted">{counts.skip} not checked</span>}
          <span className="rounded-full bg-[rgba(169,206,146,.12)] px-2.5 py-1 text-success-text">{counts.ok} passed</span>
          {pending && <span className="animate-pulse px-1 font-normal text-text-faint">Still checking images…</span>}
          <span className="px-1 font-normal">
            <HowScored score={score} />
          </span>
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap gap-1.5 max-sm:w-full max-sm:[&>button]:flex-1">
        {onRecheck && (
          <ActionButton onClick={onRecheck} disabled={busy} icon={<RefreshCw size={14} aria-hidden className={busy ? "animate-spin" : undefined} />}>
            Re-check
          </ActionButton>
        )}
        {shareUrl && (
          <ActionButton onClick={() => void copyText(shareUrl, "Link copied — it re-runs this check")} icon={<Share2 size={14} aria-hidden />}>
            Copy link
          </ActionButton>
        )}
        <ActionButton onClick={() => void copyText(markdown(), "Report copied as Markdown")} icon={<ClipboardCopy size={14} aria-hidden />}>
          Copy report
        </ActionButton>
      </div>
    </section>
  );
}

function ActionButton({ onClick, disabled, icon, children }: { onClick: () => void; disabled?: boolean; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex min-h-9 items-center justify-center gap-2 rounded-[9px] border whitespace-nowrap max-sm:px-2 max-sm:[&>svg]:hidden border-white/10 bg-white/[.03] px-3 text-[13px] font-semibold text-text-strong transition-colors hover:bg-white/[.07] hover:text-text disabled:opacity-50"
    >
      {icon}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------ fix first */

const IMPACT_LABEL = { 3: "High", 2: "Medium", 1: "Low" } as const;
const IMPACT_TONE = { 3: "text-error-text", 2: "text-clay-light", 1: "text-text-faint" } as const;

/** The issues in the order to fix them; each jumps to its row. */
export function FixFirst({ items, onJump, titleOf }: { items: readonly Priority[]; onJump: (p: Priority) => void; titleOf: (sectionId: string) => string }) {
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  const shown = all ? items : items.slice(0, 5);
  return (
    <section aria-labelledby="seo-fix-first" className="rounded-xl border border-white/8 bg-[#141413] p-3.5">
      <h2 id="seo-fix-first" className="m-0 mb-2.5 text-[14px] [word-spacing:0.12em]">
        Fix these first
      </h2>
      <ol className="m-0 flex list-none flex-col gap-1 p-0">
        {shown.map((p, i) => (
          <li key={`${p.sectionId}-${p.index}`}>
            <button
              type="button"
              onClick={() => onJump(p)}
              className="group flex w-full items-start gap-3 rounded-[9px] px-2.5 py-2 text-left transition-colors hover:bg-white/[.04]"
            >
              <span className="mt-px w-4 shrink-0 text-right font-mono text-[12px] text-text-faint">{i + 1}</span>
              <span aria-hidden="true" className={cn("mt-px w-3.5 shrink-0 text-center font-bold", CHECK_TONE[p.check.level].text)}>
                {CHECK_TONE[p.check.level].icon}
              </span>
              <span className="min-w-0 grow text-[13.5px] leading-snug text-text-key">{p.check.text}</span>
              <span className="hidden shrink-0 flex-col items-end gap-0.5 text-[11.5px] sm:flex">
                <span className="text-text-faint">{titleOf(p.sectionId)}</span>
                <span className={IMPACT_TONE[p.impact]}>
                  {IMPACT_LABEL[p.impact]} impact
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      {items.length > 5 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-1.5 px-2.5 text-[12.5px] font-semibold text-text-tertiary hover:text-text">
          {all ? "Show fewer" : `Show all ${items.length}`}
        </button>
      )}
    </section>
  );
}

/* ------------------------------------------------------------- sections */

/** Tools that open with this page's values filled in (the rest open blank). */
export const HANDS_OVER: ReadonlySet<string> = new Set([
  "meta-preview",
  "open-graph-generator",
  "robots-txt-generator",
  "hreflang-validator",
  "hreflang-generator",
  "canonical-generator",
]);

export interface SectionView {
  id: string;
  title: string;
  checks: readonly Check[];
  fix?: { slug: string; label: string };
  extra?: ReactNode;
  /** Summary shown while the section has no checks yet ("Checking…", "Not measured yet"). */
  note?: string;
}

function sectionSummary(checks: readonly Check[]): { text: string; tone: string; dot: string } {
  const err = checks.filter((c) => c.level === "err").length;
  const warn = checks.filter((c) => c.level === "warn").length;
  const ok = checks.filter((c) => c.level === "ok").length;
  if (err || warn) {
    const parts = [err && `${err} to fix`, warn && `${warn} to improve`].filter(Boolean).join(" · ");
    return { text: parts, tone: err ? "text-[#f0a892]" : "text-clay-light", dot: err ? "bg-[#e0795f]" : "bg-[#e0a072]" };
  }
  if (checks.length && checks.every((c) => c.level === "skip")) return { text: "Not checked", tone: "text-text-faint", dot: "bg-text-faint" };
  if (ok) return { text: `All good · ${ok} passed`, tone: "text-success-text", dot: "bg-success" };
  return { text: "Nothing to fix", tone: "text-text-faint", dot: "bg-text-faint" };
}

/** Issues first, then the rest; a section with no issues starts folded. */
export function SectionCard({
  view,
  open,
  onToggle,
  openRow,
  onToggleRow,
  ctx,
  onFix,
}: {
  view: SectionView;
  open: boolean;
  onToggle: () => void;
  openRow: number | null;
  onToggleRow: (index: number) => void;
  ctx: FixContext;
  /** Hands this page to the fixing tool before the link navigates. */
  onFix?: (slug: string) => void;
}) {
  const [showPassed, setShowPassed] = useState(false);
  const sum = view.note && !view.checks.length ? { text: view.note, tone: "text-text-faint", dot: "bg-text-faint" } : sectionSummary(view.checks);
  const indexed = view.checks.map((check, index) => ({ check, index }));
  const issues = indexed.filter((x) => x.check.level === "err" || x.check.level === "warn").sort((a, b) => Number(b.check.level === "err") - Number(a.check.level === "err"));
  const notes = indexed.filter((x) => x.check.level === "info" || x.check.level === "skip");
  const passed = indexed.filter((x) => x.check.level === "ok");
  const hasIssues = issues.length > 0;
  const bodyId = `seo-sec-body-${view.id}`;

  return (
    <section id={`seo-sec-${view.id}`} aria-labelledby={`seo-sec-h-${view.id}`} className="scroll-mt-20 overflow-hidden rounded-xl border border-white/8 bg-[#141413]">
      <div className="flex items-center gap-2 pr-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={bodyId}
          className="flex min-h-12 min-w-0 grow items-center gap-2.5 px-3.5 text-left"
        >
          <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", sum.dot)} />
          <h2 id={`seo-sec-h-${view.id}`} className="m-0 shrink-0 text-[14px] [word-spacing:0.12em]">
            {view.title}
          </h2>
          <span className={cn("min-w-0 truncate text-[12.5px]", sum.tone)}>{sum.text}</span>
          <span className="grow" />
          <ChevronDown size={15} aria-hidden className={cn("shrink-0 text-text-faint transition-transform", open && "rotate-180")} />
        </button>
        {view.fix && hasIssues && (
          <Link href={`/tools/${view.fix.slug}`} onClick={() => onFix?.(view.fix?.slug ?? "")} className="hidden shrink-0 items-center gap-1 px-1.5 text-[12.5px] text-text-tertiary hover:text-text sm:inline-flex">
            Fix in {view.fix.label} <ArrowRight size={13} aria-hidden />
          </Link>
        )}
      </div>
      {open && (
        <div id={bodyId} className="flex flex-col gap-1.5 px-3.5 pb-3.5">
          {issues.map(({ check, index }) => (
            <IssueRow
              key={index}
              id={`seo-issue-${view.id}-${index}`}
              check={check}
              guide={guideFor(check, ctx, view.id)}
              open={openRow === index}
              onToggle={() => onToggleRow(index)}
              onFix={onFix}
            />
          ))}
          {notes.map(({ check, index }) => (
            <PlainRow key={index} check={check} />
          ))}
          {passed.length > 0 &&
            (hasIssues && !showPassed ? (
              <button type="button" onClick={() => setShowPassed(true)} className="self-start px-1 py-1 text-[12.5px] font-semibold text-success-text/80 hover:text-success-text">
                ✓ {passed.length} passed — show
              </button>
            ) : (
              passed.map(({ check, index }) => <PlainRow key={index} check={check} />)
            ))}
          {view.extra}
        </div>
      )}
    </section>
  );
}

function PlainRow({ check }: { check: Check }) {
  const tone = CHECK_TONE[check.level];
  return (
    <div className="flex items-start gap-2.5 rounded-[9px] px-3 py-2">
      <span aria-hidden="true" className={cn("w-3.5 shrink-0 text-center font-bold", tone.text)}>
        {tone.icon}
      </span>
      <span className="min-w-0 text-[13px] leading-normal break-words text-text-muted">{check.text}</span>
    </div>
  );
}

function IssueRow({
  id,
  check,
  guide,
  open,
  onToggle,
  onFix,
}: {
  id: string;
  check: Check;
  guide: ReturnType<typeof guideFor>;
  open: boolean;
  onToggle: () => void;
  onFix?: (slug: string) => void;
}) {
  const tone = CHECK_TONE[check.level];
  const panelId = `${id}-fix`;
  return (
    <div id={id} className={cn("scroll-mt-24 rounded-[10px]", tone.bg)}>
      <div className="flex items-start gap-2.5 px-3 py-2.5">
        <span aria-hidden="true" className={cn("w-3.5 shrink-0 text-center font-bold", tone.text)}>
          {tone.icon}
        </span>
        <span className="sr-only">{check.level === "err" ? "Error" : "Warning"}: </span>
        <span className="min-w-0 grow text-[13px] leading-normal break-words text-text-key">{check.text}</span>
        {guide && (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={panelId}
            className="-my-1 inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-semibold whitespace-nowrap text-text-tertiary transition-colors hover:bg-white/[.06] hover:text-text"
          >
            How to fix
            <ChevronDown size={13} aria-hidden className={cn("transition-transform", open && "rotate-180")} />
          </button>
        )}
      </div>
      {guide && open && (
        <div id={panelId} className="mx-3 mb-3 flex flex-col gap-2.5 rounded-[9px] border border-white/[.07] bg-[#0f0f0e] p-3 text-[13px] leading-relaxed">
          <p className="m-0 text-text-muted">
            <span className="font-semibold text-text-strong">Why it matters. </span>
            {guide.why}
          </p>
          <p className="m-0 text-text-muted">
            <span className="font-semibold text-text-strong">How to fix. </span>
            {guide.how}
          </p>
          {guide.snippet && (
            <div className="relative">
              <pre className="m-0 overflow-x-auto rounded-lg bg-black/40 py-2.5 pr-11 pl-3 font-mono text-code leading-[1.6] whitespace-pre text-text-key">{guide.snippet}</pre>
              <button
                type="button"
                onClick={() => void copyText(guide.snippet ?? "", "Snippet copied")}
                aria-label="Copy snippet"
                className="absolute top-1.5 right-1.5 flex size-8 items-center justify-center rounded-md text-text-faint hover:bg-white/[.07] hover:text-text"
              >
                <Copy size={14} aria-hidden />
              </button>
            </div>
          )}
          {guide.tool && (
            <Link href={`/tools/${guide.tool.slug}`} onClick={() => onFix?.(guide.tool?.slug ?? "")} className="inline-flex items-center gap-1 self-start text-[12.5px] font-semibold text-clay-light hover:underline">
              {HANDS_OVER.has(guide.tool.slug) ? "Open it in the" : "Build it in the"} {guide.tool.label} <ArrowRight size={13} aria-hidden />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------- empty state */

const AREAS: readonly { icon: LucideIcon; title: string; text: string }[] = [
  { icon: ShieldCheck, title: "Indexing", text: "noindex, X-Robots-Tag, robots.txt, canonical" },
  { icon: Search, title: "Search result", text: "Title and description width, favicon, site name" },
  { icon: FileText, title: "Content", text: "Word count, heading outline, JavaScript-only pages" },
  { icon: Link2, title: "Links", text: "Internal and external, nofollow, links with no text" },
  { icon: ImageIcon, title: "Images", text: "Missing alt text, missing sizes (layout shift)" },
  { icon: Share2, title: "Sharing", text: "Open Graph and X cards, share image size and reach" },
  { icon: Braces, title: "Structured data", text: "JSON-LD syntax and Google's required fields" },
  { icon: Zap, title: "Speed basics", text: "HTML size, compression, response time, blocking scripts" },
  { icon: Lock, title: "Security", text: "https, HSTS, mixed content" },
  { icon: Bot, title: "AI crawlers", text: "Which AI search and training bots robots.txt lets in" },
  { icon: Languages, title: "Languages", text: "hreflang codes and return links" },
  { icon: Globe, title: "Site setup", text: "http/https and www redirects, sitemap, llms.txt" },
  { icon: Gauge, title: "Core Web Vitals", text: "Real-visitor LCP, INP and CLS, plus a lab test" },
  { icon: FileText, title: "Response and basics", text: "Status, redirects, lang, viewport, app icons" },
];

export interface RecentCheck {
  url: string;
  score: number;
  at: number;
}

function scoreTone(score: number): string {
  if (score >= 90) return "text-success-text";
  if (score >= 50) return "text-clay-light";
  return "text-error-text";
}

function ago(at: number, now: number): string {
  const m = Math.round((now - at) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

/** What gets checked, recent checks, and examples to try. */
export function EmptyState({ examples, recent, onPick, now }: { examples: readonly string[]; recent: readonly RecentCheck[]; onPick: (url: string) => void; now: number }) {
  return (
    <div className="flex flex-col gap-5 py-2">
      {recent.length > 0 && (
        <section aria-labelledby="seo-recent">
          <h2 id="seo-recent" className="m-0 mb-2 text-[13px] text-text-tertiary">
            Recent checks
          </h2>
          <ul className="m-0 grid list-none gap-1.5 p-0 sm:grid-cols-2">
            {recent.map((r) => (
              <li key={r.url}>
                <button
                  type="button"
                  onClick={() => onPick(r.url)}
                  className="flex w-full items-center gap-3 rounded-[10px] border border-white/8 bg-[#141413] px-3 py-2.5 text-left transition-colors hover:border-white/15"
                >
                  <span className={cn("w-8 shrink-0 text-center font-mono text-[14px] font-bold", scoreTone(r.score))}>
                    {r.score}
                  </span>
                  <span className="min-w-0 grow truncate font-mono text-[13px] text-text-strong">{r.url.replace(/^https?:\/\//, "")}</span>
                  <span className="shrink-0 text-[12px] text-text-faint">{ago(r.at, now)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="seo-areas">
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="seo-areas" className="m-0 text-[15px]">
            What it checks
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[12.5px] text-text-faint">Try:</span>
            {examples.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => onPick(ex)}
                className="min-h-8 rounded-full border border-white/12 px-3 font-mono text-[12.5px] text-text-strong transition-colors hover:border-white/25"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
        <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {AREAS.map((a) => (
            <li key={a.title} className="flex gap-3 rounded-[10px] border border-white/[.06] bg-[#141413] p-3">
              <a.icon size={17} aria-hidden className="mt-0.5 shrink-0 text-cat-teal" />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[13.5px] font-semibold text-text-strong">{a.title}</span>
                <span className="text-[12.5px] leading-snug text-text-faint">{a.text}</span>
              </span>
            </li>
          ))}
          <li className="flex gap-3 rounded-[10px] border border-dashed border-white/[.08] p-3">
            <Wrench size={17} aria-hidden className="mt-0.5 shrink-0 text-clay-light" />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[13.5px] font-semibold text-text-strong">How to fix</span>
              <span className="text-[12.5px] leading-snug text-text-faint">Every issue explains why it matters, with code to copy</span>
            </span>
          </li>
        </ul>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------- phase 3 */

const RATING_TONE = { good: "text-success-text", ni: "text-clay-light", poor: "text-error-text" } as const;
const RATING_WORD = { good: "Good", ni: "Needs work", poor: "Poor" } as const;

function scoreRating(score: number): keyof typeof RATING_TONE {
  if (score >= 90) return "good";
  if (score >= 50) return "ni";
  return "poor";
}

const LOADING_LABEL = "Measuring… (15–60 s)";
function runLabel(loading: boolean, done: boolean): string {
  if (loading) return LOADING_LABEL;
  return done ? "Measure again" : "Measure with PageSpeed Insights";
}

/** Address variants and sitemap files, as read by the site check. */
export function SiteDetails({ info }: { info: SiteInfo }) {
  const short = (u: string) => u.replace(/^https?:\/\//, "");
  return (
    <div className="mt-1 flex flex-col gap-2.5">
      <div className="rounded-lg bg-[#0d0d0c] p-2.5">
        <p className="m-0 mb-1.5 text-[12px] font-semibold text-text-tertiary">Typed as</p>
        <ul className="m-0 flex list-none flex-col gap-1 p-0 font-mono text-[12.5px]">
          {info.variants.map((v) => (
            <li key={v.start} className="flex min-w-0 flex-wrap items-baseline gap-x-2">
              <span className="text-text-strong">{v.start}</span>
              <span className="text-text-faint">→</span>
              {v.error ? (
                <span className="text-text-faint">{v.error}</span>
              ) : (
                <span className="min-w-0 break-all text-text-muted">
                  {(v.hops ?? []).map((h) => h.status).join(" → ")} {v.finalUrl && v.finalUrl !== v.start ? short(v.finalUrl) : ""}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
      {info.sitemaps.length > 0 && (
        <div className="rounded-lg bg-[#0d0d0c] p-2.5">
          <p className="m-0 mb-1.5 text-[12px] font-semibold text-text-tertiary">Sitemap files read</p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 font-mono text-[12.5px]">
            {info.sitemaps.map((f) => (
              <li key={f.url} className="flex min-w-0 flex-wrap gap-x-2">
                <span className="min-w-0 break-all text-text-strong">{short(f.url)}</span>
                <span className="text-text-faint">
                  {f.kind === "urlset" && `${f.count.toLocaleString("en")} URLs`}
                  {f.kind === "index" && `index of ${f.count} files`}
                  {f.kind === "missing" && `not found (${f.status})`}
                  {f.kind === "invalid" && "not a sitemap"}
                  {f.kind === "compressed" && "gzip, not read"}
                  {f.kind === "error" && (f.error ?? `answers ${f.status}`)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** The on-demand broken-link check: a button, then what it found. */
export function LinksPanel({ state, onRun }: { state: { loading: boolean; error: string; data: LinksInfo | null } | null; onRun: () => void }) {
  if (!state || (!state.data && !state.loading)) {
    return (
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-dashed border-white/10 p-2.5">
        <button
          type="button"
          onClick={onRun}
          className="inline-flex min-h-9 items-center gap-2 rounded-[9px] border border-white/12 bg-white/[.04] px-3 text-[13px] font-semibold text-text hover:bg-white/[.08]"
        >
          <Link2 size={14} aria-hidden /> Check links for errors
        </button>
        <span className="text-[12px] text-text-faint">
          {state?.error ? <span className="text-[#f0a892]">{state.error} </span> : null}
          Up to 40 links, headers only, through our server.
        </span>
      </div>
    );
  }
  if (state.loading) {
    return (
      <p role="status" className="m-0 mt-1 animate-pulse text-[12.5px] text-text-faint">
        Checking up to 40 links… this takes 5–20 s.
      </p>
    );
  }
  const d = state.data;
  if (!d) return null;
  const s = summarizeLinks(d);
  const row = (r: LinksInfo["results"][number]) => (
    <li key={r.url} className="flex min-w-0 gap-2">
      <span className="w-12 shrink-0 text-[#f0a892]">{r.error ? "—" : r.status}</span>
      <span className="min-w-0 break-all text-text-muted">{r.url}</span>
    </li>
  );
  return (
    <div className="mt-1 flex flex-col gap-2">
      {s.broken.length > 0 && (
        <div className="rounded-lg bg-[#0d0d0c] p-2.5">
          <p className="m-0 mb-1.5 text-[12px] font-semibold text-text-tertiary">Broken links</p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 font-mono text-[12.5px]" aria-label="Broken links">
            {s.broken.map(row)}
          </ul>
        </div>
      )}
      {s.walled.length > 0 && (
        <details>
          <summary className="cursor-pointer text-[12.5px] text-text-tertiary hover:text-text">Refused our checker ({s.walled.length})</summary>
          <ul className="m-0 mt-2 flex list-none flex-col gap-1 rounded-lg bg-[#0d0d0c] p-2.5 font-mono text-[12.5px]">{s.walled.map(row)}</ul>
        </details>
      )}
      {s.redirected.length > 0 && (
        <details>
          <summary className="cursor-pointer text-[12.5px] text-text-tertiary hover:text-text">Internal links that redirect ({s.redirected.length})</summary>
          <ul className="m-0 mt-2 flex list-none flex-col gap-1 rounded-lg bg-[#0d0d0c] p-2.5 font-mono text-[12.5px]">
            {s.redirected.map((r) => (
              <li key={r.url} className="min-w-0 break-all text-text-muted">
                {r.url} → {r.finalUrl}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Metric({ label, value, rating }: { label: string; value: string; rating?: keyof typeof RATING_TONE }) {
  return (
    <div className="flex min-w-[96px] flex-1 flex-col gap-0.5 rounded-lg bg-[#0d0d0c] px-3 py-2">
      <span className="text-[11.5px] text-text-faint">{label}</span>
      <span className={cn("font-mono text-[16px] font-bold", rating ? RATING_TONE[rating] : "text-text-strong")}>{value}</span>
      {rating && <span className={cn("text-[11px]", RATING_TONE[rating])}>{RATING_WORD[rating]}</span>}
    </div>
  );
}

/** Core Web Vitals: run PageSpeed Insights from the browser, then show real-user and lab numbers. */
export function VitalsPanel({
  url,
  strategy,
  onStrategy,
  onRun,
  state,
}: {
  url: string;
  strategy: Strategy;
  onStrategy: (s: Strategy) => void;
  onRun: () => void;
  state: { loading: boolean; error: string; data: Vitals | null } | null;
}) {
  const v = state?.data && state.data.strategy === strategy ? state.data : null;
  const loading = state?.loading ?? false;
  return (
    <div className="mt-1 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Device" className="flex gap-0.5 rounded-[10px] border border-border-subtle bg-[#0d0d0c] p-[3px]">
          {(["mobile", "desktop"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={strategy === s}
              onClick={() => onStrategy(s)}
              disabled={loading}
              className={cn("min-h-8 rounded-[7px] px-3 text-[12.5px] font-semibold", strategy === s ? "bg-selected text-text" : "text-text-tertiary hover:text-text")}
            >
              {s === "mobile" ? "Phone" : "Desktop"}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onRun}
          disabled={loading}
          className="inline-flex min-h-9 items-center gap-2 rounded-[9px] border border-white/12 bg-white/[.04] px-3 text-[13px] font-semibold text-text hover:bg-white/[.08] disabled:opacity-60"
        >
          <Gauge size={14} aria-hidden className={loading ? "animate-pulse" : undefined} />
          {runLabel(loading, Boolean(v))}
        </button>
        <a
          href={`https://pagespeed.web.dev/analysis?url=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[12.5px] text-text-tertiary underline decoration-white/20 underline-offset-2 hover:text-text"
        >
          Full report ↗
        </a>
      </div>
      {!v && !loading && (
        <p className="m-0 text-[12.5px] text-text-faint">
          {state?.error ? <span className="text-[#f0a892]">{state.error} </span> : null}
          Sends this page&apos;s URL from your browser to Google, which loads the page and returns real-visitor data (if it has enough) and a lab test.
        </p>
      )}
      {v && (
        <>
          {v.field ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-text-tertiary">
                Real visitors, last 28 days{v.field.scope === "origin" ? " (whole site; not enough data for this page)" : ""}
              </span>
              <div className="flex flex-wrap gap-2">
                {v.field.metrics.map((m) => (
                  <Metric key={m.name} label={m.name} value={formatMetric(m.name, m.p75)} rating={m.rating} />
                ))}
              </div>
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-text-tertiary">Lab test ({v.strategy === "mobile" ? "simulated mid-range phone" : "desktop"})</span>
            <div className="flex flex-wrap gap-2">
              {v.score !== null && <Metric label="Performance" value={String(v.score)} rating={scoreRating(v.score)} />}
              {v.lab.lcp !== null && <Metric label="LCP" value={formatMetric("LCP", v.lab.lcp)} rating={rate("LCP", v.lab.lcp)} />}
              {v.lab.tbt !== null && <Metric label="Blocking time" value={formatMetric("TBT", v.lab.tbt)} />}
              {v.lab.cls !== null && <Metric label="CLS" value={formatMetric("CLS", v.lab.cls)} rating={rate("CLS", v.lab.cls)} />}
              {v.lab.fcp !== null && <Metric label="First paint" value={formatMetric("FCP", v.lab.fcp)} />}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
