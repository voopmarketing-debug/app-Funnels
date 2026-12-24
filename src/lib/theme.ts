// The platform is dark for everyone. The light theme still exists, but it is hidden: it only turns on in a browser
// that opened the platform once with ?tema=claro (send that link to a client who asks for it). ?tema=oscuro puts it
// back. Shared by the inline script in layout.tsx, ThemeSync and ThemeToggle.

export const THEME_KEY = "fl-theme";
export const LIGHT_UNLOCK_KEY = "fl-light-unlocked";

/** The desktop menu is a thin strip of icons that opens over the page; "fija" keeps it open (see DashboardSidebar). */
export const NAV_PINNED_KEY = "fl-nav-fija";

/** Runs in <head> before first paint (plain JS in a string: no imports, no types). */
export const THEME_INIT_SCRIPT = `
  try {
    var q = new URLSearchParams(window.location.search).get("tema");
    var s = window.localStorage;
    if (q === "claro") { s.setItem("${LIGHT_UNLOCK_KEY}", "1"); s.setItem("${THEME_KEY}", "light"); }
    if (q === "oscuro") { s.removeItem("${LIGHT_UNLOCK_KEY}"); s.setItem("${THEME_KEY}", "dark"); }
    if (s.getItem("${LIGHT_UNLOCK_KEY}") === "1" && s.getItem("${THEME_KEY}") === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    }
    if (s.getItem("${NAV_PINNED_KEY}") === "1") document.documentElement.setAttribute("data-nav", "fija");
  } catch (e) {}
`;

export function lightThemeUnlocked(): boolean {
  try {
    return window.localStorage.getItem(LIGHT_UNLOCK_KEY) === "1";
  } catch {
    return false;
  }
}

export function navPinned(): boolean {
  try {
    return window.localStorage.getItem(NAV_PINNED_KEY) === "1";
  } catch {
    return document.documentElement.getAttribute("data-nav") === "fija";
  }
}
