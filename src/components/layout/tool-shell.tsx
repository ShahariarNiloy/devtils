"use client";

import { RelatedToolsFooter } from "@/components/layout/related-tools-footer";
import { Header } from "@/components/layout/header";
import { SIDEBAR_SCRIPT, ToolsSidebarColumn, ToolsSidebarDrawer, ToolsSidebarTrigger, toggleToolsSidebar } from "@/components/layout/tools-sidebar";
import { useShortcut } from "@/lib/keyboard";
import { ToolShellHeader } from "@/components/layout/tool-shell-header";
import { pushRecent } from "@/components/primitives/command-palette";
import { cn } from "@/lib/cn";
import type { Tool } from "@/lib/tools-registry";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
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

/**
 * Where the workspace starts: the 48px bar (site nav with the tool's title
 * inside) and its border, then 8px. Tools size their editors with
 * calc(100dvh - var(--chrome-top) - <their own toolbar/status height>), so
 * the tool fills the rest of the screen with the nav still in view.
 */
const CHROME_TOP = 49 + 8;

/**
 * An inline script that runs during HTML parsing on the server render only
 * (Next "preventing flash" pattern): React won't run it on the client, and
 * the type swap keeps React from warning about a <script> in a component.
 */
function InlineScript({ html }: { html: string }) {
  return <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />;
}

/**
 * The one bar above the tool: the site nav with the tool's title inside.
 * Memo'd, like the sidebar: the tool re-renders the shell on every change,
 * and the bar's props only change on navigation or full window.
 */
const ToolBar = memo(function ToolBar({
  tool,
  titleStyle,
  className,
  fullWindow,
  onOpenGuide,
  onToggleFullWindow,
}: {
  tool: Tool;
  titleStyle?: "stacked" | "inline";
  className?: string;
  fullWindow: boolean;
  onOpenGuide: () => void;
  onToggleFullWindow: () => void;
}) {
  return (
    <div className={cn(className, fullWindow && "-mx-3 -mt-2 mb-2 sm:-mx-4")}>
      <Header variant="tool" before={<ToolsSidebarTrigger />}>
        <ToolShellHeader tool={tool} titleStyle={titleStyle} onOpenGuide={onOpenGuide} fullWindow={fullWindow} onToggleFullWindow={onToggleFullWindow} />
      </Header>
    </div>
  );
});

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

  // ⌘\ shows or hides the tools sidebar (column on wide screens, drawer elsewhere).
  useShortcut({ key: "\\", meta: true, label: "All tools" }, (e) => {
    e.preventDefault();
    toggleToolsSidebar();
  });

  const [guideOpen, setGuideOpen] = useState(false);
  const [fullWindow, setFullWindow] = useState(false);
  // Stable so the memo'd header skips the tool's own re-renders.
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const toggleFullWindow = useCallback(() => setFullWindow((v) => !v), []);

  // Fit-to-window sizing: --chrome-top starts at CHROME_TOP (right from the
  // first paint) and is re-measured in case the chrome wraps or full window
  // moves the workspace up.
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  useFocusFirstInput(bodyRef);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;
    const measure = () => {
      const scroller = fullWindow ? root.scrollTop : window.scrollY;
      const top = Math.round(body.getBoundingClientRect().top + scroller);
      if (top === CHROME_TOP && !fullWindow) root.style.removeProperty("--chrome-top");
      else root.style.setProperty("--chrome-top", `${top}px`);
    };
    measure();
    // Watch the bar (it can wrap onto two lines), not the tool: since the bar
    // moved out of root, root's first child is #tool-body, and this re-measured
    // on every change of the tool's output.
    const ro = new ResizeObserver(measure);
    ro.observe(barRef.current ?? root);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [fullWindow]);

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

  // One bar above the tool: the site nav with the tool's title inside. In
  // full window it moves into the overlay, so it stays on screen.
  const bar = (
    <div ref={barRef}>
      <ToolBar tool={tool} titleStyle={titleStyle} className={classNames?.header} fullWindow={fullWindow} onOpenGuide={openGuide} onToggleFullWindow={toggleFullWindow} />
    </div>
  );

  return (
    <>
      {/* Restores a saved open sidebar before the first paint. */}
      <InlineScript html={SIDEBAR_SCRIPT} />
      {/* Sidebar column (wide screens, when open) beside the bar and tool. */}
      <div className="flex">
        <ToolsSidebarColumn currentSlug={tool.slug} />
        <div className="min-w-0 flex-1">
          {!fullWindow && bar}
          <div
            ref={rootRef}
            data-full-window={fullWindow || undefined}
            className={cn(
              // Slim site bar, one-line title row, then the tool (--chrome-top is
              // CHROME_TOP). Wide tools use the whole window. Fit-to-window
              // workspaces size to 100dvh − --chrome-top − their own chrome, so
              // the whole tool is on screen at load; --ws-min is only the floor
              // for short screens.
              "mx-auto w-full px-3 pt-2 pb-[72px] [--chrome-top:57px] [--ws-min:440px] sm:px-4 sm:pb-24",
              wide ? "max-w-none" : "max-w-[1360px]",
              // Full window: header + workspace fill the viewport; extras hide.
              fullWindow && "tool-full-window fixed inset-0 z-40 max-w-none overflow-auto bg-bg sm:px-4 sm:pt-2 sm:pb-4",
              classNames?.body,
            )}
          >
            {fullWindow && bar}
            <div ref={bodyRef} id="tool-body" className="flex flex-col gap-4">
              <ToolPerfProvider slug={tool.slug}>{children}</ToolPerfProvider>
            </div>
            {!fullWindow && <RelatedToolsFooter tool={tool} slugs={relatedSlugs} />}
          </div>
        </div>
      </div>
      <ToolsSidebarDrawer currentSlug={tool.slug} />
      <ToolGuide tool={tool} open={guideOpen} onOpenChange={setGuideOpen} />

      {actions ? (
        <div className="surface-glass sticky bottom-0 z-20 border-t border-border-subtle">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-2 px-5 py-3 sm:px-8">{actions}</div>
        </div>
      ) : null}
    </>
  );
}
