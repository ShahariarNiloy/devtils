/**
 * Memory trace of one case: runs it once through the normal runner while
 * sampling the resident memory (RSS) of every browser process this script
 * started, every 250 ms. Unlike the JS-heap figure, this includes workers'
 * WebAssembly memory, decoded images and GPU buffers.
 *
 *   systemd-run --user --scope -p MemoryMax=4G -p MemorySwapMax=0 \
 *     npx tsx perf/harness/memtrace.ts --tool image-compressor --case jpeg12mp-10 [--base URL] [--tag before]
 *
 * Run it inside a memory cap (as above) so a runaway tab is killed in the
 * scope, not by pressuring the whole machine. Writes
 * perf/results/memtrace-<tool>-<case>[-tag].csv and prints the peak.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { parseArgs, runOnce, serveInputs } from "./run";
import { toolBySlug } from "./tools";

interface Proc {
  pid: number;
  ppid: number;
  rssMb: number;
  type: string;
}

function readProcs(): Proc[] {
  const out: Proc[] = [];
  for (const d of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(d)) continue;
    try {
      const status = fs.readFileSync(`/proc/${d}/status`, "utf8");
      const ppid = Number(/PPid:\s+(\d+)/.exec(status)?.[1] ?? 0);
      const rss = Number(/VmRSS:\s+(\d+)/.exec(status)?.[1] ?? 0) / 1024;
      const cmd = fs.readFileSync(`/proc/${d}/cmdline`, "utf8");
      const type = /--type=([\w-]+)/.exec(cmd)?.[1] ?? (cmd.includes("chrom") ? "browser" : "other");
      out.push({ pid: Number(d), ppid, rssMb: rss, type });
    } catch {
      // process exited while reading
    }
  }
  return out;
}

/** Processes descended from `root`. */
function descendants(all: Proc[], root: number): Proc[] {
  const kids = new Map<number, Proc[]>();
  for (const p of all) kids.set(p.ppid, [...(kids.get(p.ppid) ?? []), p]);
  const out: Proc[] = [];
  const stack = [root];
  while (stack.length) {
    for (const k of kids.get(stack.pop() as number) ?? []) {
      out.push(k);
      stack.push(k.pid);
    }
  }
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const get = (n: string, d: string) => {
    const i = argv.indexOf(`--${n}`);
    return i >= 0 ? argv[i + 1] : d;
  };
  const tool = toolBySlug(get("tool", ""));
  if (!tool) throw new Error("--tool required");
  const c = [...tool.ladder, ...tool.hard].find((x) => x.id === get("case", ""));
  if (!c) throw new Error(`--case must be one of ${[...tool.ladder, ...tool.hard].map((x) => x.id).join(", ")}`);
  const base = get("base", "http://localhost:3100");
  const rate = Number(get("throttle", "1"));
  const tag = get("tag", "");
  const opts = { ...parseArgs(["--tools", tool.slug, "--runs", "1", "--throttle", String(rate)]), base, timeoutMs: Number(get("timeout", "120000")) };

  const samples: { t: number; total: number; renderer: number; gpu: number; procs: number }[] = [];
  const t0 = Date.now();
  let stop = false;
  const sampler = (async () => {
    while (!stop) {
      const tree = descendants(readProcs(), process.pid).filter((p) => p.type !== "other");
      samples.push({
        t: Date.now() - t0,
        total: Math.round(tree.reduce((s, p) => s + p.rssMb, 0)),
        renderer: Math.round(Math.max(0, ...tree.filter((p) => p.type === "renderer").map((p) => p.rssMb))),
        gpu: Math.round(tree.filter((p) => p.type === "gpu-process").reduce((s, p) => s + p.rssMb, 0)),
        procs: tree.length,
      });
      await new Promise((r) => setTimeout(r, 250));
    }
  })();

  const server = await serveInputs();
  const browser = await chromium.launch({ args: ["--disable-extensions", "--no-first-run"] });
  const r = await runOnce(browser, opts, tool, c, rate, server.url);
  stop = true;
  await sampler;
  await browser.close();
  server.close();

  const peak = samples.reduce((m, s) => (s.total > m.total ? s : m), samples[0]);
  const peakRenderer = Math.max(...samples.map((s) => s.renderer));
  const dir = path.resolve(__dirname, "..", "results");
  const file = path.join(dir, `memtrace-${tool.slug}-${c.id}${tag ? `-${tag}` : ""}.csv`);
  fs.writeFileSync(file, "t_ms,total_rss_mb,largest_renderer_mb,gpu_mb,processes\n" + samples.map((s) => `${s.t},${s.total},${s.renderer},${s.gpu},${s.procs}`).join("\n") + "\n");
  console.log(
    `${tool.slug} · ${c.label}${tag ? ` · ${tag}` : ""}: ${r.status}${r.detail ? ` (${r.detail.slice(0, 80)})` : ""}, time to result ${Math.round(r.timeToResult)} ms. ` +
      `Peak RSS ${peak.total} MB at ${(peak.t / 1000).toFixed(1)} s (largest renderer ${peakRenderer} MB). Trace: ${path.relative(process.cwd(), file)}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
