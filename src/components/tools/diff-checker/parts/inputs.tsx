"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Clipboard, Trash2 } from "lucide-react";
import { flushPendingEdits, LazyCodeEditor } from "@/components/primitives/code-editor";
import { SideAction, SideHeader } from "./chrome";

/**
 * Two flavours of the input UI:
 *
 *   - `InputsPanel` — the edit step: two labelled, full-height code
 *     editors side by side with the Compare column between them (stacked on
 *     narrow screens, Compare as a row between), with synced scroll so
 *     the two sides stay aligned while reading. The editors are the shared
 *     lazily-loaded CodeMirror (plain text): it renders only the visible
 *     lines, so typing in a multi-MB input stays instant where a textarea
 *     re-laid-out the whole document on every key.
 *
 * Synced scroll uses a guard flag (`syncingFrom`) to prevent the cyclic
 * "A scrolled → set B → B fires onScroll → set A" feedback loop. The
 * scrollers live inside the lazily-mounted editors, so the listener is a
 * capture-phase one on each side's box (scroll doesn't bubble, but it
 * does capture) and the scrollers are looked up when an event arrives.
 */

export interface InputsPanelProps {
  left: string;
  right: string;
  onChangeLeft: (v: string) => void;
  onChangeRight: (v: string) => void;
  onPasteError: () => void;
  /** Each side's box (wraps its editor) — for synced scroll and `focusInput`. */
  leftRef: React.RefObject<HTMLDivElement | null>;
  rightRef: React.RefObject<HTMLDivElement | null>;
  /** Between the two inputs (the Compare column); a row between them when stacked. */
  middle?: ReactNode;
}

const scrollerOf = (box: HTMLElement | null) => box?.querySelector<HTMLElement>(".cm-scroller") ?? null;

/**
 * Focus the editor inside a side's box. `box` is read lazily and retried for
 * a few frames: the panel may have just been shown and the editor chunk may
 * still be mounting.
 */
export function focusInput(box: () => HTMLElement | null, tries = 30) {
  const el = box()?.querySelector<HTMLElement>(".cm-content");
  if (el) el.focus();
  else if (tries > 0) requestAnimationFrame(() => focusInput(box, tries - 1));
}

export function InputsPanel({ left, right, onChangeLeft, onChangeRight, onPasteError, leftRef, rightRef, middle }: InputsPanelProps) {
  const syncingFrom = useRef<"left" | "right" | null>(null);

  useEffect(() => {
    const l = leftRef.current;
    const r = rightRef.current;
    if (!l || !r) return;

    const handleScroll = (source: "left" | "right") => (e: Event) => {
      if (syncingFrom.current && syncingFrom.current !== source) return;
      const src = source === "left" ? scrollerOf(l) : scrollerOf(r);
      const dst = source === "left" ? scrollerOf(r) : scrollerOf(l);
      if (!src || !dst || e.target !== src) return;
      // Mirror by ratio so unequal-height contents still align reasonably.
      const range = src.scrollHeight - src.clientHeight;
      const ratio = range > 0 ? src.scrollTop / range : 0;
      syncingFrom.current = source;
      dst.scrollTop = ratio * (dst.scrollHeight - dst.clientHeight);
      requestAnimationFrame(() => {
        syncingFrom.current = null;
      });
    };

    const onLeft = handleScroll("left");
    const onRight = handleScroll("right");
    l.addEventListener("scroll", onLeft, { passive: true, capture: true });
    r.addEventListener("scroll", onRight, { passive: true, capture: true });
    return () => {
      l.removeEventListener("scroll", onLeft, { capture: true });
      r.removeEventListener("scroll", onRight, { capture: true });
    };
  }, [leftRef, rightRef]);

  return (
    <div className="flex flex-col border-b border-border-subtle md:flex-row">
      <InputSide side="left" label="Original" value={left} onChange={onChangeLeft} onPasteError={onPasteError} boxRef={leftRef} />
      {middle}
      <InputSide side="right" label="Changed" value={right} onChange={onChangeRight} onPasteError={onPasteError} boxRef={rightRef} />
    </div>
  );
}

/** File drops are handled by the window (two files → both sides); the editor just mustn't insert them too. */
const ignoreDrop = () => {};

function InputSide({
  side,
  label,
  value,
  onChange,
  onPasteError,
  boxRef,
}: {
  side: "left" | "right";
  label: string;
  value: string;
  onChange: (v: string) => void;
  onPasteError: () => void;
  boxRef: React.RefObject<HTMLDivElement | null>;
}) {
  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return;
      // Deliver pending keystrokes first so the paste replaces them in order.
      flushPendingEdits();
      onChange(text);
    } catch {
      onPasteError();
    }
  };

  return (
    <div ref={boxRef} className="flex min-w-0 flex-col md:flex-1">
      <SideHeader side={side} label={label} meta={value ? `${value.length.toLocaleString()} chars` : undefined}>
        <SideAction label={`Paste into ${label}`} onClick={() => void paste()}>
          <Clipboard size={14} aria-hidden />
        </SideAction>
        <SideAction
          label={`Clear ${label}`}
          onClick={() => {
            flushPendingEdits();
            onChange("");
          }}
          disabled={!value}
        >
          <Trash2 size={14} aria-hidden />
        </SideAction>
      </SideHeader>
      <LazyCodeEditor
        language="plain"
        value={value}
        onChange={onChange}
        onDropFile={ignoreDrop}
        wrap
        lineNumbers={false}
        lineHeight={1.7}
        padding="14px 16px"
        ariaLabel={`${label} text`}
        placeholder={`Paste the ${label.toLowerCase()} text…`}
        // The inputs get the workspace (the diff is a separate step).
        className="h-[40dvh] overflow-hidden text-base md:h-[max(var(--ws-min,520px),calc(100dvh-var(--chrome-top,165px)-150px))]"
      />
    </div>
  );
}

/**
 * Edit step's Compare column (jsondiff.com layout): Compare vertically
 * centred between the inputs, what it will find underneath, and a sample to
 * try. A plain row between the stacked inputs on narrow screens.
 */
export function CompareColumn({
  ready,
  total,
  onCompare,
  onSample,
  modKey,
}: {
  ready: boolean;
  total: number;
  onCompare: () => void;
  onSample: () => void;
  modKey: string;
}) {
  let msg: ReactNode = <span className="text-text-faint">Paste text on both sides</span>;
  if (ready)
    msg = total ? (
      <span className="text-text-muted">
        <b className="font-mono text-text tabular-nums">{total.toLocaleString()}</b> {total === 1 ? "difference" : "differences"}
      </span>
    ) : (
      <span className="font-semibold text-success-text">Identical</span>
    );
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 border-y border-border-subtle bg-surface px-3 py-3 text-center text-xs md:w-[148px] md:flex-col md:flex-nowrap md:border-x md:border-y-0">
      <button
        type="button"
        onClick={onCompare}
        disabled={!ready}
        className="btn-action inline-flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-[10px] px-5 py-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40 md:w-full md:px-3"
      >
        Compare
        <span aria-hidden className="hidden font-mono text-[11px] font-semibold opacity-60 sm:inline">
          {modKey} ↵
        </span>
      </button>
      <span aria-live="polite">{msg}</span>
      <span className="text-text-faint">
        or try some{" "}
        <button type="button" onClick={onSample} className="cursor-pointer text-clay-light underline-offset-2 hover:underline">
          sample text
        </button>
      </span>
    </div>
  );
}
