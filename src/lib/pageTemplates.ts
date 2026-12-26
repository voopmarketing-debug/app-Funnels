import { prisma } from "@/lib/prisma";
import { agencyBusinessId } from "@/lib/agencyAgendaServer";
import { guessNiche } from "@/lib/pageNiche";
import { WebsiteContentV2Schema } from "@/lib/websiteContentV2";

/**
 * The agency's own HTML pages keep themselves as templates of the library, each in its niche: a page without its
 * template gets one, and a page that changed brings it up to date. Runs when the library opens, so no change is missed
 * whichever screen it was made in. A template the agency took out does not come back (`autoTemplate`), and one whose
 * page was deleted stays as it was.
 */
export async function syncAgencyTemplates(): Promise<void> {
  const businessId = await agencyBusinessId();
  if (!businessId) return;
  const pages = await prisma.website.findMany({
    // A page made from a saved template is a use of it, not a new one.
    where: { businessId, autoTemplate: true, content: { path: ["fullHtml"], equals: true }, OR: [{ model: null }, { model: { not: "template:saved" } }] },
    select: { id: true, updatedAt: true, savedTemplate: { select: { id: true, syncedAt: true } } },
    take: 300,
  });
  const stale = pages.filter((p) => !p.savedTemplate?.syncedAt || p.savedTemplate.syncedAt < p.updatedAt).slice(0, 25);
  await Promise.all(
    stale.map(async (p) => {
      const page = await prisma.website.findUnique({ where: { id: p.id }, select: { name: true, content: true, updatedAt: true } });
      const parsed = page && WebsiteContentV2Schema.safeParse(page.content);
      if (!page || !parsed?.success) return;
      const html = parsed.data.sections.flatMap((s) => (s.type === "html" ? [s.code] : [])).join("\n");
      if (!html.trim()) return;
      const data = { name: page.name.slice(0, 60), content: parsed.data, syncedAt: page.updatedAt };
      await prisma.savedPageTemplate.upsert({
        where: { websiteId: p.id },
        // The niche is guessed once: afterwards it is whatever the agency chose.
        create: { ...data, businessId, websiteId: p.id, niche: guessNiche(page.name, html) },
        update: data,
      });
    }),
  );
}
