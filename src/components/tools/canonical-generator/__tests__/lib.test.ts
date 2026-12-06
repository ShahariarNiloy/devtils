/** Canonical generator (E1–E3). Run: npx tsx src/components/tools/canonical-generator/__tests__/lib.test.ts */
import { canonicalize, DEFAULT_OPTIONS } from "../canonical-generator.lib";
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

const E1 = ["_ga", "_gl", "igshid", "gbraid", "wbraid", "dclid", "twclid", "ttclid", "li_fat_id", "mc_eid", "_hsenc", "_hsmi", "srsltid"];
const e1 = canonicalize(`https://example.com/p?${E1.map((k) => `${k}=1`).join("&")}&page=2`, DEFAULT_OPTIONS);
check("E1 all 13 tracking params are stripped", e1.canonical === "https://example.com/p?page=2", e1.canonical);
check("E1 each removed param is named", E1.every((k) => e1.checks.some((c) => c.text.includes(k))));
const e2 = canonicalize("https://example.com/p?ref=home&page=2", DEFAULT_OPTIONS);
check("E2 ref is kept by default", e2.canonical === "https://example.com/p?page=2&ref=home", e2.canonical);
const e2b = canonicalize("https://example.com/p?ref=home&page=2", { ...DEFAULT_OPTIONS, optIn: true });
check("E2 the opt-in removes ref and names it", e2b.canonical === "https://example.com/p?page=2" && e2b.checks.some((c) => /Removed ref/.test(c.text)), e2b);
const e3 = canonicalize("https://example.com/c//d", DEFAULT_OPTIONS);
check("E3 doubled slashes warn", e3.checks.some((c) => c.level === "warn" && /doubled slash/.test(c.text)) && e3.canonical === "https://example.com/c//d");
const e3b = canonicalize("https://example.com/c//d", { ...DEFAULT_OPTIONS, slashes: true });
check("E3 the option collapses them", e3b.canonical === "https://example.com/c/d", e3b.canonical);

console.log(`
${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

