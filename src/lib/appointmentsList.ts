import { prisma } from "@/lib/prisma";
import { resolveDateRange } from "@/lib/analytics";
import type { DateRangeKey } from "@/lib/dateRanges";

// Who booked: every appointment of the business with the details the person gave, so the "Citas agendadas"
// number on the KPIs page can be opened into names, dates and the answers to the booking form.
// Two sources, merged: the public agenda page (Appointment: name, answers, service, professional) and the CRM
// (Conversation.appointmentAt, also set by the AI agent or by hand).

export type AppointmentRow = {
  key: string;
  name: string;
  phone: string;
  email: string | null;
  at: string;
  /** "agenda": booked on the public page; "chat": recorded from a conversation (AI or team). */
  source: "agenda" | "chat";
  service: string | null;
  professional: string | null;
  note: string | null;
  answers: { label: string; value: string }[];
  conversationId: string | null;
};

export type AppointmentsList = { period: AppointmentRow[]; upcoming: AppointmentRow[] };

const digits = (s: string) => s.replace(/\D/g, "");

function readAnswers(value: unknown): { label: string; value: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((a) => ({ label: String((a as { label?: unknown })?.label ?? "").trim(), value: String((a as { value?: unknown })?.value ?? "").trim() }))
    .filter((a) => a.label && a.value);
}

export async function getAppointmentsList(businessId: string, rangeKey: DateRangeKey, now = new Date()): Promise<AppointmentsList> {
  const { since, until } = resolveDateRange(rangeKey, now);
  const [conversations, bookings] = await Promise.all([
    prisma.conversation.findMany({
      // What the KPI counts (in the period) plus what is still to come.
      where: { businessId, appointmentAt: { gte: since } },
      orderBy: { appointmentAt: "asc" },
      take: 200,
      select: { id: true, customerName: true, customerPhone: true, customerEmail: true, appointmentAt: true, appointmentNote: true },
    }),
    prisma.appointment.findMany({
      where: { website: { businessId }, status: "confirmed", startsAt: { gte: since } },
      orderBy: { startsAt: "asc" },
      take: 200,
      select: { id: true, name: true, contact: true, email: true, startsAt: true, service: true, note: true, answers: true, professional: { select: { name: true } } },
    }),
  ]);

  const rows: AppointmentRow[] = [];
  const used = new Set<string>();
  for (const c of conversations) {
    if (!c.appointmentAt) continue;
    const booking = bookings.find((b) => !used.has(b.id) && Math.abs(b.startsAt.getTime() - c.appointmentAt!.getTime()) < 60_000 && digits(b.contact).endsWith(digits(c.customerPhone).slice(-9)));
    if (booking) used.add(booking.id);
    rows.push({
      key: `c-${c.id}`,
      name: booking?.name || c.customerName?.trim() || "Sin nombre",
      phone: c.customerPhone,
      email: booking?.email ?? c.customerEmail ?? null,
      at: c.appointmentAt.toISOString(),
      source: booking ? "agenda" : "chat",
      service: booking?.service ?? null,
      professional: booking?.professional?.name ?? null,
      note: booking?.note ?? (booking ? null : c.appointmentNote) ?? null,
      answers: booking ? readAnswers(booking.answers) : [],
      conversationId: c.id,
    });
  }
  // Bookings whose conversation didn't carry the date (or was deleted) still count as someone who booked.
  for (const b of bookings) {
    if (used.has(b.id)) continue;
    rows.push({
      key: `a-${b.id}`,
      name: b.name,
      phone: b.contact,
      email: b.email,
      at: b.startsAt.toISOString(),
      source: "agenda",
      service: b.service,
      professional: b.professional?.name ?? null,
      note: b.note,
      answers: readAnswers(b.answers),
      conversationId: null,
    });
  }
  rows.sort((a, b) => a.at.localeCompare(b.at));
  const inPeriod = rows.filter((r) => Date.parse(r.at) < until.getTime()).reverse();
  const upcoming = rows.filter((r) => Date.parse(r.at) >= until.getTime());
  return { period: inPeriod, upcoming };
}
