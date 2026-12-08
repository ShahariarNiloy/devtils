/** SEO checker phase 2 checks (content, links, images, speed, security, AI crawlers, required JSON-LD). Run: npx tsx src/components/tools/seo-checker/__tests__/more.test.ts */
import { auditPage } from "../seo-checker.lib";
import { countWords, ldRequiredChecks, moreChecks, visibleText } from "../seo-checker.more";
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

const page = new URL("https://shop.example/pricing");
const texts = (r: ReturnType<typeof moreChecks>, id: string) => r.sections.find((s) => s.id === id)?.checks.map((c) => `${c.level}:${c.text}`) ?? [];
const has = (r: ReturnType<typeof moreChecks>, id: string, re: RegExp) => texts(r, id).some((t) => re.test(t));
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");

/* Content */
check("visible text skips head, scripts, styles and noscript", visibleText(`<html><head><title>T</title></head><body><script>var x = "hidden";</script><style>.a{}</style><noscript>no js</noscript><p>Hello &amp; welcome</p></body></html>`) === "Hello & welcome");
check("words count letters and digits, not punctuation", countWords("It's 2026 — hello, world!") === 4);
const spa = moreChecks({ html: `<html><body><div id="root"></div><script src="a.js"></script><script src="b.js"></script><script>boot()</script></body></html>`, page, fetched: true });
check("an empty body with scripts reads as JavaScript-rendered", has(spa, "content", /^warn:Only 0 words .* after JavaScript runs/), texts(spa, "content"));
const thin = moreChecks({ html: `<body><h1>Hi</h1><p>${words(40)}</p></body>`, page, fetched: true });
check("under 100 words is thin content", has(thin, "content", /^warn:The page has only 41 words/), texts(thin, "content"));
const mid = moreChecks({ html: `<body><h1>Hi</h1><p>${words(200)}</p></body>`, page, fetched: true });
check("100–300 words is a note, not a warning", has(mid, "content", /^info:201 words/) && !has(mid, "content", /^warn:/));
const outline = moreChecks({ html: `<body><h1>A</h1><h2>B</h2><h4>C</h4><h2> </h2><p>${words(400)}</p></body>`, page, fetched: true });
check("the outline lists every heading with its level", outline.outline.map((h) => `${h.level}${h.text}`).join(",") === "1A,2B,4C,2", outline.outline);
check("skipped levels and empty headings are flagged", has(outline, "content", /^info:Heading levels skip 1 time/) && has(outline, "content", /^warn:1 heading is empty/));
check("no h1 is a warning (moved from Page basics)", has(moreChecks({ html: `<body><h2>x</h2><p>${words(300)}</p></body>`, page, fetched: true }), "content", /^warn:No <h1> heading/));

/* Links */
const linkHtml = `<body>
<a href="/about">About us</a>
<a href="https://www.shop.example/faq">FAQ</a>
<a href="https://other.example/">Partner</a>
<a href="/terms" rel="nofollow">Terms</a>
<a href="/x"><img src="i.png"></a>
<a href="/y"><img src="i.png" alt="Our team"></a>
<a href="/z">Click here</a>
<a href="#top">Top</a><a href="mailto:a@b.c">Mail</a><a href="javascript:void(0)">JS</a>
</body>`;
const links = moreChecks({ html: linkHtml, page, fetched: true });
check("links: fragments, mailto and javascript: are left out", links.links.length === 7, links.links);
check("links: www and bare host count as internal", links.links.filter((l) => l.internal).length === 6 && texts(links, "links").some((t) => t === "info:7 links: 6 internal, 1 external."), texts(links, "links"));
check("links: nofollow on an internal link is flagged", has(links, "links", /^warn:1 internal link is rel="nofollow"/));
check("links: an image link counts its alt text; one with none has no text", has(links, "links", /^warn:1 link has no text/));
check("links: “Click here” is generic", has(links, "links", /^info:1 link says only “click here”/));
check("links: none at all is a dead end", has(moreChecks({ html: `<body><p>${words(300)}</p></body>`, page, fetched: true }), "links", /^warn:The page has no links/));

/* Images */
const imgs = moreChecks({ html: `<body><img src="a.png"><img src="b.png" alt="" width="10" height="10"><img src="c.png" alt="c" style="aspect-ratio: 1"></body>`, page, fetched: true });
check("images: the ones without alt are listed by src", imgs.noAlt.join(",") === "a.png", imgs.noAlt);
check("images: alt=\"\" counts as alt (decorative)", has(imgs, "images", /^warn:1 of 3 images have no alt attribute/));
check("images: missing width and height (CSS sizes count)", has(imgs, "images", /^warn:1 of 3 images have no width and height/));

/* Speed */
const head = `<html><head><script src="/a.js"></script><script src="/b.js" defer></script><script type="module" src="/m.js"></script><link rel="stylesheet" href="/s.css"></head><body><h1>x</h1></body></html>`;
const speed = moreChecks({ html: head, page, fetched: true, headers: {}, ms: 1800 });
check("speed: only scripts without async/defer/module block", speed.blocking.join(",") === "/a.js,/s.css" && has(speed, "speed", /^warn:1 script in <head> blocks rendering/), speed.blocking);
check("speed: nomodule polyfills don't count as blocking", moreChecks({ html: `<head><script src="/polyfill.js" nomodule></script></head><body></body>`, page, fetched: true }).blocking.length === 0);
check("speed: slow server over 1500 ms is a warning", has(speed, "speed", /^warn:The server took 1800 ms/));
check("speed: 600–1500 ms is a note", has(moreChecks({ html: head, page, fetched: true, ms: 900 }), "speed", /^info:The server took 900 ms/));
const big = `<body>${"x".repeat(20 * 1024)}</body>`;
check("speed: uncompressed HTML over 10 KB is flagged", has(moreChecks({ html: big, page, fetched: true, headers: {} }), "speed", /^warn:The HTML isn't compressed/));
check("speed: gzip is recognised", has(moreChecks({ html: big, page, fetched: true, headers: { "content-encoding": "gzip" } }), "speed", /^ok:The HTML is compressed \(gzip\)/));
check("speed: pasted source says Not checked for size and timing", has(moreChecks({ html: head, page, fetched: false }), "speed", /^skip:Not checked: page size, compression and response time/));

/* Security */
const mixed = moreChecks({ html: `<head><link rel="stylesheet" href="http://cdn.example/s.css"></head><body><img src="http://cdn.example/a.png"><img src="https://cdn.example/b.png"><a href="http://ok.example/">link</a></body>`, page, fetched: true, headers: {} });
check("security: http resources on https are mixed content (links aren't)", mixed.mixed.length === 2 && has(mixed, "security", /^warn:2 resources load over http/), mixed.mixed);
check("security: missing HSTS is a note", has(mixed, "security", /^info:No Strict-Transport-Security/));
check("security: HSTS present passes", has(moreChecks({ html: "<body></body>", page, fetched: true, headers: { "strict-transport-security": "max-age=63072000" } }), "security", /^ok:HSTS is on/));

/* AI crawlers */
const aiBlocked = moreChecks({ html: "<body></body>", page, fetched: true, robotsTxt: "User-agent: GPTBot\nDisallow: /\n\nUser-agent: PerplexityBot\nDisallow: /pricing" });
check("ai: a blocked search crawler is a warning naming it", has(aiBlocked, "ai", /^warn:robots\.txt blocks AI search crawlers \(PerplexityBot\)/), texts(aiBlocked, "ai"));
check("ai: blocked training crawlers are a note, not a warning", has(aiBlocked, "ai", /^info:Model-training crawlers blocked: GPTBot/));
check("ai: per-bot results are kept for the table", aiBlocked.ai?.find((b) => b.name === "GPTBot")?.allowed === false && aiBlocked.ai?.find((b) => b.name === "ClaudeBot")?.allowed === true);
check("ai: no robots.txt means everyone may crawl", has(moreChecks({ html: "<body></body>", page, fetched: true, robotsTxt: null }), "ai", /^ok:AI search crawlers/));
check("ai: pasted source says Not checked", has(moreChecks({ html: "<body></body>", page: null, fetched: false }), "ai", /^skip:/));

/* Required JSON-LD */
const ld = ldRequiredChecks([
  JSON.stringify({ "@type": "Product", name: "X" }),
  JSON.stringify({ "@graph": [{ "@type": "FAQPage", mainEntity: [{ "@type": "Question" }] }, { "@type": "Event", name: "E" }] }),
  "{ not json",
]);
check("json-ld: Product without offers, review or aggregateRating", ld.some((c) => c.level === "warn" && c.text === "Product is missing offers, review or aggregateRating, which Google requires for its rich result."), ld);
check("json-ld: nodes inside @graph are checked", ld.some((c) => c.level === "ok" && c.text.startsWith("FAQPage")) && ld.some((c) => c.level === "warn" && c.text === "Event is missing startDate and location, which Google requires for its rich result."), ld);
check("json-ld: invalid blocks are skipped here (reported elsewhere)", ld.length === 3);

/* Wired into the report */
const report = auditPage({ url: page.href, html: `<html lang="en"><head><title>T</title></head><body><h1>x</h1></body></html>`, status: 200, hops: [{ url: page.href, status: 200 }], headers: {}, robotsTxt: null, ms: 120 });
check("the report carries the new sections in order", report.sections.map((s) => s.id).join(",") === "response,indexing,search,content,links,images,social,data,speed,security,ai,hreflang,basics", report.sections.map((s) => s.id));
check("Page basics keeps lang and viewport, plus app-icon notes", report.sections.find((s) => s.id === "basics")?.checks.some((c) => /apple-touch-icon/.test(c.text)) === true);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
