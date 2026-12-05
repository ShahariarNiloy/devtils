import { serveTask } from "@/lib/perf/worker-task";
import { runEntityTask } from "./html-entity.lib";

serveTask(runEntityTask);
