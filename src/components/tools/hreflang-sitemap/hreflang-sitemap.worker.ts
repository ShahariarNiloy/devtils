import { serveTask } from "@/lib/perf/worker-task";
import { buildHreflangSitemap, type SitemapOptions } from "./hreflang-sitemap.lib";

serveTask(({ csv, opts }: { csv: string; opts: SitemapOptions }) => buildHreflangSitemap(csv, opts));
