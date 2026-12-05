import type { TaskRequest, TaskResponse } from "@/lib/perf/worker-task";

export type TaskOutcome<O> =
  | { status: "done"; output: O }
  | { status: "error"; error: string }
  /** A newer job replaced this one before it finished. */
  | { status: "superseded" };

export interface TaskRunner<I, O, P = never> {
  /** `onPartial` receives a streaming task's pieces, in order, before the result. */
  run(input: I, onPartial?: (partial: P) => void): Promise<TaskOutcome<O>>;
  dispose(): void;
}

/**
 * The imperative half of the shared worker runner, for tools with their own
 * async flow (`useWorkerTask` is the hook built on the same rules). Starting
 * a job while another is running terminates the worker — a long synchronous
 * job really stops — and the older promise resolves as "superseded". A
 * worker that dies (e.g. out of memory) resolves as an error, never a
 * crashed tab.
 */
export function createTaskRunner<I, O, P = never>(createWorker: () => Worker): TaskRunner<I, O, P> {
  let worker: Worker | null = null;
  let current: { id: number; resolve: (o: TaskOutcome<O>) => void } | null = null;
  let nextId = 0;

  const stop = () => {
    worker?.terminate();
    worker = null;
  };

  return {
    run(input, onPartial) {
      if (current) {
        current.resolve({ status: "superseded" });
        current = null;
        stop();
      }
      if (!worker) worker = createWorker();
      const w = worker;
      const id = ++nextId;
      return new Promise<TaskOutcome<O>>((resolve) => {
        current = { id, resolve };
        const finish = (o: TaskOutcome<O>) => {
          if (current?.id !== id) return;
          current = null;
          resolve(o);
        };
        w.onmessage = (e: MessageEvent<TaskResponse<O, P>>) => {
          const m = e.data;
          if (m.id !== id) return;
          if ("partial" in m) {
            if (current?.id === id) onPartial?.(m.partial);
            return;
          }
          finish(m.ok ? { status: "done", output: m.output } : { status: "error", error: m.error });
        };
        w.onerror = (e) => {
          e.preventDefault();
          stop();
          finish({ status: "error", error: "This input is too large to process in a browser tab (the background worker ran out of memory)." });
        };
        w.postMessage({ id, input } satisfies TaskRequest<I>);
      });
    },
    dispose() {
      current?.resolve({ status: "superseded" });
      current = null;
      stop();
    },
  };
}
