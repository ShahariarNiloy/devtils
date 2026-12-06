/** JSON-LD generator (J1–J6). Run: npx tsx src/components/tools/json-ld-generator/__tests__/lib.test.ts */
import { ARTICLE_KINDS, AVAILABILITY, CURRENCIES, LD_TYPES, SAMPLE_LD, buildJsonLd, clearType } from "../json-ld-generator.lib";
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

const parse = (t: Parameters<typeof buildJsonLd>[0], f = SAMPLE_LD) => JSON.parse(buildJsonLd(t, f).json) as Record<string, unknown>;
check("J1 currency is ISO 4217 with no default", CURRENCIES[0].value === "" && CURRENCIES.some((c) => c.value === "EUR") && CURRENCIES.length > 150 && clearType(SAMPLE_LD, "Product").product.currency === "");
check("J1 availability has exactly the four values, no default", AVAILABILITY.filter((a) => a.value).map((a) => a.value).join(",") === "InStock,OutOfStock,PreOrder,Discontinued" && clearType(SAMPLE_LD, "Product").product.availability === "");
const noCur = buildJsonLd("Product", { ...SAMPLE_LD, product: { ...SAMPLE_LD.product, currency: "", availability: "" } });
check("J1 never hard-coded: no currency or availability is written when unset", !noCur.json.includes("priceCurrency") && !noCur.json.includes("availability") && noCur.checks.some((c) => c.level === "err" && /currency/.test(c.text)));
const p = parse("Product");
const offers = p.offers as Record<string, unknown>;
check("J2 brand, sku and offer URL", (p.brand as Record<string, unknown>).name === "utilyx" && p.sku === "UTX-PRO-1" && offers.url === "https://utilyx.dev/pro");
const a = parse("Article");
check("J3 type choice Article / BlogPosting / NewsArticle", ARTICLE_KINDS.map((k) => k.value).join(",") === "Article,BlogPosting,NewsArticle" && a["@type"] === "BlogPosting");
check("J3 dateModified, description, author URL and mainEntityOfPage", a.dateModified === "2026-11-28" && typeof a.description === "string" && (a.author as Record<string, unknown>).url === "https://utilyx.dev/about" && (a.mainEntityOfPage as Record<string, unknown>)["@id"] === "https://utilyx.dev/blog/private-by-default");
const j4 = buildJsonLd("Article", { ...SAMPLE_LD, article: { ...SAMPLE_LD.article, date: "2026-02-30", image: "cover.png" } });
check("J4 an invalid date and a relative image URL are left out", !j4.json.includes("2026-02-30") && !j4.json.includes("cover.png") && j4.omitted.length === 2);
const J5 = ["WebSite", "Person", "LocalBusiness", "SoftwareApplication", "Event"] as const;
check("J5 the five new types are offered", J5.every((t) => LD_TYPES.some((x) => x.id === t)));
for (const t of J5) {
  const r = buildJsonLd(t, SAMPLE_LD);
  check(`J5 ${t}: the sample builds with no errors`, JSON.parse(r.json)["@type"] === t && !r.checks.some((c) => c.level === "err"), r.checks.filter((c) => c.level === "err"));
}
const ok = buildJsonLd("Organization", SAMPLE_LD).checks.find((c) => c.level === "ok");
check("J6 the pass message is the new wording", ok?.text === "Required fields filled. Test with a structured-data testing tool before shipping.", ok);

console.log(`
${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

