import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { readStoredButtons } from "@/lib/templateButtons";
import { readStoredTags } from "@/lib/templateTags";
import { TemplateManager } from "./TemplateManager";
import { AutoBookingLinkCard } from "./AutoBookingLinkCard";

export default async function TemplatesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) return null;

  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
    include: { business: { select: { name: true, wabaId: true, autoBookingLinkEnabled: true } } },
  });
  if (!membership) notFound();

  const templateRows = await prisma.messageTemplate.findMany({
    where: { businessId: id },
    orderBy: { createdAt: "desc" },
  });
  const templates = templateRows.map((t) => ({
    ...t,
    buttons: readStoredButtons(t.buttons),
    variableTags: readStoredTags(t.variableTags),
  }));

  const hasAgendaPage = (await prisma.website.count({ where: { businessId: id, pageType: "agenda" } })) > 0;
  const templateReady = templateRows.some((t) => t.name === "link_agendamiento" && t.status === "APPROVED");

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Plantillas</h1>

      <AutoBookingLinkCard
        businessId={id}
        enabled={membership.business.autoBookingLinkEnabled}
        hasAgendaPage={hasAgendaPage}
        templateReady={templateReady}
        canChange={membership.role !== "MEMBER"}
      />

      <TemplateManager businessId={id} templates={templates} hasWabaId={!!membership.business.wabaId} canDelete={membership.role !== "MEMBER"} />
    </div>
  );
}
