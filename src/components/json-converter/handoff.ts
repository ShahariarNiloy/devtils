/**
 * One-shot input handoff between the JSON formatter's Convert dropdown and
 * the dedicated converter tools: the formatter stashes the current JSON and
 * navigates to /tools/json-to-X, which takes it on mount. Built on the
 * shared `@/lib/handoff` (sessionStorage, expires, cleared when read).
 */
import { stashHandoff, takeHandoff } from "@/lib/handoff";

const TARGET = "json-converter";

/** If the browser refuses (quota, sandbox), the converter just opens with its sample. */
export function stashHandoffInput(input: string): void {
  stashHandoff(TARGET, input);
}

/** Consumes and clears any pending handoff. Returns null when nothing is stashed. */
export function consumeHandoffInput(): string | null {
  return takeHandoff(TARGET);
}
