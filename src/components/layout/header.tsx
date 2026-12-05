"use client";

import { Menu, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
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
export function Header({ variant = "landing" }: { variant?: HeaderVariant }) {
  const { open, setOpen } = useCommandPalette();
  const [menuOpen, setMenuOpen] = useState(false);
  const current = CURRENT[variant];
  const compact = variant === "tool";

  return (
    <div className={cn("relative z-[5] flex justify-center px-5", compact ? "pt-3" : "pt-4")}>
      <nav
        aria-label="Primary"
        className={cn(
          "surface-glass flex w-full flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-border pr-3 pl-[18px]",
          compact ? "max-w-[1400px] py-1.5" : "max-w-[1000px] py-2.5",
        )}
      >
        <Link href="/" aria-label="utilyx — home" className="flex min-h-11 items-center text-text hover:text-text">
          <BrandMark />
        </Link>

        {/* ≥ sm: inline links + search */}
        <div className="hidden grow flex-wrap justify-center gap-[22px] text-sm sm:flex">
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
        </div>

        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-keyshortcuts="Meta+K Control+K"
          className="hidden min-h-9 items-center gap-1.5 text-xs text-text-tertiary transition-colors hover:text-text sm:flex"
        >
          Search
          <Keycap className="text-[11px]">
            <ModKey />
          </Keycap>
          <Keycap className="text-[11px]">K</Keycap>
        </button>

        {/* < sm: search + menu */}
        <span className="grow sm:hidden" />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Search tools"
          className="flex size-11 items-center justify-center rounded-[10px] text-text-key sm:hidden"
        >
          <Search size={18} strokeWidth={2} aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setMenuOpen(true)}
          className="flex size-11 items-center justify-center rounded-[10px] border border-white/10 bg-white/[.04] text-text-key sm:hidden"
        >
          <Menu size={18} strokeWidth={2} aria-hidden />
        </button>
      </nav>

      <CommandPalette open={open} onOpenChange={setOpen} />
      <MobileMenu open={menuOpen} onOpenChange={setMenuOpen} onSearch={() => setOpen(true)} />
    </div>
  );
}
