/** Small, dependency-free statistics and the doc's pass bars. */
import type { ToolClass } from "./tools";

/** Percentile with linear interpolation (p in 0..100). NaN for an empty list. */
export function percentile(values: number[], p: number): number {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return NaN;
  if (v.length === 1) return v[0];
  const idx = (p / 100) * (v.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return v[lo] + (v[hi] - v[lo]) * (idx - lo);
}

export const median = (v: number[]) => percentile(v, 50);

export type Metric = "longestFreeze" | "totalBlocked" | "timeToResult" | "inputDelay";

export interface Bars {
  longestFreeze: number;
  totalBlocked: number;
  /** null: the class sets no time-to-result bar for this case. */
  timeToResult: number | null;
  /** Compared against the 75th percentile (INP's "good" threshold). */
  inputDelay: number;
}

const KB100 = 100 * 1024;
const MB10 = 10 * 1024 * 1024;

/**
 * The pass bars for one case, from the doc's "What fast means" table and
 * its class table. `kind` distinguishes a field change (class C "action")
 * from bulk generation (class C "hard"/"size").
 */
export function barsFor(cls: ToolClass, sizeBytes: number, kind: "size" | "hard" | "action"): Bars {
  const totalBlocked = 200;
  const inputDelay = 200;
  if (cls === "A" || cls === "D") {
    if (sizeBytes <= KB100) return { longestFreeze: 50, totalBlocked, timeToResult: 100, inputDelay };
    return { longestFreeze: 200, totalBlocked, timeToResult: sizeBytes <= MB10 ? 1000 : null, inputDelay };
  }
  if (cls === "B") return { longestFreeze: 200, totalBlocked, timeToResult: null, inputDelay };
  // C: every field change under 50 ms; bulk generation under 200 ms of freeze.
  if (kind === "action") return { longestFreeze: 50, totalBlocked, timeToResult: 50, inputDelay };
  return { longestFreeze: 200, totalBlocked, timeToResult: null, inputDelay };
}

/** The doc's regression rule: the median got more than 10% worse. */
export function isRegression(baseline: number, current: number): boolean {
  if (!Number.isFinite(baseline) || !Number.isFinite(current)) return false;
  return current > baseline * 1.1;
}
