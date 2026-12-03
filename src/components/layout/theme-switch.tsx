"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { type ThemePref, useTheme } from "@/lib/theme";

const OPTIONS: { value: ThemePref; label: string; Icon: LucideIcon }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

/**
 * Three-way theme picker (Light / Dark / System) as a radio group. `compact`
 * is the icon-only header version; the full version labels each option and
 * is used in the mobile menu. One click, no menu to open.
 */
export function ThemeSwitch({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { pref, setPref } = useTheme();
  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className={cn(
        "inline-flex items-center gap-0.5 rounded-[10px] border border-border-subtle bg-ink/[.04] p-[3px]",
        className,
      )}
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const on = pref === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={compact ? `${label} theme` : undefined}
            title={compact ? `${label} theme` : undefined}
            onClick={() => setPref(value)}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-[7px] text-text-faint transition-colors hover:text-text",
              compact ? "size-7" : "min-h-10 flex-1 px-3 text-sm",
              on && "bg-selected text-text shadow-card",
            )}
          >
            <Icon size={compact ? 14 : 16} strokeWidth={2} aria-hidden />
            {!compact && label}
          </button>
        );
      })}
    </div>
  );
}
