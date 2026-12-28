import type { NextConfig } from "next";
import { SECURITY_HEADERS, SITE_CSP } from "./src/lib/securityHeaders";

// Baseline CSP for the authenticated app (dashboard, login, landing pages —
// real Next.js/React routes). 'unsafe-inline' on script-src is needed for
// Next's own hydration bootstrap scripts (no nonce middleware is wired up);
// it still blocks loading any *external* script, which is what actually
// matters here (apart from Meta's own SDK host, needed by "Conectar con
// Facebook" — WhatsApp Embedded Signup). The only dangerouslySetInnerHTML is the static theme script
// in app/layout.tsx (a hardcoded constant, no user data).
// media-src explicitly set (not left to fall back to default-src 'self')
// because voice notes, image, and video attachments are all hosted on
// Vercel Blob's own domain, not this app's origin — without this, the
// <audio>/<video> players in the CRM's chat thread silently refuse to
// load anything, which is exactly what broke playback of sent/received
// voice notes right after this CSP first shipped. blob: is a clip the owner just picked, checked before it goes up.
const APP_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' https://connect.facebook.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; media-src 'self' https: blob:; connect-src 'self' https://vercel.com/api/blob/ https://www.facebook.com https://graph.facebook.com; frame-src 'self' https://www.facebook.com https://web.facebook.com https://staticxx.facebook.com https://www.youtube-nocookie.com https://player.vimeo.com; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'";

const nextConfig: NextConfig = {
  // Server Actions cap request bodies at 1MB by default — too small for a
  // phone photo sent from the chat composer or an announcement image.
  // Vercel functions can't accept bodies past ~4.5MB anyway, so 4MB is the
  // practical ceiling for anything uploaded through a Server Action.
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
    // Pages visited in the last 30 s open instantly from the client cache
    // (going back and forth between CRM, KPIs and Inicio) instead of
    // asking the server again every time.
    staleTimes: { dynamic: 30 },
  },
  // ffmpeg-static ships a native binary (voice-note conversion, see
  // lib/audioConvert.ts). Vercel's file tracer only copies it into the routes
  // listed here: the pages that render the message box, whose server action
  // (sendManualMessage) converts the audio. Do not use "/*": it puts the 80 MB
  // binary in every function and fills the plan's function storage. Dynamic
  // segments are written as * because [id] would be read as a glob character class.
  outputFileTracingIncludes: {
    "/dashboard/businesses/*/conversations/*": ["node_modules/ffmpeg-static/ffmpeg*"],
    "/dashboard/businesses/*/crm": ["node_modules/ffmpeg-static/ffmpeg*"],
  },
  async headers() {
    return [
      {
        // Everything except the public pages under /sitio: those set their
        // own headers in the route (app/sitio/[slug]/route.ts), because a
        // page with a Meta Pixel / Google tag needs a per-response nonce in
        // its CSP (lib/siteTracking.ts) — and a header set here would
        // override the one the route returns.
        // The creation studio's style previews (.../website/muestra) also send their own: they are
        // example site pages whose own inline scripts need their hashes in the CSP.
        // /agenda-llamada (Funnels Labs' booking page) also sends its own,
        // since it talks to the booking Apps Script from the browser. So does its new version, under both
        // addresses it answers to (/agenda and /nueva/agenda on the main domain).
        // The frames of saved templates' HTML (.../muestra/saved/<id>/bloque/<n>) send their sandbox policy too.
        source: "/:path((?!sitio/|agenda-llamada$|agenda-llamada/nueva$|nueva/agenda$|agenda$|dashboard/businesses/[^/]+/website/muestra$|dashboard/businesses/[^/]+/website/muestra/saved/[^/]+/bloque/[^/]+$).*)",
        headers: [...SECURITY_HEADERS, { key: "Content-Security-Policy", value: APP_CSP }],
      },
      {
        // The rest of /sitio (lead form, booking and click redirects) keeps
        // the strict site policy; the page route itself is excluded here, and so are
        // the pages of an online store (lib/store/handler.ts) and the frames of "Código HTML" blocks (/sitio/<slug>/bloque/<n>), which send
        // their own sandbox policy.
        source: "/sitio/:slug/:rest((?!bloque/|producto/|categoria/|pedido/|(?:productos|carrito|comprar|politicas|vista)$).+)",
        headers: [...SECURITY_HEADERS, { key: "Content-Security-Policy", value: SITE_CSP }],
      },
    ];
  },
};

export default nextConfig;
