/**
 * SEO checker, phase 2: checks read from the HTML and headers the checker
 * already has — no extra requests. Content, links, images, speed basics,
 * security, AI crawlers and required structured-data fields. Pure: no
 * React, no DOM.
 */

import { parseRobotsTxt, testPath } from "../robots-txt-generator/robots-txt-generator.lib";
import { metaContent } from "../seo-shared/page-meta.lib";
import { decodeEntities, findTags, notChecked, stripInertHtml, type Check, type CheckLevel } from "../seo-shared/seo.lib";

export interface Heading {
  level: number;
  text: string;
}

export interface LinkInfo {
  href: string;
  text: string;
  internal: boolean;
  nofollow: boolean;
}

export interface AiBot {
  name: string;
  /** "search": answers questions with links to you; "training": collects text for models. */
  kind: "search" | "training";
  owner: string;
  allowed: boolean;
}

export interface MoreSection {
  id: "content" | "links" | "images" | "speed" | "security" | "ai";
  title: string;
  checks: Check[];
}

export interface MoreReport {
  sections: MoreSection[];
  /** Checks to add to existing sections. */
  dataChecks: Check[];
  basicsChecks: Check[];
  words: number;
  outline: Heading[];
  links: LinkInfo[];
  /** src of images with no alt attribute. */
  noAlt: string[];
  /** Render-blocking scripts and stylesheets in <head>. */
  blocking: string[];
  /** http:// resources on an https page. */
  mixed: string[];
  ai: AiBot[] | null;
}

export interface MoreInput {
  html: string;
  /** The page's URL, null when unknown (pasted without one). */
  page: URL | null;
  fetched: boolean;
  headers?: Record<string, string>;
  ms?: number;
  robotsTxt?: string | null;
}

/* ------------------------------------------------------------- helpers */

const ATTR_RE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

function attrsOf(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const a of s.matchAll(ATTR_RE)) {
    const k = a[1].toLowerCase();
    if (!(k in out)) out[k] = decodeEntities(a[2] ?? a[3] ?? a[4] ?? "");
  }
  return out;
}

const textOf = (inner: string) =>
  decodeEntities(inner.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/** The text a reader sees in <body>: no scripts, styles, noscript or tags. */
export function visibleText(html: string): string {
  const src = stripInertHtml(html);
  const body = /<body\b[^>]*>([\s\S]*?)(?:<\/body>|$)/i.exec(src)?.[1] ?? src.replace(/<head\b[\s\S]*?<\/head>/i, "");
  return textOf(body.replace(/<(noscript|svg)\b[\s\S]*?<\/\1\s*>/gi, " "));
}

export const countWords = (text: string) => (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;

const sameSite = (a: string, b: string) => a.replace(/^www\./, "") === b.replace(/^www\./, "");

const kb = (n: number) => (n < 1024 ? `${n} bytes` : `${Math.round(n / 1024)} KB`);

const GENERIC_ANCHOR = new Set(["click here", "here", "read more", "learn more", "more", "link", "this", "this page", "click", "go", "details", "continue"]);

/** AI crawlers worth knowing about; "search" ones send visitors back, "training" ones don't. */
export const AI_BOTS: readonly Omit<AiBot, "allowed">[] = [
  { name: "OAI-SearchBot", kind: "search", owner: "ChatGPT search" },
  { name: "ChatGPT-User", kind: "search", owner: "ChatGPT, on a user's request" },
  { name: "PerplexityBot", kind: "search", owner: "Perplexity" },
  { name: "Claude-SearchBot", kind: "search", owner: "Claude search" },
  { name: "GPTBot", kind: "training", owner: "OpenAI" },
  { name: "ClaudeBot", kind: "training", owner: "Anthropic" },
  { name: "Google-Extended", kind: "training", owner: "Google Gemini" },
  { name: "Applebot-Extended", kind: "training", owner: "Apple" },
  { name: "CCBot", kind: "training", owner: "Common Crawl" },
];

/**
 * Google's required properties for the rich results each type can earn.
 * `oneOf`: at least one of these must be present.
 */
const LD_REQUIRED: Record<string, { all?: string[]; oneOf?: string[] }> = {
  Product: { all: ["name"], oneOf: ["offers", "review", "aggregateRating"] },
  SoftwareApplication: { all: ["name"], oneOf: ["offers", "aggregateRating", "review"] },
  Recipe: { all: ["name", "image"] },
  Event: { all: ["name", "startDate", "location"] },
  LocalBusiness: { all: ["name", "address"] },
  FAQPage: { all: ["mainEntity"] },
  BreadcrumbList: { all: ["itemListElement"] },
  VideoObject: { all: ["name", "thumbnailUrl", "uploadDate"] },
  JobPosting: { all: ["title", "description", "datePosted", "hiringOrganization"] },
  Article: { all: ["headline"] },
  NewsArticle: { all: ["headline"] },
  BlogPosting: { all: ["headline"] },
};

/** Every typed node in a JSON-LD document (top level and @graph). */
function ldNodes(data: unknown): object[] {
  const out: object[] = [];
  const visit = (v: unknown, depth: number) => {
    if (depth > 3 || !v || typeof v !== "object") return;
    if (Array.isArray(v)) {
      for (const x of v) visit(x, depth + 1);
      return;
    }
    if ("@type" in v) out.push(v);
    if ("@graph" in v) visit(Reflect.get(v, "@graph"), depth + 1);
  };
  visit(data, 0);
  return out;
}

const present = (v: unknown) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0);

/** Missing required properties, one check per node that lacks any. */
export function ldRequiredChecks(blocks: readonly string[]): Check[] {
  const out: Check[] = [];
  for (const text of blocks) {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      continue; // reported as invalid JSON elsewhere
    }
    for (const node of ldNodes(data)) {
      const raw: unknown = Reflect.get(node, "@type");
      const types = (Array.isArray(raw) ? raw : [raw]).filter((t): t is string => typeof t === "string");
      for (const t of types) {
        const req = LD_REQUIRED[t];
        if (!req) continue;
        const missing = (req.all ?? []).filter((k) => !present(Reflect.get(node, k)));
        const oneOfMissing = req.oneOf && !req.oneOf.some((k) => present(Reflect.get(node, k)));
        if (!missing.length && !oneOfMissing) {
          out.push({ level: "ok", text: `${t} has the properties Google requires.` });
          continue;
        }
        const parts = [...missing];
        if (oneOfMissing && req.oneOf) parts.push(req.oneOf.join(", ").replace(/, ([^,]*)$/, " or $1"));
        out.push({ level: "warn", text: `${t} is missing ${parts.join(" and ")}, which Google requires for its rich result.` });
      }
    }
  }
  return out;
}

/* --------------------------------------------------------------- audit */

export function moreChecks(p: MoreInput): MoreReport {
  const { html, page, fetched } = p;
  const inert = stripInertHtml(html);
  const head = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(inert)?.[1] ?? "";
  const mk = (id: MoreSection["id"], title: string) => {
    const s: MoreSection = { id, title, checks: [] };
    return { s, chk: (level: CheckLevel, text: string) => s.checks.push({ level, text }) };
  };

  /* Content */
  const content = mk("content", "Content");
  const text = visibleText(html);
  const words = countWords(text);
  const scripts = findTags(html, "script").length;
  const outline: Heading[] = [...inert.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi)].map((m) => ({ level: Number(m[1]), text: textOf(m[2]) }));
  const h1s = outline.filter((h) => h.level === 1).length;
  if (words < 50 && scripts >= 3) {
    content.chk("warn", `Only ${words} words are in the HTML, so the content probably appears after JavaScript runs. Google renders it later; many other crawlers and AI tools never do.`);
  } else if (words < 100) {
    content.chk("warn", `The page has only ${words} words of text. Pages with this little text rarely rank for much.`);
  } else if (words < 300) {
    content.chk("info", `${words} words. Fine for a tool, product or landing page; articles usually need more to rank.`);
  } else content.chk("ok", `${words.toLocaleString("en")} words of text.`);
  if (h1s === 0) content.chk("warn", "No <h1> heading. One clear main heading helps readers and search engines.");
  else if (h1s > 1) content.chk("info", `${h1s} <h1> headings. That's allowed, but one main heading is clearer.`);
  const empties = outline.filter((h) => !h.text).length;
  if (empties) content.chk("warn", `${empties} heading${empties === 1 ? " is" : "s are"} empty. Screen readers announce them as blank headings.`);
  const skips = outline.filter((h, i) => i > 0 && h.level > outline[i - 1].level + 1).length;
  if (skips) content.chk("info", `Heading levels skip ${skips} time${skips === 1 ? "" : "s"} (for example h2 → h4). A tidy outline is easier to scan.`);
  if (outline.length && !empties && h1s === 1 && words >= 100) content.chk("ok", `${outline.length} heading${outline.length === 1 ? "" : "s"}, one <h1>.`);

  /* Links */
  const linksSec = mk("links", "Links");
  const links: LinkInfo[] = [];
  let emptyText = 0;
  let generic = 0;
  for (const m of inert.matchAll(/<a\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/a\s*>/gi)) {
    const a = attrsOf(m[1]);
    const href = (a.href ?? "").trim();
    if (!href || href.startsWith("#") || /^(javascript|mailto|tel|sms|data):/i.test(href)) continue;
    let abs: URL | null = null;
    try {
      abs = new URL(href, page ?? "https://relative.invalid/");
    } catch {
      continue;
    }
    if (!/^https?:$/.test(abs.protocol)) continue;
    const internal = abs.hostname === "relative.invalid" || (page !== null && sameSite(abs.hostname, page.hostname));
    const imgAlt = [...m[2].matchAll(/<img\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)].map((i) => attrsOf(i[1]).alt ?? "").join(" ").trim();
    const label = textOf(m[2]) || a["aria-label"]?.trim() || a.title?.trim() || imgAlt;
    if (!label) emptyText++;
    else if (GENERIC_ANCHOR.has(label.toLowerCase().replace(/[.…→›»!]+$/u, "").trim())) generic++;
    links.push({ href: abs.hostname === "relative.invalid" ? href : abs.href, text: label, internal, nofollow: /\bnofollow\b/i.test(a.rel ?? "") });
  }
  const internalLinks = links.filter((l) => l.internal);
  const external = links.length - internalLinks.length;
  if (!links.length) linksSec.chk("warn", "The page has no links. Search engines find pages through links, and a page with none is a dead end.");
  else {
    linksSec.chk("info", `${links.length} link${links.length === 1 ? "" : "s"}: ${internalLinks.length} internal, ${external} external.`);
    if (!internalLinks.length) linksSec.chk("warn", "No links to other pages on this site. Internal links help search engines find and rank your other pages.");
    const nofollowInternal = internalLinks.filter((l) => l.nofollow).length;
    if (nofollowInternal) linksSec.chk("warn", `${nofollowInternal} internal link${nofollowInternal === 1 ? " is" : "s are"} rel="nofollow", which stops ranking flowing between your own pages.`);
    if (emptyText) linksSec.chk("warn", `${emptyText} link${emptyText === 1 ? " has" : "s have"} no text (no words, alt text or aria-label). Search engines and screen readers can't tell where they go.`);
    if (generic) linksSec.chk("info", `${generic} link${generic === 1 ? " says" : "s say"} only “click here”, “read more” or similar. Words that describe the target help readers and search engines.`);
    if (internalLinks.length && !nofollowInternal && !emptyText) linksSec.chk("ok", "Links have text and internal links pass ranking.");
  }

  /* Images */
  const imagesSec = mk("images", "Images");
  const imgs = findTags(html, "img");
  const noAlt = imgs.filter((t) => !("alt" in t.attrs)).map((t) => t.attrs.src || t.attrs["data-src"] || "(no src)");
  const noSize = imgs.filter((t) => !(t.attrs.width && t.attrs.height) && !/\b(width|height|aspect-ratio)\s*:/i.test(t.attrs.style ?? "")).length;
  if (!imgs.length) imagesSec.chk("info", "No <img> tags in the HTML.");
  else {
    if (noAlt.length) imagesSec.chk("warn", `${noAlt.length} of ${imgs.length} images have no alt attribute.`);
    if (noSize) imagesSec.chk("warn", `${noSize} of ${imgs.length} images have no width and height, so the page jumps as they load (layout shift).`);
    const lazy = imgs.filter((t) => t.attrs.loading === "lazy").length;
    if (imgs.length > 6 && !lazy) imagesSec.chk("info", `${imgs.length} images and none use loading="lazy". Lazy-loading images below the fold speeds up the first view.`);
    if (!noAlt.length && !noSize) imagesSec.chk("ok", `All ${imgs.length} image${imgs.length === 1 ? " has" : "s have"} alt text and a size.`);
  }

  /* Speed */
  const speed = mk("speed", "Speed basics");
  // A script blocks unless it's async, deferred, a module, or nomodule
  // (legacy-browser polyfills that modern browsers never fetch).
  const blockingScriptSrcs = findTags(head, "script")
    .filter((t) => t.attrs.src && !("async" in t.attrs) && !("defer" in t.attrs) && !("nomodule" in t.attrs) && t.attrs.type !== "module")
    .map((t) => t.attrs.src);
  const stylesheetHrefs = findTags(head, "link")
    .filter((t) => (t.attrs.rel ?? "").toLowerCase().split(/\s+/).includes("stylesheet") && !/^(print|not all)$/i.test(t.attrs.media ?? ""))
    .map((t) => t.attrs.href ?? "");
  const blocking = [...blockingScriptSrcs, ...stylesheetHrefs];
  const blockingScripts = blockingScriptSrcs.length;
  const stylesheets = stylesheetHrefs.length;
  if (blockingScripts) speed.chk("warn", `${blockingScripts} script${blockingScripts === 1 ? "" : "s"} in <head> ${blockingScripts === 1 ? "blocks" : "block"} rendering (no async or defer), so the page shows nothing until ${blockingScripts === 1 ? "it loads" : "they load"}.`);
  if (stylesheets > 4) speed.chk("info", `${stylesheets} stylesheets load before the page can render. Fewer, combined files show the page sooner.`);
  if (fetched) {
    const bytes = new TextEncoder().encode(html).length;
    if (bytes > 500 * 1024) speed.chk("warn", `The HTML is ${kb(bytes)}. Over 500 KB is slow on phones; move inline data and scripts into files.`);
    else speed.chk("ok", `The HTML is ${kb(bytes)}.`);
    const enc = (p.headers?.["content-encoding"] ?? "").toLowerCase();
    if (!enc && bytes > 10 * 1024) speed.chk("warn", "The HTML isn't compressed (no gzip or Brotli), so it takes longer to download.");
    else if (enc) speed.chk("ok", `The HTML is compressed (${enc}).`);
    if (p.ms !== undefined) {
      if (p.ms > 1500) speed.chk("warn", `The server took ${p.ms} ms to send the page (measured from our server). Under 600 ms feels fast.`);
      else if (p.ms > 600) speed.chk("info", `The server took ${p.ms} ms to send the page (measured from our server). Under 600 ms feels fast.`);
      else speed.chk("ok", `The server answered in ${p.ms} ms (measured from our server).`);
    }
  } else {
    speed.s.checks.push(notChecked("page size, compression and response time", "pasted source has none. Use Live URL to check them."));
  }
  if (!blockingScripts && stylesheets <= 4 && !fetched) speed.chk("ok", "No scripts block rendering.");

  /* Security */
  const security = mk("security", "Security");
  const mixed: string[] = [];
  if (page?.protocol === "https:") {
    const pick = (tag: string, attr: string) => findTags(html, tag).map((t) => t.attrs[attr] ?? "").filter((u) => /^http:\/\//i.test(u));
    mixed.push(...pick("img", "src"), ...pick("script", "src"), ...pick("iframe", "src"), ...pick("source", "src"), ...pick("video", "src"), ...pick("audio", "src"));
    mixed.push(...findTags(html, "link").filter((t) => /stylesheet|icon|preload/i.test(t.attrs.rel ?? "") && /^http:\/\//i.test(t.attrs.href ?? "")).map((t) => t.attrs.href));
    if (mixed.length) security.chk("warn", `${mixed.length} resource${mixed.length === 1 ? " loads" : "s load"} over http on this https page. Browsers block or flag them as not secure.`);
    else security.chk("ok", "Every resource loads over https.");
    if (fetched) {
      if (p.headers?.["strict-transport-security"]) security.chk("ok", "HSTS is on: browsers always use https for this site.");
      else security.chk("info", "No Strict-Transport-Security header. Adding HSTS makes browsers skip the http version entirely.");
    }
  } else if (page?.protocol === "http:") security.chk("info", "The page is on plain http (see Response), so https checks don't apply yet.");
  else security.s.checks.push(notChecked("https resources", "it needs the page URL."));

  /* AI crawlers */
  const aiSec = mk("ai", "AI crawlers");
  let ai: AiBot[] | null = null;
  if (p.robotsTxt === undefined || !page) {
    aiSec.s.checks.push(notChecked("which AI crawlers may read this page", "that needs the site's robots.txt. Use Live URL."));
  } else {
    const rules = p.robotsTxt === null ? [] : parseRobotsTxt(p.robotsTxt).rules;
    const path = page.pathname + page.search;
    ai = AI_BOTS.map((b) => ({ ...b, allowed: testPath(rules, b.name, path).allowed }));
    const blockedSearch = ai.filter((b) => b.kind === "search" && !b.allowed);
    const blockedTraining = ai.filter((b) => b.kind === "training" && !b.allowed);
    if (blockedSearch.length) {
      aiSec.chk("warn", `robots.txt blocks AI search crawlers (${blockedSearch.map((b) => b.name).join(", ")}), so AI answers can't cite or link to this page.`);
    } else aiSec.chk("ok", "AI search crawlers (ChatGPT search, Perplexity, Claude) can read this page and link to it.");
    if (blockedTraining.length) aiSec.chk("info", `Model-training crawlers blocked: ${blockedTraining.map((b) => b.name).join(", ")}. That's a choice, and doesn't affect search.`);
    else aiSec.chk("info", "Model-training crawlers (GPTBot, ClaudeBot, Google-Extended…) are allowed. Block them in robots.txt if you'd rather they didn't.");
  }

  /* Structured data: required fields */
  const ldTexts = [...html.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].trim());
  const dataChecks = ldRequiredChecks(ldTexts);

  /* Page basics: app icons */
  const basicsChecks: Check[] = [];
  const linkRels = findTags(head, "link").map((t) => (t.attrs.rel ?? "").toLowerCase());
  if (!linkRels.some((r) => r.split(/\s+/).includes("apple-touch-icon"))) basicsChecks.push({ level: "info", text: "No apple-touch-icon. iPhones use it when someone adds the site to their home screen." });
  if (!linkRels.some((r) => r.split(/\s+/).includes("manifest"))) basicsChecks.push({ level: "info", text: "No web app manifest. It sets the name, icons and colours when the site is installed." });
  if (metaContent(html, "theme-color") === null) basicsChecks.push({ level: "info", text: "No theme-color. Mobile browsers use it to colour their toolbar to match the site." });

  return {
    sections: [content.s, linksSec.s, imagesSec.s, speed.s, security.s, aiSec.s],
    dataChecks,
    basicsChecks,
    words,
    outline,
    links,
    noAlt,
    blocking,
    mixed,
    ai,
  };
}
