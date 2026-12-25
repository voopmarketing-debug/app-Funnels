"use client";

import { useEffect } from "react";
import { SessionProvider } from "next-auth/react";
import { ConfirmHost } from "@/components/ConfirmHost";
import { DialogCloseButtons } from "@/components/DialogCloseButtons";
import { applyTheme, navPinned, savedTheme } from "@/lib/theme";

// The inline <head> script in layout.tsx applies the saved theme before first
// paint, but if React ever has to re-render the whole page client-side (e.g.
// after a hydration mismatch) it resets <html>'s attributes and the light
// theme is lost. Re-applying it on mount covers that case.
function ThemeSync() {
  useEffect(() => {
    applyTheme(savedTheme());
    if (navPinned()) document.documentElement.setAttribute("data-nav", "fija");
  }, []);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeSync />
      {children}
      <ConfirmHost />
      <DialogCloseButtons />
    </SessionProvider>
  );
}
