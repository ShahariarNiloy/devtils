"use client";

import { useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useVirtualList } from "./use-virtual-list";

/** Row height of `font-mono text-code leading-[1.7]` at 16px (touch screens). */
export const CODE_ROW_PX = 27;
/** The same at 14px (a mouse on a wide screen; see --code-size in globals.css). */
const CODE_ROW_PX_SMALL = 24;
const SMALL_CODE = "(min-width: 640px) and (pointer: fine)";

function subscribe(cb: () => void) {
  const mq = window.matchMedia(SMALL_CODE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
/** Row height matching the current code text size. */
function useCodeRowPx(): number {
  return useSyncExternalStore(
    subscribe,
    () => (window.matchMedia(SMALL_CODE).matches ? CODE_ROW_PX_SMALL : CODE_ROW_PX),
    () => CODE_ROW_PX,
  );
}

interface Props {
  /** Number of lines. */
  count: number;
  /** Renders line `i` (0-based). Called only for lines in view. */
  renderLine: (i: number) => ReactNode;
  /** Scroll viewport height (CSS). */
  height?: string;
  className?: string;
  ariaLabel?: string;
  /** Optional inline style per line (e.g. indent guides); `lineClass` goes with it. */
  lineStyle?: (i: number) => CSSProperties | undefined;
  lineClass?: string;
}

/**
 * The shared virtualised output: a fixed-row window over `count` lines,
 * so a 100,000-line result costs the same to show as a 30-line one. Lines
 * don't wrap (wrapping would break the fixed row height); long lines
 * scroll sideways.
 */
export function VirtualLines({ count, renderLine, height = "min(70vh, 640px)", className, ariaLabel, lineStyle, lineClass }: Props) {
  const rowPx = useCodeRowPx();
  const { scrollRef, onScroll, totalHeight, offsetY, startIndex, endIndex } = useVirtualList(count, rowPx, 12);
  const rows: ReactNode[] = [];
  for (let i = startIndex; i < endIndex; i++) {
    rows.push(
      <div key={i} className="flex" style={{ height: rowPx }}>
        <span aria-hidden="true" className="w-12 shrink-0 pr-2.5 text-right text-text-ghost select-none sm:w-14">
          {i + 1}
        </span>
        <span className={cn("pr-3 whitespace-pre", lineClass)} style={lineStyle?.(i)}>
          {renderLine(i)}
        </span>
      </div>,
    );
  }
  return (
    <div
      ref={scrollRef}
      onScroll={onScroll}
      role="region"
      aria-label={ariaLabel}
      tabIndex={0}
      className={cn("overflow-auto font-mono text-code leading-[1.7]", className)}
      style={{ height }}
    >
      <div style={{ height: totalHeight, position: "relative", minWidth: "max-content" }}>
        <div style={{ transform: `translateY(${offsetY}px)` }}>{rows}</div>
      </div>
    </div>
  );
}
