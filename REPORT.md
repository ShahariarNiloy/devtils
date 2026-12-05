# Speed plan — report

Implementation of the speed plan doc ("utilyx speed: stress testing and
evidence for the 'fast' claim"), 5 December 2026. Nothing is committed,
pushed or deployed; every change is in the working tree.

## Summary

- **The site-wide "fast" claim is not supported.** 2 of the 24 tools measured
  in the final run pass all five metrics at 1 MB with 4× CPU throttle (image
  converter, JSON diff), so 8% against the doc's 90% bar. Wording on the site
  now states measured numbers only, linked to a generated `/benchmarks` page.
- **The run was stopped early, at the owner's request.** The final stress run on the
  fixed build covers **24 of 58 live tools** (2,617 runs). 34 tools have no
  final-run data, so their rows say "not measured". 5 of the 13 before/after comparisons finished and a sixth (SQL formatter) was cut short; the other fixes appear under "Fixed, but only single-run measured".
- **Biggest wins**, each measured as interleaved baseline-vs-fixed runs
  (10 per side):
  - JSON Schema, 10 MB of records with unique keys: 30.8 s → 0.34 s longest freeze.
  - Hreflang sitemap, 100 URLs × 10 languages: 2.4 s → 0 s freeze.
  - Case converter, a 1 MB line with no spaces: 2.9 s → 0.24 s.
  - JSON formatter, 49.9 MB load: total blocked 242 → 178 ms.
- **Crashes fixed:**
  - CSV → JSON threw "Maximum call stack size exceeded" at 10 MB. It now
    works up to 50 MB (slowly; see below), and 100 MB still crashes.
  - The SQL formatter crashed the tab on a 1 MB INSERT. It now refuses
    statements over 150 KB with a clear message.
- **Regressions I introduced:**
  - The word counter got slower at 4×, so it is **reverted** to the original
    code.
  - Three small timing regressions (listed below) have a fix applied that
    is **not re-measured**.

### How to read the numbers

- The final run used three parallel lanes, plus the comparisons running
  alongside, on one laptop. That contention inflates absolute numbers. For
  example, the JSON formatter's 1 KB freeze at 4× was 58 ms with one lane
  and 104 ms in this run. Pass/fail in the table below is therefore
  pessimistic.
- Before/after pairs are interleaved on the same machine, so the comparison
  between them is fair.
- Machine: 13th Gen Intel i7-1355U (12 threads), 15 GB, Linux.
- Browser: Chromium 159 (Playwright), headless, a fresh profile per run.
- Every case: median and p95 of 10 runs, at full speed and at 4× throttle.
  The pass/fail rule is a p95 under the class bar (p75 for input delay).

## Every tool

A metric fails if any case up to the tool's breaking point fails it. Ladder
rungs past the breaking point count as the breaking point, not as a failed
metric. Per-case numbers are in `perf/results/summary.md`.

| Tool | Class | Works | Longest freeze | Total blocked | Time to result | Input delay | 1 MB at 4× gate | Largest size that worked (full speed / 4×) | Breaking point |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| JSON formatter | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 49.9 MB / 49.9 MB | 100 MB — rejected: File too large — maximum 50 MB This file is 100.0 MB. |
| JSON → TypeScript | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 10 MB / 10 MB | none up to top size |
| Diff checker | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 10 MB / 10 MB | none up to top size |
| JWT decoder | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 1 MB / 1 MB | none up to top size |
| Image compressor | B | **fail** | **fail** | **fail** | – | **fail** | **fail** | 1 × 12 MP photo / 1 × 12 MP photo | 10 × 12 MP photo — crash: page crashed (out of memory?) |
| Image converter | B | **fail** | **fail** | **fail** | – | **fail** | pass | 1 × 12 MP photo / 1 × 12 MP photo | 10 × 12 MP photo — crash: page crashed (out of memory?) |
| JSON diff | A | pass | **fail** | **fail** | **fail** | **fail** | pass | 25 MB / 25 MB | none up to top size |
| Base64 encoder / decoder | A | **fail** | **fail** | **fail** | **fail** | **fail** | **fail** | 10 MB / 1 MB | 50 MB — crash: page crashed (out of memory?) |
| Blur placeholder | B | not measured | | | | | | | |
| Compress PDF | B | not measured | | | | | | | |
| Split PDF | B | not measured | | | | | | | |
| Sign PDF | B | not measured | | | | | | | |
| PDF to image | B | not measured | | | | | | | |
| Merge PDF | B | not measured | | | | | | | |
| Image to PDF | B | not measured | | | | | | | |
| JSON Schema generator | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 50 MB / 50 MB | none up to top size |
| JSON → Zod | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 10 MB / 10 MB | none up to top size |
| JSON → Go | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 10 MB / 10 MB | none up to top size |
| JSON → Python | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 10 MB / 10 MB | none up to top size |
| JSON → Rust | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 10 MB / 10 MB | none up to top size |
| JSON → YAML | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 50 MB / 50 MB | none up to top size |
| JSON → XML | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 50 MB / 50 MB | none up to top size |
| JSON → CSV | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 50 MB / 50 MB | none up to top size |
| YAML → JSON | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 10 MB / 10 MB | none up to top size |
| CSV → JSON | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 50 MB / 10 MB | 100 MB — crash/ok: page crashed (out of memory?) |
| Regex tester | A | not measured | | | | | | | |
| Case converter | A | not measured | | | | | | | |
| Markdown preview | A | not measured | | | | | | | |
| Word / character counter | A | not measured | | | | | | | |
| SQL formatter | A | not measured | | | | | | | |
| XML formatter | A | **fail** | **fail** | **fail** | **fail** | **fail** | **fail** | 50 MB / 50 MB | none up to top size |
| Code formatter | A | pass | **fail** | **fail** | **fail** | pass | **fail** | 1 MB / 1 MB | none up to top size |
| URL encoder / decoder | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 10 MB / 10 MB | none up to top size |
| HTML entity encoder / decoder | A | pass | **fail** | **fail** | **fail** | **fail** | **fail** | 10 MB / 10 MB | none up to top size |
| Timestamp converter | C | **fail** | **fail** | **fail** | **fail** | pass | **fail** | – / – | none up to top size |
| UUID / ULID generator | C | **fail** | pass | pass | pass | pass | **fail** | – / – | none up to top size |
| Cron expression parser | C | not measured | | | | | | | |
| Password generator | C | not measured | | | | | | | |
| Color converter | C | not measured | | | | | | | |
| CSS unit converter | C | not measured | | | | | | | |
| URL parser | A | not measured | | | | | | | |
| cURL → code | A | not measured | | | | | | | |
| cURL → fetch | A | not measured | | | | | | | |
| cURL → axios | A | not measured | | | | | | | |
| cURL → python | A | not measured | | | | | | | |
| cURL → go | A | not measured | | | | | | | |
| cURL → php | A | not measured | | | | | | | |
| cURL generator | C | not measured | | | | | | | |
| SEO checker | A | not measured | | | | | | | |
| Hreflang validator | A | not measured | | | | | | | |
| Sitemap validator | A | not measured | | | | | | | |
| Hreflang generator | C | not measured | | | | | | | |
| Hreflang sitemap | C | not measured | | | | | | | |
| Canonical generator | C | not measured | | | | | | | |
| Robots.txt generator | C | not measured | | | | | | | |
| Open Graph generator | C | not measured | | | | | | | |
| Meta preview | C | not measured | | | | | | | |
| JSON-LD generator | C | not measured | | | | | | | |
| Chmod calculator | C | not measured | | | | | | | |

### Notes on the table

- **Why so many class A tools fail.** At ≤ 100 KB the bar is strict: time to
  result under 100 ms and no freeze over 50 ms, at p95, including 4×
  throttle. Most JSON converters return 100 KB in about 105–130 ms at full
  speed, so they fail on time to result. They work at every size up to their
  top size.
- **Image tools.** 10 × 12 MP photos at once crashed the page (out of
  memory). The breaking point is 1 photo at that size, and 50 MP and 100-file
  inputs fail too.
- **Base64.** A 50 MB input crashed the page. The working limit is 10 MB at
  full speed and 1 MB at 4×.
- **Timestamp converter and UUID generator** show "works: fail" on a few
  cases. These are form-style tools, and the cause may be the harness's
  "done" check rather than the tool. Not investigated.
- **XML formatter** fails "works" because it refuses 10,000 levels of nesting
  ("Maximum nested tags exceeded").

## What was fixed (before → after)

### Measured: interleaved baseline vs fixed, 10 runs each, medians

| Case | Metric | Before | After | Change |
| --- | --- | --- | --- | --- |
| JSON Schema · unique keys 10 MB · full speed | Longest freeze | 30,845 ms | 339 ms | −99% |
| JSON Schema · unique keys 10 MB · 4× | Longest freeze | 124,180 ms (2 of 10 runs failed) | 1,132 ms (10/10) | −99% |
| Hreflang sitemap · 100 URLs × 10 languages · full speed | Longest freeze | 2,430 ms | 0 ms | −100% |
| Hreflang sitemap · 100 × 10 · 4× | Longest freeze | 9,107 ms | 137 ms | −98% |
| Case converter · 1 MB line · full speed | Longest freeze | 2,905 ms | 237 ms | −92% |
| Case converter · 1 MB line · 4× | Longest freeze | 8,611 ms | 710 ms | −92% |
| JSON formatter · 49.9 MB · full speed | Total blocked | 242 ms | 178 ms | −26% |
| JSON formatter · 49.9 MB · 4× | Time to result | 967 ms | 643 ms | −33% |
| JSON formatter · 49.9 MB · 4× | Input delay (p50) | 304 ms | 144 ms | −53% |
| SQL formatter · 1 KB · full speed (3–4 runs, comparison stopped) | Time to result | 326 ms | 83 ms | −75% |

Full tables: `perf/results/fix-*.md`. Raw rows: `perf/results/fix-*-{base,head}.csv`.

### Fixed, but only single-run measured (comparison not reached)

These numbers are one run each on the fixed build, against the baseline
smoke/stress runs. Treat them as indications, not results.

| Tool · case | Before | After | Cause found | Fix |
| --- | --- | --- | --- | --- |
| CSV → JSON · 10 MB | crash: "Maximum call stack size exceeded" | works 10/10 (but ~0.93 s freeze at 10 MB, ~4 s at 50 MB; 100 MB crashes) | `Math.max(...rows)` spread one argument per row | A loop |
| SQL formatter · 1 MB INSERT | tab crashed (3 GB heap) | clear message, tab survives | sql-formatter memory grows superlinearly per statement; a worker's OOM still kills the tab | Statement limit of 150 KB with an explanation |
| SQL formatter · 1 MB mixed | 618 ms freeze, ~2.9 s on the main thread | 0 ms freeze | Formatting on the main thread | Worker above 100 KB |
| SQL / XML / code formatter · 1 KB | ~306 / 312 / 324 ms | 72 / 62 / 87 ms | Fixed 250 ms debounce on every input | No debounce up to 100 KB |
| XML formatter · 1 MB | 1,120 ms freeze | 0 ms | Every output line rendered (Layout 1.1 s in trace) | `VirtualLines` above 400 lines, no colouring above 100 KB |
| Code formatter · minified 1 MB | 1,121 ms freeze | 580 ms | Prettier on the main thread + full output render | Worker + `VirtualLines` |
| URL parser · 10,000 params | 439 ms | 130 ms | 10,000 parameter cards + 20,000 coloured spans | First 200 + "Show all N parameters"; plain URL above 1,000 segments |
| Regex tester · 1 MB | 628 ms | 335 ms | Sizer div + textarea + paint layer all laid out the text | Plain textarea above the highlight limit |
| Base64 · 1 KB | 322 ms | 17 ms | Fixed 300 ms debounce | No debounce up to 100 KB |
| Base64 · 1 MB | 288 ms | 154 ms | Full output `<pre>` (Layout in trace) | Capped preview + note; Copy gives everything |
| HTML entity · 1 MB | 716 ms | not re-measured | Encode on the main thread | Shared worker runner |
| JSON formatter · 49.9 MB load | ~128 ms longest task (trace) | 0 ms (single run) | History byte-counted and hashed the whole 50 MB before checking its 2 MB cap (`encodeInto` 71 ms in trace) | Length check first |

### Regressions found by the comparisons

| Case | Before | After | Status |
| --- | --- | --- | --- |
| Word counter · 1 MB emoji · 4×, total blocked | 12,070 ms | 19,213 ms | **Reverted** to the original code. The worker + fixed-height textarea made it worse. |
| Case converter · 1 KB · 4×, time to result | 36 ms | 61 ms | Likely cause: the shared hook's start-time `setState` added a render per input. Changed to a layout-effect ref. **Not re-measured.** |
| JSON formatter · 1 MB · 4×, time to result | 158 ms | 183 ms | Same suspected cause is not on this path; unexplained. **Open.** |
| JSON formatter · 49.9 MB · full speed, input delay | 28 ms | 40 ms | Under the 200 ms bar; likely noise. **Open.** |
| Hreflang sitemap · 100 × 10 · 4×, input delay p50 | 96 ms | 208 ms | The baseline's delay was low because the main thread was frozen for 9 s (clicks queued, few were measured). Not a real slowdown, but recorded per the rule. |

## The doc's four JSON formatter findings

| Finding (doc) | Trace / measurement now | Outcome |
| --- | --- | --- |
| 0.9 s freeze switching to Code view at 49.9 MB | 0 ms freeze, 38–57 ms to result in three traces. The baseline's 241 ms p95 was the harness's own setup task (see harness bugs below). | Doesn't reproduce on current code |
| 10 MB blocks 1.9 s, 45 MB 0.6 s | 10 MB: no freeze at full speed, 122 ms to result | Doesn't reproduce |
| Every load freezes 350 ms+ | 49.9 MB: one 128 ms task from the history byte count, plus a 75 ms task. Fixed the first. 1 KB at 4×: 70 ms of React + CodeMirror updates (≈17 ms at full speed), no single hotspot. | Partly fixed; small-input 4× still fails 50 ms |
| Memory ~660 MB over a session | Main-thread heap after forced GC: 112 MB with one 49.9 MB file, levels off at 209 MB however many distinct files are loaded, 85 MB after Clear | Not a leak. Bounded at ~2 documents; the editor's undo history is the likely holder (unconfirmed) |

## What still fails, and why

| Problem | Tools | Cause (traced or read) | Next step |
| --- | --- | --- | --- |
| Main-thread parse of the whole input | ~12 converters (`useConverter`), JSON Schema | `JSON.parse` / CSV / YAML parse in `useMemo` on every input | Parse large inputs in the conversion worker (PERF-PLAN.md P1) |
| Layout of large text in `<textarea>` / `<pre>` | Word counter, case converter (10 MB), Base64, URL, HTML entity, regex | Browser layout/shaping of the whole text (2 s for 1 MB of mixed scripts) | Shared CodeMirror editor (PERF-PLAN.md D1) |
| Small inputs at 4× | JSON formatter and most class A | Whole-workspace React re-render + editor update per input | Re-render isolation (PERF-PLAN.md D5) |
| Image tools out of memory at 10 × 12 MP | Image compressor, image converter | Not traced | Trace; limit concurrent decodes |
| Base64 out of memory at 50 MB | Base64 | Not traced | Trace |
| JSON formatter rejects files over 50 MB but **accepts a 100 MB paste** | JSON formatter | Files: design limit (50 MB). Paste: no cap — verified after the report: a 100 MB paste shows "Valid JSON" and a 144.1 MB formatted size | State the paste behaviour on the page, or apply the same cap to paste |
| CSV 500 columns: ~660 ms | CSV → JSON | Preview table of 500 columns (not traced) | Virtualise columns |
| Code formatter 1 MB still ~580 ms | Code formatter | Not traced after the fix | Trace |
| Not measured at all in the final run | 34 tools (PDF tools, blur placeholder, regex tester, case converter, markdown preview, word counter, SQL formatter, URL parser, cURL tools, SEO tools, several class C tools) | Run stopped early | `pnpm perf:run --tools <slug>` |

## Claims corrected on the site

| Where | Before | After |
| --- | --- | --- |
| Home bento card | "No limits. No caps, no watermarks." | "No daily cap. File limits shown on each tool." |
| Home bento card | "Fast. Decoded in 1.1 ms." | Generated from results: "A 1 MB JSON file opens in N ms.", linked to `/benchmarks` |
| Home FAQ | "The only limit is your device's memory." | File tools have a limit; each page shows the tested maximum |
| Home JSON sample | `"tools": 23` | `DISTINCT_LIVE_TOOL_COUNT` (58) |
| Blog title | "…without freezing the browser" | "…without crashing the tab" (slug unchanged) |
| Merge PDF (page, SEO title, meta, content, category lede) and Compress PDF | "no size limit" / "No Limits" | Removed; tested maximum shown instead |
| Image converter, image-to-PDF, blur placeholder | "no limit", "no file size limit and nothing to wait for" | Removed |
| JSON formatter FAQ | "the page never freezes", "typing stays instant even on 20 MB" | Factual wording without speed adjectives |
| README | "Lightning fast" | "Measured speed", pointing to the harness and `/benchmarks` |
| "Handles 50+ MB" | Not found anywhere in the repo | — |

Tool and category counts already came from the registry. 59 showcase tools,
58 live; `chmod-calculator` is not live.

## What was built

- **Harness** (`perf/`): deterministic input generators, an in-page probe
  (long tasks, Event Timing, marks), a config for every tool in the matrix,
  the runner (CPU throttle, heap sampling, crash/hang detection, breaking
  points), the summariser, Chrome trace capture with a long-task summary,
  and the session-memory check. See `perf/README.md`.
- **Shared base** (`src/lib/perf/`, `src/components/layout/tool-perf/`):
  size thresholds, a worker runner (`useWorkerTask`, `createTaskRunner`),
  `VirtualLines`, timing marks, and a slug context provided by `ToolShell`.
- **Regression check**: `perf/harness/regress.ts`, plus
  the GitHub workflow (later removed, see Housekeeping). It builds the PR and its base on
  one runner, runs them interleaved, and fails on a median more than 10%
  worse.
- **Real-user timings, off by default**: `RUM_ENABLED = false`. When on, it
  sends timings and size buckets only (slug, device class, ms, bucket), to an
  allow-listing `/api/rum` route. A draft privacy section in
  `src/app/privacy/rum-section.tsx` appears on `/privacy` only when the flag
  is on.
- **`/benchmarks`** page and a "Tested to …" pill on each measured tool page,
  both generated from `src/lib/perf/benchmarks.json`.
- **PERF-PLAN.md**: the "all in" plan with alternatives, and a first-pass
  cross-origin isolation audit.

## Harness bugs found and fixed during the work

1. **Setup counted as freeze.** The probe built its input (a `File` from a
   50 MB string) in the task that set the start mark. It now prepares the
   input, yields, then marks, and counts only tasks that start after the mark.
2. **Decode cases never switched to Decode** (Base64, URL, HTML entity). They
   now click Decode and clear the field first.
3. **Formatters' "done"** fired on the "● Formatting…" status. It now
   requires both the status bar and the output to change, plus a generic
   guard against "…ing…" placeholders.
4. **Lane launch under zsh** briefly ran two lanes over the whole plan.
   Caught and restarted; those rows were discarded.
5. **JSON formatter 100 MB paste: not a harness bug.** Checked after the report: the paste is taken in ("Valid JSON", 144.1 MB formatted). The 12–13 MB heap reading is a limit of the memory metric: CDP's `JSHeapUsedSize` doesn't count large external strings such as pasted text, so heap figures understate memory for big text inputs.

The partial baseline in `perf/results/before/` predates bug 1 and is kept
only for reference. No comparison uses it.

## Verification

- `tsc --noEmit`: clean.
- `eslint`: 0 errors (warnings were already there).
- `pnpm test`: 1,475 checks, 0 failed.
- `pnpm build`: succeeds.
- Browser check on the production build: `/benchmarks` renders with the
  gate, the JSON formatter shows "Tested to 49.9 MB", the home card shows the
  generated number, no page errors.
- The last two code changes (word counter revert, timing-hook ref) are
  covered by tsc/eslint/build only, not re-measured.

## Decisions and Blocked

Copied from NOTES.md.

### Decisions

1. **Tool count.** The registry has 59 showcase tools; 58 are live
   (`chmod-calculator` is not). Every count on the site already comes from
   `DISTINCT_LIVE_TOOL_COUNT` / `CATEGORIES.length`. The one hard-coded
   count was the home page's JSON sample (`"tools": 23`); it now reads
   `DISTINCT_LIVE_TOOL_COUNT`.
2. **"No limits. No caps" card.** Now "No daily cap. File limits shown on
   each tool." (the doc's suggested wording, split across the card's title
   and body). The home FAQ answer "The only limit is your device's memory"
   was also false (JSON formatter caps files at 50 MB), so it now says file
   tools have a limit and each tool page shows the tested maximum.
3. **"Handles 50+ MB".** Not present anywhere in the repo, so there was
   nothing to change. The README's "Lightning fast" bullet (the doc's
   "not supported" wording) was replaced with "Measured speed".
4. **Blog title.** "without freezing the browser" → "without crashing the
   tab". The doc's own metric calls a 0.5 s main-thread block a freeze, so
   the conditional ("keep if freezing means a hang") does not hold. The
   slug is unchanged so links keep working.
5. **"Fast. Decoded in 1.1 ms."** No measurement backs the figure, so it was
   removed. The card now shows a figure generated from the harness results
   (`src/lib/perf/claims.ts`) and links to `/benchmarks`.
6. **Merge PDF "no size limit".** Removed from the page, the SEO title, the
   meta description, the content block and the PDF category lede. The
   same "no size limit" footer on Compress PDF was removed as well (same
   claim, also untested). The tested maximum is shown on the tool page
   (step 8).
7. **JSON formatter FAQ "the page never freezes".** Contradicted by the doc's
   measurements, so it now says "the page stays usable while a large file
   loads".
8. **Total blocked time** follows the doc's code: the sum of whole long
   tasks, not Lighthouse's "time over 50 ms".
9. **Input delay** is the longest Event Timing duration of real (CDP)
   clicks on the page title, sent at +50 ms and then every 300 ms while
   the job runs. Event Timing reports only interactions of 16 ms or more,
   so a 0 means "under 16 ms".
10. **Peak memory** is the main thread's JS heap, sampled every 250 ms over
    CDP. Worker heaps are not included.
11. **Inputs** are generated deterministically, cached in `perf/.cache/`
    (git-ignored) and served from a second local port. The page fetches
    them before timing starts, so generation and transfer aren't measured.
12. **Text input** goes in the way a user's paste would: a paste event for
    CodeMirror editors, or the native value setter plus an `input` event
    for textareas. Files go through the tool's own `<input type=file>`.
13. **JSON formatter's "50 MB" rung is 49.9 MB.** The file picker refuses
    anything over 50 MiB, and the doc tested 49.9 MB. 100 MB is still on
    the ladder; it is recorded as `rejected`, which is the correct
    behaviour. A 100 MB paste is a separate case: the doc's open question
    is whether paste has a limit.
14. **"Most used" tools** are the eight cards on the catalogue page
    (`tools-catalogue/catalogue-data.ts`). The regression set's top 10 is
    those eight plus `regex-tester` and `csv-to-json`.
15. **SEO checker and hreflang validator are class A.** Both accept pasted
    HTML, and live fetches are out of scope (localhost only), so they
    follow the doc's rule: "move them to class A if they take pasted HTML".
16. **Fail-fast.** A case stops after 3 failed runs in a row. A size rung
    where half or more of the runs fail is the breaking point, and larger
    rungs are recorded as `skipped`.
17. **Headless Chromium** (Playwright's bundled build, a fresh temporary
    profile per run). Headless uses software compositing, so paint costs
    may differ from a headed browser. Main-thread task timings are
    comparable.

18. **Image converter footer, image-to-pdf, blur placeholder, JSON formatter
    FAQ.** These made more untested claims ("no limit", "no file size limit
    and nothing to wait for", "typing stays instant even on a 20 MB
    document"). They were corrected the same way as the doc's five claims.
19. **Baseline lanes.** 5,800 runs one after another would take about 12
    hours, so the baseline (the unmodified build, served from a snapshot on
    :3101) ran in three parallel lanes: tools 0–14, 15–23 and 24–57 in plan
    order. Parallel browsers add CPU contention, which can only make numbers
    worse, so the baseline errs on the slow side. Before/after comparisons
    for fixes do **not** use these numbers: they come from `perf:regress`
    with the baseline and fixed builds run interleaved, under identical
    conditions.
20. **Harness bug: decode cases.** The decode hard cases for Base64, the URL
    encoder and the HTML entity tool never switched the tool to Decode, so
    the first baseline measured encoding. The config now clicks Decode
    first, and the final run used the corrected cases.
21. **Correct refusals count as results.** A YAML alias bomb rejected by the
    1,000,000-expansion guard, or a catastrophic regex stopped by the
    2-second guard, is the intended behaviour, so those cases pass on the
    refusal message. A refusal of valid input (XML formatter: "Maximum
    nested tags exceeded" at 10,000 levels) counts as a failure.
22. **Breaking point and metric verdicts.** A tool's per-metric pass/fail is
    judged on cases up to its breaking point. The ladder rung where it breaks
    (e.g. the JSON formatter's 100 MB file, refused with "maximum 50 MB") is
    reported as the breaking point, not as a failed metric.
23. **Shared base location.** Pure pieces live in `src/lib/perf/`
    (thresholds, marks, worker-task, RUM). React pieces sit next to the
    shell in `src/components/layout/tool-perf/` (`useWorkerTask`,
    `createTaskRunner`, `VirtualLines`, `useVirtualList`, timing context).
    `ToolShell` provides the tool's slug, so any tool rendered in it gets
    timing marks. Existing tools were moved onto it where they were fixed;
    the rest still use their own patterns.
24. **RUM flag** is a code constant (`RUM_ENABLED = false` in
    `src/lib/perf/rum-config.ts`), not an environment variable: AGENTS.md
    forbids env flags for tool-level concerns, and a constant can't be
    switched on by accident in one environment.
25. **Privacy page.** Its source says the wording is the owner's and must not
    be rewritten. So the draft section lives in
    `src/app/privacy/rum-section.tsx` and is added to the page only while
    `RUM_ENABLED` is on. With the flag off, the live policy is unchanged.
26. **Tested limit on tool pages.** A "Tested to …" pill in the tool header,
    linking to `/benchmarks#<slug>`. The server page adds it to the `tool`
    prop from the results file, so no results data ships to the browser.
    Class C tools (form-style, no size ladder) get no pill.
27. **Home "Fast." card** is generated from the results: the JSON
    formatter's median time to open a 1 MB file on desktop, linked to
    `/benchmarks`. Without a measured, fully passing case it says "Every
    tool timed — see the benchmarks." instead of a number.
28. **Regression check in CI** builds the PR and its base on the same
    runner and measures them interleaved. A committed baseline from another
    machine would not be comparable.

29. **Harness bug: setup counted as freeze (fixed).** A Chrome trace showed
    the probe building its input (a `File` from a 50 MB string, about
    150 ms of encoding) in the same task as the "input set" mark. Long
    tasks were counted if they *ended* after the mark, so the probe's own
    setup could show up as the tool's freeze. The probe now builds the
    input, yields a frame, then marks and hands the input over in a fresh
    task, and counts only long tasks that *start* after the mark. Every
    number in `perf/results/` and on the site comes from the fixed probe.
    The partial baseline in `perf/results/before/` used the old probe; it
    is kept for reference but is not used for any comparison.
30. **Run timeout.** No result within 60 s at full speed, or 120 s at 4×
    throttle, counts as a failure (the breaking point). Before this cap a
    single hanging case took 5 minutes per attempt at 4×.
31. **Final results = one full run on the fixed build.** Finishing the
    baseline and then re-running everything would have taken most of a
    day. The baseline lanes were stopped about a third of the way through
    (kept in `perf/results/before/`). The full stress plan then ran once on
    the fixed build (three lanes, same contention caveat as decision 19).
    The before/after numbers in REPORT.md come from interleaved
    baseline-vs-fixed runs (`perf/results/fix-*.md`), so both sides saw
    the same machine conditions.
32. **SQL: a worker doesn't contain out-of-memory.** Moving sql-formatter
    to a worker did not stop the 1 MB INSERT crash: a worker running out
    of memory takes the whole tab down in Chrome. So the formatter now
    refuses a single statement over 150 KB with a clear message (memory
    grows faster than the statement: about 180 MB at 100 KB, about 720 MB
    at 200 KB). In the harness that case still counts as a fail, since it
    refuses valid input, but no longer as a crash.
33. **JSON formatter memory** (the doc's 660 MB finding): after a forced GC
    the main-thread heap is 112 MB with one 49.9 MB document and levels off
    at 209 MB however many more different files are loaded (current plus
    one previous); Clear input drops it to 85 MB. Bounded, so not a leak.
    The likely holder of the previous document is the editor's undo
    history; this is not confirmed with a heap snapshot.

34. **Run stopped early, at the owner's request.** The final stress run covers
    24 of 58 tools (2,617 runs). 5 of the 13 before/after comparisons
    finished and a sixth (SQL formatter) was cut short.
    Tools without data are shown as "not measured" in the report and on
    `/benchmarks`. The site-wide gate is computed only over measured tools,
    and the page says how many weren't measured.
35. **Word counter reverted.** The interleaved comparison showed the worker +
    fixed-height textarea change made the 1 MB emoji case worse at 4× (total
    blocked 12.1 s → 19.2 s). The component is restored to its original code
    (and its worker file removed), not tuned blind.
36. **Timing hook start time** moved from a state update during render to a
    layout-effect ref, after the case converter's 1 KB, 4× time to result
    rose 36 → 61 ms. Not re-measured.

### Blocked

1. **web-vitals.** Installing the `web-vitals` package (which the doc names
   for INP) was denied by the environment's permission check. `rum.ts`
   instead reads the same Event Timing entries web-vitals uses (largest
   interaction duration; that equals INP for pages with fewer than 50
   interactions). Swapping in `onINP` from web-vitals is a one-line change
   once the dependency can be added.

2. **Rust/WASM toolchain** (`wasm-pack`, `wasm-bindgen`) is not installed.
   It is only needed for the PERF-PLAN.md Phase 3 work; nothing in this
   session depends on it.

## Re-running the harness

```sh
pnpm install
pnpm build && npx next start -p 3100            # the build under test

pnpm perf:run --smoke                           # check every tool's config (1 run each)
pnpm perf:run                                   # full stress plan: every tool, 10 runs, full speed + 4×
pnpm perf:run --tools regex-tester,sql-formatter   # just some tools (resume the unmeasured ones this way)
pnpm perf:summary                               # → perf/results/summary.{csv,md}, src/lib/perf/benchmarks.json
                                                #   (--in a.csv,b.csv to merge several runs)

# before/after or regression check: two builds side by side
#   serve the base build on :3101 and the head build on :3100, then
pnpm perf:regress --base-url http://localhost:3101 --head-url http://localhost:3100
pnpm perf:regress --base-url http://localhost:3101 --head-url http://localhost:3100 \
  --tools json-schema --cases unique-keys-10mb --throttle 1,4 --name fix-json-schema

pnpm perf:trace --tool json-formatter --case size-49.9MB [--throttle 4]   # Chrome trace + long-task summary
pnpm perf:memory --loads 4                      # JSON formatter session memory
```

For clean absolute numbers, run one lane at a time on an otherwise idle
machine. Rebuild after `perf:summary` so `/benchmarks`, the tool-page limits
and the home-page number pick up the new results.

---

## Round 2 and the image crash fix (5 December, later)

Every before/after below is interleaved on one machine: the build before the
change on :3101, after on :3100. Round 2 uses 10 runs per case. The image fix
uses **3 runs** today, at the owner's request; the full 10-run comparison is
`perf/compare-images.sh` (no argument), for tonight. Image runs were all done
inside a 4 GB `systemd-run` memory cap, one browser at a time.

### What changed

- **Converters (`useConverter`)**: large JSON inputs (≥ 50 KB) are no longer
  parsed on the main thread. The worker returns output, imprecise numbers
  and any parse error. A double-run bug in the first version was found by
  the comparison and fixed.
- **Shared editor for text inputs**: Base64, URL, HTML entity (encoder
  workspace) and the case converter use the shared CodeMirror editor
  instead of a `<textarea>`.
- **Results kept while computing**: the shared hooks no longer blank the
  output when an input first moves to a worker.
- **Image tools**:
  - The cause was traced before any change (NOTES.md decision 47). About
    2.4 GB sits in the 4 compression workers' WebAssembly heaps, which never
    shrink and aren't freed by "Clear all".
  - Fix: at most 2 large jobs at once, and a worker is replaced after each
    large image so its memory is released.
  - The converter reads each file only when its job starts, and shows
    480 px thumbnails instead of full-size images.
  - The compressor's batch limit went from an untested 20 to a measured 100,
    and the page now says "up to 100 at once" (it said "any number").
- **Paste has no cap** in the JSON formatter (100 MB accepted). This
  corrects the earlier report, which had called it unverified.

### Before → after

| Case | Metric | Before | After |
| --- | --- | --- | --- |
| Image compressor · 100 × 12 MP JPEG | works | refused (20-file limit) | **3/3 complete**, 74 s |
| Image converter · 100 × 12 MP JPEG | renderer memory peak | 2.97 GB | **0.92 GB** |
| Image compressor · 10 × 12 MP PNG (the crash case) | renderer memory peak | **3.93 GB** (crash edge; crashed 3/3 in the stress run) | 2.51 GB |
| Image converter · 10 × 12 MP PNG | renderer memory peak | 2.89 GB | 1.06 GB |
| URL encoder · 10 MB | longest freeze | 3,795 ms | 216 ms |
| URL encoder · 10 MB · 4× | longest freeze | 15,902 ms | 623 ms |
| HTML entity · 1 MB | longest freeze | 718 ms | 0 ms |
| Base64 · 10 MB | longest freeze | 1,716 ms | 432 ms |
| Case converter · 10 MB | longest freeze | 1,938 ms | 0 ms |
| JSON Schema · 10 MB | longest freeze | 187 ms | 0 ms |
| JSON → TypeScript · 10 MB · 4× | longest freeze | 443 ms | 97 ms |
| Image compressor · 10 × 12 MP JPEG | longest freeze | 331 ms | 0 ms |
| Image converter · 100 × 12 MP JPEG | total blocked | 333 ms | 0 ms |

Memory peaks are from `perf/harness/memtrace.ts` (single runs, RSS of the
browser's processes). Tables: `perf/results/r2-*.md`, `r2b-*.md`,
`img-*-r3.md`. Memory traces: `perf/results/memtrace-*.csv`.

### Regressions (kept, reported per the rule)

| Case | Before | After | Why |
| --- | --- | --- | --- |
| Image converter · 100 × 12 MP · time to result | 53 s | 89 s | 2 large images at a time instead of 4, plus worker restarts |
| Image compressor · 10 × 12 MP PNG · time to result | 15.8 s | 25.0 s | same |
| Image converter · 10 × 12 MP JPEG · time to result | 6.2 s | 9.4 s | same |
| Image converter · 10 × 12 MP JPEG · 4× · total blocked | 52 ms | 731 ms | thumbnails are made on the main thread (Chrome decoded the old full-size `<img>` off-thread) |
| Base64 / case converter · 1 KB · time to result | 23–33 ms | 33–62 ms | the editor costs more than a `<textarea>` on tiny inputs (still under 100 ms) |
| JSON → YAML · 10 MB · longest freeze | 112 ms | 173 ms | total blocked fell 214 → 173 ms; not traced |
| JSON → TypeScript · 100 KB · 4× · total blocked | 109 ms | 135 ms | not traced |

### Still open

1. **Image batch speed.** Tune large-job concurrency (2 vs 3) and recycle a
   worker every N large images instead of after every one, then re-measure
   memory and time together.
2. **Converter thumbnails on the main thread.** Make them in a worker
   (OffscreenCanvas works there).
3. **10-run image comparison.** Run tonight: `perf/compare-images.sh`
   (needs the baseline on :3101 and the fixed build on :3100).
4. **Benchmarks page is stale.** It still shows the earlier partial run.
   Re-run the stress plan, then `pnpm perf:summary` and rebuild.
5. Word counter (left on its textarea), the JSON formatter's small-input 4×
   re-render, and above 100 photos in the compressor (refused, untested).

### Commands

```sh
# serve the two builds: baseline (before) on :3101, current (after) on :3100
perf/compare-images.sh            # full 10-run image comparison, inside a 4 GB cap
systemd-run --user --scope -p MemoryMax=4G -p MemorySwapMax=0 \
  npx tsx perf/harness/memtrace.ts --tool image-compressor --case jpeg12mp-100 --timeout 300000
```

### Housekeeping (owner's request)

- `perf/results/` is git-ignored: harness output the site doesn't read.
  `src/lib/perf/benchmarks.json` (the site's data) stays tracked.
- No CI job: the GitHub workflow is removed. Before pushing, run
  `pnpm perf:check --base-url http://localhost:3101 --head-url http://localhost:3100`
  locally (5 tools, 1 MB, 4×, 5 runs per side; exits 1 on a regression).
  The doc's full check is `pnpm perf:regress` (NOTES.md decision 55).
