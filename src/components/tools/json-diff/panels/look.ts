import type { DiffKind } from "../json-diff.lib";

/** Per-kind sign, label and colours (text / tile background), from the mockup. */
export const KIND_LOOK: Record<DiffKind, { sign: string; label: string; text: string; tile: string; chip: string }> = {
  added: { sign: "+", label: "Added", text: "text-success-text", tile: "bg-success/14", chip: "added" },
  removed: { sign: "−", label: "Removed", text: "text-error-text", tile: "bg-error/14", chip: "removed" },
  changed: { sign: "~", label: "Changed", text: "text-[#9dbcf5]", tile: "bg-[#6c9cf0]/14", chip: "changed" },
  type: { sign: "⇄", label: "Type changed", text: "text-[#c9a3e0]", tile: "bg-[#c9a3e0]/14", chip: "type" },
  moved: { sign: "↕", label: "Moved", text: "text-info-text", tile: "bg-info/14", chip: "moved" },
};

/**
 * Row look in the diff, by kind of change ("E · hybrid"): an opaque muted
 * fill with a solid edge bar, the line number in the kind's hue with a
 * +/−/~ sign, and — for changed and type-changed values only — a dark chip
 * with a thin outline in the kind's hue. Code keeps its syntax colours.
 * Colour per kind: modified blue, type violet, added green, removed red,
 * moved teal (matches the filter chips).
 */
export const KIND_ROW: Record<DiffKind, { row: string; val: string; ln: string; mark: string; sign: string }> = {
  added: {
    row: "bg-[color-mix(in_oklab,rgb(132_179_106)_12%,#0d0d0c)] shadow-[inset_2px_0_0_rgb(132_179_106/.75)]",
    val: "",
    ln: "text-[rgb(132_179_106/.9)]",
    mark: "+",
    sign: "text-success-text",
  },
  removed: {
    row: "bg-[color-mix(in_oklab,rgb(224_121_95)_12%,#0d0d0c)] shadow-[inset_2px_0_0_rgb(224_121_95/.75)]",
    val: "",
    ln: "text-[rgb(224_121_95/.9)]",
    mark: "−",
    sign: "text-error-text",
  },
  changed: {
    row: "bg-[color-mix(in_oklab,rgb(108_156_240)_12%,#0d0d0c)] shadow-[inset_2px_0_0_rgb(108_156_240/.75)]",
    val: "-mx-[3px] rounded-[4px] bg-black/28 px-[3px] py-px ring-1 ring-[rgb(108_156_240/.8)]",
    ln: "text-[rgb(108_156_240/.9)]",
    mark: "~",
    sign: "text-[#9dbcf5]",
  },
  type: {
    row: "bg-[color-mix(in_oklab,rgb(201_163_224)_12%,#0d0d0c)] shadow-[inset_2px_0_0_rgb(201_163_224/.75)]",
    val: "-mx-[3px] rounded-[4px] bg-black/28 px-[3px] py-px ring-1 ring-[rgb(201_163_224/.8)]",
    ln: "text-[rgb(201_163_224/.9)]",
    mark: "~",
    sign: "text-[#c9a3e0]",
  },
  moved: {
    row: "bg-[color-mix(in_oklab,rgb(111_166_175)_12%,#0d0d0c)] shadow-[inset_2px_0_0_rgb(111_166_175/.75)]",
    val: "",
    ln: "text-[rgb(111_166_175/.9)]",
    mark: "~",
    sign: "text-info-text",
  },
};

/** Order of the filter chips after "All". */
export const KIND_ORDER: readonly DiffKind[] = ["added", "removed", "changed", "type", "moved"];

/** The selected change's left-edge marker. */
export const CUR_RING = "shadow-[inset_3px_0_0_var(--color-clay-light)]";
