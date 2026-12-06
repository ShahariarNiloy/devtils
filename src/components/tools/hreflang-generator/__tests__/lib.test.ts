/** Hreflang generator (B1–B4). Run: npx tsx src/components/tools/hreflang-generator/__tests__/lib.test.ts */
import { checkLangCode } from "../../seo-shared/seo.lib";
import { checkHreflang, SAMPLE_ROWS, SAMPLE_XDEFAULT } from "../hreflang-generator.lib";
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

const B1 = checkLangCode("en_GB");
check("B1 \"en_GB\" suggests \"Did you mean en-GB?\"", !B1.ok && B1.fixed === "en-GB" && /Did you mean en-GB\?/.test(B1.msg ?? ""), B1);
check("B1 \"en-UK\" still suggests en-GB", /Did you mean en-GB\?/.test(checkLangCode("en-UK").msg ?? ""));
const zhNotes = (rows: { lang: string; url: string }[]) => checkHreflang(rows, "https://example.com/").filter((c) => /regional/.test(c.text));
check("B2 zh-Hant (a script) doesn't trigger the regional note", zhNotes([{ lang: "zh-Hant", url: "https://example.com/tw/" }, { lang: "en", url: "https://example.com/" }]).length === 0);
check("B2 zh-TW (a region) still does", zhNotes([{ lang: "zh-TW", url: "https://example.com/tw/" }, { lang: "en", url: "https://example.com/" }]).length === 1);
const mixed = checkHreflang([{ lang: "en", url: "https://example.com/" }, { lang: "de", url: "http://example.com/de/" }], "https://example.com/");
check("B3 mixing http and https warns", mixed.some((c) => c.level === "warn" && /http and others https/.test(c.text)));
const sample = checkHreflang(SAMPLE_ROWS, SAMPLE_XDEFAULT);
check("B4 the sample uses fr-CA", SAMPLE_ROWS.some((r) => r.lang === "fr-CA") && !SAMPLE_ROWS.some((r) => r.lang === "fr-ca"));
check("B4 the default sample loads with no warnings or errors", !sample.some((c) => c.level === "warn" || c.level === "err"), sample.filter((c) => c.level === "warn" || c.level === "err"));

console.log(`
${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

