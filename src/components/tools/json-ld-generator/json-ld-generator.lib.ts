/**
 * JSON-LD generator — pure logic (no React, no DOM).
 *
 * Builds schema.org markup for ten types from form values, checks the
 * properties search engines require or recommend, and wraps the result in a
 * <script type="application/ld+json"> block that's safe to paste into HTML.
 * Invalid values (a relative URL, a date that isn't ISO 8601, a price with a
 * symbol) are left out of the output and listed instead (rule A1).
 */

import { isAbsUrl, isRealDate, type Check, type CheckLevel, type Omitted } from "@/components/tools/seo-shared/seo.lib";

export type LdType =
  | "Article"
  | "Product"
  | "Organization"
  | "WebSite"
  | "Person"
  | "LocalBusiness"
  | "SoftwareApplication"
  | "Event"
  | "FAQPage"
  | "BreadcrumbList";

export const LD_TYPES: readonly { id: LdType; label: string }[] = [
  { id: "Article", label: "Article" },
  { id: "Product", label: "Product" },
  { id: "Organization", label: "Organization" },
  { id: "WebSite", label: "WebSite" },
  { id: "Person", label: "Person" },
  { id: "LocalBusiness", label: "Local business" },
  { id: "SoftwareApplication", label: "Software" },
  { id: "Event", label: "Event" },
  { id: "FAQPage", label: "FAQ" },
  { id: "BreadcrumbList", label: "Breadcrumbs" },
];

export type ArticleKind = "Article" | "BlogPosting" | "NewsArticle";
export const ARTICLE_KINDS: readonly { value: ArticleKind; label: string }[] = [
  { value: "Article", label: "Article" },
  { value: "BlogPosting", label: "BlogPosting" },
  { value: "NewsArticle", label: "NewsArticle" },
];

/** Active ISO 4217 currency codes. No default: the user picks one (J1). */
const ISO_4217 =
  "AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XOF XPF YER ZAR ZMW ZWG".split(" ");

export const CURRENCIES: readonly { value: string; label: string }[] = [
  { value: "", label: "Choose a currency" },
  ...ISO_4217.map((c) => ({ value: c, label: c })),
];

export type Availability = "" | "InStock" | "OutOfStock" | "PreOrder" | "Discontinued";

export const AVAILABILITY: readonly { value: Availability; label: string }[] = [
  { value: "", label: "Choose availability" },
  { value: "InStock", label: "In stock" },
  { value: "OutOfStock", label: "Out of stock" },
  { value: "PreOrder", label: "Pre-order" },
  { value: "Discontinued", label: "Discontinued" },
];

export type EventMode = "Offline" | "Online" | "Mixed";
export const EVENT_MODES: readonly { value: EventMode; label: string }[] = [
  { value: "Offline", label: "In person" },
  { value: "Online", label: "Online" },
  { value: "Mixed", label: "Both" },
];

export interface FaqRow {
  q: string;
  a: string;
}

export interface CrumbRow {
  name: string;
  url: string;
}

export interface LdFields {
  article: {
    kind: ArticleKind;
    headline: string;
    description: string;
    image: string;
    author: string;
    authorUrl: string;
    date: string;
    modified: string;
    publisher: string;
    pageUrl: string;
  };
  product: {
    name: string;
    image: string;
    desc: string;
    brand: string;
    sku: string;
    price: string;
    currency: string;
    availability: Availability;
    offerUrl: string;
  };
  org: { name: string; url: string; logo: string; sameAs: string };
  website: { name: string; url: string; search: string };
  person: { name: string; url: string; image: string; jobTitle: string; sameAs: string };
  business: {
    name: string;
    url: string;
    image: string;
    phone: string;
    street: string;
    city: string;
    region: string;
    postal: string;
    country: string;
    priceRange: string;
  };
  software: { name: string; url: string; os: string; category: string; price: string; currency: string };
  event: {
    name: string;
    start: string;
    end: string;
    mode: EventMode;
    place: string;
    address: string;
    onlineUrl: string;
    url: string;
    desc: string;
  };
  faq: FaqRow[];
  crumbs: CrumbRow[];
}

const EMPTY: Omit<LdFields, "faq" | "crumbs"> = {
  article: { kind: "Article", headline: "", description: "", image: "", author: "", authorUrl: "", date: "", modified: "", publisher: "", pageUrl: "" },
  product: { name: "", image: "", desc: "", brand: "", sku: "", price: "", currency: "", availability: "", offerUrl: "" },
  org: { name: "", url: "", logo: "", sameAs: "" },
  website: { name: "", url: "", search: "" },
  person: { name: "", url: "", image: "", jobTitle: "", sameAs: "" },
  business: { name: "", url: "", image: "", phone: "", street: "", city: "", region: "", postal: "", country: "", priceRange: "" },
  software: { name: "", url: "", os: "", category: "", price: "", currency: "" },
  event: { name: "", start: "", end: "", mode: "Offline", place: "", address: "", onlineUrl: "", url: "", desc: "" },
};

export const SAMPLE_LD: LdFields = {
  article: {
    kind: "BlogPosting",
    headline: "How we made utilyx private by default",
    description: "Why every utilyx tool runs in your browser, and the two that don't.",
    image: "https://utilyx.dev/blog/private.png",
    author: "Ada Lovelace",
    authorUrl: "https://utilyx.dev/about",
    date: "2026-11-20",
    modified: "2026-11-28",
    publisher: "utilyx",
    pageUrl: "https://utilyx.dev/blog/private-by-default",
  },
  product: {
    name: "utilyx Pro",
    image: "https://utilyx.dev/pro.png",
    desc: "Team workspaces and saved snippets.",
    brand: "utilyx",
    sku: "UTX-PRO-1",
    price: "9.00",
    currency: "USD",
    availability: "InStock",
    offerUrl: "https://utilyx.dev/pro",
  },
  org: {
    name: "utilyx",
    url: "https://utilyx.dev",
    logo: "https://utilyx.dev/logo.png",
    sameAs: "https://github.com/utilyx\nhttps://x.com/utilyx",
  },
  website: { name: "utilyx", url: "https://utilyx.dev/", search: "https://utilyx.dev/tools?q={search_term_string}" },
  person: { name: "Ada Lovelace", url: "https://example.com/ada", image: "https://example.com/ada.jpg", jobTitle: "Engineer", sameAs: "https://github.com/ada" },
  business: {
    name: "Bean There Café",
    url: "https://example.com/",
    image: "https://example.com/cafe.jpg",
    phone: "+44 20 7946 0000",
    street: "1 High Street",
    city: "London",
    region: "",
    postal: "N1 9AA",
    country: "GB",
    priceRange: "££",
  },
  software: { name: "utilyx", url: "https://utilyx.dev/", os: "Web", category: "DeveloperApplication", price: "0", currency: "USD" },
  event: {
    name: "utilyx launch meetup",
    start: "2027-01-15T18:30:00+00:00",
    end: "2027-01-15T21:00:00+00:00",
    mode: "Offline",
    place: "The Hall",
    address: "1 High Street, London N1 9AA, GB",
    onlineUrl: "",
    url: "https://example.com/meetup",
    desc: "An evening of short talks.",
  },
  faq: [
    { q: "Is utilyx free?", a: "Yes. The core tools are free forever." },
    { q: "Does my data leave my browser?", a: "Not for the converters and formatters; the SEO checker and Load from URL send the address you enter to our server." },
  ],
  crumbs: [
    { name: "Home", url: "https://utilyx.dev/" },
    { name: "Tools", url: "https://utilyx.dev/tools" },
    { name: "JSON formatter", url: "" },
  ],
};

const KEY: Record<LdType, keyof LdFields> = {
  Article: "article",
  Product: "product",
  Organization: "org",
  WebSite: "website",
  Person: "person",
  LocalBusiness: "business",
  SoftwareApplication: "software",
  Event: "event",
  FAQPage: "faq",
  BreadcrumbList: "crumbs",
};

/** Empty values for one type, keeping the others. */
export function clearType(f: LdFields, t: LdType): LdFields {
  if (t === "FAQPage") return { ...f, faq: [{ q: "", a: "" }] };
  if (t === "BreadcrumbList") return { ...f, crumbs: [{ name: "", url: "" }] };
  const k = KEY[t] as keyof typeof EMPTY;
  return { ...f, [k]: EMPTY[k] };
}

/** Sample values for one type, keeping the others. */
export function sampleType(f: LdFields, t: LdType): LdFields {
  const k = KEY[t];
  return { ...f, [k]: SAMPLE_LD[k] };
}

/** Every field of this type is empty (rule A5). */
export function isEmptyType(f: LdFields, t: LdType): boolean {
  if (t === "FAQPage") return f.faq.every((r) => !r.q.trim() && !r.a.trim());
  if (t === "BreadcrumbList") return f.crumbs.every((r) => !r.name.trim() && !r.url.trim());
  const v = f[KEY[t]] as Record<string, string>;
  return Object.entries(v).every(([k, x]) => k === "kind" || k === "mode" || !x.trim());
}

type Json = string | number | boolean | null | Json[] | { [k: string]: Json | undefined };

/** ISO 8601 date or date-time with a real month/day. */
export function isIsoDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(s);
  if (!m) return false;
  const [, y, mo, d, hh, mi, ss] = m;
  return isRealDate(+y, +mo, +d) && (!hh || +hh <= 23) && (!mi || +mi <= 59) && (!ss || +ss <= 59);
}

const isPrice = (p: string) => /^\d+(\.\d+)?$/.test(p);

export interface LdResult {
  checks: Check[];
  /** Values left out because they're invalid (rule A1). */
  omitted: Omitted[];
  /** The JSON object, pretty-printed. */
  json: string;
  /** json wrapped in the script tag (what Copy copies). */
  script: string;
}

export function buildJsonLd(t: LdType, f: LdFields): LdResult {
  const checks: Check[] = [];
  const omitted: Omitted[] = [];
  const chk = (level: CheckLevel, text: string) => checks.push({ level, text });
  const typeName = t === "Article" ? f.article.kind : t;
  const obj: { [k: string]: Json | undefined } = { "@context": "https://schema.org", "@type": typeName };

  /** An absolute URL, or undefined (and an error + omitted entry when one was typed). */
  const url = (raw: string, what: string): string | undefined => {
    const u = raw.trim();
    if (!u) return undefined;
    if (isAbsUrl(u)) return u;
    chk("err", `${what} “${u}” isn't an absolute URL, so it's left out.`);
    omitted.push({ what, why: "not an absolute URL (start it with https://)" });
    return undefined;
  };
  /** An ISO 8601 date, or undefined (and an error + omitted entry when one was typed). */
  const date = (raw: string, what: string, example = "2026-11-20"): string | undefined => {
    const d = raw.trim();
    if (!d) return undefined;
    if (isIsoDate(d)) return d;
    chk("err", `${what} “${d}” isn't a real ISO 8601 date (like ${example}), so it's left out.`);
    omitted.push({ what, why: "not an ISO 8601 date" });
    return undefined;
  };
  const price = (raw: string, what: string): string | undefined => {
    const p = raw.trim();
    if (!p) return undefined;
    if (isPrice(p)) return p;
    chk("err", `${what} must be a number like 9.00, without a currency symbol, so it's left out.`);
    omitted.push({ what, why: "not a number" });
    return undefined;
  };
  const lines = (s: string) =>
    s
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
  const sameAs = (raw: string): string[] | undefined => {
    const all = lines(raw);
    const ok = all.filter((s) => isAbsUrl(s));
    for (const s of all) {
      if (!isAbsUrl(s)) {
        chk("err", `Profile “${s}” isn't an absolute URL, so it's left out.`);
        omitted.push({ what: `sameAs “${s}”`, why: "not an absolute URL" });
      }
    }
    return ok.length ? ok : undefined;
  };

  if (t === "Article") {
    const a = f.article;
    const headline = a.headline.trim();
    obj.headline = headline;
    obj.description = a.description.trim() || undefined;
    const image = url(a.image, "image");
    obj.image = image ? [image] : undefined;
    obj.datePublished = date(a.date, "datePublished");
    obj.dateModified = date(a.modified, "dateModified");
    const authorUrl = url(a.authorUrl, "author URL");
    obj.author = a.author.trim() ? { "@type": "Person", name: a.author.trim(), url: authorUrl } : undefined;
    obj.publisher = a.publisher.trim() ? { "@type": "Organization", name: a.publisher.trim() } : undefined;
    const page = url(a.pageUrl, "page URL (mainEntityOfPage)");
    obj.mainEntityOfPage = page ? { "@type": "WebPage", "@id": page } : undefined;
    if (!headline) chk("err", "headline is required.");
    if (!a.image.trim()) chk("warn", "image is recommended for article rich results.");
    if (Array.from(headline).length > 110) chk("warn", "Headlines over 110 characters may be truncated.");
    if (!a.author.trim()) chk("warn", "author is recommended.");
    if (!a.date.trim()) chk("warn", "datePublished is recommended.");
    if (obj.datePublished && obj.dateModified && String(obj.dateModified) < String(obj.datePublished)) {
      chk("warn", "dateModified is earlier than datePublished.");
    }
  }

  if (t === "Product") {
    const p = f.product;
    obj.name = p.name.trim();
    obj.image = url(p.image, "image");
    obj.description = p.desc.trim() || undefined;
    obj.brand = p.brand.trim() ? { "@type": "Brand", name: p.brand.trim() } : undefined;
    obj.sku = p.sku.trim() || undefined;
    const amount = price(p.price, "price");
    const offerUrl = url(p.offerUrl, "offer URL");
    if (amount || p.currency || p.availability || offerUrl) {
      obj.offers = {
        "@type": "Offer",
        price: amount,
        priceCurrency: p.currency || undefined,
        availability: p.availability ? `https://schema.org/${p.availability}` : undefined,
        url: offerUrl,
      };
    }
    if (!obj.name) chk("err", "name is required.");
    if (!p.price.trim()) chk("warn", "Add offers (price and currency) to be eligible for product rich results.");
    if (p.price.trim() && !p.currency) chk("err", "Choose the price's currency; it's never assumed.");
    if (!p.availability) chk("warn", "Choose availability; it's never assumed.");
    if (!p.image.trim()) chk("warn", "image is recommended.");
  }

  if (t === "Organization") {
    const o = f.org;
    obj.name = o.name.trim();
    obj.url = url(o.url, "url");
    obj.logo = url(o.logo, "logo");
    obj.sameAs = sameAs(o.sameAs);
    if (!o.name.trim()) chk("err", "name is required.");
    if (!o.url.trim()) chk("err", "url is required.");
    if (!o.logo.trim()) chk("warn", "A logo helps search engines show your brand.");
  }

  if (t === "WebSite") {
    const w = f.website;
    obj.name = w.name.trim();
    obj.url = url(w.url, "url");
    const s = w.search.trim();
    if (s) {
      if (isAbsUrl(s.replace("{search_term_string}", "x")) && s.includes("{search_term_string}")) {
        obj.potentialAction = { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: s }, "query-input": "required name=search_term_string" };
      } else {
        chk("err", "The search URL must be absolute and contain {search_term_string}, so it's left out.");
        omitted.push({ what: "search URL", why: "needs an absolute URL with {search_term_string}" });
      }
    }
    if (!obj.name) chk("err", "name is required.");
    if (!w.url.trim()) chk("err", "url is required.");
  }

  if (t === "Person") {
    const p = f.person;
    obj.name = p.name.trim();
    obj.url = url(p.url, "url");
    obj.image = url(p.image, "image");
    obj.jobTitle = p.jobTitle.trim() || undefined;
    obj.sameAs = sameAs(p.sameAs);
    if (!obj.name) chk("err", "name is required.");
  }

  if (t === "LocalBusiness") {
    const b = f.business;
    obj.name = b.name.trim();
    obj.url = url(b.url, "url");
    obj.image = url(b.image, "image");
    obj.telephone = b.phone.trim() || undefined;
    obj.priceRange = b.priceRange.trim() || undefined;
    const addr = { street: b.street.trim(), city: b.city.trim(), region: b.region.trim(), postal: b.postal.trim(), country: b.country.trim() };
    if (Object.values(addr).some(Boolean)) {
      obj.address = {
        "@type": "PostalAddress",
        streetAddress: addr.street || undefined,
        addressLocality: addr.city || undefined,
        addressRegion: addr.region || undefined,
        postalCode: addr.postal || undefined,
        addressCountry: addr.country || undefined,
      };
    }
    if (!obj.name) chk("err", "name is required.");
    if (!addr.street || !addr.city) chk("err", "address (street and city) is required.");
    if (!addr.country) chk("warn", "Add the country (a two-letter code like GB).");
    if (!b.phone.trim()) chk("warn", "telephone is recommended.");
    if (!b.image.trim()) chk("warn", "image is recommended.");
  }

  if (t === "SoftwareApplication") {
    const s = f.software;
    obj.name = s.name.trim();
    obj.url = url(s.url, "url");
    obj.operatingSystem = s.os.trim() || undefined;
    obj.applicationCategory = s.category.trim() || undefined;
    const amount = price(s.price, "price");
    if (amount || s.currency) obj.offers = { "@type": "Offer", price: amount, priceCurrency: s.currency || undefined };
    if (!obj.name) chk("err", "name is required.");
    if (!s.price.trim()) chk("warn", "offers (price, 0 for free) is needed for software rich results.");
    if (s.price.trim() && !s.currency) chk("err", "Choose the price's currency; it's never assumed.");
    if (!s.os.trim()) chk("warn", "operatingSystem is recommended.");
    if (!s.category.trim()) chk("warn", "applicationCategory is recommended (like GameApplication or BusinessApplication).");
  }

  if (t === "Event") {
    const e = f.event;
    obj.name = e.name.trim();
    obj.description = e.desc.trim() || undefined;
    obj.startDate = date(e.start, "startDate", "2027-01-15T18:30:00+00:00");
    obj.endDate = date(e.end, "endDate", "2027-01-15T21:00:00+00:00");
    obj.eventAttendanceMode = `https://schema.org/${e.mode}EventAttendanceMode`;
    obj.url = url(e.url, "url");
    const place =
      e.mode !== "Online" && (e.place.trim() || e.address.trim())
        ? { "@type": "Place", name: e.place.trim() || undefined, address: e.address.trim() || undefined }
        : undefined;
    const online = e.mode !== "Offline" ? url(e.onlineUrl, "online URL") : undefined;
    const virtual = online ? { "@type": "VirtualLocation", url: online } : undefined;
    obj.location = place && virtual ? [place, virtual] : (place ?? virtual);
    if (!obj.name) chk("err", "name is required.");
    if (!e.start.trim()) chk("err", "startDate is required.");
    if (e.mode !== "Online" && !e.address.trim()) chk("err", "location address is required for an in-person event.");
    if (e.mode !== "Offline" && !e.onlineUrl.trim()) chk("err", "The online URL is required for an online event.");
  }

  if (t === "FAQPage") {
    const rows = f.faq.map((r) => ({ q: r.q.trim(), a: r.a.trim() }));
    obj.mainEntity = rows
      .filter((r) => r.q && r.a)
      .map((r) => ({ "@type": "Question", name: r.q, acceptedAnswer: { "@type": "Answer", text: r.a } }));
    if (!rows.some((r) => r.q)) chk("err", "Add at least one question.");
    rows.forEach((r, i) => {
      if (r.q && !r.a) chk("err", `Question ${i + 1} has no answer, so it's left out.`);
      if (!r.q && r.a) chk("warn", `Answer ${i + 1} has no question, so it's left out.`);
    });
    chk(
      "info",
      "FAQ rich results are now limited to well-known government and health sites, but the markup still helps search engines understand the page.",
    );
  }

  if (t === "BreadcrumbList") {
    const rows = f.crumbs.map((r) => ({ name: r.name.trim(), url: r.url.trim() }));
    const named = rows.filter((r) => r.name);
    obj.itemListElement = named.map((r, i) => {
      const it: { [k: string]: Json } = { "@type": "ListItem", position: i + 1, name: r.name };
      if (r.url && isAbsUrl(r.url)) it.item = r.url;
      return it;
    });
    if (named.length < 2) chk("warn", "Breadcrumbs need at least two levels.");
    // Blank rows are ignored, so the last *named* level is the one that may omit its URL.
    let lastNamed = -1;
    rows.forEach((r, i) => {
      if (r.name) lastNamed = i;
    });
    rows.forEach((r, i) => {
      if (!r.name && r.url) chk("warn", `Level ${i + 1} has no name, so it's left out.`);
      if (r.name && i < lastNamed && !r.url) chk("err", `Level ${i + 1} needs a URL. Only the last level may omit it.`);
      if (r.url && !isAbsUrl(r.url)) {
        chk("err", `“${r.url}” isn't absolute, so it's left out.`);
        omitted.push({ what: `Level ${i + 1} URL`, why: "not an absolute URL" });
      }
    });
  }

  for (const k of Object.keys(obj)) if (obj[k] === undefined || obj[k] === "") delete obj[k];
  if (!checks.some((c) => c.level === "err" || c.level === "warn")) {
    chk("ok", "Required fields filled. Test with a structured-data testing tool before shipping.");
  }

  // "<" is escaped so text like "</script>" can't end the script block early.
  // undefined members (optional fields left empty) are dropped by JSON.stringify.
  const json = JSON.stringify(obj, null, 2).replace(/</g, "\\u003c");
  return { checks, omitted, json, script: `<script type="application/ld+json">\n${json}\n</script>` };
}
