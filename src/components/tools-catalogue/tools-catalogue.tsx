"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { searchEntries } from "@/lib/tools/search";
import { cn } from "@/lib/cn";
import { Keycap } from "@/components/layout/brand/brand-mark";
import { categoryAnchor } from "@/lib/tools/category-url";
import type { CatalogueRow, CatalogueSection, FeaturedCard } from "./catalogue-data";
import { TASKS, type Task } from "./catalogue-types";
import { KeyIcon, toolIcon } from "@/components/shared/key-icon";
import { ModKey } from "@/components/shared/mod-key";

interface Props {
  json: CatalogueSection;
  sections: CatalogueSection[];
  featured: FeaturedCard[];
  live: number;
  initialQuery: string;
}

/**
 * The catalogue with `?q=` from the URL. Reading search params here, in the
 * browser, keeps /tools a static page: the server never needs the query, so
 * the page is prebuilt and prefetched like every other route. Wrap it in a
 * <Suspense> whose fallback is `<CatalogueView initialQuery="" />`, which is
 * what the prebuilt HTML shows.
 */
export function ToolsCatalogue(props: Omit<Props, "initialQuery">) {
  const q = useSearchParams().get("q") ?? "";
  // Keyed, so following a link to a different ?q= starts from that query.
  return <CatalogueView key={q} {...props} initialQuery={q} />;
}

/**
 * /tools, in the home page's language: a left-aligned header with one big
 * search, the verb filters, "Most used" as keycaps, then every category as a
 * quiet list. Only live tools are listed.
 */
export function CatalogueView({ json, sections, featured, live, initialQuery }: Props) {
  const [query, setQuery] = useState(initialQuery);
  const [task, setTask] = useState<Task | "all">("all");
  const q = useDeferredValue(query).toLowerCase().trim();

  // The ⌘K palette's search (lib/tools/search), so both find the same tools.
  const found = useMemo(() => {
    if (!q) return null;
    const all = [...json.rows, ...sections.flatMap((s) => [...s.rows, ...(s.converts ?? [])])];
    return new Set(searchEntries(all, q).map((r) => r.slug));
  }, [q, json.rows, sections]);
  const match = (r: CatalogueRow) => r.live && (task === "all" || r.task === task) && (!found || found.has(r.slug));

  const shownSections = [json, ...sections]
    .map((s) => ({ ...s, rows: s.rows.filter(match), converts: s.converts?.filter(match) }))
    .filter((s) => s.rows.length > 0 || (s.converts?.length ?? 0) > 0);
  const shown = shownSections.reduce((n, s) => n + s.rows.length + (s.converts?.length ?? 0), 0);
  const filtering = q !== "" || task !== "all";

  return (
    <main id="main" className="flex-1">
      {/* HEADER */}
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-6 pt-12 pb-10 md:pt-16">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 font-sans text-[clamp(36px,4.4vw,52px)] leading-[1.05] text-text">All tools</h1>
          <p className="m-0 text-base text-text-muted">
            {live} tools, free forever. Each one runs in your browser.{" "}
            <Link href="/tools/category" className="whitespace-nowrap font-semibold text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
              Browse by category
            </Link>
          </p>
        </div>

        <div className="flex w-full max-w-[720px] items-center gap-3 rounded-[14px] border border-border-strong bg-surface-soft px-4 py-3 focus-within:border-text-faint">
          <Search aria-hidden="true" size={18} strokeWidth={1.75} className="shrink-0 text-text-faint" />
          <label htmlFor="tools-q" className="sr-only">
            Search tools
          </label>
          <input
            id="tools-q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search, like “typescript” or “base64”"
            autoComplete="off"
            className="min-h-[30px] min-w-0 grow border-0 bg-transparent text-[17px] text-text outline-none placeholder:text-placeholder [&::-webkit-search-cancel-button]:hidden"
          />
          <span aria-hidden="true" className="hidden gap-1 sm:flex">
            <Keycap className="text-[11px]">
              <ModKey />
            </Keycap>
            <Keycap className="text-[11px]">K</Keycap>
          </span>
        </div>

        <div role="group" aria-label="Filter by task" className="flex max-w-full flex-wrap gap-2">
          {TASKS.map((k) => {
            const on = k.id === task;
            return (
              <button
                key={k.id}
                type="button"
                aria-pressed={on}
                onClick={() => setTask(k.id)}
                className={cn(
                  "min-h-10 cursor-pointer rounded-full border px-4 text-sm transition-colors",
                  on ? "border-brand bg-brand font-semibold text-on-brand" : "border-border-strong bg-surface-soft text-text hover:bg-selected",
                )}
              >
                {k.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Phones: jump to a category */}
      {!filtering && (
        <nav aria-label="Categories" className="sticky top-0 z-[4] border-y border-border-subtle bg-bg/95 backdrop-blur md:hidden">
          <div className="flex gap-1 overflow-x-auto px-4 py-2 [scrollbar-width:none]">
            {shownSections.map((s) => (
              <a key={s.id} href={`#cat-${s.id}`} className="inline-flex min-h-10 shrink-0 items-center rounded-full px-3 text-sm text-text-muted hover:bg-surface-soft hover:text-text">
                {s.name}
              </a>
            ))}
          </div>
        </nav>
      )}

      {/* MOST USED */}
      {!filtering && (
        <section aria-labelledby="most-used" className="border-t border-border-subtle bg-toolbar max-md:border-t-0">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-6 py-12">
            <h2 id="most-used" className="m-0 font-sans text-base text-text-faint">
              Most used
            </h2>
            <div className="grid grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-8">
              {featured.map((f) => (
                <Link
                  key={f.slug}
                  href={`/tools/${f.slug}`}
                  className="surface-key flex h-20 flex-col justify-between rounded-xl p-2 text-text-key sm:h-24 sm:rounded-2xl sm:p-3 shadow-[0_8px_0_#060605] transition-[transform,box-shadow,color] duration-150 ease-out hover:translate-y-0.5 hover:text-text hover:shadow-[0_6px_0_#060605]"
                >
                  <KeyIcon icon={toolIcon(f.slug)} box={48} />
                  <span className="text-[11px] leading-tight font-medium sm:text-sm">{f.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CATEGORIES */}
      <section aria-label="Tools by category" className="border-t border-border-subtle">
        <div className="mx-auto max-w-[1200px] px-6 py-12 md:py-16">
          {filtering && (
            <p className="m-0 mb-8 text-sm text-text-faint" aria-live="polite">
              {shown === 0 ? "No tools match" : `${shown} ${shown === 1 ? "tool" : "tools"} match`}
            </p>
          )}
          {shown > 0 ? (
            <div className="flex flex-col gap-12">
              {/* JSON spans the width; the rest flow into balanced columns, so short lists don't leave holes. */}
              {shownSections
                .filter((s) => s.name === "JSON" && !filtering)
                .map((s) => (
                  <CategoryList key={s.id} section={s} wide />
                ))}
              <div className="gap-x-12 md:columns-2 lg:columns-3">
                {shownSections
                  .filter((s) => !(s.name === "JSON" && !filtering))
                  .map((s) => (
                    <div key={s.id} className="mb-12 break-inside-avoid">
                      <CategoryList section={s} wide={false} />
                    </div>
                  ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-3">
              <span className="text-lg text-text">No tool for that yet</span>
              <Link href="/request" className="btn-action inline-flex min-h-11 items-center rounded-[10px] px-4 text-sm font-semibold">
                Request a tool
              </Link>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

/** One category: its name, a count, and its tools as plain rows. JSON spans the full width. */
function CategoryList({ section: s, wide }: { section: CatalogueSection; wide: boolean }) {
  // Plain tools first, then converters (registry order, then most-used targets).
  const plain = s.rows.filter((r) => !r.conv);
  const converters = s.rows.filter((r) => r.conv);
  return (
    <div id={`cat-${s.id}`} className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex items-baseline gap-2.5 border-b border-border-subtle pb-3">
        <h2 className="m-0 font-sans text-[19px]">
          <Link href={categoryAnchor(s.name)} className="text-clay-light hover:text-text">
            {s.name}
          </Link>
        </h2>
        <span className="font-mono text-xs text-text-faint tabular-nums">{s.rows.length}</span>
      </div>

      <ul className={cn("m-0 grid list-none gap-x-12 p-0", wide && "md:grid-cols-2 lg:grid-cols-3")}>
        {plain.map((r) => (
          <li key={r.slug}>
            <ToolRow row={r} />
          </li>
        ))}
        {converters.map((r) => (
          <li key={r.slug}>
            <ToolRow row={r} />
          </li>
        ))}
      </ul>

      {s.converts && s.converts.length > 0 && (
        <details className="group">
          <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1.5 text-sm text-text-muted hover:text-text [&::-webkit-details-marker]:hidden">
            <span className="transition-transform group-open:rotate-90" aria-hidden="true">
              ›
            </span>
            All {s.converts.length} format pairs
          </summary>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {s.converts.map((r) => (
              <Link
                key={r.slug}
                href={`/tools/${r.slug}`}
                className="inline-flex min-h-9 items-center rounded-lg border border-border px-2.5 font-mono text-xs text-text-key transition-colors hover:border-border-strong hover:text-text"
              >
                {r.conv?.short}
              </Link>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function ToolRow({ row }: { row: CatalogueRow }) {
  return (
    <Link href={`/tools/${row.slug}`} className="group -mx-2 flex min-h-12 items-center gap-3 rounded-lg px-2 py-1.5 text-text transition-colors hover:bg-surface-soft hover:text-text">
      <span aria-hidden="true" className="flex w-5 shrink-0 justify-center text-text-faint transition-colors group-hover:text-text-muted">
        <KeyIcon icon={toolIcon(row.slug)} box={34} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[15px] font-medium">{row.name}</span>
        {row.desc && <span className="text-[13px] text-text-faint">{row.desc}</span>}
      </span>
    </Link>
  );
}
