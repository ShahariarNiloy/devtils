"use client";

import { useState } from "react";
import { ToolShell } from "@/components/layout/tool-shell";
import { cn } from "@/lib/cn";
import type { Tool } from "@/lib/tools-registry";
import { seoData, WordCounterContent } from "./content";
import { analyzeText, formatDuration, SAMPLE_TEXT, type LimitCheck } from "./word-counter.lib";
import { useHandoffInput } from "@/components/shared/use-handoff-input";
import { useWorkerTask } from "@/components/layout/tool-perf/use-worker-task";
import { flushPendingEdits, LazyCodeEditor } from "@/components/primitives/code-editor";

const createWorker = () => new Worker(new URL("./word-counter.worker.ts", import.meta.url));
const EMPTY = analyzeText("");

const TONE_TEXT: Record<LimitCheck["tone"], string> = {
  ok: "text-success",
  near: "text-warning",
  over: "text-error",
};
const TONE_BG: Record<LimitCheck["tone"], string> = {
  ok: "bg-success",
  near: "bg-warning",
  over: "bg-error",
};

const fmt = (n: number) => n.toLocaleString("en");

export function WordCounter({ tool }: { tool: Tool }) {
  const [input, setInput] = useState(SAMPLE_TEXT);
  useHandoffInput(tool.slug, setInput);
  // Short texts count as you type; long ones count in a worker so the page stays usable.
  const { output, showProgress, error } = useWorkerTask({ input, size: input.length, compute: analyzeText, createWorker });
  const stats = output ?? EMPTY;

  const tiles: [string, string][] = [
    ["Words", fmt(stats.words)],
    ["Characters", fmt(stats.characters)],
    ["No spaces", fmt(stats.charactersNoSpaces)],
    ["Sentences", fmt(stats.sentences)],
    ["Paragraphs", fmt(stats.paragraphs)],
    ["Reading time", formatDuration(stats.readSeconds)],
  ];

  return (
    <ToolShell tool={tool} relatedSlugs={seoData.relatedSlugs}>
      <div className="overflow-hidden rounded-[14px] bg-canvas shadow-window-tool sm:rounded-[18px]">
        {/* Stat tiles */}
        <div
          aria-live="polite"
          className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,130px),1fr))] gap-2 border-b border-border-subtle bg-toolbar p-3"
        >
          {tiles.map(([k, v]) => (
            <div key={k} className="surface-panel flex flex-col gap-0.5 rounded-xl px-3.5 py-3">
              <span className="text-2xl font-bold tracking-[-0.02em] tabular-nums">{v}</span>
              <span className="text-xs text-text-faint">{k}</span>
            </div>
          ))}
        </div>

        <div className="flex min-h-[440px] flex-wrap">
          {/* Text */}
          <div className="flex min-w-0 flex-[1.4_1_360px] flex-col border-r border-border-subtle">
            <div className="flex min-h-11 items-center gap-2 border-b border-border-subtle pr-2 pl-4">
              <span className="text-[13px] font-bold">
                Text
              </span>
              <span className="grow" />
              <button
                type="button"
                onClick={() => {
                  flushPendingEdits();
                  setInput("");
                }}
                disabled={!input}
                className="min-h-9 rounded-lg px-2.5 text-xs font-semibold text-text-tertiary transition-colors hover:bg-white/6 hover:text-text disabled:opacity-40 disabled:hover:bg-transparent"
              >
                Clear
              </button>
            </div>
            {/* The shared editor draws only the lines on screen; a <textarea>
                laid out a 50 MB paste in full (5.6 s). */}
            <div id="wc-in" className="relative min-h-[320px] grow">
              <div className="absolute inset-0">
                <LazyCodeEditor
                  value={input}
                  onChange={setInput}
                  language="plain"
                  wrap
                  lineNumbers={false}
                  lineHeight={1.7}
                  padding="16px"
                  ariaLabel="Text"
                  placeholder="Type or paste your text…"
                  className="h-full font-sans text-[15px]"
                />
              </div>
            </div>
          </div>

          {/* Limits + keywords */}
          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4 p-3.5">
            <div className="flex flex-col gap-2.5">
              <div className="text-xs text-text-faint">Fits in…</div>
              {stats.limits.map((l) => (
                <div key={l.label} className="flex flex-col gap-[5px]">
                  <div className="flex text-[13px]">
                    <span className="grow">{l.label}</span>
                    <span className={cn("font-mono text-xs", TONE_TEXT[l.tone])}>
                      {fmt(l.count)} / {fmt(l.max)}
                      {l.tone === "over" && <span className="sr-only"> (over the limit)</span>}
                    </span>
                  </div>
                  <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-white/6">
                    <div className={cn("h-full rounded-full", TONE_BG[l.tone])} style={{ width: `${l.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="text-xs text-text-faint">Top keywords</div>
              {stats.keywords.length === 0 ? (
                <p className="m-0 text-[13px] text-text-faint">Keywords appear once there are a few longer words.</p>
              ) : (
                stats.keywords.map((k) => (
                  <div key={k.word} className="flex items-center gap-2.5 text-[13px]">
                    <span className="shrink-0 basis-24 font-semibold break-all">{k.word}</span>
                    <span aria-hidden className="h-1.5 grow overflow-hidden rounded-full bg-white/6">
                      <span className="block h-full rounded-full bg-cat-teal" style={{ width: `${k.pct}%` }} />
                    </span>
                    <span className="shrink-0 basis-16 text-right font-mono text-xs text-text-faint">
                      {k.count} · {k.density.toFixed(1)}%
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Status bar */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border-subtle bg-toolbar px-4 py-[9px] font-mono text-xs text-text-faint">
          <StatusText error={error} counting={showProgress} words={stats.words} />
          <span>
            {fmt(stats.characters)} characters · speaking time {formatDuration(stats.speakSeconds)}
          </span>
          <span className="grow" />
          <span className="text-success-text">Local-only</span>
        </div>
      </div>

      <WordCounterContent />
    </ToolShell>
  );
}

function StatusText({ error, counting, words }: { error: string | null; counting: boolean; words: number }) {
  if (error) return <span className="text-error">● {error}</span>;
  if (counting) return <span>● Counting…</span>;
  if (words === 0) return <span>● Waiting for input</span>;
  return (
    <span className="text-success">
      ● {fmt(words)} {words === 1 ? "word" : "words"}
    </span>
  );
}
