import type { ReactNode } from "react";
import Link from "next/link";
import { SPEED_HIGHLIGHTS } from "@/lib/perf/claims";
import { categoryAnchor } from "@/lib/tools/category-url";
import { ModKey } from "@/components/shared/mod-key";
import { InstallButton } from "./install-button";
import { PasteBox } from "./paste-box";
import { SpeedShuffle } from "./speed-shuffle";
import { DIRECTORY } from "./landing-v3.data";

// ── Paste anything ──────────────────────────────────────────────────────

export function PasteSection() {
  return (
    <section aria-labelledby="paste-title" id="tools" className="border-t border-border-subtle bg-toolbar">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-start gap-12 px-6 py-16 md:py-24 reveal-on-scroll">
        <div className="flex flex-[1_1_320px] flex-col gap-4">
          <h2 id="paste-title" className="m-0 font-sans text-[clamp(40px,4.4vw,56px)] leading-none text-text">
            Paste anything
          </h2>
          <p className="m-0 text-lg text-text-muted">utilyx works out what it is and opens the right tool. Try a token, a timestamp, a colour or some JSON.</p>
        </div>
        <div className="min-w-0 flex-[2_1_480px]">
          <PasteBox />
        </div>
      </div>
    </section>
  );
}

// ── Numbers ─────────────────────────────────────────────────────────────

export function NumbersSection({ toolCount }: { toolCount: number }) {
  if (SPEED_HIGHLIGHTS.length === 0) return null;
  return (
    <section aria-labelledby="numbers-title" className="border-t border-border-subtle">
      <div className="mx-auto grid max-w-[1200px] gap-12 px-6 py-16 md:py-24 lg:grid-cols-[1.2fr_1fr] lg:items-end reveal-on-scroll">
        <div className="flex flex-col gap-5">
          <h2 id="numbers-title" className="m-0 font-sans text-base text-text-faint">
            Measured, not promised
          </h2>
          <SpeedShuffle items={SPEED_HIGHLIGHTS} />
          <span className="text-sm text-text-faint">All {toolCount} tools timed on a real laptop, 10 runs each</span>
        </div>

        <dl className="m-0 grid gap-6 sm:grid-cols-3 sm:gap-8 lg:grid-cols-1 xl:grid-cols-3">
          <div className="flex items-baseline gap-4 sm:flex-col sm:items-stretch sm:gap-3">
            <dt className="order-2 text-sm text-text-muted sm:text-[15px]">largest JSON file the formatter takes. Each tool shows its tested limit</dt>
            <dd className="order-1 m-0 min-w-24 shrink-0 font-display text-4xl leading-none text-text tabular-nums sm:text-5xl">
              50
              <span className="ml-1.5 text-2xl text-text-faint">MB</span>
            </dd>
          </div>
          <div className="flex items-baseline gap-4 sm:flex-col sm:items-stretch sm:gap-3">
            <dt className="order-2 text-sm text-text-muted sm:text-[15px]">files uploaded. The SEO checker fetches only the URLs you give it</dt>
            <dd className="order-1 m-0 min-w-24 shrink-0 font-display text-4xl leading-none text-text tabular-nums sm:text-5xl">0</dd>
          </div>
          <div className="flex items-baseline gap-4 sm:flex-col sm:items-stretch sm:gap-3">
            <dt className="order-2 text-sm text-text-muted sm:text-[15px]">tools, free forever, with no account</dt>
            <dd className="order-1 m-0 min-w-24 shrink-0 font-display text-4xl leading-none text-text tabular-nums sm:text-5xl">{toolCount}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

// ── Every tool, by name ─────────────────────────────────────────────────

export function DirectorySection() {
  return (
    <section aria-labelledby="directory-title" className="border-t border-border-subtle">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-6 py-16 md:py-24 reveal-on-scroll">
      <div className="flex flex-col gap-3">
        <h2 id="directory-title" className="m-0 font-sans text-[clamp(32px,3.6vw,44px)] leading-[1.05] text-text">
          Every tool, by name
        </h2>
        <p className="m-0 text-base text-text-muted">Each one opens with your cursor already in the input.</p>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] sm:gap-x-7 sm:gap-y-9">
        {DIRECTORY.map((g) => (
          <div key={g.category} className="flex flex-col gap-1">
            <Link href={categoryAnchor(g.category)} className="inline-flex min-h-11 items-center self-start font-display text-[19px] text-clay-light hover:text-text">
              {g.category}
            </Link>
            <ul className="m-0 flex list-none flex-col p-0">
              {g.tools.map((t) => (
                <li key={t.slug}>
                  <Link href={`/tools/${t.slug}`} className="inline-flex min-h-8 items-center text-sm text-text-strong transition-colors hover:text-text">
                    {t.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      </div>
    </section>
  );
}

// ── Keep it one key away ────────────────────────────────────────────────

function BigKey({ children, lit }: { children: ReactNode; lit?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={
        lit
          ? "mb-2 inline-flex h-14 items-center gap-1 rounded-2xl sm:mb-4 sm:h-[72px] border border-[#e3b48a] bg-accent px-5 font-mono text-lg text-on-brand sm:px-6 sm:text-xl shadow-[0_8px_0_#6e4a2a]"
          : "surface-key mb-2 inline-flex h-14 items-center rounded-2xl sm:mb-4 sm:h-[72px] px-5 font-mono text-lg text-text-key sm:px-6 sm:text-xl shadow-[0_8px_0_#060605]"
      }
    >
      {children}
    </span>
  );
}

export function OneKeySection() {
  const items = [
    {
      key: <BigKey>Install</BigKey>,
      title: "Install it as an app",
      body: "Click install in the address bar. utilyx opens in its own window, with no installer and no account.",
      extra: <InstallButton />,
    },
    {
      key: <BigKey>Pin tab</BigKey>,
      title: "Pin a tab",
      body: "Right-click the tab and pin it. Your tools stay loaded beside your work all day.",
    },
    {
      key: (
        <BigKey lit>
          <ModKey /> K
        </BigKey>
      ),
      title: "Learn one shortcut",
      body: "It works on every page. Type a few letters, press Enter, and you are in the tool.",
    },
  ];
  return (
    <section id="install" aria-labelledby="install-title" className="border-t border-border-subtle bg-toolbar">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-11 px-6 py-16 md:py-24 reveal-on-scroll">
        <h2 id="install-title" className="m-0 font-sans text-[clamp(32px,3.6vw,44px)] leading-[1.05] text-text">
          Keep it one key away
        </h2>
        <div className="grid gap-10 sm:grid-cols-3 sm:gap-8">
          {items.map((it) => (
            <div key={it.title} className="flex flex-col items-start gap-2.5">
              {it.key}
              <h3 className="m-0 font-sans text-[22px] text-text">{it.title}</h3>
              <p className="m-0 text-[15px] text-text-muted">{it.body}</p>
              {it.extra && <div className="mt-2">{it.extra}</div>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── What, where and why ─────────────────────────────────────────────────

export function HowItWorksSection({ toolCount }: { toolCount: number }) {
  return (
    <section aria-labelledby="how-title" className="border-t border-border-subtle bg-toolbar">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-11 px-6 py-16 md:py-24 reveal-on-scroll">
        <h2 id="how-title" className="m-0 font-sans text-[clamp(32px,3.6vw,44px)] leading-[1.05] text-text">
          How utilyx works
        </h2>
        <div className="grid gap-x-12 gap-y-10 md:grid-cols-3">
          <div className="flex flex-col gap-3">
            <h3 className="m-0 font-sans text-[22px] text-text">What it is</h3>
            <p className="m-0 text-[15px] text-text-muted">
              A set of {toolCount} small tools for everyday work: format and convert JSON, merge and compress PDFs, shrink
              images, decode tokens, test regex and more. Each one opens with your cursor in the input.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="m-0 font-sans text-[22px] text-text">Where it runs</h3>
            <p className="m-0 text-[15px] text-text-muted">
              In this tab. Your files and pastes are worked on in your browser and never uploaded. Check it yourself:
              open the Network tab in your browser&apos;s developer tools and use any tool. You&apos;ll see the
              page&apos;s own files and an anonymous visit count, never your input.
            </p>
            <p className="m-0 text-sm text-text-faint">
              One exception: the SEO checker fetches the page you ask it to check, because a browser can&apos;t read
              another site directly.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="m-0 font-sans text-[22px] text-text">Why it&apos;s free</h3>
            <p className="m-0 text-[15px] text-text-muted">
              No server does the work, so an extra visitor costs almost nothing. Every tool is free forever, with no
              account, no daily cap and no watermark.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
