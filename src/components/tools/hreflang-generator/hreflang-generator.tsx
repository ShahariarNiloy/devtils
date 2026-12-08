"use client";

import { Download, Eraser, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { ToolShell } from "@/components/layout/tool-shell";
import type { Tool } from "@/lib/tools-registry";
import {
  SeoChecks,
  SeoCodePanel,
  SeoField,
  SeoPresets,
  SeoRows,
  SeoTextInput,
  SeoWorkspace,
  countChecks,
  downloadText,
  isAbsUrl,
  type SeoRowColumn,
  copyButton,
} from "../seo-shared";
import { HreflangGeneratorContent, seoData } from "./content";
import { parseHead } from "../hreflang-validator/hreflang-validator.lib";
import { SeoLoadUrl, type LoadedPage } from "../seo-shared";
import {
  FORMATS,
  PRESETS,
  SAMPLE_ROWS,
  SAMPLE_XDEFAULT,
  buildHreflang,
  checkHreflang,
  hreflangSitemapFile,
  isBadCell,
  outputRows,
  presetRows,
  type HreflangFormat,
  type HreflangRow,
} from "./hreflang-generator.lib";

const COLUMNS: readonly SeoRowColumn<keyof HreflangRow>[] = [
  { key: "lang", label: "Language code", placeholder: "en-GB", flex: "0 1 110px" },
  { key: "url", label: "URL", placeholder: "https://example.com/uk/", flex: "1 1 200px" },
];

/** Rule A6: everything runs here, except "Load from a page". */
const NETWORK_NOTE = "Local, except Load from a page: sends that URL to our server";

const FILE: Record<HreflangFormat, [string, string]> = {
  html: ["hreflang.html", "text/html"],
  http: ["hreflang-header.txt", "text/plain"],
  xml: ["hreflang-sitemap.xml", "application/xml"],
};

export function HreflangGenerator({ tool }: { tool: Tool }) {
  const [rows, setRows] = useState<HreflangRow[]>(SAMPLE_ROWS);
  const [xdef, setXdef] = useState(SAMPLE_XDEFAULT);
  const [format, setFormat] = useState<HreflangFormat>("html");

  const checks = useMemo(() => checkHreflang(rows, xdef), [rows, xdef]);
  const output = useMemo(() => buildHreflang(rows, xdef, format), [rows, xdef, format]);
  const { omitted } = useMemo(() => outputRows(rows, xdef), [rows, xdef]);
  const empty = !xdef.trim() && rows.every((r) => !r.lang.trim() && !r.url.trim());

  return (
    <ToolShell tool={tool} relatedSlugs={seoData.relatedSlugs}>
      <SeoWorkspace
        counts={countChecks(checks)}
        detail={tool.name}
        empty={empty}
        network={NETWORK_NOTE}
        top={
          <>
            <SeoPresets
              presets={PRESETS}
              onPick={(id) => {
                const p = presetRows(id);
                setRows(p.rows);
                setXdef(p.xdef);
              }}
            />
            <SeoLoadUrl
              handoffSlug={tool.slug}
              label="Load from a page"
              onLoad={(p: LoadedPage) => {
                const { tags } = parseHead(p.page.body);
                if (!tags.length) throw new Error("That page has no hreflang tags yet — start from a preset instead.");
                const x = tags.find((t) => t.lang.toLowerCase() === "x-default");
                setRows(tags.filter((t) => t !== x).map((t) => ({ lang: t.lang, url: t.url })));
                setXdef(x?.url ?? "");
                return `Loaded ${tags.length} hreflang tag${tags.length === 1 ? "" : "s"} from ${new URL(p.page.finalUrl).hostname}.`;
              }}
            />
          </>
        }
        form={
          <>
            <SeoField label="Language versions">
              <SeoRows
                columns={COLUMNS}
                rows={rows}
                onChange={setRows}
                newRow={{ lang: "", url: "" }}
                addLabel="Add a language"
                isBad={(r, k) => isBadCell(r, k)}
              />
            </SeoField>
            <SeoField label="x-default (fallback for everyone else)" hint="Usually your language picker or main homepage.">
              <SeoTextInput
                label="x-default URL"
                value={xdef}
                onChange={setXdef}
                placeholder="https://example.com/"
                mono
                invalid={xdef.trim() !== "" && !isAbsUrl(xdef.trim())}
              />
            </SeoField>
          </>
        }
        results={
          <>
            <SeoChecks checks={checks} empty={empty ? "Add a language version, or start from a preset." : undefined} />
            <SeoCodePanel
              text={output}
              omitted={omitted}
              hasErrors={copyButton(checks).warn}
              lang={format === "http" ? "plain" : "markup"}
              label="Hreflang tags"
              tabs={FORMATS}
              tab={format}
              onTab={setFormat}
              emptyText="Add a language version to generate tags."
              menu={[
                {
                  label: `Download ${FILE[format][0]}`,
                  icon: <Download size={14} />,
                  onSelect: () =>
                    downloadText(FILE[format][0], format === "xml" ? hreflangSitemapFile(rows, xdef) : output, FILE[format][1]),
                  disabled: !output,
                },
                {
                  label: "Load sample",
                  icon: <RotateCcw size={14} />,
                  onSelect: () => {
                    setRows(SAMPLE_ROWS);
                    setXdef(SAMPLE_XDEFAULT);
                  },
                },
                {
                  label: "Clear all",
                  icon: <Eraser size={14} />,
                  onSelect: () => {
                    setRows([{ lang: "", url: "" }]);
                    setXdef("");
                  },
                },
              ]}
            />
          </>
        }
      />
      <HreflangGeneratorContent />
    </ToolShell>
  );
}
