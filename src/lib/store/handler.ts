import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { overLimit, clientIpFrom, publicFormBlock } from "@/lib/abuseGuard";
import { phoneDigits } from "@/lib/buttonTargets";
import { withSiteTracking, type SiteEvents } from "@/lib/siteTracking";
import { CART_COOKIE, cartLines, priceCart, putLine, readCart, writeCart, type CartLine } from "./cart";
import { categorySlug, storeCategories } from "./categories";
import { readStoreContent, type StoreContent } from "./content";
import { createCheckout } from "./mercadopago";
import { itemName, orderItems, placeOrder, refreshPayment, sellerToken } from "./orders";
import { buyable, readOptions, readVariants, storeCurrency, unitsLeft, validChoice, type StoreProduct } from "./product";
import * as pages from "./render";
import { PICKUP, readShipping, shippingChoices } from "./shipping";
import { sampleProducts } from "./templates";

// Serves every page of an online store: from /sitio/<slug>/… and from the client's own domain (proxy.ts).

export type StoreSite = {
  id: string;
  businessId: string;
  slug: string;
  content: unknown;
  whatsappNumber: string;
  metaPixelId: string | null;
  googleTagId: string | null;
  business: { name: string };
};

export type StoreRequest = {
  /** "/sitio/<slug>", or "" on the client's own domain. */
  base: string;
  /** What comes after the base, without the first slash: "", "producto/<id>", "carrito"… */
  path: string;
  headers: Record<string, string>;
  /** Only a member of the business sees it (?preview=1, or a draft). */
  preview: boolean;
  owner: boolean;
  /** The editor's unsaved texts and colours (it sends them by POST), and the marks to edit by touching. */
  draft?: StoreContent;
  edit?: boolean;
};

const assets = () => (process.env.NODE_ENV === "production" ? `https://${process.env.APP_HOST ?? "agente.funnelslabs.app"}` : "");

export async function storeProducts(businessId: string): Promise<StoreProduct[]> {
  const rows = await prisma.product.findMany({ where: { businessId, active: true }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] });
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    currency: p.currency,
    category: p.category,
    badge: p.badge,
    images: [p.imageUrl, ...p.galleryUrls].filter((x): x is string => !!x),
    options: readOptions(p.options),
    variants: readVariants(p.variants),
    trackStock: p.trackStock,
    stock: p.stock,
    isService: p.kind === "SERVICE",
  }));
}

/** Null: that path is not one of a store. */
export async function serveStore(req: NextRequest, site: StoreSite, o: StoreRequest): Promise<NextResponse | null> {
  const content = o.draft ?? readStoreContent(site.content);
  const plain = (text: string, status: number) => new NextResponse(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", ...o.headers } });
  if (!content) return plain("Esta tienda necesita actualizarse: pide a su dueño que la abra en su panel.", 200);

  const [catalog, settings] = await Promise.all([storeProducts(site.businessId), prisma.storeSettings.findUnique({ where: { businessId: site.businessId } })]);
  // Examples are only for the owner: a visitor never sees something that is not for sale.
  const samples = catalog.length === 0 && o.owner;
  const products = samples ? sampleProducts(content.template) : catalog;
  const currency = storeCurrency(products);
  const shipping = readShipping(settings?.shipping);
  const online = !!settings?.mpAccessToken && settings.mpCurrency === currency;
  const cart = priceCart(readCart(req.cookies.get(CART_COOKIE)?.value), samples ? [] : products, currency);
  const v: pages.StoreView = {
    content,
    businessName: site.business.name,
    base: o.base,
    products,
    currency,
    shipping,
    pay: { online, delivery: !!settings?.cashOnDelivery, transfer: !!settings?.transfer, transferInfo: settings?.transferInfo ?? "" },
    cartCount: cart.count,
    whatsapp: /\d{8}/.test(site.whatsappNumber.replace(/\D/g, "")),
    preview: o.preview,
    edit: o.edit,
    samples,
    assets: assets(),
  };
  const send = (html: string, status = 200, events: SiteEvents = {}) => {
    const t = withSiteTracking(html, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...o.headers }, site, { preview: o.preview || o.owner, events });
    return new NextResponse(t.html, { status, headers: t.headers });
  };
  const go = (path: string, query: Record<string, string> = {}) => NextResponse.redirect(new URL(pages.storeUrl(v, path, query), req.url), { status: 303, headers: { "Cache-Control": "no-store" } });
  const saveCart = (res: NextResponse, lines: CartLine[]) => {
    res.cookies.set({ name: CART_COOKIE, value: writeCart(lines), path: o.base || "/", maxAge: lines.length ? 60 * 60 * 24 * 30 : 0, sameSite: "lax", httpOnly: true, secure: req.nextUrl.protocol === "https:" });
    return res;
  };
  const [page, id, action, ...rest] = o.path.split("/").filter(Boolean).map(decode);
  if (rest.length) return null;
  const get = o.edit || req.method === "GET" || req.method === "HEAD";
  const post = !o.edit && req.method === "POST";

  if (!page && get) {
    if (!o.preview && !o.owner) await prisma.websiteEvent.create({ data: { websiteId: site.id, type: "view" } }).catch((err) => console.error("[tienda] view not logged", err));
    return send(pages.renderHome(v));
  }

  if (page === "productos" && !id && get) return send(pages.renderList(v, { query: req.nextUrl.searchParams.get("q") ?? undefined }));

  if (page === "categoria" && id && !action && get) {
    const category = storeCategories(products).find((c) => c.slug === categorySlug(id));
    return category ? send(pages.renderList(v, { category })) : send(pages.renderMissing(v, "Esa categoría ya no existe."), 404);
  }

  if (page === "producto" && id && !action && get) {
    const p = products.find((x) => x.id === id);
    return p ? send(pages.renderProduct(v, p)) : send(pages.renderMissing(v, "Ese producto ya no está en la tienda."), 404);
  }

  if (page === "politicas" && !id && get) return send(pages.renderPolicies(v));

  if (page === "carrito" && !id) {
    if (get) {
      const res = send(pages.renderCart(v, cart, { added: req.nextUrl.searchParams.get("agregado") === "1" }));
      // What is no longer sold leaves the cart after telling the buyer once.
      return cart.notes.length ? saveCart(res, cartLines(cart)) : res;
    }
    if (!post) return null;
    const form = await req.formData();
    const product = products.find((x) => x.id === String(form.get("p") ?? ""));
    if (!product || samples) return go("/carrito");
    const chosen = product.options.map((_, i) => String(form.get(`o${i}`) ?? "").slice(0, 30));
    const qty = Math.min(999, Math.max(0, Math.floor(Number(form.get("q") ?? 1)) || 0));
    const lines = cartLines(cart);
    if (form.get("op") === "set") return saveCart(go("/carrito"), putLine(lines, product.id, chosen, qty));
    const choice = validChoice(product.options, chosen);
    if (!choice) return send(pages.renderProduct(v, product, { error: `Elige ${product.options.map((x) => x.name.toLowerCase()).join(" y ")}.` }), 422);
    if (!buyable(product, currency) || unitsLeft(product, choice) < 1) return send(pages.renderProduct(v, product, { error: "Esa opción se agotó. Prueba con otra." }), 409);
    return saveCart(go("/carrito", { agregado: "1" }), putLine(lines, product.id, choice, Math.max(1, qty), true));
  }

  if (page === "comprar" && !id) {
    if (cart.items.length === 0) return go("/carrito");
    if (get) return send(pages.renderCheckout(v, cart, { formKey: randomUUID() }), 200, { checkout: true });
    if (!post) return null;
    return checkout(req, site, v, cart, { send, go, saveCart });
  }

  if (page === "pedido" && id && get) {
    if (!/^[\w-]{20,60}$/.test(id)) return send(pages.renderMissing(v, "No encontramos ese pedido."), 404);
    let order = await prisma.order.findUnique({ where: { token: id } });
    if (!order || order.websiteId !== site.id) return send(pages.renderMissing(v, "No encontramos ese pedido."), 404);
    const pending = order.method === "online" && order.payment === "PENDING";
    // Asked here too, not only when Mercado Pago notifies: the buyer sees the truth as soon as they are back.
    if (pending && !(await overLimit(`pedido:${order.id}`, 60, 60 * 60 * 1000))) {
      order = await refreshPayment(order).catch((err) => {
        console.error("[tienda] payment check failed", err);
        return order!;
      });
    }
    if (action === "pagar") {
      if (order.method !== "online" || order.payment !== "PENDING" || order.status === "CANCELLED") return go(`/pedido/${id}`);
      return send(pages.renderGoPay(v, await payUrl(site, o.base, order), pages.storeUrl(v, `/pedido/${id}`)));
    }
    if (action) return null;
    const { items, ...rest } = order;
    return send(pages.renderOrder(v, { ...rest, items: orderItems(items) }), 200, order.payment === "PAID" ? { purchase: { id: order.id, value: order.total, currency: order.currency } } : {});
  }

  return get ? send(pages.renderMissing(v), 404) : null;
}

function decode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

async function payUrl(site: StoreSite, base: string, order: NonNullable<Awaited<ReturnType<typeof prisma.order.findUnique>>>): Promise<string | null> {
  const token = await sellerToken(site.businessId);
  if (!token) return null;
  const host = process.env.APP_HOST ?? "agente.funnelslabs.app";
  const own = base === "" ? await prisma.website.findUnique({ where: { id: site.id }, select: { customDomain: true } }) : null;
  const home = own?.customDomain ? `https://${own.customDomain}` : `https://${host}/sitio/${site.slug}`;
  return createCheckout(token, {
    orderId: order.id,
    items: [
      ...orderItems(order.items).map((i) => ({ id: i.id, title: itemName(i), quantity: i.qty, unitPrice: i.price })),
      ...(order.shipping > 0 ? [{ id: "envio", title: "Envío", quantity: 1, unitPrice: order.shipping }] : []),
    ],
    currency: order.currency,
    payer: { name: order.name, email: order.email },
    backUrl: `${home}/pedido/${order.token}`,
    notifyUrl: `https://${host}/api/webhooks/tienda/${order.id}?source_news=webhooks`,
  });
}

type Tools = {
  send: (html: string, status?: number, events?: SiteEvents) => NextResponse;
  go: (path: string, query?: Record<string, string>) => NextResponse;
  saveCart: (res: NextResponse, lines: CartLine[]) => NextResponse;
};

async function checkout(req: NextRequest, site: StoreSite, v: pages.StoreView, cart: ReturnType<typeof priceCart>, t: Tools): Promise<NextResponse> {
  const form = await req.formData();
  const text = (k: string, max: number) => String(form.get(k) ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const values: pages.CheckoutValues = {
    name: text("name", 100),
    phone: text("phone", 25),
    email: text("email", 120),
    address: text("address", 160),
    city: text("city", 80),
    notes: text("notes", 300),
    ship: text("ship", 20),
    method: text("method", 12),
  };
  const sent = text("k", 40);
  const formKey = /^[0-9a-f-]{36}$/.test(sent) ? sent : randomUUID();
  const again = (error: string, status = 422) => t.send(pages.renderCheckout(v, cart, { formKey, values, error }), status);

  if (v.preview) return again("Esta es una vista previa: no se crean pedidos.");
  const block = await publicFormBlock(form, req.headers, site.id, "order");
  if (block === "bot") return t.go("");
  if (block === "limited") {
    console.warn("[tienda] too many orders from", clientIpFrom(req.headers).slice(0, 7));
    return again("Recibimos muchos pedidos seguidos desde tu conexión. Espera un rato o escríbenos por WhatsApp.", 429);
  }

  if (cart.notes.length) return again(cart.notes.join(" "), 409);
  if ((values.name ?? "").length < 3) return again("Escribe tu nombre y apellido.");
  const phone = phoneDigits(values.phone ?? "");
  if (!phone) return again("Revisa tu celular: debe tener 10 dígitos.");
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email)) return again("Revisa tu correo: parece incompleto.");
  const ship = shippingChoices(v.shipping, cart.subtotal).find((s) => s.value === values.ship);
  if (!ship) return again("Elige cómo quieres recibir tu pedido.");
  const pickup = ship.value === PICKUP;
  if (!pickup && (values.address ?? "").length < 5) return again("Escribe la dirección completa.");
  if (!pickup && (values.city ?? "").length < 2) return again("Escribe tu ciudad.");
  const offered = [v.pay.online && "online", v.pay.delivery && "delivery", v.pay.transfer && "transfer"].filter(Boolean);
  const method = (offered.length === 0 ? "transfer" : values.method) as "online" | "delivery" | "transfer";
  if (offered.length && !offered.includes(method)) return again("Elige cómo quieres pagar.");
  if (form.get("acepto") !== "1") return again("Marca que aceptas el uso de tus datos para poder entregarte el pedido.");

  const placed = await placeOrder(site, cart, v.currency, {
    formKey,
    method,
    name: values.name!,
    phone,
    email: values.email || null,
    address: pickup ? null : values.address!,
    city: pickup ? null : values.city!,
    zone: ship.value.startsWith("zona-") ? ship.label : null,
    notes: values.notes || null,
    shipping: ship.price,
  });
  if (!placed.ok) return again(placed.error, 409);
  const { order } = placed;
  // The order has everything from here on, and its page lets them pay later.
  return t.saveCart(t.go(method === "online" ? `/pedido/${order.token}/pagar` : `/pedido/${order.token}`), []);
}
