import type { DiffKind } from "../json-diff.lib";

/** Per-kind sign, label and colours (text / tile background), from the mockup. */
export const KIND_LOOK: Record<DiffKind, { sign: string; label: string; text: string; tile: string; chip: string }> = {
  added: { sign: "+", label: "Added", text: "text-success-text", tile: "bg-success/14", chip: "added" },
  removed: { sign: "−", label: "Removed", text: "text-error-text", tile: "bg-error/14", chip: "removed" },
  changed: { sign: "~", label: "Changed", text: "text-[rgb(var(--diff-mod-text))]", tile: "bg-[rgb(var(--diff-mod)/.14)]", chip: "changed" },
  type: { sign: "⇄", label: "Type changed", text: "text-[rgb(var(--diff-type-text))]", tile: "bg-[rgb(var(--diff-type)/.14)]", chip: "type" },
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
    row: "bg-[color-mix(in_oklab,rgb(var(--diff-add))_12%,var(--color-editor))] shadow-[inset_2px_0_0_rgb(var(--diff-add)/.75)]",
    val: "",
    ln: "text-[rgb(var(--diff-add)/.9)]",
    mark: "+",
    sign: "text-success-text",
  },
  removed: {
    row: "bg-[color-mix(in_oklab,rgb(var(--diff-del))_12%,var(--color-editor))] shadow-[inset_2px_0_0_rgb(var(--diff-del)/.75)]",
    val: "",
    ln: "text-[rgb(var(--diff-del)/.9)]",
    mark: "−",
    sign: "text-error-text",
  },
  changed: {
    row: "bg-[color-mix(in_oklab,rgb(var(--diff-mod))_12%,var(--color-editor))] shadow-[inset_2px_0_0_rgb(var(--diff-mod)/.75)]",
    val: "-mx-[3px] rounded-[4px] bg-[color-mix(in_oklab,var(--color-editor)_55%,transparent)] px-[3px] py-px ring-1 ring-[rgb(var(--diff-mod)/.8)]",
    ln: "text-[rgb(var(--diff-mod)/.9)]",
    mark: "~",
    sign: "text-[rgb(var(--diff-mod-text))]",
  },
  type: {
    row: "bg-[color-mix(in_oklab,rgb(var(--diff-type))_12%,var(--color-editor))] shadow-[inset_2px_0_0_rgb(var(--diff-type)/.75)]",
    val: "-mx-[3px] rounded-[4px] bg-[color-mix(in_oklab,var(--color-editor)_55%,transparent)] px-[3px] py-px ring-1 ring-[rgb(var(--diff-type)/.8)]",
    ln: "text-[rgb(var(--diff-type)/.9)]",
    mark: "~",
    sign: "text-[rgb(var(--diff-type-text))]",
  },
  moved: {
    row: "bg-[color-mix(in_oklab,rgb(var(--diff-move))_12%,var(--color-editor))] shadow-[inset_2px_0_0_rgb(var(--diff-move)/.75)]",
    val: "",
    ln: "text-[rgb(var(--diff-move)/.9)]",
    mark: "~",
    sign: "text-info-text",
  },
};

/** Order of the filter chips after "All". */
export const KIND_ORDER: readonly DiffKind[] = ["added", "removed", "changed", "type", "moved"];

/** The selected change's left-edge marker. */
export const CUR_RING = "shadow-[inset_3px_0_0_var(--color-clay-light)]";
