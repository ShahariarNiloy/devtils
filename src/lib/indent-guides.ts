import type { CSSProperties } from "react";

/**
 * Indent guides for code views: a faint vertical line at every indent level,
 * like VS Code. A line draws its guides as a background (the `.indent-guides`
 * class in globals.css, or the editor's own theme), sized in `ch`, so it needs
 * a monospace font and adds no DOM nodes.
 */

/** Width of a line's leading whitespace in columns, or -1 for a blank line. */
export function indentCols(text: string, tabSize: number): number {
  let col = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 32) col++;
    else if (c === 9) col += tabSize - (col % tabSize);
    else return col;
  }
  return -1;
}

/** The indent step of some text: its smallest non-zero indent (checked on the first lines), 2 if none. */
export function indentUnitOf(lines: readonly string[], tabSize: number, sample = 2000): number {
  let unit = 0;
  for (let i = 0; i < Math.min(lines.length, sample); i++) {
    const cols = indentCols(lines[i], tabSize);
    if (cols > 0 && (unit === 0 || cols < unit)) unit = cols;
  }
  return unit || 2;
}

/**
 * Guide width (columns, a whole number of levels) for every line. A blank
 * line takes the smaller indent of the lines around it, so guides run
 * unbroken through gaps inside a block.
 */
export function guideWidths(lines: readonly string[], unit: number, tabSize: number): number[] {
  const raw = lines.map((l) => indentCols(l, tabSize));
  const out = new Array<number>(raw.length).fill(0);
  let next = 0;
  for (let i = raw.length - 1; i >= 0; i--) {
    if (raw[i] >= 0) next = raw[i];
    else raw[i] = -1 - next; // remember the next indent for the forward pass
  }
  let prev = 0;
  for (let i = 0; i < raw.length; i++) {
    const cols = raw[i] >= 0 ? (prev = raw[i]) : Math.min(prev, -1 - raw[i]);
    out[i] = Math.floor(cols / unit) * unit;
  }
  return out;
}

/** Inline style for a line with `cols` of guides (undefined when it has none). */
export function guideStyle(cols: number, unit: number): CSSProperties | undefined {
  if (cols <= 0) return undefined;
  return { "--ig-w": `${cols}ch`, "--ig-u": `${unit}ch` } as CSSProperties;
}
