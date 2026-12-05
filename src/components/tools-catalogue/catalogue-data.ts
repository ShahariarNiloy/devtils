/**
 * Data for the v2 /tools catalogue. Pure — no React. Runs on the server;
 * the client component receives the plain, serializable result.
 *
 * The registry stays the source of truth for which tools exist, their
 * category and whether they're live. This module adds the presentation the
 * v2 mockup defines per tool: a short glyph, a task tag for the filter
 * pills, a one-line description, and (for JSON converters) a short label.
 * A tool added to the registry without an entry here still shows up, with
 * a derived glyph and its registry description.
 */

import { IMPLEMENTED_TOOL_SLUGS } from "@/lib/implemented-tools";
import { getToolBySlug, SHOWCASE_TOOLS, type Tool, type ToolCategory } from "@/lib/tools-registry";
import { conversionLabel, IMAGE_CONVERSIONS } from "@/lib/tools/image-conversions";
import { COMING_NEXT } from "@/components/home/landing-data";
import { CATEGORY_TINT, type Tint } from "@/lib/tools/presentation";

import type { Task } from "./catalogue-types";
import { CATEGORY_GLYPH, TOOL_PRESENTATION as META } from "@/lib/tools/presentation";

export type { Task };

/** Panel order and header glyphs (JSON is the full-width panel). */
const PANEL_ORDER: ToolCategory[] = ["Text", "Compare", "Code", "Time", "Data", "Encoding", "Security", "Design", "Calc", "SEO", "Image", "Network"];

export interface CatalogueRow {
  slug: string;
  name: string;
  glyph: string;
  desc: string;
  task: Task | null;
  live: boolean;
  /** Search fields (lib/tools/search, the same search as the ⌘K palette). */
  label?: string;
  category: string;
  tags: readonly string[];
  conv?: { dir: "out" | "in"; short: string };
}

export interface CatalogueSection {
  id: string;
  name: ToolCategory;
  glyph: string;
  tint: Tint;
  rows: CatalogueRow[];
  /** Format-pair pages shown as "Convert" chips under the rows (Image). */
  converts?: CatalogueRow[];
}

function toRow(t: Tool): CatalogueRow {
  const m = META[t.slug];
  const desc = m?.desc ?? (m?.conv ? "" : t.description);
  return {
    slug: t.slug,
    name: t.name,
    glyph: m?.glyph ?? t.name.slice(0, 2),
    desc,
    task: m?.task ?? null,
    live: IMPLEMENTED_TOOL_SLUGS.has(t.slug),
    label: m?.label,
    category: t.category,
    tags: t.tags,
    conv: m?.conv,
  };
}

const sectionFor = (cat: ToolCategory): CatalogueSection => ({
  id: cat.toLowerCase().replace(/\./g, "-"),
  name: cat,
  glyph: CATEGORY_GLYPH[cat] ?? cat.slice(0, 2),
  tint: CATEGORY_TINT[cat],
  rows: SHOWCASE_TOOLS.filter((t) => t.category === cat).map(toRow),
});

/** Converter chips follow META's order (most-used targets first). */
const META_ORDER = Object.keys(META);
const jsonBase = sectionFor("JSON");
export const JSON_SECTION: CatalogueSection = {
  ...jsonBase,
  // Plain rows keep registry order; converters come after, in META order.
  rows: jsonBase.rows
    .map((r, i) => ({ r, key: r.conv ? 1000 + META_ORDER.indexOf(r.slug) : i }))
    .sort((a, b) => a.key - b.key)
    .map(({ r }) => r),
};

/** Remaining categories with at least one catalogued tool, in mockup order. */
const extraCats = [...new Set(SHOWCASE_TOOLS.map((t) => t.category))].filter(
  (c) => c !== "JSON" && !PANEL_ORDER.includes(c),
);
/** The image converter's pair pages: not showcased (one tool), but listed as chips. */
const IMAGE_CONVERTS: CatalogueRow[] = IMAGE_CONVERSIONS.flatMap((c) => {
  const t = getToolBySlug(c.slug);
  if (!t) return [];
  const label = conversionLabel(c);
  return [{ ...toRow(t), name: label, desc: "", conv: { dir: "out" as const, short: label } }];
});

export const OTHER_SECTIONS: CatalogueSection[] = [...PANEL_ORDER, ...extraCats]
  .map(sectionFor)
  .map((s) => (s.name === "Image" ? { ...s, converts: IMAGE_CONVERTS } : s))
  .filter((s) => s.rows.length > 0);

export const TOTAL = SHOWCASE_TOOLS.length;
export const LIVE = SHOWCASE_TOOLS.filter((t) => IMPLEMENTED_TOOL_SLUGS.has(t.slug)).length;

export interface FeaturedCard {
  slug: string;
  name: string;
  glyph: string;
  desc: string;
  /** The card's own hue ("r g b"), so the eight "Most used" cards each read differently. */
  hue: string;
  /** Where its glow starts (radial-gradient position). */
  at: string;
}
/**
 * Muted hues at the palette's lightness (none shouts): the four category
 * accents plus plum, blue, gold and mint. Each card also lights from its
 * own corner, so the two rows don't read as a repeated pattern.
 */
export const MOST_USED: FeaturedCard[] = [
  { slug: "json-formatter", name: "JSON formatter", glyph: "{}", desc: "Format and validate", hue: "224 160 114", at: "0% 0%" },
  { slug: "json-to-typescript", name: "JSON → TypeScript", glyph: "TS", desc: "Types from any payload", hue: "111 166 175", at: "100% 0%" },
  { slug: "diff-checker", name: "Diff checker", glyph: "±", desc: "Compare two texts", hue: "173 185 154", at: "0% 100%" },
  { slug: "jwt-decoder", name: "JWT decoder", glyph: "JWT", desc: "Decode tokens safely", hue: "208 128 112", at: "100% 100%" },
  { slug: "image-compressor", name: "Image compressor", glyph: "⇲", desc: "Smaller files, real sizes", hue: "182 146 204", at: "100% 0%" },
  { slug: "image-converter", name: "Image converter", glyph: "⇄", desc: "JPG, PNG, WebP, AVIF, HEIC", hue: "122 156 220", at: "0% 0%" },
  { slug: "json-diff", name: "JSON diff", glyph: "±", desc: "Compare two documents", hue: "214 184 112", at: "100% 100%" },
  { slug: "base64", name: "Base64", glyph: "64", desc: "Encode and decode", hue: "120 186 158", at: "0% 100%" },
];

export const ROADMAP = COMING_NEXT.map((c) => c.name);
