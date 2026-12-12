import { serveTask } from "@/lib/perf/worker-task";
import { analyzeText } from "./word-counter.lib";

serveTask(analyzeText);
