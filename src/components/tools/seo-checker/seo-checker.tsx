"use client";

import { Globe, Loader2, ScanSearch, ShieldCheck } from "lucide-react";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { ToolShell } from "@/components/layout/tool-shell";
import { ToolContent } from "@/components/shared/tool-content";
import { cn } from "@/lib/cn";
import type { Tool } from "@/lib/tools-registry";
import { imageChecks, type ImageProbe } from "../open-graph-generator/open-graph-generator.lib";
import { useTextMeasure } from "../seo-shared/measure";
import type { AssetInfo } from "@/lib/seo-fetch/asset-types";
import { inspectAssets } from "../seo-shared/load-page";
import { loadPage, SeoSegmented, SeoSerpCard, SeoSocialCards } from "../seo-shared";
import { checkPageLinks, checkSiteSetup, runPageSpeed, stashPageFor } from "../seo-shared/load-page";
import type { LinksInfo, SiteInfo } from "@/lib/seo-fetch/site-types";
import { linkChecks, readPageSpeed, siteChecks, vitalsChecks, type Strategy, type Vitals } from "./seo-checker.site";
import { stashHandoff } from "@/lib/handoff";
import { countChecks, type Check } from "../seo-shared/seo.lib";
import { priorities, reportMarkdown, scoreReport, shareHash, urlFromHash, type FixContext, type Priority } from "./seo-checker.guide";
import { EmptyState, FixFirst, HANDS_OVER, LinksPanel, SectionCard, SiteDetails, SummaryCard, VitalsPanel, type RecentCheck, type SectionView } from "./seo-checker-report";
import { seoData } from "./content";
import { useImageProbes } from "../seo-shared/use-image-probes";
import { assetChecks, auditPage, iconChecks, type PageInput, type Report, type SectionId } from "./seo-checker.lib";

type Mode = "url" | "paste";

/** Where to fix what a section reports. */
const FIX: Partial<Record<SectionId, { slug: string; label: string }>> = {
  indexing: { slug: "canonical-generator", label: "Canonical generator" },
  search: { slug: "meta-preview", label: "Meta preview" },
  social: { slug: "open-graph-generator", label: "Open Graph generator" },
  hreflang: { slug: "hreflang-generator", label: "Hreflang generator" },
  data: { slug: "json-ld-generator", label: "JSON-LD generator" },
  ai: { slug: "robots-txt-generator", label: "Robots.txt generator" },
  site: { slug: "sitemap-validator", label: "Sitemap validator" },
};

/** A request tied to the live check it was made for (stale answers are dropped). */
interface Run<T> {
  for: PageInput;
  loading: boolean;
  data: T | null;
  error: string;
}
/** Site setup's checks: none while loading, a note if the request failed. */
function siteSectionChecks(run: Run<SiteInfo> | null): Check[] {
  if (run?.data) return siteChecks(run.data);
  if (run?.error) return [{ level: "info", text: `The site checks couldn't run: ${run.error}` }];
  return [];
}
const errMsg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/** A titled list folded into a <details>, up to `max` rows shown. */
function Details({ summary, items, max = 12, mono = true }: { summary: string; items: readonly ReactNode[]; max?: number; mono?: boolean }) {
  if (!items.length) return null;
  return (
    <details className="mt-1">
      <summary className="cursor-pointer text-[12.5px] text-text-tertiary hover:text-text">{summary}</summary>
      <ul className={cn("m-0 mt-2 flex list-none flex-col gap-1 rounded-lg bg-[#0d0d0c] p-2.5 text-[12.5px]", mono && "font-mono")}>
        {items.slice(0, max).map((it, i) => (
          // Rows are positional; their text may repeat.
          // eslint-disable-next-line react/no-array-index-key
          <li key={i} className="min-w-0 break-all text-text-muted">
            {it}
          </li>
        ))}
        {items.length > max && <li className="text-text-faint">+{items.length - max} more</li>}
      </ul>
    </details>
  );
}

const EXAMPLES = ["utilyx.dev", "example.com", "github.com"];

const FIELD = "min-h-11 rounded-[10px] border border-white/10 bg-[#0d0d0c] px-3 text-[14px] text-[#f0ece2] outline-none placeholder:text-placeholder focus-visible:border-border-strong";

/** Sections with errors first, then warnings, then the rest (order kept within each). */
function severity(checks: readonly Check[]): number {
  if (checks.some((c) => c.level === "err")) return 0;
  if (checks.some((c) => c.level === "warn")) return 1;
  return 2;
}

/** Extra content under a section: the JSON-LD blocks, the hreflang table. */
function sectionExtra(id: SectionId, report: Report) {
  if (id === "data" && report.jsonLd.length > 0) {
    return (
      <details className="mt-1">
        <summary className="cursor-pointer text-[12.5px] text-text-tertiary hover:text-text">Show the JSON-LD ({report.jsonLd.length})</summary>
        {report.jsonLd.map((b, i) => (
          // Blocks are positional; their text may repeat.
          // eslint-disable-next-line react/no-array-index-key
          <pre key={i} className="mt-2 max-h-64 overflow-auto rounded-lg bg-[#0d0d0c] p-3 font-mono text-code leading-[1.6] whitespace-pre-wrap text-text-key">
            {b.text}
          </pre>
        ))}
      </details>
    );
  }
  if (id === "hreflang" && report.hreflang && report.hreflang.rows.length > 0) {
    return (
      <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
        {report.hreflang.rows.map((r) => (
          <li key={`${r.a}${r.b}`} className="flex gap-2 font-mono text-[12px]">
            <span className={cn("w-16 shrink-0", r.level === "ok" ? "text-success-text" : "text-[#f0a892]")}>{r.a}</span>
            <span className="min-w-0 truncate text-text-tertiary">{r.b}</span>
          </li>
        ))}
      </ul>
    );
  }
  const m = report.more;
  if (id === "content" && m.outline.length) {
    return (
      <Details
        summary={`Show the heading outline (${m.outline.length})`}
        max={40}
        mono={false}
        items={m.outline.map((h, i) => (
          // Headings are positional; their text may repeat.
          // eslint-disable-next-line react/no-array-index-key
          <span key={i} style={{ paddingLeft: `${(h.level - 1) * 14}px` }} className="flex gap-2">
            <span className="shrink-0 font-mono text-text-faint">h{h.level}</span>
            <span className={h.text ? "text-text-strong" : "text-error-text italic"}>{h.text || "(empty)"}</span>
          </span>
        ))}
      />
    );
  }
  if (id === "links" && m.links.length) {
    const ext = new Map<string, number>();
    for (const l of m.links) {
      if (l.internal) continue;
      try {
        const h = new URL(l.href).hostname;
        ext.set(h, (ext.get(h) ?? 0) + 1);
      } catch {
        /* skip */
      }
    }
    const empty = m.links.filter((l) => !l.text);
    return (
      <>
        <Details summary={`Links with no text (${empty.length})`} items={empty.map((l) => l.href)} />
        <Details summary={`External sites linked (${ext.size})`} items={[...ext].sort((a, b) => b[1] - a[1]).map(([h, n]) => `${h} · ${n}`)} />
      </>
    );
  }
  if (id === "images" && m.noAlt.length) return <Details summary={`Images without alt (${m.noAlt.length})`} items={m.noAlt} />;
  if (id === "speed" && m.blocking.length) return <Details summary={`Render-blocking files (${m.blocking.length})`} items={m.blocking} />;
  if (id === "security" && m.mixed.length) return <Details summary={`Insecure http resources (${m.mixed.length})`} items={m.mixed} />;
  if (id === "ai" && m.ai) {
    return (
      <ul className="m-0 mt-1 grid list-none gap-x-4 gap-y-1 p-0 text-[12.5px] sm:grid-cols-2">
        {m.ai.map((b) => (
          <li key={b.name} className="flex min-w-0 items-center gap-2">
            <span className={cn("w-14 shrink-0 font-semibold", b.allowed ? "text-success-text" : "text-[#f0a892]")}>{b.allowed ? "Allowed" : "Blocked"}</span>
            <span className="shrink-0 font-mono text-text-strong">{b.name}</span>
            <span className="min-w-0 truncate text-text-faint">{b.owner}</span>
          </li>
        ))}
      </ul>
    );
  }
  return null;
}

/** "Now" for the recent list's "5 min ago": read when the list changes, so render stays pure. */
const recentNowCache = new Map<string, number>();
function recentNow(raw: string): number {
  let t = recentNowCache.get(raw);
  if (t === undefined) {
    t = Date.now();
    recentNowCache.clear();
    recentNowCache.set(raw, t);
  }
  return t;
}

/* Recent checks: on this device only (localStorage), never sent anywhere. */
const RECENT_KEY = "utilyx:seo-recent";
const MAX_RECENT = 6;
const recentListeners = new Set<() => void>();
function readRecentRaw(): string {
  try {
    return localStorage.getItem(RECENT_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}
function parseRecent(raw: string): RecentCheck[] {
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v)
      ? v.filter((x): x is RecentCheck => !!x && typeof x === "object" && typeof Reflect.get(x, "url") === "string" && typeof Reflect.get(x, "score") === "number" && typeof Reflect.get(x, "at") === "number")
      : [];
  } catch {
    return [];
  }
}
function saveRecent(entry: RecentCheck) {
  const list = [entry, ...parseRecent(readRecentRaw()).filter((r) => r.url !== entry.url)].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable: recents are a convenience */
  }
  recentListeners.forEach((l) => l());
}
const subscribeRecent = (l: () => void) => {
  recentListeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    recentListeners.delete(l);
    window.removeEventListener("storage", l);
  };
};

export function SeoChecker({ tool }: { tool: Tool }) {
  const [mode, setMode] = useState<Mode>("url");
  const [url, setUrl] = useState("");
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fetchedInput, setFetchedInput] = useState<(PageInput & { ms?: number; requested?: string }) | null>(null);
  const [probe, setProbe] = useState<{ src: string; probe: ImageProbe } | null>(null);
  const measure = useTextMeasure();
  // Paste mode updates as the source changes (K3), like the other SEO tools;
  // Live URL still runs on the button.
  const deferredSource = useDeferredValue(source);
  const deferredUrl = useDeferredValue(url);
  const input: (PageInput & { ms?: number; requested?: string }) | null = useMemo(
    () => {
      if (mode === "url") return fetchedInput;
      return deferredSource.trim() ? { url: deferredUrl.trim(), html: deferredSource } : null;
    },
    [mode, fetchedInput, deferredSource, deferredUrl],
  );

  const report: Report | null = useMemo(() => (input ? auditPage(input, measure) : null), [input, measure]);

  // Switching between Live URL and Paste source starts clean (K5).
  const switchMode = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setFetchedInput(null);
    setError("");
    setProbe(null);
  };

  // The share image is loaded by the preview; its real size feeds the Sharing checks.
  const image = report?.social.image ?? "";
  let current: ImageProbe | null = null;
  if (image) current = probe?.src === image ? probe.probe : { state: "loading" };
  // Every favicon candidate is loaded; the first that works is the one Google shows.
  const iconUrls = useMemo(() => report?.icons.map((c) => c.href) ?? [], [report]);
  const iconProbes = useImageProbes(iconUrls);
  const favicon = report?.icons.find((c) => iconProbes[c.href]?.state === "ok")?.href;

  // Server-side crawler view of the share image and favicons (fetched pages only).
  const assetUrls = useMemo(() => {
    if (!report || input?.status === undefined) return [];
    const share = /^https?:/i.test(report.social.image) ? [report.social.image] : [];
    const icons = report.icons.map((c) => c.href).filter((h) => /^https?:/i.test(h));
    return [...new Set([...share, ...icons])].slice(0, 4);
  }, [report, input?.status]);
  const [assets, setAssets] = useState<{ key: string; list: AssetInfo[] } | null>(null);
  const assetKey = assetUrls.join("\n");
  useEffect(() => {
    if (!assetKey) return;
    let live = true;
    void inspectAssets(assetKey.split("\n")).then((list) => {
      if (live) setAssets({ key: assetKey, list });
    });
    return () => {
      live = false;
    };
  }, [assetKey]);
  const assetFor = (href: string | undefined) => (href && assets?.key === assetKey ? assets.list.find((a) => a.url === href) : undefined);
  const shareAsset = assetFor(report?.social.image);
  const faviconAsset = assetFor(favicon);
  const hasUrl = Boolean(input?.url);
  /* Phase 3: site setup runs after every live check; links and Core Web
     Vitals on request. Each result belongs to one fetched page. */
  const live = mode === "url" && fetchedInput?.url ? fetchedInput : null;
  const [siteRun, setSiteRun] = useState<Run<SiteInfo> | null>(null);
  useEffect(() => {
    if (!live) return;
    let on = true;
    checkSiteSetup(live.url).then(
      (data) => on && setSiteRun({ for: live, loading: false, data, error: "" }),
      (e: unknown) => on && setSiteRun({ for: live, loading: false, data: null, error: errMsg(e, "The site checks couldn't run.") }),
    );
    return () => {
      on = false;
    };
  }, [live]);
  const site = live && siteRun?.for === live ? siteRun : null;
  const siteLoading = Boolean(live && !site);

  const [linksRun, setLinksRun] = useState<Run<LinksInfo> | null>(null);
  const links = live && linksRun?.for === live ? linksRun : null;
  const runLinks = () => {
    if (!live) return;
    setLinksRun({ for: live, loading: true, data: null, error: "" });
    checkPageLinks(live.url).then(
      (data) => setLinksRun((r) => (r?.for === live ? { for: live, loading: false, data, error: "" } : r)),
      (e: unknown) => setLinksRun((r) => (r?.for === live ? { for: live, loading: false, data: null, error: errMsg(e, "The links couldn't be checked.") } : r)),
    );
  };

  const [strategy, setStrategy] = useState<Strategy>("mobile");
  const [vitalsRun, setVitalsRun] = useState<Run<Vitals> | null>(null);
  const vitalsState = live && vitalsRun?.for === live ? vitalsRun : null;
  const vitals = vitalsState?.data && vitalsState.data.strategy === strategy ? vitalsState.data : null;
  const runVitals = () => {
    if (!live) return;
    const s = strategy;
    setVitalsRun({ for: live, loading: true, data: null, error: "" });
    runPageSpeed(live.url, s).then(
      (json) => {
        const data = readPageSpeed(json, s);
        setVitalsRun((r) => (r?.for === live ? { for: live, loading: false, data, error: data ? "" : "PageSpeed Insights sent an answer this page can't read." } : r));
      },
      (e: unknown) => setVitalsRun((r) => (r?.for === live ? { for: live, loading: false, data: null, error: errMsg(e, "PageSpeed Insights couldn't test the page.") } : r)),
    );
  };

  // Cheap to rebuild, and the probes object is new each render, so no memo.
  const baseSections = !report
    ? []
    : report.sections.map((s) => {
        if (s.id === "social") {
          const extra = [...(current ? imageChecks(current, report.social.large) : []), ...(shareAsset ? assetChecks("share", shareAsset) : [])];
          return { ...s, checks: [...s.checks, ...extra] };
        }
        if (s.id === "search") return { ...s, checks: [...s.checks, ...iconChecks(report.icons, iconProbes, hasUrl), ...(faviconAsset ? assetChecks("favicon", faviconAsset) : [])] };
        if (s.id === "links" && links?.data) return { ...s, checks: [...s.checks, ...linkChecks(links.data)] };
        return s;
      });
  const siteSection = live
    ? { id: "site" as const, title: "Site setup", checks: siteSectionChecks(site) }
    : null;
  const vitalsSection = live ? { id: "vitals" as const, title: "Core Web Vitals", checks: vitals ? vitalsChecks(vitals) : [] } : null;
  const sections = [...baseSections, ...(siteSection ? [siteSection] : []), ...(vitalsSection ? [vitalsSection] : [])];
  const all = sections.flatMap((s) => s.checks);
  const counts = countChecks(all);

  const ctx: FixContext = useMemo(() => {
    const u = input?.url ?? "";
    let path = "/";
    try {
      if (u) path = new URL(u).pathname;
    } catch {
      /* not a URL: keep "/" */
    }
    return { url: u, title: report?.title ?? "", desc: report?.description ?? "", path };
  }, [input?.url, report]);
  const score = report ? scoreReport(sections, ctx, report.indexable) : null;
  const fixFirst = report ? priorities(sections, ctx) : [];
  // Images still loading (browser) or being checked as a crawler (server).
  const pending = Boolean(report && (current?.state === "loading" || (assetKey && assets?.key !== assetKey) || siteLoading));

  // Which sections are open and which issue's fix is showing. A new report
  // starts fresh: sections with issues open, the rest folded.
  // The reader's own open/closed choice per section; without one, the default applies.
  const [chosen, setChosen] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [openRow, setOpenRow] = useState<{ section: string; index: number } | null>(null);
  const [lastReport, setLastReport] = useState(report);
  if (report !== lastReport) {
    setLastReport(report);
    setChosen(new Map());
    setOpenRow(null);
  }
  // Issues open by default, and Core Web Vitals until measured (its button is the point).
  const isOpen = (id: string, checks: readonly Check[]) => chosen.get(id) ?? (severity(checks) < 2 || (id === "vitals" && !checks.length));
  const setOpen = (id: string, open: boolean) => setChosen((prev) => new Map(prev).set(id, open));
  const jump = (p: Priority) => {
    const sec = sections.find((x) => x.id === p.sectionId);
    if (sec && !isOpen(sec.id, sec.checks)) setOpen(sec.id, true);
    setOpenRow({ section: p.sectionId, index: p.index });
    requestAnimationFrame(() => document.getElementById(`seo-issue-${p.sectionId}-${p.index}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const recentRaw = useSyncExternalStore(subscribeRecent, readRecentRaw, () => "[]");
  const recent = useMemo(() => parseRecent(recentRaw), [recentRaw]);
  // Saved once the score is final (images checked), for fetched pages only.
  const fetchedUrl = mode === "url" ? (fetchedInput?.url ?? "") : "";
  const finalScore = score && !pending ? score.value : null;
  useEffect(() => {
    if (fetchedUrl && finalScore !== null) saveRecent({ url: fetchedUrl, score: finalScore, at: Date.now() });
  }, [fetchedUrl, finalScore]);

  // Seconds spent fetching, so a slow site doesn't look like a hang.
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!busy) return;
    const start = Date.now();
    const id = window.setInterval(() => setElapsed((Date.now() - start) / 1000), 100);
    return () => {
      window.clearInterval(id);
      setElapsed(0);
    };
  }, [busy]);

  const busyRef = useRef(false);
  const run = useCallback(async (target: string) => {
    if (!target.trim() || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const { page, robots } = await loadPage(target);
      if (!page.body && page.status < 400) throw new Error(`That address isn't a web page (${page.contentType || "unknown type"}).`);
      setFetchedInput({
        url: page.finalUrl,
        html: page.body,
        status: page.status,
        hops: page.hops,
        headers: page.headers,
        robotsTxt: robots && robots.status === 200 ? robots.text : null,
        truncated: page.truncated,
        ms: page.ms,
        requested: target,
      });
      // A link that re-runs this check. The URL goes in the #fragment, which
      // browsers never send to a server, so it stays out of request logs.
      window.history.replaceState(null, "", shareHash(target.trim()));
    } catch (e) {
      setError(e instanceof Error ? e.message : "The page couldn't be checked.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  // Opened from a shared link (#url=…): run that check.
  useEffect(() => {
    const shared = urlFromHash(window.location.hash);
    if (!shared) return;
    // The hash is outside React; reading it on mount is the only way in.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(shared);
    void run(shared);
  }, [run]);

  // "Fix in …": hand this page to the tool, so it opens with these values.
  const handTo = (slug: string) => {
    if (!input || !HANDS_OVER.has(slug)) return;
    if (slug === "canonical-generator") {
      if (input.url) stashHandoff(slug, input.url);
      return;
    }
    let origin = "";
    try {
      origin = new URL(input.url).origin;
    } catch {
      /* pasted without a URL */
    }
    stashPageFor(slug, {
      page: {
        hops: input.hops ?? [{ url: input.url, status: input.status ?? 200 }],
        finalUrl: input.url,
        status: input.status ?? 200,
        headers: input.headers ?? {},
        contentType: "text/html",
        body: input.html,
        truncated: input.truncated ?? false,
        ms: input.ms ?? 0,
      },
      robots: origin && input.robotsTxt !== undefined ? { url: `${origin}/robots.txt`, status: input.robotsTxt === null ? 404 : 200, text: input.robotsTxt ?? "" } : null,
    });
  };

  const pick = (u: string) => {
    if (mode !== "url") switchMode("url");
    setUrl(u);
    void run(u);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === "url") void run(url);
  };

  const fetched = input?.status !== undefined;

  const extraFor = (id: SectionId) => {
    if (id === "site") return site?.data ? <SiteDetails info={site.data} /> : null;
    if (id === "vitals" && live) return <VitalsPanel url={live.url} strategy={strategy} onStrategy={setStrategy} onRun={runVitals} state={vitalsState} />;
    if (id === "links" && report) {
      return (
        <>
          {sectionExtra(id, report)}
          {live && <LinksPanel state={links} onRun={runLinks} />}
        </>
      );
    }
    return report ? sectionExtra(id, report) : null;
  };
  const noteFor = (id: SectionId) => {
    if (id === "site" && siteLoading) return "Checking redirects, sitemap and llms.txt…";
    if (id === "vitals") return vitalsState?.loading ? "Measuring…" : "Not measured yet";
    return undefined;
  };

  return (
    <ToolShell tool={tool} relatedSlugs={seoData.relatedSlugs}>
      <div id="tool" className="overflow-hidden rounded-[14px] bg-canvas shadow-window-tool sm:rounded-[18px]">
        {/* input */}
        <form onSubmit={submit} className="flex flex-col gap-3 border-b border-border-subtle bg-toolbar p-4">
          <div className="flex flex-wrap items-center gap-3">
            <SeoSegmented
              label="What to check"
              value={mode}
              onChange={switchMode}
              options={[
                { id: "url", label: "Live URL" },
                { id: "paste", label: "Paste source" },
              ]}
            />
            <span className="inline-flex items-center gap-1.5 text-[12.5px] text-text-faint">
              <ShieldCheck size={14} aria-hidden className="text-success-text" />
              {mode === "url"
                ? "Our server fetches the page like a search engine would. Only the URL is sent; nothing is stored."
                : "Your HTML stays in this browser. The previews load the page's images and favicon from their own hosts."}
            </span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <label className="relative flex min-w-0 grow basis-[320px] items-center">
              <Globe size={16} aria-hidden className="pointer-events-none absolute left-3 text-text-faint" />
              <span className="sr-only">{mode === "url" ? "Page URL" : "Page URL (optional)"}</span>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={mode === "url" ? "example.com/page" : "Page URL (optional, enables canonical and hreflang checks)"}
                inputMode="url"
                autoComplete="url"
                spellCheck={false}
                className={cn(FIELD, "w-full pl-9 font-mono text-[13.5px]")}
              />
            </label>
            {mode === "url" && (
            <button
              type="submit"
              disabled={busy || !url.trim()}
              className="btn-action inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] px-5 text-[14px] font-bold disabled:cursor-default disabled:opacity-40"
            >
              {busy ? <Loader2 size={15} aria-hidden className="animate-spin" /> : <ScanSearch size={15} aria-hidden />}
              {busy ? "Checking…" : "Check page"}
            </button>
            )}
          </div>
          {mode === "paste" && (
            <textarea
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Paste the page's HTML — View Source (Ctrl+U / ⌥⌘U), select all, copy."
              aria-label="Page source"
              spellCheck={false}
              className={cn(FIELD, "min-h-[140px] resize-y py-2.5 font-mono text-code leading-[1.6]")}
            />
          )}
        </form>

        <div className="p-4">
          {error && (
            <div role="alert" className="mb-4 rounded-[10px] border border-[rgba(224,121,95,.3)] bg-[rgba(224,121,95,.1)] px-3.5 py-2.5 text-[13.5px] text-[#f0a892]">
              {error}
            </div>
          )}

          {!report && !busy && mode === "url" && <EmptyState examples={EXAMPLES} recent={recent} onPick={pick} now={recentNow(recentRaw)} />}
          {!report && !busy && mode === "paste" && (
            <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 text-center">
              <ScanSearch size={30} aria-hidden className="text-cat-teal" />
              <p className="m-0 max-w-[460px] text-[15px] text-text-tertiary">Paste a page&apos;s HTML to check it.</p>
            </div>
          )}

          {busy && !report && (
            <div role="status" className="flex min-h-[280px] flex-col items-center justify-center gap-2 text-[14px] text-text-tertiary">
              <span className="inline-flex items-center gap-2.5">
                <Loader2 size={18} aria-hidden className="animate-spin" /> Fetching the page and its robots.txt…
              </span>
              <span className="font-mono text-[12.5px] text-text-faint">
                {elapsed.toFixed(1)} s{elapsed > 5 ? " · slow sites can take up to 10 s" : ""}
              </span>
            </div>
          )}

          {report && score && (
            <div className={cn("flex flex-col gap-4 transition-opacity", busy && "opacity-50")}>
              <SummaryCard
                score={score}
                indexable={report.indexable}
                blockers={report.blockers}
                url={input?.url ?? ""}
                meta={fetched && input?.ms !== undefined ? ` · ${input.status} · ${input.ms} ms` : ""}
                counts={counts}
                pending={pending}
                busy={busy}
                onRecheck={fetched && input?.requested ? () => void run(input.requested ?? "") : undefined}
                shareUrl={fetched && input?.requested ? `${window.location.origin}${window.location.pathname}${shareHash(input.requested)}` : undefined}
                markdown={() =>
                  reportMarkdown({
                    url: input?.url ?? "",
                    score,
                    indexable: report.indexable,
                    blockers: report.blockers,
                    sections: sections.map((x) => ({ id: x.id, title: x.title, checks: x.checks })),
                    ctx,
                    date: new Date().toISOString().slice(0, 10),
                  })
                }
              />

              <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
                {/* Issues first on phones; previews beside them on wide screens. */}
                <div className="order-1 flex min-w-0 flex-col gap-3 lg:order-2">
                  <FixFirst items={fixFirst} onJump={jump} titleOf={(id) => sections.find((x) => x.id === id)?.title ?? ""} />
                  {[...sections]
                    .map((x, i) => ({ x, i }))
                    .sort((a, b) => severity(a.x.checks) - severity(b.x.checks) || a.i - b.i)
                    .map(({ x }) => {
                      const view: SectionView = { id: x.id, title: x.title, checks: x.checks, fix: FIX[x.id], extra: extraFor(x.id), note: noteFor(x.id) };
                      return (
                        <SectionCard
                          key={x.id}
                          view={view}
                          ctx={ctx}
                          open={isOpen(x.id, x.checks)}
                          onToggle={() => setOpen(x.id, !isOpen(x.id, x.checks))}
                          openRow={openRow?.section === x.id ? openRow.index : null}
                          onFix={handTo}
                          onToggleRow={(index) => setOpenRow((o) => (o?.section === x.id && o.index === index ? null : { section: x.id, index }))}
                        />
                      );
                    })}
                </div>

                <div className="order-2 flex min-w-0 flex-col gap-4 lg:sticky lg:top-4 lg:order-1">
                  <section aria-label="Google result preview" className="flex flex-col gap-2.5 rounded-xl border border-white/8 bg-[#141413] py-3.5">
                    <span className="px-3.5 text-[13px] font-bold">In Google</span>
                    <div className="overflow-x-auto px-3.5">
                      <SeoSerpCard {...report.serp} icon={favicon} noUrl={!input?.url} />
                    </div>
                  </section>
                  <section aria-label="Share preview" className="flex flex-col rounded-xl border border-white/8 bg-[#141413] pt-3.5 pb-3.5">
                    <span className="px-3.5 text-[13px] font-bold">When shared</span>
                    <SeoSocialCards
                      imgLabel={current?.state === "ok" ? `og:image · ${current.w}×${current.h}` : "og:image"}
                      domain={report.social.domain || "your-site.com · no URL given"}
                      title={report.social.title || "No title"}
                      titleShort={report.social.title || "No title"}
                      desc={report.social.desc || "No description"}
                      image={image || undefined}
                      large={report.social.large}
                      status={current ? current.state : "none"}
                      onProbe={(src, p) => setProbe((old) => (old?.src === src && JSON.stringify(old.probe) === JSON.stringify(p) ? old : { src, probe: p }))}
                    />
                  </section>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <ToolContent {...seoData} />
    </ToolShell>
  );
}
