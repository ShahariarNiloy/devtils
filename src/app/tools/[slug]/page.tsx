/* eslint-disable react-hooks/static-components */
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { HomeFooter } from "@/components/layout/home-footer";
import { ComingSoon } from "@/components/layout/coming-soon";
import { ToolJsonLd } from "@/components/shared/tool-jsonld";
import { IMPLEMENTED_TOOL_SLUGS } from "@/lib/implemented-tools";
import { ToolRenderer } from "@/components/tool-loaders";
import { getToolBySlug, TOOLS } from "@/lib/tools-registry";
import { META_DESCRIPTIONS } from "@/lib/tools/meta-descriptions";
import { SEO_TITLES } from "@/lib/tools/seo-titles";
import { RelatedReading } from "@/components/blog/related-reading";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { OG_HEIGHT, OG_WIDTH, ogImagePath } from "@/lib/og/url";
import { testedLimitFor } from "@/lib/perf/results";

/**
 * Statically pre-render only the LIVE tools. The other 151 registry
 * entries are unbuilt placeholders — pre-generating them would hand
 * crawlers thin / doorway content. Showcase-but-unbuilt entries still
 * render on-demand and get `robots: { index: false }` so any crawler
 * that does reach them stops following.
 */
export function generateStaticParams() {
  return TOOLS.filter((t) => IMPLEMENTED_TOOL_SLUGS.has(t.slug)).map((t) => ({
    slug: t.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = getToolBySlug(slug);
  if (!tool) return { title: "Not found" };

  const isLive = IMPLEMENTED_TOOL_SLUGS.has(slug);
  const canonical = `/tools/${slug}`;
  const suffix = isLive ? "" : " (coming soon)";
  // Search title: the words people search for (see seo-titles.ts).
  const title = isLive ? (SEO_TITLES[slug] ?? tool.name) : `${tool.name}${suffix}`;
  // Longer search description when the short registry one would be thin.
  const description = META_DESCRIPTIONS[slug] ?? tool.description;
  // Resolved at build time: returns `/og/<slug>.png` when the file
  // exists in `public/og/`, else falls back to `/og/default.png`.
  const ogImage = ogImagePath(slug);

  return {
    title,
    description,
    alternates: { canonical },
    keywords: tool.tags,
    openGraph: {
      type: "website",
      url: `${SITE_URL}${canonical}`,
      title: `${tool.name} · ${SITE_NAME}`,
      description,
      siteName: SITE_NAME,
      images: [
        {
          url: ogImage,
          width: OG_WIDTH,
          height: OG_HEIGHT,
          alt: `${tool.name} · ${SITE_NAME}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${tool.name} · ${SITE_NAME}`,
      description,
      images: [ogImage],
    },
    // Unbuilt tools render the ComingSoon placeholder — flag them as
    // noindex so the bare "this is coming" page doesn't compete with the
    // live tools for ranking.
    robots: isLive
      ? { index: true, follow: true }
      : { index: false, follow: true },
  };
}

/** The tool, plus its measured maximum input (shown in the header, linked to /benchmarks). */
function withLimit<T extends { slug: string }>(tool: T): T & { testedLimit?: string } {
  const testedLimit = testedLimitFor(tool.slug);
  return testedLimit ? { ...tool, testedLimit } : tool;
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tool = getToolBySlug(slug);
  if (!tool) notFound();
  const isLive = IMPLEMENTED_TOOL_SLUGS.has(slug);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip text-base leading-[1.55]">
      <ToolJsonLd tool={tool} isLive={isLive} />
      {/* Live tools draw the site bar themselves (ToolShell), with their title inside. */}
      {isLive ? null : <Header variant="tool" />}
      <main id="main" className="flex-1">
        {isLive ? <ToolRenderer slug={slug} tool={withLimit(tool)} /> : <ComingSoon tool={tool} />}
        {isLive ? <RelatedReading slug={slug} /> : null}
      </main>
      <HomeFooter variant="compact" wide />
    </div>
  );
}
