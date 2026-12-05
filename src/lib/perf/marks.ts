/**
 * Timing marks shared by every tool. A tool (through the shared hooks)
 * reports "input changed → result on screen" here; the mark shows up in
 * DevTools' Performance panel as `utilyx:<slug>` and, when real-user
 * timings are switched on (see rum.ts), is passed to the reporter.
 *
 * Only the duration and a size bucket are ever recorded, never the input.
 */
import { sizeBucket, type SizeBucket } from "./thresholds";

export interface ToolTiming {
  slug: string;
  /** Input change to result on screen, in ms. */
  ms: number;
  bucket: SizeBucket;
  /** "sync" (main thread) or "worker". */
  path: "sync" | "worker";
}

type Listener = (t: ToolTiming) => void;
const listeners = new Set<Listener>();

/** Subscribe to tool timings. Returns an unsubscribe function. */
export function onToolTiming(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Record one tool timing: a User Timing measure, plus any subscribers. */
export function recordToolTiming(slug: string, startedAt: number, chars: number, path: ToolTiming["path"]): void {
  if (typeof performance === "undefined") return;
  const end = performance.now();
  const ms = end - startedAt;
  try {
    performance.measure(`utilyx:${slug}`, { start: startedAt, end, detail: { path } });
  } catch {
    // Older browsers without measure options: the subscribers still get it.
  }
  const t: ToolTiming = { slug, ms, bucket: sizeBucket(chars), path };
  for (const l of listeners) l(t);
}
