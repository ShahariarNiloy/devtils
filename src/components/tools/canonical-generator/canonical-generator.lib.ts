import { escapeXml, type Check } from "../seo-shared/seo.lib";

export type WwwRule = "keep" | "remove" | "add";
export type SlashRule = "keep" | "add" | "remove";
export type CanonicalFormat = "html" | "http" | "url";

export interface CanonicalOptions {
  www: WwwRule;
  slash: SlashRule;
  https: boolean;
  lower: boolean;
  index: boolean;
  track: boolean;
  allParams: boolean;
  sort: boolean;
  hash: boolean;
  /** Opt-in: also strip `ref` and the other OPT_IN_PARAMS (they sometimes change the page). */
  optIn: boolean;
  /** Collapse "//" in the path to "/". */
  slashes: boolean;
}

export type ToggleId = "https" | "lower" | "index" | "track" | "optIn" | "allParams" | "sort" | "hash" | "slashes";

export const TOGGLES: readonly { id: ToggleId; label: string }[] = [
  { id: "https", label: "Force https" },
  { id: "lower", label: "Lowercase the path" },
  { id: "index", label: "Drop index.html" },
  { id: "track", label: "Strip tracking params" },
  { id: "optIn", label: "Also strip ref" },
  { id: "allParams", label: "Strip all params" },
  { id: "sort", label: "Sort remaining params" },
  { id: "hash", label: "Remove #fragment" },
  { id: "slashes", label: "Collapse double slashes" },
];

/*
 * Safe by default: only changes that can't point the canonical at a page
 * that doesn't exist. www, the trailing slash and path case all depend on
 * how the site is set up, so they're the user's call.
 */
export const DEFAULT_OPTIONS: CanonicalOptions = {
  www: "keep",
  slash: "keep",
  https: true,
  lower: false,
  index: true,
  track: true,
  allParams: false,
  sort: true,
  hash: true,
  optIn: false,
  slashes: false,
};

export const SAMPLE_URL =
  "http://www.Example.com/Blog/Post-Title/index.html?utm_source=newsletter&page=2&gclid=abc123#comments";

export const FORMATS: readonly { id: CanonicalFormat; label: string }[] = [
  { id: "html", label: "HTML tag" },
  { id: "http", label: "HTTP header" },
  { id: "url", label: "URL only" },
];

/** Query params that only track a visit, never change the content. */
export const TRACKING_PARAMS: readonly string[] = [
  "gclid", "gbraid", "wbraid", "dclid", "fbclid", "msclkid", "yclid", "twclid", "ttclid", "igshid",
  "li_fat_id", "_ga", "_gl", "srsltid", "mc_cid", "mc_eid", "_hsenc", "_hsmi", "sessionid", "sid",
];
export const TRACKING_PARAM = new RegExp(`^(utm_\\w+|${TRACKING_PARAMS.join("|")})$`, "i");

/**
 * Usually tracking, but some sites use them to pick content (a referral
 * landing page, an affiliate's view): stripped only when the user opts in.
 */
export const OPT_IN_PARAMS: readonly string[] = ["ref"];
export const OPT_IN_PARAM = new RegExp(`^(${OPT_IN_PARAMS.join("|")})$`, "i");

export interface CanonicalResult {
  /** null when the input isn't a parseable absolute URL. */
  canonical: string | null;
  checks: Check[];
}

const NORMALISED = "Normalised the URL's form (default port, dot segments, root slash, encoding or an empty ? / #)";

/** Decoded name of a raw `k=v` query segment ("utm%5Fsource=x" → "utm_source"). */
function paramKey(seg: string): string {
  const k = seg.split("=")[0].replace(/\+/g, " ");
  try {
    return decodeURIComponent(k);
  } catch {
    return k;
  }
}

/** Raw host as typed (URL() lowercases it, which hides what changed). */
function rawHost(input: string): string {
  return /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/?#]*@)?([^/?#:]*)/i.exec(input)?.[1] ?? "";
}

export function canonicalize(input: string, o: CanonicalOptions): CanonicalResult {
  const checks: Check[] = [];
  const push = (level: Check["level"], text: string) => checks.push({ level, text });
  const raw = input.trim();
  if (!raw) return { canonical: null, checks };
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    push("err", "Enter a full URL, including https://.");
    return { canonical: null, checks };
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    push("err", "Canonical URLs must use http or https.");
    return { canonical: null, checks };
  }

  const notes: string[] = [];
  // The parser itself may rewrite the URL (default port, dot segments, a root
  // "/", percent-encoding); say so rather than calling it "already clean".
  const host = rawHost(raw);
  if (u.href !== raw.replace(host, host.toLowerCase())) notes.push(NORMALISED);
  if (o.https && u.protocol === "http:") {
    u.protocol = "https:";
    notes.push("Switched to https");
  }
  // Hostnames are case-insensitive: the URL parser always lowercases them.
  const hostHadCaps = /[A-Z]/.test(rawHost(raw));
  let pathLowered = false;
  if (o.lower) {
    const lp = u.pathname.toLowerCase();
    pathLowered = lp !== u.pathname;
    u.pathname = lp;
  }
  if (hostHadCaps && pathLowered) notes.push("Lowercased host and path");
  else if (hostHadCaps) notes.push("Lowercased host");
  else if (pathLowered) notes.push("Lowercased path");
  if (pathLowered) {
    push("warn", "Paths are case-sensitive on most servers. Check the lowercased URL actually loads before using it as the canonical.");
  }

  // Only when something domain-like remains: www.com is a domain, not a www host.
  if (o.www === "remove" && u.hostname.startsWith("www.") && u.hostname.slice(4).includes(".")) {
    u.hostname = u.hostname.slice(4);
    notes.push("Removed www");
  }
  if (o.www === "add" && !u.hostname.startsWith("www.")) {
    u.hostname = `www.${u.hostname}`;
    notes.push("Added www");
  }
  if (o.index && /\/index\.(html?|php)$/i.test(u.pathname)) {
    u.pathname = u.pathname.replace(/index\.(html?|php)$/i, "");
    notes.push("Dropped index file");
  }

  // Work on the raw `k=v` segments so kept params keep their original
  // encoding (%20 stays %20, a bare `?amp` stays bare, commas aren't escaped).
  let params = u.search
    .slice(1)
    .split("&")
    .filter((seg) => seg !== "");
  if (o.allParams) {
    if (params.length) notes.push(`Removed all ${params.length} ${params.length === 1 ? "param" : "params"}`);
    params = [];
  } else if (o.track || o.optIn) {
    const strip = (seg: string) => (o.track && TRACKING_PARAM.test(paramKey(seg))) || (o.optIn && OPT_IN_PARAM.test(paramKey(seg)));
    const dropped = params.filter(strip);
    if (dropped.length) {
      notes.push(`Removed ${dropped.map(paramKey).join(", ")}`);
      params = params.filter((seg) => !strip(seg));
    }
  }
  const keptOptIn = params.filter((seg) => OPT_IN_PARAM.test(paramKey(seg))).map(paramKey);
  if (keptOptIn.length) {
    push("info", `Kept ${keptOptIn.join(", ")}: often tracking, but some sites use it to pick content. Turn on "Also strip ref" if it doesn't change the page.`);
  }
  if (o.sort && params.length > 1) {
    const sorted = params
      .map((seg, i) => ({ seg, key: paramKey(seg), i }))
      .sort((a, b) => {
        if (a.key !== b.key) return a.key < b.key ? -1 : 1;
        return a.i - b.i;
      })
      .map((x) => x.seg);
    if (sorted.some((p, i) => p !== params[i])) notes.push("Sorted params");
    params = sorted;
  }
  u.search = params.length ? `?${params.join("&")}` : "";

  if (/\/\/+/.test(u.pathname)) {
    if (o.slashes) {
      u.pathname = u.pathname.replace(/\/{2,}/g, "/");
      notes.push("Collapsed double slashes in the path");
    } else {
      push("warn", `The path has a doubled slash (${u.pathname}). Most servers treat /a//b as a different URL from /a/b: turn on "Collapse double slashes" if /a/b is the real page.`);
    }
  }
  const path = u.pathname;
  const isFile = /\.[a-z0-9]{2,5}$/i.test(path);
  if (o.slash === "add" && !path.endsWith("/") && !isFile) {
    u.pathname = `${path}/`;
    notes.push("Added trailing slash");
  }
  if (o.slash === "remove" && /.\/$/.test(path)) {
    u.pathname = path.replace(/\/+$/, "");
    notes.push("Removed trailing slash");
  }
  if (o.hash && u.hash) {
    u.hash = "";
    notes.push("Removed fragment");
  }
  if (u.username || u.password) push("warn", "The URL contains a username or password. Canonicals should never include credentials.");

  // `u.hash = ""` can leave a bare "#" in some engines; strip it.
  const canonical = u.href.replace(/#$/, "");
  notes.forEach((n) => push("ok", n));
  if (!notes.length) push("ok", canonical === raw ? "Already clean — nothing to change." : NORMALISED);
  if (params.length) {
    push("info", `Kept ${params.length} ${params.length === 1 ? "param" : "params"}. Only keep ones that change the content, like ?page=2.`);
  }
  if (!o.hash && u.hash) push("warn", "Search engines ignore #fragments; a canonical with one points at the same page without it.");
  push("info", "Use the same canonical on every duplicate, and make sure this URL returns 200 and isn't blocked in robots.txt.");
  return { canonical, checks };
}

export function formatCanonical(url: string, f: CanonicalFormat): string {
  if (f === "html") return `<link rel="canonical" href="${escapeXml(url)}" />`;
  if (f === "http") return `Link: <${url}>; rel="canonical"`;
  return url;
}
