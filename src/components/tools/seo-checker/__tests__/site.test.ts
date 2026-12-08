/** SEO checker phase 3: site setup, sitemap, broken links, Core Web Vitals (no network). Run: npx tsx src/components/tools/seo-checker/__tests__/site.test.ts */
import { findInSitemap, rankChildren, readSitemapLocs, variantStarts } from "@/lib/seo-fetch/site-check";
import { MAX_INTERNAL, MAX_LINKS, MAX_PER_HOST, pickLinks } from "@/lib/seo-fetch/links-check";
import type { SiteInfo } from "@/lib/seo-fetch/site-types";
import { guideFor, type FixContext } from "../seo-checker.guide";
import { homeOf, linkChecks, rate, readPageSpeed, siteChecks, summarizeLinks, vitalsChecks } from "../seo-checker.site";
/* eslint-disable no-console */
let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, hint?: unknown) {
  if (ok) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.error(`  ✗ ${name}`);
    if (hint !== undefined) console.error(`      ${typeof hint === "string" ? hint : JSON.stringify(hint)}`);
  }
}
const ctx: FixContext = { url: "https://shop.example/pricing", title: "Pricing", desc: "", path: "/pricing" };
const page = new URL("https://shop.example/pricing");
const T = (cs: { level: string; text: string }[]) => cs.map((c) => `${c.level}:${c.text}`);

/* Variants */
check("variants: apex domain tries http/https × bare/www", variantStarts(page).join(" ") === "http://shop.example/ https://shop.example/ http://www.shop.example/ https://www.shop.example/");
check("variants: a www page tries the same four", variantStarts(new URL("https://www.shop.example/a")).length === 4);
check("variants: a subdomain tries only http and https", variantStarts(new URL("https://blog.shop.example/a")).join(" ") === "http://blog.shop.example/ https://blog.shop.example/");
check("variants: example.co.uk counts as an apex", variantStarts(new URL("https://example.co.uk/")).length === 4);

/* Sitemap parsing */
const xml = `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>https://shop.example/</loc></url>
<url><loc><![CDATA[https://shop.example/pricing/]]></loc><lastmod>2026-11-30</lastmod></url>
<url><loc>https://shop.example/a?x=1&amp;y=2</loc></url></urlset>`;
const parsed = readSitemapLocs(xml);
check("sitemap: urlset locs read, CDATA and entities undone", parsed.kind === "urlset" && parsed.locs.join(" ") === "https://shop.example/ https://shop.example/pricing/ https://shop.example/a?x=1&y=2", parsed.locs);
check("sitemap: lastmod kept per URL", parsed.lastmods.get("https://shop.example/pricing/") === "2026-11-30");
check("sitemap: an index is recognised", readSitemapLocs(`<sitemapindex><sitemap><loc>https://shop.example/s1.xml</loc></sitemap></sitemapindex>`).kind === "index");
check("sitemap: HTML is invalid", readSitemapLocs("<html><body>404</body></html>").kind === "invalid");
check("sitemap: the page matches despite a trailing slash", findInSitemap(parsed.locs, page).found === "yes");
check("sitemap: http or www forms match as a variant", findInSitemap(["http://www.shop.example/pricing"], page).found === "variant" && findInSitemap(["https://shop.example/other"], page).found === "no");
check("sitemap: index children sharing a word with the path go first", rankChildren(["https://s/blog.xml", "https://s/pricing-pages.xml", "https://s/x.xml"], page)[0] === "https://s/pricing-pages.xml");

/* Links picked from the page */
const many = Array.from({ length: 30 }, (_, i) => `<a href="https://big.example/p${i}">x</a>`).join("") + Array.from({ length: 30 }, (_, i) => `<a href="/in${i}">y</a>`).join("");
const picked = pickLinks(`<base href="https://shop.example/docs/"><a href="#a">x</a><a href="mailto:a@b">m</a><a href="guide">g</a><a href="guide#part">g2</a><a href="/pricing">self</a>${many}`, page);
check("links: fragments, mailto and the page itself are skipped; #hash duplicates collapse", picked.links[0].url === "https://shop.example/docs/guide" && !picked.links.some((l) => l.url.endsWith("/pricing")), picked.links.slice(0, 3));
check(`links: capped at ${MAX_LINKS} total, ${MAX_INTERNAL} internal and ${MAX_PER_HOST} per other host, internal first`, picked.links.length === MAX_LINKS && picked.links.filter((l) => l.internal).length === MAX_INTERNAL && picked.links.filter((l) => !l.internal).length === MAX_PER_HOST && picked.links[0].internal && picked.found === 61, { n: picked.links.length, found: picked.found });

/* Site checks */
const v = (start: string, finalUrl?: string, hops: number[] = [200], error?: string) => ({ start, finalUrl, status: finalUrl ? hops[hops.length - 1] : undefined, hops: finalUrl ? hops.map((s) => ({ url: start, status: s })) : undefined, error });
const site = (over: Partial<SiteInfo>): SiteInfo => ({
  variants: [v("http://shop.example/", "https://shop.example/", [301, 200]), v("https://shop.example/", "https://shop.example/"), v("http://www.shop.example/", "https://shop.example/", [301, 200]), v("https://www.shop.example/", "https://shop.example/", [301, 200])],
  robotsSitemaps: ["https://shop.example/sitemap.xml"],
  sitemaps: [{ url: "https://shop.example/sitemap.xml", status: 200, kind: "urlset", count: 3 }],
  listed: "yes",
  lastmod: "2026-11-30",
  llms: { url: "https://shop.example/llms.txt", status: 200, found: true },
  ...over,
});
const good = T(siteChecks(site({})));
check("site: a clean setup passes on every point", good.join("|") === "ok:Every way of typing the address ends up at shop.example, with permanent redirects.|ok:This page is in the sitemap (lastmod 2026-11-30).|ok:The site has an llms.txt for AI tools.", good);
check("site: home address is the most common final URL", homeOf(site({}).variants) === "https://shop.example");
const dup = T(siteChecks(site({ variants: [v("http://shop.example/", "http://shop.example/"), v("https://shop.example/", "https://shop.example/"), v("http://www.shop.example/", "https://www.shop.example/", [302, 200]), v("https://www.shop.example/", undefined, [], "That host isn't on the public internet.")] })));
check("site: several final addresses are duplicates", dup.some((t) => /^warn:The home page answers at 3 different addresses/.test(t)), dup);
check("site: http not moving to https is flagged", dup.some((t) => t === "warn:shop.example/ stays on http instead of redirecting to https."));
check("site: a 302 in a variant's chain is flagged", dup.some((t) => /^warn:http:\/\/www\.shop\.example\/ uses a temporary redirect/.test(t)));
check("site: a variant that doesn't load is a note", dup.some((t) => /^info:www\.shop\.example\/ didn't load/.test(t)));
const nomap = T(siteChecks(site({ robotsSitemaps: [], sitemaps: [{ url: "https://shop.example/sitemap.xml", status: 404, kind: "missing", count: 0 }], listed: "unknown", llms: { url: "x", status: 404, found: false } })));
check("site: no sitemap is a warning; no llms.txt is only a note", nomap.some((t) => /^warn:No sitemap found/.test(t)) && nomap.some((t) => /^info:No llms\.txt/.test(t)), nomap);
check("site: page missing from the sitemap", T(siteChecks(site({ listed: "no" }))).some((t) => /^warn:This page isn't in the sitemap \(3 URLs checked\)/.test(t)));
check("site: listed under another address", T(siteChecks(site({ listed: "variant", listedAs: "http://shop.example/pricing" }))).some((t) => /^warn:The sitemap lists this page as http:\/\/shop\.example\/pricing/.test(t)));
check("site: no Sitemap: line in robots.txt is a note", T(siteChecks(site({ robotsSitemaps: [] }))).some((t) => /^info:robots\.txt doesn't point to the sitemap/.test(t)));
check("site: an index read only in part is a note, not a verdict", T(siteChecks(site({ listed: "unknown", totalChildren: 9, checkedChildren: 3, sitemaps: [{ url: "https://shop.example/sitemap.xml", status: 200, kind: "index", count: 9 }] }))).some((t) => /^info:The sitemap index lists 9 files; 3 were read/.test(t)));

/* Link results */
const linkInfo = {
  found: 55,
  results: [
    { url: "https://shop.example/a", internal: true, status: 200, redirects: 0 },
    { url: "https://shop.example/old", internal: true, status: 200, redirects: 1 },
    { url: "https://shop.example/gone", internal: true, status: 404 },
    { url: "https://dead.example/", internal: false, error: "That host doesn't exist." },
    { url: "https://www.linkedin.com/x", internal: false, status: 999 },
  ],
};
const ls = summarizeLinks(linkInfo);
check("links: 404 and unreachable are broken; 999 is bot protection; redirects counted", ls.broken.length === 2 && ls.walled.length === 1 && ls.redirected.length === 1);
const lc = T(linkChecks(linkInfo));
check("links: the checks say so, and how many were checked", lc.some((t) => t === "err:2 of 5 checked links are broken (an error page, or the site doesn't answer).") && lc.some((t) => /^info:1 link refused our checker \(999\)/.test(t)) && lc.some((t) => t === "info:Checked 5 of 55 links (internal first, at most 10 per other site)."), lc);

/* PageSpeed */
check("vitals: Google's thresholds", rate("LCP", 2500) === "good" && rate("LCP", 3000) === "ni" && rate("LCP", 4001) === "poor" && rate("INP", 180) === "good" && rate("CLS", 0.3) === "poor");
const psi = {
  lighthouseResult: { categories: { performance: { score: 0.42 } }, audits: { "largest-contentful-paint": { numericValue: 5200 }, "cumulative-layout-shift": { numericValue: 0.02 }, "total-blocking-time": { numericValue: 640 }, "first-contentful-paint": { numericValue: 2100 }, "speed-index": { numericValue: 4800 } } },
  loadingExperience: { metrics: { LARGEST_CONTENTFUL_PAINT_MS: { percentile: 3100 }, INTERACTION_TO_NEXT_PAINT: { percentile: 120 }, CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 31 } } },
};
const vit = readPageSpeed(psi, "mobile");
check("vitals: score, lab values and field percentiles read (CLS ÷ 100)", vit?.score === 42 && vit.lab.lcp === 5200 && vit.field?.scope === "page" && vit.field.metrics.find((m) => m.name === "CLS")?.p75 === 0.31, vit);
const vc = T(vitalsChecks(vit ?? (null as never)));
check("vitals: poor CLS is an error, LCP needs improvement, INP good, low score warns", vc.some((t) => /^err:Real visitors: Cumulative Layout Shift \(CLS\) is 0\.31 on phones/.test(t)) && vc.some((t) => /^warn:Real visitors: Largest Contentful Paint \(LCP\) is 3\.1 s/.test(t)) && vc.some((t) => /^ok:Real visitors: INP is 120 ms/.test(t)) && vc.some((t) => /^warn:Lab test: performance score 42\/100 on phones\. Under 50/.test(t)), vc);
const originOnly = readPageSpeed({ lighthouseResult: { categories: { performance: { score: 0.95 } }, audits: {} }, originLoadingExperience: { metrics: { LARGEST_CONTENTFUL_PAINT_MS: { percentile: 1800 } } } }, "desktop");
check("vitals: falls back to site-wide data, and says so", originOnly?.field?.scope === "origin" && T(vitalsChecks(originOnly ?? (null as never))).some((t) => /across the site/.test(t)));
check("vitals: no field data is an honest note", T(vitalsChecks(readPageSpeed({ lighthouseResult: { categories: { performance: { score: 0.9 } } } }, "mobile") ?? (null as never))).some((t) => /^info:Google has no real-visitor data/.test(t)));
check("vitals: not a PageSpeed response → null", readPageSpeed({ error: { code: 429 } }, "mobile") === null);

/* Every phase 3 issue has a guide */
const issues = [...siteChecks(site({ variants: dup.length ? site({}).variants.map((x, i) => (i === 0 ? v("http://shop.example/", "http://shop.example/") : x)) : [], listed: "no" })), ...siteChecks(site({ robotsSitemaps: [], sitemaps: [{ url: "https://shop.example/sitemap.xml", status: 200, kind: "invalid", count: 0 }, { url: "https://shop.example/s2.xml", status: 200, kind: "urlset", count: 1 }], listed: "variant", listedAs: "http://x" })), ...siteChecks(site({ variants: [], sitemaps: [], robotsSitemaps: null })), ...linkChecks(linkInfo), ...vitalsChecks(vit ?? (null as never)), ...vitalsChecks({ strategy: "mobile", score: 30, lab: { lcp: null, cls: null, tbt: null, fcp: null, si: null }, field: { scope: "page", metrics: [{ name: "INP", p75: 600, rating: "poor" }, { name: "LCP", p75: 5000, rating: "poor" }] } })].filter((c) => c.level === "err" || c.level === "warn");
const unguided = issues.filter((c) => !guideFor(c, ctx)).map((c) => c.text);
check(`every phase 3 issue has a fix guide (${issues.length} issues)`, issues.length >= 10 && unguided.length === 0, unguided);
check("each Core Web Vital gets its own advice", new Set(issues.filter((c) => /Real visitors/.test(c.text)).map((c) => guideFor(c, ctx)?.how)).size === 3);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
