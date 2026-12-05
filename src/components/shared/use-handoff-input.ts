"use client";

import { useEffect, useRef } from "react";
import { takeHandoff } from "@/lib/handoff";

/**
 * Apply text handed to this tool by another page (the home page's "Paste
 * anything" box), once, on mount. Call it after the tool's own mount
 * hydration (URL, storage) so the handed-over text wins.
 */
export function useHandoffInput(slug: string, apply: (text: string) => void): void {
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });
  useEffect(() => {
    const text = takeHandoff(slug);
    if (text !== null) applyRef.current(text);
  }, [slug]);
}
