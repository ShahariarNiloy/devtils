import { serveTask } from "@/lib/perf/worker-task";
import { convertAll, type CaseId } from "./text-case.lib";

serveTask(({ text, ids }: { text: string; ids: CaseId[] }) => convertAll(text, ids));
