import {
  checkLangCode,
  escapeXml,
  findTags,
  hasProblems,
  isAbsUrl,
  notChecked,
  sameUrl,
  stripInertHtml,
  type Check,
  type Omitted,
} from "../seo-shared/seo.lib";

export const SAMPLE_PAGE = "https://example.com/de/";
export const SAMPLE_HTML = `<head>
  <title>Preise</title>
  <link rel="canonical" href="https://example.com/de/" />
  <link rel="alternate" hreflang="en" href="https://example.com/" />
  <link rel="alternate" hreflang="en-UK" href="https://example.com/uk/" />
  <link rel="alternate" hreflang="fr" href="/fr/" />
  <link rel="alternate" hreflang="x-default" href="https://example.com/" />
</head>`;

export interface AltTag {
  lang: string;
  url: string;
  /** Found after <body>, where browsers and search engines ignore it. */
  inBody?: boolean;
}

export interface ParsedHead {
  tags: AltTag[];
  canonical: string | null;
  /** A robots meta tag (name="robots" or "googlebot") says noindex. */
  noindex: boolean;
}

/** Read `<link rel="alternate" hreflang>`, `<link rel="canonical">` and robots noindex from pasted HTML. */
export function parseHead(html: string): ParsedHead {
  const tags: AltTag[] = [];
  let canonical: string | null = null;
  // Split at <body so link tags after it can be flagged (inert HTML removed first).
  const src = stripInertHtml(html);
  const bodyAt = src.search(/<body\b/i);
  const parts: [string, boolean][] = bodyAt < 0 ? [[src, false]] : [[src.slice(0, bodyAt), false], [src.slice(bodyAt), true]];
  for (const [part, inBody] of parts) {
    for (const t of findTags(part, "link")) {
      const rel = (t.attrs.rel ?? "").toLowerCase().split(/\s+/);
      if (rel.includes("alternate") && "hreflang" in t.attrs) {
        tags.push({ lang: t.attrs.hreflang.trim(), url: (t.attrs.href ?? "").trim(), ...(inBody ? { inBody } : {}) });
      }
      if (rel.includes("canonical") && canonical === null) canonical = (t.attrs.href ?? "").trim();
    }
  }
  const noindex = findTags(src, "meta").some(
    (t) => /^(robots|googlebot)$/i.test(t.attrs.name ?? "") && /\bnoindex\b/i.test(t.attrs.content ?? ""),
  );
  return { tags, canonical, noindex };
}

/** Same URL apart from one trailing slash on the path (/de vs /de/). */
export function differsBySlash(a: string, b: string): boolean {
  try {
    const x = new URL(a);
    const y = new URL(b);
    if (x.origin !== y.origin || x.search !== y.search) return false;
    const p = x.pathname;
    const q = y.pathname;
    return p !== q && (p === `${q}/` || q === `${p}/`);
  } catch {
    return false;
  }
}

export interface AuditRow {
  level: "err" | "warn" | "ok";
  a: string;
  b: string;
  note: string;
}

export interface Audit {
  checks: Check[];
  rows: AuditRow[];
  corrected: string;
  /** Tags left out of the corrected set (rule A1). */
  omitted: Omitted[];
  tagCount: number;
  /** Nothing to audit yet (rule A5). */
  empty: boolean;
}

export function auditHreflang(page: string, html: string): Audit {
  const pageUrl = page.trim();
  const { tags, canonical, noindex } = parseHead(html);
  if (!pageUrl && !html.trim()) return { checks: [], rows: [], corrected: "", omitted: [], tagCount: 0, empty: true };
  const checks: Check[] = [];
  const push = (level: Check["level"], text: string) => checks.push({ level, text });
  const rows: AuditRow[] = [];
  const seenLang = new Set<string>();
  const urlOwner = new Map<string, string>();

  for (const t of tags) {
    const errs: string[] = [];
    const warns: string[] = [];
    const c = checkLangCode(t.lang);
    if (!c.ok) errs.push(c.msg ?? "Invalid code.");
    else if (c.warn) warns.push(c.warn);
    if (!isAbsUrl(t.url)) {
      errs.push(
        /^[a-z][a-z0-9+.-]*:/i.test(t.url)
          ? "Not a valid absolute URL — use https://host/path with no spaces."
          : "Relative URL — use an absolute https:// URL.",
      );
    } else if (/^http:/i.test(t.url)) warns.push("Uses http. That's allowed, but link to the https version if the site has one.");
    const key = t.lang.toLowerCase();
    const isX = key === "x-default";
    if (seenLang.has(key)) errs.push("Duplicate hreflang value.");
    seenLang.add(key);
    const owner = urlOwner.get(t.url);
    // Several regions of one language sharing a page (es-AR, es-PE → /la/) is
    // normal; two different languages on one URL usually means a copy-paste slip.
    const base = (l: string) => l.toLowerCase().split("-")[0];
    if (owner && !isX && owner.toLowerCase() !== "x-default" && base(owner) !== base(t.lang)) {
      warns.push(`Same URL as “${owner}”, a different language. Each language needs its own page.`);
    }
    if (!owner) urlOwner.set(t.url, t.lang);
    if (t.inBody) errs.push("Found inside <body>. Hreflang links only count in the <head>; move it there.");

    const level: AuditRow["level"] = errs.length ? "err" : warns.length ? "warn" : "ok";
    rows.push({ level, a: t.lang || "(empty)", b: t.url || "(empty)", note: [...errs, ...warns].join(" ") || "OK" });
    errs.forEach((x) => push("err", `${t.lang}: ${x}`));
    warns.forEach((x) => push("warn", `${t.lang}: ${x}`));
  }

  if (noindex && tags.length) {
    push("err", "This page has <meta name=\"robots\" content=\"noindex\">. Search engines ignore hreflang on pages they don't index: remove noindex or the hreflang tags.");
  }
  if (!tags.length) {
    if (html.trim()) push("err", 'No <link rel="alternate" hreflang> tags found.');
    else push("info", "Paste the page's <head> to check its hreflang tags.");
  } else {
    if (!seenLang.has("x-default")) push("warn", "No x-default tag.");
    if (pageUrl) {
      if (!tags.some((t) => sameUrl(t.url, pageUrl))) {
        const near = tags.find((t) => differsBySlash(t.url, pageUrl));
        if (near) {
          push("err", `The “${near.lang}” tag points to ${near.url}, but this page is ${pageUrl}: they differ only by a trailing slash, so they're different URLs. Use the page's exact URL.`);
        } else {
          push("err", `Missing self-reference: none of the tags point to this page (${pageUrl}). Each page must list itself.`);
        }
      }
      if (canonical && !sameUrl(resolveUrl(canonical, pageUrl), pageUrl)) {
        push("err", `The canonical tag points to ${canonical}. Search engines ignore hreflang on non-canonical pages.`);
      }
    } else {
      checks.push(notChecked("self-reference and canonical", "add this page's URL above."));
    }
    checks.push(notChecked("return links", "they need every listed page's <head>; paste each one here in turn."));
    if (!hasProblems(checks)) push("ok", `${tags.length} hreflang tags, all valid.`);
  }

  const fixed = correctedTags(tags, pageUrl);
  return { checks, rows, corrected: fixed.text, omitted: fixed.omitted, tagCount: tags.length, empty: false };
}

/** Resolve a possibly relative href against the page URL (as browsers do). */
function resolveUrl(href: string, base: string): string {
  try {
    return new URL(href, base).href;
  } catch {
    return href;
  }
}

/**
 * A fixed set: normalised codes, https, absolute URLs. Invalid tags are left
 * out (rule A1). Duplicates are not resolved silently: every tag for that
 * code is left out and a comment names them. A missing self-reference gets
 * a comment asking for it — the page's language is never guessed.
 */
export function correctedTags(tags: readonly AltTag[], page: string): { text: string; omitted: Omitted[] } {
  const out: string[] = [];
  const omitted: Omitted[] = [];
  const fixedUrls: string[] = [];
  const byLang = new Map<string, AltTag[]>();
  for (const t of tags) {
    const c = checkLangCode(t.lang);
    const key = (c.ok && c.fixed ? c.fixed : t.lang).toLowerCase();
    byLang.set(key, [...(byLang.get(key) ?? []), t]);
  }
  for (const t of tags) {
    const c = checkLangCode(t.lang);
    if (!c.ok || !c.fixed) {
      omitted.push({ what: `hreflang “${t.lang || "(empty)"}”`, why: c.fixed ? `not a valid code (did you mean ${c.fixed}?)` : "not a valid language code" });
      continue;
    }
    const lang = c.fixed;
    const group = byLang.get(lang.toLowerCase()) ?? [];
    if (group.length > 1) {
      if (group[0] === t) {
        out.push(`<!-- duplicate hreflang “${lang}”: ${group.map((g) => g.url || "(empty)").join(" and ")} — keep the right one and add it back -->`);
        omitted.push({ what: `hreflang “${lang}” (${group.length} tags)`, why: "listed more than once; pick the right URL" });
      }
      continue;
    }
    let url = t.url.replace(/^http:/i, "https:");
    if (!isAbsUrl(url) && page && isAbsUrl(page)) {
      try {
        url = new URL(url, page).href.replace(/^http:/i, "https:");
      } catch {
        /* checked below */
      }
    }
    if (!isAbsUrl(url)) {
      omitted.push({ what: `hreflang “${lang}”`, why: page ? "the URL isn't valid" : "relative URL; add this page's URL to resolve it" });
      continue;
    }
    fixedUrls.push(url);
    out.push(`<link rel="alternate" hreflang="${escapeXml(lang)}" href="${escapeXml(url)}" />`);
  }
  if (page && isAbsUrl(page) && tags.length && !fixedUrls.some((u) => sameUrl(u, page))) {
    out.push(`<!-- add this page's own tag: <link rel="alternate" hreflang="(its language code)" href="${escapeXml(page)}" /> -->`);
  }
  return { text: out.length ? out.join("\n") : "", omitted };
}
