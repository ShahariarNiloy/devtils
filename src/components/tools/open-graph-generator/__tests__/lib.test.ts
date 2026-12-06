/** Open Graph generator (I1–I4). Run: npx tsx src/components/tools/open-graph-generator/__tests__/lib.test.ts */
import { buildOg, EMPTY_OG, imageChecks, normalizeHandle } from "../open-graph-generator.lib";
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

const og = buildOg({ ...EMPTY_OG, title: "T", url: "/p", image: "img/og.png", handle: "utilyx" });
check("I1 relative og:url is left out", !og.html.includes("og:url") && og.omitted.some((o) => o.what === "og:url"));
check("I1 relative og:image is left out", !og.html.includes("og:image") && og.omitted.some((o) => o.what === "og:image"));
check("I1 twitter:site without @ is left out", !og.html.includes("twitter:site") && og.omitted.some((o) => o.what === "twitter:site"));
check("I2 a pasted X URL becomes @utilyx", normalizeHandle("https://x.com/utilyx") === "@utilyx" && normalizeHandle("twitter.com/utilyx/") === "@utilyx");
check("I2 and is written as twitter:site", buildOg({ ...EMPTY_OG, title: "T", handle: "https://x.com/utilyx" }).html.includes('name="twitter:site" content="@utilyx"'));
const i3 = imageChecks({ state: "error" }, true);
check("I3 an image that fails to load is a warning, not an error", i3.length === 1 && i3[0].level === "warn");
check("I3 the login / 404 / hotlink text is kept", /no login/.test(i3[0].text) && /404/.test(i3[0].text) && /allows other sites to show it/.test(i3[0].text));

console.log(`
${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

