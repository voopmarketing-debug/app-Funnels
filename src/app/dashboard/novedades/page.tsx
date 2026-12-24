import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isAgencyAdmin } from "@/lib/authz";
import "../cuenta.css";
import { AnnouncementManager, type AdminAnnouncement } from "./AnnouncementManager";

// Agency-only: what every client sees in the banner and "Novedades" section
// of their Inicio page. Anyone else gets a 404, not a hint the page exists.
export default async function NovedadesAdminPage() {
  const session = await auth();
  if (!session?.user?.id || !(await isAgencyAdmin(session.user.id))) notFound();

  const announcements = await prisma.announcement.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
  });

  const items: AdminAnnouncement[] = announcements.map((a) => ({
    id: a.id,
    kind: a.kind === "BANNER" ? "BANNER" : "NEWS",
    title: a.title,
    body: a.body,
    badge: a.badge,
    imageUrl: a.imageUrl,
    ctaLabel: a.ctaLabel,
    ctaUrl: a.ctaUrl,
    published: a.published,
    startsAt: a.startsAt?.toISOString() ?? null,
    endsAt: a.endsAt?.toISOString() ?? null,
  }));

  return <AnnouncementManager items={items} />;
}
