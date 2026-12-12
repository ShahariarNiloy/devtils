import { indentUnit } from "@codemirror/language";
import { RangeSetBuilder, type EditorState, type Extension } from "@codemirror/state";
import { Decoration, type DecorationSet, type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { indentCols } from "@/lib/indent-guides";

/**
 * Indent guides: a faint vertical line at every indent level, like VS Code.
 * Each visible line gets its indent width as a CSS variable and draws the
 * guides as a background, so there are no extra DOM nodes and only the lines
 * on screen are measured. Needs a monospace font (guides are placed in `ch`).
 */

/** How far to look for the next non-blank line when a line is blank. */
const BLANK_LOOKAHEAD = 200;

function unitCols(state: EditorState): number {
  const unit = state.facet(indentUnit);
  return unit === "\t" ? state.tabSize : Math.max(1, unit.length);
}

/** A blank line inside a block keeps the guides of the lines around it. */
function blankCols(state: EditorState, lineNo: number, prev: number): number {
  const doc = state.doc;
  const end = Math.min(doc.lines, lineNo + BLANK_LOOKAHEAD);
  for (let n = lineNo + 1; n <= end; n++) {
    const cols = indentCols(doc.line(n).text, state.tabSize);
    if (cols >= 0) return Math.min(cols, prev);
  }
  return 0;
}

const decoCache = new Map<string, Decoration>();
function guideDeco(cols: number, unit: number): Decoration {
  const key = `${cols}/${unit}`;
  let d = decoCache.get(key);
  if (!d) {
    d = Decoration.line({ class: "indent-guides", attributes: { style: `--ig-w:${cols}ch;--ig-u:${unit}ch` } });
    decoCache.set(key, d);
  }
  return d;
}

function build(view: EditorView): DecorationSet {
  const { state } = view;
  const unit = unitCols(state);
  const b = new RangeSetBuilder<Decoration>();
  for (const { from, to } of view.visibleRanges) {
    let pos = from;
    let prev = 0;
    while (pos <= to) {
      const line = state.doc.lineAt(pos);
      let cols = indentCols(line.text, state.tabSize);
      if (cols < 0) cols = blankCols(state, line.number, prev);
      else prev = cols;
      // A guide marks each full level the line sits inside.
      const levels = Math.floor(cols / unit);
      if (levels > 0) b.add(line.from, line.from, guideDeco(levels * unit, unit));
      pos = line.to + 1;
    }
  }
  return b.finish();
}

const plugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = build(view);
    }
    update(u: ViewUpdate) {
      if (u.docChanged || u.viewportChanged || u.startState.facet(indentUnit) !== u.state.facet(indentUnit)) this.decorations = build(u.view);
    }
  },
  { decorations: (v) => v.decorations },
);

// The look lives in globals.css (`.indent-guides`), shared with the formatter output views.
export const indentGuides: Extension = plugin;
