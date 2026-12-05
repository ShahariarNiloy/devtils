"use client";

import { RelatedToolsFooter } from "@/components/layout/related-tools-footer";
import { ToolShellHeader } from "@/components/layout/tool-shell-header";
import { pushRecent } from "@/components/primitives/command-palette";
import { cn } from "@/lib/cn";
import type { Tool } from "@/lib/tools-registry";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ToolGuide } from "@/components/layout/tool-guides";
import { ToolPerfProvider } from "@/components/layout/tool-perf/context";
import { useFocusFirstInput } from "@/components/layout/use-focus-first-input";
import { RUM_ENABLED } from "@/lib/perf/rum-config";

interface Props {
  tool: Tool;
  /** Optional sticky bottom action row (rendered inside a styled container). */
  actions?: ReactNode;
  children: ReactNode;
  /** Header title layout — see ToolShellHeader. */
  titleStyle?: "stacked" | "inline";
  /**
   * Use the window's full width. Default for every tool —
   * tools are workspaces; pass `wide={false}` for a narrow, form-like tool.
   */
  wide?: boolean;
  /** Curated related tools (seoData.relatedSlugs); defaults to same category. */
  relatedSlugs?: readonly string[];
  classNames?: {
    /** e.g. "hidden md:block" for tools that draw their own mobile app bar. */
    header?: string;
    body?: string;
  };
}

/** Desktop breakpoint (Tailwind lg), where tools fill the screen. */
const LG = 1024;
/** Gap above the tool once the page has scrolled to it (matches scroll-mt-4). */
const TOOL_GAP = 16;
/** The first ToolShell mount is the hard load, which TOOL_SCROLL already handled. */
let hydrated = false;

/**
 * Runs while the HTML is parsed, right after the tool's markup and before
 * the first paint: scroll so the tool sits 16px from the top. Skipped for
 * #anchors, back/forward and reloads (the browser restores those), and
 * below the lg breakpoint.
 */
const TOOL_SCROLL = `(function(){try{if(location.hash||innerWidth<${LG})return;var n=performance.getEntriesByType("navigation")[0];if(n&&n.type!=="navigate")return;var b=document.getElementById("tool-body");if(b)scrollTo(0,b.getBoundingClientRect().top+scrollY-${TOOL_GAP})}catch(e){}})()`;

/**
 * An inline script that runs during HTML parsing on the server render only
 * (Next "preventing flash" pattern): React won't run it on the client, and
 * the type swap keeps React from warning about a <script> in a component.
 */
function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * v2 per-tool page frame: header (glyph, breadcrumb, title, privacy pill),
 * the tool workspace, then related tools. Tracks the visit so the palette's
 * Recents stays useful. No entrance animation — tools are for using.
 */
export function ToolShell({ tool, actions, children, titleStyle, wide = true, relatedSlugs, classNames }: Props) {
  useEffect(() => {
    pushRecent(tool.slug);
  }, [tool.slug]);

  // Real-user timings (off by default): loaded only when switched on.
  useEffect(() => {
    if (!RUM_ENABLED) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    void import("@/lib/perf/rum").then((m) => {
      if (!cancelled) stop = m.startRum(tool.slug);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [tool.slug]);

  const [guideOpen, setGuideOpen] = useState(false);
  const [fullWindow, setFullWindow] = useState(false);
  // Stable so the memo'd header skips the tool's own re-renders.
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const toggleFullWindow = useCallback(() => setFullWindow((v) => !v), []);

  // Fit-to-window sizing. Tools size their editors with
  // calc(100dvh - var(--chrome-top) - <their own toolbar/status height>).
  // On desktop the page opens scrolled to the tool (see TOOL_SCROLL), so
  // --chrome-top is the 16px gap above it (a static class: right from the
  // first paint) and the tool fills the screen. Full window and narrow
  // screens measure where the workspace really starts.
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  useFocusFirstInput(bodyRef);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;
    const measure = () => {
      if (!fullWindow && window.innerWidth >= LG) {
        root.style.removeProperty("--chrome-top");
        return;
      }
      const scroller = fullWindow ? root.scrollTop : window.scrollY;
      const top = Math.round(body.getBoundingClientRect().top + scroller);
      root.style.setProperty("--chrome-top", `${top}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root.firstElementChild ?? root);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [fullWindow]);

  // Open on the tool (desktop). A fresh load is handled before first paint by
  // the inline TOOL_SCROLL script; a client-side navigation lands here. The
  // frame wait lets the router's own scroll-to-top run first.
  useLayoutEffect(() => {
    if (!hydrated) {
      hydrated = true;
      return;
    }
    if (location.hash || window.innerWidth < LG) return;
    const id = requestAnimationFrame(() => {
      const body = bodyRef.current;
      if (body) window.scrollTo(0, body.getBoundingClientRect().top + window.scrollY - TOOL_GAP);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  // Full window: Esc exits; the page behind doesn't scroll.
  useEffect(() => {
    if (!fullWindow) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("[role=dialog]")) setFullWindow(false);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullWindow]);

  return (
    <>
      <div
        ref={rootRef}
        data-full-window={fullWindow || undefined}
        className={cn(
          // No site nav above: the title row is the top of the page. Wide
          // tools use the whole window. Fit-to-window workspaces size to
          // 100dvh − --chrome-top − their own chrome, so the whole tool is on
          // screen at load; --ws-min is only the floor for short screens.
          "mx-auto w-full px-3 pt-4 pb-[72px] [--ws-min:440px] sm:px-4 sm:pt-5 sm:pb-24 lg:[--chrome-top:16px]",
          wide ? "max-w-none" : "max-w-[1360px]",
          // Full window: header + workspace fill the viewport; extras hide.
          fullWindow && "tool-full-window fixed inset-0 z-40 max-w-none overflow-auto bg-bg sm:px-4 sm:pt-4 sm:pb-4",
          classNames?.body,
        )}
      >
        <div className={classNames?.header}>
          <ToolShellHeader
            tool={tool}
            titleStyle={titleStyle}
            onOpenGuide={openGuide}
            fullWindow={fullWindow}
            onToggleFullWindow={toggleFullWindow}
          />
        </div>
        <div ref={bodyRef} id="tool-body" className="flex scroll-mt-4 flex-col gap-4">
          <ToolPerfProvider slug={tool.slug}>{children}</ToolPerfProvider>
        </div>
        <InlineScript html={TOOL_SCROLL} />
        {!fullWindow && <RelatedToolsFooter tool={tool} slugs={relatedSlugs} />}
      </div>
      <ToolGuide tool={tool} open={guideOpen} onOpenChange={setGuideOpen} />

      {actions ? (
        <div className="surface-glass sticky bottom-0 z-20 border-t border-border-subtle">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-2 px-5 py-3 sm:px-8">{actions}</div>
        </div>
      ) : null}
    </>
  );
}
