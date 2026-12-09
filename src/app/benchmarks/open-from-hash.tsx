"use client";

import { useEffect } from "react";

/**
 * Opens the tool row a link points at (/benchmarks#json-formatter, from each
 * tool page's header). Runs after hydration, so React's markup still matches
 * the server's; follows later hash changes too.
 */
export function OpenFromHash() {
  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const el = id ? document.getElementById(id) : null;
      if (el instanceof HTMLDetailsElement && !el.open) {
        el.open = true;
        el.scrollIntoView({ block: "start" });
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
