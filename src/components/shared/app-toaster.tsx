"use client";

import { Toaster } from "sonner";
import { useTheme } from "@/lib/theme";

/** Sonner, styled with our tokens and following the active theme. */
export function AppToaster() {
  const { resolved } = useTheme();
  return (
    <Toaster
      position="bottom-right"
      theme={resolved}
      toastOptions={{
        classNames: {
          toast: "!bg-surface !border !border-border !text-text !font-sans !rounded-xl !shadow-float",
          description: "!text-text-muted",
          actionButton: "!bg-brand !text-on-brand",
        },
      }}
    />
  );
}
