/**
 * The shared base every tool starts from (the speed plan's "Shared base"):
 * worker runner, virtualised output, size thresholds and timing marks.
 * `ToolShell` provides the tool's slug to these hooks, so a tool rendered
 * inside it is measured by default.
 */
export { ToolPerfProvider, useToolSlug } from "./context";
export { useWorkerTask, type WorkerTaskOptions, type WorkerTaskState } from "./use-worker-task";
export { useVirtualList } from "./use-virtual-list";
export { VirtualLines, CODE_ROW_PX } from "./virtual-lines";
export { useToolTimingMark } from "./use-tool-timing";
export { PreviewNote } from "./preview-note";
export { useDelayedFlag } from "./use-delayed-flag";
export { createTaskRunner, type TaskRunner, type TaskOutcome } from "./task-runner";
export * from "@/lib/perf/thresholds";
