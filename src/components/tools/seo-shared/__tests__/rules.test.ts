/**
 * The shared rules every SEO tool follows (A1–A6).
 * Run: npx tsx src/components/tools/seo-shared/__tests__/rules.test.ts
 */

/* eslint-disable no-console */

import fs from "node:fs";
import path from "node:path";
import { copyButton, countChecks, notChecked, statusOf, summaryChips, type Check } from "../seo.lib";
import { buildHreflang, outputRows } from "../../hreflang-generator/hreflang-generator.lib";
import { auditHreflang } from "../../hreflang-validator/hreflang-validator.lib";
import { buildHreflangSitemap } from "../../hreflang-sitemap/hreflang-sitemap.lib";
import { buildRobotsFile, checkRobots } from "../../robots-txt-generator/robots-txt-generator.lib";
import { canonicalize, DEFAULT_OPTIONS } from "../../canonical-generator/canonical-generator.lib";
import { validateSitemap } from "../../sitemap-validator/sitemap-validator.lib";
import { buildMeta, EMPTY_META, estimateWidth } from "../../meta-preview/meta-preview.lib";
import { buildOg, EMPTY_OG } from "../../open-graph-generator/open-graph-generator.lib";
import { buildJsonLd, clearType, isEmptyType, SAMPLE_LD } from "../../json-ld-generator/json-ld-generator.lib";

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

const TOOLS = path.join(__dirname, "..", "..");
const src = (tool: string) => fs.readFileSync(path.join(TOOLS, tool, `${tool}.tsx`), "utf8");
const SEO_TOOLS = [
  "hreflang-generator",
  "hreflang-validator",
  "hreflang-sitemap",
  "canonical-generator",
  "robots-txt-generator",
  "sitemap-validator",
  "meta-preview",
  "open-graph-generator",
  "json-ld-generator",
];

console.log("A1 — invalid values never reach the output");
{
  const rows = [
    { lang: "en", url: "https://example.com/" },
    { lang: "en-UK", url: "https://example.com/uk/" },
    { lang: "de", url: "/de/" },
  ];
  const html = buildHreflang(rows, "", "html");
  const { omitted } = outputRows(rows, "");
  check("A1 hreflang generator: en-UK and a relative URL are left out", !html.includes("en-UK") && !html.includes('"/de/"') && html.includes('hreflang="en"'), html);
  check("A1 hreflang generator: both are listed as omitted with a reason", omitted.length === 2 && omitted.every((o) => o.why), omitted);
  const sm = buildHreflangSitemap("en,en-UK\nhttps://example.com/,https://example.com/uk/", { lastmod: false, firstIsXDefault: false, today: "" });
  check("A1 hreflang sitemap: invalid column left out", !sm.xml.includes("en-UK") && !sm.xml.includes("en-GB") && sm.omitted.length === 1, sm.omitted);
  const robots = buildRobotsFile({ rules: [{ ua: "*", type: "disallow", path: "admin" }], sitemap: "/sitemap.xml", delay: "fast" });
  check("A1 robots.txt: bad path, delay and sitemap left out", !/admin|fast|Sitemap/.test(robots.text) && robots.omitted.length === 3, robots);
  const og = buildOg({ ...EMPTY_OG, title: "T", url: "/page", image: "/og.png", handle: "utilyx" });
  check("A1 Open Graph: relative og:url, og:image and a bare handle left out", !/og:url|og:image|twitter:site/.test(og.html) && og.omitted.length === 3, og.omitted);
  const meta = buildMeta({ ...EMPTY_META, title: "T", url: "not a url" }, "desktop", estimateWidth);
  check("A1 meta preview: invalid canonical left out", !meta.html.includes("canonical") && meta.omitted.length === 1);
  const ld = buildJsonLd("Article", { ...SAMPLE_LD, article: { ...SAMPLE_LD.article, date: "20/11/2026", image: "/cover.png" } });
  check("A1 JSON-LD: invalid date and relative image left out", !ld.json.includes("20/11/2026") && !ld.json.includes("/cover.png") && ld.omitted.length === 2, ld.omitted);
  const v = auditHreflang("https://example.com/de/", `<link rel="alternate" hreflang="en-UK" href="https://example.com/uk/" /><link rel="alternate" hreflang="de" href="https://example.com/de/" />`);
  check("A1 hreflang validator: corrected tags leave out the invalid code", !v.corrected.includes("en-UK") && !v.corrected.includes("en-GB") && v.omitted.length === 1, v.corrected);
}

console.log("A2 — Copy turns to a warning \"Copy anyway\" with errors only");
{
  const err: Check[] = [{ level: "err", text: "x" }];
  const warn: Check[] = [{ level: "warn", text: "x" }];
  check("A2 an error: warning state, \"Copy anyway\"", copyButton(err).warn && copyButton(err).label === "Copy anyway");
  check("A2 warnings only: normal \"Copy\"", !copyButton(warn).warn && copyButton(warn).label === "Copy");
  const panel = fs.readFileSync(path.join(TOOLS, "seo-shared", "seo-results.tsx"), "utf8");
  check("A2 the code panel renders copyButton's label", panel.includes("copyButton("));
}

console.log("A3 — a check that didn't run says \"Not checked\", never \"All checks pass\"");
{
  const chips = summaryChips(countChecks([{ level: "ok", text: "a" }, notChecked("return links", "needs every page")]));
  check("A3 a skipped check blocks \"All checks pass\"", !chips.some((c) => c.label === "All checks pass") && chips.some((c) => c.label === "1 not checked"), chips);
  check("A3 notChecked names the reason", notChecked("x", "because y").text === "Not checked: x — because y");
  const a = auditHreflang("", `<link rel="alternate" hreflang="en" href="https://example.com/" />`);
  check("A3 hreflang validator without a page URL: self-reference is \"Not checked\"", a.checks.some((c) => c.level === "skip" && /self-reference/.test(c.text)));
}

// A4 (labels, aria-labels) and A6 (network badge) run in a browser: see ui.test.ts.

console.log("A5 — an empty tool shows a neutral prompt, not an error count");
{
  check("A5 status bar: \"Waiting for input\" when empty", statusOf(countChecks([]), true).text === "Waiting for input");
  check("A5 zero checks never claims \"All checks pass\"", summaryChips(countChecks([])).length === 0);
  check("A5 hreflang validator empty", auditHreflang("", "").empty && auditHreflang("", "").checks.length === 0);
  check("A5 hreflang sitemap empty", buildHreflangSitemap("", { lastmod: false, firstIsXDefault: false, today: "" }).empty);
  check("A5 robots.txt empty", checkRobots({ rules: [], sitemap: "", delay: "" }).length === 0);
  check("A5 canonical empty", canonicalize("", DEFAULT_OPTIONS).checks.length === 0);
  check("A5 sitemap validator empty", validateSitemap("").empty && validateSitemap("").checks.length === 0);
  check("A5 meta preview empty", buildMeta(EMPTY_META, "desktop", estimateWidth).empty);
  check("A5 Open Graph empty", buildOg(EMPTY_OG).empty);
  check("A5 JSON-LD empty", isEmptyType(clearType(SAMPLE_LD, "Product"), "Product"));
  for (const tool of SEO_TOOLS) check(`A5 ${tool} passes an empty prompt`, /empty=\{/.test(src(tool)));
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
