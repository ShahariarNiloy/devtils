"use client";

import { BookOpen, Gauge, Maximize2, Minimize2 } from "lucide-react";
import Link from "next/link";
import { memo } from "react";
import { Tooltip } from "@/components/primitives/tooltip";
import { cn } from "@/lib/cn";
import type { Tool } from "@/lib/tools-registry";
import { CATEGORY_TINT, TOOL_PRESENTATION, type Tint } from "@/lib/tools/presentation";
import { KeyIcon, toolIcon } from "@/components/shared/key-icon";
import { categoryAnchor } from "@/lib/tools/category-url";

const TINT_TEXT: Record<Tint, string> = {
  clay: "text-cat-clay",
  teal: "text-cat-teal",
  sage: "text-cat-sage",
  rose: "text-cat-rose",
};

export { categoryAnchor } from "@/lib/tools/category-url";


interface ToolShellHeaderProps {
  tool: Tool;
  /** Kept for callers; the compact header has one layout. */
  titleStyle?: "stacked" | "inline";
  onOpenGuide: () => void;
  /** Whether the tool currently fills the window. */
  fullWindow: boolean;
  onToggleFullWindow: () => void;
}

const PILL =
  "inline-flex h-8 items-center gap-2 rounded-full border border-border px-2.5 text-[13px] font-medium text-text-tertiary transition-colors hover:border-border-strong hover:text-text";

/**
 * The tool's title, inside the site bar (ToolShell passes it to <Header>):
 * keycap glyph · category / title · tagline (wide screens, truncated) ·
 * tested limit, "How to use" and "Fit to window". Labels collapse to icons
 * below lg; search is the bar's own.
 */
export const ToolShellHeader = memo(function ToolShellHeader({ tool, onOpenGuide, fullWindow, onToggleFullWindow }: ToolShellHeaderProps) {
  const tagline = TOOL_PRESENTATION[tool.slug]?.tagline ?? tool.description;
  const tint = TINT_TEXT[CATEGORY_TINT[tool.category]];

  return (
    <div className="flex h-full min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
      <span
        aria-hidden="true"
        className={cn("surface-key flex size-8 shrink-0 items-center justify-center rounded-[9px] font-mono text-xs", tint)}
      >
        <KeyIcon icon={toolIcon(tool.slug)} box={32} />
      </span>
      <div className="flex min-w-0 flex-1 items-baseline gap-2 overflow-hidden whitespace-nowrap">
        <nav aria-label="Breadcrumb" className="hidden shrink-0 text-[13px] text-text-faint md:block">
          <Link href={categoryAnchor(tool.category)} className="text-text-faint hover:text-text">{tool.category}</Link>
          <span aria-hidden="true"> /</span>
        </nav>
        <h1 className="m-0 min-w-0 truncate font-sans sm:shrink-0 text-[16px] leading-[1.2] font-bold tracking-[-0.02em] sm:text-[17px]">{tool.name}</h1>
        <span className="hidden min-w-0 shrink-[100] truncate text-[13px] text-text-faint 2xl:inline">{tagline}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {tool.testedLimit && (
          <Link
            href={`/benchmarks#${tool.slug}`}
            title="The largest input that worked in every run of our benchmark. See how it was measured."
            aria-label={`${tool.testedLimit}: how it was measured`}
            className={cn(PILL, "hidden md:inline-flex")}
          >
            <Gauge size={14} aria-hidden />
            <span className="hidden lg:inline">{tool.testedLimit}</span>
          </Link>
        )}
        <button type="button" onClick={onOpenGuide} aria-label="How to use" className={PILL}>
          <BookOpen size={14} aria-hidden />
          <span className="hidden lg:inline">How to use</span>
        </button>
        <Tooltip content={fullWindow ? "Exit full window (Esc)" : "Fit the tool to the window"} side="bottom">
          <button
            type="button"
            onClick={onToggleFullWindow}
            aria-pressed={fullWindow}
            aria-label={fullWindow ? "Exit full window" : "Fit tool to window"}
            className="hidden size-8 items-center justify-center rounded-full border border-border text-text-tertiary transition-colors hover:border-border-strong hover:text-text sm:inline-flex"
          >
            {fullWindow ? <Minimize2 size={15} aria-hidden /> : <Maximize2 size={15} aria-hidden />}
          </button>
        </Tooltip>
      </div>
    </div>
  );
});
