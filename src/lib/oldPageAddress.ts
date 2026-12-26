import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * A link with an address the page no longer has: sends it to the current one, with everything else it carried (the
 * ad's parameters, the form being sent). Null when that address never existed. 307 and not a permanent redirect: the
 * owner may go back to the old address, and browsers never forget a permanent one.
 */
export async function movedPage(req: NextRequest, slug: string, tail = ""): Promise<NextResponse | null> {
  const old = await prisma.websiteOldAddress.findUnique({ where: { slug }, select: { website: { select: { slug: true } } } });
  if (!old) return null;
  const url = new URL(`/sitio/${old.website.slug}${tail}`, req.url);
  url.search = req.nextUrl.search;
  return NextResponse.redirect(url, { status: 307, headers: { "Cache-Control": "no-store" } });
}
