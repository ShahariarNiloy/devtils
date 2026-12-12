/**
 * Speed wording on the site, generated from the harness results so every
 * number is a measured one (the speed plan's claim rules: name a number,
 * take it from the harness, state the conditions — the benchmarks page
 * linked beside each claim lists machine, browser, date and method).
 * Server-only (reads the results file).
 */
import { benchFor } from "./results";

export interface SpeedHighlight {
  slug: string;
  tool: string;
  /** What was put in, in plain words ("50 MB file", "one colour"). */
  input: string;
  /** Median desktop time to result, ms. */
  ms: number;
}

/**
 * Hand-picked cases for the home page's "Shuffle" preview: big inputs that
 * show how far a tool goes, mixed with everyday ones that show how quick it
 * feels. Each is a clean desktop measurement (every run worked); a case
 * that is missing or not clean is left out, so the list only ever shows
 * measured numbers. The JSON formatter's 50 MB case comes first.
 */
const HIGHLIGHT_CASES: [slug: string, caseId: string, input: string][] = [
  ["json-formatter", "size-49.9MB", "50 MB file"],
  ["color-converter", "single", "one colour"],
  ["compress-pdf", "size-100MB", "100 MB PDF"],
  ["jwt-decoder", "size-1KB", "typical signed token"],
  ["split-pdf", "pages-2000", "2,000-page PDF"],
  ["timestamp-converter", "single", "one timestamp"],
  ["base64", "size-50MB", "50 MB of text"],
  ["regex-tester", "size-1KB", "1 KB of log text"],
  ["json-schema", "size-50MB", "50 MB of JSON"],
  ["uuid-generator", "generate-default", "a fresh batch"],
  ["image-converter", "photos-1", "one 12 MP photo"],
  ["cron-parser", "single", "one expression"],
  ["json-diff", "size-25MB", "25 MB of JSON"],
  ["url-encoder", "size-1MB", "1 MB of query strings"],
  ["sitemap-validator", "urls-50000", "50,000-URL sitemap"],
  ["json-to-typescript", "size-1KB", "typical API response"],
  ["merge-pdf", "size-500MB", "500 MB of PDFs"],
  ["html-entity", "size-10MB", "10 MB of HTML"],
];

export const SPEED_HIGHLIGHTS: SpeedHighlight[] = HIGHLIGHT_CASES.flatMap(([slug, id, input]) => {
  const tool = benchFor(slug);
  const c = tool?.cases.find((x) => x.id === id && x.condition === "desktop" && x.ok === x.runs && x.runs > 0);
  return tool && c ? [{ slug, tool: tool.name, input, ms: c.ttr[0] }] : [];
});
