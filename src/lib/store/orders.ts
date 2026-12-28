import { randomBytes } from "node:crypto";
import { Prisma, type Order, type OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { formatMoney } from "@/lib/currency";
import { upsertLeadConversation } from "@/lib/crmIntake";
import { phoneDigits } from "@/lib/buttonTargets";
import { notifyStockLevel } from "@/lib/inventory";
import type { Cart } from "./cart";
import { findPayments, getPayment, type SellerPayment } from "./mercadopago";
import { readVariants, takeFromVariants } from "./product";
import { announceOrder, announcePaid } from "./orderNotices";

// An order from the moment it is placed until it is delivered. Money rules: an online order counts only when Mercado
// Pago itself says it was paid, for that order, that amount and that currency; and it counts once.

export type OrderItem = { id: string; name: string; choice: string[]; qty: number; price: number; image: string | null };
export type PayMethod = "online" | "delivery" | "transfer";

export function orderItems(raw: unknown): OrderItem[] {
  return Array.isArray(raw) ? (raw as OrderItem[]) : [];
}

export const itemName = (i: Pick<OrderItem, "name" | "choice">) => (i.choice.length ? `${i.name} (${i.choice.join(", ")})` : i.name);

type Tx = Prisma.TransactionClient;
type StockMove = { product: { id: string; name: string; lowStockAt: number }; before: number; after: number };

/**
 * Takes the units of an order out of the inventory (or puts them back, `back`). The rows are locked first, so two buyers
 * of the last unit go one after the other. `short`: what there was not enough of.
 */
async function moveStock(tx: Tx, businessId: string, items: OrderItem[], back = false): Promise<{ moves: StockMove[]; short: string[] }> {
  const ids = [...new Set(items.map((i) => i.id))].sort();
  if (ids.length === 0) return { moves: [], short: [] };
  await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" IN (${Prisma.join(ids)}) ORDER BY "id" FOR UPDATE`;
  const products = await tx.product.findMany({ where: { id: { in: ids }, businessId, trackStock: true }, select: { id: true, name: true, lowStockAt: true, stock: true, variants: true } });
  const moves: StockMove[] = [];
  const short: string[] = [];
  for (const p of products) {
    let variants = readVariants(p.variants);
    let stock = p.stock;
    for (const i of items.filter((x) => x.id === p.id)) {
      const units = back ? -i.qty : i.qty;
      const own = variants.find((v) => v.values.length === i.choice.length && v.values.every((x, n) => x === i.choice[n]));
      if (!back && (stock < i.qty || (own && own.stock < i.qty))) short.push(itemName(i));
      variants = takeFromVariants(variants, i.choice, units);
      stock = Math.max(0, stock - units);
    }
    await tx.product.update({ where: { id: p.id }, data: { stock, ...(variants.length ? { variants } : {}) } });
    moves.push({ product: p, before: p.stock, after: stock });
  }
  return { moves, short };
}

async function tellStock(businessId: string, moves: StockMove[]) {
  for (const m of moves) await notifyStockLevel(businessId, m.product, m.before, m.after).catch((err) => console.error("[tienda] stock notice failed", err));
}

class OutOfStock extends Error {
  constructor(readonly what: string[]) {
    super("out of stock");
  }
}

export type NewOrder = {
  formKey: string;
  method: PayMethod;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  city: string | null;
  zone: string | null;
  notes: string | null;
  shipping: number | null;
};

/** Saves what the buyer sent. Sending the same form twice gives back the same order. */
export async function placeOrder(website: { id: string; businessId: string }, cart: Cart, currency: string, data: NewOrder): Promise<{ ok: true; order: Order; isNew: boolean } | { ok: false; error: string }> {
  const again = await prisma.order.findUnique({ where: { formKey: data.formKey } });
  if (again) return again.websiteId === website.id ? { ok: true, order: again, isNew: false } : { ok: false, error: "Vuelve a abrir la página de compra e inténtalo de nuevo." };

  const items: OrderItem[] = cart.items.map((i) => ({ id: i.product.id, name: i.product.name, choice: i.choice, qty: i.qty, price: i.price, image: i.product.images[0] ?? null }));
  const shipping = data.shipping ?? 0;
  let moves: StockMove[] = [];
  let order: Order;
  try {
    order = await prisma.$transaction(async (tx) => {
      // An online order takes its units when it is paid: many are started and never finished.
      if (data.method !== "online") {
        const moved = await moveStock(tx, website.businessId, items);
        if (moved.short.length) throw new OutOfStock(moved.short);
        moves = moved.moves;
      }
      const { lastOrder } = await tx.storeSettings.upsert({
        where: { businessId: website.businessId },
        create: { businessId: website.businessId, lastOrder: 1001 },
        update: { lastOrder: { increment: 1 } },
        select: { lastOrder: true },
      });
      return tx.order.create({
        data: {
          businessId: website.businessId,
          websiteId: website.id,
          number: lastOrder,
          token: randomBytes(24).toString("base64url"),
          formKey: data.formKey,
          method: data.method,
          name: data.name,
          phone: data.phone,
          email: data.email,
          address: data.address,
          city: data.city,
          zone: data.zone,
          notes: data.notes,
          items,
          subtotal: cart.subtotal,
          shipping,
          shippingKnown: data.shipping !== null,
          total: cart.subtotal + shipping,
          currency,
          stockTaken: data.method !== "online",
        },
      });
    });
  } catch (err) {
    if (err instanceof OutOfStock) return { ok: false, error: `Se acaba de agotar: ${err.what.join(", ")}. Revisa tu carrito.` };
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const same = await prisma.order.findUnique({ where: { formKey: data.formKey } });
      if (same) return { ok: true, order: same, isNew: false };
    }
    throw err;
  }

  // From here on the order exists: nothing below may lose it.
  try {
    const phone = phoneDigits(data.phone) ?? data.phone;
    await upsertLeadConversation({ websiteId: website.id, name: data.name, contact: phone });
    const chat = await prisma.conversation.findUnique({ where: { businessId_customerPhone: { businessId: website.businessId, customerPhone: phone.replace(/\D/g, "") } }, select: { id: true } });
    if (chat) order = await prisma.order.update({ where: { id: order.id }, data: { conversationId: chat.id } });
  } catch (err) {
    console.error("[tienda] the order was not added to the CRM", err);
  }
  await tellStock(website.businessId, moves);
  // An online order is announced when it is paid.
  if (data.method !== "online") await announceOrder(order);
  return { ok: true, order, isNew: true };
}

/** The sales of a paid order, so they show in the KPIs next to the ones closed by chat. */
async function recordSales(tx: Tx, order: Order): Promise<void> {
  const chat = order.conversationId ? await tx.conversation.findUnique({ where: { id: order.conversationId }, select: { id: true } }) : null;
  const helped = chat ? await tx.message.findFirst({ where: { conversationId: chat.id, role: "AGENT", sentByHuman: false, model: { not: null } }, select: { id: true } }) : null;
  await tx.sale.createMany({
    data: orderItems(order.items).map((i) => ({
      businessId: order.businessId,
      conversationId: chat?.id ?? null,
      productId: i.id,
      productName: itemName(i).slice(0, 120),
      quantity: i.qty,
      amount: i.price * i.qty,
      currency: order.currency,
      note: `Pedido #${order.number} de la tienda`,
      aiAssisted: !!helped,
      orderId: order.id,
    })),
  });
}

/** Counts an order as paid, once: units out, sales in the KPIs. False when it already was. */
async function settle(orderId: string, payment: SellerPayment | null): Promise<Order | null> {
  let moves: StockMove[] = [];
  const paid = await prisma.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({
      where: { id: orderId, payment: "PENDING" },
      data: { payment: "PAID", paidAt: new Date(), ...(payment ? { mpPaymentId: payment.id, mpStatus: payment.status } : {}) },
    });
    if (count === 0) return null;
    let order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    const items = orderItems(order.items);
    const notes: string[] = [];
    const cancelled = order.status === "CANCELLED";
    if (cancelled) notes.push("Se pagó después de cancelarlo. Entrégalo o devuelve el dinero.");
    if (!order.stockTaken && !cancelled) {
      const moved = await moveStock(tx, order.businessId, items);
      moves = moved.moves;
      if (moved.short.length) notes.push(`Se pagó, pero no había suficientes unidades de: ${moved.short.join(", ")}.`);
    }
    order = await tx.order.update({ where: { id: orderId }, data: { stockTaken: !cancelled, ...(notes.length ? { alert: notes.join(" ") } : {}) } });
    if (!cancelled) await recordSales(tx, order);
    return order;
  });
  if (paid) await tellStock(paid.businessId, moves);
  return paid;
}

/** What Mercado Pago says about a payment, applied to its order. */
export async function applyPayment(order: Order, payment: SellerPayment): Promise<Order> {
  // Somebody else's payment, or not for the whole amount, is not this order's.
  if (payment.reference !== order.id) return order;
  if (payment.status === "approved") {
    if (payment.currency !== order.currency || payment.amount < order.total) {
      console.error("[tienda] payment does not match its order", order.id, payment.id, payment.amount, payment.currency);
      return prisma.order.update({ where: { id: order.id }, data: { alert: `Llegó un pago de ${formatMoney(payment.amount, payment.currency)} que no coincide con el total. Revísalo en Mercado Pago (pago ${payment.id}).` } });
    }
    const paid = await settle(order.id, payment);
    if (paid) {
      await announcePaid(paid);
      return paid;
    }
    const now = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    if (now.payment === "PAID" && now.mpPaymentId !== payment.id)
      return prisma.order.update({ where: { id: order.id }, data: { alert: `El cliente pagó dos veces. Devuélvele el pago ${payment.id} desde Mercado Pago.` } });
    return now;
  }
  if (payment.status === "refunded" || payment.status === "charged_back") {
    if (order.payment !== "PAID" || order.mpPaymentId !== payment.id) return order;
    const [, updated] = await prisma.$transaction([
      prisma.sale.deleteMany({ where: { orderId: order.id } }),
      prisma.order.update({
        where: { id: order.id },
        data: { payment: "REFUNDED", mpStatus: payment.status, alert: payment.status === "refunded" ? "Le devolviste el dinero a este cliente." : "El cliente desconoció el pago ante su banco. Revísalo en Mercado Pago." },
      }),
    ]);
    return updated;
  }
  return order.payment === "PENDING" && order.mpStatus !== payment.status ? prisma.order.update({ where: { id: order.id }, data: { mpStatus: payment.status } }) : order;
}

export async function sellerToken(businessId: string): Promise<string | null> {
  const s = await prisma.storeSettings.findUnique({ where: { businessId }, select: { mpAccessToken: true } });
  if (!s?.mpAccessToken) return null;
  try {
    return decryptSecret(s.mpAccessToken);
  } catch (err) {
    console.error("[tienda] could not read the payment token of", businessId, err);
    return null;
  }
}

/** Asks Mercado Pago how an order is going (`paymentId`: only that payment, the one a notification named). */
export async function refreshPayment(order: Order, paymentId?: string): Promise<Order> {
  if (order.method !== "online") return order;
  const token = await sellerToken(order.businessId);
  if (!token) return order;
  const payments = paymentId ? [await getPayment(token, paymentId)].filter((p): p is SellerPayment => !!p) : await findPayments(token, order.id);
  let now = order;
  // A rejected try followed by a good one: the good one is what counts.
  // Paid twice and the owner gave the first one back: the order is still paid, with the other one.
  const back = payments.find((p) => p.id === order.mpPaymentId && (p.status === "refunded" || p.status === "charged_back"));
  if (back && order.payment === "PAID") {
    const other = (paymentId ? await findPayments(token, order.id) : payments).find((p) => p.id !== back.id && p.reference === order.id && p.status === "approved" && p.currency === order.currency && p.amount >= order.total);
    if (other) return prisma.order.update({ where: { id: order.id }, data: { mpPaymentId: other.id, mpStatus: other.status, alert: null } });
  }
  for (const p of [...payments].sort((a, b) => Number(b.status === "approved") - Number(a.status === "approved"))) {
    now = await applyPayment(now, p);
    if (now.payment === "PAID" && p.status === "approved") break;
  }
  return now;
}

/** The owner got the money another way (transfer, on delivery). */
export async function markPaidByHand(businessId: string, orderId: string): Promise<boolean> {
  const order = await prisma.order.findFirst({ where: { id: orderId, businessId }, select: { id: true } });
  return !!order && !!(await settle(order.id, null));
}

/** Moves an order along. Cancelling gives its units back and takes its sale out of the KPIs; opening it again undoes that. */
export async function moveOrder(businessId: string, orderId: string, to: OrderStatus): Promise<{ ok: true } | { ok: false; error: string }> {
  let moves: StockMove[] = [];
  const result = await prisma.$transaction(async (tx): Promise<{ ok: true } | { ok: false; error: string }> => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
    const order = await tx.order.findFirst({ where: { id: orderId, businessId } });
    if (!order) return { ok: false, error: "Ese pedido ya no existe" };
    if (order.status === to) return { ok: true };
    const items = orderItems(order.items);
    let stockTaken = order.stockTaken;
    if (to === "CANCELLED" && order.stockTaken) {
      moves = (await moveStock(tx, businessId, items, true)).moves;
      stockTaken = false;
    } else if (order.status === "CANCELLED" && !order.stockTaken && (order.payment === "PAID" || order.method !== "online")) {
      const moved = await moveStock(tx, businessId, items);
      if (moved.short.length) throw new OutOfStock(moved.short);
      moves = moved.moves;
      stockTaken = true;
    }
    if (order.payment === "PAID") {
      if (to === "CANCELLED") await tx.sale.deleteMany({ where: { orderId } });
      else if (order.status === "CANCELLED") await recordSales(tx, order);
    }
    await tx.order.update({ where: { id: orderId }, data: { status: to, stockTaken } });
    return { ok: true };
  }).catch((err) => {
    if (err instanceof OutOfStock) return { ok: false as const, error: `Ya no hay unidades de: ${err.what.join(", ")}` };
    throw err;
  });
  if (result.ok) await tellStock(businessId, moves);
  return result;
}
