/** Robots.txt generator (F1–F6). Run: npx tsx src/components/tools/robots-txt-generator/__tests__/lib.test.ts */
import fs from "node:fs";
import path from "node:path";
import { AI_CRAWLERS, ALL_GROUPS, RULE_TYPES, buildRobotsFile, presetRules, testNote, testPath } from "../robots-txt-generator.lib";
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

check("F1 the rule types are exactly allow and disallow (the dropdown itself: seo-shared/__tests__/ui.test.ts)", RULE_TYPES.map((t) => t.value).join(",") === "allow,disallow");
const f2 = buildRobotsFile({ rules: [{ ua: "*", type: "disallow", path: "private" }], sitemap: "sitemap.xml", delay: "ten" });
check("F2 path without a leading slash, non-numeric crawl-delay and relative sitemap are left out", !/private|ten|Sitemap/.test(f2.text) && f2.omitted.length === 3, f2);
const rules = [{ ua: "*", type: "disallow", path: "/a" }, { ua: "Bingbot", type: "disallow", path: "/b" }];
const all = buildRobotsFile({ rules, sitemap: "", delay: "5" }).text;
check("F4 crawl-delay defaults to every group", (all.match(/Crawl-delay: 5/g) ?? []).length === 2 && ALL_GROUPS === "*all*");
const one = buildRobotsFile({ rules, sitemap: "", delay: "5", delayFor: "Bingbot" }).text;
check("F4 crawl-delay can target one group", (one.match(/Crawl-delay: 5/g) ?? []).length === 1 && /Bingbot\nDisallow: \/b\nCrawl-delay: 5/.test(one), one);
const F5 = ["PerplexityBot", "Bytespider", "Applebot-Extended", "Amazonbot", "meta-externalagent", "OAI-SearchBot", "ChatGPT-User", "anthropic-ai", "cohere-ai"];
const ai = presetRules("ai").map((r) => r.ua);
check("F5 the AI preset blocks the nine added crawlers", F5.every((b) => ai.includes(b) && AI_CRAWLERS.includes(b)));
const lib = fs.readFileSync(path.join(__dirname, "..", "robots-txt-generator.lib.ts"), "utf8");
check("F5 one constant with a last-reviewed date", /Last reviewed: \d{1,2} \w+ \d{4}/.test(lib) && (lib.match(/"PerplexityBot"/g) ?? []).length === 1);
const t = testPath([{ ua: "*", type: "disallow", path: "/admin" }, { ua: "GPTBot", type: "disallow", path: "/" }], "GPTBot", "/x");
check("F6 a bot with its own group gets the \"* rules don't apply\" line", testNote(t, "GPTBot") === "GPTBot has its own group, so the * rules don't apply to it.");
check("F6 a bot without its own group doesn't", testNote(testPath([{ ua: "*", type: "disallow", path: "/admin" }], "Googlebot", "/x"), "Googlebot") === null);

console.log(`
${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

