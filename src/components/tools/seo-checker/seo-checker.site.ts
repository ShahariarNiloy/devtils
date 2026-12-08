/**
 * SEO checker, phase 3: checks from extra requests. Site setup (address
 * variants, sitemap, llms.txt) and broken links come from our server;
 * Core Web Vitals from Google PageSpeed Insights, called from the browser.
 * Pure: these turn the responses into checks. No React, no DOM.
 */

import type { LinksInfo, SiteInfo, VariantResult } from "@/lib/seo-fetch/site-types";
import type { Check } from "../seo-shared/seo.lib";

const trimSlash = (u: string) => u.replace(/\/+$/, "");
const shortUrl = (u: string) => u.replace(/^https?:\/\//, "");

/* ---------------------------------------------------------------- site */

/** Where most working variants end up: the site's real home address. */
export function homeOf(variants: readonly VariantResult[]): string | null {
  const counts = new Map<string, number>();
  for (const v of variants) if (v.finalUrl && (v.status ?? 0) < 400) counts.set(trimSlash(v.finalUrl), (counts.get(trimSlash(v.finalUrl)) ?? 0) + 1);
  let best: string | null = null;
  let n = 0;
  for (const [u, c] of counts) {
    // Ties go to https.
    if (c > n || (c === n && u.startsWith("https:") && !best?.startsWith("https:"))) {
      best = u;
      n = c;
    }
  }
  return best;
}

export function siteChecks(info: SiteInfo): Check[] {
  const out: Check[] = [];
  const add = (level: Check["level"], text: string) => out.push({ level, text });

  /* Address variants */
  const ok = info.variants.filter((v) => v.finalUrl && (v.status ?? 0) < 400);
  const home = homeOf(info.variants);
  if (!ok.length) add("warn", "None of the usual addresses for the site's home page (http/https, with and without www) loaded.");
  else {
    const finals = new Set(ok.map((v) => trimSlash(v.finalUrl ?? "")));
    if (finals.size > 1) {
      add("warn", `The home page answers at ${finals.size} different addresses (${[...finals].map(shortUrl).join(", ")}), so search engines see duplicates. Redirect them all to one.`);
    }
    const insecure = ok.filter((v) => v.start.startsWith("http:") && v.finalUrl?.startsWith("http:"));
    if (insecure.length) add("warn", `${shortUrl(insecure[0].start)} stays on http instead of redirecting to https.`);
    const temp = ok.filter((v) => v.hops?.some((h) => h.status === 302 || h.status === 307));
    if (temp.length) add("warn", `${temp.map((v) => v.start).join(", ")} ${temp.length === 1 ? "uses" : "use"} a temporary redirect (302/307). Use 301 so ranking moves to the final address.`);
    const long = ok.filter((v) => (v.hops?.length ?? 1) > 3);
    if (long.length) add("info", `${shortUrl(long[0].start)} takes ${(long[0].hops?.length ?? 1) - 1} redirects to reach the home page. One is enough.`);
    const failed = info.variants.filter((v) => v.error);
    if (failed.length && ok.length) add("info", `${failed.map((v) => shortUrl(v.start)).join(", ")} didn't load (${failed[0].error?.replace(/\.$/, "").toLowerCase()}). Fine if nobody links there.`);
    if (finals.size === 1 && !insecure.length && !temp.length && home) {
      add("ok", `Every way of typing the address ends up at ${shortUrl(home)}, with permanent redirects.`);
    }
  }

  /* Sitemap */
  const readable = info.sitemaps.filter((s) => s.kind === "urlset" || s.kind === "index");
  if (!readable.length) {
    const tried = info.sitemaps.map((s) => shortUrl(s.url)).join(" and ");
    if (info.sitemaps.some((s) => s.kind === "compressed")) add("info", "The sitemap is gzip-compressed, which this check doesn't read.");
    else add("warn", `No sitemap found (tried ${tried || "/sitemap.xml"}${info.robotsSitemaps?.length ? "" : ", and robots.txt doesn't list one"}).`);
  } else {
    if (info.robotsSitemaps !== null && !info.robotsSitemaps.length) add("info", "robots.txt doesn't point to the sitemap. Add a Sitemap: line so every crawler finds it.");
    const broken = info.sitemaps.filter((s) => s.kind === "invalid" || s.kind === "error" || s.kind === "missing");
    for (const b of broken.slice(0, 2)) {
      if (b.kind === "invalid") add("warn", `${shortUrl(b.url)} isn't a valid sitemap (no <urlset> or <sitemapindex>).`);
      else if (info.robotsSitemaps?.includes(b.url)) add("warn", `The sitemap robots.txt lists, ${shortUrl(b.url)}, answers ${b.status ?? b.error ?? "an error"}.`);
    }
    if (info.sitemaps.some((s) => s.truncated)) add("info", "A sitemap is over 2 MB; only the start was read.");
    const urls = readable.reduce((n, s) => n + (s.kind === "urlset" ? s.count : 0), 0);
    if (info.listed === "yes") add("ok", `This page is in the sitemap${info.lastmod ? ` (lastmod ${info.lastmod})` : ""}.`);
    else if (info.listed === "variant") add("warn", `The sitemap lists this page as ${info.listedAs ?? "another address"}, not the address it's served at. List the canonical URL.`);
    else if (info.listed === "no") add("warn", `This page isn't in the sitemap (${urls.toLocaleString("en")} URLs checked). Add it so search engines find it sooner.`);
    else if (info.totalChildren) add("info", `The sitemap index lists ${info.totalChildren} files; ${info.checkedChildren ?? 0} were read and this page wasn't in them.`);
  }

  /* llms.txt */
  if (info.llms.found) add("ok", "The site has an llms.txt for AI tools.");
  else add("info", "No llms.txt. It's an optional file that gives AI tools a short guide to your site.");
  return out;
}

/* --------------------------------------------------------------- links */

/** Statuses that usually mean "no bots", not "broken". */
const BOT_WALL = new Set([401, 403, 429, 999]);

export interface LinkSummary {
  broken: LinksInfo["results"];
  walled: LinksInfo["results"];
  redirected: LinksInfo["results"];
}

export function summarizeLinks(info: LinksInfo): LinkSummary {
  return {
    broken: info.results.filter((r) => r.error || ((r.status ?? 0) >= 400 && !BOT_WALL.has(r.status ?? 0))),
    walled: info.results.filter((r) => !r.error && BOT_WALL.has(r.status ?? 0)),
    redirected: info.results.filter((r) => r.internal && !r.error && (r.redirects ?? 0) > 0 && (r.status ?? 0) < 400),
  };
}

export function linkChecks(info: LinksInfo): Check[] {
  const out: Check[] = [];
  const n = info.results.length;
  if (!n) return [{ level: "info", text: "No links to check." }];
  const s = summarizeLinks(info);
  if (s.broken.length) out.push({ level: "err", text: `${s.broken.length} of ${n} checked links ${s.broken.length === 1 ? "is" : "are"} broken (an error page, or the site doesn't answer).` });
  if (s.walled.length) out.push({ level: "info", text: `${s.walled.length} link${s.walled.length === 1 ? "" : "s"} refused our checker (${[...new Set(s.walled.map((r) => r.status))].join(", ")}). Usually bot protection; open ${s.walled.length === 1 ? "it" : "them"} in a browser to be sure.` });
  if (s.redirected.length) out.push({ level: "info", text: `${s.redirected.length} internal link${s.redirected.length === 1 ? " redirects" : "s redirect"}. Link straight to the final address to save a hop.` });
  if (info.found > n) out.push({ level: "info", text: `Checked ${n} of ${info.found} links (internal first, at most 10 per other site).` });
  if (!s.broken.length) out.push({ level: "ok", text: `All ${n - s.walled.length} reachable links work.` });
  return out;
}

/* ------------------------------------------------------ Core Web Vitals */

export type Strategy = "mobile" | "desktop";
type Rating = "good" | "ni" | "poor";

export interface FieldMetric {
  name: "LCP" | "INP" | "CLS";
  p75: number;
  rating: Rating;
}

export interface Vitals {
  strategy: Strategy;
  /** Lighthouse performance score, 0–100. */
  score: number | null;
  lab: { lcp: number | null; cls: number | null; tbt: number | null; fcp: number | null; si: number | null };
  /** Real-user (CrUX) data: for this page, else the whole site, else none. */
  field: { scope: "page" | "origin"; metrics: FieldMetric[] } | null;
}

/** Google's thresholds: good at or under the first, poor over the second. */
const THRESHOLDS: Record<FieldMetric["name"], [number, number]> = { LCP: [2500, 4000], INP: [200, 500], CLS: [0.1, 0.25] };

export function rate(name: FieldMetric["name"], v: number): Rating {
  const [good, poor] = THRESHOLDS[name];
  if (v <= good) return "good";
  if (v <= poor) return "ni";
  return "poor";
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const at = (o: unknown, ...path: string[]): unknown => path.reduce<unknown>((x, k) => (x && typeof x === "object" ? Reflect.get(x, k) : undefined), o);

/** Read a PageSpeed Insights v5 response; null when it isn't one. */
export function readPageSpeed(json: unknown, strategy: Strategy): Vitals | null {
  const lh = at(json, "lighthouseResult");
  if (!lh) return null;
  const audit = (id: string) => num(at(lh, "audits", id, "numericValue"));
  const perf = num(at(lh, "categories", "performance", "score"));
  const fieldFrom = (exp: unknown) => {
    const m = at(exp, "metrics");
    if (!m) return null;
    const metrics: FieldMetric[] = [];
    const lcp = num(at(m, "LARGEST_CONTENTFUL_PAINT_MS", "percentile"));
    const inp = num(at(m, "INTERACTION_TO_NEXT_PAINT", "percentile"));
    const cls = num(at(m, "CUMULATIVE_LAYOUT_SHIFT_SCORE", "percentile"));
    if (lcp !== null) metrics.push({ name: "LCP", p75: lcp, rating: rate("LCP", lcp) });
    if (inp !== null) metrics.push({ name: "INP", p75: inp, rating: rate("INP", inp) });
    // CrUX reports CLS × 100.
    if (cls !== null) metrics.push({ name: "CLS", p75: cls / 100, rating: rate("CLS", cls / 100) });
    return metrics.length ? metrics : null;
  };
  const pageField = fieldFrom(at(json, "loadingExperience"));
  const originField = pageField ? null : fieldFrom(at(json, "originLoadingExperience"));
  let field: Vitals["field"] = null;
  if (pageField) field = { scope: "page", metrics: pageField };
  else if (originField) field = { scope: "origin", metrics: originField };
  return {
    strategy,
    score: perf === null ? null : Math.round(perf * 100),
    lab: {
      lcp: audit("largest-contentful-paint"),
      cls: audit("cumulative-layout-shift"),
      tbt: audit("total-blocking-time"),
      fcp: audit("first-contentful-paint"),
      si: audit("speed-index"),
    },
    field,
  };
}

export const formatMetric = (name: FieldMetric["name"] | "TBT" | "FCP" | "SI", v: number): string => {
  if (name === "CLS") return v.toFixed(2);
  if (name === "INP" || name === "TBT") return `${Math.round(v)} ms`;
  return `${(v / 1000).toFixed(1)} s`;
};

const GOOD_TEXT: Record<FieldMetric["name"], string> = { LCP: "under 2.5 s", INP: "under 200 ms", CLS: "under 0.1" };
const LABEL: Record<FieldMetric["name"], string> = { LCP: "Largest Contentful Paint", INP: "Interaction to Next Paint", CLS: "Cumulative Layout Shift" };

export function vitalsChecks(v: Vitals): Check[] {
  const out: Check[] = [];
  const device = v.strategy === "mobile" ? "on phones" : "on desktop";
  if (v.field) {
    const who = v.field.scope === "page" ? "Real visitors" : "Real visitors across the site (not enough data for this page alone)";
    for (const m of v.field.metrics) {
      const val = formatMetric(m.name, m.p75);
      if (m.rating === "poor") out.push({ level: "err", text: `${who}: ${LABEL[m.name]} (${m.name}) is ${val} ${device}, which Google rates poor. Good is ${GOOD_TEXT[m.name]}.` });
      else if (m.rating === "ni") out.push({ level: "warn", text: `${who}: ${LABEL[m.name]} (${m.name}) is ${val} ${device}, which needs improvement. Good is ${GOOD_TEXT[m.name]}.` });
      else out.push({ level: "ok", text: `${who}: ${m.name} is ${val} ${device}, which is good.` });
    }
  } else {
    out.push({ level: "info", text: "Google has no real-visitor data for this page or site yet (it needs enough Chrome traffic). The lab test below still applies." });
  }
  if (v.score !== null) {
    if (v.score < 50) out.push({ level: "warn", text: `Lab test: performance score ${v.score}/100 ${device}. Under 50 usually means slow loading or heavy JavaScript.` });
    else if (v.score < 90) out.push({ level: "info", text: `Lab test: performance score ${v.score}/100 ${device}.` });
    else out.push({ level: "ok", text: `Lab test: performance score ${v.score}/100 ${device}.` });
  }
  return out;
}
