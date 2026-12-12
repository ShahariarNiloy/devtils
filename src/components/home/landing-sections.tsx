import Link from "next/link";
import { cn } from "@/lib/cn";
import { LANDING_FAQ } from "./landing-data";
import { ModKey } from "@/components/shared/mod-key";

/** Two-tone section heading: bold line + muted second line. */
function SectionHead({
  title,
  sub,
  center,
}: {
  title: string;
  sub: string;
  center?: boolean;
}) {
  return (
    <div className={cn(center && "text-center")}>
      <h2 className="m-0 font-sans text-[22px]">
        {title}
      </h2>
      <p className="m-0 text-[22px] font-semibold tracking-[-0.02em] text-text-faint">
        {sub}
      </p>
    </div>
  );
}

// ── FAQ ──────────────────────────────────────────────────────────────────

export function LandingFaq() {
  return (
    <section
      id="faq"
      className="mx-auto flex max-w-[760px] scroll-mt-6 flex-col gap-7 px-6 pt-10 pb-[120px] reveal-on-scroll"
    >
      <SectionHead
        center
        title="Questions, answered"
        sub="The short version: it's yours, and it's private"
      />
      <div className="flex flex-col gap-2">
        {LANDING_FAQ.map((f, i) => (
          <details
            key={f.q}
            open={i === 0}
            className="group surface-key rounded-[14px] px-5"
          >
            <summary className="flex cursor-pointer list-none items-center gap-3.5 py-[18px] text-base font-semibold [&::-webkit-details-marker]:hidden">
              <span className="grow">{f.q}</span>
              <span
                aria-hidden="true"
                className="text-xl text-text-faint transition-transform duration-200 group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <p className="m-0 mb-[18px] text-[15px] text-text-tertiary">
              {f.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

// ── Closing ⌘K ───────────────────────────────────────────────────────────

export function ClosingSection() {
  return (
    <section className="relative flex flex-col items-center gap-7 px-6 pt-[100px] pb-[140px] text-center reveal-on-scroll">
      <div aria-hidden="true" className="relative flex gap-3.5">
        <span className="surface-key flex size-24 items-center justify-center rounded-[20px] text-[40px] text-text">
          <ModKey />
        </span>
        <span className="surface-key flex size-24 items-center justify-center rounded-[20px] font-mono text-[40px] text-clay-light">
          K
        </span>
      </div>
      <h2 className="relative m-0 mt-3 font-sans text-[clamp(38px,5vw,60px)] leading-[1.04]">
        Pick a tool.
        <br />
        <span className="text-text-faint">Get to work.</span>
      </h2>
      <div className="relative flex flex-wrap justify-center gap-3">
        <Link
          href="/tools"
          className="btn-action inline-flex min-h-[46px] items-center rounded-[11px] px-5 text-[15px] font-semibold"
        >
          Browse all tools
        </Link>
        <Link
          href="/tools/json-formatter"
          className="inline-flex min-h-[46px] items-center rounded-[11px] border border-border-strong px-5 text-[15px] font-medium text-text hover:bg-surface-soft"
        >
          Try JSON Formatter
        </Link>
      </div>
    </section>
  );
}
