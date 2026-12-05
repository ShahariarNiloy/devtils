"use client";

import { useLayoutEffect } from "react";
import { isMac } from "@/lib/keyboard";

/**
 * Keeps `<html data-os="mac">` on Apple devices. The inline script in the
 * root layout sets it before first paint; React's hydration of <html> then
 * resets the element's attributes to its server props, so set it again here,
 * in the same commit, before the browser paints.
 */
export function PlatformAttr() {
  useLayoutEffect(() => {
    if (isMac()) document.documentElement.dataset.os = "mac";
  }, []);
  return null;
}
