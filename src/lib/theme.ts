"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Theme preference. "system" follows the OS (`prefers-color-scheme`) and is
 * the default; "light" / "dark" are explicit overrides kept in localStorage.
 *
 * The single source of truth for what is *shown* is `data-theme` on <html>.
 * `THEME_SCRIPT` sets it before first paint (see layout.tsx) and keeps it in
 * step with the OS while the preference is "system"; React only reads the
 * attribute and writes the preference.
 */
export type ThemePref = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "utilyx-theme";
const PREF_EVENT = "utilyx-theme-pref";

/** Browser-chrome colour per theme (matches --color-bg). */
export const THEME_COLOR: Record<ResolvedTheme, string> = {
  dark: "#0b0b0a",
  light: "#f5f5f4",
};

/**
 * Inline, render-blocking. Kept tiny and dependency-free: it runs before
 * React and before the page paints, so there is no flash of the wrong theme.
 */
export const THEME_SCRIPT = `(function(){var d=document.documentElement,k=${JSON.stringify(
  THEME_STORAGE_KEY,
)},m=window.matchMedia("(prefers-color-scheme: light)");function p(){try{var v=localStorage.getItem(k);return v==="light"||v==="dark"?v:"system"}catch(e){return"system"}}function a(){var v=p(),t=v==="system"?(m.matches?"light":"dark"):v;d.setAttribute("data-theme",t);var c=document.querySelector('meta[name="theme-color"]:not([media])');if(c)c.setAttribute("content",t==="light"?${JSON.stringify(
  THEME_COLOR.light,
)}:${JSON.stringify(THEME_COLOR.dark)})}a();m.addEventListener("change",a);window.addEventListener("${PREF_EVENT}",a);window.addEventListener("storage",function(e){if(e.key===k)a()})})();`;

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function readResolved(): ResolvedTheme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  window.addEventListener(PREF_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    observer.disconnect();
    window.removeEventListener(PREF_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The user's preference and the theme actually on screen. */
export function useTheme(): {
  pref: ThemePref;
  resolved: ResolvedTheme;
  setPref: (next: ThemePref) => void;
} {
  const pref = useSyncExternalStore<ThemePref>(
    subscribe,
    readPref,
    () => "system",
  );
  const resolved = useSyncExternalStore<ResolvedTheme>(
    subscribe,
    readResolved,
    () => "dark",
  );
  const setPref = useCallback((next: ThemePref) => {
    try {
      if (next === "system") localStorage.removeItem(THEME_STORAGE_KEY);
      else localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage blocked: nothing to persist; the theme stays as resolved.
    }
    // The inline script re-resolves and applies data-theme.
    window.dispatchEvent(new Event(PREF_EVENT));
  }, []);
  return { pref, resolved, setPref };
}
