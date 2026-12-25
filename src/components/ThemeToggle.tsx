"use client";

import { useSyncExternalStore } from "react";
import { onThemeChange, saveTheme, savedTheme, type Theme } from "@/lib/theme";

function SunIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="flex-none" aria-hidden="true">
      <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2.5v2.5M12 19v2.5M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2.5 12H5M19 12h2.5M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="flex-none" aria-hidden="true">
      <path
        d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The small sun / moon that switches the platform between dark and light, remembered in this browser (lib/theme.ts). */
export function ThemeToggle({ className = "fl-nav-icon", showLabel = false }: { className?: string; showLabel?: boolean }) {
  const theme = useSyncExternalStore(onThemeChange, savedTheme, (): Theme => "dark");
  const label = theme === "light" ? "Modo oscuro" : "Modo claro";
  return (
    <button type="button" onClick={() => saveTheme(theme === "light" ? "dark" : "light")} className={className} aria-label={label} title={label}>
      {theme === "light" ? <MoonIcon /> : <SunIcon />}
      {showLabel && <span className="fl-nav-text">{label}</span>}
    </button>
  );
}
