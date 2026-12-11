# Speed plan — working notes

Working notes for implementing the speed plan doc
("utilyx speed: stress testing and evidence for the 'fast' claim").
The final write-up is `REPORT.md`.

## Decisions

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

37. **Paste has no cap (verified).** A 100 MB paste into the JSON formatter
    is accepted ("Valid JSON", 144.1 MB formatted), answering the doc's open
    question. The heap metric (CDP `JSHeapUsedSize`) does not count large
    external strings such as pasted text, so heap figures understate memory
    for big text inputs. The report briefly called the paste result
    unverified; that is corrected.
38. **Round 2 options** (PERF-PLAN.md decisions, taken without asking per
    the session rules): D1 = shared CodeMirror for text inputs where it is
    used; D2 = keep the 100 KB threshold for this round, not worker-always
    (smaller change, measurable today); D3 = no cross-origin isolation;
    D4 = no Rust (toolchain not installed); scope = PERF-PLAN.md P1 items.
    Round 2's baseline is the round-1 build, snapshotted and served on
    :3101; before/after comparisons are interleaved against it.
39. **Converter parse moved to the worker for large JSON.** For inputs at or
    above the converter's 50 KB worker threshold with the default JSON
    parser, `useConverter` no longer parses on the main thread. The worker
    returns the output, imprecise numbers and any parse error; the error's
    line/column is located on the main thread only when there is an error.
    The round-trip validation pills (JSON Schema, JSON → Zod) are skipped
    for such inputs, since there is no parsed value on the page to check.

40. **Shared editor for text inputs (round 2).** The encoder workspace
    (Base64, URL, HTML entity) and the case converter now use the shared
    CodeMirror editor instead of a `<textarea>`. Trade-off: the editor
    debounces edits on large documents (~400 ms), so large inputs gain that
    latency in exchange for no layout freeze. Actions that replace the input
    (Swap, Clear, Load sample, Paste) flush pending edits first.
41. **Word counter left on its textarea.** Its hard case is a single 1 MB
    line, which the editor would still lay out whole, and its round-1 change
    measured worse. Not changed this round.
42. **Harness: `auto` input.** Tools whose input changed from a textarea to
    the editor use an input method that picks whichever the page has, so the
    same config measures both builds in an interleaved comparison. Decode
    cases clear the field with real key presses (Ctrl+A, Delete) before
    timing.
43. **Harness: empty-output placeholders are not results.** "Output will
    appear here.", "—" and "Nothing to show yet." in a tool's output
    signature count as still working. This was found when a 10 MB case
    reported 69 ms: the output had only gone blank. It applies to both
    builds in every round-2 comparison.
44. **Output kept while computing.** The shared worker hook and the
    converter hook now keep the previous result on screen while a worker job
    runs, instead of blanking the output when an input first crosses into
    the worker path. That blanking already existed in the converter (on the
    first large input) and was introduced by the shared hook in round 1.

45. **Converter double run (found and fixed in round 2).** The first
    round-2 comparison showed JSON → YAML 10 MB slower (803 → 2,338 ms) and
    JSON → TypeScript 100 KB doubled. Cause: the worker effect depended on
    the `parse` object, which the deferred path updates from the worker's
    own answer, so every conversion ran twice. It now depends on whether
    the input is convertible. Re-measured in a second interleaved run.
46. **Small-input cost of the shared editor (accepted trade-off).** Base64
    at 1 KB: 23 → 33 ms (full speed), 31 → 51 ms (4×), both still under the
    100 ms bar. At 1 MB and 10 MB the same change removes 80–88% of the
    blocked time. Reported as a regression per the doc's rule; kept.

47. **Image compressor / converter crash: cause (traced before any change).**
    Reproduced with the harness and an RSS memory trace
    (`perf/harness/memtrace.ts`, `perf/results/memtrace-*.csv`), run inside a
    4 GB `systemd-run` memory cap so the test can't pressure the machine.
    Test input: 12 MP JPEGs (4000 × 3000, ~3.4 MB each) handed over from disk
    like a file picker. Baseline build, compressor:
    - 10 photos: renderer peaks at 3.15 GB; it jumps by ~2.1 GB within the
      first second (4 jobs start at once), then grows more slowly.
    - Attribution: after the run the JS heap is 7 MB. A forced GC frees
      nothing (2,900 → 2,874 MB), "Clear all" frees nothing (2,871 MB), and
      leaving the page, which terminates the 4 workers, drops the renderer
      to 507 MB. So ~2.4 GB lives in the workers.
    - The memory is the codecs' WebAssembly heaps. Each pool worker loads
      several codecs (JPEG, WebP, AVIF, PNG, resize); each codec's linear
      memory grows to fit a 12 MP image (48 MB of RGBA, plus copies and
      encoder working buffers) and never shrinks. With
      `WORKER_POOL_SIZE` = 4 (12-thread machine) that is ~600–750 MB per
      worker, levelling off at ~3 GB (30 photos: 3.06 GB).
    - The image converter shows the same pattern (~1.4 GB in its 4 workers,
      not freed by Clear all), plus two costs of its own: every added file
      is read into an `ArrayBuffer` at once and queued (100 photos = all
      their bytes in memory together), and each row's thumbnail is the
      full-resolution image (`<img>` of the original or of the output).
    - The stress run's crash (10 × 12 MP PNGs, 34 MB each, held in page
      memory as Blobs) adds those bytes and the PNG path's larger working
      set on top of ~3 GB of worker heaps.
    Fix direction: bound the workers' memory (recycle a worker after a large
    image so its WebAssembly heaps are released), run at most two large
    images at a time, read each file only when its job starts, and show
    small thumbnails instead of full-size images.

48. **Image fix (after the cause in 47).** In the shared image worker pool
    (`image-compressor/worker-pool.ts`, used by both tools):
    - an input of 1 MB or more is a "heavy" job, and at most 2 heavy jobs
      run at once (light jobs still use every worker);
    - a worker is terminated after a heavy job, or after any image of
      4 MP or more, so its codecs' WebAssembly memory is released (a new
      worker starts for the next job).
    In the image converter: at most `WORKER_POOL_SIZE` files are read and
    handed to the pool at a time (each read only when its job starts), and
    tiles show 480 px thumbnails of the source and of the output instead of
    the full-size images. The compressor already queued its work and used
    160 px thumbnails.
49. **Compressor batch limit = 100, measured.** It was a hard-coded 20, and
    the drop zone said "any number". After the fix, 100 × 12 MP JPEGs finish
    without a crash (renderer peak 2.54 GB, bounded), so the limit is 100
    and the drop zone says "up to 100 at once". Above 100 is untested, so
    it is still refused with the existing message. The converter has no
    limit; 100 works after the fix, and nothing on its page claims more.
50. **Memory safety for these tests.** Every image run happened inside a
    `systemd-run --user --scope -p MemoryMax=4G -p MemorySwapMax=0` cap,
    one browser at a time, so a runaway tab is killed inside the scope
    instead of pressuring the machine. Test photos are on the home disk
    (`perf/.cache/photos`, 342 MB), not in RAM-backed `/tmp`.
51. **Harness: disk files.** Image cases can hand files to the tool's file
    input from disk (`diskFiles`, via `page.setInputFiles`), like a real
    file picker. Holding 100 photos as Blobs in the page would have added
    their bytes to the very memory being measured.
52. **100-photo comparison at full speed only.** One run takes 50–90 s;
    10 interleaved runs at 4× would add hours. The 10-photo cases are
    compared at both speeds.

53. **Image comparison: 3 runs today, 10 tonight (owner's request).** The
    day run uses 3 interleaved runs per case (`perf/compare-images.sh 3`);
    the full 10-run comparison the task asks for is the same script with
    no argument, to run overnight. The 3-run medians are indications, and
    p95 isn't meaningful at 3 runs. A 10-run attempt was stopped part-way;
    its rows are in `perf/results/partial/` and aren't used.

54. **Harness outputs git-ignored (owner's request).** `perf/results/`
    (raw CSVs, summaries, comparison tables, memory traces, logs) is in
    `.gitignore`; the site doesn't read it. Still tracked:
    `src/lib/perf/benchmarks.json` (the site's data), and REPORT.md,
    NOTES.md and PERF-PLAN.md (the written reports).
55. **No CI regression job (owner's request, to save Actions minutes).** The
    GitHub workflow is removed; the owner runs the check locally before
    pushing. `pnpm perf:check` is the quick version (5 tools: JSON
    formatter, JSON → TypeScript, diff checker, Base64, regex tester; 1 MB;
    4× throttle; 5 runs per side; exits 1 on a regression). The doc's full
    check (top 10 tools, 1 MB and 10 MB, 10 runs) is
    `pnpm perf:regress --base-url … --head-url …`. Both need the base build
    on :3101 and the new build on :3100. Supersedes decision 28.

56. **Biome: option 2 for now (owner's decision).** `@biomejs/js-api` and
    `@biomejs/wasm-web` were installed, then removed: the WASM file is 63 MB
    (17 MB gzipped). `package.json` and `pnpm-lock.yaml` are back to their
    pre-Biome state. `@wasm-fmt/biome_fmt` 0.2.10 was measured in a scratch
    script only (not installed): JS/TS only, 1.79 MB raw, 538 KB gzipped
    (the full gzip of its 3 files; Prettier's JS path is 171 KB).
57. **Code formatter main-thread fix.** Traces of the minified 1 MB case
    split the work: Prettier in the worker 2.3–3.4 s; main thread after the
    result only 15–31 ms (no task over 14 ms), so nothing to fix there; on
    the input side an occasional 60–82 ms task was CodeMirror's JS
    highlighter parsing the pasted 1 MB line. The shared editor now
    switches colouring off in the same transaction that crosses its limit
    (a `transactionExtender`, so the parse never starts), and takes a
    `highlightMax` prop; the code formatter's input uses the shared 100 KB
    threshold. Other editors keep the 1 MB default.

58. **Engine-swap evaluation (scratch only, nothing installed in the app;
    3 runs, 20 Mbps / 20 ms latency, cold cache).** Scripts and results in
    the session scratch folder; the summary is in the owner's report.
    SQL: @wasm-fmt/sql_fmt formats a 1 MB single statement in ~0.1–0.2 s
    (removes the 150 KB limit) but is quadratic in statement count (1 MB of
    mixed queries: ~21 s vs 3.1 s today), has no dialect option, and
    rewrites T-SQL `u.[Id]` as `u.[ Id ]` (changes the column name).
    Code: biome_fmt and web_fmt match Prettier exactly on the JS/TS samples;
    dprint is fastest but formats differently. Markdown preview at 1 MB is
    ~0.9 s, not 10 s: ~150 ms parsing, ~360 ms layout/style/paint in one
    task, ~80–100 ms React DOM creation.

59. **Engine swaps evaluated on 5 Dec 2026 and rejected (owner's decision).
    Keep sql-formatter and Prettier. Don't re-investigate without new data.**
    Scratch measurements: median of 3 runs, 20 Mbps / 20 ms latency, cold
    cache, formatting on the page thread. Candidates were removed afterwards;
    nothing was installed in the app.

    | Engine | Size raw / gzip | Coverage | First use | 1 KB | 100 KB | 1 MB | Notes |
    | --- | --- | --- | --- | --- | --- | --- | --- |
    | sql-formatter (current) | 319 KB / 80 KB | 10 dialects | 109 ms | 33 ms | 316 ms | 3.1 s mixed | refuses >150 KB statements |
    | @wasm-fmt/sql_fmt 0.2.2 | 242 KB / 93 KB | no dialect option | 129 ms | 18 ms | 335 ms | 21.3 s mixed; 0.11 s one statement | quadratic in statement count; T-SQL `[Id]` → `[ Id ]` changes the query; identical on 4/10 dialect samples |
    | Prettier JS path (current) | 621 KB / 171 KB | all 19 languages | 113 ms | 63 ms | 331 ms | 1,654 ms | — |
    | @wasm-fmt/biome_fmt 0.2.10 | 1.79 MB / 0.53 MB | JS/TS only | 366 ms | 91 ms | 286 ms | 1,182 ms | identical on 6/6 JS/TS samples |
    | @wasm-fmt/web_fmt 0.2.10 | 4.13 MB / 1.34 MB | JS/TS, CSS family, HTML family, JSON, GraphQL | 729 ms | 62 ms | 224 ms | 1,192 ms | identical on 9/10 (HTML differs) |
    | dprint (TS + JSON plugins) | 3.65 MB / 1.09 MB (+0.58 / 0.20 MB) | JS/TS (+JSON) | 631 ms | 37 ms | 85 ms | 334 ms | own style; identical on 3/6 |
    | Biome full (@biomejs/wasm-web) | 63 MB / 17 MB | many | — | — | — | — | rejected on size alone |

60. **SQL formatter streams its first batch only, above 256 KB.** The
    script is split at top-level semicolons (quotes and comments respected)
    and formatted in batches of about 64 KB; output is byte-identical to one
    `format()` call on all 10 dialect samples and on ~300 KB scripts built
    from each, at 1 and 2 lines between queries (batches joined with
    `linesBetweenQueries + 1` newlines). Splitting is skipped, and the whole
    input formatted as before, when the script has `$$`/`$tag$` bodies,
    `BEGIN`, `DECLARE`, `DELIMITER`, a line with only `GO`, or
    `CREATE FUNCTION/PROCEDURE/TRIGGER/PACKAGE`. First attempt sent every
    batch: first output 3.7 s → 0.68 s at 1 MB, but each batch re-rendered
    the whole panel (total blocked 232 ms → 1.4 s at 4×) and at 100 KB the
    extra render added a 62–133 ms freeze. So the worker now sends only the
    first batch, and only for inputs of 256 KB or more.
61. **Paste-anything handoff (Phase 1 item 5).** The home box's "Open …"
    button was a plain link: the tool opened on its own sample. It now
    stashes the text in `sessionStorage` for that tool (`src/lib/handoff.ts`,
    shared with the JSON → converter handoff, which moved onto it) and the
    tool takes it once on mount (`useHandoffInput`). Stashes expire after
    5 minutes so back/forward never loads old text. All 9 target tools take
    it; Base64 opens in decode mode; the UUID tool opens its Inspect dialog;
    the JSON formatter skips its draft restore when text is waiting. If the
    browser refuses the stash (quota), the tool still opens and a toast says
    to paste again.
62. **The ↵ hint means ⌘/Ctrl+Enter, not Enter.** Plain Enter in the box
    stays a new line, because JSON and JWTs are pasted multi-line and typing
    in the box must not navigate. The hint now reads ⌘ ↵ / Ctrl+Enter.
63. **Cursor in the input on open (shared shell).** `useFocusFirstInput`
    focuses the tool's first text field (or `[data-autofocus]`) when the page
    opens: only with a fine pointer (no keyboard popping on phones), not when
    the URL has a #hash, not if something else has focus, and never after a
    click or key press. Lazily loaded editors are waited for, up to 3 s.
64. **Platform-correct shortcut labels (Phase 1 item 6).** An inline script
    in the root layout sets `<html data-os="mac">` before first paint;
    `<ModKey/>`/`<KeyCombo/>`/`withKeys()` draw ⌘⇧D on Apple devices and
    Ctrl+Shift+D elsewhere through CSS, so there is no hydration mismatch or
    flash, and server components can use them. String attributes (title,
    placeholder) use `useIsMac()` + `keyLabel()`. Left as written on
    purpose: decorative SVG keyboards (hero key field, the "Fast"
    illustration), the landing demo sample text, the changelog, and FAQ text
    that already names both.

65. **Base64 at 50 MB: cause (Phase 1 item 2).** Encoding built its
    output with `out += four chars` per 3 input bytes: ~17 million appends
    for 50 MB, which V8 keeps as a chain of string pieces until it is
    flattened (1.40 GB peak in Node for the library alone). Encode also
    decoded its own 67 MB output again for the round-trip check, and the
    hook made another full `TextEncoder` copy of the input. Fix: write the
    characters into a byte buffer and decode it once; check the round trip
    on the bytes already made (Base64 is lossless, so only the charset step
    can lose anything); reuse those bytes in the hook. Same output bytes
    (SHA-1 equal) at 1 MB UTF-8, 1 MB Latin-1 and 50 MB; 50 MB library time
    2.7 s → 0.23 s, peak 1.40 → 0.39 GB. Browser check at 50 MB pending.
    Open: decode's round-trip check decodes the input a second time and
    can only ever be true; left as is for now.

66. **One tool search for the palette and the catalogue.**
    `src/lib/tools/search.ts` is the palette's ranking (prefix > substring >
    letters in order, over label/name and category) with one change: tags
    match only at the start of a word, so "hash" no longer finds Blur
    placeholder through `blurhash`/`thumbhash`. The catalogue used a plain
    substring over name, description, category and tags; it now filters to
    the shared search's results. Descriptions are no longer searched. The
    letters-in-order fallback is kept from the palette, which leaves some
    loose matches ("time" also lists Image converter). Empty state on
    /tools: "No tool for that yet" + "Request a tool".
67. **`minify` tag on the Code formatter (owner's requirement, worth
    revisiting).** The owner's acceptance query "minify" must return the
    Code formatter, but it only pretty-prints (Prettier); it does not
    minify. Tagged so the query finds it; the JSON formatter's `minify` tag
    is accurate (it has a Minify action).
68. **One header everywhere.** Links Tools · Categories · Blog · Changelog ·
    FAQ (`layout/nav-links.ts`, also used by the mobile menu, which said
    "What's new" for Changelog) and a "Search ⌘K / Ctrl K" control. The
    per-page right-hand actions ("Open tools", "Request a tool", "Jump to
    tool") are gone from the header. Tool pages now render it in a compact
    form above the tool's own title row; the header owns the one command
    palette, and the tool header's "Jump to tool" opens it with
    `openCommandPalette()` (before, the tool header mounted a second palette
    and second ⌘K handler). The tool header's duplicate logo link was
    removed.
69. **Tool refiling (URLs unchanged).** Regex tester Text → Code; Timestamp
    converter Calc → Time (new); Cron parser Calc → Time; UUID / ULID
    generator Calc → Data; JSON diff JSON → Compare (new); Diff checker
    Text → Compare. New category pages: /tools/category/time and
    /tools/category/compare; /tools/category/data now has a live tool. Calc
    keeps the chmod calculator. Not moved (not asked): the unbuilt date
    tools still in Calc (age calculator, date difference, ISO duration,
    timezone converter, cron from English, cron next runs) would belong in
    Time. The palette's "JSON" scope chip filters by category, so it no
    longer lists JSON diff.
70. **CSV → JSON refuses inputs over 50 MB** (the JSON formatter's file
    limit; 100 MB crashed the tab). Pastes are stopped in the capture phase
    before the editor receives them; files and drops are checked in the
    setter. The harness ladder for this tool now tops out at 50 MB, plus
    20/30/40 MB probe cases (parked).

71. **SEO tools: shared rules A1–A6 live in seo-shared.** A1: each tool's
    builder returns `omitted` (what was left out and why); the code panel
    lists it above the output. A2: `copyButton(checks)` → "Copy anyway" in a
    warning style while any *error* is present. A3: a new check level
    `skip` ("Not checked: … — reason"); "All checks pass" needs at least one
    pass and no error, warning or skip. A5: `empty` on the workspace and the
    checks list (neutral prompt, status "Waiting for input"). A6: the badge
    is "Local-only" only for the canonical generator, hreflang sitemap and
    JSON-LD generator; the other seven say what they send (Load from URL →
    our server; Open Graph and SEO checker previews load images from their
    hosts).
72. **Duplicate hreflang rows stay in the generator's output.** A1 covers
    an invalid *value*; a duplicate language is a set-level error with two
    valid rows, and either could be the right one. The check flags it; the
    validator's corrected tags (C4) leave both out with a naming comment.
73. **Valid codes are written as typed** (generator and sitemap); only
    invalid ones are left out. "en-gb" stays "en-gb" with a casing warning.
74. **"Time" and robots presets.** F3: a preset clears the sitemap and
    crawl-delay rather than filling example.com values. F4: the crawl-delay
    target is a dropdown of "All groups" plus the current user-agents.
75. **Text sitemaps (G2)** are detected when there is no markup and at least
    half the lines are http(s) URLs, so a stray bad line is reported as a
    URL error instead of making the file read as broken XML.
76. **Meta preview sample (H7).** The JSON formatter page's real meta
    description ("Format, validate, and beautify JSON with syntax
    highlighting and stats.") measures 438 px in the tool, under 920 px, so
    it was not shortened. The sample used a made-up 1,054 px description for
    that page; it now uses the page's real title and description.
77. **Site name heuristic (H5).** `registrableName()` treats a two-letter
    TLD with a common second-level label (co, com, org, ac, gov…) as a
    public suffix. Not the full Public Suffix List (that would ship a large
    list to the client); it covers co.uk, com.au, co.jp style domains.
78. **JSON-LD (J1–J6).** Currency: the full active ISO 4217 list, empty by
    default; a price without a currency is an error and no priceCurrency is
    written. Availability: four values, empty by default. The type picker
    has ten options and wraps. The FAQ sample no longer answers "Does my
    data leave my browser?" with "No. Every tool runs locally".
79. **SEO checker paste mode (K3)** re-audits on a deferred copy of the
    source, so typing in a large paste stays responsive; Live URL keeps its
    button. With no URL, an absolute canonical used to be reported as
    "points to this page" — now "Not checked".
80. **Fetch safety (L).** Kept the existing design (socket-level DNS check,
    re-check on every hop). Added: trailing-dot names ("localhost.") are
    normalised before the name check; IPv4-compatible IPv6 (::/96, e.g.
    [::127.0.0.1]) is judged by its IPv4 part; `resolvedProblem()` and
    `nextHop()` are exported so the rules are testable without network;
    callers can tighten but not raise FETCH_LIMITS (10 s, 2 MB, 5 hops).

81. **SEO component tests run in a real browser.** The test runner is plain
    tsx scripts with no DOM library, and installing one needs approval, so
    `seo-shared/__tests__/ui.test.ts` drives the real tool pages with
    Playwright (already a dependency) at desktop width and at 390 px with
    touch. Off-origin requests are blocked or mocked, including
    `/api/seo/fetch`. It needs a running app, so it is `pnpm test:ui` and not
    part of `pnpm test`. It replaces the source-reading checks for A4, A6, F1,
    F3, I4 and K3–K5.
82. **Restored drift in the OG images.** After changing the share-image line,
    `og:build` changed 16 other PNGs and added 3 that the committed images
    didn't match. Only `default.png` (my change) and `json-ld-generator.png`
    (the tagline) were kept; the rest were put back.
83. **Home FAQ (`landing-data.ts`) not changed.** The follow-up named the FAQ
    data, the home card and the other surfaces, but not the home FAQ; its
    answer is about files, which is still true.
84. **Privacy page names both senders.** The SEO checker section is now "The
    SEO checker and Load from URL", because Load from URL uses the same
    server fetch. "nothing is stored or logged" is kept word for word,
    pending the owner's decision.

85. **SEO checker phase 3: what runs when.** Site setup (http/https and
    www variants of the home page, sitemap, llms.txt; about eight small
    requests) runs automatically after every Live URL check. Broken links
    and Core Web Vitals run only on a button press.
86. **Link check can't be aimed at a site.** `/api/seo/links` takes a page
    URL, fetches the page itself and checks the links it finds. It never
    takes a list from the browser. Caps: 40 links, 30 on the page's own site,
    10 per other host, 6 at a time, 5 s each, headers only. It costs 8
    rate-limit units and the site check costs 3, against 1 for a page
    fetch, out of 30 a minute per IP.
87. **PageSpeed Insights from the browser, no key.** Core Web Vitals calls
    Google directly from the visitor's browser: no server cost, and the URL
    doesn't pass through us. The button says it goes to Google. Without an
    API key Google's shared free quota applies; a 429 says so and links the
    full report. Add a key later if quota becomes a problem.
88. **Privacy and FAQ list every fetch.** The SEO checker sections now name
    the site-setup requests, Check links and the PageSpeed call. "Nothing is
    stored or logged" is kept word for word, pending the owner's decision.

89. **Harness fixed for the new UI before the full run (9 Dec).** The smoke
    run's unexplained failures were the harness misreading pages, not slow
    tools:
    - JSON → code converters: the signature read `#tool-body pre`, which
      vanishes when a large output moves into CodeMirror; the empty
      signature read as "still working". It now reads the CodeMirror output
      editor, else the `<pre>`.
    - SEO checker: it read the first lists in `#tool-body`, which since the
      report redesign belong to the page content. It now reads the Summary.
    - PDF tools: the ready text was looked for in the first 8,000
      characters; with 50 files it's past 13,000. The tool's buttons are now
      checked too.
    - JSON formatter Minify: the button moved into the ⋯ menu; the case uses
      its Ctrl+Shift+M shortcut, which runs the same action.
90. **JSON-LD generator crash fixed (live on the site, not yet pushed).**
    Switching to Product or SoftwareApplication crashed the page on
    desktop: their Currency and Availability dropdowns have an empty
    "Choose…" option, and Radix Select throws on an item with value "".
    The fix is in the `Dropdown` primitive (an empty value is mapped to a
    sentinel for Radix only), so no tool can hit it again. A browser test
    switches through all 10 types. Phones were never affected (native
    picker).
91. **Full run in three lanes, same split as 5 Dec.** Tools 1–15, 16–24 and
    25–59 in plan order, each in its own 4 GB scope, against a production
    build on :3100 that includes fix 90. Parallel lanes add CPU contention,
    which can only make numbers worse.

92. **Full run, 9 Dec (results in `perf/results/2026-12-09/`).** 592 cases,
    58 tools; gate 3/58 (compress PDF, merge PDF, JSON-LD). Findings:
    - The broad 40–100% slowdown against the committed 5 Dec numbers is
      lane contention: the same cases run alone match 5 Dec.
      `benchmarks.json` now holds the three-lane numbers; rerun one lane at
      a time before committing it.
    - JSON → YAML/XML/CSV are 3–5× slower at 10 MB than the 5 Dec numbers,
      but identical between the 6 Dec build and today's (interleaved,
      `night-converters.md`): the cost of decision 39 (worker parse).
    - Image converter, 100 files: 8 s → 23 s is decision 48's crash fix.
      100 × 12 MP cases exceed the harness's 60 s timeout (~88 s measured).
    - cURL converters: 1 MB command takes 16–37 s desktop, up to ~106 s at
      4×; 5 MB never finishes. Parse + generate + highlight is < 0.3 s in
      Node; the time is the DOM for ~2 MB of highlighted spans. Fix
      direction: CodeMirror output above 100 KB, like the JSON converters.
    - The layout/sidebar commit (52ce0db) adds one ~90–110 ms long task
      when a tool's output changes at 4× (`night-layout.md`); the commits
      after it change nothing (`night-after-layout.md`). Not yet profiled.
    - `perf:summary` always wrote `perf/results/summary.{csv,md}`, which
      overwrote the 5 Dec summary (rebuilt from raw CSVs); it now honours
      `--out` (f6711ad). `perf:regress` does honour `--tools/--cases`: the
      night-layout run passed them in one unsplit zsh variable.

93. **Layout freeze fixed.** Every tool renders `<ToolShell>` itself, so each
    change in a tool re-rendered the shell. Since 52ce0db that redrew the tools
    sidebar (column and drawer, every link, even hidden), re-ran the current
    link's inline ref callback (`scrollIntoView`, a forced layout), redrew the
    site bar, and re-measured `--chrome-top` on every output change (the
    ResizeObserver watched `root.firstElementChild`, which became
    `#tool-body` when the bar moved out of root). Fixes: sidebar column,
    drawer and bar memo'd; the current link scrolls into view once, in an
    effect; the observer watches the bar. Also `ToolContent` (the article
    under every tool) is memo'd: tools pass it as a fresh element each render.
    Interleaved, 4× CPU, 1 MB (`layout-fix2.md`): JSON → TypeScript freeze
    85 → 0 ms, Base64 115 → 0 ms, JSON diff blocked 122 → 55 ms, JSON → CSV
    blocked 202 → 124 ms; time to result equal or faster.

94. **cURL converters: large output in the editor.** The output panel drew
    every token as its own <span>; a 1 MB command makes ~2 MB of code, and
    the page took 15–19 s to draw it (parse + generate + highlight is under
    0.3 s). Above 100 KB (the JSON converters' line) the output now goes to
    the shared read-only CodeMirror editor (fetch/axios highlighted as
    TypeScript, the rest plain); smaller output keeps the in-house
    highlighter. Interleaved, full speed (`curl-fix.md`): 1 MB 15.0 → 1.2 s
    (PHP) and 18.9 → 1.2 s (fetch), longest freeze 12.5 s → 0.6 s; 5 MB now
    finishes (5.4 s; it never did); 100 KB freeze halved; 1 KB unchanged.
    4× CPU: 1 MB 106 s → 5.3 s, 5 MB 24 s. What's left is browser layout of
    one megabyte-long line, in the input textarea (~0.4 s) and the body line
    in the output (~0.6 s); not worth a bigger change for commands that size.
    The harness reads the editor's output (`.cm-content[aria-label="Generated
    code"]`) as well as <pre><code>.

95. **Harness counted some results before they appeared (fixed).** The
    probe's "still busy" test looked for a word boundary before a status
    such as "Rendering…", but signatures glue labels to it
    ("ConvertRendering…"), so the JSON formatter's interim state counted as
    its result. Its large-input numbers were far too low: a 100 MB paste
    read 0.16 s; it takes 4.7–5.4 s (49.9 MB file 0.2 → 1.3 s, 10 MB paste
    0.07 → 0.75 s; 1 KB and 1 MB unchanged). The fix is in `busy()`, which
    every tool uses, so `benchmarks.json` may understate other tools too
    until the next full run. The JSON formatter's check also waits while the
    output says "Paste or load JSON".
96. **Parked probes, run 10 Dec.** CSV → JSON at 4× CPU: 10 MB 2.8 s,
    20 MB 5.5 s, 30 MB 8.5 s, 40 MB 10.7 s, all finished; no crash below the
    50 MB limit. The page is frozen for almost the whole time (freeze ≈ time
    to result): parsing runs on the main thread. The ladder's "50 MB" case is
    just over 50 MiB, so it is refused. JSON formatter paste (no cap),
    full speed: 100 MB 4.7–5.4 s, 200 MB 9.3–9.5 s, 400 MB 11.9–12.2 s,
    longest freeze 0.9–2.3 s; nothing broke up to 400 MB. The 100-photo cases
    get a 300 s timeout (they took 88–152 s).

97. **Process-memory re-measures (closes Open 1).** Base64 at 50 MB
    (`memtrace.ts`): peak 784 MB for the whole browser, 450 MB in the page's
    renderer (the heap column said 58 MB). JSON formatter, 49.9 MB files
    loaded one after another, renderer RSS after a forced GC: 690 MB after
    the first, 920, 1070, 1120, 1170, then level at ~1,220 MB from the 6th
    to the 14th load (one 1,460 MB spike). The JS heap levels at 218 MB
    from the 2nd load, as decision 33 found. Bounded, so not a leak, but
    the process holds ~5× what the heap shows, and Clear input returns heap
    (218 → 66 MB) without lowering RSS (the allocator keeps the pages).
    Counts only processes the script started; an earlier attempt summed
    every renderer on the machine.
98. **Markdown preview: in-page links work.** Headings get GitHub-style ids
    ("Setup & install" → `setup--install`, repeats `-1`, `-2`), in the
    preview (prefixed `md-` so they can't clash with the page's own ids) and
    in the HTML export (unprefixed). A `#…` link scrolls the preview to its
    heading in the same tab instead of opening a new one. Closes Open 4.

## Open

1. **Heap figures understate memory for text tools.** The benchmark's heap
   column leaves out strings V8 keeps outside the heap; decision 97 has
   process-memory numbers for Base64 and the JSON formatter. Showing
   process memory on the benchmark page would need `memtrace.ts` in the
   main run.
2. **CSV → JSON freezes the page while it converts** (decision 96): 10 MB
   freezes for 2.7 s at 4× CPU, 40 MB for 10.4 s. Parsing should move to a
   worker.
3. **Code formatter progress note: no gain seen yet.** With the note inside
   CodeFormatter, 1 MB at 4× showed a 53–58 ms freeze; the trace blamed a
   second render of the whole tool after the worker's result. The note is
   now its own component. Measured 11 Dec on a build that has it (10 runs,
   4×): longest freeze 67–98 ms (median 71), time to result 2.1–2.8 s. That
   is not lower, but the old figure predates the harness's done-check fix
   (decision 95), so the two are not comparable. Next: an interleaved
   before/after run (`perf:regress`) and a trace.

## Blocked

1. **web-vitals.** Installing the `web-vitals` package (which the doc names
   for INP) was denied by the environment's permission check. `rum.ts`
   instead reads the same Event Timing entries web-vitals uses (largest
   interaction duration; that equals INP for pages with fewer than 50
   interactions). Swapping in `onINP` from web-vitals is a one-line change
   once the dependency can be added.

2. **Rust/WASM toolchain** (`wasm-pack`, `wasm-bindgen`) is not installed.
   It is only needed for the PERF-PLAN.md Phase 3 work; nothing in this
   session depends on it.
