/**
 * Generates N distinct 12-megapixel JPEG "phone photos" (4000 × 3000,
 * quality 0.9, ~3–5 MB each) into perf/.cache/photos/, once. They are
 * encoded by the browser (OffscreenCanvas), since Node has no JPEG
 * encoder. Run it inside a memory cap; it holds one photo at a time.
 *
 *   npx tsx perf/harness/photos.ts [count]
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

export const PHOTO_DIR = path.resolve(__dirname, "..", ".cache", "photos");
export const photoPath = (k: number) => path.join(PHOTO_DIR, `photo-${String(k).padStart(3, "0")}.jpg`);

/** Runs in the page: draws one photo-like 4000 × 3000 image and returns it as a base64 JPEG. */
async function draw(seed: number): Promise<string> {
  const w = 4000;
  const h = 3000;
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  // A photo-like image: soft gradients, shapes and fine noise (so JPEG has detail to keep).
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, `hsl(${(seed * 37) % 360} 60% 55%)`);
  g.addColorStop(1, `hsl(${(seed * 37 + 140) % 360} 50% 35%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  let s = seed * 9973 + 1;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = `hsla(${rnd() * 360} 60% ${30 + rnd() * 50}% / 0.35)`;
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h, 20 + rnd() * 300, 0, Math.PI * 2);
    ctx.fill();
  }
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 24;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  const blob = await c.convertToBlob({ type: "image/jpeg", quality: 0.9 });
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function ensurePhotos(count: number): Promise<string[]> {
  fs.mkdirSync(PHOTO_DIR, { recursive: true });
  const missing = Array.from({ length: count }, (_, k) => k).filter((k) => !fs.existsSync(photoPath(k)));
  if (missing.length) {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.goto("about:blank");
    for (const k of missing) {
      // Evaluated as a string with a no-op `__name`: tsx's keepNames helper isn't defined in the page.
      const b64 = (await page.evaluate(`var __name = (f) => f; (${draw.toString()})(${k + 1})`)) as string;
      fs.writeFileSync(photoPath(k), Buffer.from(b64, "base64"));
    }
    await browser.close();
  }
  return Array.from({ length: count }, (_, k) => photoPath(k));
}

if (require.main === module) {
  ensurePhotos(Number(process.argv[2] ?? "100")).then((files) => {
    const total = files.reduce((n, f) => n + fs.statSync(f).size, 0);
    console.log(`${files.length} photos, ${(total / 1024 / 1024).toFixed(0)} MB, in ${PHOTO_DIR}`);
  });
}
