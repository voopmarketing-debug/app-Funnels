// Dark is how the platform opens for everyone; the small sun / moon (ThemeToggle.tsx) switches this browser to the light
// look and back. Shared by the inline script in layout.tsx, ThemeSync and ThemeToggle.
// The key is new on purpose: a "light" saved years ago under the old one must not turn anybody's screen white.

export const THEME_KEY = "fl-tema";
export type Theme = "dark" | "light";

/** The desktop menu is a thin strip of icons that opens over the page; "fija" keeps it open (see DashboardSidebar). */
export const NAV_PINNED_KEY = "fl-nav-fija";

/** Runs in <head> before first paint (plain JS in a string: no imports, no types). */
export const THEME_INIT_SCRIPT = `
  try {
    var q = new URLSearchParams(window.location.search).get("tema");
    var s = window.localStorage;
    if (q === "claro") s.setItem("${THEME_KEY}", "light");
    if (q === "oscuro") s.setItem("${THEME_KEY}", "dark");
    if (s.getItem("${THEME_KEY}") === "light") document.documentElement.setAttribute("data-theme", "light");
    if (s.getItem("${NAV_PINNED_KEY}") === "1") document.documentElement.setAttribute("data-nav", "fija");
  } catch (e) {}
`;

export function savedTheme(): Theme {
  try {
    return window.localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }
}

const listeners = new Set<() => void>();
export function onThemeChange(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function applyTheme(theme: Theme) {
  if (theme === "light") document.documentElement.setAttribute("data-theme", "light");
  else document.documentElement.removeAttribute("data-theme");
}

export function saveTheme(theme: Theme) {
  applyTheme(theme);
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Blocked storage: the choice lasts until the page reloads.
  }
  listeners.forEach((cb) => cb());
}

export function navPinned(): boolean {
  try {
    return window.localStorage.getItem(NAV_PINNED_KEY) === "1";
  } catch {
    return document.documentElement.getAttribute("data-nav") === "fija";
  }
}
