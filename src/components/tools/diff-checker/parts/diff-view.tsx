"use client";

import { useMemo, useState } from "react";
import type { LineOp, SideRow, WordOp } from "@/lib/diff";
import { cn } from "@/lib/cn";
import { foldEqualRuns, type ListingItem } from "../diff-checker.lib";

/**
 * v2 diff listings. Both render the whole comparison (not just hunks) the
 * way the mockup does; only long unchanged runs fold into a
 * "Show N unchanged lines" row so big files stay scannable. The first row
 * of each change block registers in `changeRefs` for n / p navigation, and
 * the active one gets a clay edge marker.
 */

interface ListingProps {
  /** Index (into ops / rows) where each change block starts. */
  changeStarts: number[];
  activeChange: number | null;
  changeRefs: React.RefObject<Array<HTMLDivElement | null>>;
}

const CODE = "py-2 font-mono text-base leading-[1.75]";
const ACTIVE_EDGE = "shadow-[inset_2px_0_0_var(--color-clay-light)]";

/** Folded-run state that resets whenever the diff itself changes. */
function useFolding<T>(source: readonly T[], isEqual: (t: T) => boolean) {
  const [state, setState] = useState<{ source: readonly T[]; open: Set<number> }>({ source, open: new Set() });
  const open = state.source === source ? state.open : null;
  const items = useMemo(
    () => foldEqualRuns(source.map(isEqual), open ?? undefined),
    [source, open, isEqual],
  );
  const expand = (start: number) =>
    setState((s) => ({ source, open: new Set(s.source === source ? s.open : []).add(start) }));
  return { items, expand };
}

function useChangeIndex(changeStarts: number[]) {
  return useMemo(() => new Map(changeStarts.map((start, i) => [start, i])), [changeStarts]);
}

function GapRow({ item, onExpand }: { item: Extract<ListingItem, { type: "gap" }>; onExpand: (start: number) => void }) {
  const n = item.end - item.start;
  return (
    <button
      type="button"
      onClick={() => onExpand(item.start)}
      className="flex w-full cursor-pointer items-center gap-2 bg-text/2 py-0.5 pl-[98px] text-left text-xs text-text-faint transition-colors hover:bg-text/4 hover:text-text max-sm:pl-[52px]"
    >
      <span aria-hidden>⋯</span>
      Show {n.toLocaleString()} unchanged line{n === 1 ? "" : "s"}
    </button>
  );
}

// ── Look ("E · hybrid", shared with the JSON diff) ──────────────────────
// Changed lines get an opaque muted fill in their kind's hue with a solid
// edge bar, the line number in that hue with a −/+/~ sign, and changed
// words a dark chip with a thin outline. Text stays readable (no pastel
// recolouring). Removed red, added green, modified (a line edited in place,
// split view) blue — the same semantic palette as the JSON diff.

type Tone = "equal" | "delete" | "insert" | "modified" | "empty";

const STRIPE = "bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--color-ink)_4%,transparent)_0_6px,transparent_6px_12px)]";

const LOOK: Record<Tone, { bg: string; ln: string; sign: string; text: string }> = {
  equal: { bg: "", ln: "text-text-ghost", sign: " ", text: "text-text-muted" },
  delete: {
    bg: "bg-[color-mix(in_oklab,rgb(var(--diff-del))_12%,var(--color-editor))] shadow-[inset_2px_0_0_rgb(var(--diff-del)/.75)]",
    ln: "text-[rgb(var(--diff-del)/.9)]",
    sign: "−",
    text: "text-text",
  },
  insert: {
    bg: "bg-[color-mix(in_oklab,rgb(var(--diff-add))_12%,var(--color-editor))] shadow-[inset_2px_0_0_rgb(var(--diff-add)/.75)]",
    ln: "text-[rgb(var(--diff-add)/.9)]",
    sign: "+",
    text: "text-text",
  },
  modified: {
    bg: "bg-[color-mix(in_oklab,rgb(var(--diff-mod))_12%,var(--color-editor))] shadow-[inset_2px_0_0_rgb(var(--diff-mod)/.75)]",
    ln: "text-[rgb(var(--diff-mod)/.9)]",
    sign: "~",
    text: "text-text",
  },
  empty: { bg: STRIPE, ln: "", sign: "", text: "" },
};

/** Outlined chip around a changed word (modified lines). */
const WORD_CHIP = "-mx-[2px] rounded-[4px] bg-[color-mix(in_oklab,var(--color-editor)_55%,transparent)] px-[2px] py-px ring-1 ring-[rgb(var(--diff-mod)/.8)]";

// ── Unified ────────────────────────────────────────────────────────────

const isEqualOp = (o: LineOp) => o.kind === "equal";

export function UnifiedView({
  ops,
  modified,
  changeStarts,
  activeChange,
  changeRefs,
}: ListingProps & {
  ops: LineOp[];
  /** Lines edited in place: shown blue "~" (old line, then new line) instead of red / green. */
  modified?: { left: ReadonlySet<number>; right: ReadonlySet<number> };
}) {
  const { items, expand } = useFolding(ops, isEqualOp);
  const changeAt = useChangeIndex(changeStarts);

  return (
    <div className={CODE}>
      {items.map((item) => {
        if (item.type === "gap") return <GapRow key={`g${item.start}`} item={item} onExpand={expand} />;
        const op = ops[item.index];
        const edited =
          (op.kind === "delete" && modified?.left.has(op.left)) || (op.kind === "insert" && modified?.right.has(op.right));
        const look = LOOK[edited ? "modified" : op.kind];
        const ci = changeAt.get(item.index);
        return (
          <div
            key={item.index}
            ref={ci === undefined ? undefined : (el) => void (changeRefs.current[ci] = el)}
            className={cn("flex scroll-mt-24", look.bg, ci !== undefined && ci === activeChange && ACTIVE_EDGE)}
          >
            <span className={cn("w-10 shrink-0 pr-1.5 text-right select-none", look.ln)}>{op.kind === "insert" ? "" : op.left}</span>
            <span className={cn("w-10 shrink-0 pr-2 text-right select-none", look.ln)}>{op.kind === "delete" ? "" : op.right}</span>
            <span aria-hidden className={cn("w-[18px] shrink-0 font-medium select-none", look.ln)}>
              {look.sign}
            </span>
            {op.kind !== "equal" && <span className="sr-only">{srLabel(op.kind, Boolean(edited))}</span>}
            <span className={cn("min-w-0 grow pr-3.5 break-words whitespace-pre-wrap", look.text)}>{op.text}</span>
          </div>
        );
      })}
    </div>
  );
}

function srLabel(kind: "insert" | "delete", edited: boolean): string {
  if (edited) return kind === "insert" ? "edited, new: " : "edited, old: ";
  return kind === "insert" ? "added: " : "removed: ";
}

// ── Split ──────────────────────────────────────────────────────────────

const isEqualRow = (r: SideRow) => r.kind === "equal";

export function SplitView({
  rows,
  changeStarts,
  activeChange,
  changeRefs,
  meta,
}: ListingProps & { rows: SideRow[]; meta?: { left: string; right: string } }) {
  const { items, expand } = useFolding(rows, isEqualRow);
  const changeAt = useChangeIndex(changeStarts);

  return (
    <div>
      {/* Column header, as in the JSON diff: which side is which. */}
      <div className="sticky top-0 z-[1] grid grid-cols-2 border-b border-border-subtle bg-surface text-xs font-bold">
        <span className="flex items-center gap-[7px] border-r border-border-subtle px-3.5 py-2">
          <span aria-hidden className="size-[7px] rounded-[2px] bg-error" />
          Original
          {meta && <span className="font-mono font-normal text-text-faint">{meta.left}</span>}
        </span>
        <span className="flex items-center gap-[7px] px-3.5 py-2">
          <span aria-hidden className="size-[7px] rounded-[2px] bg-success" />
          Changed
          {meta && <span className="font-mono font-normal text-text-faint">{meta.right}</span>}
        </span>
      </div>
    <div className={CODE}>
      {items.map((item) => {
        if (item.type === "gap") return <GapRow key={`g${item.start}`} item={item} onExpand={expand} />;
        const row = rows[item.index];
        const ci = changeAt.get(item.index);
        return (
          <div
            key={item.index}
            ref={ci === undefined ? undefined : (el) => void (changeRefs.current[ci] = el)}
            className={cn("grid scroll-mt-24 grid-cols-2", ci !== undefined && ci === activeChange && ACTIVE_EDGE)}
          >
            <SplitRowHalves row={row} />
          </div>
        );
      })}
    </div>
    </div>
  );
}

function SplitRowHalves({ row }: { row: SideRow }) {
  switch (row.kind) {
    case "equal":
      return (
        <>
          <Half tone="equal" num={row.leftLine} text={row.text} divider />
          <Half tone="equal" num={row.rightLine} text={row.text} />
        </>
      );
    case "delete":
      return (
        <>
          <Half tone="delete" num={row.leftLine} text={row.text} divider />
          <Half tone="empty" />
        </>
      );
    case "insert":
      return (
        <>
          <Half tone="empty" divider />
          <Half tone="insert" num={row.rightLine} text={row.text} />
        </>
      );
    case "changed":
      return (
        <>
          <Half tone="modified" num={row.leftLine} words={row.leftWords} divider />
          <Half tone="modified" num={row.rightLine} words={row.rightWords} />
        </>
      );
  }
}

function Half({
  tone,
  num,
  text,
  words,
  divider,
}: {
  tone: Tone;
  num?: number;
  text?: string;
  words?: WordOp[];
  divider?: boolean;
}) {
  const look = LOOK[tone];
  return (
    <div className={cn("flex min-w-0", look.bg, divider && "border-r border-border-subtle")}>
      <span className={cn("flex w-14 shrink-0 pr-2.5 select-none", look.ln)}>
        <span aria-hidden className="w-4 pl-1.5 font-medium">{num !== undefined ? look.sign : ""}</span>
        <span className="flex-1 text-right">{num ?? ""}</span>
      </span>
      <span className={cn("min-w-0 grow pr-3 break-words whitespace-pre-wrap", look.text)}>
        {words ? <Words words={words} /> : text}
      </span>
    </div>
  );
}

/** Below this share of unchanged characters a line counts as rewritten: the tint alone marks it. */
const REWRITE_RATIO = 0.3;

/**
 * Word-level highlight inside a modified line — shows WHICH words changed.
 * Neighbouring changed words (and the spaces between them) share one chip,
 * so "upload your files" is one mark, not three. A line that was mostly
 * rewritten gets no chips: they would cover the whole line and add noise.
 */
function Words({ words }: { words: WordOp[] }) {
  const parts = useMemo(() => {
    let kept = 0;
    let all = 0;
    for (const w of words) {
      const n = w.text.replace(/\s+/g, "").length;
      all += n;
      if (w.kind === "equal") kept += n;
    }
    if (all > 0 && kept / all < REWRITE_RATIO) return [{ changed: false, text: words.map((w) => w.text).join("") }];
    const out: Array<{ changed: boolean; text: string }> = [];
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      // Whitespace between two changed words joins the chip.
      const bridging = w.kind === "equal" && !w.text.trim() && out.at(-1)?.changed && words[i + 1] && words[i + 1].kind !== "equal";
      const changed = w.kind !== "equal" || Boolean(bridging);
      const last = out.at(-1);
      if (last && last.changed === changed) last.text += w.text;
      else out.push({ changed, text: w.text });
    }
    // Chips hug the words: leading / trailing spaces move outside them.
    return out.flatMap((p) => {
      if (!p.changed) return [p];
      const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(p.text);
      if (!m || !m[2]) return [{ changed: false, text: p.text }];
      return [
        ...(m[1] ? [{ changed: false, text: m[1] }] : []),
        { changed: true, text: m[2] },
        ...(m[3] ? [{ changed: false, text: m[3] }] : []),
      ];
    });
  }, [words]);
  return (
    <>
      {parts.map((p, i) =>
        p.changed ? (
          // eslint-disable-next-line react/no-array-index-key -- parts are positional and rebuilt with `words`
          <span key={i} className={WORD_CHIP}>
            {p.text}
          </span>
        ) : (
          // eslint-disable-next-line react/no-array-index-key -- see above
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}
