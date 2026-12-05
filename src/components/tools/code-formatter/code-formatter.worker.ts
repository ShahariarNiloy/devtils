import { serveTask } from "@/lib/perf/worker-task";
import { format, type FormatOptions, type LanguageId } from "./code-formatter.lib";

serveTask(({ code, language, options }: { code: string; language: LanguageId; options: FormatOptions }) => format(code, language, options));
