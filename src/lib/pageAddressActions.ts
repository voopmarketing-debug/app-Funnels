"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { requireActiveAccount } from "@/lib/authz";
import { addressProblem, cleanAddress } from "@/lib/pageAddress";
import { isAddressFree } from "@/lib/pageAddressStore";

type Failed = { ok: false; error: string };

async function member(businessId: string): Promise<Failed | null> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Tu sesión expiró, vuelve a iniciar sesión." };
  try {
    // Membership included.
    await requireActiveAccount(session.user.id, businessId);
    return null;
  } catch (err) {
    const text = err instanceof Error ? err.message : "";
    return { ok: false, error: text && !text.startsWith("Not ") ? text : "No puedes cambiar esta página." };
  }
}

/** While the owner writes the address: is it free? `websiteId` is null for a page that does not exist yet. */
export async function checkPageAddress(businessId: string, websiteId: string | null, address: string): Promise<{ ok: true; free: boolean } | Failed> {
  const denied = await member(businessId);
  if (denied) return denied;
  const slug = cleanAddress(String(address));
  const problem = addressProblem(slug);
  if (problem) return { ok: false, error: problem };
  return { ok: true, free: await isAddressFree(slug, websiteId) };
}

/** Name and address of a page, and publishing it when asked. The address it had keeps working (see WebsiteOldAddress). */
export async function savePageAddress(
  businessId: string,
  websiteId: string,
  input: { name: string; address: string; publish?: boolean },
): Promise<{ ok: true; slug: string } | Failed> {
  const denied = await member(businessId);
  if (denied) return denied;
  const name = String(input.name).trim().slice(0, 80);
  if (!name) return { ok: false, error: "Escribe un nombre para tu página." };
  const slug = cleanAddress(String(input.address));
  const problem = addressProblem(slug);
  if (problem) return { ok: false, error: problem };

  const page = await prisma.website.findFirst({ where: { id: websiteId, businessId }, select: { slug: true } });
  if (!page) return { ok: false, error: "Esa página ya no existe." };
  const data = { name, slug, ...(input.publish ? { published: true } : {}) };
  try {
    if (slug === page.slug) {
      await prisma.website.update({ where: { id: websiteId, businessId }, data });
    } else {
      if (!(await isAddressFree(slug, websiteId))) return { ok: false, error: "Esa dirección ya la usa otra página. Prueba con otra." };
      await prisma.$transaction([
        // Back to an address it had before.
        prisma.websiteOldAddress.deleteMany({ where: { slug, websiteId } }),
        prisma.website.update({ where: { id: websiteId, businessId }, data }),
        prisma.websiteOldAddress.create({ data: { slug: page.slug, websiteId } }),
      ]);
    }
  } catch (err) {
    // Somebody took it a second before.
    if (typeof err === "object" && err !== null && "code" in err && err.code === "P2002") return { ok: false, error: "Esa dirección ya la usa otra página. Prueba con otra." };
    console.error(`savePageAddress(${websiteId}) failed:`, err);
    return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
  }
  revalidatePath(`/dashboard/businesses/${businessId}/website`);
  return { ok: true, slug };
}
