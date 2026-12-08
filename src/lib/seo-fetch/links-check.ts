/**
 * Broken-link check for the SEO checker: the server fetches the page itself
 * and checks the links it finds. It never takes a list of URLs from the
 * browser, so it can't be used to point many requests at an arbitrary site.
 *
 * Caps: MAX_LINKS links, MAX_INTERNAL on the page's own site and at most
 * MAX_PER_HOST on any other host, CONCURRENCY at a
 * time, 5 s each, headers only (HEAD, or a one-byte GET when HEAD is
 * refused). The route charges this call extra rate-limit units.
 */

import { stripInertHtml, decodeEntities } from "@/components/tools/seo-shared/seo.lib";
import { checkTarget, FetchError, fetchPublicPage } from "./fetch-page";
import type { LinkResult, LinksInfo } from "./site-types";

export const MAX_LINKS = 40;
/** Per external host: links on a page can't aim many requests at another site. */
export const MAX_PER_HOST = 10;
/** The page's own site: its links are what the check is for. */
export const MAX_INTERNAL = 30;
const CONCURRENCY = 6;

const sameSite = (a: string, b: string) => a.replace(/^www\./, "") === b.replace(/^www\./, "");

/**
 * The page's unique http(s) links, internal first, capped per host and in
 * total. `found` counts all of them before the caps. Honours <base href>.
 */
export function pickLinks(html: string, page: URL): { found: number; links: { url: string; internal: boolean }[] } {
  const src = stripInertHtml(html);
  const baseHref = /<base\b[^>]*\bhref\s*=\s*["']?([^"'\s>]+)/i.exec(src)?.[1];
  let base = page;
  try {
    if (baseHref) base = new URL(decodeEntities(baseHref), page);
  } catch {
    /* keep the page URL */
  }
  const seen = new Set<string>();
  const all: { url: string; internal: boolean }[] = [];
  for (const m of src.matchAll(/<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
    const href = decodeEntities((m[1] ?? m[2] ?? m[3] ?? "").trim());
    if (!href || href.startsWith("#") || /^(javascript|mailto|tel|sms|data):/i.test(href)) continue;
    let u: URL;
    try {
      u = new URL(href, base);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol)) continue;
    u.hash = "";
    const k = u.href;
    if (seen.has(k) || k === `${page.origin}${page.pathname}${page.search}`) continue;
    seen.add(k);
    all.push({ url: k, internal: sameSite(u.hostname, page.hostname) });
  }
  const ordered = [...all.filter((l) => l.internal), ...all.filter((l) => !l.internal)];
  const perHost = new Map<string, number>();
  const links: { url: string; internal: boolean }[] = [];
  for (const l of ordered) {
    if (links.length >= MAX_LINKS) break;
    const h = new URL(l.url).hostname;
    const n = perHost.get(h) ?? 0;
    if (n >= (l.internal ? MAX_INTERNAL : MAX_PER_HOST)) continue;
    perHost.set(h, n + 1);
    links.push(l);
  }
  return { found: all.length, links };
}

async function checkOne(l: { url: string; internal: boolean }): Promise<LinkResult> {
  try {
    const target = checkTarget(l.url);
    let r = await fetchPublicPage(target, { method: "HEAD", timeoutMs: 5000, maxRedirects: 5 });
    // Plenty of servers refuse HEAD; a one-byte GET says the same thing.
    if (r.status === 405 || r.status === 501 || r.status === 403 || r.status === 400) {
      r = await fetchPublicPage(target, { method: "GET", range: true, timeoutMs: 5000, maxRedirects: 5, maxBytes: 64 * 1024 });
    }
    return { ...l, status: r.status === 206 ? 200 : r.status, finalUrl: r.finalUrl, redirects: r.hops.length - 1 };
  } catch (e) {
    return { ...l, error: e instanceof FetchError ? e.message : "It couldn't be reached." };
  }
}

/** Run `fn` over `items`, `limit` at a time, keeping order. */
async function pool<T, R>(items: readonly T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

export async function checkLinks(page: URL): Promise<LinksInfo> {
  const r = await fetchPublicPage(page);
  if (!r.body) throw new FetchError("That address isn't a web page.", 422);
  const final = new URL(r.finalUrl);
  const { found, links } = pickLinks(r.body, final);
  return { found, results: await pool(links, CONCURRENCY, checkOne) };
}
