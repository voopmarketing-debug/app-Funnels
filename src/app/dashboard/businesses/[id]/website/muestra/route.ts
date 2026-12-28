import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAgencyAdmin } from "@/lib/authz";
import { WebsiteContentV2Schema } from "@/lib/websiteContentV2";
import { prisma } from "@/lib/prisma";
import { getCatalogProducts, getShowcaseProducts } from "@/lib/websiteRender";
import { templateForPageType } from "@/lib/templateSite/content";
import { renderTemplateSite } from "@/lib/templateSite/render";
import { buildSampleTemplate } from "@/lib/templateSite/sample";
import { withSiteTracking } from "@/lib/siteTracking";
import { renderWebsiteHtmlV2 } from "@/lib/websiteTemplateV2";
import { getWebsiteHeroContext } from "@/lib/websiteHero";
import { buildSampleContent, sampleProducts } from "@/lib/websiteSample";
import { PAGE_TYPES, STYLE_KEYS, type PageType, type StyleKey } from "@/lib/websiteContentV2";
import { storeOfCard } from "@/lib/store/cards";
import { renderHome } from "@/lib/store/render";
import { readShipping } from "@/lib/store/shipping";
import { buildStoreContent, sampleProducts as storeSamples } from "@/lib/store/templates";
import { siteSecurityHeaders } from "@/lib/securityHeaders";
import { buildFunnelContent, buildNicheContent, getFunnelTemplate, getNicheTemplate } from "@/lib/websiteNicheTemplates";

// The creation studio's style previews (thumbnails and the big preview):
// an example page in the requested style and page type, with this
// business's own name, products and photos, rendered by the real site
// renderer. Members only — it shows the business's catalog.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) return new NextResponse("No autorizado", { status: 401 });
  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
    select: { business: { select: { name: true, industry: true } } },
  });
  if (!membership) return new NextResponse("No autorizado", { status: 403 });

  const styleParam = req.nextUrl.searchParams.get("style");
  const typeParam = req.nextUrl.searchParams.get("type");
  const style: StyleKey = STYLE_KEYS.includes(styleParam as StyleKey) ? (styleParam as StyleKey) : "editorial";
  const pageType: PageType = PAGE_TYPES.includes(typeParam as PageType) ? (typeParam as PageType) : "servicios";

  // A page the owner saved as a template (or, for the agency admin, any account's).
  const savedId = req.nextUrl.searchParams.get("saved");
  if (savedId) {
    const tpl = await prisma.savedPageTemplate.findUnique({ where: { id: savedId } });
    if (!tpl || (tpl.businessId !== id && !tpl.shared && !(await isAgencyAdmin(session.user.id)))) return new NextResponse("No encontrada", { status: 404 });
    const parsed = WebsiteContentV2Schema.safeParse(tpl.content);
    if (!parsed.success) return new NextResponse("No encontrada", { status: 404 });
    const html = renderWebsiteHtmlV2(parsed.data, { businessName: membership.business.name, trackingBasePath: `/dashboard/businesses/${id}/website/muestra/saved/${tpl.id}`, preview: true, edit: false, heroImageUrl: null, photos: [], products: [] });
    return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, max-age=300", ...siteSecurityHeaders() } });
  }

  // A ready-made niche page (contadores, estéticas, odontólogos…): the real page, with this
  // business's name, brand color and photos.
  const templateId = req.nextUrl.searchParams.get("template") ?? "";
  const store = storeOfCard(templateId);
  if (store) {
    const html = renderHome({
      content: buildStoreContent(store, membership.business),
      businessName: membership.business.name,
      base: "",
      products: storeSamples(store.id),
      currency: "COP",
      shipping: readShipping({}),
      pay: { online: true, delivery: true, transfer: true, transferInfo: "" },
      cartCount: 0,
      whatsapp: true,
      assets: "",
    });
    // Only to look at: its links would leave the sample.
    return new NextResponse(html.replace("</style>", "a,button,summary{pointer-events:none}</style>"), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, max-age=300", ...siteSecurityHeaders() } });
  }
  const funnel = getFunnelTemplate(templateId);
  const niche = funnel ? null : getNicheTemplate(templateId);
  if (funnel || niche) {
    const [photos, hero, brand] = await Promise.all([
      prisma.agentMedia.findMany({ where: { businessId: id, mediaType: "image" }, orderBy: { createdAt: "desc" }, take: 8, select: { url: true } }),
      getWebsiteHeroContext(id, membership.business.industry, null),
      prisma.business.findUnique({ where: { id }, select: { brandPrimaryColor: true } }),
    ]);
    // Funnels take the business's brand color; a niche template previews in its own colors (what makes it look like its niche).
    const color = req.nextUrl.searchParams.get("color") ?? (funnel ? brand?.brandPrimaryColor : null);
    const content = funnel ? buildFunnelContent(funnel, { businessName: membership.business.name, brandColor: color }) : buildNicheContent(niche!, { businessName: membership.business.name, brandColor: color });
    const html = renderWebsiteHtmlV2(content, {
      businessName: membership.business.name,
      trackingBasePath: "#",
      preview: true,
      edit: req.nextUrl.searchParams.get("edit") === "1",
      // A template preview shows the template (its own drawing), not whatever photo the business uploaded last.
      heroImageUrl: funnel ? hero.heroImageUrl : null,
      photos: funnel ? photos.map((p) => p.url) : [],
      products: [],
    });
    return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, max-age=300", ...siteSecurityHeaders() } });
  }

  // Showroom and Scroll Story are fixed templates: the preview is the real template with
  // this business's own products and photos (when it has none yet, the generic sample below).
  const template = templateForPageType(pageType);
  if (template) {
    const showcase = await getShowcaseProducts(id);
    if (showcase.some((p) => p.imageUrl)) {
      const color = req.nextUrl.searchParams.get("color");
      const content = buildSampleTemplate(template, membership.business.name, color);
      const html = renderTemplateSite(content, { businessName: membership.business.name, trackingBasePath: "#", preview: true, products: showcase });
      const tracked = withSiteTracking(
        html,
        { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, max-age=300", ...siteSecurityHeaders() },
        { metaPixelId: null, googleTagId: null },
        { preview: true },
      );
      return new NextResponse(tracked.html, { headers: tracked.headers });
    }
  }

  const [realProducts, photos, hero] = await Promise.all([
    getCatalogProducts(id),
    prisma.agentMedia.findMany({
      where: { businessId: id, mediaType: "image" },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { url: true },
    }),
    getWebsiteHeroContext(id, membership.business.industry, null),
  ]);
  const products = sampleProducts(realProducts);

  const content = buildSampleContent({ pageType, style, businessName: membership.business.name, products });
  // The owner's brand color, while picking it in the studio.
  const color = req.nextUrl.searchParams.get("color");
  if (color && /^#[0-9a-fA-F]{6}$/.test(color)) content.theme = { ...content.theme, primaryColor: color };

  const html = renderWebsiteHtmlV2(content, {
    businessName: membership.business.name,
    // Links stay on the page: this is a picture of the design, not a site.
    trackingBasePath: "#",
    preview: true,
    heroImageUrl: hero.heroImageUrl,
    photos: photos.map((p) => p.url),
    products,
  });

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, max-age=300",
      ...siteSecurityHeaders(),
    },
  });
}
