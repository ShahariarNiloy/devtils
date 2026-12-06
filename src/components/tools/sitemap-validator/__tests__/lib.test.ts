/** Sitemap validator (G1–G3). Run: npx tsx src/components/tools/sitemap-validator/__tests__/lib.test.ts */
import { validateSitemap } from "../sitemap-validator.lib";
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

const NOW = new Date("2026-12-05T00:00:00Z");
const xml = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`;
const g1 = validateSitemap(xml("<url><loc>https://example.com/</loc><lastmod>2026-11-18T10:00:00</lastmod></url>"), NOW);
check("G1 a time with no timezone says to add one, e.g. +00:00", g1.checks.some((c) => /add one, e\.g\. \+00:00/.test(c.text)) && !g1.checks.some((c) => /\(YYYY-MM-DD\)/.test(c.text)), g1.checks);
const g2 = validateSitemap("https://example.com/\nhttps://example.com/a\nexample.com/b", NOW);
check("G2 a text sitemap isn't read as XML, and a line without https:// is reported", g2.kind === "text" && g2.checks.some((c) => /Line 3: Not an absolute URL/.test(c.text)), g2.checks);
const g2ok = validateSitemap("https://example.com/\nhttps://example.com/a\nhttps://example.com/a", NOW);
check("G2 its URLs are validated and it says it was read as a text sitemap", g2ok.kind === "text" && g2ok.checks.some((c) => /Read as a text sitemap/.test(c.text)) && g2ok.checks.some((c) => /Duplicate URL/.test(c.text)));
const g3 = validateSitemap(xml("<url><loc>https://cdn.example.net/x</loc></url>"), NOW, "https://example.com/sitemap.xml");
check("G3 the Sitemap URL's host is used for the same-host check", g3.checks.some((c) => /Different host \(cdn\.example\.net\)/.test(c.text)), g3.checks);
const g3b = validateSitemap(xml("<url><loc>https://example.com/</loc></url>"), NOW);
check("G3 when empty, it says the host was assumed from the first URL", g3b.checks.some((c) => /Host assumed from the first URL \(example\.com\)/.test(c.text)));

console.log(`
${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

