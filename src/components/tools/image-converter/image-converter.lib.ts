import {
  DEFAULT_BUDGET_KB,
  DEFAULT_PNG_OPTIMIZATION_LEVEL,
  DEFAULT_PNG_QUANTIZATION_QUALITY,
  SUPPORTED_INPUT_MIME_TYPES,
  type OutputMime,
} from "../image-compressor/image-compressor.constants";
import type { CompressionSettings } from "../image-compressor/image-compressor.types";
import {
  IMAGE_CONVERSIONS,
  IMAGE_CONVERTER_SLUG,
  IMAGE_FORMAT_LABEL,
  type ImageFormatId,
  type ImageTargetId,
} from "@/lib/tools/image-conversions";

/**
 * Image converter: pure helpers. The hub (`image-converter`) and the
 * format-pair pages (`png-to-jpg`, …) are one tool; a pair page presets the
 * target format and names its source in the copy. Conversion itself runs in
 * the image compressor's worker pool (same decoders, encoders, colour
 * handling), with settings that say "convert", not "shrink" (see
 * `convertSettings`).
 */

export type FormatId = ImageFormatId;
export type TargetId = ImageTargetId;

export const TARGET_MIME: Record<TargetId, OutputMime> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

export const FORMAT_LABEL = IMAGE_FORMAT_LABEL;

/** Output-format picker: label + what it's for. */
export const TARGETS: readonly { id: TargetId; label: string; sub: string }[] = [
  { id: "jpg", label: "JPG", sub: "Opens anywhere" },
  { id: "png", label: "PNG", sub: "Lossless" },
  { id: "webp", label: "WebP", sub: "Small, for the web" },
  { id: "avif", label: "AVIF", sub: "Smallest" },
];

export const PAIRS = IMAGE_CONVERSIONS;
export const HUB_SLUG = IMAGE_CONVERTER_SLUG;

/** What a page presets: the source it names (null on the hub) and the target. */
export function presetFor(slug: string): { from: FormatId | null; to: TargetId } {
  const pair = PAIRS.find((p) => p.slug === slug);
  return pair ? { from: pair.from, to: pair.to } : { from: null, to: "jpg" };
}

/** Quality levels for lossy targets, mapped onto the compressor's modes. */
export type QualityId = "maximum" | "high" | "small";
export const QUALITIES: readonly { id: QualityId; label: string; sub: string }[] = [
  { id: "maximum", label: "Best", sub: "largest file, for print or editing" },
  { id: "high", label: "High", sub: "looks the same as the original" },
  { id: "small", label: "Smaller", sub: "lighter files for the web" },
];

/**
 * Engine settings for a conversion: always deliver the target format at the
 * source size. No resizing, no "keep the original if smaller", lossless PNG.
 */
export function convertSettings(to: TargetId, quality: QualityId): CompressionSettings {
  return {
    qualityMode: quality,
    customQuality: 85,
    pngMode: "lossless",
    pngQuantizationQuality: DEFAULT_PNG_QUANTIZATION_QUALITY,
    pngOptimizationLevel: DEFAULT_PNG_OPTIMIZATION_LEVEL,
    outputFormat: TARGET_MIME[to],
    goal: "quality",
    budgetKb: DEFAULT_BUDGET_KB,
    neverBigger: false,
    resize: { enabled: false, width: null, height: null, lockAspectRatio: true },
  };
}

// ── Files ────────────────────────────────────────────────────────────────

const EXT_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
};

/** A file's input mime: a supported `File.type`, else by extension (HEIC often arrives with no type). */
export function inputMime(name: string, type: string): string | null {
  if ((SUPPORTED_INPUT_MIME_TYPES as readonly string[]).includes(type)) return type;
  const ext = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
  return EXT_MIME[ext] ?? null;
}

/** "PNG", "HEIC", … for a mime. */
export function mimeLabel(mime: string): string {
  const label: Record<string, string> = {
    "image/jpeg": "JPG",
    "image/png": "PNG",
    "image/webp": "WebP",
    "image/avif": "AVIF",
    "image/gif": "GIF",
    "image/heic": "HEIC",
    "image/heif": "HEIF",
  };
  return label[mime] ?? (mime.replace(/^image\//, "").toUpperCase() || "Image");
}

/** Whether a browser `<img>` can show this source before conversion (HEIC: only Safari). */
export function canPreview(mime: string): boolean {
  return mime !== "image/heic" && mime !== "image/heif";
}

/** "holiday.heic" → "holiday.jpg" (unsafe filename characters replaced). */
export function outputName(name: string, to: TargetId): string {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name).replace(/[/\\:*?"<>|]/g, "_").trim().slice(0, 200) || "image";
  return `${base}.${to}`;
}

/** Unique names inside a ZIP: later duplicates get " (2)", " (3)"… (case-insensitive). */
export function uniqueNames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf(".");
    const base = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : "";
    let out = name;
    for (let n = 2; used.has(out.toLowerCase()); n++) out = `${base} (${n})${ext}`;
    used.add(out.toLowerCase());
    return out;
  });
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0 B";
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(1)} GB`;
}

/** Signed size change, honest both ways: "−72%" smaller, "+18%" larger. */
export function sizeChange(before: number, after: number): { text: string; larger: boolean } {
  if (before <= 0) return { text: "", larger: false };
  const pct = Math.round(((after - before) / before) * 100);
  if (pct === 0) return { text: "±0%", larger: false };
  return { text: pct > 0 ? `+${pct}%` : `−${-pct}%`, larger: pct > 0 };
}

// ── What a page accepts ──────────────────────────────────────────────────

/** Input mimes each nameable source covers (HEIC pages also take HEIF). */
const SOURCE_MIMES: Record<FormatId, readonly string[]> = {
  jpg: ["image/jpeg"],
  png: ["image/png"],
  webp: ["image/webp"],
  avif: ["image/avif"],
  heic: ["image/heic", "image/heif"],
};
const SOURCE_EXT: Record<FormatId, string> = {
  jpg: ".jpg,.jpeg",
  png: ".png",
  webp: ".webp",
  avif: ".avif",
  heic: ".heic,.heif",
};
const ALL_ACCEPT =
  ".jpg,.jpeg,.png,.webp,.avif,.gif,.heic,.heif,image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif";

/** Mimes a page converts: its source on a pair page, everything on the hub (null). */
export function acceptedMimes(from: FormatId | null): readonly string[] | null {
  return from ? SOURCE_MIMES[from] : null;
}

/** File-picker `accept` for a page (extensions and mimes, as OS pickers vary). */
export function acceptAttr(from: FormatId | null): string {
  return from ? `${SOURCE_EXT[from]},${SOURCE_MIMES[from].join(",")}` : ALL_ACCEPT;
}

/** The nameable source format of a mime, if any (GIF has no pair page). */
export function formatOfMime(mime: string): FormatId | null {
  const hit = (Object.keys(SOURCE_MIMES) as FormatId[]).find((f) => SOURCE_MIMES[f].includes(mime));
  return hit ?? null;
}

/** Where to send files this page doesn't take: their own pair page for this target, else the hub. */
export function pageFor(from: FormatId | null, to: TargetId): { slug: string; label: string } {
  const pair = from ? PAIRS.find((p) => p.from === from && p.to === to) : undefined;
  if (pair) return { slug: pair.slug, label: `${FORMAT_LABEL[pair.from]} to ${FORMAT_LABEL[pair.to]}` };
  return { slug: HUB_SLUG, label: "Image converter" };
}
