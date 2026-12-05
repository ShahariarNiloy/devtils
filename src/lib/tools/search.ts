/**
 * Tool search, shared by the ⌘K palette and the /tools catalogue so both
 * return the same tools for the same query. Pure: no React, no registry
 * import (the catalogue passes plain rows to the client).
 */

/** What a tool is searched by. */
export interface SearchEntry {
  name: string;
  /** Shorter display label, when the catalogue shows one (presentation.ts). */
  label?: string;
  category: string;
  tags: readonly string[];
}

/** The query as it is matched: lower-cased and trimmed. */
export function normalizeQuery(query: string): string {
  return query.toLowerCase().trim();
}

/**
 * Case-insensitive rank of `text` for an already-normalised query:
 * prefix (100) > substring, earlier is better (80…20) > letters in order (10).
 * 0 means no match. An empty query matches everything (1).
 */
export function scoreText(text: string, q: string): number {
  if (!q) return 1;
  const n = text.toLowerCase();
  const i = n.indexOf(q);
  if (i === 0) return 100;
  if (i > 0) return 80 - Math.min(i, 60);
  let j = 0;
  for (let k = 0; k < n.length && j < q.length; k++) if (n[k] === q[j]) j++;
  return j === q.length ? 10 : 0;
}

/**
 * Tags match only at the start of a word: "hash" finds the hash generator
 * (tag "hash") but not Blur placeholder, whose tags "blurhash" and
 * "thumbhash" only contain it mid-word. Ranked below name matches.
 */
function scoreTags(tags: readonly string[], q: string): number {
  let best = 0;
  for (const tag of tags) {
    const t = tag.toLowerCase();
    if (t.startsWith(q)) return 50;
    if (t.split(/[\s\-_./]+/).some((w) => w.startsWith(q))) best = 40;
  }
  return best;
}

/** A tool's rank for a normalised query; 0 means it doesn't match. */
export function scoreEntry(e: SearchEntry, q: string): number {
  if (!q) return 1;
  return Math.max(scoreText(`${e.label ?? e.name} ${e.category}`, q), scoreText(e.name, q), scoreTags(e.tags, q));
}

/** The entries matching `query`, best first (stable for equal ranks). */
export function searchEntries<T extends SearchEntry>(entries: readonly T[], query: string): T[] {
  const q = normalizeQuery(query);
  return entries
    .map((e, i) => ({ e, i, s: scoreEntry(e, q) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.e);
}
