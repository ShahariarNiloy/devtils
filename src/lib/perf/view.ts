/**
 * Plain-language views of the harness results for the /benchmarks page:
 * what each timed job is, how long it took, the tool's limit, and how time
 * grows with input size. Inputs a tool refuses on purpose (over its limit)
 * are reported as the limit, never as a failed or slow result. Pure
 * functions over benchmarks.json types, so they can be tested without the
 * page.
 */
import type { BenchCase, BenchTool } from "./results";

export type Tier = "instant" | "fast" | "moment" | "slow" | "none";

export const TIER_LABEL: Record<Tier, string> = {
  instant: "Instant",
  fast: "Fast",
  moment: "A few seconds",
  slow: "Slow",
  none: "Didn't finish",
};

/** What each tier means, shown in the key. */
export const TIER_MEANS: Record<Exclude<Tier, "none">, string> = {
  instant: "under 0.1 s — feels immediate",
  fast: "under 1 s",
  moment: "1–5 s",
  slow: "over 5 s",
};

/** Upper bounds (ms, median time to result) of each tier. */
const INSTANT_MS = 100;
const FAST_MS = 1000;
const MOMENT_MS = 5000;

/** A freeze (longest stretch the page can't respond) above this is worth telling people about. */
export const NOTICEABLE_FREEZE_MS = 200;

export function tierFor(ms: number | undefined): Tier {
  if (ms === undefined || ms < 0) return "none";
  if (ms < INSTANT_MS) return "instant";
  if (ms < FAST_MS) return "fast";
  if (ms < MOMENT_MS) return "moment";
  return "slow";
}

/** "40 ms", "850 ms", "1.6 s", "18 s". */
export function duration(ms: number | undefined): string {
  if (ms === undefined || ms < 0) return "–";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = ms / 1000;
  return `${s < 10 ? s.toFixed(1) : Math.round(s)} s`;
}

/* --------------------------------------------------- what a job is */

/**
 * What a tool's size test does, so a row reads "Format SQL · 1 MB". Forms
 * (no size ladder) use their case labels as they are ("Generate new").
 */
const DOES: Record<string, string> = {
  "json-formatter": "Open and check JSON",
  "json-to-typescript": "Convert JSON to TypeScript",
  "json-to-zod": "Convert JSON to Zod",
  "json-to-go": "Convert JSON to Go",
  "json-to-python": "Convert JSON to Python",
  "json-to-rust": "Convert JSON to Rust",
  "json-to-yaml": "Convert JSON to YAML",
  "json-to-xml": "Convert JSON to XML",
  "json-to-csv": "Convert JSON to CSV",
  "json-schema": "Generate a schema",
  "json-diff": "Compare two JSON files",
  "yaml-to-json": "Convert YAML to JSON",
  "csv-to-json": "Convert CSV to JSON",
  "diff-checker": "Compare two texts",
  "jwt-decoder": "Decode a token",
  base64: "Encode to Base64",
  "url-encoder": "Encode a query string",
  "html-entity": "Encode HTML entities",
  "url-parser": "Parse a URL",
  "regex-tester": "Find matches",
  "case-converter": "Change case",
  "markdown-preview": "Render Markdown",
  "word-counter": "Count words",
  "sql-formatter": "Format SQL",
  "xml-formatter": "Format XML",
  "code-formatter": "Format JavaScript",
  "curl-to-code": "Convert a cURL command",
  "curl-to-fetch": "Convert a cURL command",
  "curl-to-axios": "Convert a cURL command",
  "curl-to-python": "Convert a cURL command",
  "curl-to-go": "Convert a cURL command",
  "curl-to-php": "Convert a cURL command",
  "curl-generator": "Build a cURL command",
  "seo-checker": "Check a pasted page",
  "hreflang-validator": "Check hreflang tags",
  "sitemap-validator": "Check a sitemap",
  "hreflang-sitemap": "Build an hreflang sitemap",
  "image-compressor": "Compress",
  "image-converter": "Convert",
  "blur-placeholder": "Make a blur placeholder",
  "compress-pdf": "Compress a PDF",
  "split-pdf": "Open a PDF to split",
  "sign-pdf": "Open a PDF to sign",
  "pdf-to-image": "Render the pages of a PDF",
  "merge-pdf": "Load PDFs to merge",
  "image-to-pdf": "Load images into a PDF",
};

/**
 * Jobs worth a line in the tool's row besides its typical one: the thing
 * people do next with the result.
 */
const KEY_JOBS: Record<string, readonly string[]> = {
  "json-formatter": ["action-format"],
  "sql-formatter": ["first-output-1mb"],
};

/** "Format SQL · 1 MB", "Compress · 1 × 12 MP photo", "Format (50 MB loaded)". */
export function jobLabel(tool: BenchTool, c: Pick<BenchCase, "kind" | "label">): string {
  const does = DOES[tool.slug];
  return c.kind === "size" && does ? `${does} · ${c.label}` : c.label;
}

/* ------------------------------------------------------- the limit */

const UNIT: Record<string, number> = { KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 };
/**
 * A limit on the whole input: "maximum 50 MB", "exceeds 50.0 MB limit", "is over 50.0 MB".
 * Not "Statements over 150 KB" (SQL's limit is per statement, not the input).
 */
const LIMIT_RE = /(?:maximum|is over)\s+(\d+(?:\.\d+)?)\s*(KB|MB|GB)|(\d+(?:\.\d+)?)\s*(KB|MB|GB)\s+limit/i;

/** The size limit a refusal message names ("maximum 50 MB", "exceeds 50.0 MB limit"), in bytes and words. */
export function parseLimit(why: string): { bytes: number; label: string } | null {
  const m = LIMIT_RE.exec(why);
  if (!m) return null;
  const n = Number(m[1] ?? m[3]);
  const unit = (m[2] ?? m[4]).toUpperCase();
  return { bytes: n * UNIT[unit], label: `${Number.isInteger(n) ? n : n.toFixed(1).replace(/\.0$/, "")} ${unit}` };
}

export interface Refusal {
  /** The test that was refused, e.g. "50-megapixel image". */
  label: string;
  /** The tool's own message. */
  why: string;
}

export interface ToolLimit {
  /** The size limit, when a refusal names one ("50 MB"). */
  size?: { bytes: number; label: string };
  /** Inputs the tool turned away on purpose, with its message. */
  refusals: Refusal[];
}

/**
 * A tool's message as one readable line. Runs before the probe read toast
 * titles and descriptions separately have them run together ("maximum 50 MB
 * This file is…") and end with a button's label ("…firstSwitch").
 */
export function tidyMessage(why: string): string {
  const text = why
    .replace(/\s+/g, " ")
    .trim()
    .replace(/([A-Za-z0-9)])\s+(This |Split )/g, "$1. $2")
    // A button label run into the text ends it: "…whitespace firstSwitch to MIME…".
    .replace(/([a-z])(Switch|Undo|Retry)\b.*$/, "$1.");
  // At most two sentences.
  const sentences = text.match(/(?:[^.!?]|[.!?](?!\s|$))+[.!?]+(?:\s|$)/g);
  return sentences && sentences.length >= 2 ? sentences.slice(0, 2).join("").trim() : text;
}

function refusedOnPurpose(c: BenchCase): boolean {
  return c.outcome?.kind === "refused" && c.ok === 0;
}

/** The tool's limits, from the inputs it refused on purpose (at full speed). */
export function limitsFor(tool: BenchTool): ToolLimit {
  const seen = new Set<string>();
  const refusals: Refusal[] = [];
  let size: ToolLimit["size"];
  for (const c of tool.cases) {
    if (c.condition !== "desktop" || !refusedOnPurpose(c) || seen.has(c.id)) continue;
    seen.add(c.id);
    const why = tidyMessage(c.outcome?.why ?? "");
    refusals.push({ label: c.label, why });
    const lim = parseLimit(why);
    if (lim && (!size || lim.bytes < size.bytes)) size = lim;
  }
  return { size, refusals };
}

/**
 * The tests shown for a tool: everything except inputs it refused on
 * purpose and, for text tools, tests sized over its limit (those are what
 * the limit says). File tools' sizes count pixels or pages, not the bytes a
 * per-file limit names, so only their refusals are left out.
 */
export function shownCases(tool: BenchTool): BenchCase[] {
  const { size } = limitsFor(tool);
  const overLimit = (c: BenchCase) => tool.cls === "A" && !!size && c.kind !== "action" && c.size > size.bytes;
  const refusedIds = new Set(tool.cases.filter((c) => c.condition === "desktop" && refusedOnPurpose(c)).map((c) => c.id));
  return tool.cases.filter((c) => !refusedIds.has(c.id) && !overLimit(c));
}

/* ------------------------------------------------------ typical job */

const worked = (c: BenchCase | undefined): c is BenchCase => !!c && c.ok > 0 && c.ttr[0] >= 0;

/**
 * The one job a tool is judged by on the page: 1 MB for text tools that were
 * tested at 1 MB; otherwise its smallest size case (one photo, a 20-page
 * PDF), its first action (forms), or its first case.
 */
export function typicalCaseId(tool: BenchTool): string | null {
  const desk = shownCases(tool).filter((c) => c.condition === "desktop");
  if (!desk.length) return null;
  if (desk.some((c) => c.id === "size-1MB")) return "size-1MB";
  const sizes = desk.filter((c) => c.kind === "size").sort((a, b) => a.size - b.size);
  if (sizes.length) return sizes[0].id;
  return (desk.find((c) => c.kind === "action") ?? desk[0]).id;
}

export interface Job {
  id: string;
  /** "Format SQL · 1 MB". */
  label: string;
  tier: Tier;
  /** Median time to result, full speed / CPU slowed 4× (ms; undefined if no run worked). */
  ms?: number;
  slowMs?: number;
  /** Longest freeze (median) at full speed, when it's long enough to notice. */
  freezeMs?: number;
  /** The test didn't finish (crash, hang, timeout) at full speed, with the reason. */
  failed?: string;
}

/** "no result after 60000 ms" → "we stopped waiting after 60 s"; crashes read as they are. */
export function failureText(why: string): string {
  const wait = /(\d{4,})\s*ms/.exec(why);
  if (/no (result|response)/i.test(why) && wait) return `we stopped waiting after ${duration(Number(wait[1]))}`;
  return why.replace(/^(crash|hang|timeout|wait):\s*/i, "");
}

function jobFor(tool: BenchTool, id: string): Job | null {
  const cases = shownCases(tool);
  const desk = cases.find((c) => c.id === id && c.condition === "desktop");
  if (!desk) return null;
  const slow = cases.find((c) => c.id === id && c.condition === "cpu4x");
  const ms = worked(desk) ? desk.ttr[0] : undefined;
  const freeze = worked(desk) ? desk.freeze[0] : undefined;
  return {
    id,
    label: jobLabel(tool, desk),
    tier: tierFor(ms),
    ms,
    slowMs: worked(slow) ? slow.ttr[0] : undefined,
    freezeMs: freeze !== undefined && freeze > NOTICEABLE_FREEZE_MS ? freeze : undefined,
    failed: desk.ok < desk.runs && desk.outcome?.kind === "failed" ? failureText(desk.outcome.why) : undefined,
  };
}

export function typicalFor(tool: BenchTool): Job | null {
  const id = typicalCaseId(tool);
  return id ? jobFor(tool, id) : null;
}

/** The extra jobs shown in a tool's row (Format, for the JSON formatter). */
export function keyJobsFor(tool: BenchTool): Job[] {
  return (KEY_JOBS[tool.slug] ?? []).flatMap((id) => jobFor(tool, id) ?? []);
}

/** Every job we timed for a tool, in ladder order then the special cases. */
export function jobsFor(tool: BenchTool): Job[] {
  const ids: string[] = [];
  for (const c of shownCases(tool)) if (c.condition === "desktop" && !ids.includes(c.id)) ids.push(c.id);
  return ids.flatMap((id) => jobFor(tool, id) ?? []);
}

/* ------------------------------------------------------ size scale */

export interface ScalePoint {
  label: string;
  size: number;
  /** Median ms at full speed; undefined when no run worked. */
  ms?: number;
}

/** Time against input size at full speed: the size ladder up to the tool's limit, smallest first. */
export function scaleFor(tool: BenchTool): ScalePoint[] {
  return shownCases(tool)
    .filter((c) => c.condition === "desktop" && c.kind === "size")
    .sort((a, b) => a.size - b.size)
    .map((c) => ({ label: c.label, size: c.size, ms: worked(c) ? c.ttr[0] : undefined }));
}

/** The largest size test that worked at full speed ("50 MB", "10 × 12 MP photo"); null for forms. */
export function largestFor(tool: BenchTool): string | null {
  if (tool.cls === "C") return null;
  const ok = scaleFor(tool).filter((p) => p.ms !== undefined);
  return ok.length ? ok[ok.length - 1].label : null;
}

/** The first size test that didn't finish at full speed (a failure, not a refusal). */
export function failsAt(tool: BenchTool): string | null {
  const p = scaleFor(tool).find((x) => x.ms === undefined);
  return p ? p.label : null;
}

/* --------------------------------------------------------- summary */

export interface Overview {
  measured: number;
  byTier: Record<Tier, number>;
  /** Tools whose typical job finishes in under a second, full speed / CPU slowed 4×. */
  underSecond: number;
  underSecondSlow: number;
}

export function overview(tools: readonly BenchTool[]): Overview {
  const byTier: Record<Tier, number> = { instant: 0, fast: 0, moment: 0, slow: 0, none: 0 };
  let measured = 0;
  let underSecond = 0;
  let underSecondSlow = 0;
  for (const t of tools) {
    const ty = typicalFor(t);
    if (!ty) continue;
    measured++;
    byTier[ty.tier]++;
    if (ty.ms !== undefined && ty.ms < FAST_MS) underSecond++;
    if (ty.slowMs !== undefined && ty.slowMs < FAST_MS) underSecondSlow++;
  }
  return { measured, byTier, underSecond, underSecondSlow };
}
