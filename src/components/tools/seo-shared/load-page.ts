/**
 * Client for /api/seo/fetch and /api/seo/assets: a public page (and its site's robots.txt) as a
 * crawler sees it. Used by the SEO checker and the tools' "Load from URL".
 */

import { stashHandoff } from "@/lib/handoff";
import type { AssetInfo } from "@/lib/seo-fetch/asset-types";
import type { LinksInfo, SiteInfo } from "@/lib/seo-fetch/site-types";

export interface LoadedPage {
  page: {
    hops: { url: string; status: number }[];
    finalUrl: string;
    status: number;
    headers: Record<string, string>;
    contentType: string;
    body: string;
    truncated: boolean;
    ms: number;
  };
  robots: { url: string; status: number; text: string } | null;
}

/** The endpoint's success shape, checked rather than assumed. */
function isLoaded(d: unknown): d is LoadedPage {
  if (!d || typeof d !== "object" || !("page" in d)) return false;
  const p: unknown = d.page;
  return !!p && typeof p === "object" && "finalUrl" in p && typeof p.finalUrl === "string" && "body" in p && typeof p.body === "string";
}

/** Headers-only crawler checks of up to 4 image URLs. Resolves to [] on any failure — it's a bonus check. */
export async function inspectAssets(urls: readonly string[]): Promise<AssetInfo[]> {
  if (!urls.length) return [];
  try {
    const res = await fetch("/api/seo/assets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ urls }) });
    const data: unknown = await res.json();
    const list: unknown = data && typeof data === "object" && "assets" in data ? data.assets : null;
    return Array.isArray(list) ? list.filter((a): a is AssetInfo => !!a && typeof a === "object" && "url" in a && typeof a.url === "string") : [];
  } catch {
    return [];
  }
}

/** Fetch a public URL through utilyx's server. Throws an Error with a readable message. */
export async function loadPage(url: string): Promise<LoadedPage> {
  const res = await fetch("/api/seo/fetch", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
  const data: unknown = await res.json().catch(() => null);
  if (res.ok && isLoaded(data)) return data;
  const msg = data && typeof data === "object" && "error" in data && typeof data.error === "string" ? data.error : "The page couldn't be loaded.";
  throw new Error(msg);
}

/* ------------------------------------------------------------- handoff */

const HANDOFF_KIND = "utilyx-seo-page";

/**
 * Hand a page the SEO checker already fetched to another SEO tool, so its
 * "Load from URL" fills from it without a second fetch. One-shot, in this
 * tab's session storage (see lib/handoff). False if the browser refused.
 */
export function stashPageFor(slug: string, page: LoadedPage): boolean {
  return stashHandoff(slug, JSON.stringify({ kind: HANDOFF_KIND, page }));
}

/** A page handed over by stashPageFor, or null (also for plain-text handoffs). */
export function readHandedPage(text: string): LoadedPage | null {
  try {
    const v: unknown = JSON.parse(text);
    if (!v || typeof v !== "object" || Reflect.get(v, "kind") !== HANDOFF_KIND) return null;
    const page: unknown = Reflect.get(v, "page");
    return isLoaded(page) ? page : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------- phase 3 */

async function postJson<T>(path: string, body: unknown, ok: (d: unknown) => d is T): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data: unknown = await res.json().catch(() => null);
  if (res.ok && ok(data)) return data;
  const msg = data && typeof data === "object" && "error" in data && typeof data.error === "string" ? data.error : "That check couldn't run.";
  throw new Error(msg);
}

/** Address variants, sitemap and llms.txt, through utilyx's server (about eight small requests). */
export function checkSiteSetup(url: string): Promise<SiteInfo> {
  return postJson("/api/seo/site", { url }, (d): d is SiteInfo => !!d && typeof d === "object" && "variants" in d && Array.isArray(d.variants) && "sitemaps" in d);
}

/** Up to 40 of the page's links, checked by utilyx's server (it reads the links from the page itself). */
export function checkPageLinks(url: string): Promise<LinksInfo> {
  return postJson("/api/seo/links", { url }, (d): d is LinksInfo => !!d && typeof d === "object" && "results" in d && Array.isArray(d.results));
}

/**
 * Google PageSpeed Insights, called from the browser: the page's URL goes
 * from the visitor's browser to Google, not through utilyx. No API key, so
 * Google's shared free quota applies. Takes 15–60 s.
 */
export async function runPageSpeed(url: string, strategy: "mobile" | "desktop", signal?: AbortSignal): Promise<unknown> {
  const api = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&strategy=${strategy}&category=performance`;
  const timeout = AbortSignal.timeout(90_000);
  const res = await fetch(api, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  const data: unknown = await res.json().catch(() => null);
  if (res.ok) return data;
  if (res.status === 429) throw new Error("Google's free PageSpeed quota is used up right now. Try again in a minute, or open the full report on pagespeed.web.dev.");
  const msg = data && typeof data === "object" && "error" in data && data.error && typeof data.error === "object" && "message" in data.error && typeof data.error.message === "string" ? data.error.message : "";
  throw new Error(msg ? `PageSpeed Insights couldn't test the page: ${msg.replace(/^Lighthouse returned error: /, "")}` : "PageSpeed Insights couldn't test the page.");
}
