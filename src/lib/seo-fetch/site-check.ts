/**
 * Site-level checks for the SEO checker, beyond the one page: how the home
 * page answers when typed with http/https and with/without www, whether
 * the page is in the sitemap, and whether the site has an llms.txt.
 *
 * Every request goes through checkTarget + fetchPublicPage (public hosts
 * only, re-checked on every redirect), with small size and time caps.
 * About eight requests per check. Pure helpers are exported for tests.
 */

import { parseRobotsTxt } from "@/components/tools/robots-txt-generator/robots-txt-generator.lib";
import { decodeEntities } from "@/components/tools/seo-shared/seo.lib";
import { checkTarget, FetchError, fetchPublicPage } from "./fetch-page";
import type { SiteInfo, SitemapFile, VariantResult } from "./site-types";

/** Sitemap files read per check (an index and its children). */
export const MAX_SITEMAP_FILES = 4;

/**
 * The home page typed every common way. For example.com or www.example.com:
 * http and https, with and without www. For any other subdomain only http
 * and https, since www.blog.example.com isn't a real alternative.
 */
export function variantStarts(page: URL): string[] {
  const host = page.hostname.toLowerCase();
  const bare = host.replace(/^www\./, "");
  const labels = bare.split(".").length;
  // example.com, or example.co.uk (a country's second-level suffix).
  const countrySuffix = labels === 3 && /\.(co|com|org|net|gov|ac)\.[a-z]{2}$/.test(bare);
  const apex = host.startsWith("www.") || labels === 2 || countrySuffix;
  const hosts = apex ? [bare, `www.${bare}`] : [host];
  return hosts.flatMap((h) => [`http://${h}/`, `https://${h}/`]);
}

/** The <loc> values of a sitemap or sitemap index, with CDATA and entities undone. */
export function readSitemapLocs(xml: string): { kind: "urlset" | "index" | "invalid"; locs: string[]; lastmods: Map<string, string> } {
  let kind: "urlset" | "index" | "invalid" = "invalid";
  if (/<sitemapindex\b/i.test(xml)) kind = "index";
  else if (/<urlset\b/i.test(xml)) kind = "urlset";
  const locs: string[] = [];
  const lastmods = new Map<string, string>();
  const block = kind === "index" ? /<sitemap\b[^>]*>([\s\S]*?)<\/sitemap>/gi : /<url\b[^>]*>([\s\S]*?)<\/url>/gi;
  for (const m of xml.matchAll(block)) {
    const loc = /<loc>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/loc>/i.exec(m[1])?.[1];
    if (!loc) continue;
    const u = decodeEntities(loc.trim());
    locs.push(u);
    const lm = /<lastmod>\s*([^<\s]+)\s*<\/lastmod>/i.exec(m[1])?.[1];
    if (lm) lastmods.set(u, lm);
  }
  return { kind, locs, lastmods };
}

/** A URL compared loosely: no fragment, no trailing slash, lowercase host. */
function key(u: URL, keepScheme: boolean, keepWww: boolean): string {
  const host = keepWww ? u.hostname.toLowerCase() : u.hostname.toLowerCase().replace(/^www\./, "");
  const path = u.pathname.replace(/\/+$/, "") || "/";
  return `${keepScheme ? u.protocol : ""}//${host}${u.port ? `:${u.port}` : ""}${path}${u.search}`;
}

/** Is `page` among `locs`, exactly or under another form of its address? */
export function findInSitemap(locs: readonly string[], page: URL): { found: "yes" | "variant" | "no"; as?: string } {
  const exact = key(page, true, true);
  const loose = key(page, false, false);
  let variant: string | undefined;
  for (const l of locs) {
    let u: URL;
    try {
      u = new URL(l);
    } catch {
      continue;
    }
    if (key(u, true, true) === exact) return { found: "yes", as: l };
    if (!variant && key(u, false, false) === loose) variant = l;
  }
  return variant ? { found: "variant", as: variant } : { found: "no" };
}

const errText = (e: unknown) => (e instanceof FetchError ? e.message : "It couldn't be fetched.");

async function fetchVariant(start: string): Promise<VariantResult> {
  try {
    const r = await fetchPublicPage(checkTarget(start), { maxBytes: 16 * 1024, timeoutMs: 5000, maxRedirects: 5 });
    return { start, finalUrl: r.finalUrl, status: r.status, hops: r.hops };
  } catch (e) {
    return { start, error: errText(e) };
  }
}

async function sitemapFile(url: string): Promise<{ file: SitemapFile; locs: string[]; lastmods: Map<string, string> }> {
  try {
    const r = await fetchPublicPage(checkTarget(url), { timeoutMs: 6000, maxRedirects: 3 });
    if (r.status === 404 || r.status === 410) return { file: { url, status: r.status, kind: "missing", count: 0 }, locs: [], lastmods: new Map() };
    if (r.status >= 400) return { file: { url, status: r.status, kind: "error", count: 0 }, locs: [], lastmods: new Map() };
    if (!r.body && /gzip|octet-stream/i.test(r.contentType)) return { file: { url, status: r.status, kind: "compressed", count: 0 }, locs: [], lastmods: new Map() };
    const parsed = readSitemapLocs(r.body);
    return { file: { url, status: r.status, kind: parsed.kind, count: parsed.locs.length, truncated: r.truncated || undefined }, locs: parsed.locs, lastmods: parsed.lastmods };
  } catch (e) {
    return { file: { url, kind: "error", count: 0, error: errText(e) }, locs: [], lastmods: new Map() };
  }
}

/** Children of an index worth reading first: those whose name shares a word with the page's path. */
export function rankChildren(children: readonly string[], page: URL): string[] {
  const words = page.pathname.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  const score = (c: string) => (words.some((w) => c.toLowerCase().includes(w)) ? 1 : 0);
  return [...children].map((c, i) => ({ c, i })).sort((a, b) => score(b.c) - score(a.c) || a.i - b.i).map((x) => x.c);
}

export async function checkSite(page: URL): Promise<SiteInfo> {
  const origin = page.origin;
  const robotsP = fetchPublicPage(checkTarget(`${origin}/robots.txt`), { maxBytes: 512 * 1024, timeoutMs: 5000, maxRedirects: 3 })
    .then((r) => (r.status === 200 ? r.body : null))
    .catch(() => null);
  const llmsP = fetchPublicPage(checkTarget(`${origin}/llms.txt`), { maxBytes: 64 * 1024, timeoutMs: 5000, maxRedirects: 3 })
    .then((r) => ({ status: r.status, found: r.status === 200 && !/html/i.test(r.contentType) && r.body.trim().length > 0 }))
    .catch(() => ({ status: undefined, found: false }));
  const variantsP = Promise.all(variantStarts(page).map(fetchVariant));

  const robots = await robotsP;
  const robotsSitemaps = robots === null ? null : parseRobotsTxt(robots).sitemaps;
  const candidates = robotsSitemaps?.length ? robotsSitemaps.slice(0, 2) : [`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`];

  const sitemaps: SitemapFile[] = [];
  const st: { listed: SiteInfo["listed"]; listedAs?: string; lastmod?: string } = { listed: "unknown" };
  let checkedChildren: number | undefined;
  let totalChildren: number | undefined;
  const look = (locs: string[], lastmods: Map<string, string>) => {
    const f = findInSitemap(locs, page);
    if (f.found === "yes" || (f.found === "variant" && st.listed !== "yes")) {
      st.listed = f.found;
      st.listedAs = f.as;
      st.lastmod = f.as ? lastmods.get(f.as) : undefined;
    } else if (st.listed === "unknown") st.listed = "no";
  };

  for (const url of candidates) {
    if (sitemaps.length >= MAX_SITEMAP_FILES || st.listed === "yes") break;
    const top = await sitemapFile(url);
    sitemaps.push(top.file);
    if (top.file.kind === "urlset") look(top.locs, top.lastmods);
    if (top.file.kind === "index") {
      const children = rankChildren(top.locs, page).slice(0, MAX_SITEMAP_FILES - sitemaps.length);
      totalChildren = (totalChildren ?? 0) + top.locs.length;
      checkedChildren = (checkedChildren ?? 0) + children.length;
      const read = await Promise.all(children.map(sitemapFile));
      for (const c of read) {
        sitemaps.push(c.file);
        if (c.file.kind === "urlset") look(c.locs, c.lastmods);
      }
    }
  }
  // An index with files left unread can't prove the page is missing.
  if (st.listed === "no" && totalChildren !== undefined && (checkedChildren ?? 0) < totalChildren) st.listed = "unknown";
  if (!sitemaps.some((f) => f.kind === "urlset")) st.listed = "unknown";

  const llms = await llmsP;
  return {
    variants: await variantsP,
    robotsSitemaps,
    sitemaps,
    listed: st.listed,
    listedAs: st.listedAs,
    lastmod: st.lastmod,
    checkedChildren,
    totalChildren,
    llms: { url: `${origin}/llms.txt`, ...llms },
  };
}
