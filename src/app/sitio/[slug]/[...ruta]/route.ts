import { type NextRequest, NextResponse } from "next/server";
import { storeAt } from "@/lib/store/site";

// The inner pages of an online store: /sitio/<slug>/producto/…, /carrito, /comprar, /pedido/…
type Params = { params: Promise<{ slug: string; ruta: string[] }> };

async function serve(req: NextRequest, { params }: Params) {
  const { slug, ruta } = await params;
  return (await storeAt(req, slug, ruta.join("/"))) ?? new NextResponse("No encontrado", { status: 404 });
}

export const GET = serve;
export const POST = serve;
