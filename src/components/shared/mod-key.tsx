import { Fragment, type ReactNode } from "react";

/**
 * Platform-correct shortcut labels: ⌘⇧D on Apple devices, Ctrl+Shift+D
 * elsewhere. Drawn by CSS from `<html data-os>` (set before first paint in
 * app/layout.tsx; rules in globals.css), so these work in server components
 * and never mismatch on hydration. For a string attribute (title,
 * placeholder) use `useIsMac` + `keyLabel` from `@/lib/keyboard` instead.
 */

const GLYPH_CLASS: Record<string, string> = { "⌘": "mod-key", "⇧": "shift-key", "⌥": "alt-key", "↵": "enter-key" };

/** The modifier alone: ⌘ or Ctrl. */
export function ModKey({ className }: { className?: string }) {
  return <span className={className ? `mod-key ${className}` : "mod-key"} />;
}

/** One combo written the Mac way ("⌘⇧D", "⌘ ↵", "⌘ 1–4"), shown for the platform. */
export function KeyCombo({ keys }: { keys: string }) {
  // Glyphs one by one; anything else ("K", "esc", "1–4") as a whole word.
  const merged = keys.match(/[⌘⇧⌥↵]|[^⌘⇧⌥↵\s]+/g) ?? [];
  return (
    <span className="whitespace-nowrap">
      {merged.map((t, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="key-plus">+</span>}
          {GLYPH_CLASS[t] ? <span className={GLYPH_CLASS[t]} /> : t}
        </Fragment>
      ))}
    </span>
  );
}

/** A run of Mac shortcut glyphs inside prose: "⌘K", "⌘⇧C", "⌘ ↵", "⌘ 1–4". */
const RUN = /[⌘⌥⇧][⌘⌥⇧ ]*(?:↵|\d–\d|[A-Za-z0-9/](?![A-Za-z]))?/g;

/** Text with any Mac-style shortcuts in it shown for the platform ("Press ⌘K anywhere"). */
export function KeyText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(RUN)) {
    const start = m.index;
    if (start > last) out.push(text.slice(last, start));
    const run = m[0].replace(/ +$/, "");
    out.push(<KeyCombo key={start} keys={run} />);
    last = start + run.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

/** For components that take a label: strings get platform keys, anything else passes through. */
export function withKeys(label: ReactNode): ReactNode {
  return typeof label === "string" && /[⌘⌥⇧]/.test(label) ? <KeyText text={label} /> : label;
}
