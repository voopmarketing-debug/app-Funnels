import type { Order } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { sendPushToBusiness } from "@/lib/push";
import { escapeHtml } from "@/lib/htmlEscape";
import { formatMoney } from "@/lib/currency";
import type { OrderItem } from "./orders";

// Who finds out about an order, and what they read.

const METHOD: Record<string, string> = { online: "Pagado en línea", delivery: "Paga al recibir", transfer: "Paga por transferencia" };

function lines(order: Order): string {
  const items = order.items as unknown as OrderItem[];
  const row = (a: string, b: string, strong = false) => `<tr><td style="padding:6px 0;${strong ? "font-weight:700" : ""}">${a}</td><td style="padding:6px 0;text-align:right;white-space:nowrap;${strong ? "font-weight:700" : ""}">${b}</td></tr>`;
  return `<table style="width:100%;border-collapse:collapse;font-size:15px">${items
    .map((i) => row(`${i.qty} × ${escapeHtml(i.name)}${i.choice.length ? ` <span style="color:#666">(${escapeHtml(i.choice.join(", "))})</span>` : ""}`, formatMoney(i.price * i.qty, order.currency)))
    .join("")}${row("Envío", order.shippingKnown ? (order.shipping ? formatMoney(order.shipping, order.currency) : "Gratis") : "Por acordar")}${row("Total", formatMoney(order.total, order.currency), true)}</table>`;
}

async function pageUrl(order: Order): Promise<{ url: string; store: string; whatsapp: string | null } | null> {
  if (!order.websiteId) return null;
  const site = await prisma.website.findUnique({ where: { id: order.websiteId }, select: { slug: true, customDomain: true, whatsappNumber: true, business: { select: { name: true } } } });
  if (!site) return null;
  const host = process.env.APP_HOST ?? "agente.funnelslabs.app";
  return { url: site.customDomain ? `https://${site.customDomain}/pedido/${order.token}` : `https://${host}/sitio/${site.slug}/pedido/${order.token}`, store: site.business.name, whatsapp: site.whatsappNumber.replace(/\D/g, "") || null };
}

async function tellOwner(order: Order, title: string): Promise<void> {
  const total = formatMoney(order.total, order.currency);
  await prisma.notification.create({ data: { businessId: order.businessId, type: "ORDER", message: `${title} #${order.number}: ${order.name}, ${total}` } });
  await sendPushToBusiness(order.businessId, { title: `${title} #${order.number}`, body: `${order.name} · ${total}`, url: `/dashboard/businesses/${order.businessId}/pedidos`, tag: `order-${order.id}` }).catch((err) => console.error("[push] order failed", err));
  const settings = await prisma.storeSettings.findUnique({ where: { businessId: order.businessId }, select: { notifyEmail: true } });
  if (!settings?.notifyEmail) return;
  const host = process.env.APP_HOST ?? "agente.funnelslabs.app";
  const where = [order.address, order.city, order.zone].filter(Boolean).map((x) => escapeHtml(x)).join(", ");
  await sendEmail({
    to: settings.notifyEmail,
    subject: `${title} #${order.number} por ${total}`,
    html: `<p><strong>${escapeHtml(order.name)}</strong> · ${escapeHtml(order.phone)}</p><p>${where || "Recoge en la tienda"}</p>${order.notes ? `<p>Nota: ${escapeHtml(order.notes)}</p>` : ""}${lines(order)}<p>${METHOD[order.method] ?? ""}</p><p><a href="https://${host}/dashboard/businesses/${order.businessId}/pedidos">Ver el pedido</a></p>`,
  });
}

async function tellBuyer(order: Order, paid: boolean): Promise<void> {
  if (!order.email) return;
  const page = await pageUrl(order);
  if (!page) return;
  await sendEmail({
    to: order.email,
    subject: paid ? `Recibimos tu pago · Pedido #${order.number}` : `Recibimos tu pedido #${order.number}`,
    html: `<p>Hola ${escapeHtml(order.name.split(" ")[0])},</p><p>${paid ? "Recibimos tu pago y ya estamos con tu pedido." : "Recibimos tu pedido. Te escribiremos para coordinar la entrega."}</p>${lines(order)}<p><a href="${page.url}">Ver cómo va mi pedido</a></p>${page.whatsapp ? `<p>¿Dudas? Escríbenos por <a href="https://wa.me/${page.whatsapp}">WhatsApp</a>.</p>` : ""}<p>${escapeHtml(page.store)}</p>`,
  });
}

// A notice that fails never breaks the purchase.
async function quietly(...jobs: Promise<void>[]) {
  for (const r of await Promise.allSettled(jobs)) if (r.status === "rejected") console.error("[tienda] order notice failed", r.reason);
}

export const announceOrder = (order: Order) => quietly(tellOwner(order, "Pedido nuevo"), tellBuyer(order, false));
export const announcePaid = (order: Order) => quietly(tellOwner(order, "Pedido pagado"), tellBuyer(order, true));
