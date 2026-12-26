import { prisma } from "@/lib/prisma";

/** Nobody has it: no page, and no page had it before (its old links still lead there). The page's own ones count as free. */
export async function isAddressFree(slug: string, websiteId: string | null = null): Promise<boolean> {
  const [page, old] = await Promise.all([
    prisma.website.findUnique({ where: { slug }, select: { id: true } }),
    prisma.websiteOldAddress.findUnique({ where: { slug }, select: { websiteId: true } }),
  ]);
  return (!page || page.id === websiteId) && (!old || old.websiteId === websiteId);
}
