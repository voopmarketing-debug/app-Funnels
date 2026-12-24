import { renderAgencyAgendaPage } from "@/lib/agencyAgendaPage";
import { SECURITY_HEADERS } from "@/lib/securityHeaders";

// The booking page of the new landing, at funnelslabs.app/nueva/agenda (see src/proxy.ts): the same steps, calendar and
// CRM as agenda.funnelslabs.app/agenda, in the new look and marking its bookings as "Página nueva".
export function GET(req: Request) {
  const origin = process.env.VERCEL_ENV === "production" ? "https://agente.funnelslabs.app" : new URL(req.url).origin;
  const { html, csp } = renderAgencyAgendaPage({ crmUrl: `${origin}/api/agenda-llamada`, version: "nueva" });
  const headers = new Headers({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=300", "Content-Security-Policy": csp });
  for (const h of SECURITY_HEADERS) headers.set(h.key, h.value);
  return new Response(html, { headers });
}
