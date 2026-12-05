# utilyx "all in" speed plan

Goal: every live tool passes all five metrics at 1 MB with 4× CPU throttle
(the doc's bar for "lightning fast" is 90% of tools), and stays there.
Every decision below is measured with the harness in `perf/` before and
after.

Status: draft for review. Nothing here is started; the stress run from the
speed plan is still finishing and its REPORT.md is the baseline this plan
works from.

---

## 1. What is actually slow (from the traces so far)

| Cause | Share of failures (est.) | Tools |
| --- | --- | --- |
| Browser layout of large text in `<textarea>` / `<pre>` | High | word counter, case converter, Base64, URL, HTML entity, regex tester |
| Parsing the whole input on the main thread | High | ~12 converters via `useConverter`, JSON Schema |
| Rendering every output line or row | Medium (partly fixed) | formatter output, SEO panels, URL params, CSV preview, markdown |
| React re-rendering the whole workspace per input | Low–medium | JSON formatter at 4× (60–70 ms on 1 KB) |
| Heavy library work on the main thread | Fixed for formatters | Prettier, sql-formatter |
| Library memory blow-up | One case | sql-formatter on statements over 150 KB |

Slow computation in JavaScript is rarely the cause. That decides most of
the choices below.

---

## 2. Decisions to make first (alternatives and recommendation)

### D1. Text input and output surface
| Option | Pros | Cons |
| --- | --- | --- |
| **A. Shared CodeMirror for every input/output** (recommended) | Already in the repo and lazy-loaded; draws only visible lines; one component to tune | Prose tools look like a code editor unless styled; one long line without newlines still lays out whole |
| B. Keep `<textarea>`, cap preview, contain layout | Smallest change | Input layout of 1 MB still freezes 1–2 s; doesn't reach the bar |
| C. Custom virtualised editor | Full control | Weeks of work, accessibility and IME risk |

### D2. Where computation runs
| Option | Pros | Cons |
| --- | --- | --- |
| **A. Worker always, for every tool** (recommended) | One rule, no size thresholds to get wrong; main thread only paints | ~2–5 ms postMessage per keystroke on tiny inputs (still under bars) |
| B. Worker above 100 KB (today's shared threshold) | Zero overhead on small inputs | Two code paths per tool; 4× small-input cases stay on main thread |

### D3. Moving large data between page and worker
| Option | Pros | Cons |
| --- | --- | --- |
| A. Strings via postMessage (today) | Simple | Copy cost (~50 ms per 50 MB) on both sides |
| **B. Transferable `ArrayBuffer` (UTF-8 bytes)** (recommended first) | Zero-copy, no new headers | Decode/encode at the edges |
| C. `SharedArrayBuffer` (needs cross-origin isolation) | Shared memory, threaded WASM possible | Adds COEP header: must audit `/embed`, image-from-URL, any cross-origin asset |

### D4. Native-speed engines (Rust → WASM)
| Option | Pros | Cons |
| --- | --- | --- |
| A. No Rust; JS in workers | No toolchain change | Large diff, SQL memory cap, 500 MB PDFs stay limited |
| **B. Rust only where measured to win** (recommended) | Targets diff, SQL/XML formatting, PDF, Base64 ≥ 50 MB, regex at scale | Needs `wasm-pack` / `wasm-bindgen` in dev and CI (Rust 1.100 is installed; wasm-pack is not, and installing it may need your permission) |
| C. Rust core for every tool | One engine | Most tools gain nothing; bigger downloads; months |

### D5. Re-render isolation (JSON formatter and other big workspaces)
| Option | Pros | Cons |
| --- | --- | --- |
| **A. Zustand selectors per panel + `startTransition` for output** (recommended) | Zustand already a dependency; incremental | Refactor of the formatter's state hook |
| B. React Compiler | Automatic memoisation | Build change; less predictable |

### D6. Enforcement
| Option | Pros | Cons |
| --- | --- | --- |
| A. Regression check only (median 10% worse) | Already built | Lets a tool sit below its bar forever |
| B. Regression check plus hard class bars in CI, nightly full run | Claims can't drift | Actions minutes (~1–2 h a night) |
| **C. Local only: `pnpm perf:check` before each push, full run before a release** (owner's choice) | No Actions minutes | Relies on running it; hard bars not enforced automatically |

---

## 3. Work, in order

Each phase ends with a harness run of the affected tools and a
before/after table, and only moves on if the numbers moved.

| Phase | Work | Depends on | Size |
| --- | --- | --- | --- |
| **P1** | `useConverter`: parse large inputs in the conversion worker, send back output + error only (≈12 tools) | D2 | M |
| **P1** | CodeMirror for word counter, case converter, Base64, URL, HTML entity, regex test string | D1 | M |
| **P1** | `VirtualLines` for every remaining long output (CSV preview, markdown preview tables, JSON diff list) | — | S |
| **P2** | Worker-always for the remaining sync tools (cron, URL parser, color, etc. are trivial) | D2 | S |
| **P2** | JSON formatter re-render isolation | D5 | M |
| **P2** | Transferable buffers for inputs over 1 MB | D3-B | S |
| **P3** | Rust/WASM: diff engine, SQL + XML formatter, Base64/hash for large inputs | D4, wasm toolchain | L |
| **P3** | Cross-origin isolation (if D3-C): audit, then threaded WASM image pool | D3-C | M |
| **P4** | Rust PDF engine (merge/split/compress at 500 MB) | D4 | L |
| **P5** | Service-worker precache, palette/catalogue prefetch, per-tool JS budgets checked locally | — | S |
| **P5** | Hard bars in `perf:check` (local), full run before releases, real-user timings on (after privacy review) | D6 | S |

Sizes: S ≈ hours, M ≈ a day, L ≈ several days (agent-paced, including
measurement).

---

## 4. What is realistic today

The harness itself is the slow part: a full stress run takes about 4–6
hours on this machine. So "today" realistically covers:

- **P1 in full**: converter hook, CodeMirror swap in six text tools, remaining
  virtualisation. Measured with targeted before/after runs, not a full plan
  run.
- **P2, partly**: worker-always for the small tools; JSON formatter
  isolation if time allows.
- **One full stress run at the end** to recompute the 90% gate.

P3–P4 (Rust engines, cross-origin isolation) are multi-day and need the
wasm toolchain and a header audit first. Starting them today would leave
half-finished engines in the tree.

---

## 5. Acceptance criteria

- The 90% gate (all five metrics at 1 MB, 4×) shown as passing on `/benchmarks`
  from a full run, not a partial one.
- No case regresses more than 10% versus today's baseline (interleaved check).
- Every tool still passes `pnpm test`, `tsc`, `eslint`; no new `any`.
- Stated limits on each tool page come from the run, not from config.
- Wording on the site changes to "lightning fast" only after the gate passes.

## 6. Risks

| Risk | Mitigation |
| --- | --- |
| CodeMirror changes how prose tools feel | Prose theme (no gutter, wrapping, sans font); review screenshots before merging |
| Worker-always adds latency on tiny inputs | Measure the 1 KB rung before/after; keep the sync path behind the shared hook if it costs more than ~5 ms |
| COEP breaks embeds or cross-origin images | Audit first; it's only needed for SharedArrayBuffer and threaded WASM |
| Rust toolchain blocked in this environment | Phase 3 waits on your approval to install wasm-pack |
| Contention makes absolute numbers noisy | Before/after always interleaved; final gate from a dedicated run |

## 7. Decisions needed from you

1. D1: CodeMirror for prose tools? (recommended: yes)
2. D2: worker-always, or keep the 100 KB threshold?
3. D3: start with transferable buffers, and defer cross-origin isolation?
4. D4: approve installing `wasm-pack`/`wasm-bindgen` for Phase 3?
5. Scope for today: P1 + P2 as above?

---

## 8. Cross-origin isolation audit (first pass, code reading only — not browser-tested)

Needed only for SharedArrayBuffer / threaded WASM (D3-C, Phase 3).

| Resource | Where | Under `COEP: require-corp` | Under `COEP: credentialless` |
| --- | --- | --- | --- |
| Cloudflare Web Analytics beacon | `src/app/layout.tsx:111`, every page | Blocked unless Cloudflare sends CORP (unverified) | Likely loads; Safari support for `credentialless` unverified |
| External favicon / share image previews | `seo-shared/seo-previews.tsx:46, :90` | Blocked | Loads |
| JSON "Load from URL", JWKS fetch, blur-placeholder URL | `fetch-url-dialog.tsx:43`, `useJwtDecoder.ts:139`, `use-blur-placeholder.ts:44` | Fine (CORS fetches) | Fine |
| Image/PDF previews | `blob:` URLs | Fine | Fine |
| Fonts | Self-hosted | Fine | Fine |
| `/embed/*` (framed by other sites) | — | Unaffected if COEP isn't applied to `/embed` | Same |

**Recommendation:** never site-wide. Send `COEP: credentialless` (COOP is
already set) only on the tool routes that use threaded WASM: image compressor,
image converter, PDF tools, possibly diff. Keep a single-threaded fallback for
browsers without `credentialless`.

**Before enabling:** verify the beacon under the header, verify Safari
behaviour, and browser-test each affected tool page with a build.
