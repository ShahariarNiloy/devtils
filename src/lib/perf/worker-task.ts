/**
 * The worker side of the shared worker runner. A tool's worker file is one
 * line:
 *
 *   serveTask((input: MyInput) => compute(input));
 *
 * and the page uses `useWorkerTask` (components/layout/tool-perf). Every
 * message carries a job id so the page can drop stale answers; a job the
 * page no longer wants is stopped by terminating the worker, not by a flag,
 * so a long synchronous computation really ends.
 */

export interface TaskRequest<I> {
  id: number;
  input: I;
}

export type TaskResponse<O, P = never> =
  | { id: number; ok: true; output: O; ms: number }
  | { id: number; ok: false; error: string }
  /** A piece of the result, sent before the final answer (streaming tasks). */
  | { id: number; partial: P };

interface WorkerScope {
  onmessage: ((e: MessageEvent) => void) | null;
  postMessage(message: unknown): void;
}

/** Answer `TaskRequest`s with `compute(input)` (sync or async). */
export function serveTask<I, O>(compute: (input: I) => O | Promise<O>): void {
  const scope = globalThis as unknown as WorkerScope;
  scope.onmessage = async (e: MessageEvent) => {
    const { id, input } = e.data as TaskRequest<I>;
    const started = performance.now();
    try {
      const output = await compute(input);
      scope.postMessage({ id, ok: true, output, ms: performance.now() - started } satisfies TaskResponse<O>);
    } catch (err) {
      scope.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) } satisfies TaskResponse<O>);
    }
  };
}

/**
 * Like `serveTask`, for jobs that can show part of their result early:
 * `compute` calls `emit` with each piece as it is ready (the page receives
 * them in order through `createTaskRunner`'s `onPartial`), then returns the
 * full result.
 */
export function serveStreamTask<I, O, P>(compute: (input: I, emit: (partial: P) => void) => O | Promise<O>): void {
  const scope = globalThis as unknown as WorkerScope;
  scope.onmessage = async (e: MessageEvent) => {
    const { id, input } = e.data as TaskRequest<I>;
    const started = performance.now();
    const emit = (partial: P) => scope.postMessage({ id, partial } satisfies TaskResponse<O, P>);
    try {
      const output = await compute(input, emit);
      scope.postMessage({ id, ok: true, output, ms: performance.now() - started } satisfies TaskResponse<O, P>);
    } catch (err) {
      scope.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) } satisfies TaskResponse<O, P>);
    }
  };
}
