import { z } from "zod";
import { clientIpFrom, overLimit } from "@/lib/abuseGuard";
import { agencyBusinessId, corsHeaders, hasUpcomingDemo } from "@/lib/agencyAgendaServer";

// Asked by agenda.funnelslabs.app/agenda before the visitor goes on: has this
// email or WhatsApp already booked a demo that is still ahead? If so the page
// asks whether to change it for the date they just picked. It only answers yes or no, and fails
// open: when anything goes wrong the page lets the visitor book.

const BodySchema = z.object({
  correo: z.string().trim().max(160).optional().default(""),
  telefono: z.string().max(30).optional().default(""),
});

export function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}

export async function POST(req: Request) {
  const cors = corsHeaders(req);
  const answer = (duplicado: boolean) => Response.json({ duplicado }, { headers: cors });

  let body: z.infer<typeof BodySchema>;
  try {
    // Sent as text/plain so the browser skips the CORS preflight.
    body = BodySchema.parse(JSON.parse(await req.text()));
  } catch {
    return Response.json({ duplicado: false }, { status: 400, headers: cors });
  }
  if (await overLimit(`agenda-llamada-check:${clientIpFrom(req.headers)}`, 20, 60 * 60 * 1000)) {
    return Response.json({ duplicado: false }, { status: 429, headers: cors });
  }
  const businessId = await agencyBusinessId();
  if (!businessId) return answer(false);
  try {
    return answer(await hasUpcomingDemo(businessId, body.correo, body.telefono.replace(/[^0-9]/g, "")));
  } catch (err) {
    console.error("[agenda-llamada] duplicate check failed", err);
    return answer(false);
  }
}
