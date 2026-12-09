import { prisma } from "@/lib/prisma";

// Shared by the two endpoints behind Funnels Labs' own booking page
// (app/api/agenda-llamada and app/api/agenda-llamada/check).

const ALLOWED_ORIGINS = new Set(["https://agenda.funnelslabs.app", "https://agente.funnelslabs.app"]);

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  // localhost only on a developer's machine (never on a Vercel preview, which shares the database).
  const allowed = ALLOWED_ORIGINS.has(origin) || (!process.env.VERCEL && process.env.NODE_ENV !== "production" && origin.startsWith("http://localhost"));
  return allowed ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" } : {};
}

// The agency's own business: AGENCY_AGENDA_BUSINESS_ID when set, otherwise
// the oldest business the agency account owns.
export async function agencyBusinessId(): Promise<string | null> {
  const configured = process.env.AGENCY_AGENDA_BUSINESS_ID?.trim();
  if (configured) return configured;
  const email = process.env.AGENCY_ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) return null;
  const membership = await prisma.membership.findFirst({
    where: { role: "OWNER", user: { email } },
    orderBy: { business: { createdAt: "asc" } },
    select: { businessId: true },
  });
  return membership?.businessId ?? null;
}

/**
 * Whether this email or WhatsApp already has a demo booked from the page that
 * hasn't happened yet. Only a yes/no: the endpoint is public, so it never says
 * who booked or when.
 */
export async function hasUpcomingDemo(businessId: string, correo: string, phoneDigits: string, now = new Date()): Promise<boolean> {
  const email = correo.trim().toLowerCase();
  const or = [
    ...(email ? [{ customerEmail: { equals: email, mode: "insensitive" as const } }] : []),
    ...(phoneDigits.length >= 7 ? [{ customerPhone: phoneDigits }] : []),
  ];
  if (or.length === 0) return false;
  const found = await prisma.conversation.findFirst({
    where: { businessId, tags: { has: "Agenda web" }, appointmentAt: { gt: now }, OR: or },
    select: { id: true },
  });
  return found !== null;
}
