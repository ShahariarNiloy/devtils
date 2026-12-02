"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { DiffCounts } from "../json-diff.engine";
import type { DiffKind } from "../json-diff.lib";
import type { ChangeFilter, ResultView } from "../use-json-diff";
import { KIND_LOOK, KIND_ORDER } from "./look";
import { Seg } from "./toolbar";

const COUNT_KEY: Record<DiffKind, keyof DiffCounts> = {
  added: "added",
  removed: "removed",
  changed: "changed",
  type: "type",
  moved: "moved",
};

/**
 * Result step, one row: back to the inputs · total + per-kind filter chips ·
 * view tabs · Hide unchanged · current position with ↑ ↓. Wraps on narrow
 * screens.
 */
export function ResultBar({
  state,
  counts,
  badMsg,
  pending,
  filter,
  onFilter,
  onEdit,
  hideUnchanged,
  onHideUnchanged,
  views,
  view,
  onView,
  navPos,
  onPrev,
  onNext,
}: {
  state: "some" | "none" | "bad" | "failed" | "loading";
  counts: DiffCounts;
  badMsg: string;
  pending: boolean;
  filter: ChangeFilter;
  onFilter: (f: ChangeFilter) => void;
  onEdit: () => void;
  hideUnchanged: boolean;
  onHideUnchanged: (b: boolean) => void;
  views: ReadonlyArray<readonly [ResultView, string]>;
  view: ResultView;
  onView: (v: ResultView) => void;
  navPos: string;
  onPrev: () => void;
  onNext: () => void;
}) {
  const chips: Array<{ key: ChangeFilter; label: string; n: number; text: string }> = [
    { key: "all", label: "All", n: counts.total, text: "text-text" },
  ];
  for (const k of KIND_ORDER) {
    const n = counts[COUNT_KEY[k]];
    if (n > 0) chips.push({ key: k, label: KIND_LOOK[k].chip, n, text: KIND_LOOK[k].text });
  }
  const some = state === "some";

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border-subtle bg-surface px-3 py-2">
      <button
        type="button"
        onClick={onEdit}
        className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-white/10 px-2.5 text-xs font-semibold text-text-tertiary transition-colors hover:border-white/20 hover:text-text sm:min-h-8"
      >
        ← Edit inputs
      </button>
      {some && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((c) => {
            const on = filter === c.key;
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                onClick={() => onFilter(c.key)}
                className={cn(
                  "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-colors sm:min-h-[30px]",
                  on ? "border-white/22 bg-white/9" : "border-white/8 hover:border-white/16",
                  c.text,
                )}
              >
                <span className="font-mono">{c.n.toLocaleString()}</span>
                {c.label}
              </button>
            );
          })}
          {counts.ignored > 0 && (
            <span className="inline-flex min-h-11 items-center rounded-full border border-dashed border-white/14 px-2.5 text-xs text-text-faint sm:min-h-[30px]">
              {counts.ignored.toLocaleString()} ignored
            </span>
          )}
        </div>
      )}
      {state === "none" && <span className="text-sm font-bold text-success-text">No differences</span>}
      {state === "bad" && <span className="text-sm font-semibold text-error-text">{badMsg}</span>}
      {state === "failed" && <span className="text-sm font-semibold text-error-text">Couldn&rsquo;t compare</span>}
      {state === "loading" && <span className="text-sm text-text-faint">Comparing…</span>}
      {pending && state !== "loading" && (
        <span className="text-xs text-text-faint" aria-hidden>
          Updating…
        </span>
      )}
      <span className="grow" />
      {some && <Seg label="View" role="tablist" value={view} options={views} onChange={onView} />}
      <button
        type="button"
        role="switch"
        aria-checked={hideUnchanged}
        onClick={() => onHideUnchanged(!hideUnchanged)}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 px-1.5 text-xs font-semibold text-text-strong sm:min-h-8"
      >
        <span aria-hidden className={cn("relative h-4 w-[30px] rounded-full transition-colors", hideUnchanged ? "bg-clay-light" : "bg-white/14")}>
          <span
            className={cn(
              "absolute top-0.5 left-0.5 size-3 rounded-full bg-text transition-transform motion-reduce:transition-none",
              hideUnchanged && "translate-x-3.5",
            )}
          />
        </span>
        Hide unchanged
      </button>
      {some && (
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-xs text-text-faint tabular-nums">{navPos}</span>
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous change (p)"
            title="Previous change (p)"
            className="surface-key size-11 shrink-0 cursor-pointer rounded-lg text-sm text-text-key sm:size-8"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next change (n)"
            title="Next change (n)"
            className="surface-key size-11 shrink-0 cursor-pointer rounded-lg text-sm text-text-key sm:size-8"
          >
            ↓
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Edit step: what the comparison will find (or what's wrong with an input)
 * and the Compare action that switches to the results.
 */
export function CompareBar({
  state,
  total,
  badMsg,
  onJump,
  onCompare,
  modKey,
}: {
  state: "some" | "none" | "bad" | "failed" | "loading";
  total: number;
  badMsg: string;
  onJump?: () => void;
  onCompare: () => void;
  modKey: string;
}) {
  const ready = state === "some" || state === "none";
  let msg: ReactNode;
  if (state === "some")
    msg = (
      <span className="text-text-strong">
        <b className="font-mono tabular-nums">{total.toLocaleString()}</b> {total === 1 ? "difference" : "differences"} found
      </span>
    );
  else if (state === "none") msg = <span className="font-semibold text-success-text">No differences</span>;
  else if (state === "loading") msg = <span className="text-text-faint">Comparing…</span>;
  else msg = <span className="font-semibold text-error-text">{state === "failed" ? "Couldn’t compare" : badMsg}</span>;
  // Three columns so Compare sits dead centre: status left, button middle.
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-border-subtle bg-surface px-3.5 py-2.5 text-sm">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        {msg}
        {state === "bad" && onJump && (
          <button
            type="button"
            onClick={onJump}
            className="min-h-8 cursor-pointer rounded-lg px-2 text-xs font-semibold text-text-tertiary underline-offset-2 hover:text-text hover:underline"
          >
            Jump to the error
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={onCompare}
        disabled={!ready}
        className="btn-action inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] px-6 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-10"
      >
        Compare
        <span aria-hidden className="hidden font-mono text-[11px] font-semibold opacity-60 sm:inline">
          {modKey} ↵
        </span>
      </button>
      <span aria-hidden />
    </div>
  );
}

/**
 * Desktop edit step (jsondiff.com layout): a narrow column between the two
 * inputs with Compare vertically centred, what it will find underneath, and
 * a sample to try.
 */
export function CompareRail({
  state,
  total,
  badMsg,
  onJump,
  onCompare,
  onSample,
  modKey,
}: {
  state: "some" | "none" | "bad" | "failed" | "loading";
  total: number;
  badMsg: string;
  onJump?: () => void;
  onCompare: () => void;
  onSample: () => void;
  modKey: string;
}) {
  const ready = state === "some" || state === "none";
  let msg: ReactNode;
  if (state === "some") msg = <span className="text-text-muted"><b className="font-mono text-text tabular-nums">{total.toLocaleString()}</b> {total === 1 ? "difference" : "differences"}</span>;
  else if (state === "none") msg = <span className="font-semibold text-success-text">No differences</span>;
  else if (state === "loading") msg = <span className="text-text-faint">Comparing…</span>;
  else msg = <span className="font-semibold text-error-text">{state === "failed" ? "Couldn’t compare" : badMsg}</span>;
  return (
    <div className="flex w-[148px] flex-col items-center justify-center gap-3 border-x border-border-subtle bg-surface px-3 text-center text-xs">
      <button
        type="button"
        onClick={onCompare}
        disabled={!ready}
        className="btn-action inline-flex min-h-11 w-full cursor-pointer flex-col items-center justify-center rounded-[10px] px-3 py-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40"
      >
        Compare
        <span aria-hidden className="font-mono text-[11px] font-semibold opacity-60">
          {modKey} ↵
        </span>
      </button>
      <span aria-live="polite">{msg}</span>
      {state === "bad" && onJump && (
        <button type="button" onClick={onJump} className="cursor-pointer font-semibold text-text-tertiary underline underline-offset-2 hover:text-text">
          Jump to the error
        </button>
      )}
      <span className="text-text-faint">
        or try some{" "}
        <button type="button" onClick={onSample} className="cursor-pointer text-clay-light underline-offset-2 hover:underline">
          sample data
        </button>
      </span>
    </div>
  );
}

/** Mockup status line. */
export function StatusBar({ modeLabel }: { modeLabel: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border-subtle bg-surface px-3.5 py-[9px] font-mono text-[11px] text-text-faint">
      <span className="text-success-text">● Semantic compare</span>
      <span>key order ignored</span>
      <span>{modeLabel}</span>
      <span className="grow" />
      <span className="text-success-text">Local-only</span>
    </div>
  );
}
