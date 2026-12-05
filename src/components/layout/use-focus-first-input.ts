"use client";

import { useEffect, type RefObject } from "react";

/** A tool marks its main input with `data-autofocus`; otherwise the first text field wins. */
const CANDIDATES = [
  "[data-autofocus]",
  '.cm-content[contenteditable="true"]',
  "textarea:not([readonly]):not([disabled])",
  'input:not([type]):not([readonly]):not([disabled]), input[type="text"]:not([readonly]):not([disabled]), input[type="url"]:not([readonly]):not([disabled]), input[type="search"]:not([readonly]):not([disabled])',
];
const WAIT_MS = 3000;

function findInput(root: HTMLElement): HTMLElement | null {
  for (const sel of CANDIDATES) {
    for (const el of root.querySelectorAll<HTMLElement>(sel)) {
      if (el.closest('[role="dialog"], [hidden], [aria-hidden="true"]')) continue;
      if (el.getClientRects().length === 0) continue; // not rendered
      return el;
    }
  }
  return null;
}

/**
 * Put the cursor in the tool's input when the page opens, so a visitor can
 * paste straight away. Only with a fine pointer (on a phone, focusing would
 * pop the keyboard over the page), only while nothing else has focus, and
 * never after the visitor has clicked or typed. Inputs that mount late (the
 * code editor loads on demand) are waited for, up to WAIT_MS.
 */
export function useFocusFirstInput(bodyRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const body = bodyRef.current;
    if (!body || !window.matchMedia("(pointer: fine)").matches || location.hash) return;
    let done = false;
    const stop = () => {
      done = true;
      observer.disconnect();
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", stop, true);
      window.removeEventListener("keydown", stop, true);
    };
    const attempt = () => {
      if (done) return;
      const active = document.activeElement;
      if (active && active !== document.body) return stop();
      const el = findInput(body);
      if (!el) return;
      el.focus({ preventScroll: true });
      stop();
    };
    const observer = new MutationObserver(attempt);
    const timer = window.setTimeout(stop, WAIT_MS);
    window.addEventListener("pointerdown", stop, true);
    window.addEventListener("keydown", stop, true);
    observer.observe(body, { childList: true, subtree: true });
    attempt();
    return stop;
  }, [bodyRef]);
}
