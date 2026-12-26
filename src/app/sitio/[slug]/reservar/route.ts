import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { movedPage } from "@/lib/oldPageAddress";
import { submitAgendaBooking, previewAgendaBookingOutcome } from "@/lib/agendaBooking";
import { blockedBookingOutcome, publicFormBlock } from "@/lib/abuseGuard";

// Handles an agenda page's booking form (see lib/agendaTemplate.ts's
// .booking-form) — books the slot and emails both sides (see
// lib/agendaBooking.ts), then redirects back to the page with the
// confirmation shown (or, on failure, back to the same time-slot step with
// an error so they can pick a different one — the slot they wanted may
// have just been taken by someone else).
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const preview = req.nextUrl.searchParams.get("preview") === "1";

  const website = await prisma.website.findUnique({
    where: { slug },
    select: {
      published: true,
      id: true,
      pageType: true,
      business: { select: { name: true } },
      agendaConfig: {
        select: {
          displayName: true,
          notificationEmail: true,
          slotMinutes: true,
          address: true,
          mapUrl: true,
          fields: true,
          askNote: true,
          professionals: { select: { id: true, name: true, email: true, pipelineId: true } },
        },
      },
    },
  });
  if (!website) {
    // 307 keeps the booking that was being sent.
    const moved = await movedPage(req, slug, "/reservar");
    if (moved) return moved;
  }
  if (!website || website.pageType !== "agenda" || !website.agendaConfig) {
    return new NextResponse("Agenda no encontrada", { status: 404 });
  }
  if (!website.published && !preview) return new NextResponse("Agenda no encontrada", { status: 404 });

  const formData = await req.formData();
  // Bots (hidden field) and floods from one IP don't reach the calendar.
  const block = preview ? null : await publicFormBlock(formData, req.headers, website.id, "booking");

  const outcome = preview
    ? previewAgendaBookingOutcome(formData)
    : block
      ? blockedBookingOutcome(block, formData)
      : await submitAgendaBooking({
          websiteId: website.id,
          businessName: website.agendaConfig.displayName?.trim() || website.business.name,
          notificationEmail: website.agendaConfig.notificationEmail,
          formData,
          slotMinutes: website.agendaConfig.slotMinutes,
          address: website.agendaConfig.address,
          mapUrl: website.agendaConfig.mapUrl,
          fields: website.agendaConfig.fields,
          askNote: website.agendaConfig.askNote,
          professionals: website.agendaConfig.professionals,
        });

  const url = new URL(`/sitio/${slug}`, req.url);
  if (preview) url.searchParams.set("preview", "1");
  if (preview && req.nextUrl.searchParams.get("draft")) url.searchParams.set("draft", req.nextUrl.searchParams.get("draft") as string);
  const serviceId = String(formData.get("service") ?? "").trim().slice(0, 40);
  if (serviceId) url.searchParams.set("service", serviceId);
  if (outcome.ok && outcome.professionalId) url.searchParams.set("professional", outcome.professionalId);
  if (outcome.ok) {
    url.searchParams.set("reservado_fecha", outcome.dateStr);
    url.searchParams.set("reservado_hora", outcome.timeStr);
  } else {
    url.searchParams.set("date", outcome.dateStr);
    url.searchParams.set("error", outcome.error);
  }
  return NextResponse.redirect(url, { status: 303 });
}
