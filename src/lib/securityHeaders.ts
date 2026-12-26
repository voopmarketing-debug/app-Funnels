// Shared between next.config.ts (applies these to normal Next.js-routed
// requests, including /sitio/[slug] on this app's own domain) and
// proxy.ts (custom-domain requests never reach next.config's headers()
// layer — the middleware returns its own NextResponse directly — so they
// need to be attached by hand there too).

import { SITE_SCRIPT_HASH } from "./siteScript";

// Stricter CSP for the publicly-served, AI-generated business websites —
// this surface renders raw HTML built from business-editable content (see
// lib/websiteTemplate.ts). The only script it may run is the page's own fixed
// interaction script (lib/siteScript.ts), allowed by its SHA-256 hash. This is the defense-in-depth layer
// for the stored-XSS fix in lib/websiteContent.ts: even if a malicious
// <script> ever slipped past schema validation again, the browser would
// refuse to run it here.
//
// frame-ancestors 'self' (not 'none') — the dashboard's own page-card and
// editor "Vista previa" panels (see WebsitePagesList.tsx, WebsiteEditor.tsx,
// AgendaEditor.tsx) embed this exact URL in an <iframe> to show a live
// thumbnail; 'none' silently blocked that too, so every thumbnail rendered
// blank. 'self' still blocks every third-party site from framing a client's
// page (the actual clickjacking risk this header defends against) — it only
// allows same-origin embeds, which is this app's own dashboard.
export const SITE_CSP =
  `default-src 'self'; script-src 'sha256-${SITE_SCRIPT_HASH}'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; media-src 'self' https:; frame-src 'self' https://www.youtube.com https://player.vimeo.com https://fast.wistia.net https://www.loom.com; connect-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'`;

export const SECURITY_HEADERS: { key: string; value: string }[] = [
  // SAMEORIGIN, not DENY — see the frame-ancestors comment on SITE_CSP above;
  // modern browsers honor the CSP directive over this one when both are
  // present, but older ones only understand this header, so both need to
  // agree or thumbnails break there too.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" },
  // microphone=(self) — NOT microphone=() — the CRM's "grabar nota de voz"
  // button (see ManualMessageForm.tsx) needs getUserMedia({ audio: true })
  // from this exact origin. Blocking it entirely broke voice-note recording
  // for every business on the dashboard.
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
];

// Same set, minus `includeSubDomains`/`preload` on HSTS — used for requests
// on a CLIENT'S OWN connected domain (see proxy.ts's customDomain lookup).
// `includeSubDomains` would force HTTPS on every subdomain of that client's
// domain, not just the one they pointed here (e.g. their mail server or an
// unrelated internal tool on another subdomain) — an opt-in they never
// made. A plain max-age still HSTS-protects exactly the hostname they
// connected, without reaching into subdomains this app has no say over.
const CUSTOM_DOMAIN_HEADERS: { key: string; value: string }[] = SECURITY_HEADERS.map((h) =>
  h.key === "Strict-Transport-Security" ? { key: h.key, value: "max-age=31536000" } : h,
);

function buildHeaders(list: { key: string; value: string }[]): Record<string, string> {
  const headers: Record<string, string> = { "Content-Security-Policy": SITE_CSP };
  for (const h of list) headers[h.key] = h.value;
  return headers;
}

/** For the app's own domain (e.g. /sitio/[slug] on agente.funnelslabs.app). */
export function siteSecurityHeaders(): Record<string, string> {
  return buildHeaders(SECURITY_HEADERS);
}

/** For a client's connected custom domain — same policy, scoped-down HSTS (see CUSTOM_DOMAIN_HEADERS above). */
export function customDomainSecurityHeaders(): Record<string, string> {
  return buildHeaders(CUSTOM_DOMAIN_HEADERS);
}
