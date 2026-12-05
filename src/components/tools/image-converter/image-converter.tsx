"use client";

import { Check, ChevronDown, Download, ImagePlus, Loader2, RotateCw, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { memo, useCallback, useRef } from "react";
import { ToolShell } from "@/components/layout/tool-shell";
import { LineArt } from "@/components/illustrations/line-art";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/primitives/dropdown-menu";
import { ToolContent } from "@/components/shared/tool-content";
import { cn } from "@/lib/cn";
import type { Tool } from "@/lib/tools-registry";
import { useImageDrop, usePasteImages } from "../image-compressor/components/drop-zone";
import { Segmented, Setting } from "../pdf-shared/controls";
import { IMAGE_CONVERTER_SEO } from "./content";
import {
  acceptAttr,
  acceptedMimes,
  FORMAT_LABEL,
  formatBytes,
  formatOfMime,
  HUB_SLUG,
  mimeLabel,
  pageFor,
  PAIRS,
  presetFor,
  QUALITIES,
  sizeChange,
  TARGETS,
  type QualityId,
  type TargetId,
} from "./image-converter.lib";
import { useImageConverter, type Item, type Refused } from "./use-image-converter";
import { KeyCombo } from "@/components/shared/mod-key";

/** What each target means for the user's files. */
const TARGET_NOTE: Record<TargetId, string> = {
  jpg: "JPG has no transparency: see-through areas become white.",
  png: "Lossless, transparency kept. PNG files are usually larger than JPG, WebP or AVIF.",
  webp: "Transparency kept. Opens in every current browser.",
  avif: "Transparency kept. The smallest files; a little slower to convert.",
};

const ACCEPTS_ALL = ["JPG", "PNG", "WebP", "AVIF", "GIF", "HEIC"];

/** Workspace height: one screen, like the other file tools. */
const BODY_H = "lg:h-[max(var(--ws-min,520px),calc(100dvh-var(--chrome-top,165px)-55px))]";

/**
 * Image converter — the hub (`image-converter`) and every format-pair page
 * (`png-to-jpg`, …). A pair page presets the target and names its source;
 * any supported image converts on any page. Files convert as soon as
 * they're added (image compressor's worker pool) and again when the format
 * or quality changes. Each image can take its own format.
 */
export function ImageConverter({ tool }: { tool: Tool }) {
  const preset = presetFor(tool.slug);
  const seo = IMAGE_CONVERTER_SEO[tool.slug] ?? IMAGE_CONVERTER_SEO[HUB_SLUG];
  const router = useRouter();
  const sourceLabel = preset.from ? FORMAT_LABEL[preset.from] : null;
  // A pair page converts only its source format; other files get pointed
  // to the page that takes them (their own pair for the current target).
  const onRefused = useCallback(
    ({ count, mimes, to }: Refused) => {
      const kinds = mimes.map(mimeLabel).join(", ");
      const go = pageFor(mimes.length === 1 ? formatOfMime(mimes[0]) : null, to);
      toast.error(`${count} ${kinds} file${count === 1 ? "" : "s"} skipped`, {
        description: `This page converts ${sourceLabel} images only.`,
        action: { label: `Open ${go.label}`, onClick: () => router.push(`/tools/${go.slug}`) },
      });
    },
    [router, sourceLabel],
  );
  const s = useImageConverter(preset.to, acceptedMimes(preset.from), onRefused);
  const inputRef = useRef<HTMLInputElement>(null);
  const { addFiles } = s;
  const onFiles = useCallback((files: File[]) => addFiles(files), [addFiles]);
  const drop = useImageDrop(onFiles);
  usePasteImages(onFiles);
  const choose = useCallback(() => inputRef.current?.click(), []);

  const done = s.items.filter((it) => it.status === "done" && it.out);
  const working = s.items.filter((it) => it.status === "working").length;
  const before = done.reduce((n, it) => n + it.file.size, 0);
  const after = done.reduce((n, it) => n + (it.out?.size ?? 0), 0);
  const target = FORMAT_LABEL[s.to];
  const mixed = new Set(done.map((it) => it.out?.to)).size > 1;

  // "Your images: 3 PNG · 1 HEIC"
  const sources = Object.entries(
    s.items.reduce<Record<string, number>>((acc, it) => {
      const k = mimeLabel(it.mime);
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    }, {}),
  );

  const things = mixed ? "images" : `${FORMAT_LABEL[done[0]?.out?.to ?? s.to]}${done.length === 1 ? "" : "s"}`;
  let action = `Download ${done.length} ${things}`;
  if (done.length > 1 && s.downloadAs === "zip") action += " as ZIP";
  if (!s.items.length) action = "Choose images to convert";

  return (
    <ToolShell tool={tool} titleStyle="inline" relatedSlugs={seo.relatedSlugs}>
      <div
        id="tool"
        {...drop.handlers}
        className={cn(
          "relative overflow-hidden rounded-[18px] bg-[#101010] shadow-window-tool transition-shadow",
          drop.hover && "shadow-[0_0_0_2px_var(--color-cat-teal)]",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={acceptAttr(preset.from)}
          multiple
          className="hidden"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            if (e.target.files?.length) onFiles(Array.from(e.target.files));
            e.target.value = "";
          }}
        />

        <div className="grid lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* images */}
          <div className={cn("flex min-w-0 flex-col", BODY_H)}>
            {s.items.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border-subtle bg-toolbar px-3.5 py-2.5">
                <span className="text-[13px] font-semibold text-text">
                  {s.items.length} image{s.items.length === 1 ? "" : "s"}
                </span>
                <span className="text-[12.5px] text-text-faint">{working > 0 ? `converting ${working}…` : `${done.length} ready`}</span>
                <span className="grow" />
                <button
                  type="button"
                  onClick={choose}
                  className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 px-2.5 text-xs font-semibold text-text-strong hover:border-white/25 max-sm:min-h-10"
                >
                  <ImagePlus size={13} aria-hidden className="text-cat-teal" />
                  {sourceLabel ? `Add ${sourceLabel} images` : "Add images"}
                </button>
                <button
                  type="button"
                  onClick={s.clear}
                  className="min-h-8 cursor-pointer rounded-lg px-2.5 text-xs text-text-tertiary hover:bg-white/6 hover:text-text max-sm:min-h-10"
                >
                  Clear all
                </button>
              </div>
            )}
            <div className="min-h-0 grow overflow-auto p-4">
              {s.items.length ? (
                <ul aria-label="Images" className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,210px),1fr))] gap-3 p-0">
                  {s.items.map((it) => (
                    <Tile
                      key={it.id}
                      item={it}
                      mainTarget={s.to}
                      onDownload={s.downloadOne}
                      onRemove={s.remove}
                      onRetry={s.retry}
                      onTarget={s.changeItemTarget}
                    />
                  ))}
                  <li className="flex">
                    <button
                      type="button"
                      onClick={choose}
                      className="flex min-h-[220px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-white/14 text-[13px] font-semibold text-text-tertiary transition-colors hover:border-cat-teal/50 hover:text-text"
                    >
                      <ImagePlus size={22} aria-hidden className="text-cat-teal" />
                      Add more
                    </button>
                  </li>
                </ul>
              ) : (
                <EmptyState from={sourceLabel} to={target} hover={drop.hover} onChoose={choose} />
              )}
            </div>
          </div>

          {/* settings */}
          <div className={cn("flex min-w-0 flex-col border-t border-border-subtle lg:border-t-0 lg:border-l", BODY_H)}>
            <div className="flex min-h-0 grow flex-col lg:overflow-auto">
              <Setting
                first
                title="Convert to"
                hint={
                  <>
                    {TARGET_NOTE[s.to]}
                    {s.items.length > 1 && <> Any image can be saved as another format from its card.</>}
                  </>
                }
              >
                <FormatCards value={s.to} onChange={s.changeTarget} />
                {/* PNG is lossless, so quality only shows for JPG, WebP and AVIF. */}
                {s.to !== "png" && <QualityLine value={s.quality} onChange={s.changeQuality} />}
              </Setting>
              {sources.length > 0 && (
                <Setting title="Your images">
                  <span className="flex flex-wrap gap-1.5">
                    {sources.map(([k, n]) => (
                      <span key={k} className="rounded-md bg-white/6 px-2 py-0.5 font-mono text-xs text-text-strong">
                        {n} {k}
                      </span>
                    ))}
                  </span>
                </Setting>
              )}
              {done.length > 1 && (
                <Setting title="Download as">
                  <Segmented
                    label="Download as"
                    value={s.downloadAs}
                    onChange={s.setDownloadAs}
                    cols="grid-cols-2"
                    options={[
                      { id: "zip", label: "One ZIP" },
                      { id: "files", label: "Separate files" },
                    ]}
                  />
                </Setting>
              )}
              <p className="m-0 border-t border-border-subtle p-3.5 text-xs leading-normal text-text-faint">
                Dimensions stay the same. Animated GIF or WebP: the first frame is converted. Photos keep their orientation;
                camera and location data are not copied.
              </p>
            </div>
            <div className="flex flex-col gap-2 border-t border-border-subtle bg-[#121211] p-3.5">
              <span className="text-[12.5px] text-text-key">
                {done.length > 0 && (
                  <>
                    {formatBytes(before)} → {formatBytes(after)}
                    <Change before={before} after={after} />
                  </>
                )}
                {!done.length && (working ? `Converting ${working} image${working === 1 ? "" : "s"}…` : "Nothing converted yet")}
              </span>
              <button
                type="button"
                onClick={s.items.length ? () => void s.downloadAll() : choose}
                disabled={s.items.length > 0 && !done.length}
                className="btn-action min-h-[46px] cursor-pointer truncate rounded-[11px] px-3 text-[14.5px] font-bold disabled:cursor-default disabled:opacity-40"
              >
                {action}
              </button>
              <span className="text-center text-[11.5px] text-text-faint">No upload · no daily cap · no watermark</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border-subtle bg-toolbar px-3.5 py-[9px] font-mono text-[11.5px] text-text-faint">
          <span className="text-success-text">● Converted on this device</span>
          <span>{done.length ? `${done.length} of ${s.items.length} ready` : ""}</span>
          <span className="grow" />
          <span>0 bytes uploaded</span>
        </div>
      </div>

      <OtherConversions current={tool.slug} />
      <ToolContent {...seo} />
    </ToolShell>
  );
}

// ── Empty state ──────────────────────────────────────────────────────────

/** Source file → target file, line-art. One clay accent: the arrow. */
function ConvertArt({ from, to }: { from: string; to: string }) {
  const card = (x: number, label: string) => (
    <g>
      <path d={`M${x} 22h44l16 16v62a8 8 0 0 1-8 8H${x}a8 8 0 0 1-8-8V30a8 8 0 0 1 8-8z`} stroke="var(--illus-strong)" />
      <path d={`M${x + 44} 22v16h16`} stroke="var(--illus-mid)" />
      <path d={`M${x + 2} 92l14-12 10 8 12-12 22 18`} stroke="var(--illus-faint)" />
      <circle cx={x + 16} cy={52} r={5} stroke="var(--illus-mid)" />
      <text x={x + 28} y={126} textAnchor="middle" fill="var(--illus-text)" fontSize="12" fontWeight="600">
        {label}
      </text>
    </g>
  );
  return (
    <LineArt viewBox="0 0 240 136" className="w-[220px] sm:w-[260px]">
      {card(20, from)}
      <path d="M100 64h40" stroke="var(--illus-accent)" className="illus-flow" />
      <path d="M132 56l8 8-8 8" stroke="var(--illus-accent)" />
      {card(164, to)}
    </LineArt>
  );
}

function EmptyState({ from, to, hover, onChoose }: { from: string | null; to: string; hover: boolean; onChoose: () => void }) {
  return (
    <div
      className={cn(
        "flex h-full min-h-[380px] flex-col items-center justify-center gap-5 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors",
        hover ? "border-cat-teal/70 bg-cat-teal/6" : "border-white/10",
      )}
    >
      <ConvertArt from={from ?? "Any"} to={to} />
      <div className="flex flex-col gap-1.5">
        <p className="m-0 text-[21px] font-bold tracking-[-0.01em] text-text">
          {from ? `Drop ${from} images, get ${to}s` : `Drop images, get ${to}s`}
        </p>
        <p className="m-0 text-sm text-text-tertiary">
          or paste with <kbd className="rounded-[5px] border border-white/12 px-1.5 py-px font-mono text-xs text-text-muted"><KeyCombo keys="⌘V" /></kbd> · as many
          as you like · converted on your device, never uploaded
        </p>
      </div>
      <button
        type="button"
        onClick={onChoose}
        className="btn-action inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[11px] px-5 text-[15px] font-semibold"
      >
        <ImagePlus size={16} aria-hidden />
        Choose images
      </button>
      {from ? (
        <span className="text-xs text-text-faint">
          {from} only on this page ·{" "}
          <Link href={`/tools/${HUB_SLUG}`} className="text-cat-teal underline-offset-2 hover:underline">
            other formats
          </Link>
        </span>
      ) : (
        <span className="flex flex-wrap justify-center gap-1.5" aria-label="Accepted formats">
          {ACCEPTS_ALL.map((f) => (
            <span key={f} className="rounded-md border border-white/8 px-2 py-0.5 font-mono text-[11px] text-text-faint">
              {f}
            </span>
          ))}
        </span>
      )}
    </div>
  );
}

// ── Settings ─────────────────────────────────────────────────────────────

/** The main target: four format cards (a radio group). */
function FormatCards({ value, onChange }: { value: TargetId; onChange: (t: TargetId) => void }) {
  return (
    <div role="radiogroup" aria-label="Convert to" className="grid grid-cols-2 gap-2">
      {TARGETS.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(t.id)}
            className={cn(
              "relative flex min-h-[64px] cursor-pointer flex-col items-start justify-center gap-0.5 rounded-xl border px-3 py-2.5 text-left transition-colors",
              on ? "border-cat-teal/70 bg-cat-teal/10" : "border-white/8 bg-[#0d0d0c] hover:border-white/20",
            )}
          >
            <span className={cn("font-mono text-[17px] font-semibold tracking-tight", on ? "text-text" : "text-text-strong")}>{t.label}</span>
            <span className="text-[11.5px] text-text-faint">{t.sub}</span>
            {on && (
              <span aria-hidden className="absolute top-2 right-2 flex size-4 items-center justify-center rounded-full bg-cat-teal text-[#0b0b0a]">
                <Check size={11} strokeWidth={3} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Quality as one quiet line under the format cards: "Quality  High · looks
 * the same as the original ▾". The default suits nearly everyone; the menu
 * is there for print (Best) or the web (Smaller).
 */
function QualityLine({ value, onChange }: { value: QualityId; onChange: (q: QualityId) => void }) {
  const cur = QUALITIES.find((q) => q.id === value) ?? QUALITIES[1];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="mt-1 flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg border border-white/8 px-3 text-left text-[12.5px] transition-colors hover:border-white/20 max-sm:min-h-11">
        <span className="font-semibold text-text-tertiary">Quality</span>
        <span className="min-w-0 grow truncate">
          <span className="font-semibold text-text">{cur.label}</span>
          <span className="text-text-faint"> · {cur.sub}</span>
        </span>
        <ChevronDown size={14} aria-hidden className="shrink-0 text-text-faint" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)]">
        {QUALITIES.map((q) => (
          <DropdownMenuItem key={q.id} onSelect={() => onChange(q.id)} className="items-start py-2">
            <span className="flex grow flex-col">
              <span className="font-semibold text-text">{q.label}</span>
              <span className="text-xs text-text-faint">{q.sub}</span>
            </span>
            {q.id === value && <Check size={14} aria-hidden className="mt-0.5 text-cat-teal" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Change({ before, after }: { before: number; after: number }) {
  const c = sizeChange(before, after);
  if (!c.text) return null;
  return (
    <span className={cn("ml-1 font-mono text-xs font-semibold", c.larger ? "text-warning-text" : "text-success-text")}>
      {c.larger && <TriangleAlert size={11} aria-hidden className="mr-0.5 inline align-[-1px]" />}
      {c.text}
    </span>
  );
}

// ── Image card ───────────────────────────────────────────────────────────

const ICC_NOTE: Partial<Record<string, string>> = {
  lost: "Colour profile couldn't be kept; colours may shift slightly.",
  cmyk: "CMYK source: colours are converted approximately.",
};

/** One image: preview, its own format picker, before → after, actions. */
const Tile = memo(function Tile({
  item,
  mainTarget,
  onDownload,
  onRemove,
  onRetry,
  onTarget,
}: {
  item: Item;
  mainTarget: TargetId;
  onDownload: (id: string) => void;
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
  onTarget: (id: string, to: TargetId | null) => void;
}) {
  const to = item.override ?? mainTarget;
  // Small thumbnails only: a full-size <img> per tile kept a decoded 12 MP bitmap each.
  const thumb = item.out?.thumb ?? item.preview;
  const iccNote = item.out ? ICC_NOTE[item.out.icc] : undefined;
  return (
    <li className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-white/8 bg-[#0d0d0c]">
      <div className="relative flex aspect-[4/3] items-center justify-center bg-[repeating-conic-gradient(#1a1a18_0_25%,#121211_0_50%)] bg-[length:14px_14px]">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL, nothing for next/image to optimise
          <img src={thumb} alt="" className="size-full object-contain" />
        ) : (
          <span className="font-mono text-sm font-semibold text-text-tertiary">{mimeLabel(item.mime)}</span>
        )}
        {item.status === "working" && (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/55 text-xs font-semibold text-white">
            <Loader2 size={20} aria-hidden className="animate-spin" />
            Converting to {FORMAT_LABEL[to]}…
          </span>
        )}
        {item.status === "error" && (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 px-3 text-center text-xs text-[#f5bfb1]">
            {item.error}
            <button
              type="button"
              onClick={() => onRetry(item.id)}
              className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white/12 px-2.5 font-semibold text-white hover:bg-white/20"
            >
              <RotateCw size={12} aria-hidden />
              Try again
            </button>
          </span>
        )}
        <button
          type="button"
          onClick={() => onRemove(item.id)}
          aria-label={`Remove ${item.file.name}`}
          className="absolute top-2 right-2 flex size-8 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-sm:size-10 max-sm:opacity-100"
        >
          <X size={14} aria-hidden />
        </button>
      </div>

      <div className="flex min-w-0 flex-col gap-2 p-2.5">
        <span className="truncate font-mono text-[12.5px] text-text" title={item.file.name}>
          {item.out?.name ?? item.file.name}
        </span>
        <SaveAs value={to} own={item.override !== null} mainTarget={mainTarget} onChange={(t) => onTarget(item.id, t)} />
        <div className="flex items-center gap-2">
          {/* Each value stays on one line; the pieces wrap between them. */}
          <span className="flex min-w-0 grow flex-wrap items-baseline gap-x-1 text-xs text-text-faint">
            <span className="whitespace-nowrap">
              <span className="font-mono text-text-tertiary">{mimeLabel(item.mime)}</span> {formatBytes(item.file.size)}
            </span>
            {item.status === "done" && item.out && (
              <>
                <span aria-hidden>→</span>
                <span className="whitespace-nowrap">
                  <span className="font-mono text-text-tertiary">{FORMAT_LABEL[item.out.to]}</span>{" "}
                  <span className="text-text-strong">{formatBytes(item.out.size)}</span>
                </span>
                <span className="whitespace-nowrap">
                  <Change before={item.file.size} after={item.out.size} />
                </span>
              </>
            )}
          </span>
          {item.status === "done" && item.out && (
            <button
              type="button"
              onClick={() => onDownload(item.id)}
              aria-label={`Download ${item.out.name}`}
              className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 px-2.5 text-xs font-semibold text-text-strong hover:border-white/25 hover:text-text max-sm:min-h-10"
            >
              <Download size={13} aria-hidden />
              Save
            </button>
          )}
        </div>
        {iccNote && (
          <span className="inline-flex items-start gap-1 text-[11.5px] leading-snug text-warning-text">
            <TriangleAlert size={11} aria-hidden className="mt-0.5 shrink-0" />
            {iccNote}
          </span>
        )}
      </div>
    </li>
  );
});

/**
 * An image's own format, as four visible buttons with a "Save as" label
 * (a hidden menu read as decoration). Follows the main "Convert to" until
 * changed here; then it's marked and "Use main" undoes it.
 */
function SaveAs({
  value,
  own,
  mainTarget,
  onChange,
}: {
  value: TargetId;
  own: boolean;
  mainTarget: TargetId;
  onChange: (t: TargetId | null) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-baseline gap-2 text-[11.5px]">
        <span className="font-semibold text-text-tertiary">Save as</span>
        {own && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="cursor-pointer text-cat-teal underline-offset-2 hover:underline"
          >
            Use main ({FORMAT_LABEL[mainTarget]})
          </button>
        )}
      </span>
      <div
        role="radiogroup"
        aria-label="Save this image as"
        className={cn("grid grid-cols-4 gap-0.5 rounded-lg border p-0.5", own ? "border-cat-teal/45" : "border-white/8")}
      >
        {TARGETS.map((t) => {
          const on = t.id === value;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(t.id)}
              className={cn(
                "min-h-[30px] cursor-pointer rounded-md font-mono text-[11.5px] font-semibold transition-colors max-sm:min-h-10",
                on && own && "bg-cat-teal/20 text-text",
                on && !own && "bg-selected text-text",
                !on && "text-text-faint hover:bg-white/5 hover:text-text",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Links to every other conversion page (and the hub): navigation for people, crawl paths for search. */
function OtherConversions({ current }: { current: string }) {
  const links = [
    ...(current === HUB_SLUG ? [] : [{ slug: HUB_SLUG, label: "Any format" }]),
    ...PAIRS.filter((p) => p.slug !== current).map((p) => ({ slug: p.slug, label: `${FORMAT_LABEL[p.from]} → ${FORMAT_LABEL[p.to]}` })),
  ];
  return (
    <nav aria-label="Other image conversions" className="flex flex-wrap items-center gap-2" data-full-window-hide>
      <span className="mr-1 text-[13px] font-semibold text-text-tertiary">More conversions</span>
      {links.map((l) => (
        <Link
          key={l.slug}
          href={`/tools/${l.slug}`}
          className="surface-key inline-flex min-h-8 items-center rounded-[8px] px-2.5 font-mono text-xs text-text-strong transition-colors hover:text-text max-sm:min-h-10"
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
