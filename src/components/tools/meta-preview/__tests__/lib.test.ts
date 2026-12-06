/** Meta preview (H1–H7). Run: npx tsx src/components/tools/meta-preview/__tests__/lib.test.ts */
import { buildMeta, DESC_FONT, DESC_MAX, EMPTY_META, estimateWidth, SAMPLE_META } from "../meta-preview.lib";
import { getToolBySlug } from "@/lib/tools/queries";
import { META_DESCRIPTIONS } from "@/lib/tools/meta-descriptions";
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

const m = (f: Partial<typeof EMPTY_META>) => buildMeta({ ...EMPTY_META, title: "A title long enough to fit fine here", desc: "x", ...f }, "desktop", estimateWidth);
const h1 = m({ url: "example.com/page" });
check("H1 an invalid canonical is never emitted", !h1.html.includes("canonical") && h1.omitted.length === 1);
const h2 = m({ url: "https://example.com/p?id=3#reviews" });
check("H2 the #fragment is stripped from the canonical", h2.html.includes('href="https://example.com/p?id=3"') && !h2.html.includes("#reviews"), h2.html);
check("H2 the query string is kept, with a note linking to the Canonical generator", h2.checks.some((c) => c.link?.href === "/tools/canonical-generator"));
const h3 = m({ desc: "Line one\nline two\r\n  line three" });
check("H3 line breaks in the description collapse to single spaces", h3.html.includes('content="Line one line two line three"'), h3.html);
const h4 = buildMeta({ ...EMPTY_META, url: "https://example.com/" }, "desktop", estimateWidth);
check("H4 no <title> or description tag when those fields are empty", !h4.html.includes("<title>") && !h4.html.includes("description"), h4.html);
check("H5 site name from the registrable domain (sub.example.co.uk → Example)", m({ url: "https://sub.example.co.uk/a" }).serp.site === "Example");
check("H5 the user can override the site name", buildMeta({ ...EMPTY_META, title: "T", url: "https://sub.example.co.uk/", site: "Acme" }, "desktop", estimateWidth).serp.site === "Acme");
const h6 = m({ url: "https://example.com/one/two/three/four/five/an-extremely-long-final-segment-of-the-path-here" });
check("H6 a long breadcrumb path is shortened with an ellipsis", h6.serp.crumb.includes("…") && h6.serp.crumb.split("›").length <= 5, h6.serp.crumb);
const real = META_DESCRIPTIONS["json-formatter"] ?? getToolBySlug("json-formatter")?.description ?? "";
check("H7 the JSON formatter's real description fits under 920 px, so it isn't shortened", estimateWidth(real, DESC_FONT) <= DESC_MAX.desktop, Math.round(estimateWidth(real, DESC_FONT)));
check("H7 the sample uses the page's real description", SAMPLE_META.desc === real, SAMPLE_META.desc);

console.log(`
${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

