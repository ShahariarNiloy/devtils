/**
 * Typed access to the harness results (benchmarks.json, written by
 * `pnpm perf:summary`). Server-side only: import it from server
 * components, never from a client component (it would ship the whole
 * file to the browser).
 */
import data from "./benchmarks.json";

export type Condition = "desktop" | "cpu4x";

export interface BenchCase {
  id: string;
  label: string;
  kind: string;
  size: number;
  condition: string;
  runs: number;
  ok: number;
  /** [median, p95] ms; -1 when no run worked. */
  ttr: number[];
  freeze: number[];
  blocked: number[];
  delayP75: number;
  passAll: boolean;
  /** Set when some runs didn't work: refused on purpose (with a message) or failed (crash, hang, timeout). */
  outcome?: { kind: "refused" | "failed"; why: string };
}

export interface BenchRung {
  label: string;
  size: number;
}

export interface BenchTool {
  slug: string;
  name: string;
  cls: string;
  testInput: string;
  maxOk: Partial<Record<string, BenchRung | null>>;
  breaking: Partial<Record<string, (BenchRung & { why: string }) | null>>;
  metrics: { works: boolean | null; freeze: boolean | null; blocked: boolean | null; ttr: boolean | null; delay: boolean | null };
  gate1mb: boolean | null;
  cases: BenchCase[];
}

export interface Benchmarks {
  generated: string;
  env: { date?: string; browser?: string; os?: string; cpu?: string; memoryGb?: number; viewport?: string };
  method: string;
  gate: { measured: number; passing: number; live: number };
  tools: BenchTool[];
}

export const BENCHMARKS = data as Benchmarks;

export function benchFor(slug: string): BenchTool | undefined {
  return BENCHMARKS.tools.find((t) => t.slug === slug && t.cases.length > 0);
}

/** Ladder labels that are input sizes ("49.9 MB", "2,000 pages", "10 × 12 MP photo"), not actions. */
const SIZE_LIKE = /\d/;

/**
 * The tested maximum shown on a tool page, e.g. "Tested to 49.9 MB".
 * Null when the tool hasn't been measured or its cases aren't sizes.
 */
export function testedLimitFor(slug: string): string | null {
  const t = benchFor(slug);
  const rung = t?.maxOk.desktop;
  if (!t || !rung || !SIZE_LIKE.test(rung.label) || t.cls === "C") return null;
  return `Tested to ${rung.label}`;
}
