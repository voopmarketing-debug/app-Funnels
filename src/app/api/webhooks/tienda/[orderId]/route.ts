import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { overLimit } from "@/lib/abuseGuard";
import { parseMpNotification } from "@/lib/mercadopago";
import { refreshPayment } from "@/lib/store/orders";

/**
 * Mercado Pago says something happened with the payment of an order of a client's store. What it says is only a hint:
 * the payment is read from Mercado Pago's own API with that business's credentials, and it has to be of this order, for
 * its whole total and in its currency (see applyPayment). A made-up call can do nothing but make us look.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const body = await req.json().catch(() => ({}));
  const notice = parseMpNotification(body, req.nextUrl.searchParams);
  if (!notice || notice.type !== "payment") return NextResponse.json({ received: true });
  const order = /^[a-z0-9]{10,40}$/i.test(orderId) ? await prisma.order.findUnique({ where: { id: orderId } }) : null;
  if (!order) return NextResponse.json({ received: true });
  if (await overLimit(`aviso-pedido:${order.id}`, 120, 60 * 60 * 1000)) return NextResponse.json({ received: true });
  try {
    const now = await refreshPayment(order, notice.id);
    console.info("[tienda] payment notice", order.id, notice.id, now.payment);
  } catch (err) {
    // 500 so Mercado Pago tries again: nothing was half applied.
    console.error("[tienda] payment notice failed", order.id, err);
    return new NextResponse("Error", { status: 500 });
  }
  return NextResponse.json({ received: true });
}
