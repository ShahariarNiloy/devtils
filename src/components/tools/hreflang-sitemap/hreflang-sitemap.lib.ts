import { checkLangCode, escapeXml, hasProblems, parseTable, urlProblem, type Check, type Omitted } from "../seo-shared/seo.lib";

export const SAMPLE_CSV = `en,de,fr
https://example.com/,https://example.com/de/,https://example.com/fr/
https://example.com/pricing,https://example.com/de/preise,https://example.com/fr/tarifs
https://example.com/blog,https://example.com/de/blog,`;

export interface SitemapOptions {
  lastmod: boolean;
  /** Also emit x-default pointing at the first column's URL. */
  firstIsXDefault: boolean;
  /** YYYY-MM-DD, supplied by the caller (keeps this module pure); "" skips lastmod. */
  today: string;
}

export interface SitemapResult {
  xml: string;
  checks: Check[];
  urlCount: number;
  /** Invalid columns and cells left out of the XML (rule A1). */
  omitted: Omitted[];
  /** Nothing pasted yet (rule A5). */
  empty: boolean;
}

/** Off by default: one date for every page isn't a real lastmod (D1). */
export const DEFAULT_LASTMOD = false;

export const MAX_URLS = 50_000;
export const MAX_BYTES = 50 * 1024 * 1024;

export function buildHreflangSitemap(raw: string, opts: SitemapOptions): SitemapResult {
  const checks: Check[] = [];
  const push = (level: Check["level"], text: string) => checks.push({ level, text });
  const omitted: Omitted[] = [];
  if (!raw.trim()) return { xml: "", checks, urlCount: 0, omitted, empty: true };
  const table = parseTable(raw);
  const heads = table.shift() ?? [];
  const pages = table;

  // Columns whose code is missing or invalid are left out of the XML, as in
  // the hreflang generator: the code is never rewritten (en-UK stays out, not en-GB).
  const seenHead = new Set<string>();
  const goodCol = heads.map((h, i) => {
    const c = checkLangCode(h);
    if (!h) push("err", `Column ${i + 1} has no locale code in the header row.`);
    else if (!c.ok) push("err", `Column “${h}”: ${c.msg ?? "invalid code."}`);
    else if (c.warn) push("warn", `Column “${h}”: ${c.warn}`);
    const dup = !!h && seenHead.has(h.toLowerCase());
    if (dup) push("err", `Column “${h}” appears twice. Each locale needs one column.`);
    seenHead.add(h.toLowerCase());
    const ok = !!h && c.ok && !dup;
    if (!ok) omitted.push({ what: `Column ${i + 1} (${h || "no code"})`, why: !h ? "no locale code" : dup ? "a second column for the same code" : "not a valid language code" });
    return ok;
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ];
  let count = 0;
  /** Each <loc> may appear once in a sitemap: URL → where it was first listed. */
  const seenLoc = new Map<string, string>();
  pages.forEach((r, ri) => {
    if (r.length > heads.length) push("warn", `Row ${ri + 1} has more cells than there are locale columns; the extra cells are ignored.`);
    const alts: { lang: string; url: string }[] = [];
    heads.forEach((h, i) => {
      const url = (r[i] ?? "").trim();
      if (!url || !goodCol[i]) return;
      const problem = urlProblem(url);
      if (problem) {
        push("err", `Row ${ri + 1}, ${h}: “${url}”: ${problem}.`);
        omitted.push({ what: `Row ${ri + 1}, ${h}`, why: problem });
        return;
      }
      alts.push({ lang: h.trim().toLowerCase() === "x-default" ? "x-default" : h.trim(), url });
    });
    if (alts.length < 2) push("warn", `Row ${ri + 1} has only one version, so it needs no alternates.`);
    const first = (r[0] ?? "").trim();
    if (opts.firstIsXDefault && first && !urlProblem(first) && !alts.some((a) => a.lang === "x-default")) {
      alts.push({ lang: "x-default", url: first });
    }
    for (const a of alts) {
      if (a.lang === "x-default") continue;
      const prior = seenLoc.get(a.url);
      if (prior) {
        push("err", `Row ${ri + 1}, ${a.lang}: “${a.url}” is already listed (${prior}). Each page URL can appear once, so it's left out.`);
        continue;
      }
      seenLoc.set(a.url, `row ${ri + 1}, ${a.lang}`);
      count++;
      // Past the protocol's limit the file can't be used anyway; keep counting
      // but stop building XML (10,000 pages × 50 locales would be gigabytes).
      if (count > MAX_URLS) continue;
      xml.push("  <url>", `    <loc>${escapeXml(a.url)}</loc>`);
      if (opts.lastmod && opts.today) xml.push(`    <lastmod>${opts.today}</lastmod>`);
      for (const b of alts) {
        xml.push(`    <xhtml:link rel="alternate" hreflang="${escapeXml(b.lang)}" href="${escapeXml(b.url)}" />`);
      }
      xml.push("  </url>");
    }
  });
  xml.push("</urlset>");

  if (opts.lastmod) {
    push("info", "lastmod is set to today for every page. Only keep it if that is each page's real last-modified date; a date that changes on every build teaches search engines to ignore it.");
  }
  if (!heads.length) push("err", "Paste a header row of locale codes, then one row of URLs per page.");
  else if (!pages.length) push("warn", "Only a header row so far. Add one row of URLs per page below it.");
  else {
    push(
      "info",
      `${count} <url> ${count === 1 ? "entry" : "entries"} for ${pages.length} ${pages.length === 1 ? "page" : "pages"} in ${heads.length} ${heads.length === 1 ? "locale" : "locales"}. Each version lists every alternate, including itself.`,
    );
  }
  if (count > MAX_URLS) push("err", `${count.toLocaleString("en-US")} URLs is over the 50,000 limit. The output below stops at the first 50,000; split the rest into more sitemaps with a sitemap index.`);
  const out = heads.length ? xml.join("\n") : "";
  if (new TextEncoder().encode(out).length > MAX_BYTES) push("err", "Over 50 MB uncompressed. Split into several sitemaps with a sitemap index.");
  if (heads.length && !hasProblems(checks)) push("ok", "Ready to upload. Reference it from robots.txt or Search Console.");

  return { xml: out, checks, urlCount: count, omitted, empty: false };
}
