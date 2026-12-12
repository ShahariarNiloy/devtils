"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";
// Types only: the page passes the data in, so the registry stays off the client.
import type { Verb } from "./landing-v3.data";

type Slot = "verb" | "thing" | "target";

function Word({ label, open, onClick, aria }: { label: string; open: boolean; onClick: () => void; aria: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={aria}
      className={cn(
        "ml-[0.22em] cursor-pointer rounded-t-[10px] border-0 border-b-4 border-accent px-[0.2em] leading-[1.15] transition-colors",
        open ? "bg-accent text-on-brand" : "bg-[#2a2018] text-text hover:bg-[#35281d]",
      )}
    >
      {label}
    </button>
  );
}

/**
 * "I want to [convert] [JSON] to [TypeScript]": three words to click, each
 * opening its own row of choices, and one button to the tool the sentence
 * names.
 */
export function SentenceBuilder({ verbs, names, initial }: { verbs: readonly Verb[]; names: Record<string, string>; initial: { verb: number; thing: number; target: number } }) {
  const [pick, setPick] = useState(initial);
  // The first word starts open, so its choices show and invite a click.
  const [open, setOpen] = useState<Slot | null>("verb");

  const verb = verbs[pick.verb];
  const thing = verb.things[Math.min(pick.thing, verb.things.length - 1)];
  const target = thing.targets[Math.min(pick.target, thing.targets.length - 1)];
  const slug = target.slug;
  const toggle = (s: Slot) => setOpen((o) => (o === s ? null : s));

  let label = "";
  let options: { label: string; on: boolean; choose: () => void }[] = [];
  if (open === "verb") {
    label = "Choose what to do";
    options = verbs.map((v, i) => ({
      label: v.label,
      on: i === pick.verb,
      choose: () => {
        setPick({ verb: i, thing: 0, target: 0 });
        setOpen("thing");
      },
    }));
  } else if (open === "thing") {
    label = "Choose what to work on";
    options = verb.things.map((t, i) => ({
      label: t.label,
      on: t === thing,
      choose: () => {
        setPick({ ...pick, thing: i, target: 0 });
        setOpen(t.targets.length > 1 ? "target" : null);
      },
    }));
  } else if (open === "target") {
    label = "Choose the result";
    options = thing.targets.map((g, i) => ({
      label: g.label,
      on: g === target,
      choose: () => {
        setPick({ ...pick, target: i });
        setOpen(null);
      },
    }));
  }

  return (
    <section aria-labelledby="say-title" className="border-t border-border-subtle">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-6 py-16 md:py-24 reveal-on-scroll">
      <h2 id="say-title" className="m-0 font-sans text-base text-text-faint">
        Or say what you need
      </h2>
      <p aria-live="polite" className="m-0 font-display text-[clamp(32px,4.2vw,56px)] leading-[1.3] font-semibold text-text">
        I want to
        <Word label={verb.label} open={open === "verb"} onClick={() => toggle("verb")} aria={`Change the action, now ${verb.label}`} />
        <Word label={thing.label} open={open === "thing"} onClick={() => toggle("thing")} aria={`Change the input, now ${thing.label}`} />
        {thing.hasTo && (
          <>
            <span className="ml-[0.22em]">to</span>
            {thing.targets.length > 1 ? (
              <Word label={target.label} open={open === "target"} onClick={() => toggle("target")} aria={`Change the result, now ${target.label}`} />
            ) : (
              <span className="ml-[0.22em]">{target.label}</span>
            )}
          </>
        )}
      </p>

      <div className="min-h-11">
        {options.length > 0 ? (
          <div key={open} role="group" aria-label={label} className="animate-slide-up flex flex-wrap gap-2">
            {options.map((o) => (
              <button
                key={o.label}
                type="button"
                aria-pressed={o.on}
                onClick={o.choose}
                className={cn(
                  "min-h-11 cursor-pointer rounded-full border px-4 text-[15px] transition-colors",
                  o.on ? "border-brand bg-brand font-semibold text-on-brand" : "border-border-strong bg-surface-soft text-text hover:bg-selected",
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="m-0 text-[15px] text-text-faint">Click a highlighted word to change it.</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link href={`/tools/${slug}`} className="btn-action inline-flex min-h-12 items-center rounded-xl px-5 text-base font-semibold">
          <span key={slug} className="animate-in-fade">
            Open {names[slug] ?? slug}
          </span>
        </Link>
        <span className="text-sm text-text-faint">Runs in your browser. Nothing is uploaded.</span>
      </div>
      </div>
    </section>
  );
}
