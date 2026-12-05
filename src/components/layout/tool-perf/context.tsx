"use client";

import { createContext, useContext, type ReactNode } from "react";

/** The slug of the tool being rendered, so shared hooks can label their timings. */
const ToolSlugContext = createContext<string>("unknown");

export function ToolPerfProvider({ slug, children }: { slug: string; children: ReactNode }) {
  return <ToolSlugContext.Provider value={slug}>{children}</ToolSlugContext.Provider>;
}

export function useToolSlug(): string {
  return useContext(ToolSlugContext);
}
