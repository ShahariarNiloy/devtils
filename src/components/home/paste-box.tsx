"use client";

import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { stashHandoff } from "@/lib/handoff";
import { KeyText } from "@/components/shared/mod-key";
import { detect, SAMPLES } from "./paste-detect.lib";

/**
 * The "Paste anything" box: a text field, what the paste looks like, and a
 * button that opens the right tool with the paste already in it. Detection
 * is the pure `paste-detect.lib`; nothing is sent anywhere.
 */
export function PasteBox() {
  const [value, setValue] = useState<string>(SAMPLES[0].value);
  // Typing stays responsive on huge pastes: detection trails the field.
  const deferred = useDeferredValue(value);
  const det = useMemo(() => detect(deferred), [deferred]);

  const router = useRouter();
  const open = useCallback(() => {
    const d = detect(value);
    if (!d) return;
    if (!stashHandoff(d.slug, value)) {
      toast("Too large to carry over", { description: `Paste it again in the ${d.tool}.` });
    }
    router.push(`/tools/${d.slug}`);
  }, [value, router]);

  return (
    <div className="flex min-w-0 flex-col gap-3.5">
      <label htmlFor="paste-box" className="text-[13px] font-semibold text-text">
        Your paste stays in this tab
      </label>
      <textarea
        id="paste-box"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            open();
          }
        }}
        rows={4}
        spellCheck={false}
        placeholder="Paste JSON, a token, a URL, a timestamp…"
        className="w-full resize-y rounded-[18px] border border-border-strong bg-bg p-5 font-mono text-code leading-[1.5] text-text shadow-[0_10px_0_#060605] outline-none placeholder:text-placeholder focus-visible:border-text-faint"
      />

      <div className="mt-2.5 flex min-h-11 flex-wrap items-center justify-between gap-3" aria-live="polite">
        {det ? (
          <>
            <span key={det.type} className="animate-in-fade text-base text-text-muted">
              Looks like <strong className="font-semibold text-text">{det.type}</strong>
            </span>
            <button type="button" onClick={open} className="btn-action inline-flex min-h-11 cursor-pointer items-center rounded-xl px-[18px] text-[15px] font-semibold">
              Open {det.tool}
            </button>
          </>
        ) : (
          <span className="text-base text-text-muted">
            <KeyText text="Not sure what that is yet. Press ⌘K to search every tool." />
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-text-faint">Try</span>
        {SAMPLES.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setValue(s.value)}
            aria-pressed={value === s.value}
            className={cn(
              "min-h-11 cursor-pointer rounded-xl border px-4 font-mono text-sm transition-colors",
              value === s.value ? "border-text-faint bg-selected text-text" : "border-border-strong bg-surface-soft text-text-key hover:bg-selected",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
