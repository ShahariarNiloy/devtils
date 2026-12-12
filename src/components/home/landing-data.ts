/**
 * Shared landing data: the honest tool count, the "Coming next" categories
 * (used by the request page) and the home page FAQ. Pure data, no React.
 */

import { CATEGORIES, TOOLS } from "@/lib/tools-registry";
import { DISTINCT_LIVE_TOOL_COUNT, IMPLEMENTED_TOOL_SLUGS } from "@/lib/implemented-tools";
import type { ToolCategory } from "@/lib/tools-registry";

import { CATEGORY_TINT } from "@/lib/tools/presentation";

/**
 * Honest counts. "Live" counts real implemented tools — the SEO alias
 * routes (px-to-rem, rem-to-px, …) share one component and aren't extra
 * tools, so they're excluded by keeping only showcase registry entries.
 */
const liveTools = TOOLS.filter((t) => t.showcase && IMPLEMENTED_TOOL_SLUGS.has(t.slug));
export const LIVE_COUNT = DISTINCT_LIVE_TOOL_COUNT;

/** Categories with nothing shipped yet → the "Coming next" panel. */
const COMING_META: Partial<Record<ToolCategory, { glyph: string; blurb: string }>> = {
  PDF: { glyph: "¶", blurb: "Merge, split, compress — locally" },
  Data: { glyph: "▦", blurb: "CSV and data wrangling" },
  "Next.js": { glyph: "▲", blurb: "Framework helpers" },
  React: { glyph: "⚛", blurb: "Component utilities" },
};
/**
 * Only categories with a written blurb are featured (the panel is a 2×2
 * grid), and a category drops out automatically once it has a live tool.
 */
export const COMING_NEXT = CATEGORIES.flatMap((c) => {
  const meta = COMING_META[c];
  if (!meta || liveTools.some((t) => t.category === c)) return [];
  return [{ name: c, tint: CATEGORY_TINT[c], glyph: meta.glyph, blurb: meta.blurb }];
});

export const LANDING_FAQ: { q: string; a: string }[] = [
  {
    q: "Are my files really never uploaded?",
    a: "Never. Every tool works inside this page — PDFs, photos, tokens and JSON stay on your device. You can watch the Network tab in DevTools to check.",
  },
  { q: "Is it free?", a: "Yes. Every tool is free, forever, with no paid plan and no account." },
  { q: "Do I need an account?", a: "No. Open a tool and use it." },
  {
    q: "Are there caps or watermarks?",
    a: "No daily caps, no sign-up and no watermark on what you make. Tools that take files do have a size limit, and each tool page shows the largest input we have tested.",
  },
  {
    q: "Can I paste tokens or keys?",
    a: "That's what it's built for. Processing happens locally, so secrets stay on your machine.",
  },
];
