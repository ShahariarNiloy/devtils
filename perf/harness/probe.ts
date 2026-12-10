/**
 * In-page measurement, installed with `page.addInitScript(installProbe)`.
 *
 * Playwright serialises `installProbe` to a string, so it must be fully
 * self-contained: no imports, no closures over module scope.
 *
 * What it records (the doc's "Measuring by stats" section):
 *  - long tasks (PerformanceObserver "longtask") → longest freeze, total blocked
 *  - Event Timing entries for interactions → input delay
 *  - performance marks `perf:input-set` / `perf:output-ready` → time to result
 *
 * "Output ready" is the first animation frame after the tool's `done`
 * check passes. The check runs on DOM mutations (throttled to one per
 * frame) and must stay cheap: it reads a short head of the output, never
 * the whole thing, so the probe itself doesn't show up as a long task.
 */

export type InputMethod =
  /** CodeMirror: a synthetic paste into `.cm-content` (select-all happens first). */
  | { kind: "cm"; selector: string; payload: number }
  /** <textarea>/<input>: native value setter + input event, like React sees typing. */
  | { kind: "value"; selector: string; payload: number }
  /** <input type=file>: files set through DataTransfer + change event. */
  | { kind: "file"; selector: string; payloads: number[] }
  /** Drop files on an element. */
  | { kind: "drop"; selector: string; payloads: number[] }
  /** Files handed over by the runner from disk (page.setInputFiles) right after the mark. */
  | { kind: "external"; files: number }
  /** A <textarea> or a CodeMirror editor, whichever the page has (resolved by the runner). */
  | { kind: "auto"; textarea: string; cm: string; payload: number }
  /** Arbitrary script for form-style tools. `payloads` are available as `P`. */
  | { kind: "script"; code: string; payloads: number[] };

export interface StartSpec {
  input: InputMethod;
  /** JS body returning true when the output is ready, or a string starting "error:" on failure. */
  done: string;
  /** JS body returning a short signature of the current output, used to detect change. */
  signature?: string;
  /**
   * JS body run once before timing starts; its result is `a` in `done` and
   * `signature`. Use it to find an element with a scan that would be too
   * slow to repeat every frame.
   */
  anchor?: string;
}

export interface RunMetrics {
  status: "ok" | "timeout" | "error" | "rejected";
  detail: string;
  timeToResult: number;
  longestFreeze: number;
  totalBlocked: number;
  longTasks: number;
  inputDelay: number;
  interactions: number;
  windowMs: number;
}

interface ProbeApi {
  /** Number of files in the measured input (for "every file done" checks). */
  expected: number;
  payloads: (string | Blob)[];
  names: string[];
  load(urls: { url: string; as: "text" | "blob"; name: string }[]): Promise<number[]>;
  start(spec: StartSpec): Promise<void>;
  /** Run setup code (with `setNative` and the helpers) and wait for it. */
  exec(code: string): Promise<void>;
  /** Evaluate a `done`/`signature` body now (debugging). */
  peek(code: string): unknown;
  wait(timeoutMs: number, quietMs: number): Promise<RunMetrics>;
}

declare global {
  interface Window {
    __perf: ProbeApi;
  }
}

export function installProbe(): void {
  type Freeze = { start: number; duration: number };
  type EventEntry = PerformanceEntry & { interactionId?: number; processingStart?: number };
  const freezes: Freeze[] = [];
  const events: EventEntry[] = [];
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) freezes.push({ start: e.startTime, duration: e.duration });
    }).observe({ type: "longtask", buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) events.push(e as EventEntry);
    }).observe({ type: "event", buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  } catch {}

  let t0 = 0;
  let readyAt = 0;
  let doneState: true | string | false = false;
  let check: (() => unknown) | null = null;
  let sig: (() => unknown) | null = null;
  let baseline: unknown = undefined;
  let mo: MutationObserver | null = null;
  let scheduled = false;

  /** Helpers visible to `done` / `signature` bodies. */
  const helpers = {
    a: null as unknown,
    q: (s: string) => document.querySelector(s),
    qa: (s: string) => Array.from(document.querySelectorAll(s)),
    /** First `n` characters of an element's text, walking text nodes (O(n), not O(size)). */
    head(el: Element | null, n = 400): string {
      if (!el) return "";
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let out = "";
      for (let node = w.nextNode(); node && out.length < n; node = w.nextNode()) out += node.nodeValue ?? "";
      return out.slice(0, n);
    },
    text(s: string, n = 400): string {
      return helpers.head(document.querySelector(s), n);
    },
    /** The signature now (null without one). */
    sigNow(): unknown {
      return sig ? sig() : null;
    },
    /** A placeholder like "Formatting…" or "Reading 3 of 9…" in the signature. */
    busy(): boolean {
      const sg = JSON.stringify(helpers.sigNow());
      // A "…ing…" status, or an empty-output placeholder shown while the new result computes.
      // No \b before the capital: signatures glue labels to the status ("ConvertRendering…"), and a
      // word boundary there let the JSON formatter's "Rendering…" count as a result.
      return /[A-Z][a-z]+ing\b[^"]{0,24}…/.test(sg) || /^"?(Output will appear here\.|—|Nothing to show yet\.)?"?$/.test(sg);
    },
    /** True when the signature differs from its value at start. An array signature must differ in every element. */
    changed(): boolean {
      if (!sig) return true;
      const now = sig();
      if (Array.isArray(now) && Array.isArray(baseline)) return now.every((v, i) => JSON.stringify(v) !== JSON.stringify((baseline as unknown[])[i]));
      return JSON.stringify(now) !== JSON.stringify(baseline);
    },
  };

  const compile = (body: string) =>
    new Function("h", `const {q,qa,head,text,changed,busy,sigNow,a}=h; ${body}`) as (h: typeof helpers) => unknown;

  const evaluate = () => {
    scheduled = false;
    if (doneState !== false || !check) return;
    let r: unknown;
    // A tool refusing the input (e.g. "File too large") is a result, not a hang.
    const toast = document.querySelector("[data-sonner-toast][data-type=error]");
    if (toast) {
      // Title and description as two sentences (innerText ran them together and
      // picked up the action button's label).
      const part = (sel: string) => (toast.querySelector(sel)?.textContent ?? "").replace(/\s+/g, " ").trim();
      const title = part("[data-title]");
      const desc = part("[data-description]");
      const text = title ? [title, desc].filter(Boolean).map((s) => s.replace(/[.!?]?$/, ".")).join(" ") : ((toast as HTMLElement).innerText ?? "").replace(/\s+/g, " ").trim();
      doneState = "rejected:" + text.slice(0, 160);
      readyAt = performance.now();
      return;
    }
    try {
      r = check();
    } catch (e) {
      r = false;
    }
    if (r === true) {
      doneState = true;
      requestAnimationFrame(() => {
        readyAt = performance.now();
        performance.mark("perf:output-ready");
      });
    } else if (typeof r === "string" && r.startsWith("error:")) {
      doneState = r;
      readyAt = performance.now();
    }
  };
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(evaluate);
  };

  const setNative = (el: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const api: ProbeApi = {
    expected: 0,
    payloads: [],
    names: [],
    async load(urls) {
      const ids: number[] = [];
      for (const u of urls) {
        const res = await fetch(u.url);
        const v = u.as === "text" ? await res.text() : await res.blob();
        ids.push(api.payloads.push(v) - 1);
        api.names.push(u.name);
      }
      return ids;
    },
    async start(spec) {
      helpers.a = spec.anchor ? compile(spec.anchor)(helpers) : null;
      check = (() => {
        const f = compile(spec.done);
        return () => f(helpers);
      })();
      sig = spec.signature
        ? (() => {
            const f = compile(spec.signature as string);
            return () => f(helpers);
          })()
        : null;
      baseline = sig ? sig() : undefined;
      doneState = false;
      readyAt = 0;

      const file = (i: number) => {
        const p = api.payloads[i];
        return new File([p], api.names[i], { type: p instanceof Blob ? p.type : "text/plain" });
      };
      const inp = spec.input;
      api.expected = inp.kind === "file" || inp.kind === "drop" ? inp.payloads.length : inp.kind === "external" ? inp.files : 0;

      // Build everything the input needs (File objects, DataTransfer) first, in
      // this task. A File made from a 50 MB string costs ~150 ms of encoding;
      // that is the harness's work, not the tool's, so it must end before the
      // mark. The measured step below only hands the input over.
      let apply: () => void;
      if (inp.kind === "cm") {
        const el = document.querySelector(inp.selector);
        if (!el) throw new Error(`no element ${inp.selector}`);
        const dt = new DataTransfer();
        dt.setData("text/plain", String(api.payloads[inp.payload]));
        apply = () => el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
      } else if (inp.kind === "value") {
        const el = document.querySelector(inp.selector);
        if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) throw new Error(`no field ${inp.selector}`);
        const v = String(api.payloads[inp.payload]);
        apply = () => setNative(el, v);
      } else if (inp.kind === "file") {
        const el = document.querySelector(inp.selector);
        if (!(el instanceof HTMLInputElement)) throw new Error(`no file input ${inp.selector}`);
        const dt = new DataTransfer();
        for (const i of inp.payloads) dt.items.add(file(i));
        apply = () => {
          el.files = dt.files;
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        };
      } else if (inp.kind === "drop") {
        const el = document.querySelector(inp.selector);
        if (!el) throw new Error(`no drop target ${inp.selector}`);
        const dt = new DataTransfer();
        for (const i of inp.payloads) dt.items.add(file(i));
        apply = () => {
          for (const type of ["dragenter", "dragover", "drop"]) el.dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }));
        };
      } else if (inp.kind === "auto") {
        throw new Error("auto input must be resolved by the runner");
      } else if (inp.kind === "external") {
        apply = () => {};
      } else {
        const P = inp.payloads.map((i) => api.payloads[i]);
        const fn = new Function("P", "setNative", "h", `return (async () => { ${inp.code} })()`) as (
          p: (string | Blob)[],
          s: typeof setNative,
          h: typeof helpers,
        ) => Promise<void>;
        // Not awaited: the work it triggers is what we measure.
        apply = () => void fn(P, setNative, helpers);
      }

      // Let the preparation task end (and a frame pass), then start clean.
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
      freezes.length = 0;
      events.length = 0;
      mo?.disconnect();
      mo = new MutationObserver(schedule);
      mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
      performance.mark("perf:input-set");
      t0 = performance.now();
      apply();
      schedule();
    },
    peek(code) {
      return compile(code)(helpers);
    },
    async exec(code) {
      const fn = new Function("setNative", "h", `return (async () => { const {q,qa,head,text} = h; ${code} })()`) as (
        s: typeof setNative,
        h: typeof helpers,
      ) => Promise<void>;
      await fn(setNative, helpers);
    },
    wait(timeoutMs, quietMs) {
      return new Promise((resolve) => {
        const deadline = t0 + timeoutMs;
        const finish = (status: RunMetrics["status"], detail: string) => {
          mo?.disconnect();
          const end = performance.now();
          // Only tasks that started after the input was handed over belong to the tool.
          const inWindow = freezes.filter((f) => f.start >= t0 - 1);
          const longest = inWindow.reduce((m, f) => Math.max(m, f.duration), 0);
          // The doc's definition: the sum of whole freezes (not Lighthouse's "minus 50 ms").
          const total = inWindow.reduce((s, f) => s + f.duration, 0);
          const inter = events.filter((e) => (e.interactionId ?? 0) > 0 && e.startTime >= t0 - 1);
          const delay = inter.reduce((m, e) => Math.max(m, e.duration), 0);
          resolve({
            status,
            detail,
            timeToResult: status === "ok" ? readyAt - t0 : NaN,
            longestFreeze: longest,
            totalBlocked: total,
            longTasks: inWindow.length,
            inputDelay: delay,
            interactions: inter.length,
            windowMs: end - t0,
          });
        };
        const tick = () => {
          const now = performance.now();
          if (doneState === true && readyAt > 0) {
            // Settle: keep collecting until no long task has ended for `quietMs`.
            const lastEnd = freezes.reduce((m, f) => Math.max(m, f.start + f.duration), readyAt);
            if (now - lastEnd >= quietMs || now > deadline + quietMs) return finish("ok", "");
          } else if (typeof doneState === "string") {
            if (doneState.startsWith("rejected:")) return finish("rejected", doneState.slice(9, 200));
            return finish("error", doneState.slice(6, 200));
          } else if (now > deadline) {
            return finish("timeout", `no result after ${timeoutMs} ms`);
          } else if (!scheduled) {
            // Polling backstop for outputs that change without DOM mutations (canvas, workers + timers).
            schedule();
          }
          setTimeout(tick, 50);
        };
        tick();
      });
    },
  };
  window.__perf = api;
}
