/**
 * Real-user timings (loaded only when RUM_ENABLED is on; see rum-config.ts).
 *
 * Collects, per tool page:
 *  - INP: the slowest interaction's Event Timing duration (for pages with
 *    fewer than 50 interactions this is what web-vitals reports as INP),
 *  - each "input → result" timing from the shared tool hooks, with its
 *    size bucket and whether it ran on the main thread or in a worker,
 * and sends one small batch when the page is hidden. The batch holds the
 * tool slug, "mobile" or "desktop", and those numbers. Nothing else: no
 * input, no output, no URL beyond the slug, no identifiers.
 */
import { onToolTiming, type ToolTiming } from "./marks";
import { RUM_ENDPOINT } from "./rum-config";
import { SIZE_BUCKETS, type SizeBucket } from "./thresholds";

export interface RumBatch {
  v: 1;
  slug: string;
  device: "mobile" | "desktop";
  /** Largest interaction duration seen on the page, ms (rounded). Null if none. */
  inp: number | null;
  /** Tool timings: [ms, bucket, path]. At most MAX_TIMINGS per batch. */
  t: [number, SizeBucket, "sync" | "worker"][];
}

const MAX_TIMINGS = 50;
const SLUG_RE = /^[a-z0-9-]{1,64}$/;

/** Validate a batch (used by the API route; also keeps the client honest). */
export function parseRumBatch(value: unknown): RumBatch | null {
  if (!value || typeof value !== "object") return null;
  const b = value as Record<string, unknown>;
  const keys = Object.keys(b).sort().join(",");
  if (keys !== "device,inp,slug,t,v") return null;
  if (b.v !== 1 || typeof b.slug !== "string" || !SLUG_RE.test(b.slug)) return null;
  if (b.device !== "mobile" && b.device !== "desktop") return null;
  if (b.inp !== null && (typeof b.inp !== "number" || !Number.isFinite(b.inp) || b.inp < 0 || b.inp > 600_000)) return null;
  if (!Array.isArray(b.t) || b.t.length > MAX_TIMINGS) return null;
  for (const row of b.t) {
    if (!Array.isArray(row) || row.length !== 3) return null;
    const [ms, bucket, path] = row as unknown[];
    if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0 || ms > 600_000) return null;
    if (!SIZE_BUCKETS.includes(bucket as SizeBucket)) return null;
    if (path !== "sync" && path !== "worker") return null;
  }
  return b as unknown as RumBatch;
}

let started = false;

/** Start collecting for this page. Safe to call more than once. */
export function startRum(slug: string): () => void {
  if (started || typeof window === "undefined" || !SLUG_RE.test(slug)) return () => {};
  started = true;
  const device: RumBatch["device"] = window.matchMedia("(pointer: coarse)").matches ? "mobile" : "desktop";
  let inp: number | null = null;
  const timings: RumBatch["t"] = [];

  let po: PerformanceObserver | null = null;
  try {
    po = new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { interactionId?: number })[]) {
        if ((e.interactionId ?? 0) > 0) inp = Math.max(inp ?? 0, Math.round(e.duration));
      }
    });
    po.observe({ type: "event", buffered: true, durationThreshold: 40 } as PerformanceObserverInit);
  } catch {
    po = null;
  }

  const off = onToolTiming((t: ToolTiming) => {
    if (t.slug !== slug || timings.length >= MAX_TIMINGS) return;
    timings.push([Math.round(t.ms), t.bucket, t.path]);
  });

  const flush = () => {
    if (document.visibilityState !== "hidden" || (inp === null && !timings.length)) return;
    const batch: RumBatch = { v: 1, slug, device, inp, t: timings.splice(0) };
    navigator.sendBeacon?.(RUM_ENDPOINT, JSON.stringify(batch));
    inp = null;
  };
  document.addEventListener("visibilitychange", flush);

  return () => {
    flush();
    po?.disconnect();
    off();
    document.removeEventListener("visibilitychange", flush);
    started = false;
  };
}
