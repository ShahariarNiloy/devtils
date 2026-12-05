import { serveTask } from "@/lib/perf/worker-task";
import { format, minify, xmlToJson, type FormatResult, type XmlFormatOptions } from "./xml-formatter.lib";

export interface XmlTask {
  xml: string;
  mode: "format" | "minify" | "json";
  options: XmlFormatOptions;
}

serveTask(({ xml, mode, options }: XmlTask): FormatResult | Promise<FormatResult> => {
  if (mode === "minify") return { ok: true, output: minify(xml) };
  if (mode === "json") return xmlToJson(xml);
  return format(xml, options);
});
