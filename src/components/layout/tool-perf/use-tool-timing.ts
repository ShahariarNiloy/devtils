"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { recordToolTiming } from "@/lib/perf/marks";
import { useToolSlug } from "./context";

const now = () => (typeof performance === "undefined" ? 0 : performance.now());

/**
 * Timing mark for tools with their own async path (not `useWorkerTask`):
 * "input changed" is the first render that sees `input`, "result" is the
 * commit where `ready` is true for it.
 */
export function useToolTimingMark(input: unknown, ready: boolean, size: number, path: "sync" | "worker" = "sync"): void {
  const slug = useToolSlug();
  // When this input was committed: a layout effect runs before paint without
  // the extra render a state update would cost on every keystroke.
  const start = useRef<{ input: unknown; t: number }>({ input: undefined, t: 0 });
  useLayoutEffect(() => {
    if (start.current.input !== input) start.current = { input, t: now() };
  }, [input]);
  const reported = useRef<unknown>(undefined);
  useEffect(() => {
    if (!ready || start.current.input !== input || reported.current === input) return;
    reported.current = input;
    recordToolTiming(slug, start.current.t, size, path);
  }, [ready, input, slug, size, path]);
}
