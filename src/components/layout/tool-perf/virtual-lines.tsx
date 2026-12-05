"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useVirtualList } from "./use-virtual-list";

/** Row height of `font-mono text-base leading-[1.7]` (16px × 1.7). */
export const CODE_ROW_PX = 27;

interface Props {
  /** Number of lines. */
  count: number;
  /** Renders line `i` (0-based). Called only for lines in view. */
  renderLine: (i: number) => ReactNode;
  /** Scroll viewport height (CSS). */
  height?: string;
  className?: string;
  ariaLabel?: string;
}

/**
 * The shared virtualised output: a fixed-row window over `count` lines,
 * so a 100,000-line result costs the same to show as a 30-line one. Lines
 * don't wrap (wrapping would break the fixed row height); long lines
 * scroll sideways.
 */
export function VirtualLines({ count, renderLine, height = "min(70vh, 640px)", className, ariaLabel }: Props) {
  const { scrollRef, onScroll, totalHeight, offsetY, startIndex, endIndex } = useVirtualList(count, CODE_ROW_PX, 12);
  const rows: ReactNode[] = [];
  for (let i = startIndex; i < endIndex; i++) {
    rows.push(
      <div key={i} className="flex" style={{ height: CODE_ROW_PX }}>
        <span aria-hidden="true" className="w-12 shrink-0 pr-2.5 text-right text-text-ghost select-none sm:w-14">
          {i + 1}
        </span>
        <span className="pr-3 whitespace-pre">{renderLine(i)}</span>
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
      className={cn("overflow-auto font-mono text-base leading-[1.7]", className)}
      style={{ height }}
    >
      <div style={{ height: totalHeight, position: "relative", minWidth: "max-content" }}>
        <div style={{ transform: `translateY(${offsetY}px)` }}>{rows}</div>
      </div>
    </div>
  );
}
