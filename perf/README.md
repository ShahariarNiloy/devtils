# Speed harness

Measures every tool against the speed plan's five metrics (longest freeze,
total blocked time, time to result, input delay, breaking point) in a real
browser, on a local production build.

```sh
pnpm build && npx next start -p 3100          # the build under test
pnpm perf:run --smoke                         # check every tool's config: 1 run, smallest case + one hard case
pnpm perf:run                                 # the full stress plan: every tool, every rung, hard cases,
                                              # full speed and 4× CPU throttle, 10 runs per case
pnpm perf:summary                             # → perf/results/summary.{csv,md} + src/lib/perf/benchmarks.json
```

Useful flags for `perf:run`: `--tools a,b` (or `most-used`, `regression`),
`--cases id,id`, `--throttle 1,4`, `--runs 10`, `--max-size <bytes>`,
`--out <csv>`, `--base <url>`, `--headed`.

| Script | What it does |
| --- | --- |
| `perf:run` | Stress plan → one CSV row per run (`perf/results/raw.csv`) |
| `perf:summary` | Median / p95 per case, pass or fail per class bar, breaking points, site data |
| `perf:regress` | Regression check: base vs head, interleaved; see below |
| `perf:trace` | Chrome trace of one case + a summary of its long tasks (`perf/traces/`) |
| `perf:memory` | JSON formatter session memory: repeated 49.9 MB loads, heap after forced GC |

## How a run works

1. A fresh browser context (Playwright's Chromium, temporary profile) opens
   `/tools/<slug>` and waits for the tool's input.
2. The input is generated deterministically (`harness/generators.ts`),
   cached in `perf/.cache/` and fetched by the page from a second local
   port **before** timing starts.
3. The probe (`harness/probe.ts`) marks `perf:input-set`, puts the input in
   the way a user would (paste into CodeMirror, the native value setter for
   textareas, the tool's own `<input type=file>`), and watches the DOM with a
   cheap per-tool "done" check. The first painted frame after it passes is
   `perf:output-ready`.
4. Long tasks (`PerformanceObserver`) give the longest freeze and total
   blocked time; real clicks on the page title while the job runs give the
   input delay (Event Timing); the main-thread JS heap is sampled over CDP.
5. A rung where half or more of the runs fail is the tool's breaking point;
   larger rungs are recorded as `skipped`.

Pass bars follow the doc's class table (`harness/stats.ts`). A case passes a
metric when its 95th percentile is under the bar (input delay: 75th).

## Regression check

```sh
# before you push: the base build (e.g. main) on :3101, your build on :3100, then
pnpm perf:check --base-url http://localhost:3101 --head-url http://localhost:3100
#   5 tools at 1 MB, 4× throttle, 5 runs per side (~5 min); exits 1 on a regression
# the doc's full check: top 10 tools at 1 MB and 10 MB, 10 runs
pnpm perf:regress --base-url http://localhost:3101 --head-url http://localhost:3100
# before/after for named cases (used to show a fix)
pnpm perf:regress --base-url … --head-url … --tools regex-tester --cases size-1MB --throttle 1,4 --name fix-regex
```

Runs alternate between the two builds so drift on the machine hits both.
A regression is a median more than 10% worse, or a case that stopped
working; the check exits 1 and writes `perf/results/regress.md`. With
`--cases`, it only reports, unless `--fail-on-regression` is given.

Everything under `perf/results/` is git-ignored: local output, not used by
the site. The site reads `src/lib/perf/benchmarks.json` (tracked).

## Adding a tool

Add a `ToolConfig` to `harness/tools.ts`: class, top size, ladder, hard
cases, how to put the input in, and a cheap `done` check. Run
`pnpm perf:run --tools <slug> --smoke` to check it.
