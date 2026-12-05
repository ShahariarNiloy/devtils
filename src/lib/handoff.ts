/**
 * One-shot text handoff from one page to a tool: the sender stashes the text
 * for a tool and navigates; the tool takes it on mount, which clears it.
 *
 * sessionStorage, not the URL: the text can be megabytes, and in a URL it
 * would land in history and referrer headers. A stash expires after
 * `MAX_AGE_MS`, so coming back to the tool later (back button, a new visit
 * in the same tab) never loads old text.
 */

const PREFIX = "handoff:";
const MAX_AGE_MS = 5 * 60_000;

interface Stash {
  text: string;
  at: number;
}

/** Stash `text` for `target`. False when the browser refused (quota, sandbox). */
export function stashHandoff(target: string, text: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    sessionStorage.setItem(PREFIX + target, JSON.stringify({ text, at: Date.now() } satisfies Stash));
    return true;
  } catch {
    return false;
  }
}

function read(target: string, remove: boolean): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PREFIX + target);
    if (raw === null) return null;
    if (remove) sessionStorage.removeItem(PREFIX + target);
    const s: unknown = JSON.parse(raw);
    if (typeof s !== "object" || s === null || !("text" in s) || !("at" in s)) return null;
    const { text, at } = s;
    if (typeof text !== "string" || typeof at !== "number" || Date.now() - at > MAX_AGE_MS) return null;
    return text;
  } catch {
    return null;
  }
}

/** The text stashed for `target`, cleared as it is read; null when there is none. */
export function takeHandoff(target: string): string | null {
  return read(target, true);
}

/** Whether text is waiting for `target`, without taking it. */
export function hasHandoff(target: string): boolean {
  return read(target, false) !== null;
}
