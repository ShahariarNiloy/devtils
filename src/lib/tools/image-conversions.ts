/**
 * The image converter's pages: the hub and one page per format pair. Pure
 * data, shared by the converter (preset per page), the /tools catalogue and
 * the Image category page (their "Convert" chips).
 */

export const IMAGE_CONVERTER_SLUG = "image-converter";

export type ImageFormatId = "jpg" | "png" | "webp" | "avif" | "heic";
export type ImageTargetId = Exclude<ImageFormatId, "heic">;

export const IMAGE_FORMAT_LABEL: Record<ImageFormatId, string> = {
  jpg: "JPG",
  png: "PNG",
  webp: "WebP",
  avif: "AVIF",
  heic: "HEIC",
};

/** Every format-pair page, most-searched first (the order they're linked in). */
export const IMAGE_CONVERSIONS: readonly { slug: string; from: ImageFormatId; to: ImageTargetId }[] = [
  { slug: "png-to-jpg", from: "png", to: "jpg" },
  { slug: "jpg-to-png", from: "jpg", to: "png" },
  { slug: "heic-to-jpg", from: "heic", to: "jpg" },
  { slug: "webp-to-png", from: "webp", to: "png" },
  { slug: "webp-to-jpg", from: "webp", to: "jpg" },
  { slug: "png-to-webp", from: "png", to: "webp" },
  { slug: "jpg-to-webp", from: "jpg", to: "webp" },
  { slug: "heic-to-png", from: "heic", to: "png" },
  { slug: "avif-to-jpg", from: "avif", to: "jpg" },
  { slug: "avif-to-png", from: "avif", to: "png" },
  { slug: "png-to-avif", from: "png", to: "avif" },
  { slug: "jpg-to-avif", from: "jpg", to: "avif" },
];

/** "PNG → JPG" */
export const conversionLabel = (c: { from: ImageFormatId; to: ImageTargetId }) =>
  `${IMAGE_FORMAT_LABEL[c.from]} → ${IMAGE_FORMAT_LABEL[c.to]}`;
