"use client";
/* eslint-disable react/no-array-index-key -- code lines and their spans are positional. */

import { memo, useMemo } from "react";
import { LazyCodeEditor, type CodeLanguage } from "@/components/primitives/code-editor";
import { cn } from "@/lib/cn";
import { HIGHLIGHT_SIZE_THRESHOLD } from "@/lib/highlight";
import { highlight, type Tone } from "../curl-highlight.lib";
import type { Lang } from "../curl-generate.lib";

const TONE: Record<Tone, string> = {
  plain: "text-syntax-plain",
  comment: "text-syntax-comment",
  string: "text-syntax-string",
  number: "text-syntax-number",
  key: "text-syntax-key",
  keyword: "text-syntax-boolean",
  flag: "text-syntax-key",
};

/**
 * Large output goes to the shared read-only editor, which draws only the
 * lines on screen. Every token below is its own <span>: a 1 MB command made
 * ~2 MB of code and the page took 16–37 s to draw it (the conversion itself
 * is under 0.3 s). Same 100 KB line as the JSON converters' output.
 */
const EDITOR_FROM = HIGHLIGHT_SIZE_THRESHOLD;

/** The editor's grammar for each output: JavaScript reads fine as TypeScript; the rest stay plain. */
const EDITOR_LANG: Record<Lang, CodeLanguage> = {
  fetch: "typescript",
  axios: "typescript",
  python: "plain",
  go: "plain",
  php: "plain",
  curl: "plain",
};

/** Highlighted, line-numbered, read-only code. */
export const CodeView = memo(function CodeView({
  code,
  lang,
  className,
}: {
  code: string;
  lang: Lang;
  className?: string;
}) {
  if (code.length > EDITOR_FROM) {
    return (
      <div className={cn("flex min-h-0 flex-col bg-[#0d0d0c]", className)}>
        <div className="min-h-0 flex-1">
          <LazyCodeEditor value={code} language={EDITOR_LANG[lang]} ariaLabel="Generated code" />
        </div>
      </div>
    );
  }
  return <SpanView code={code} lang={lang} className={className} />;
});

/** Small output: the in-house highlighter, one <span> per token. */
function SpanView({ code, lang, className }: { code: string; lang: Lang; className?: string }) {
  const lines = useMemo(() => highlight(code, lang), [code, lang]);
  const gutter = useMemo(() => lines.map((_, i) => i + 1).join("\n"), [lines]);
  return (
    <div
      role="region"
      aria-label="Generated code"
      tabIndex={0}
      className={cn(
        "overflow-auto bg-[#0d0d0c] py-3 font-mono text-code leading-[1.7] [font-variant-ligatures:none] [tab-size:4]",
        className,
      )}
    >
      <div className="flex min-w-max">
        <pre
          aria-hidden="true"
          className="m-0 w-12 shrink-0 pr-3.5 text-right text-[#4d4c47] select-none"
        >
          {gutter}
        </pre>
        <pre className="m-0 pr-4">
          <code>
            {lines.map((spans, i) => (
              <span key={i}>
                {spans.map((s, j) => (
                  <span key={j} className={TONE[s.tone]}>
                    {s.t}
                  </span>
                ))}
                {i < lines.length - 1 ? "\n" : null}
              </span>
            ))}
          </code>
        </pre>
      </div>
    </div>
  );
}
