import type { Metadata } from "next";
import { OG_HEIGHT, OG_WIDTH, ogPagePath } from "@/lib/og/url";
import {
  LegalPage,
  type LegalSection,
  type LegalTldr,
} from "@/components/site/legal";
import { SITE_NAME } from "@/lib/site";
import { RUM_ENABLED } from "@/lib/perf/rum-config";
import { RUM_SECTION } from "./rum-section";

const DESCRIPTION = `How ${SITE_NAME} handles your data. Short version: files and pasted text are processed in your browser and never reach our servers.`;

export const metadata: Metadata = {
  title: "Privacy",
  description: DESCRIPTION,
  alternates: { canonical: "/privacy" },
  twitter: { card: "summary_large_image", images: [ogPagePath("default.png")] },
  openGraph: {
    images: [
      { url: ogPagePath("default.png"), width: OG_WIDTH, height: OG_HEIGHT },
    ],
    type: "article",
    title: `Privacy policy · ${SITE_NAME}`,
    description: DESCRIPTION,
  },
};

/** TL;DR cards — each one restates only what the sections below say. */
const TLDR: readonly LegalTldr[] = [
  {
    glyph: "{ }",
    glyphClass: "text-clay-light",
    title: "Tools run locally",
    description:
      "Files and pasted text never reach our servers. Exception: the SEO checker and Load from URL send the address you enter.",
  },
  {
    glyph: "0",
    glyphClass: "text-success",
    title: "No tracking",
    description:
      "Cookieless page-view counts only. No cookies, pixels or ad tags.",
  },
  {
    glyph: "~",
    glyphClass: "text-cat-teal",
    title: "Access logs only",
    description:
      "Standard server logs, kept for 30 days and never linked to identity.",
  },
];

const SECTIONS: readonly LegalSection[] = [
  {
    id: "what-we-dont-collect",
    title: "What we don’t collect",
    body: (
      <ul className="m-0 flex list-disc flex-col gap-2 pl-5">
        <li>
          <strong>Tool inputs.</strong> JSON you paste into the formatter, regex
          patterns you test, images you compress — none of it transmits
          anywhere. Files and pasted text stay in your browser.
        </li>
        <li>
          <strong>Tool outputs.</strong> The same applies to
          converted/transformed data — it stays in your browser.
        </li>
        <li>
          <strong>Behavioural tracking.</strong> No cookies, no pixel trackers,
          no third-party tag managers, no cross-site profiles.
        </li>
      </ul>
    ),
  },
  {
    id: "requests-you-ask-for",
    title: "Requests you ask for",
    body: (
      <p>
        A few tools can fetch something on your behalf — loading JSON from a
        URL in the JSON formatter, or a token issuer&apos;s public keys in the
        JWT decoder. Your browser fetches it directly from that site; it never
        passes through our servers, and the tool only does it when you ask.
      </p>
    ),
  },
  {
    id: "seo-checker",
    title: "The SEO checker and Load from URL",
    body: (
      <p>
        The exception: when you check a live URL with the SEO checker, or use
        Load from URL in an SEO tool, the URL you enter is sent to our server,
        which fetches that public page and its robots.txt (and, for the SEO
        checker, the headers of the share image and favicon it points to, the
        site&apos;s home page typed with http/https and with/without www, its
        sitemap and its llms.txt) — the way a search engine would — and
        returns them to you. If you press Check links, it also fetches the
        headers of up to 40 links on that page. Only the URL is sent; nothing
        is stored or logged, and it only reaches public sites. In the SEO
        checker&apos;s Paste source mode, your HTML stays in your browser. If
        you press Measure under Core Web Vitals, your browser sends the URL
        directly to Google PageSpeed Insights; that request doesn&apos;t pass
        through us. Link and image previews (in the SEO checker and the Open
        Graph generator) load images directly from other sites, which reveals
        your IP address to those sites.
      </p>
    ),
  },
  {
    id: "what-we-do-collect",
    title: "What we do collect",
    body: (
      <ul className="m-0 flex list-disc flex-col gap-2 pl-5">
        <li>
          <strong>Page-view counts.</strong> Cloudflare Web Analytics counts
          visits in aggregate: the page address, referrer, browser type,
          country and page-load timings. It sets no cookies and stores nothing
          on your device, and nothing you type or paste into a tool is part
          of it.
        </li>
        <li>
          <strong>Access logs.</strong> Standard web server access logs
          (request path, status code, user agent, IP address) for normal site
          operation and abuse prevention. These are retained for 30 days and
          never linked to identity.
        </li>
      </ul>
    ),
  },
  {
    id: "third-parties",
    title: "Third parties",
    body: (
      <p>
        The site is hosted on Vercel, and page views are counted by Cloudflare
        Web Analytics as described above. Fonts are served from our own
        domain, so your browser never contacts Google or any other font
        service. No ad networks, no behavioural profilers.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes",
    body: (
      <p>
        We&apos;ll update this page if any of the above changes. The date below
        tracks the last revision.
      </p>
    ),
  },
];

/**
 * /privacy. Nothing a tool handles leaves the browser, so the policy is brief and
 * honest. Wording is the site owner's policy — restyle freely, but don't
 * rewrite it.
 */
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      lede={
        <>
          <strong className="font-semibold text-text">Short version:</strong>{" "}
          files and pasted text are processed in your browser and never reach
          our servers. Exception: the SEO checker and Load from URL send the
          address you enter (see below).
        </>
      }
      tldr={TLDR}
      sections={RUM_ENABLED ? [...SECTIONS.slice(0, -2), RUM_SECTION, ...SECTIONS.slice(-2)] : SECTIONS}
      lastUpdated="Last updated: 2026-11-23."
    />
  );
}
