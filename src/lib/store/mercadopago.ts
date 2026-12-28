import { randomUUID } from "node:crypto";

// Online payments of a client's store: always with THAT business's own Mercado Pago credentials, so the money goes
// straight to its account. (The platform's own charges are in lib/mercadopago.ts and never mix with these.)

const API = process.env.MERCADOPAGO_API_BASE || "https://api.mercadopago.com";
const TIMEOUT = 12_000;

const CURRENCY_OF_SITE: Record<string, string> = { MCO: "COP", MLA: "ARS", MLB: "BRL", MLM: "MXN", MLC: "CLP", MPE: "PEN", MLU: "UYU" };

async function call(token: string, path: string, body?: object): Promise<{ status: number; data: Record<string, unknown> | null }> {
  const res = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json", "X-Idempotency-Key": randomUUID() } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  // The answer of an error says why; the token never goes to the logs.
  if (!res.ok) console.error("[tienda] Mercado Pago", path.split("?")[0], res.status, JSON.stringify(data)?.slice(0, 300));
  return { status: res.status, data: res.ok ? data : null };
}

export function looksLikeToken(raw: string): boolean {
  return /^(APP_USR|TEST)-[A-Za-z0-9-]{20,200}$/.test(raw);
}

/** Whose account a token is, or why it cannot be used. */
export async function checkSellerToken(token: string): Promise<{ ok: true; name: string; currency: string | null; test: boolean } | { ok: false; error: string }> {
  if (!looksLikeToken(token)) return { ok: false, error: "Eso no parece un Access Token. Empieza por APP_USR- y es largo: cópialo completo." };
  try {
    const { status, data } = await call(token, "/users/me");
    if (!data) return { ok: false, error: status === 401 || status === 403 ? "Mercado Pago no reconoce ese Access Token. Cópialo otra vez, completo." : "Mercado Pago no respondió. Intenta de nuevo en un momento." };
    const name = String(data.nickname ?? data.email ?? "Tu cuenta").slice(0, 80);
    return { ok: true, name, currency: CURRENCY_OF_SITE[String(data.site_id)] ?? null, test: token.startsWith("TEST-") };
  } catch {
    return { ok: false, error: "No pudimos hablar con Mercado Pago. Intenta de nuevo en un momento." };
  }
}

export type CheckoutItem = { id: string; title: string; quantity: number; unitPrice: number };

/** The page where the buyer pays an order (Checkout Pro), or null when Mercado Pago did not give one. */
export async function createCheckout(token: string, o: { orderId: string; items: CheckoutItem[]; currency: string; payer: { name: string; email: string | null }; backUrl: string; notifyUrl: string }): Promise<string | null> {
  try {
    const { data } = await call(token, "/checkout/preferences", {
      items: o.items.map((i) => ({ id: i.id, title: i.title.slice(0, 250), quantity: i.quantity, unit_price: i.unitPrice, currency_id: o.currency })),
      external_reference: o.orderId,
      notification_url: o.notifyUrl,
      back_urls: { success: o.backUrl, pending: o.backUrl, failure: o.backUrl },
      auto_return: "approved",
      payer: { name: o.payer.name, ...(o.payer.email ? { email: o.payer.email } : {}) },
    });
    const url = typeof data?.init_point === "string" ? data.init_point : null;
    // Only a page of Mercado Pago: whatever else came back is not somewhere to send a buyer to pay.
    return url && isMercadoPagoUrl(url) ? url : null;
  } catch (err) {
    console.error("[tienda] checkout failed", err instanceof Error ? err.message : err);
    return null;
  }
}

export function isMercadoPagoUrl(url: string): boolean {
  if (process.env.MERCADOPAGO_API_BASE && url.startsWith(process.env.MERCADOPAGO_API_BASE)) return true;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && /(^|\.)(mercadopago|mercadolibre)\.com(\.[a-z]{2})?$/.test(u.hostname);
  } catch {
    return false;
  }
}

export type SellerPayment = { id: string; status: string; reference: string | null; amount: number; currency: string };

function readPayment(p: Record<string, unknown>): SellerPayment {
  return {
    id: String(p.id ?? ""),
    status: typeof p.status === "string" ? p.status : "",
    reference: typeof p.external_reference === "string" ? p.external_reference : null,
    amount: typeof p.transaction_amount === "number" ? p.transaction_amount : 0,
    currency: typeof p.currency_id === "string" ? p.currency_id : "",
  };
}

export async function getPayment(token: string, id: string): Promise<SellerPayment | null> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  const { data } = await call(token, `/v1/payments/${id}`);
  return data ? readPayment(data) : null;
}

/** Every payment made for an order, newest first: does not depend on a notification having arrived. */
export async function findPayments(token: string, orderId: string): Promise<SellerPayment[]> {
  const { data } = await call(token, `/v1/payments/search?external_reference=${encodeURIComponent(orderId)}&sort=date_created&criteria=desc&limit=10`);
  return Array.isArray(data?.results) ? (data.results as Record<string, unknown>[]).map(readPayment) : [];
}
