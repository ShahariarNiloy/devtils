"use client";

import { ToolShell } from "@/components/layout/tool-shell";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/primitives/dropdown-menu";
import { useShortcut } from "@/lib/keyboard";
import type { Tool } from "@/lib/tools-registry";
import { Clipboard, MoreHorizontal, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CaseConverterContent, seoData } from "./content";
import { useWorkerTask } from "@/components/layout/tool-perf/use-worker-task";
import { flushPendingEdits, LazyCodeEditor } from "@/components/primitives/code-editor";
import { PreviewNote } from "@/components/layout/tool-perf/preview-note";
import { previewOf } from "@/lib/perf/thresholds";
import { cases, convertAll, SAMPLE_INPUT, type CaseId, type ConvertAllResult } from "./text-case.lib";

const PRIMARY_COUNT = cases.filter((c) => c.primary).length;
const EXTRA_COUNT = cases.length - PRIMARY_COUNT;

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const compute = ({ text, ids }: { text: string; ids: CaseId[] }) => convertAll(text, ids);
const createWorker = () => new Worker(new URL("./text-case.worker.ts", import.meta.url));
/** Characters shown per result card; ten cards share one panel. */
const PREVIEW_CHARS = 2_000;
const NONE: ConvertAllResult = { stats: { lines: 0, totalLines: 0, words: 0 }, outputs: [] };

export function TextCase({ tool }: { tool: Tool }) {
  const [input, setInput] = useState(SAMPLE_INPUT);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const inputRef = useRef<HTMLDivElement>(null);

  // `/` focuses the input — consistent with the other tools. ignoreInEditable
  // so typing a literal "/" inside the textarea still works.
  useShortcut({ key: "/", ignoreInEditable: true, label: "Focus input" }, (e) => {
    e.preventDefault();
    inputRef.current?.querySelector<HTMLElement>(".cm-content")?.focus();
  });

  // "Copied" reverts after a beat.
  useEffect(() => {
    if (!copiedId) return;
    const t = setTimeout(() => setCopiedId(null), 1400);
    return () => clearTimeout(t);
  }, [copiedId]);

  const visible = useMemo(() => (showAll ? cases : cases.filter((c) => c.primary)), [showAll]);
  // Small inputs convert on every keystroke; large ones in a worker (shared runner),
  // keeping the previous result on screen until the new one is ready.
  const task = useMemo(() => ({ text: input, ids: visible.map((c) => c.id) }), [input, visible]);
  const { output: result = NONE } = useWorkerTask({ input: task, size: input.length, compute, createWorker });
  const stats = result.stats;
  const conversions = useMemo(
    () => visible.map((c) => ({ ...c, output: result.outputs.find((o) => o.id === c.id)?.output ?? "" })),
    [visible, result],
  );

  const onPaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        flushPendingEdits();
        setInput(text);
      }
    } catch {
      toast.error("Couldn't read clipboard");
    }
  };

  const onCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
    } catch {
      toast.error("Couldn't access clipboard");
    }
  };

  return (
    <ToolShell tool={tool} relatedSlugs={seoData.relatedSlugs}>
      <div className="overflow-hidden rounded-[14px] bg-canvas shadow-window-tool sm:rounded-[18px]">
        {/* One screen tall on desktop; the case list scrolls inside it. */}
        <div className="flex min-h-[460px] flex-wrap lg:h-[max(var(--ws-min,440px),calc(100dvh-var(--chrome-top,165px)-50px))]">
          {/* Input */}
          <div className="flex min-w-0 flex-[1_1_320px] flex-col border-border-subtle max-sm:border-b sm:border-r">
            <div className="flex min-h-[46px] items-center gap-2 border-b border-border-subtle pr-2 pl-4">
              <span className="text-[13px] font-bold text-text">
                Text
              </span>
              <span className="text-xs text-text-faint">
                {plural(stats.lines, "line")} · {plural(stats.words, "word")}
              </span>
              <span className="grow" />
              <button
                type="button"
                onClick={() => {
                  flushPendingEdits();
                  setInput("");
                }}
                disabled={!input}
                className="min-h-9 cursor-pointer rounded-lg px-2.5 text-xs font-semibold text-text-tertiary transition-colors hover:bg-white/6 hover:text-text disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-text-tertiary"
              >
                Clear
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="More actions"
                    className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-text-tertiary transition-colors hover:bg-white/6 hover:text-text data-[state=open]:bg-white/6 data-[state=open]:text-text"
                  >
                    <MoreHorizontal size={16} aria-hidden />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={onPaste}>
                    <Clipboard size={14} aria-hidden />
                    Paste from clipboard
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => {
                      flushPendingEdits();
                      setInput(SAMPLE_INPUT);
                    }}
                  >
                    <RotateCcw size={14} aria-hidden />
                    Load sample
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {/* The shared editor draws only the lines on screen; a <textarea>
                laid out a 10 MB input in full (2.6 s). */}
            <div id="cs-in" ref={inputRef} className="relative min-h-[220px] grow">
              <div className="absolute inset-0">
                <LazyCodeEditor
                  value={input}
                  onChange={setInput}
                  language="plain"
                  wrap
                  lineNumbers={false}
                  lineHeight={1.8}
                  padding="16px"
                  ariaLabel="Text"
                  placeholder="Type or paste words, one item per line"
                  className="h-full text-base"
                />
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="grid min-w-0 flex-[1.6_1_380px] grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] content-start gap-2 p-3 lg:h-full lg:overflow-auto">
            {conversions.map((c) => {
              const empty = !c.output.trim();
              const copied = copiedId === c.id;
              return (
                <div key={c.id} className="surface-panel flex min-w-0 flex-col gap-2 rounded-xl p-3">
                  <div className="flex items-center gap-2">
                    <span className="grow text-xs font-bold text-text-faint">{c.label}</span>
                    <button
                      type="button"
                      aria-label={`Copy ${c.label}`}
                      onClick={() => onCopy(c.id, c.output)}
                      disabled={empty}
                      className={`min-h-8 cursor-pointer rounded-lg border border-border bg-transparent px-2.5 text-xs font-semibold transition-colors hover:bg-white/6 hover:text-text disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent ${copied ? "text-success-text" : "text-text-tertiary"}`}
                    >
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  {/* A capped preview: laying out ten copies of a 1 MB line froze the page. Copy gives the full text. */}
                  <pre
                    className={`m-0 font-mono text-code leading-[1.6] break-all whitespace-pre-wrap ${empty ? "text-text-ghost" : "text-text"}`}
                  >
                    {empty ? "—" : previewOf(c.output, PREVIEW_CHARS).text}
                  </pre>
                  <PreviewNote hidden={previewOf(c.output, PREVIEW_CHARS).hidden} total={c.output.length} />
                </div>
              );
            })}
            {EXTRA_COUNT > 0 && (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                aria-expanded={showAll}
                className="col-span-full min-h-10 cursor-pointer rounded-xl border border-dashed border-border-strong text-xs font-semibold text-text-tertiary transition-colors hover:bg-white/4 hover:text-text"
              >
                {showAll ? "Show fewer formats" : `Show ${EXTRA_COUNT} more formats`}
              </button>
            )}
          </div>
        </div>

        {/* Status bar */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border-subtle bg-toolbar px-4 py-[9px] font-mono text-xs text-text-faint">
          <span className={stats.words ? "text-success" : "text-text-faint"}>
            ● {stats.words ? `${visible.length} formats` : "Waiting for input"}
          </span>
          <span>
            {plural(stats.words, "word")} across {plural(stats.totalLines, "line")}
          </span>
          <span className="grow" />
          <span className="text-success-text">Local-only</span>
        </div>
      </div>
      <CaseConverterContent />
    </ToolShell>
  );
}
