"use server";

import { revalidatePath } from "next/cache";
import type { OrderStatus } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { requireActiveAccount, requireBusinessMembership, requireBusinessOwnerOrAdmin } from "@/lib/authz";
import { phoneDigits } from "@/lib/buttonTargets";
import { encryptSecret } from "@/lib/crypto";
import { StoreContentSchema, type StoreContent } from "./content";
import { checkSellerToken } from "./mercadopago";
import { markPaidByHand, moveOrder } from "./orders";
import { ShippingSchema, type Shipping } from "./shipping";

// What the owner does with the store from the panel. Errors come back as { ok: false, error }: production hides the
// text of thrown ones.

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function member(businessId: string, level: "team" | "owner" = "team"): Promise<string | null> {
  const session = await auth();
  if (!session?.user?.id) return "Tu sesión expiró, vuelve a iniciar sesión";
  try {
    if (level === "owner") await requireBusinessOwnerOrAdmin(session.user.id, businessId);
    else await requireBusinessMembership(session.user.id, businessId);
    await requireActiveAccount(session.user.id, businessId);
    return null;
  } catch {
    return level === "owner" ? "Solo el dueño del negocio puede cambiar esto" : "No tienes acceso a este negocio";
  }
}

const refresh = (businessId: string) => revalidatePath(`/dashboard/businesses/${businessId}`, "layout");

export async function saveStoreContent(businessId: string, websiteId: string, raw: unknown, whatsapp: string): Promise<Result<{ content: StoreContent }>> {
  const denied = await member(businessId);
  if (denied) return { ok: false, error: denied };
  const parsed = StoreContentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "No se pudo guardar: revisa los textos." };
  const typed = String(whatsapp ?? "").trim();
  const number = typed ? phoneDigits(typed) : "";
  if (number === null) return { ok: false, error: "Revisa el WhatsApp (en Ajustes): escríbelo con el indicativo, por ejemplo +57 300 123 4567." };
  const { count } = await prisma.website.updateMany({ where: { id: websiteId, businessId, pageType: "store" }, data: { content: parsed.data, whatsappNumber: number } });
  if (count === 0) return { ok: false, error: "Esa tienda ya no existe" };
  revalidatePath(`/dashboard/businesses/${businessId}/website`);
  return { ok: true, content: parsed.data };
}

export type SellingInput = { cashOnDelivery: boolean; transfer: boolean; transferInfo: string; shipping: Shipping; notifyEmail: string };

export async function saveSelling(businessId: string, input: SellingInput): Promise<Result> {
  const denied = await member(businessId);
  if (denied) return { ok: false, error: denied };
  const shipping = ShippingSchema.safeParse(input.shipping);
  if (!shipping.success) return { ok: false, error: "Revisa los valores del envío" };
  if (shipping.data.mode === "zones" && shipping.data.zones.length === 0) return { ok: false, error: "Agrega al menos una zona con su valor, o elige otra forma de cobrar el envío." };
  if (shipping.data.mode === "none" && !shipping.data.pickup) return { ok: false, error: "Si no haces envíos, activa que recojan en tu tienda." };
  const transferInfo = String(input.transferInfo ?? "").trim().slice(0, 600);
  if (input.transfer && !transferInfo) return { ok: false, error: "Escribe a qué cuenta te hacen la transferencia." };
  const email = String(input.notifyEmail ?? "").trim().slice(0, 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, error: "El correo de avisos no es válido" };
  const data = { cashOnDelivery: !!input.cashOnDelivery, transfer: !!input.transfer, transferInfo, shipping: shipping.data, notifyEmail: email || null };
  await prisma.storeSettings.upsert({ where: { businessId }, create: { businessId, ...data }, update: data });
  refresh(businessId);
  return { ok: true };
}

/** Where the money of the store goes: only the owner (or the agency) can set it, and it is never shown again. */
export async function connectMercadoPago(businessId: string, rawToken: string): Promise<Result<{ name: string }>> {
  const denied = await member(businessId, "owner");
  if (denied) return { ok: false, error: denied };
  const token = String(rawToken ?? "").trim();
  const account = await checkSellerToken(token);
  if (!account.ok) return account;
  if (!account.currency) return { ok: false, error: "No reconocemos el país de esa cuenta de Mercado Pago." };
  const name = account.test ? `${account.name} (de prueba)` : account.name;
  const data = { mpAccessToken: encryptSecret(token), mpAccountName: name, mpCurrency: account.currency };
  await prisma.storeSettings.upsert({ where: { businessId }, create: { businessId, ...data }, update: data });
  refresh(businessId);
  return { ok: true, name };
}

export async function disconnectMercadoPago(businessId: string): Promise<Result> {
  const denied = await member(businessId, "owner");
  if (denied) return { ok: false, error: denied };
  await prisma.storeSettings.updateMany({ where: { businessId }, data: { mpAccessToken: null, mpAccountName: null, mpCurrency: null } });
  refresh(businessId);
  return { ok: true };
}

const STATUSES: OrderStatus[] = ["NEW", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED"];

export async function setOrderStatus(businessId: string, orderId: string, status: OrderStatus): Promise<Result> {
  const denied = await member(businessId);
  if (denied) return { ok: false, error: denied };
  if (!STATUSES.includes(status)) return { ok: false, error: "Ese estado no existe" };
  const result = await moveOrder(businessId, orderId, status);
  refresh(businessId);
  return result;
}

export async function setOrderPaid(businessId: string, orderId: string): Promise<Result> {
  const denied = await member(businessId);
  if (denied) return { ok: false, error: denied };
  if (!(await markPaidByHand(businessId, orderId))) return { ok: false, error: "Ese pedido ya estaba pagado" };
  refresh(businessId);
  return { ok: true };
}

export async function clearOrderAlert(businessId: string, orderId: string): Promise<Result> {
  const denied = await member(businessId);
  if (denied) return { ok: false, error: denied };
  await prisma.order.updateMany({ where: { id: orderId, businessId }, data: { alert: null } });
  refresh(businessId);
  return { ok: true };
}
