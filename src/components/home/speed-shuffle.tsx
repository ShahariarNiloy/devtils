"use client";

import Link from "next/link";
import { useState } from "react";
import { Shuffle } from "lucide-react";
// Type only: the page passes the measured cases in (results are server-only).
import type { SpeedHighlight } from "@/lib/perf/claims";

/** "1.3 s" for a second or more, "488 ms" below. */
function short(ms: number): { value: string; unit: string } {
  return ms < 1000 ? { value: String(ms), unit: "ms" } : { value: (ms / 1000).toFixed(1), unit: "s" };
}

/**
 * The lead figure of the numbers section: one tool's measured time, with a
 * Shuffle button that shows another tool's. Every figure is a median from
 * the benchmark run, passed in from the server.
 */
export function SpeedShuffle({ items }: { items: readonly SpeedHighlight[] }) {
  const [i, setI] = useState(0);
  const cur = items[i];
  const { value, unit } = short(cur.ms);

  const next = () => {
    if (items.length < 2) return;
    // A different tool every press.
    let n = i;
    while (n === i) n = Math.floor(Math.random() * items.length);
    setI(n);
  };

  return (
    <div className="flex flex-col gap-5">
      <p aria-live="polite" className="m-0 flex flex-col gap-5">
        <span key={i} className="animate-slide-up font-display text-[clamp(72px,9vw,128px)] leading-[0.9] text-clay-light tabular-nums">
          {value}
          <span className="ml-2 text-[0.4em] text-text-faint">{unit}</span>
        </span>
        <span key={`c${i}`} className="animate-in-fade max-w-[440px] text-lg text-text-muted">
          <Link href={`/tools/${cur.slug}`} className="font-semibold text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
            {cur.tool}
          </Link>
          , {cur.input}
          <br />
          <span className="text-[15px] text-text-faint">Median time to result</span>
        </span>
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={next}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-border-strong px-4 text-sm font-semibold text-text transition-[background-color,transform] duration-150 hover:bg-surface-soft active:scale-[0.97]"
        >
          <Shuffle aria-hidden="true" size={16} strokeWidth={1.75} />
          Shuffle
        </button>
        <Link href="/benchmarks" className="btn-action inline-flex min-h-11 items-center rounded-[10px] px-4 text-sm font-semibold">
          See benchmarks for every tool
        </Link>
      </div>
    </div>
  );
}
