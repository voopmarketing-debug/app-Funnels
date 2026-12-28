import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { movedPage } from "@/lib/oldPageAddress";
import { siteSecurityHeaders } from "@/lib/securityHeaders";
import { notPublishedHtml, withDraftRibbon } from "@/lib/sitePublish";
import { readStoreContent, type StoreContent } from "./content";
import { serveStore } from "./handler";

export const STORE_SITE_SELECT = { id: true, businessId: true, slug: true, pageType: true, published: true, content: true, whatsappNumber: true, metaPixelId: true, googleTagId: true, business: { select: { name: true } } } as const;

export async function isMember(businessId: string): Promise<boolean> {
  const session = await auth();
  if (!session?.user?.id) return false;
  return !!(await prisma.membership.findUnique({ where: { userId_businessId: { userId: session.user.id, businessId } }, select: { id: true } }));
}

/** A page of the store at /sitio/<slug>. Null when there is no store there. */
export async function storeAt(req: NextRequest, slug: string, path: string): Promise<NextResponse | null> {
  const site = await prisma.website.findUnique({ where: { slug }, select: STORE_SITE_SELECT });
  if (!site) return movedPage(req, slug, path ? `/${path}` : "");
  if (site.pageType !== "store") return null;
  const wantsPreview = req.nextUrl.searchParams.get("preview") === "1";
  // Who is asking only matters for a draft or the panel's preview: a visitor's page does not wait for it.
  const owner = !site.published || wantsPreview ? await isMember(site.businessId) : false;
  if (!site.published && !owner)
    return new NextResponse(notPublishedHtml(), { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", ...siteSecurityHeaders() } });

  // The editor sends what is on its screen, still unsaved.
  let draft: StoreContent | undefined;
  if (owner && wantsPreview && path === "vista" && req.method === "POST") {
    try {
      draft = readStoreContent(JSON.parse(String((await req.formData()).get("draft") ?? ""))) ?? undefined;
    } catch {
      // Shown as it was saved.
    }
    return serveStore(req, site, { base: `/sitio/${slug}`, path: "", headers: siteSecurityHeaders(), preview: true, owner, draft, edit: true });
  }
  const res = await serveStore(req, site, { base: `/sitio/${slug}`, path, headers: siteSecurityHeaders(), preview: wantsPreview && owner, owner });
  if (!res || site.published || wantsPreview || !res.headers.get("content-type")?.startsWith("text/html")) return res;
  // The strip of a draft, without touching the cookies the answer may carry.
  return new NextResponse(withDraftRibbon(await res.text()), { status: res.status, headers: res.headers });
}
