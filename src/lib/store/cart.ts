import { buyable, soldOut, unitsLeft, validChoice, type StoreProduct } from "./product";

// The cart lives in a cookie of the store: only what was chosen and how many. Names and prices are always the
// catalog's, read again on every page and once more when the order is made.

export type CartLine = { p: string; v: string[]; q: number };

export const MAX_LINES = 25;
export const CART_COOKIE = "fl_carrito";

const same = (a: CartLine, p: string, v: string[]) => a.p === p && a.v.length === v.length && a.v.every((x, i) => x === v[i]);

export function readCart(cookie: string | undefined): CartLine[] {
  if (!cookie || cookie.length > 3800) return [];
  try {
    const raw = JSON.parse(Buffer.from(cookie, "base64url").toString("utf8")) as unknown;
    if (!Array.isArray(raw)) return [];
    const out: CartLine[] = [];
    for (const x of raw.slice(0, MAX_LINES)) {
      if (!Array.isArray(x)) continue;
      const [p, q, ...v] = x as unknown[];
      if (typeof p !== "string" || !/^[\w:-]{1,60}$/.test(p) || typeof q !== "number" || !Number.isInteger(q) || q < 1) continue;
      if (!v.every((s) => typeof s === "string" && s.length <= 30)) continue;
      out.push({ p, v: v as string[], q });
    }
    return out;
  } catch {
    return [];
  }
}

export function writeCart(lines: CartLine[]): string {
  return Buffer.from(JSON.stringify(lines.slice(0, MAX_LINES).map((l) => [l.p, l.q, ...l.v])), "utf8").toString("base64url");
}

/** Sets how many of something there are (`add`: on top of the ones already there). Zero takes it out. */
export function putLine(lines: CartLine[], p: string, v: string[], q: number, add = false): CartLine[] {
  const at = lines.findIndex((l) => same(l, p, v));
  const now = at < 0 ? 0 : lines[at].q;
  const next = Math.max(0, Math.floor(add ? now + q : q));
  if (next === 0) return lines.filter((_, i) => i !== at);
  if (at < 0) return lines.length >= MAX_LINES ? lines : [...lines, { p, v, q: next }];
  return lines.map((l, i) => (i === at ? { ...l, q: next } : l));
}

export type CartItem = { product: StoreProduct; choice: string[]; qty: number; max: number; price: number; amount: number };
export type Cart = { items: CartItem[]; subtotal: number; count: number; /** Things that changed since they were added, to tell the buyer. */ notes: string[] };

/** The cart against today's catalog: what is no longer sold goes out and no line asks for more than there is. */
export function priceCart(lines: CartLine[], products: StoreProduct[], currency: string): Cart {
  const byId = new Map(products.map((p) => [p.id, p]));
  const items: CartItem[] = [];
  const notes: string[] = [];
  const used = new Map<string, number>();
  for (const l of lines) {
    const product = byId.get(l.p);
    if (!product || !buyable(product, currency)) {
      notes.push(product ? `«${product.name}» ya no se puede comprar aquí.` : "Quitamos un producto que ya no está en la tienda.");
      continue;
    }
    const choice = validChoice(product.options, l.v);
    const what = l.v.length ? `${product.name} (${l.v.join(", ")})` : product.name;
    if (!choice) {
      notes.push(`«${what}» ya no está disponible.`);
      continue;
    }
    // Several lines of one product share its inventory.
    const left = soldOut(product) ? 0 : Math.min(unitsLeft(product, choice), product.trackStock ? Math.max(0, product.stock - (used.get(product.id) ?? 0)) : Infinity);
    if (left <= 0) {
      notes.push(`«${what}» se agotó.`);
      continue;
    }
    const qty = Math.min(l.q, left);
    if (qty < l.q) notes.push(`De «${what}» solo ${qty === 1 ? "queda 1 unidad" : `quedan ${qty} unidades`}.`);
    used.set(product.id, (used.get(product.id) ?? 0) + qty);
    const price = product.price as number;
    items.push({ product, choice, qty, max: left, price, amount: price * qty });
  }
  return { items, subtotal: items.reduce((n, i) => n + i.amount, 0), count: items.reduce((n, i) => n + i.qty, 0), notes };
}

export function cartLines(cart: Cart): CartLine[] {
  return cart.items.map((i) => ({ p: i.product.id, v: i.choice, q: i.qty }));
}
