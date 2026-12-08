/**
 * SEO checker — the layer on top of the checks that a report reader needs:
 * how much each issue matters, why, how to fix it (with a snippet built from
 * the page's own values), an overall score, the order to fix things in, and
 * a Markdown copy of the report. Pure: no React, no DOM.
 *
 * Guides are matched on the check's text. The checks come from several
 * shared libs (meta preview, hreflang, Open Graph…), so text is the one
 * thing they have in common; the tests pin every issue text to a guide.
 */

import type { Check } from "../seo-shared/seo.lib";

/** 3 = can stop the page ranking or showing, 2 = costs clicks, 1 = polish. */
export type Impact = 1 | 2 | 3;

export interface FixContext {
  /** The page's address, "" when unknown. */
  url: string;
  title: string;
  desc: string;
  /** The page's path, for robots.txt snippets. */
  path: string;
}

export interface Guide {
  impact: Impact;
  why: string;
  how: string;
  /** Code to paste, built from the page's values. */
  snippet?: string;
  /** Where to build or test the fix. */
  tool?: { slug: string; label: string };
}

interface Rule {
  test: RegExp;
  guide: (c: FixContext) => Guide;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** The page's address when it's a full URL, else a placeholder (pasted source may have "" or "example.com"). */
const pageUrl = (c: FixContext) => (URL.canParse(c.url) && /^https?:/i.test(c.url) ? c.url : "https://example.com/your-page");
const titleOr = (c: FixContext, fallback: string) => esc(c.title || fallback);
const descOr = (c: FixContext, fallback: string) => esc(c.desc || fallback);

const T = {
  meta: { slug: "meta-preview", label: "Meta preview" },
  og: { slug: "open-graph-generator", label: "Open Graph generator" },
  canonical: { slug: "canonical-generator", label: "Canonical generator" },
  robots: { slug: "robots-txt-generator", label: "Robots.txt generator" },
  hreflang: { slug: "hreflang-validator", label: "Hreflang validator" },
  ld: { slug: "json-ld-generator", label: "JSON-LD generator" },
  image: { slug: "image-compressor", label: "Image compressor" },
} as const;

const ogBlock = (c: FixContext) =>
  [
    `<meta property="og:title" content="${titleOr(c, "Your page title")}" />`,
    `<meta property="og:description" content="${descOr(c, "One or two sentences about the page.")}" />`,
    `<meta property="og:url" content="${pageUrl(c)}" />`,
    `<meta property="og:image" content="${new URL("/og-image.png", pageUrl(c)).href}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join("\n");

/** First match wins, so the specific patterns come before the general ones. */
const RULES: readonly Rule[] = [
  /* Response */
  {
    test: /answers \d+\. Search engines drop/,
    guide: () => ({
      impact: 3,
      why: "Pages that answer with an error are dropped from search results, and links to them stop counting.",
      how: "Fix the page so it answers 200, or, if it moved, 301-redirect it to its new address.",
    }),
  },
  {
    test: /temporary redirect \(302\/307\)/,
    guide: () => ({
      impact: 2,
      why: "A temporary redirect tells search engines the old address will come back, so ranking signals may stay on it.",
      how: "If the move is permanent, change the redirect to 301 (or 308) on your server or host.",
    }),
  },
  {
    test: /Several hops in a row|redirects before the page/,
    guide: () => ({
      impact: 1,
      why: "Each hop adds a round trip before the page loads, and crawlers give up on long chains.",
      how: "Point every old address straight at the final URL, and update internal links to use it.",
    }),
  },
  {
    test: /served over plain http/,
    guide: () => ({
      impact: 3,
      why: "Browsers mark http pages as not secure, and Google prefers https in rankings.",
      how: "Turn on HTTPS at your host (most give free certificates) and 301-redirect every http address to https.",
    }),
  },
  /* Indexing */
  {
    test: /<meta name="robots" content="noindex">/,
    guide: () => ({
      impact: 3,
      why: "noindex removes the page from search results, however good it is. It's often left over from a staging site.",
      how: "Delete the robots meta tag (pages are indexable by default), or set it to index, follow.",
      snippet: '<meta name="robots" content="index, follow" />',
    }),
  },
  {
    test: /X-Robots-Tag: noindex/,
    guide: () => ({
      impact: 3,
      why: "The header works like a noindex tag but is easy to miss: it's set by the server or CDN, not in the HTML.",
      how: "Remove the X-Robots-Tag header from your server, framework or CDN config for this page.",
    }),
  },
  {
    test: /marked nofollow/,
    guide: () => ({
      impact: 1,
      why: "nofollow on the whole page stops your links passing ranking to the pages they point at, your own included.",
      how: "Remove nofollow from the robots meta tag or X-Robots-Tag header. Mark single links rel=\"nofollow\" instead.",
    }),
  },
  {
    test: /robots\.txt blocks Googlebot/,
    guide: (c) => ({
      impact: 3,
      why: "Google can't read a page robots.txt blocks, so it can't rank it on its content.",
      how: "Remove or narrow the Disallow rule in robots.txt, or add an Allow rule for this path.",
      snippet: `User-agent: Googlebot\nAllow: ${c.path || "/"}`,
      tool: T.robots,
    }),
  },
  {
    test: /declares \d+ canonical URLs/,
    guide: (c) => ({
      impact: 2,
      why: "With more than one canonical, search engines may ignore them all and pick a version themselves.",
      how: "Keep exactly one <link rel=\"canonical\"> in the <head>. Check plugins and templates that add their own.",
      snippet: `<link rel="canonical" href="${pageUrl(c)}" />`,
      tool: T.canonical,
    }),
  },
  {
    test: /No canonical URL/,
    guide: (c) => ({
      impact: 2,
      why: "Without a canonical, copies of the page (tracking parameters, http and https, www and not) compete with each other.",
      how: "Add a canonical link in the <head> pointing at the address you want in search results.",
      snippet: `<link rel="canonical" href="${pageUrl(c)}" />`,
      tool: T.canonical,
    }),
  },
  {
    test: /canonical URL is relative/,
    guide: (c) => ({
      impact: 2,
      why: "A relative canonical is easy to resolve wrongly, for example on a copy served from another host.",
      how: "Use the full address, including https:// and the domain.",
      snippet: `<link rel="canonical" href="${pageUrl(c)}" />`,
      tool: T.canonical,
    }),
  },
  {
    test: /canonical points elsewhere/,
    guide: (c) => ({
      impact: 2,
      why: "Search engines will index the other address instead of this one. That's right for a duplicate, wrong for the main page.",
      how: "If this page should rank, point the canonical at itself.",
      snippet: `<link rel="canonical" href="${pageUrl(c)}" />`,
      tool: T.canonical,
    }),
  },
  /* Search result */
  {
    test: /^Add a title tag/,
    guide: () => ({
      impact: 3,
      why: "The title is the blue link in search results and the biggest on-page ranking signal.",
      how: "Add a unique, descriptive title of about 50–60 characters in the <head>.",
      snippet: "<title>Primary keyword — what the page offers | Brand</title>",
      tool: T.meta,
    }),
  },
  {
    test: /^Title is about .*cut off/,
    guide: () => ({
      impact: 1,
      why: "Google cuts titles at about 600 px, so the end of yours, often the brand or a key word, won't show.",
      how: "Shorten the title, or move the important words to the front.",
      tool: T.meta,
    }),
  },
  {
    test: /^Title is short/,
    guide: () => ({
      impact: 1,
      why: "A short title leaves out words people search for, and Google is more likely to rewrite it.",
      how: "Describe the page in 50–60 characters: the main topic first, then the brand.",
      tool: T.meta,
    }),
  },
  {
    test: /<title> tags\./,
    guide: () => ({
      impact: 1,
      why: "Only the first <title> counts; the others are usually a template mistake.",
      how: "Keep one <title> in the <head> and remove the rest.",
    }),
  },
  {
    test: /^No meta description/,
    guide: (c) => ({
      impact: 2,
      why: "Without a description, search engines pick text from the page, which often reads badly and earns fewer clicks.",
      how: "Add a 120–155 character summary that makes people want to click.",
      snippet: `<meta name="description" content="${descOr(c, "What the page offers, in one or two sentences.")}" />`,
      tool: T.meta,
    }),
  },
  {
    test: /^Description will be truncated/,
    guide: () => ({
      impact: 1,
      why: "Google cuts long descriptions with an ellipsis, so the end of your pitch is lost.",
      how: "Keep it under about 155 characters, with the key point first.",
      tool: T.meta,
    }),
  },
  {
    test: /^Description is short/,
    guide: () => ({
      impact: 1,
      why: "A short description leaves space Google may fill with text from the page.",
      how: "Aim for 120–155 characters: what the page offers and why to click.",
      tool: T.meta,
    }),
  },
  /* Favicon */
  {
    test: /generic globe|No favicon loads|doesn't load \(missing, or the server blocks it\)|Only an Apple touch icon/,
    guide: () => ({
      impact: 1,
      why: "Google shows the favicon beside your result; a missing one looks less trustworthy.",
      how: "Add a square icon (48 × 48 or larger, or SVG) and declare it in the <head>.",
      snippet: '<link rel="icon" href="/favicon.svg" type="image/svg+xml" />\n<link rel="icon" href="/favicon.ico" sizes="48x48" />',
    }),
  },
  {
    test: /^The favicon is \d+ × \d+/,
    guide: () => ({
      impact: 1,
      why: "Google needs a square icon of at least 48 × 48, otherwise it's squashed, blurred or replaced.",
      how: "Export a square icon at 48 × 48 or a multiple (96, 144, 192), or use an SVG.",
    }),
  },
  {
    test: /Googlebot-Image from the favicon/,
    guide: () => ({
      impact: 1,
      why: "Google fetches the favicon with Googlebot-Image; if robots.txt blocks it, your result shows a globe.",
      how: "Allow the favicon's path for Googlebot-Image in robots.txt.",
      tool: T.robots,
    }),
  },
  /* Sharing */
  {
    test: /^No og:image/,
    guide: (c) => ({
      impact: 2,
      why: "Links shared without an image get far fewer clicks on social sites and in chat apps.",
      how: "Add a 1200 × 630 image and point og:image at its full address.",
      snippet: ogBlock(c),
      tool: T.og,
    }),
  },
  {
    test: /^No og:title/,
    guide: (c) => ({
      impact: 1,
      why: "Without og:title, platforms guess the card title, usually from the <title>, which may include clutter.",
      how: "Add the Open Graph tags so the card reads the way you want.",
      snippet: ogBlock(c),
      tool: T.og,
    }),
  },
  {
    test: /^No og:description/,
    guide: (c) => ({
      impact: 1,
      why: "Some platforms show no description at all without og:description.",
      how: "Add og:description, usually the same text as the meta description.",
      snippet: `<meta property="og:description" content="${descOr(c, "One or two sentences about the page.")}" />`,
      tool: T.og,
    }),
  },
  {
    test: /^og:image is relative/,
    guide: (c) => ({
      impact: 2,
      why: "Crawlers for share cards don't resolve relative paths, so the image won't show.",
      how: "Use the image's full https:// address.",
      snippet: `<meta property="og:image" content="${new URL("/og-image.png", pageUrl(c)).href}" />`,
      tool: T.og,
    }),
  },
  {
    test: /^og:url .* doesn't match the canonical/,
    guide: (c) => ({
      impact: 1,
      why: "Shares count towards og:url; if it differs from the canonical, likes and shares are split between two addresses.",
      how: "Set og:url to the canonical address.",
      snippet: `<meta property="og:url" content="${pageUrl(c)}" />`,
      tool: T.og,
    }),
  },
  {
    test: /Below 600 × 315|Small cards need at least 144/,
    guide: () => ({
      impact: 2,
      why: "Below the minimum size, platforms drop to a small card or show no image.",
      how: "Use a 1200 × 630 image (1.91:1) for large cards.",
      tool: T.og,
    }),
  },
  {
    test: /1200 × 630 looks sharp|platforms crop it|crop the image to a square/,
    guide: () => ({
      impact: 1,
      why: "A small or oddly shaped image looks blurry or gets cropped in the card.",
      how: "Export the share image at 1200 × 630.",
      tool: T.og,
    }),
  },
  {
    test: /didn't load in your browser|couldn't be fetched by a crawler|to crawlers, so it won't show|not an image — often an error/,
    guide: () => ({
      impact: 2,
      why: "If crawlers can't fetch the image, the share card shows without it.",
      how: "Make sure the image is public (no login), returns 200 with an image content type, and isn't blocked by hotlink protection.",
    }),
  },
  {
    test: /^The share image is [\d.]+ MB/,
    guide: () => ({
      impact: 1,
      why: "Large images load slowly in apps, and X skips images over 5 MB.",
      how: "Compress the image to well under 1 MB; a 1200 × 630 JPG or WebP is usually 100–300 KB.",
      tool: T.image,
    }),
  },
  {
    test: /blocks Twitterbot from the share image/,
    guide: () => ({
      impact: 1,
      why: "X fetches images with Twitterbot; a robots.txt block means a card without the image.",
      how: "Allow the image's path for Twitterbot in robots.txt.",
      tool: T.robots,
    }),
  },
  /* Structured data */
  {
    test: /^JSON-LD block \d+ isn't valid JSON/,
    guide: () => ({
      impact: 2,
      why: "Invalid JSON-LD is ignored completely, so the rich result it was meant for never shows.",
      how: "Fix the syntax (often a trailing comma or an unescaped quote), or rebuild the block.",
      tool: T.ld,
    }),
  },
  /* Page basics */
  {
    test: /<html> has no lang attribute/,
    guide: () => ({
      impact: 1,
      why: "Screen readers and search engines use lang to pick the right pronunciation and audience.",
      how: "Add the page's language to the <html> tag.",
      snippet: '<html lang="en">',
    }),
  },
  {
    test: /No viewport meta tag/,
    guide: () => ({
      impact: 2,
      why: "Without it, phones show a zoomed-out desktop page, and Google ranks with the mobile version.",
      how: "Add the viewport tag to the <head>.",
      snippet: '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    }),
  },
  {
    test: /No <h1> heading/,
    guide: (c) => ({
      impact: 1,
      why: "The main heading tells readers and search engines what the page is about at a glance.",
      how: "Give the page one <h1> that states its topic.",
      snippet: `<h1>${titleOr(c, "What this page is about")}</h1>`,
    }),
  },
  {
    test: /images have no alt attribute/,
    guide: () => ({
      impact: 1,
      why: "Alt text describes images to screen readers and to image search.",
      how: "Add alt text that describes each image; use alt=\"\" for purely decorative ones.",
      snippet: '<img src="/photo.jpg" alt="What the image shows" />',
    }),
  },
  /* Content */
  {
    test: /content probably appears after JavaScript runs/,
    guide: () => ({
      impact: 2,
      why: "Google renders JavaScript in a second, delayed pass, and most other crawlers, link previews and AI tools never run it, so they see an empty page.",
      how: "Render the main content on the server (SSR or static generation, which Next.js, Nuxt, SvelteKit and Astro all do), so it's in the HTML.",
    }),
  },
  {
    test: /^The page has only \d+ words of text/,
    guide: () => ({
      impact: 1,
      why: "Search engines rank pages on what they say; with very little text there's little to match searches against.",
      how: "Add useful text: what the page offers, who it's for, and answers to common questions.",
    }),
  },
  {
    test: /headings? (is|are) empty/,
    guide: () => ({
      impact: 1,
      why: "Empty headings break the outline screen-reader users navigate by, and tell search engines nothing.",
      how: "Give each heading text, or use a plain element if it's only there for styling.",
    }),
  },
  /* Links */
  {
    test: /^The page has no links/,
    guide: () => ({
      impact: 1,
      why: "Crawlers move through a site by its links; a page with none leads nowhere and passes no ranking on.",
      how: "Link to related pages, your home page and key sections with descriptive anchor text.",
    }),
  },
  {
    test: /^No links to other pages on this site/,
    guide: () => ({
      impact: 1,
      why: "Internal links show search engines which pages matter and help them find new ones.",
      how: "Link to related pages on your site from the body text and navigation.",
    }),
  },
  {
    test: /internal links? (is|are) rel="nofollow"/,
    guide: () => ({
      impact: 1,
      why: "nofollow on your own links stops ranking flowing to the pages they point at.",
      how: "Remove rel=\"nofollow\" from links to your own pages; keep it for paid or untrusted outside links.",
      snippet: '<a href="/pricing">See pricing</a>',
    }),
  },
  {
    test: /links? (has|have) no text/,
    guide: () => ({
      impact: 1,
      why: "A link with no text gives search engines no clue about the target, and screen readers just say \"link\".",
      how: "Add visible text, or an aria-label (or alt text on the image) for icon links.",
      snippet: '<a href="https://github.com/you" aria-label="Our GitHub">…icon…</a>',
    }),
  },
  /* Images */
  {
    test: /images have no width and height/,
    guide: () => ({
      impact: 1,
      why: "Without a size the browser can't reserve space, so text jumps as images load. That's layout shift, part of Core Web Vitals.",
      how: "Add the image's real width and height attributes; CSS can still make it responsive.",
      snippet: '<img src="/photo.jpg" width="1200" height="800" alt="…" style="max-width:100%;height:auto" />',
    }),
  },
  /* Speed */
  {
    test: /in <head> blocks? rendering/,
    guide: () => ({
      impact: 1,
      why: "The browser stops drawing the page until each blocking script downloads and runs.",
      how: "Add defer (or async for independent scripts like analytics), or move them to the end of <body>.",
      snippet: '<script src="/app.js" defer></script>',
    }),
  },
  {
    test: /^The HTML is [\d.]+ (KB|MB)\. Over 500 KB/,
    guide: () => ({
      impact: 1,
      why: "Large HTML takes longer to download and parse, especially on phones.",
      how: "Move inline JSON, SVGs and scripts into separate cached files, and paginate long lists.",
    }),
  },
  {
    test: /HTML isn't compressed/,
    guide: () => ({
      impact: 1,
      why: "Compression usually shrinks HTML by 70–80%, so it arrives much sooner.",
      how: "Turn on gzip or Brotli in your server or CDN; most hosts have a switch for it.",
    }),
  },
  {
    test: /^The server took \d+ ms to send the page/,
    guide: () => ({
      impact: 1,
      why: "A slow first response delays everything else and counts against page experience.",
      how: "Cache pages (static generation or a CDN), and speed up slow database or API calls behind them.",
    }),
  },
  /* Security */
  {
    test: /over http on this https page/,
    guide: () => ({
      impact: 2,
      why: "Browsers block insecure scripts and styles on https pages and flag the page as not fully secure, which can break it.",
      how: "Change those addresses to https:// (or protocol-relative paths) and make sure each host serves https.",
    }),
  },
  /* AI crawlers */
  {
    test: /robots\.txt blocks AI search crawlers/,
    guide: () => ({
      impact: 1,
      why: "AI search tools like ChatGPT search and Perplexity cite and link to pages they can read; blocked pages can't be their source.",
      how: "Allow the search crawlers in robots.txt. You can still block model-training ones like GPTBot.",
      snippet: "User-agent: OAI-SearchBot\nUser-agent: PerplexityBot\nUser-agent: Claude-SearchBot\nAllow: /",
      tool: T.robots,
    }),
  },
  /* Structured data: required fields */
  {
    test: /is missing .*, which Google requires for its rich result/,
    guide: () => ({
      impact: 2,
      why: "Without its required properties, Google can't show the rich result (stars, price, FAQ, breadcrumbs) the markup is for.",
      how: "Add the missing properties to the JSON-LD block, using real values from the page.",
      tool: T.ld,
    }),
  },
  /* Site setup (phase 3) */
  {
    test: /^None of the usual addresses for the site's home page/,
    guide: () => ({
      impact: 2,
      why: "If the home page doesn't load at its plain address, visitors and crawlers who type it give up.",
      how: "Make sure the bare domain and www both point at your host (DNS), and that the home page answers 200.",
    }),
  },
  {
    test: /^The home page answers at \d+ different addresses/,
    guide: () => ({
      impact: 2,
      why: "Each address is a separate page to search engines, so links and ranking get split between duplicates.",
      how: "Pick one address (https, with or without www) and 301-redirect every other form to it, in your host or CDN settings.",
    }),
  },
  {
    test: /stays on http instead of redirecting to https/,
    guide: () => ({
      impact: 2,
      why: "Anyone who types or follows the http address gets an insecure page, and search engines see a duplicate.",
      how: "Add a permanent (301) redirect from http to https for every page; most hosts have a Force HTTPS switch.",
    }),
  },
  {
    test: /^No sitemap found/,
    guide: (c) => ({
      impact: 1,
      why: "A sitemap lists every page you want found, so search engines discover new and updated pages sooner.",
      how: "Publish /sitemap.xml (most frameworks and CMSs generate one) and point robots.txt at it.",
      snippet: `Sitemap: ${new URL("/sitemap.xml", pageUrl(c)).href}`,
      tool: { slug: "sitemap-validator", label: "Sitemap validator" },
    }),
  },
  {
    test: /isn't a valid sitemap|^The sitemap robots\.txt lists, /,
    guide: () => ({
      impact: 1,
      why: "Search engines skip a sitemap that's broken or missing, so it does nothing for discovery.",
      how: "Serve valid sitemap XML at that address, or fix the Sitemap: line in robots.txt to point at the right file.",
      tool: { slug: "sitemap-validator", label: "Sitemap validator" },
    }),
  },
  {
    test: /^The sitemap lists this page as /,
    guide: () => ({
      impact: 1,
      why: "Listing a different form of the address (http, www, a trailing slash) sends search engines to a duplicate or a redirect.",
      how: "List the exact canonical URL of each page in the sitemap.",
      tool: { slug: "sitemap-validator", label: "Sitemap validator" },
    }),
  },
  {
    test: /^This page isn't in the sitemap/,
    guide: (c) => ({
      impact: 1,
      why: "Pages missing from the sitemap are found later, only through links, and may look less important.",
      how: "Add the page to the sitemap (usually automatic once it's published and indexable).",
      snippet: `<url>\n  <loc>${pageUrl(c)}</loc>\n</url>`,
      tool: { slug: "sitemap-validator", label: "Sitemap validator" },
    }),
  },
  /* Broken links */
  {
    test: /checked links (is|are) broken/,
    guide: () => ({
      impact: 2,
      why: "Broken links frustrate visitors, waste crawl time and leak the ranking those links would pass.",
      how: "Update each broken link to the page's new address, or remove it. The list under Links shows which ones.",
    }),
  },
  /* Core Web Vitals */
  {
    test: /Real visitors.*\(LCP\)/,
    guide: () => ({
      impact: 2,
      why: "LCP is how long the main content takes to appear. It's a Core Web Vital, part of how Google ranks pages.",
      how: "Serve the largest image or heading fast: compress it, add fetchpriority=\"high\" to the hero image, don't lazy-load it, and cut server response time.",
      snippet: '<img src="/hero.webp" width="1200" height="600" fetchpriority="high" alt="…" />',
    }),
  },
  {
    test: /Real visitors.*\(INP\)/,
    guide: () => ({
      impact: 2,
      why: "INP is how quickly the page reacts to taps and clicks. Slow reactions feel broken and count against ranking.",
      how: "Run less JavaScript on interaction: split long tasks, defer third-party scripts, and avoid big re-renders on every input.",
    }),
  },
  {
    test: /Real visitors.*\(CLS\)/,
    guide: () => ({
      impact: 2,
      why: "CLS measures content jumping around while the page loads, which causes mis-taps and counts against ranking.",
      how: "Give images, videos, ads and embeds a fixed size or aspect-ratio, and don't insert content above what's already shown.",
    }),
  },
  {
    test: /^Lab test: performance score \d+\/100 .*Under 50/,
    guide: () => ({
      impact: 2,
      why: "A low lab score points to slow loading on a mid-range phone, which is how most visitors see the page.",
      how: "Open the full report in PageSpeed Insights: start with its biggest opportunities, usually images, unused JavaScript and render-blocking files.",
    }),
  },
];

/** Hreflang issues come from the hreflang validator; one guide covers them. */
const HREFLANG_GUIDE: Guide = {
  impact: 1,
  why: "Broken hreflang means search engines may show the wrong language or country version to searchers.",
  how: "Check every alternate, including return links, in the Hreflang validator.",
  tool: T.hreflang,
};

/** The guide for an issue (err / warn), or null for anything else. */
export function guideFor(check: Check, ctx: FixContext, sectionId?: string): Guide | null {
  if (check.level !== "err" && check.level !== "warn") return null;
  for (const r of RULES) if (r.test.test(check.text)) return r.guide(ctx);
  if (sectionId === "hreflang") return HREFLANG_GUIDE;
  return null;
}

/** An issue's impact: its guide's, else 2 for errors and 1 for warnings. */
export function impactOf(check: Check, ctx: FixContext, sectionId?: string): Impact {
  return guideFor(check, ctx, sectionId)?.impact ?? (check.level === "err" ? 2 : 1);
}

/* --------------------------------------------------------------- score */

/** Points an issue costs, by level and impact. */
const PENALTY = { err: [0, 6, 10, 18], warn: [0, 2, 4, 7] } as const;
/** A page search engines can't index scores at most this. */
export const BLOCKED_CAP = 35;

export interface ScoreSection {
  id: string;
  checks: readonly Check[];
}

export interface Score {
  /** 0–100. */
  value: number;
  label: "Great" | "Good" | "Needs work" | "Poor";
  /** Some checks didn't run (pasted source, no URL): the score covers the rest. */
  partial: boolean;
  /** Not indexable: the score is capped. */
  capped: boolean;
}

/**
 * 100 minus a penalty per issue (errors cost more than warnings, and both
 * cost more the more they matter), capped at BLOCKED_CAP when the page
 * can't be indexed. Passed, info and not-checked items cost nothing.
 */
export function scoreReport(sections: readonly ScoreSection[], ctx: FixContext, indexable: boolean | null): Score {
  let penalty = 0;
  let partial = false;
  for (const s of sections) {
    for (const c of s.checks) {
      if (c.level === "skip") partial = true;
      if (c.level === "err" || c.level === "warn") penalty += PENALTY[c.level][impactOf(c, ctx, s.id)];
    }
  }
  const capped = indexable === false;
  let value = Math.max(0, 100 - penalty);
  if (capped) value = Math.min(value, BLOCKED_CAP);
  let label: Score["label"] = "Poor";
  if (value >= 90) label = "Great";
  else if (value >= 75) label = "Good";
  else if (value >= 50) label = "Needs work";
  return { value, label, partial, capped };
}

/* ------------------------------------------------------------ priorities */

export interface Priority {
  sectionId: string;
  /** Index of the check in its section, for linking to it. */
  index: number;
  check: Check;
  impact: Impact;
}

/** Every issue, the most damaging first: errors before warnings, then by impact. */
export function priorities(sections: readonly ScoreSection[], ctx: FixContext): Priority[] {
  const out: Priority[] = [];
  sections.forEach((s) =>
    s.checks.forEach((check, index) => {
      if (check.level === "err" || check.level === "warn") out.push({ sectionId: s.id, index, check, impact: impactOf(check, ctx, s.id) });
    }),
  );
  const rank = (p: Priority) => (p.check.level === "err" ? 10 : 0) + p.impact * 2;
  return out.map((p, i) => ({ p, i })).sort((a, b) => rank(b.p) - rank(a.p) || a.i - b.i).map((x) => x.p);
}

/* ------------------------------------------------------------- markdown */

const MARK: Record<string, string> = { err: "❌", warn: "⚠️", ok: "✅", info: "ℹ️", skip: "⏭️" };

/** The report as Markdown, for issues trackers, docs and chat. */
export function reportMarkdown(r: {
  url: string;
  score: Score;
  indexable: boolean | null;
  blockers: readonly string[];
  sections: readonly (ScoreSection & { title: string })[];
  ctx: FixContext;
  date: string;
}): string {
  const lines: string[] = [];
  lines.push(`# SEO check: ${r.url || "pasted source"}`, "");
  lines.push(`- Score: **${r.score.value}/100** (${r.score.label}${r.score.partial ? ", partial" : ""})`);
  if (r.indexable === true) lines.push("- Indexable: yes");
  if (r.indexable === false) lines.push(`- Indexable: **no** — ${r.blockers.join(", ")}`);
  lines.push(`- Checked: ${r.date} with utilyx SEO checker`, "");
  const issues = priorities(r.sections, r.ctx);
  if (issues.length) {
    lines.push("## Fix first", "");
    issues.forEach((p, i) => {
      const g = guideFor(p.check, r.ctx, p.sectionId);
      lines.push(`${i + 1}. ${MARK[p.check.level]} ${p.check.text}`);
      if (g) lines.push(`   - Fix: ${g.how}`);
    });
    lines.push("");
  }
  for (const s of r.sections) {
    if (!s.checks.length) continue;
    lines.push(`## ${s.title}`, "");
    for (const c of s.checks) lines.push(`- ${MARK[c.level] ?? "-"} ${c.text}`);
    lines.push("");
  }
  return lines.join("\n");
}

/* ----------------------------------------------------------- share link */

/**
 * The page URL lives in the fragment (#url=…), never the query string:
 * fragments aren't sent to our server, so a shared link doesn't put the
 * checked address in request logs.
 */
export function shareHash(url: string): string {
  return `#url=${encodeURIComponent(url)}`;
}

export function urlFromHash(hash: string): string | null {
  const m = /(?:^#|&)url=([^&]+)/.exec(hash);
  if (!m) return null;
  try {
    const u = decodeURIComponent(m[1]).trim();
    return u && u.length <= 2048 ? u : null;
  } catch {
    return null;
  }
}
