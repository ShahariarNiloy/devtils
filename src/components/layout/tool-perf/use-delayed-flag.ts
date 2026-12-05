"use client";

import { useEffect, useState } from "react";
import { PROGRESS_DELAY_MS } from "@/lib/perf/thresholds";

/**
 * True once `active` has stayed true for `delay` ms (shared PROGRESS_DELAY_MS
 * by default), so a progress indicator never flashes for quick jobs.
 */
export function useDelayedFlag(active: boolean, delay = PROGRESS_DELAY_MS): boolean {
  const [fired, setFired] = useState(false);
  useEffect(() => {
    if (!active) return;
    const t = window.setTimeout(() => setFired(true), delay);
    return () => {
      window.clearTimeout(t);
      setFired(false);
    };
  }, [active, delay]);
  return active && fired;
}
