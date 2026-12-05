/**
 * Tool search (shared by the ⌘K palette and the /tools catalogue).
 * Run: npx tsx src/lib/tools/__tests__/search.test.ts
 */

/* eslint-disable no-console */

import { SHOWCASE_TOOLS } from "../queries";
import { TOOL_PRESENTATION } from "../presentation";
import { searchEntries } from "../search";

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, hint?: string) {
  if (ok) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.error(`  ✗ ${name}`);
    if (hint) console.error(`      ${hint}`);
  }
}

const entries = SHOWCASE_TOOLS.map((t) => ({ slug: t.slug, name: t.name, label: TOOL_PRESENTATION[t.slug]?.label, category: t.category, tags: t.tags }));
const find = (q: string) => searchEntries(entries, q).map((e) => e.slug);

console.log("search");
{
  const r = find("hash");
  check('"hash" does not return Blur placeholder', !r.includes("blur-placeholder"), r.join(", "));
}
{
  const r = find("minify");
  for (const slug of ["json-formatter", "xml-formatter", "code-formatter"]) check(`"minify" returns ${slug}`, r.includes(slug), r.join(", "));
}
check('"zzqxv" returns nothing', find("zzqxv").length === 0);
check("an empty query returns every tool", find("").length === entries.length);
check('"json formatter" ranks JSON formatter first', find("json formatter")[0] === "json-formatter", find("json formatter").slice(0, 3).join(", "));
check('"JWT" is case-insensitive', find("JWT").includes("jwt-decoder"));
check('"blur" still finds Blur placeholder', find("blur").includes("blur-placeholder"));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
