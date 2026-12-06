/** Hreflang sitemap (D1–D4). Run: npx tsx src/components/tools/hreflang-sitemap/__tests__/lib.test.ts */
import { buildHreflangSitemap, DEFAULT_LASTMOD } from "../hreflang-sitemap.lib";
import { buildHreflang } from "../../hreflang-generator/hreflang-generator.lib";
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

const opts = { lastmod: false, firstIsXDefault: false, today: "2026-12-05" };
check("D1 Add lastmod is off by default", DEFAULT_LASTMOD === false);
const on = buildHreflangSitemap("en,de\nhttps://example.com/,https://example.com/de/", { ...opts, lastmod: true });
check("D1 when on, a note says it must be the real last-modified date", on.checks.some((c) => /real last-modified date/.test(c.text)) && on.xml.includes("<lastmod>2026-12-05</lastmod>"));
const d2 = buildHreflangSitemap("en,en-UK\nhttps://example.com/,https://example.com/uk/", opts);
const gen = buildHreflang([{ lang: "en", url: "https://example.com/" }, { lang: "en-UK", url: "https://example.com/uk/" }], "", "html");
check("D2 en-UK is not rewritten to en-GB", !d2.xml.includes("en-GB") && !d2.xml.includes("en-UK"));
check("D2 matches the generator: en-UK left out there too", !gen.includes("en-UK") && !gen.includes("en-GB") && d2.omitted.some((o) => /en-UK/.test(o.what)));
const d3 = buildHreflangSitemap("en\nhttp://example.com/y z/", opts);
check("D3 a space reports \"URL contains a space\"", d3.checks.some((c) => /URL contains a space/.test(c.text)) && !d3.checks.some((c) => /isn't an absolute URL/.test(c.text)), d3.checks);
const d4 = buildHreflangSitemap("en\nhttps://example.com/a<b", opts);
check("D4 \"<\" is flagged as not allowed in a URL", d4.checks.some((c) => /“<” isn't allowed in a URL/.test(c.text)) && !d4.xml.includes("a<b") && !d4.xml.includes("a&lt;b"), d4.checks);

console.log(`
${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

