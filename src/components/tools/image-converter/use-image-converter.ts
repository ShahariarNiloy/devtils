"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { MAX_FILE_SIZE_BYTES, WORKER_POOL_SIZE } from "../image-compressor/image-compressor.constants";
import { describeCompressionError, toCompressionError } from "../image-compressor/image-compressor.errors";
import type { IccStatus } from "../image-compressor/image-compressor.types";
import { createWorkerPool, type WorkerPool } from "../image-compressor/worker-pool";
import {
  canPreview,
  convertSettings,
  formatBytes,
  inputMime,
  outputName,
  uniqueNames,
  type QualityId,
  type TargetId,
} from "./image-converter.lib";

export interface Converted {
  blob: Blob;
  url: string;
  size: number;
  name: string;
  /** The format this result is in (an image's own choice or the main one). */
  to: TargetId;
  width: number;
  height: number;
  icc: IccStatus;
}

export interface Item {
  id: string;
  file: File;
  mime: string;
  /** Object URL of the source when the browser can show it, else null (HEIC). */
  preview: string | null;
  /** This image's own format, overriding the main "Convert to"; null follows it. */
  override: TargetId | null;
  status: "working" | "done" | "error";
  out?: Converted;
  error?: string;
}

export type DownloadAs = "zip" | "files";

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  try {
    a.click();
  } finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/**
 * Converter state: files, the main target format and quality, and any
 * per-image format override. Each file runs through the image compressor's
 * worker pool (created on first use, so an empty page loads no codecs).
 * Changing a setting cancels the affected in-flight jobs and converts those
 * images again; a result that lands for stale settings is dropped.
 */
/** Files a page refused: how many, and the formats they were. */
export interface Refused {
  count: number;
  mimes: string[];
  /** The main target at the time, to point at the matching pair page. */
  to: TargetId;
}

export function useImageConverter(
  initialTarget: TargetId,
  /** Mimes this page converts (a pair page's source); null takes every supported format. */
  accepted: readonly string[] | null,
  onRefused: (r: Refused) => void,
) {
  const [items, setItems] = useState<Item[]>([]);
  const [to, setTo] = useState<TargetId>(initialTarget);
  const [quality, setQuality] = useState<QualityId>("high");
  const [downloadAs, setDownloadAs] = useState<DownloadAs>("zip");

  const poolRef = useRef<WorkerPool | null>(null);
  /** id → in-flight job and the settings key it was started with. */
  const jobs = useRef(new Map<string, { jobId: string; key: string }>());
  /** Settings the latest job for each file must match to be accepted. */
  const current = useRef({ to: initialTarget, quality: "high" as QualityId });
  /** Source of truth for callbacks; `items` state mirrors it for rendering. */
  const itemsRef = useRef<Item[]>([]);
  const update = useCallback((fn: (list: Item[]) => Item[]) => {
    itemsRef.current = fn(itemsRef.current);
    setItems(itemsRef.current);
  }, []);

  const pool = useCallback(() => {
    poolRef.current ??= createWorkerPool(WORKER_POOL_SIZE);
    return poolRef.current;
  }, []);

  const patch = useCallback(
    (id: string, next: (it: Item) => Item) => update((list) => list.map((it) => (it.id === id ? next(it) : it))),
    [update],
  );

  const start = useCallback(
    async (item: Pick<Item, "id" | "file" | "mime" | "override">) => {
      const target = item.override ?? current.current.to;
      const q = current.current.quality;
      const key = `${target}:${q}`;
      const prev = jobs.current.get(item.id);
      if (prev) poolRef.current?.cancel(prev.jobId);
      const buffer = await item.file.arrayBuffer();
      const job = pool().compress(buffer, item.mime, convertSettings(target, q));
      jobs.current.set(item.id, { jobId: job.id, key });
      try {
        const [res] = await job.promise;
        if (jobs.current.get(item.id)?.key !== key) return;
        jobs.current.delete(item.id);
        const blob = new Blob([res.buffer], { type: res.mimeType });
        const out: Converted = {
          blob,
          url: URL.createObjectURL(blob),
          size: res.newSize,
          name: outputName(item.file.name, target),
          to: target,
          width: res.dimensions.width,
          height: res.dimensions.height,
          icc: res.iccStatus,
        };
        patch(item.id, (it) => {
          if (it.out) URL.revokeObjectURL(it.out.url);
          return { ...it, status: "done", out, error: undefined };
        });
      } catch (err) {
        const e = toCompressionError(err);
        if (e.kind === "cancelled" || jobs.current.get(item.id)?.key !== key) return;
        jobs.current.delete(item.id);
        patch(item.id, (it) => ({ ...it, status: "error", error: describeCompressionError(e).hint }));
      }
    },
    [pool, patch],
  );

  /** Convert the images `which` selects again with the current settings. */
  const restart = useCallback(
    (which: (it: Item) => boolean) => {
      update((list) => list.map((it) => (which(it) ? { ...it, status: "working", error: undefined } : it)));
      for (const it of itemsRef.current) if (which(it)) void start(it);
    },
    [start, update],
  );

  const addFiles = useCallback(
    (files: readonly File[]) => {
      const added: Item[] = [];
      const refused: string[] = [];
      let unsupported = 0;
      let tooBig = 0;
      for (const file of files) {
        const mime = inputMime(file.name, file.type);
        if (!mime) {
          unsupported++;
          continue;
        }
        if (accepted && !accepted.includes(mime)) {
          refused.push(mime);
          continue;
        }
        if (file.size > MAX_FILE_SIZE_BYTES) {
          tooBig++;
          continue;
        }
        added.push({
          id: newId(),
          file,
          mime,
          preview: canPreview(mime) ? URL.createObjectURL(file) : null,
          override: null,
          status: "working",
        });
      }
      if (unsupported) toast.error(`${unsupported} file${unsupported === 1 ? " isn't" : "s aren't"} an image this tool reads`, { description: "JPG, PNG, WebP, AVIF, GIF and HEIC work." });
      if (refused.length) onRefused({ count: refused.length, mimes: [...new Set(refused)], to: current.current.to });
      if (tooBig) toast.error(`${tooBig} file${tooBig === 1 ? " is" : "s are"} over ${formatBytes(MAX_FILE_SIZE_BYTES)}`);
      if (!added.length) return;
      update((list) => [...list, ...added]);
      for (const it of added) void start(it);
    },
    [accepted, onRefused, start, update],
  );

  const changeTarget = useCallback(
    (next: TargetId) => {
      if (next === current.current.to) return;
      current.current = { ...current.current, to: next };
      setTo(next);
      // Images with their own format keep it.
      restart((it) => it.override === null);
    },
    [restart],
  );

  /** One image's format: a target overrides the main one; null follows it again. */
  const changeItemTarget = useCallback(
    (id: string, next: TargetId | null) => {
      const it = itemsRef.current.find((x) => x.id === id);
      if (!it) return;
      const override = next === current.current.to ? null : next;
      if (override === it.override) return;
      update((list) => list.map((x) => (x.id === id ? { ...x, override } : x)));
      restart((x) => x.id === id);
    },
    [restart, update],
  );

  const changeQuality = useCallback(
    (next: QualityId) => {
      if (next === current.current.quality) return;
      current.current = { ...current.current, quality: next };
      setQuality(next);
      // PNG is lossless: quality doesn't change its output.
      restart((it) => (it.override ?? current.current.to) !== "png");
    },
    [restart],
  );

  const release = useCallback((it: Item) => {
    const job = jobs.current.get(it.id);
    if (job) poolRef.current?.cancel(job.jobId);
    jobs.current.delete(it.id);
    if (it.preview) URL.revokeObjectURL(it.preview);
    if (it.out) URL.revokeObjectURL(it.out.url);
  }, []);

  const remove = useCallback(
    (id: string) => {
      const it = itemsRef.current.find((x) => x.id === id);
      if (it) release(it);
      update((list) => list.filter((x) => x.id !== id));
    },
    [release, update],
  );

  const clear = useCallback(() => {
    for (const it of itemsRef.current) release(it);
    update(() => []);
  }, [release, update]);

  const retry = useCallback(
    (id: string) => {
      const it = itemsRef.current.find((x) => x.id === id);
      if (!it) return;
      patch(id, (x) => ({ ...x, status: "working", error: undefined }));
      void start(it);
    },
    [patch, start],
  );

  const downloadOne = useCallback((id: string) => {
    const it = itemsRef.current.find((x) => x.id === id);
    if (it?.out) save(it.out.blob, it.out.name);
  }, []);

  const downloadAll = useCallback(async () => {
    const done = itemsRef.current.flatMap((it) => (it.out && it.status === "done" ? [it.out] : []));
    if (!done.length) return;
    const names = uniqueNames(done.map((o) => o.name));
    if (done.length === 1 || downloadAs === "files") {
      // One click per file; browsers may ask once to allow several downloads.
      done.forEach((o, i) => setTimeout(() => save(o.blob, names[i]), i * 150));
      return;
    }
    const id = toast.loading(`Packaging ${done.length} files…`);
    try {
      const { downloadZip } = await import("client-zip");
      const zip = await downloadZip(done.map((o, i) => ({ name: names[i], input: o.blob, lastModified: new Date() }))).blob();
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const formats = new Set(done.map((o) => o.to));
      save(zip, `converted-${formats.size === 1 ? done[0].to : "images"}-${stamp}.zip`);
      toast.success(`Downloaded ${done.length} files`, { id });
    } catch (err) {
      toast.error(`Download failed: ${err instanceof Error ? err.message : "unknown error"}`, { id });
    }
  }, [downloadAs]);

  // Leaving the page: stop the workers and free every object URL.
  useEffect(() => {
    const live = itemsRef;
    return () => {
      poolRef.current?.terminate();
      for (const it of live.current) {
        if (it.preview) URL.revokeObjectURL(it.preview);
        if (it.out) URL.revokeObjectURL(it.out.url);
      }
    };
  }, []);

  return {
    items,
    to,
    quality,
    downloadAs,
    setDownloadAs,
    addFiles,
    changeTarget,
    changeQuality,
    changeItemTarget,
    remove,
    clear,
    retry,
    downloadOne,
    downloadAll,
  };
}
