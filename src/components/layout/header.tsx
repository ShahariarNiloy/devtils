"use client";

import { Menu, Search } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  CommandPalette,
  useCommandPalette,
} from "@/components/primitives/command-palette";
import { cn } from "@/lib/cn";
import { BrandMark, Keycap } from "./brand/brand-mark";
import { MobileMenu } from "./mobile-menu";
import { NAV_LINKS } from "./nav-links";
import { ModKey } from "@/components/shared/mod-key";

/**
 * Which page the nav is on. Every page gets the same links in the same
 * order (nav-links.ts) and the same ⌘K / Ctrl K search; the variant only
 * marks the current section, and `tool` is a compact version for tool pages.
 */
export type HeaderVariant = "landing" | "catalogue" | "tool" | "blog" | "site";

const CURRENT: Record<HeaderVariant, string | null> = {
  landing: null,
  catalogue: "/tools",
  tool: "/tools",
  site: "/tools/category",
  blog: "/blog",
};

/**
 * Floating glass nav (v2). Not sticky — it sits below the viewport top. It
 * owns the command palette on every page; other buttons open it with
 * `openCommandPalette()`.
 */
export function Header({ variant = "landing", children, before }: { variant?: HeaderVariant; children?: ReactNode; before?: ReactNode }) {
  const { open, setOpen } = useCommandPalette();
  const [menuOpen, setMenuOpen] = useState(false);
  const current = CURRENT[variant];
  const compact = variant === "tool";
  // A tool page puts its title row inside the bar: one bar above the tool,
  // with the site links folded into the menu until there's room (xl).
  const slotted = compact && children != null;
  // With a tool title inside, the bar is the page's header and only the
  // links are navigation.
  const Bar = slotted ? "header" : "nav";
  const Links = slotted ? "nav" : "div";

  return (
    // Tool pages: a flush 48px bar, so the tool gets the rest of the screen.
    // Elsewhere: the floating glass card.
    <div className={cn("relative z-[5] flex justify-center", compact ? "border-b border-border-subtle bg-toolbar" : "px-5 pt-4")}>
      <Bar
        aria-label={slotted ? undefined : "Primary"}
        className={cn(
          "flex w-full items-center gap-x-6",
          compact
            ? "h-12 flex-nowrap gap-x-3 px-3 sm:gap-x-4 sm:px-4"
            : "surface-glass max-w-[1000px] flex-wrap gap-y-3 rounded-2xl border border-border py-2.5 pr-3 pl-[18px]",
        )}
      >
        {before}
        <Link href="/" aria-label="utilyx — home" className={cn("flex items-center text-text hover:text-text", compact ? "min-h-10" : "min-h-11", slotted && "tools-bar-brand")}>
          <BrandMark className={slotted ? "[&_.wm]:hidden sm:[&_.wm]:inline" : undefined} />
        </Link>
        {slotted && (
          <>
            <span aria-hidden="true" className="tools-bar-brand h-5 w-px shrink-0 bg-border-subtle" />
            <div className="flex h-full min-w-0 flex-1 items-center">{children}</div>
          </>
        )}

        {/* ≥ sm (≥ xl beside a tool title): inline links + search */}
        <Links aria-label={slotted ? "Primary" : undefined} className={cn("hidden grow flex-wrap gap-[22px] text-sm", slotted ? "shrink-0 grow-0 xl:flex" : "sm:flex", compact ? "justify-end" : "justify-center")}>
          {NAV_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={l.href === current ? "page" : undefined}
              className={cn(
                "transition-colors hover:text-text",
                l.href === current ? "font-semibold text-text" : "text-text-tertiary",
              )}
            >
              {l.label}
            </Link>
          ))}
        </Links>

        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-keyshortcuts="Meta+K Control+K"
          className="hidden min-h-9 shrink-0 items-center gap-1.5 text-xs text-text-tertiary transition-colors hover:text-text sm:flex"
        >
          Search
          <Keycap className="text-[11px]">
            <ModKey />
          </Keycap>
          <Keycap className="text-[11px]">K</Keycap>
        </button>

        {/* < sm: search + menu */}
        {!slotted && <span className="grow sm:hidden" />}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Search tools"
          className={cn("flex shrink-0 items-center justify-center rounded-[10px] text-text-key sm:hidden", compact ? "size-10" : "size-11")}
        >
          <Search size={18} strokeWidth={2} aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setMenuOpen(true)}
          className={cn(
            "flex shrink-0 items-center justify-center rounded-[10px] border border-white/10 bg-white/[.04] text-text-key",
            slotted ? "size-9 xl:hidden" : cn("sm:hidden", compact ? "size-10" : "size-11"),
          )}
        >
          <Menu size={18} strokeWidth={2} aria-hidden />
        </button>
      </Bar>

      <CommandPalette open={open} onOpenChange={setOpen} />
      <MobileMenu open={menuOpen} onOpenChange={setMenuOpen} onSearch={() => setOpen(true)} />
    </div>
  );
}
