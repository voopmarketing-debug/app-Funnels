import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isAgencyAdmin } from "@/lib/authz";
import { agencyBusinessId } from "@/lib/agencyAgendaServer";
import { syncAgencyTemplates } from "@/lib/pageTemplates";
import { listStoreCards } from "@/lib/store/cards";
import { pageThumb } from "@/lib/pageThumb";
import { TemplateLibrary } from "./TemplateLibrary";
import { listFunnelCards, listTemplateCards } from "@/lib/websiteNicheTemplates";

export default async function WebsitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) return null;

  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
    include: { business: { select: { wabaAccessToken: true, wabaPhoneNumberId: true } } },
  });
  if (!membership) notFound();

  const [websites, totalViews, totalClicksWhatsapp, totalClicksAgenda, totalLeads, totalAppointments, owner, clicksByPage] = await Promise.all([
    prisma.website.findMany({
      where: { businessId: id },
      orderBy: { generatedAt: "asc" },
      select: {
        id: true,
        pageType: true,
        name: true,
        purpose: true,
        slug: true,
        published: true,
        model: true,
        generatedAt: true,
        customDomain: true,
        metaPixelId: true,
        googleTagId: true,
        content: true,
        aiImageUrl: true,
        _count: {
          select: {
            events: { where: { type: "view" } },
            leads: true,
            // An agenda-type page has no WebsiteLead rows of its own (its
            // "registro" is a booking, not the lead-capture form) — counted
            // here so its card shows real engagement instead of always 0.
            appointments: { where: { status: "confirmed" } },
            // What an online store sold or has to deliver (not the ones left without paying).
            orders: { where: { status: { not: "CANCELLED" }, OR: [{ payment: "PAID" }, { method: { not: "online" } }] } },
          },
        },
      },
    }),
    prisma.websiteEvent.count({ where: { type: "view", website: { businessId: id } } }),
    prisma.websiteEvent.count({ where: { type: "cta_click", destination: "whatsapp", website: { businessId: id } } }),
    prisma.websiteEvent.count({ where: { type: "cta_click", destination: "agenda", website: { businessId: id } } }),
    prisma.websiteLead.count({ where: { website: { businessId: id } } }),
    prisma.appointment.count({ where: { status: "confirmed", website: { businessId: id } } }),
    prisma.membership.findFirst({ where: { businessId: id, role: "OWNER" }, select: { user: { select: { phone: true } } } }),
    prisma.websiteEvent.groupBy({ by: ["websiteId"], where: { type: "cta_click", destination: "whatsapp", website: { businessId: id } }, _count: true }),
  ]);
  // Pages saved as templates: this account's own, those the agency shows to everybody, and (agency admin only) every
  // other account's.
  const [admin, agencyId] = await Promise.all([
    isAgencyAdmin(session.user.id),
    agencyBusinessId(),
    syncAgencyTemplates().catch((err) => console.error("syncAgencyTemplates failed:", err)),
  ]);
  const savedRows = await prisma.savedPageTemplate.findMany({
    where: admin ? {} : { OR: [{ businessId: id }, { shared: true }] },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: { id: true, name: true, createdAt: true, businessId: true, niche: true, shared: true, websiteId: true, business: { select: { name: true } } },
  });
  const savedTemplates = savedRows.map((t) => ({ id: t.id, name: t.name, createdAt: t.createdAt.toISOString(), own: t.businessId === id, owner: t.business.name, niche: t.niche, shared: t.shared, auto: !!t.websiteId, canShare: admin && t.businessId === id && id === agencyId }));
  // Funnels first, then the pages by kind of business.
  const cards = [...listStoreCards(), ...listFunnelCards(), ...listTemplateCards()];
  const cardById = new Map(cards.map((c) => [c.id, c]));
  const whatsappClicks = new Map(clicksByPage.map((c) => [c.websiteId, c._count]));
  const pages = websites.map(({ model, content, aiImageUrl, ...w }) => ({
    ...w,
    // The page itself stays here: only the address of a photo goes to the screen.
    thumb: w.pageType === "agenda" ? null : pageThumb({ content, aiImageUrl }, model?.startsWith("template:") && cardById.has(model.slice(9)) ? `/plantillas/${model.slice(9)}.webp` : null),
    templateLabel: model?.startsWith("template:") ? ((c) => (c ? `${c.nicheShort} · ${c.number} ${c.name}` : null))(cardById.get(model.slice(9))) : null,
    viewCount: w._count.events,
    whatsappClicks: whatsappClicks.get(w.id) ?? 0,
    leadCount: w._count.leads + w._count.appointments + w._count.orders,
    hasTracking: !!(w.metaPixelId || w.googleTagId),
  }));
  // The page that works best leads; drafts wait at the end.
  pages.sort((a, b) => Number(b.published) - Number(a.published) || b.viewCount - a.viewCount || b.generatedAt.getTime() - a.generatedAt.getTime());
  const totals: [number, string, string][] = [
    [totalViews, "visita", "visitas"],
    [totalClicksWhatsapp, "clic a WhatsApp", "clics a WhatsApp"],
    [totalClicksAgenda, "clic a la agenda", "clics a la agenda"],
    [totalLeads + totalAppointments, "registro", "registros"],
  ];
  const summary = totals.filter(([n]) => n > 0).map(([n, one, many]) => `${n.toLocaleString("es-CO")} ${n === 1 ? one : many}`).join(" · ");
  const covers = await prisma.pageCover.findMany({
    where: { OR: [{ key: { startsWith: "template:" } }, { key: { in: [...websites.map((w) => `page:${w.id}`), ...savedRows.map((t) => `saved:${t.id}`)] } }] },
  });
  const appHost = process.env.APP_HOST ?? "agente.funnelslabs.app";

  // Every button on a page leads to WhatsApp: without a connected line or a phone on the owner's
  // profile, the number is asked up front instead of failing at the very end.
  const hasWhatsapp = !!(membership.business.wabaAccessToken && membership.business.wabaPhoneNumberId) || !!owner?.user.phone?.trim();

  return (
    <TemplateLibrary
      businessId={id}
      cards={cards}
      savedTemplates={savedTemplates}
      isAdmin={admin}
      needsWhatsapp={!hasWhatsapp}
      summary={summary}
      covers={Object.fromEntries(covers.map((c) => [c.key, { url: c.url, ratio: c.ratio }]))}
      pagesList={{ businessId: id, pages, publicUrlBase: `https://${appHost}/sitio` }}
    />
  );
}
