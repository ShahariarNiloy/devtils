/**
 * Size thresholds shared by every tool (the speed plan's "choose the path
 * by input size"). Pure constants and helpers; no React, no DOM.
 *
 * - Up to SYNC_MAX_CHARS, work runs synchronously on every keystroke with
 *   no debounce: below this size it costs less than a frame, and a debounce
 *   would only add latency.
 * - Above it, work goes to a Web Worker (or, where a tool has no worker
 *   yet, is debounced by LARGE_INPUT_DEBOUNCE_MS so typing stays smooth).
 * - Output is never rendered whole: above VIRTUALIZE_MIN_LINES it is
 *   windowed, above HIGHLIGHT_MAX_CHARS it is shown without colouring, and
 *   panes that can't window show at most PREVIEW_MAX_CHARS.
 */

/** Largest input (UTF-16 code units) processed synchronously on each keystroke. */
export const SYNC_MAX_CHARS = 100_000;

/** Debounce for inputs above SYNC_MAX_CHARS on tools that still run on the main thread. */
export const LARGE_INPUT_DEBOUNCE_MS = 250;

/** Above this many characters, output is shown without syntax colouring. */
export const HIGHLIGHT_MAX_CHARS = 100_000;

/** Above this many lines, output is windowed (only visible lines are in the DOM). */
export const VIRTUALIZE_MIN_LINES = 400;

/** Panes that show the whole text (no windowing) cut it to this many characters; Copy still gives everything. */
export const PREVIEW_MAX_CHARS = 20_000;

/** Show a progress indicator only when a job has run this long (shorter jobs would just flash). */
export const PROGRESS_DELAY_MS = 150;

/** Debounce to use for an input of `chars` characters on a main-thread tool. */
export function debounceFor(chars: number): number {
  return chars <= SYNC_MAX_CHARS ? 0 : LARGE_INPUT_DEBOUNCE_MS;
}

/** Should this input go to a worker? */
export function shouldUseWorker(chars: number): boolean {
  return chars > SYNC_MAX_CHARS;
}

export interface Preview {
  /** The text to render. */
  text: string;
  /** Characters left out (0 when the whole text fits). */
  hidden: number;
}

/** The first `max` characters of `s` (never splitting a surrogate pair), and how many were left out. */
export function previewOf(s: string, max = PREVIEW_MAX_CHARS): Preview {
  if (s.length <= max) return { text: s, hidden: 0 };
  let end = max;
  const c = s.charCodeAt(end - 1);
  if (c >= 0xd800 && c <= 0xdbff) end--;
  return { text: s.slice(0, end), hidden: s.length - end };
}

/**
 * One line of output, cut to `max` characters with a note saying how much
 * was left out. Windowing can't help with a single huge line (a minified
 * file, a big CDATA block): laying out a 10 MB line froze the page for 13 s.
 */
export function capLine(line: string, max = PREVIEW_MAX_CHARS): string {
  const { text, hidden } = previewOf(line, max);
  return hidden ? `${text} … ${hidden.toLocaleString("en")} more characters (Copy or Download gives everything)` : text;
}

/** Size bucket for timings: never the size itself, so a timing can't identify an input. */
export const SIZE_BUCKETS = ["<1KB", "1-100KB", "100KB-1MB", "1-10MB", "10-50MB", ">50MB"] as const;
export type SizeBucket = (typeof SIZE_BUCKETS)[number];

export function sizeBucket(bytes: number): SizeBucket {
  if (bytes < 1024) return "<1KB";
  if (bytes < 100 * 1024) return "1-100KB";
  if (bytes < 1024 * 1024) return "100KB-1MB";
  if (bytes < 10 * 1024 * 1024) return "1-10MB";
  if (bytes <= 50 * 1024 * 1024) return "10-50MB";
  return ">50MB";
}
