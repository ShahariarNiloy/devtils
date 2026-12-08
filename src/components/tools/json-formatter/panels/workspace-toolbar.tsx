"use client";

import { ChevronDown, CircleCheck, CircleX, ExternalLink, FileCheck, IndentIncrease, Minimize, MoreHorizontal, Search, Share2, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import type { SchemaCheckResult } from "../schema-check";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/primitives/dropdown-menu";
import { Tooltip } from "@/components/primitives/tooltip";
import { cn } from "@/lib/cn";
import { useHandoff } from "../hooks/use-handoff";
import type { ConvertTarget, IndentStyle, SortOrder, ValidationState } from "../json-formatter.types";
import type { JsonProblem, ProblemReport } from "../json-problems";
import type { JsonFormatterState } from "../use-json-formatter";
import { KeyCombo } from "@/components/shared/mod-key";

type Mode = "format" | "minify" | "sort";

/** Label while a large-document job for that action runs in the worker. */
const BUSY_LABEL: Record<Mode, string> = { format: "Formatting…", minify: "Minifying…", sort: "Sorting…" };

const INDENTS: { value: IndentStyle; label: string; title: string }[] = [
  { value: "2", label: "2", title: "2 spaces" },
  { value: "4", label: "4", title: "4 spaces" },
  { value: "tab", label: "Tab", title: "Tabs" },
];

/** Which transform produced the current output (none after a conversion). */
function activeMode(state: JsonFormatterState): Mode | null {
  if (state.conversionResult) return null;
  if (state.minifyStats) return "minify";
  if (state.sortOrder !== "none") return "sort";
  return "format";
}

/**
 * Format / Sort keys, indent and Repair. On desktop they sit in the Input
 * pane's header (one row per pane, no separate toolbar); the pane is a size
 * container, so labels shorten as it narrows. Minify isn't a button any
 * more: it's in the output ⋯ menu, the mobile More sheet and ⌘⇧M.
 */
export function TransformControls({ state, isMobile, report }: { state: JsonFormatterState; isMobile: boolean; report?: ProblemReport | null }) {
  const hasInput = state.input.trim().length > 0;
  const invalid = state.validation.status === "invalid";
  const mode = activeMode(state);
  const sortDir: SortOrder = state.sortOrder === "none" ? "asc" : state.sortOrder;
  const busy = state.busyAction;

  const pick = (m: "format" | "sort") => {
    if (m === "format") state.formatWith("none");
    else {
      // Clicking the active Sort segment flips its direction.
      const flipped: SortOrder = sortDir === "asc" ? "desc" : "asc";
      state.formatWith(mode === "sort" ? flipped : "asc");
    }
  };

  // Mobile: Sort keys lives in the More sheet, so Format stands alone.
  const modes = isMobile ? ([["format", "Format"]] as const) : ([["format", "Format"], ["sort", "Sort keys"]] as const);
  const segments = (
    <div
      role="group"
      aria-label="Transform"
      className={cn(
        "flex shrink-0 gap-0.5 border border-border-subtle bg-[#0d0d0c] p-[3px]",
        isMobile ? "min-h-11 flex-1 basis-0 rounded-[10px]" : "rounded-[10px]",
      )}
    >
      {modes.map(([m, label]) => {
        const on = mode === m && hasInput && !invalid;
        const working = busy === m;
        return (
          <button
            key={m}
            type="button"
            aria-pressed={on}
            aria-busy={working || undefined}
            disabled={!hasInput || invalid}
            onClick={() => pick(m)}
            title={m === "sort" ? `Sort keys ${sortDir === "asc" ? "A → Z" : "Z → A"} (click again to flip)` : undefined}
            className={cn(
              "inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              isMobile ? "flex-1 rounded-[7px] text-sm" : "min-h-7 rounded-[7px] px-2.5 text-[13px]",
              on
                ? "bg-selected text-text shadow-[inset_0_1px_0_rgba(255,255,255,.08)]"
                : "text-text-tertiary enabled:hover:bg-white/6 enabled:hover:text-text",
            )}
          >
            {working ? <span className="animate-pulse">{BUSY_LABEL[m]}</span> : <ModeLabel mode={m} label={label} />}
            {m === "format" && !isMobile && <span className="hidden font-mono text-[10px] text-text-faint @2xl:inline"><KeyCombo keys="⌘↵" /></span>}
            {m === "sort" && on && <span className="font-mono text-[10px] text-text-faint">{sortDir === "asc" ? "A–Z" : "Z–A"}</span>}
          </button>
        );
      })}
    </div>
  );

  // Three options → a segmented toggle: every choice visible, one click,
  // and no OS-drawn <select> popup that ignores the dark theme.
  const indent = (
    <div
      role="radiogroup"
      aria-label="Indent"
      title="Indent"
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 border border-border p-[3px] text-text-tertiary",
        isMobile ? "min-h-11 rounded-[10px] pl-2" : "min-h-[34px] rounded-[9px] pl-2",
      )}
    >
      <IndentIncrease size={14} aria-hidden className={cn("mr-0.5", !isMobile && "@xl:hidden")} />
      {!isMobile && <span className="mr-1 hidden text-[13px] select-none @xl:inline">Indent</span>}
      {INDENTS.map((i) => {
        const on = state.indent === i.value;
        return (
          <button
            key={i.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={i.title}
            title={i.title}
            onClick={() => state.changeIndent(i.value)}
            className={cn(
              "inline-flex items-center justify-center rounded-[6px] font-mono font-semibold transition-colors",
              isMobile ? "min-h-9 min-w-9 px-1.5 text-[12.5px]" : "min-h-[26px] min-w-[26px] px-2 text-[12.5px]",
              on ? "bg-selected text-text shadow-[inset_0_1px_0_rgba(255,255,255,.08)]" : "hover:bg-white/6 hover:text-text",
            )}
          >
            {i.label}
          </button>
        );
      })}
    </div>
  );

  const problems = invalid ? (report?.problems ?? []) : [];
  const repairButton = (
    <button
      type="button"
      onClick={state.repair}
      disabled={!hasInput}
      aria-busy={busy === "repair" || undefined}
      aria-label={isMobile ? "Repair" : undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 border font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        isMobile ? "min-h-11 rounded-[10px] px-3 text-sm" : "min-h-[34px] rounded-[9px] px-2.5 text-[13px]",
        invalid
          ? "border-error-border bg-[rgba(224,121,95,.14)] text-error-text"
          : "border-border text-text-tertiary enabled:hover:bg-white/6 enabled:hover:text-text",
      )}
    >
      <Wrench size={isMobile ? 15 : 14} aria-hidden className={busy === "repair" ? "animate-pulse" : undefined} />
      <span className={cn(!isMobile && "hidden @lg:inline", isMobile && !invalid && "sr-only")}>{busy === "repair" ? "Repairing…" : "Repair"}</span>
      {problems.length > 0 && (
        <span className="rounded-full bg-error-text/20 px-1.5 font-mono text-[11px] leading-[18px]">
          {problems.length}
          <span className="sr-only"> problem{problems.length === 1 ? "" : "s"}</span>
        </span>
      )}
    </button>
  );
  // Invalid input: the problems show on hover / focus of Repair (the error
  // also stays in the status bar, and the gutter marks the lines). Not open
  // by default: input is invalid on most keystrokes while typing.
  const repair = invalid && !isMobile ? (
    <Tooltip content={<ProblemList problems={problems} validation={state.validation} repairable={report?.repairable ?? true} />} side="bottom">
      {repairButton}
    </Tooltip>
  ) : (
    repairButton
  );

  return (
    <div aria-busy={state.actionPending ? true : undefined} className={cn("flex min-w-0 items-center", isMobile ? "w-full gap-2" : "gap-1.5")}>
      {segments}
      {indent}
      {repair}
    </div>
  );
}

/** The tooltip on an invalid input's Repair button. */
function ProblemList({ problems, validation, repairable }: { problems: readonly JsonProblem[]; validation: ValidationState; repairable: boolean }) {
  const shown = problems.slice(0, 5);
  return (
    <span className="flex max-w-[340px] flex-col gap-1 py-0.5 text-left">
      <span className="font-semibold text-error-text">
        {problems.length > 0 ? `${problems.length} problem${problems.length === 1 ? "" : "s"} found` : "Invalid JSON"}
      </span>
      {shown.length > 0
        ? shown.map((p) => (
            <span key={`${p.line}:${p.col}`} className="text-text-muted">
              <span className="font-mono text-text-faint">Line {p.line}</span> {p.text}
            </span>
          ))
        : validation.status === "invalid" && (
            <span className="text-text-muted">
              <span className="font-mono text-text-faint">Line {validation.line}</span> {validation.message}
            </span>
          )}
      {problems.length > shown.length && <span className="text-text-faint">+{problems.length - shown.length} more</span>}
      <span className="mt-0.5 text-text-faint">{repairable ? "Click to fix them." : "Repair can't fix all of these; edit them by hand."}</span>
    </span>
  );
}

/** "Sort keys" shortens to "Sort" in a narrow pane. */
function ModeLabel({ mode, label }: { mode: "format" | "sort"; label: string }) {
  if (mode !== "sort") return <>{label}</>;
  return (
    <>
      <span className="hidden @md:inline">Sort keys</span>
      <span className="@md:hidden">Sort</span>
    </>
  );
}

/**
 * Mobile: one row above the panes (Format · indent · Repair · More). Share,
 * Sort keys and Minify are in the More sheet.
 */
export function MobileToolbar({ state, report, onOpenMore }: { state: JsonFormatterState; report: ProblemReport | null; onOpenMore: () => void }) {
  return (
    <div className="flex items-center gap-2 border-b border-border-subtle bg-toolbar p-2.5">
      <div className="min-w-0 flex-1">
        <TransformControls state={state} isMobile report={report} />
      </div>
      <IconSquare label="More actions" onClick={onOpenMore}>
        <MoreHorizontal size={16} aria-hidden />
      </IconSquare>
    </div>
  );
}

interface OutputActionsProps {
  state: JsonFormatterState;
  onShare: () => void;
  sharing: boolean;
  onToggleSearch: () => void;
  onOpenSchema: () => void;
  schemaActive: boolean;
  /** Result of the schema check; undefined when no schema has been entered. */
  schemaResult: SchemaCheckResult | null | undefined;
}

/**
 * Items for the output pane's ⋯ menu: Find (fuzzy / JSONPath), Schema,
 * Share and Minify — used, but not every time, so they don't take a row.
 */
export function OutputMenuItems({ state, onShare, sharing, onToggleSearch, onOpenSchema }: OutputActionsProps) {
  const hasInput = state.input.trim().length > 0;
  const invalid = state.validation.status === "invalid";
  return (
    <>
      <DropdownMenuItem disabled={!hasInput} onClick={onToggleSearch}>
        <Search size={14} className="mr-2 text-text-faint" aria-hidden />
        Find keys &amp; values
        <span className="ml-auto pl-3 font-mono text-[10px] text-text-faint"><KeyCombo keys="⌘/" /></span>
      </DropdownMenuItem>
      <DropdownMenuItem onClick={onOpenSchema}>
        <FileCheck size={14} className="mr-2 text-text-faint" aria-hidden />
        Validate against a schema
      </DropdownMenuItem>
      <DropdownMenuItem disabled={!hasInput || sharing} onClick={onShare}>
        <Share2 size={14} className="mr-2 text-text-faint" aria-hidden />
        {sharing ? "Sharing…" : "Share via link"}
      </DropdownMenuItem>
      <DropdownMenuItem disabled={!hasInput || invalid} onClick={state.minify}>
        <Minimize size={14} className="mr-2 text-text-faint" aria-hidden />
        Minify
        <span className="ml-auto pl-3 font-mono text-[10px] text-text-faint"><KeyCombo keys="⌘⇧M" /></span>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
    </>
  );
}

/** Schema stays a visible button once a schema is entered, so its result shows. */
export function SchemaButton({ onOpenSchema, schemaActive, schemaResult }: Pick<OutputActionsProps, "onOpenSchema" | "schemaActive" | "schemaResult">) {
  if (schemaResult === undefined && !schemaActive) return null;
  return (
    <Tooltip content="Validate against a JSON Schema" side="bottom">
      <button type="button" onClick={onOpenSchema} aria-pressed={schemaActive} className={cn(ghostBtn, "px-2", schemaActive && "bg-white/6 text-text")}>
        <FileCheck size={14} aria-hidden />
        <span className="hidden @2xl:inline">Schema</span>
        <SchemaBadge result={schemaResult} />
      </button>
    </Tooltip>
  );
}

/** The cream "Convert to…" menu, at the end of the output pane's header. */
export function ConvertMenu({ state }: { state: JsonFormatterState }) {
  const hasInput = state.input.trim().length > 0;
  const invalid = state.validation.status === "invalid";
  const handoff = useHandoff(state);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={!hasInput || invalid}
          className="btn-action ml-1 inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-[9px] px-3 text-[13px] font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="hidden @lg:inline">Convert to…</span>
          <span className="@lg:hidden">Convert</span>
          <ChevronDown size={13} strokeWidth={2.2} aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <ConvertItem state={state} handoff={handoff} target="typescript" slug="json-to-typescript" label="TypeScript" />
        <ConvertItem state={state} handoff={handoff} target="zod" slug="json-to-zod" label="Zod" />
        <ConvertItem state={state} handoff={handoff} target="schema" slug="json-schema" label="JSON Schema" />
        <DropdownMenuSeparator />
        <ConvertItem state={state} handoff={handoff} target="go" slug="json-to-go" label="Go" />
        <ConvertItem state={state} handoff={handoff} target="python" slug="json-to-python" label="Python" />
        <ConvertItem state={state} handoff={handoff} target="rust" slug="json-to-rust" label="Rust" />
        <DropdownMenuSeparator />
        <ConvertItem state={state} handoff={handoff} target="yaml" slug="json-to-yaml" label="YAML" />
        <ConvertItem state={state} handoff={handoff} target="xml" slug="json-to-xml" label="XML" />
        <ConvertItem state={state} handoff={handoff} target="csv" slug="json-to-csv" label="CSV" />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const ghostBtn =
  "inline-flex min-h-[34px] items-center gap-[7px] rounded-[9px] px-3 text-[13px] font-semibold text-text-tertiary transition-colors enabled:hover:bg-white/6 enabled:hover:text-text disabled:cursor-not-allowed disabled:opacity-40";

/** Live schema outcome on the Schema button (nothing until a schema is entered). */
function SchemaBadge({ result }: { result: SchemaCheckResult | null | undefined }) {
  if (result === undefined) return null;
  if (result === null) return <span className="size-1.5 animate-pulse rounded-full bg-text-faint" aria-label="checking" />;
  if (result.status === "valid")
    return <CircleCheck size={13} className="text-success" aria-label="matches the schema" />;
  if (result.status === "schema-error")
    return <span className="rounded-[5px] bg-error-bg px-1.5 text-[11px] text-error-text">schema error</span>;
  return (
    <span className="inline-flex items-center gap-1 rounded-[5px] bg-error-bg px-1.5 text-[11px] text-error-text">
      <CircleX size={11} aria-hidden />
      {result.total} issue{result.total === 1 ? "" : "s"}
    </span>
  );
}

function IconSquare({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-border text-text-tertiary disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/**
 * Menu row with two affordances: the row converts in place; the ↗ button
 * opens the dedicated tool with this input handed off (no re-paste).
 */
type Handoff = ReturnType<typeof useHandoff>;

function ConvertItem({ state, handoff, target, slug, label }: { state: JsonFormatterState; handoff: Handoff; target: ConvertTarget; slug: string; label: string }) {
  const openDedicated = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    handoff.open(slug);
  };
  const busy = handoff.busySlug === slug;
  return (
    <DropdownMenuItem onClick={() => state.convert(target)} className="group flex items-center justify-between gap-2 pr-1">
      <span>JSON → {label}</span>
      <button
        type="button"
        onClick={openDedicated}
        aria-label={`Open the ${label} tool with this input`}
        aria-busy={handoff.pendingSlug === slug || undefined}
        title={busy ? "Preparing the input…" : `Open the ${label} tool with this input`}
        className="inline-flex size-6 items-center justify-center rounded text-text-faint transition-colors hover:bg-surface-soft hover:text-text"
      >
        <ExternalLink size={12} aria-hidden className={busy ? "animate-pulse" : undefined} />
      </button>
    </DropdownMenuItem>
  );
}
