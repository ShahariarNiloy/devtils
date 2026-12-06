/**
 * SEO checker, paste mode (K1–K6).
 * Run: npx tsx src/components/tools/seo-checker/__tests__/paste.test.ts
 */

/* eslint-disable no-console */

import fs from "node:fs";
import path from "node:path";
import { auditPage } from "../seo-checker.lib";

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

const HTML = `<!doctype html><html lang="en"><head><title>Pricing — Example</title>
<link rel="canonical" href="https://example.com/pricing">
<link rel="alternate" hreflang="en" href="https://example.com/pricing">
<link rel="alternate" hreflang="en-UK" href="https://example.com/uk/pricing">
</head><body><h1>Pricing</h1></body></html>`;
const r = auditPage({ url: "", html: HTML });
const sec = (id: string) => r.sections.find((s) => s.id === id)?.checks ?? [];
const ui = fs.readFileSync(path.join(__dirname, "..", "seo-checker.tsx"), "utf8");

check("K1 paste with no URL still validates hreflang codes (flags en-UK)", sec("hreflang").some((c) => c.level === "err" && /en-UK/.test(c.text)), sec("hreflang"));
check("K1 the parts that need the URL say \"Not checked\"", sec("hreflang").some((c) => c.level === "skip" && /self-reference/.test(c.text)) && sec("indexing").some((c) => c.level === "skip" && /canonical points to this page/.test(c.text)));
check("K1 an absolute canonical is no longer reported as pointing to this page", !sec("indexing").some((c) => /points to this page/.test(c.text) && c.level === "ok"));
check("K2 the Response section says \"Not checked\" with the reason", sec("response").length > 0 && sec("response").every((c) => c.level === "skip" && /Use Live URL/.test(c.text)), sec("response"));
// K3–K5 (live updates, empty prompt, mode switch) run in a browser: see seo-shared/__tests__/ui.test.ts.
check("K6 with no URL the preview shows your-site.com, not example.com", r.serp.crumb === "your-site.com" && !JSON.stringify(r.serp).includes("example.com"), r.serp);
check("K6 the preview marks it muted with a \"no URL given\" label", /noUrl=\{!input\?\.url\}/.test(ui) && fs.readFileSync(path.join(__dirname, "..", "..", "seo-shared", "seo-previews.tsx"), "utf8").includes("no URL given"));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
