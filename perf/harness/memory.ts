/**
 * Session memory check for the JSON formatter (the doc's finding "memory
 * reached about 660 MB over a session"). Loads the 49.9 MB file N times in
 * one page, then clears the input, forcing a garbage collection after each
 * step and reading the main thread's JS heap. A heap that keeps growing
 * after GC means earlier documents are kept alive (a leak); one that falls
 * back means the browser just hadn't reclaimed it yet.
 *
 *   pnpm perf:memory [--base URL] [--loads 4] [--size-mb 49.9]
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { jsonRecords, MB } from "./generators";
import { materialise } from "./inputs";
import { installProbe, type StartSpec } from "./probe";
import { serveInputs } from "./run";

function arg(argv: string[], name: string, def: string): string {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : def;
}

async function main() {
  const argv = process.argv.slice(2);
  const base = arg(argv, "base", process.env.PERF_BASE_URL ?? "http://localhost:3100");
  const loads = Number(arg(argv, "loads", "4"));
  const size = Math.round(Number(arg(argv, "size-mb", "49.9")) * MB);
  // A different document each load, like opening a new export each time.
  const files = await Promise.all(
    Array.from({ length: loads }, (_, k) => materialise({ key: `json-records-${size}-seed${k + 1}`, name: "records.json", as: "text", make: () => jsonRecords(size, k + 1) })),
  );

  const server = await serveInputs();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript({ content: `var __name = (f) => f; (${installProbe.toString()})();` });
  await page.goto(`${base}/tools/json-formatter`, { waitUntil: "load" });
  await page.waitForSelector('.cm-content[aria-label="JSON input"]');
  await page.waitForTimeout(500);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  const heap = async () => {
    await cdp.send("HeapProfiler.collectGarbage");
    await page.waitForTimeout(300);
    await cdp.send("HeapProfiler.collectGarbage");
    const { metrics } = await cdp.send("Performance.getMetrics");
    return Math.round((metrics.find((m) => m.name === "JSHeapUsedSize")?.value ?? 0) / MB);
  };

  const rows: string[] = [`baseline (page loaded): ${await heap()} MB`];
  const outHead = `head(q('[aria-label="Output view"]').parentElement.parentElement, 600)`;
  // Loaded = the output shows a tree root and differs from the previous document.
  const loaded = `return changed() && /root\\[\\d/.test(${outHead});`;
  for (let i = 1; i <= loads; i++) {
    const [id] = await page.evaluate((u) => window.__perf.load([{ url: u, as: "blob", name: "records.json" }]), `${server.url}/${path.basename(files[i - 1])}?name=records.json`);
    // Fetched as a Blob, so the page's copy of the input isn't on the JS heap.
    await page.evaluate((s) => window.__perf.start(s), { input: { kind: "file", selector: "#tool-body input[type=file]", payloads: [id] }, done: loaded, signature: `return ${outHead};` } satisfies StartSpec);
    const m = await page.evaluate(() => window.__perf.wait(120_000, 500));
    rows.push(`after load ${i}: ${await heap()} MB (load ${m.status}, ${Math.round(m.timeToResult)} ms)`);
  }
  await page.evaluate(() => {
    const b = document.querySelector<HTMLButtonElement>('#tool-body button[aria-label="Clear input"]');
    b?.click();
  });
  await page.waitForTimeout(1000);
  rows.push(`after Clear input: ${await heap()} MB`);
  await browser.close();
  server.close();

  const out = [`JSON formatter session memory — ${loads} loads of ${(size / MB).toFixed(1)} MB, main-thread JS heap after forced GC`, ...rows].join("\n");
  console.log(out);
  const dir = path.resolve(__dirname, "..", "results");
  fs.mkdirSync(dir, { recursive: true });
  const tag = arg(argv, "tag", "");
  fs.writeFileSync(path.join(dir, `memory${tag ? `-${tag}` : ""}.txt`), out + "\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
