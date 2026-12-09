"use client";

import { ChevronRight, PanelLeft, PanelLeftClose, Search, X } from "lucide-react";
import Link from "next/link";
import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BrandMark } from "@/components/layout/brand/brand-mark";
import { readRecent } from "@/components/primitives/command-palette";
import { Dialog, DialogDrawerLeftContent, DialogTitle } from "@/components/primitives/dialog";
import { Tooltip } from "@/components/primitives/tooltip";
import { KeyIcon, toolIcon } from "@/components/shared/key-icon";
import { KeyCombo } from "@/components/shared/mod-key";
import { cn } from "@/lib/cn";
import { CATEGORIES, SHOWCASE_TOOLS, type Tool, type ToolCategory } from "@/lib/tools-registry";
import { LIVE_SLUGS } from "@/lib/tools/live";
import { searchEntries } from "@/lib/tools/search";

/*
 * The tools sidebar: every tool, grouped by category, one click away.
 *
 * Wide screens (≥ 1280px): a column beside the tool that pushes it
 * narrower. Open/closed is saved, and SIDEBAR_SCRIPT applies it before
 * the first paint (an attribute on <html>; CSS in globals.css shows the
 * column), so a reload never flashes. Narrower screens: a drawer over
 * the page. One toggle (bar button, ⌘\) drives both.
 */

const KEY = "utilyx:tools-sidebar";
const ATTR = "data-tools-sidebar";
const WIDE = "(min-width: 1280px)";

/** Runs while the HTML is parsed, before paint: restore the saved column. */
export const SIDEBAR_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="1"&&matchMedia("${WIDE}").matches)document.documentElement.setAttribute("${ATTR}","")}catch(e){}`;

/* ------------------------------------------------------------- state */

let drawerOpen = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const isPinned = () => document.documentElement.hasAttribute(ATTR);

function setPinned(on: boolean) {
  if (on) document.documentElement.setAttribute(ATTR, "");
  else document.documentElement.removeAttribute(ATTR);
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* storage unavailable: the choice lasts for this page */
  }
  emit();
}

export function setDrawerOpen(open: boolean) {
  drawerOpen = open;
  emit();
}

/** Open or close: the column on wide screens, the drawer elsewhere. */
export function toggleToolsSidebar() {
  if (window.matchMedia(WIDE).matches) setPinned(!isPinned());
  else setDrawerOpen(!drawerOpen);
}

/** Whether the column is showing (wide screens) — for aria-expanded. */
function useSidebarOpen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => drawerOpen || (isPinned() && window.matchMedia(WIDE).matches),
    () => false,
  );
}

function useDrawerOpen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => drawerOpen,
    () => false,
  );
}

/* ---------------------------------------------------------- trigger */

/** The bar's toggle, left of the logo. */
export function ToolsSidebarTrigger() {
  const open = useSidebarOpen();
  return (
    <Tooltip content="All tools" shortcut="⌘\" side="bottom">
      <button
        type="button"
        onClick={toggleToolsSidebar}
        aria-expanded={open}
        aria-label="All tools"
        aria-keyshortcuts="Meta+Backslash Control+Backslash"
        className="tools-bar-brand flex size-9 shrink-0 items-center justify-center rounded-[9px] text-text-tertiary transition-colors hover:bg-white/6 hover:text-text"
      >
        <PanelLeft size={17} aria-hidden />
      </button>
    </Tooltip>
  );
}

/* ------------------------------------------------------------- list */

const LIVE = new Set(LIVE_SLUGS);
const TOOLS: readonly Tool[] = SHOWCASE_TOOLS.filter((t) => LIVE.has(t.slug));
const BY_CATEGORY: readonly { category: ToolCategory; tools: Tool[] }[] = CATEGORIES.map((category) => ({
  category,
  tools: TOOLS.filter((t) => t.category === category),
})).filter((g) => g.tools.length > 0);
const BY_SLUG = new Map(TOOLS.map((t) => [t.slug, t]));

const recentSubscribe = (l: () => void) => {
  window.addEventListener("storage", l);
  return () => window.removeEventListener("storage", l);
};
function useRecent(): Tool[] {
  const joined = useSyncExternalStore(
    recentSubscribe,
    () => readRecent().join(","),
    () => "",
  );
  return useMemo(
    () =>
      joined
        .split(",")
        .flatMap((s) => BY_SLUG.get(s) ?? [])
        .slice(0, 4),
    [joined],
  );
}

function ToolLink({ tool, current, onNavigate }: { tool: Tool; current: boolean; onNavigate?: () => void }) {
  // Scroll the current tool into view once, when it becomes current. (An inline
  // ref callback is a new function every render, so React re-ran it — and its
  // forced layout — on every render.)
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (current) ref.current?.scrollIntoView({ block: "nearest" });
  }, [current]);
  return (
    <Link
      href={`/tools/${tool.slug}`}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      ref={ref}
      className={cn(
        "group relative flex min-h-[34px] items-center gap-3 rounded-[8px] px-2.5 text-[13px] leading-snug transition-colors",
        current ? "bg-white/[.06] font-medium text-text" : "text-text-tertiary hover:bg-white/[.035] hover:text-text-strong",
      )}
    >
      {current && <span aria-hidden="true" className="absolute top-2 bottom-2 -left-[9px] w-[2px] rounded-full bg-clay-light" />}
      <span className={cn("flex size-[15px] shrink-0 items-center justify-center transition-colors", current ? "text-clay-light" : "text-text-faint group-hover:text-text-tertiary")}>
        <KeyIcon icon={toolIcon(tool.slug)} box={28} />
      </span>
      <span className="truncate">{tool.name}</span>
    </Link>
  );
}

function Matches({ matches, query, currentSlug, onNavigate }: { matches: readonly Tool[]; query: string; currentSlug: string; onNavigate?: () => void }) {
  if (!matches.length) return <p className="m-0 px-2.5 py-2 text-[13px] text-text-faint">No tool matches “{query.trim()}”.</p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-px p-0">
      {matches.map((t) => (
        <li key={t.slug}>
          <ToolLink tool={t} current={t.slug === currentSlug} onNavigate={onNavigate} />
        </li>
      ))}
    </ul>
  );
}

/** Filter box, recent tools, then every category (folds open and shut). */
function ToolsNav({ currentSlug, onNavigate }: { currentSlug: string; onNavigate?: () => void }) {
  const current = BY_SLUG.get(currentSlug);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<ReadonlySet<ToolCategory>>(() => new Set(current ? [current.category] : []));
  const recent = useRecent().filter((t) => t.slug !== currentSlug);
  const matches = useMemo(() => (q.trim() ? searchEntries(TOOLS, q) : null), [q]);

  const toggle = (c: ToolCategory) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });

  return (
    <>
      <div className="shrink-0 px-3 pt-3.5 pb-3">
        <label className="flex h-9 items-center gap-2 rounded-[9px] border border-border-subtle bg-[#0d0d0c] px-2.5 focus-within:border-border-strong">
          <Search size={14} aria-hidden className="shrink-0 text-text-faint" />
          <span className="sr-only">Filter tools</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && q) {
                e.stopPropagation();
                setQ("");
              }
            }}
            placeholder="Filter tools"
            className="min-w-0 grow border-0 bg-transparent text-[13.5px] text-text outline-none placeholder:text-placeholder [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
      </div>
      <nav aria-label="All tools" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-1 pb-6">
        {matches && <Matches matches={matches} query={q} currentSlug={currentSlug} onNavigate={onNavigate} />}
        {!matches && (
          <>
            {recent.length > 0 && (
              <section aria-labelledby="tools-nav-recent" className="mb-3 border-b border-white/[.06] pb-3">
                <h2 id="tools-nav-recent" className="m-0 px-2.5 pb-1.5 font-sans text-[11px] font-semibold tracking-[0.06em] text-text-faint uppercase">
                  Recent
                </h2>
                <ul className="m-0 flex list-none flex-col gap-px p-0">
                  {recent.map((t) => (
                    <li key={t.slug}>
                      <ToolLink tool={t} current={false} onNavigate={onNavigate} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {BY_CATEGORY.map(({ category, tools }) => {
              const expanded = open.has(category);
              const id = `tools-nav-${category.toLowerCase().replace(/\W+/g, "-")}`;
              return (
                <section key={category} className="mt-0.5">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={id}
                    onClick={() => toggle(category)}
                    className={cn(
                      "flex min-h-9 w-full items-center gap-2 rounded-[8px] px-2 text-left text-[13px] font-medium transition-colors hover:bg-white/[.035]",
                      expanded ? "text-text" : "text-text-muted hover:text-text-strong",
                    )}
                  >
                    <ChevronRight size={13} aria-hidden className={cn("shrink-0 text-text-faint transition-transform duration-150", expanded && "rotate-90")} />
                    <span className="grow">{category}</span>
                    <span className="rounded-full bg-white/[.04] px-1.5 py-px font-mono text-[10.5px] text-text-faint">{tools.length}</span>
                  </button>
                  {expanded && (
                    <ul id={id} className="m-0 mt-0.5 mb-2 ml-[15px] flex list-none flex-col gap-px border-l border-white/[.07] p-0 pl-2">
                      {tools.map((t) => (
                        <li key={t.slug}>
                          <ToolLink tool={t} current={t.slug === currentSlug} onNavigate={onNavigate} />
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </>
        )}
      </nav>
    </>
  );
}

/* ------------------------------------------------------- containers */

/*
 * Both containers are memo'd: every tool renders <ToolShell> itself, so each
 * change in a tool re-renders the shell. Without memo, every result redrew the
 * whole tool list (twice: column and drawer), even with the sidebar hidden.
 */

/** Wide screens: the column beside the tool (shown by CSS when pinned). */
export const ToolsSidebarColumn = memo(function ToolsSidebarColumn({ currentSlug }: { currentSlug: string }) {
  return (
    <aside aria-label="Tools" className="tools-sidebar sticky top-0 h-dvh w-[264px] shrink-0 flex-col border-r border-border-subtle bg-toolbar">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border-subtle pr-2 pl-4">
        <Link href="/" aria-label="utilyx — home" className="flex min-h-10 grow items-center text-text hover:text-text">
          <BrandMark />
        </Link>
        <Tooltip content="Hide tools" shortcut="⌘\" side="bottom">
          <button
            type="button"
            onClick={() => setPinned(false)}
            aria-label="Hide tools"
            className="flex size-9 items-center justify-center rounded-[9px] text-text-tertiary transition-colors hover:bg-white/6 hover:text-text"
          >
            <PanelLeftClose size={17} aria-hidden />
          </button>
        </Tooltip>
      </div>
      <ToolsNav currentSlug={currentSlug} />
    </aside>
  );
});

/** Narrower screens: the same list in a drawer over the page. */
export const ToolsSidebarDrawer = memo(function ToolsSidebarDrawer({ currentSlug }: { currentSlug: string }) {
  const open = useDrawerOpen();
  return (
    <Dialog open={open} onOpenChange={setDrawerOpen}>
      <DialogDrawerLeftContent aria-describedby={undefined}>
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border-subtle pr-2 pl-4">
          <DialogTitle className="grow font-sans text-[15px] font-semibold text-text">All tools</DialogTitle>
          <span className="hidden font-mono text-[11px] text-text-faint sm:inline">
            <KeyCombo keys="⌘\" />
          </span>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close"
            className="flex size-9 items-center justify-center rounded-[9px] text-text-tertiary hover:bg-white/6 hover:text-text"
          >
            <X size={17} aria-hidden />
          </button>
        </div>
        {open && <ToolsNav currentSlug={currentSlug} onNavigate={() => setDrawerOpen(false)} />}
      </DialogDrawerLeftContent>
    </Dialog>
  );
});
