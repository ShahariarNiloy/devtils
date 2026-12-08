/** SEO checker guides, score, priorities, Markdown and share link. Run: npx tsx src/components/tools/seo-checker/__tests__/guide.test.ts */
import { imageChecks } from "../../open-graph-generator/open-graph-generator.lib";
import type { Check } from "../../seo-shared/seo.lib";
import { assetChecks, auditPage, iconChecks } from "../seo-checker.lib";
import { BLOCKED_CAP, guideFor, priorities, reportMarkdown, scoreReport, shareHash, urlFromHash, type FixContext } from "../seo-checker.guide";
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

const ctx: FixContext = { url: "https://example.com/pricing", title: "Pricing — Example", desc: "Plans for every team.", path: "/pricing" };

/* Pages built to trip every check the audit has. */
const BROKEN = `<html><head><title>Hi</title><title>Again</title>
<meta name="robots" content="noindex, nofollow">
<link rel="canonical" href="/a"><link rel="canonical" href="/b">
<meta property="og:image" content="/img.png"><meta property="og:url" content="https://other.example/x">
<script type="application/ld+json">{ "@type": "Thing", }</script>
</head><body><img src="a.png"><img src="b.png" alt="b"></body></html>`;
const EMPTY = `<html><head></head><body><p>Nothing here.</p></body></html>`;
const ELSEWHERE = `<html lang="en"><head><title>A long enough title for the pricing page of Example Corp and more</title>
<meta name="viewport" content="width=device-width"><meta name="description" content="${"Very long description. ".repeat(12)}">
<link rel="canonical" href="https://example.com/other"></head><body><h1>x</h1></body></html>`;

/* Phase 2: JS-rendered, thin, links, images, speed, mixed content, AI crawlers, required JSON-LD. */
const SPA = `<html><head><script src="/a.js"></script><script src="http://cdn.example/b.js"></script></head><body><div id="root"></div><script>x()</script><h2></h2></body></html>`;
const THIN = `<html><head><script type="application/ld+json">{"@type":"Product","name":"X"}</script></head><body><h1>x</h1><p>few words here</p>
<a href="https://other.example/"></a><a href="/a" rel="nofollow">A</a><img src="a.png" alt="a"></body></html>`;
const NOLINKS = `<html><body><h1>x</h1><p>${"word ".repeat(150)}</p><a href="https://other.example/">Other</a></body></html>`;
const robotsAi = "User-agent: PerplexityBot\nDisallow: /";
const reports = [
  auditPage({ url: "https://example.com/app", html: SPA + " ".repeat(520 * 1024), status: 200, hops: [{ url: "https://example.com/app", status: 200 }], headers: {}, robotsTxt: robotsAi, ms: 2400 }),
  auditPage({ url: "https://example.com/thin", html: THIN, status: 200, hops: [{ url: "https://example.com/thin", status: 200 }], headers: {}, robotsTxt: null }),
  auditPage({ url: "https://example.com/nolinks", html: NOLINKS }),
  auditPage({ url: "https://example.com/nothing", html: "<html><body><h1>x</h1><p>" + "word ".repeat(150) + "</p></body></html>" }),
  auditPage({ url: "http://example.com/pricing", html: BROKEN, status: 404, hops: [{ url: "http://example.com/p", status: 302 }, { url: "http://example.com/q", status: 301 }, { url: "http://example.com/pricing", status: 404 }], headers: { "x-robots-tag": "noindex" }, robotsTxt: "User-agent: *\nDisallow: /pricing" }),
  auditPage({ url: "https://example.com/pricing", html: EMPTY, status: 200, hops: [{ url: "https://example.com/pricing", status: 200 }], headers: {}, robotsTxt: null }),
  auditPage({ url: "https://example.com/pricing", html: ELSEWHERE }),
];
const extra: Check[] = [
  ...iconChecks([{ href: "https://example.com/i.png", kind: "icon", type: "", sizes: "" }], { "https://example.com/i.png": { state: "ok", w: 32, h: 16 } }, true),
  ...iconChecks([{ href: "https://example.com/a.png", kind: "apple", type: "", sizes: "" }], { "https://example.com/a.png": { state: "error" } }, true),
  ...imageChecks({ state: "ok", w: 400, h: 400 }, true),
  ...imageChecks({ state: "ok", w: 900, h: 300 }, true),
  ...imageChecks({ state: "error" }, true),
  ...assetChecks("share", { url: "https://example.com/og.png", status: 200, contentType: "image/png", bytes: 6 * 1048576, blocked: { Twitterbot: true } }),
  ...assetChecks("share", { url: "https://example.com/og.png", status: 404 }),
  ...assetChecks("favicon", { url: "https://example.com/f.ico", status: 200, contentType: "text/html", blocked: { "Googlebot-Image": true } }),
];

const issues = [
  ...reports.flatMap((r) => r.sections.flatMap((s) => s.checks.map((c) => ({ c, s: s.id })))),
  ...extra.map((c) => ({ c, s: "search" })),
].filter((x) => x.c.level === "err" || x.c.level === "warn");
check(`the broken pages raise plenty of issues (${issues.length})`, issues.length >= 45, issues.length);
for (const re of [/after JavaScript runs/, /only \d+ words/, /heading is empty/, /no links/, /No links to other pages/, /internal link is rel="nofollow"/, /link has no text/, /no width and height/, /blocks? rendering/, /Over 500 KB/, /isn't compressed/, /server took/, /over http on this https/, /blocks AI search/, /missing offers/]) {
  check(`phase 2 issue is raised and guided: ${re.source}`, issues.some((x) => re.test(x.c.text) && guideFor(x.c, ctx, x.s) !== null), re.source);
}
const unguided = issues.filter((x) => !guideFor(x.c, ctx, x.s)).map((x) => x.c.text);
check("every issue has a fix guide (why + how)", unguided.length === 0, unguided);
check("passed and info checks have no guide", guideFor({ level: "ok", text: "The page answers 200 OK." }, ctx) === null && guideFor({ level: "info", text: "No hreflang tags" }, ctx) === null);

const canon = guideFor({ level: "warn", text: 'No canonical URL. Add <link rel="canonical"> so duplicates count.' }, ctx);
check("snippets use the page's own values (canonical)", canon?.snippet === '<link rel="canonical" href="https://example.com/pricing" />', canon);
const robots = guideFor({ level: "err", text: "robots.txt blocks Googlebot from this page (“Disallow: /pricing”). Google can't read it." }, ctx);
check("the robots.txt fix allows this path", robots?.snippet === "User-agent: Googlebot\nAllow: /pricing" && robots.impact === 3, robots);
const desc = guideFor({ level: "warn", text: "No meta description — search engines will pick text from the page." }, { ...ctx, desc: 'Say "hi" & <go>' });
check("snippets escape page text", desc?.snippet?.includes("Say &quot;hi&quot; &amp; &lt;go>") === true, desc?.snippet);
check("noindex is high impact", guideFor({ level: "err", text: 'The page has <meta name="robots" content="noindex">, so it won\'t appear in search results.' }, ctx)?.impact === 3);

for (const url of ["", "example.com", "not a url"]) {
  let threw = false;
  try {
    for (const x of issues) guideFor(x.c, { ...ctx, url }, x.s);
  } catch {
    threw = true;
  }
  check(`guides don't throw when the page URL is ${JSON.stringify(url)} (pasted source)`, !threw);
}

/* Score */
const clean = [{ id: "search", checks: [{ level: "ok", text: "Title fits." }] as Check[] }];
check("no issues scores 100 (Great)", scoreReport(clean, ctx, true).value === 100 && scoreReport(clean, ctx, true).label === "Great");
const noindex: Check = { level: "err", text: 'The page has <meta name="robots" content="noindex">, so it won\'t appear in search results.' };
const shortTitle: Check = { level: "warn", text: "Title is short. 50–60 characters usually works best." };
check("a short title costs 2", scoreReport([{ id: "search", checks: [shortTitle] }], ctx, true).value === 98);
check("noindex costs 18 and caps the page at 35", scoreReport([{ id: "indexing", checks: [noindex] }], ctx, false).value === BLOCKED_CAP && scoreReport([{ id: "indexing", checks: [noindex] }], ctx, false).capped);
check("not-checked items mark the score partial but cost nothing", (() => {
  const s = scoreReport([{ id: "response", checks: [{ level: "skip", text: "Not checked: status" }] }], ctx, null);
  return s.partial && s.value === 100;
})());
check("the score never goes below 0", reports.every((r) => scoreReport(r.sections, ctx, r.indexable).value >= 0) && scoreReport(reports[0].sections, ctx, reports[0].indexable).value <= BLOCKED_CAP);

/* Priorities */
const pr = priorities([{ id: "search", checks: [shortTitle, { level: "ok", text: "x" }] }, { id: "indexing", checks: [noindex] }], ctx);
check("priorities: errors first, passed checks left out", pr.length === 2 && pr[0].check === noindex && pr[1].check === shortTitle, pr);
check("priorities point at the check's place in its section", pr[1].sectionId === "search" && pr[1].index === 0);

/* Markdown */
const md = reportMarkdown({ url: ctx.url, score: scoreReport(reports[0].sections, ctx, false), indexable: false, blockers: ["it's marked noindex"], sections: reports[0].sections, ctx, date: "2026-12-08" });
check("Markdown: heading, score, indexability and a Fix first list", md.startsWith("# SEO check: https://example.com/pricing") && /Score: \*\*\d+\/100\*\*/.test(md) && md.includes("Indexable: **no** — it's marked noindex") && md.includes("## Fix first"), md.slice(0, 300));
check("Markdown: each issue carries its fix", /1\. ❌ .*\n {3}- Fix: /.test(md));

/* Share link */
check("share link round-trips through the #fragment", urlFromHash(shareHash("https://example.com/a?b=1&c=2#x")) === "https://example.com/a?b=1&c=2#x");
check("share link uses the fragment, not the query string", shareHash("a.com").startsWith("#url="));
check("a bad fragment is ignored", urlFromHash("#url=%E0%A4%A") === null && urlFromHash("#other=1") === null);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
