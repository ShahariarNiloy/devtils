/**
 * The tree's default expansion: small documents open fully, medium ones two
 * levels, huge ones one level.
 * Run: npx tsx src/components/tools/json-formatter/__tests__/tree-default.test.ts
 */

/* eslint-disable no-console */

import { countRows, defaultDepth, defaultExpanded, OPEN_ALL_MAX_ROWS, TWO_LEVELS_MAX_ROWS } from "../views/tree-flatten";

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

const small = { user: { id: 1, roles: ["a", "b"], address: { geo: { lat: 1, lng: 2 } } }, items: [{ sku: "A" }] };
check("every node is a row", countRows(small, 1000) === 13, String(countRows(small, 1000)));
check("a leaf is one row", countRows(42, 10) === 1);
check("counting stops just past the limit", countRows(Array.from({ length: 10_000 }, (_, i) => i), 100) === 101);

check("up to the small limit opens everything", defaultDepth(OPEN_ALL_MAX_ROWS) === Infinity);
check("just past it opens two levels", defaultDepth(OPEN_ALL_MAX_ROWS + 1) === 2 && defaultDepth(TWO_LEVELS_MAX_ROWS) === 2);
check("a huge document opens one level", defaultDepth(TWO_LEVELS_MAX_ROWS + 1) === 1);

const open = defaultExpanded(small);
check("a small document opens down to the deepest object", open.has("$") && open.has("$.user.address.geo") && open.has("$.items[0]"), [...open].join(" "));

const medium = { list: Array.from({ length: 300 }, (_, i) => ({ id: i, tags: ["x", "y"] })) };
const med = defaultExpanded(medium);
check("a medium document opens two levels", med.has("$") && med.has("$.list") && med.has("$.list[0]"), [...med].slice(0, 5).join(" "));
check("…and no deeper", !med.has("$.list[0].tags"));

const huge = { list: Array.from({ length: 25_000 }, (_, i) => ({ id: i })) };
const big = defaultExpanded(huge);
check("a huge document opens the root and one level", big.has("$") && big.has("$.list") && !big.has("$.list[0]"));

console.log(`\n${pass + fail} checks, ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
