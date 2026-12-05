import { cn } from "@/lib/cn";

/**
 * The honest footnote under a capped preview: how much is hidden and how
 * to get all of it. Renders nothing when nothing is hidden.
 */
export function PreviewNote({ hidden, total, className }: { hidden: number; total: number; className?: string }) {
  if (hidden <= 0) return null;
  return (
    // A block <span>, so it is valid inside a <pre> too.
    <span className={cn("block font-sans text-xs whitespace-normal text-text-faint", className)}>
      Showing the first {(total - hidden).toLocaleString("en-US")} of {total.toLocaleString("en-US")} characters. Copy gives you all of it.
    </span>
  );
}
