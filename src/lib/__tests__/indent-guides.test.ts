/**
 * Indent guides: indent widths, the indent step, and blank lines inside blocks.
 * Run: npx tsx src/lib/__tests__/indent-guides.test.ts
 */

/* eslint-disable no-console */

import { guideStyle, guideWidths, indentCols, indentUnitOf } from "../indent-guides";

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
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

check("spaces count as columns", indentCols("    x", 4) === 4);
check("a tab moves to the next tab stop", indentCols("  \tx", 4) === 4 && indentCols("\t\tx", 4) === 8);
check("a blank or whitespace-only line is -1", indentCols("", 4) === -1 && indentCols("   ", 4) === -1);

const json = ["{", '  "a": {', '    "b": 1', "  }", "}"];
check("the step is the smallest indent", indentUnitOf(json, 4) === 2);
check("no indented line means a step of 2", indentUnitOf(["a", "b"], 4) === 2);
check("4-space code has a step of 4", indentUnitOf(["def f():", "    x = 1", "        y"], 4) === 4);

check("widths are whole levels", same(guideWidths(json, 2, 4), [0, 2, 4, 2, 0]));
check("an odd indent rounds down to a level", same(guideWidths(["a", "   b"], 2, 4), [0, 2]));
const gap = ["{", "    a", "", "    b", "}"];
check("a blank line inside a block keeps its guides", same(guideWidths(gap, 4, 4), [0, 4, 4, 4, 0]));
check("a blank line takes the smaller side", same(guideWidths(["  a", "", "b"], 2, 4), [2, 0, 0]));
check("trailing blank lines have no guides", same(guideWidths(["  a", ""], 2, 4), [2, 0]));

check("no guides means no style", guideStyle(0, 2) === undefined);
check("the style sets width and step in ch", same(guideStyle(4, 2), { "--ig-w": "4ch", "--ig-u": "2ch" }));

console.log(`\n${pass + fail} checks, ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
