"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isAgencyAdmin, requireBusinessMembership } from "@/lib/authz";
import { deleteAttachment, uploadAttachment } from "@/lib/attachments";
import { getFunnelTemplate, getNicheTemplate } from "@/lib/websiteNicheTemplates";

const MAX_BYTES = 3.5 * 1024 * 1024;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

type Result = { ok: true } | { ok: false; error: string };

/** Who may change a picture: the agency for the shared templates, the account for its own pages and saved templates. */
async function mayChange(userId: string, businessId: string, key: string): Promise<boolean> {
  const [kind, id] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
  if (kind === "template") return !!(getFunnelTemplate(id) || getNicheTemplate(id)) && (await isAgencyAdmin(userId));
  if (kind === "page") {
    await requireBusinessMembership(userId, businessId);
    return !!(await prisma.website.findFirst({ where: { id, businessId }, select: { id: true } }));
  }
  if (kind === "saved") {
    const tpl = await prisma.savedPageTemplate.findUnique({ where: { id }, select: { businessId: true } });
    if (!tpl) return false;
    if (await isAgencyAdmin(userId)) return true;
    if (tpl.businessId !== businessId) return false;
    await requireBusinessMembership(userId, businessId);
    return true;
  }
  return false;
}

/** Sets the picture of a page or template, or goes back to the automatic one when the form brings no image. */
export async function setPageCover(businessId: string, key: string, form: FormData): Promise<Result> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Tu sesión expiró, vuelve a iniciar sesión." };
  try {
    if (!(await mayChange(session.user.id, businessId, key))) return { ok: false, error: "No puedes cambiar esta portada." };
    const before = await prisma.pageCover.findUnique({ where: { key } });
    const file = form.get("image");
    if (file instanceof File && file.size > 0) {
      if (!TYPES.has(file.type)) return { ok: false, error: "La portada debe ser JPG, PNG o WEBP." };
      if (file.size > MAX_BYTES) return { ok: false, error: "La imagen pesa más de 3,5 MB." };
      const sent = Number(form.get("ratio"));
      const ratio = Number.isFinite(sent) ? Math.min(3, Math.max(0.3, sent)) : 1;
      const { url } = await uploadAttachment({ bytes: Buffer.from(await file.arrayBuffer()), filename: file.name || "portada.jpg", contentType: file.type });
      await prisma.pageCover.upsert({ where: { key }, create: { key, url, ratio }, update: { url, ratio } });
    } else {
      await prisma.pageCover.deleteMany({ where: { key } });
    }
    // The old file goes once the answer is out: nobody waits for it.
    if (before) after(() => deleteAttachment(before.url));
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true };
  } catch (err) {
    console.error(`setPageCover(${key}) failed:`, err);
    return { ok: false, error: "No se pudo guardar la portada. Intenta de nuevo." };
  }
}
