"use client";

import { Braces, Eraser, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ToolShell } from "@/components/layout/tool-shell";
import type { Tool } from "@/lib/tools-registry";
import {
  SeoChecks,
  SeoCodePanel,
  SeoField,
  SeoRows,
  SeoSegmented,
  SeoSelect,
  SeoTextArea,
  SeoTextInput,
  SeoWorkspace,
  countChecks,
  copyButton,
} from "../seo-shared";
import {
  ARTICLE_KINDS,
  AVAILABILITY,
  CURRENCIES,
  EVENT_MODES,
  LD_TYPES,
  SAMPLE_LD,
  buildJsonLd,
  clearType,
  isEmptyType,
  sampleType,
  type LdFields,
  type LdType,
} from "./json-ld-generator.lib";
import { JsonLdGeneratorContent, seoData } from "./content";

const FAQ_COLUMNS = [
  { key: "q", label: "Question", flex: "1 1 100%" },
  { key: "a", label: "Answer", flex: "1 1 100%" },
] as const;

const CRUMB_COLUMNS = [
  { key: "name", label: "Name", placeholder: "Home", flex: "1 1 120px" },
  { key: "url", label: "URL", placeholder: "https://example.com/", flex: "2 1 180px" },
] as const;

/** The form groups that are plain objects of string fields. */
type Group = Exclude<keyof LdFields, "faq" | "crumbs">;

interface FieldSpec {
  key: string;
  label: string;
  placeholder?: string;
  mono?: boolean;
  kind?: "area" | "select";
  options?: readonly { value: string; label: string }[];
  hint?: string;
}

const GROUP: Partial<Record<LdType, Group>> = {
  Article: "article",
  Product: "product",
  Organization: "org",
  WebSite: "website",
  Person: "person",
  LocalBusiness: "business",
  SoftwareApplication: "software",
  Event: "event",
};

const FIELDS: Record<Group, readonly FieldSpec[]> = {
  article: [
    { key: "kind", label: "Article type", kind: "select", options: ARTICLE_KINDS, hint: "BlogPosting for blog posts, NewsArticle for news." },
    { key: "headline", label: "Headline", placeholder: "How we made utilyx private by default" },
    { key: "description", label: "Description (optional)", kind: "area" },
    { key: "image", label: "Image URL", placeholder: "https://example.com/cover.png", mono: true },
    { key: "author", label: "Author", placeholder: "Ada Lovelace" },
    { key: "authorUrl", label: "Author URL (optional)", placeholder: "https://example.com/ada", mono: true },
    { key: "date", label: "Published (YYYY-MM-DD)", placeholder: "2026-11-20", mono: true },
    { key: "modified", label: "Last modified (optional, YYYY-MM-DD)", placeholder: "2026-11-28", mono: true },
    { key: "publisher", label: "Publisher", placeholder: "utilyx" },
    { key: "pageUrl", label: "Page URL (optional, mainEntityOfPage)", placeholder: "https://example.com/blog/post", mono: true },
  ],
  product: [
    { key: "name", label: "Name", placeholder: "utilyx Pro" },
    { key: "image", label: "Image URL", placeholder: "https://example.com/product.png", mono: true },
    { key: "desc", label: "Description", kind: "area" },
    { key: "brand", label: "Brand (optional)", placeholder: "utilyx" },
    { key: "sku", label: "SKU (optional)", placeholder: "UTX-PRO-1", mono: true },
    { key: "price", label: "Price", placeholder: "9.00", mono: true },
    { key: "currency", label: "Currency", kind: "select", options: CURRENCIES },
    { key: "availability", label: "Availability", kind: "select", options: AVAILABILITY },
    { key: "offerUrl", label: "Offer URL (optional)", placeholder: "https://example.com/buy", mono: true },
  ],
  org: [
    { key: "name", label: "Name", placeholder: "utilyx" },
    { key: "url", label: "Website", placeholder: "https://utilyx.dev", mono: true },
    { key: "logo", label: "Logo URL", placeholder: "https://utilyx.dev/logo.png", mono: true },
    { key: "sameAs", label: "Profiles (one URL per line)", kind: "area", placeholder: "https://github.com/you\nhttps://x.com/you" },
  ],
  website: [
    { key: "name", label: "Site name", placeholder: "utilyx" },
    { key: "url", label: "Home page URL", placeholder: "https://example.com/", mono: true },
    { key: "search", label: "Site search URL (optional)", placeholder: "https://example.com/search?q={search_term_string}", mono: true, hint: "Put {search_term_string} where the query goes." },
  ],
  person: [
    { key: "name", label: "Name", placeholder: "Ada Lovelace" },
    { key: "jobTitle", label: "Job title (optional)", placeholder: "Engineer" },
    { key: "url", label: "Website (optional)", placeholder: "https://example.com/", mono: true },
    { key: "image", label: "Photo URL (optional)", placeholder: "https://example.com/photo.jpg", mono: true },
    { key: "sameAs", label: "Profiles (one URL per line)", kind: "area", placeholder: "https://github.com/you" },
  ],
  business: [
    { key: "name", label: "Business name", placeholder: "Bean There Café" },
    { key: "street", label: "Street address", placeholder: "1 High Street" },
    { key: "city", label: "City", placeholder: "London" },
    { key: "region", label: "Region (optional)", placeholder: "Greater London" },
    { key: "postal", label: "Postal code", placeholder: "N1 9AA", mono: true },
    { key: "country", label: "Country code", placeholder: "GB", mono: true },
    { key: "phone", label: "Telephone", placeholder: "+44 20 7946 0000", mono: true },
    { key: "url", label: "Website (optional)", placeholder: "https://example.com/", mono: true },
    { key: "image", label: "Image URL", placeholder: "https://example.com/shopfront.jpg", mono: true },
    { key: "priceRange", label: "Price range (optional)", placeholder: "££" },
  ],
  software: [
    { key: "name", label: "Name", placeholder: "utilyx" },
    { key: "url", label: "Website (optional)", placeholder: "https://example.com/", mono: true },
    { key: "os", label: "Operating system", placeholder: "Web, Windows, macOS" },
    { key: "category", label: "Category", placeholder: "DeveloperApplication" },
    { key: "price", label: "Price (0 for free)", placeholder: "0", mono: true },
    { key: "currency", label: "Currency", kind: "select", options: CURRENCIES },
  ],
  event: [
    { key: "name", label: "Event name", placeholder: "Launch meetup" },
    { key: "start", label: "Starts (ISO 8601)", placeholder: "2027-01-15T18:30:00+00:00", mono: true },
    { key: "end", label: "Ends (optional, ISO 8601)", placeholder: "2027-01-15T21:00:00+00:00", mono: true },
    { key: "mode", label: "Attendance", kind: "select", options: EVENT_MODES },
    { key: "place", label: "Venue name", placeholder: "The Hall" },
    { key: "address", label: "Venue address", placeholder: "1 High Street, London N1 9AA, GB" },
    { key: "onlineUrl", label: "Online URL (for online events)", placeholder: "https://example.com/live", mono: true },
    { key: "url", label: "Event page URL (optional)", placeholder: "https://example.com/event", mono: true },
    { key: "desc", label: "Description (optional)", kind: "area" },
  ],
};

export function JsonLdGenerator({ tool }: { tool: Tool }) {
  const [type, setType] = useState<LdType>("Article");
  const [f, setF] = useState<LdFields>(SAMPLE_LD);
  const result = useMemo(() => buildJsonLd(type, f), [type, f]);
  const empty = isEmptyType(f, type);
  const group = GROUP[type];

  const setField = (g: Group, k: string, v: string) => setF((o) => ({ ...o, [g]: { ...o[g], [k]: v } }));

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(result.json);
      toast.success("JSON copied without the script tag");
    } catch {
      toast.error("Couldn't copy — your browser blocked clipboard access");
    }
  };

  return (
    <ToolShell tool={tool} relatedSlugs={seoData.relatedSlugs}>
      <SeoWorkspace
        counts={countChecks(result.checks)}
        detail={tool.name}
        empty={empty}
        top={<SeoSegmented label="Schema type" options={LD_TYPES} value={type} onChange={setType} />}
        form={
          <>
            {group &&
              FIELDS[group].map((spec) => {
                const values = f[group] as Record<string, string>;
                const value = values[spec.key] ?? "";
                return (
                  <SeoField key={`${group}-${spec.key}`} label={spec.label} hint={spec.hint}>
                    {spec.kind === "select" && spec.options ? (
                      <SeoSelect label={spec.label} value={value} onChange={(v) => setField(group, spec.key, v)} options={spec.options} />
                    ) : spec.kind === "area" ? (
                      <SeoTextArea
                        label={spec.label}
                        value={value}
                        onChange={(v) => setField(group, spec.key, v)}
                        height="76px"
                        mono={false}
                        placeholder={spec.placeholder}
                      />
                    ) : (
                      <SeoTextInput
                        label={spec.label}
                        value={value}
                        onChange={(v) => setField(group, spec.key, v)}
                        placeholder={spec.placeholder}
                        mono={spec.mono}
                        invalid={result.omitted.some((o) => o.what.toLowerCase().startsWith(spec.key.toLowerCase()))}
                      />
                    )}
                  </SeoField>
                );
              })}
            {type === "FAQPage" && (
              <SeoField label="Questions and answers">
                <SeoRows
                  columns={FAQ_COLUMNS}
                  rows={f.faq}
                  onChange={(faq) => setF((o) => ({ ...o, faq }))}
                  newRow={{ q: "", a: "" }}
                  addLabel="Add a question"
                />
              </SeoField>
            )}
            {type === "BreadcrumbList" && (
              <SeoField label="Trail, from home to this page">
                <SeoRows
                  columns={CRUMB_COLUMNS}
                  rows={f.crumbs}
                  onChange={(crumbs) => setF((o) => ({ ...o, crumbs }))}
                  newRow={{ name: "", url: "" }}
                  addLabel="Add a level"
                />
              </SeoField>
            )}
          </>
        }
        results={
          <>
            <SeoChecks checks={result.checks} empty={empty ? "Fill in the fields, or load the sample, to build the markup." : undefined} />
            <SeoCodePanel
              text={empty ? "" : result.script}
              lang="json"
              label="Paste into <head> or <body>"
              omitted={result.omitted}
              hasErrors={copyButton(result.checks).warn}
              emptyText="The JSON-LD appears here."
              menu={[
                { label: "Copy JSON only", icon: <Braces size={14} />, onSelect: copyJson },
                { label: "Load sample", icon: <RotateCcw size={14} />, onSelect: () => setF((o) => sampleType(o, type)) },
                { label: "Clear this type", icon: <Eraser size={14} />, onSelect: () => setF((o) => clearType(o, type)) },
              ]}
            />
          </>
        }
      />
      <JsonLdGeneratorContent />
    </ToolShell>
  );
}
