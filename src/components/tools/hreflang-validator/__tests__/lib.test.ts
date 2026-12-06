/** Hreflang validator (C1–C5). Run: npx tsx src/components/tools/hreflang-validator/__tests__/lib.test.ts */
import { auditHreflang } from "../hreflang-validator.lib";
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

const link = (l: string, u: string) => `<link rel="alternate" hreflang="${l}" href="${u}" />`;
const c1 = auditHreflang("https://example.com/de/", `<head><meta name="robots" content="noindex">${link("de", "https://example.com/de/")}${link("en", "https://example.com/")}</head>`);
check("C1 hreflang on a noindex page is flagged", c1.checks.some((c) => c.level === "err" && /noindex/.test(c.text)));
const c2 = auditHreflang("https://example.com/de/", `<head>${link("de", "https://example.com/de/")}</head><body>${link("en", "https://example.com/")}</body>`);
check("C2 an hreflang link inside <body> is flagged", c2.checks.some((c) => /inside <body>/.test(c.text)) && c2.rows.find((r) => r.a === "en")?.level === "err");
const c3 = auditHreflang("https://example.com/de", `${link("de", "https://example.com/de/")}${link("en", "https://example.com/")}`);
check("C3 a trailing-slash difference is named, not \"missing self-reference\"", c3.checks.some((c) => /trailing slash/.test(c.text)) && !c3.checks.some((c) => /Missing self-reference/.test(c.text)));
const c4 = auditHreflang("https://example.com/", `${link("en", "https://example.com/")}${link("de", "https://example.com/de/")}${link("de", "https://example.com/de-2/")}`);
check("C4 duplicates: both left out of the corrected tags", !c4.corrected.includes('hreflang="de" href'), c4.corrected);
check("C4 duplicates: a comment names both URLs", /duplicate hreflang “de”: https:\/\/example\.com\/de\/ and https:\/\/example\.com\/de-2\//.test(c4.corrected), c4.corrected);
const c5 = auditHreflang("https://example.com/de/", `${link("en", "https://example.com/")}${link("fr", "https://example.com/fr/")}`);
check("C5 the self-reference language isn't guessed from the path", !/hreflang="de"/.test(c5.corrected), c5.corrected);
check("C5 a comment asks the user to add it", /add this page's own tag/.test(c5.corrected));

console.log(`
${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

