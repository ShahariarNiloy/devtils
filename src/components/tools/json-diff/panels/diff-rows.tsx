"use client";

import { memo } from "react";
import { cn } from "@/lib/cn";
import {
  lineView,
  ROW_ADD,
  ROW_CHG,
  ROW_DEL,
  ROW_IGN,
  TOK_FALSE,
  TOK_NULL,
  TOK_NUMBER,
  TOK_STRING,
  TOK_TRUE,
  type LineTable,
  type RowTable,
} from "../json-diff.lib";
import type { ChangeItem } from "../json-diff.engine";
import type { DisplayList } from "../json-diff.view";
import type { DiffKind } from "../json-diff.lib";
import { CUR_RING, KIND_ROW } from "./look";
import { VirtualList, type ScrollRequest } from "./virtual-list";

/**
 * The row diff: both documents pretty-printed and aligned line by line
 * (split, desktop) or interleaved −/+ (unified, mobile). Unchanged runs
 * fold behind "⋯ N unchanged lines"; ignored lines stay, dimmed. Clicking a
 * changed row selects its change.
 */

const STRIPE = "bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--color-ink)_4%,transparent)_0_6px,transparent_6px_12px)]";
/** Row look for one split row: per side, the kind's look (null = plain / gap side). */
type KindLook = (typeof KIND_ROW)[DiffKind];
interface RowLook {
  left: KindLook | null;
  right: KindLook | null;
  /** Backgrounds: the kind's fill, or the striped gap where a side has no line. */
  lbg: string;
  rbg: string;
  val?: string;
}
function rowLook(kind: number, change: DiffKind | undefined): RowLook {
  if (kind === ROW_ADD) return { left: null, right: KIND_ROW.added, lbg: STRIPE, rbg: KIND_ROW.added.row };
  if (kind === ROW_DEL) return { left: KIND_ROW.removed, right: null, lbg: KIND_ROW.removed.row, rbg: STRIPE };
  if (kind === ROW_CHG) {
    const k = KIND_ROW[change ?? "changed"];
    return { left: k, right: k, lbg: k.row, rbg: k.row, val: k.val || undefined };
  }
  return { left: null, right: null, lbg: "", rbg: "" };
}

/** Line number cell; on a marked line it takes the kind's hue and a +/−/~ sign. */
function LineNo({ n, look }: { n: number | null; look: KindLook | null }) {
  return (
    <span className={cn("flex flex-[0_0_48px] pr-2.5 select-none", look ? look.ln : "text-[rgb(var(--gutter-num))]")}>
      <span aria-hidden className="w-4 pl-1.5 font-medium">{look && n !== null ? look.mark : ""}</span>
      <span className="flex-1 text-right">{n !== null ? n + 1 : ""}</span>
    </span>
  );
}

function toneClass(tok: number): string {
  switch (tok) {
    case TOK_STRING:
      return "text-syntax-string";
    case TOK_NUMBER:
      return "text-syntax-number";
    case TOK_TRUE:
    case TOK_FALSE:
      return "text-syntax-boolean";
    case TOK_NULL:
    default:
      return "text-syntax-punctuation";
  }
}

/** One side's code: key, value token (highlighted when changed), comma. */
function Code({ rows, table, line, hl }: { rows: RowTable; table: LineTable; line: number; hl?: string }) {
  const v = lineView(rows, table, line);
  return (
    <span
      className="min-w-0 flex-auto whitespace-pre-wrap [overflow-wrap:anywhere]"
      style={{ paddingLeft: `calc(${v.ind} * var(--jd-ind))` }}
    >
      {v.key !== null && (
        <>
          <span className="text-syntax-key">{v.key}</span>
          <span className="text-syntax-punctuation">: </span>
        </>
      )}
      <span className={cn(toneClass(v.tok), hl)}>{v.text}</span>
      {v.comma && <span className="text-syntax-punctuation">,</span>}
    </span>
  );
}

/**
 * "string → number" at the end of a type-changed line: the row's violet
 * alone is easy to miss (and colour-only), and a type change is the one
 * most likely to break a consumer.
 */
function TypeBadge({ types }: { types: string }) {
  return (
    <span className="mr-2.5 shrink-0 self-center rounded-[5px] bg-[rgb(var(--diff-type)/.14)] px-1.5 font-mono text-[11px] leading-[1.7] whitespace-nowrap text-[rgb(var(--diff-type-text))]">
      <span className="sr-only">type changed: </span>
      {types}
    </span>
  );
}

function Fold({ count, onExpand }: { count: number; onExpand: () => void }) {
  return (
    <button
      type="button"
      onClick={onExpand}
      className="block min-h-11 w-full cursor-pointer border-y border-ink/4 bg-ink/[0.025] font-mono text-xs text-text-faint transition-colors hover:text-text sm:min-h-[30px]"
    >
      ⋯ {count} unchanged lines
    </button>
  );
}

interface RowsProps {
  rows: RowTable;
  list: DisplayList;
  cur: number;
  onPick: (cid: number) => void;
  onExpand: (row: number) => void;
  scrollEl: HTMLElement | null;
  scrollTo: ScrollRequest | null;
  /** Change `cid`, so a changed row is coloured by what changed (and type changes get a badge). */
  changeAt: (cid: number) => ChangeItem | undefined;
}

/** "Valid · 34 lines" per side, shown in the split view's column header. */
type SideLabel = { text: string; cls: string };

export const SplitRows = memo(function SplitRows({
  rows,
  list,
  cur,
  onPick,
  onExpand,
  scrollEl,
  scrollTo,
  changeAt,
  status,
}: RowsProps & { status?: { a: SideLabel; b: SideLabel } }) {
  const render = (i: number) => {
    const item = list.items[i];
    if (item < 0) return <Fold count={-item} onExpand={() => onExpand(list.first[i])} />;
    const kind = rows.kind[item];
    const cid = rows.cid[item];
    const l = rows.l[item];
    const r = rows.r[item];
    const change = cid >= 0 ? changeAt(cid) : undefined;
    const look = rowLook(kind, change?.kind);
    const { lbg, rbg } = look;
    return (
      <div
        onClick={cid >= 0 ? () => onPick(cid) : undefined}
        className={cn(
          "grid grid-cols-2",
          kind === ROW_IGN && "opacity-[.42]",
          cid >= 0 && "cursor-pointer",
          cid >= 0 && cid === cur && CUR_RING,
        )}
      >
        <div className={cn("flex min-w-0 border-r border-border-subtle", lbg)}>
          <LineNo n={l >= 0 ? l : null} look={look.left} />
          {l >= 0 ? <Code rows={rows} table={rows.left} line={l} hl={look.val} /> : <span className="flex-auto" />}
        </div>
        <div className={cn("flex min-w-0", rbg)}>
          <LineNo n={r >= 0 ? r : null} look={look.right} />
          {r >= 0 ? <Code rows={rows} table={rows.right} line={r} hl={look.val} /> : <span className="flex-auto" />}
          {kind === ROW_CHG && change?.kind === "type" && change.types && <TypeBadge types={change.types} />}
          {kind === ROW_IGN && (l >= 0 || r >= 0) && (
            <span className="mr-2.5 shrink-0 self-center rounded px-1.5 text-[10px] leading-[1.6] text-text-faint bg-ink/6">ignored</span>
          )}
        </div>
      </div>
    );
  };
  return (
    <>
      <div className="sticky top-0 z-[1] grid grid-cols-2 border-b border-border-subtle bg-surface text-xs font-bold">
        <span className="flex items-center gap-[7px] border-r border-border-subtle px-3.5 py-2">
          <span aria-hidden className="size-[7px] rounded-[2px] bg-error" />
          Original
          {status?.a && <span className={cn("truncate font-normal", status.a.cls)}>{status.a.text}</span>}
        </span>
        <span className="flex items-center gap-[7px] px-3.5 py-2">
          <span aria-hidden className="size-[7px] rounded-[2px] bg-success" />
          Changed
          {status?.b && <span className={cn("truncate font-normal", status.b.cls)}>{status.b.text}</span>}
        </span>
      </div>
      <VirtualList
        count={list.count}
        estimate={27.2}
        scrollEl={scrollEl}
        scrollTo={scrollTo}
        render={render}
        className="font-mono text-base leading-[1.7] [--jd-ind:16px]"
      />
    </>
  );
});

export const UnifiedRows = memo(function UnifiedRows({ rows, list, cur, onPick, onExpand, scrollEl, scrollTo, changeAt }: RowsProps) {
  const render = (i: number) => {
    const item = list.items[i];
    if (item < 0) return <Fold count={-item} onExpand={() => onExpand(list.first[i])} />;
    const row = item >> 1;
    const right = (item & 1) === 1;
    const kind = rows.kind[row];
    const cid = rows.cid[row];
    const quiet = kind !== ROW_ADD && kind !== ROW_DEL && kind !== ROW_CHG;
    const line = right ? rows.r[row] : rows.l[row];
    const table = right ? rows.right : rows.left;
    // Added / removed lines keep green / red; a changed pair takes its kind's colour.
    let rowKind: DiffKind = right ? "added" : "removed";
    const change = kind === ROW_CHG && cid >= 0 ? changeAt(cid) : undefined;
    if (kind === ROW_CHG) rowKind = change?.kind ?? "changed";
    const k = KIND_ROW[rowKind];
    let sign = right ? "+" : "−";
    let signCls = k.sign;
    let tint = k.row;
    if (quiet) {
      sign = " ";
      signCls = "text-text-ghost";
      tint = "";
    }
    const hl = kind === ROW_CHG ? k.val : undefined;
    return (
      <div
        onClick={cid >= 0 ? () => onPick(cid) : undefined}
        className={cn(
          "flex min-w-0",
          tint,
          kind === ROW_IGN && "opacity-[.42]",
          cid >= 0 && "cursor-pointer",
          cid >= 0 && cid === cur && CUR_RING,
        )}
      >
        <span className="flex-[0_0_40px] pr-1.5 text-right text-[rgb(var(--gutter-num))] select-none">{line + 1}</span>
        <span aria-hidden className={cn("flex-[0_0_14px] select-none", signCls)}>
          {sign}
        </span>
        {!quiet && <span className="sr-only">{right ? "added line" : "removed line"}</span>}
        <span className="flex min-w-0 flex-auto pr-2.5">
          <Code rows={rows} table={table} line={line} hl={hl} />
        </span>
        {right && change?.kind === "type" && change.types && <TypeBadge types={change.types} />}
      </div>
    );
  };
  return (
    <VirtualList
      count={list.count}
      estimate={27.2}
      scrollEl={scrollEl}
      scrollTo={scrollTo}
      render={render}
      className="py-1.5 font-mono text-base leading-[1.7] [--jd-ind:12px]"
    />
  );
});
