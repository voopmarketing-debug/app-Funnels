import { describe, expect, it } from "vitest";
import { cartLines, priceCart, putLine, readCart, writeCart } from "./cart";
import { StoreContentSchema, readStoreContent } from "./content";
import { isMercadoPagoUrl, looksLikeToken } from "./mercadopago";
import { buyable, combinations, matchVariants, soldOut, storeCurrency, takeFromVariants, unitsLeft, validChoice, type StoreProduct } from "./product";
import { renderCart, renderHome, renderProduct, type StoreView } from "./render";
import { missingForFree, readShipping, shippingChoices } from "./shipping";
import { STORE_TEMPLATES, buildStoreContent, sampleProducts } from "./templates";

const shirt: StoreProduct = {
  id: "p1",
  name: "Camiseta",
  description: "",
  price: 50000,
  compareAtPrice: null,
  currency: "COP",
  category: null,
  badge: null,
  images: [],
  options: [{ name: "Talla", values: ["S", "M"] }],
  variants: [
    { values: ["S"], stock: 0 },
    { values: ["M"], stock: 3 },
  ],
  trackStock: true,
  stock: 3,
  isService: false,
};
const mug: StoreProduct = { ...shirt, id: "p2", name: "Pocillo", price: 20000, options: [], variants: [], trackStock: false, stock: 0 };

describe("products with options", () => {
  it("lists every combination and keeps the units of the ones that stay", () => {
    expect(combinations([{ name: "Talla", values: ["S", "M"] }, { name: "Color", values: ["Rojo", "Azul"] }])).toHaveLength(4);
    expect(matchVariants([{ name: "Talla", values: ["M", "L"] }], shirt.variants)).toEqual([
      { values: ["M"], stock: 3 },
      { values: ["L"], stock: 0 },
    ]);
  });
  it("knows what is left of each one", () => {
    expect(unitsLeft(shirt, ["S"])).toBe(0);
    expect(unitsLeft(shirt, ["M"])).toBe(3);
    // Sold by hand: only the total went down.
    expect(unitsLeft({ ...shirt, stock: 1 }, ["M"])).toBe(1);
    expect(unitsLeft(mug)).toBe(50);
    expect(soldOut({ ...shirt, variants: shirt.variants.map((v) => ({ ...v, stock: 0 })) })).toBe(true);
    expect(takeFromVariants(shirt.variants, ["M"], 5)[1].stock).toBe(0);
  });
  it("only sells things with a price, in the currency of the store", () => {
    expect(validChoice(shirt.options, ["XL"])).toBeNull();
    expect(buyable({ ...mug, price: null }, "COP")).toBe(false);
    expect(buyable({ ...mug, currency: "USD" }, "COP")).toBe(false);
    expect(buyable({ ...mug, isService: true }, "COP")).toBe(false);
    expect(storeCurrency([{ currency: "USD" }, { currency: "COP" }, { currency: "COP" }])).toBe("COP");
  });
});

describe("cart", () => {
  it("survives its cookie and ignores a broken one", () => {
    const lines = putLine(putLine([], "p1", ["M"], 1), "p1", ["M"], 1, true);
    expect(readCart(writeCart(lines))).toEqual([{ p: "p1", v: ["M"], q: 2 }]);
    expect(readCart("%%%")).toEqual([]);
    expect(readCart(Buffer.from('[["p1",-3,"M"],["../x",1],["p1",1.5]]').toString("base64url"))).toEqual([]);
  });
  it("takes prices from the catalog, never more than there is, and says what changed", () => {
    const cart = priceCart([{ p: "p1", v: ["M"], q: 9 }, { p: "p1", v: ["S"], q: 1 }, { p: "p2", v: [], q: 2 }, { p: "gone", v: [], q: 1 }], [shirt, mug], "COP");
    expect(cart.subtotal).toBe(3 * 50000 + 2 * 20000);
    expect(cart.notes).toHaveLength(3);
    expect(cartLines(cart)).toHaveLength(2);
  });
});

describe("shipping", () => {
  const zones = readShipping({ mode: "zones", zones: [{ name: "Bogotá", price: 9000 }], freeFrom: 100000, pickup: true });
  it("charges by zone, and nothing from the free amount", () => {
    expect(shippingChoices(zones, 50000).map((c) => c.price)).toEqual([9000, 0]);
    expect(shippingChoices(zones, 100000)[0].price).toBe(0);
    expect(missingForFree(zones, 60000)).toBe(40000);
    expect(missingForFree(zones, 100000)).toBeNull();
  });
  it("still sells before the owner sets it up: the delivery is agreed", () => {
    expect(shippingChoices(readShipping(null), 1000)).toEqual([{ value: "envio", label: "Envío a domicilio", price: null }]);
  });
});

describe("Mercado Pago", () => {
  it("only sends buyers to a page of Mercado Pago", () => {
    expect(isMercadoPagoUrl("https://www.mercadopago.com.co/checkout/v1/redirect?pref_id=1")).toBe(true);
    for (const bad of ["http://www.mercadopago.com.co/x", "https://mercadopago.com.co.malo.com/x", "https://malomercadopago.com/x", "javascript:alert(1)"]) expect(isMercadoPagoUrl(bad)).toBe(false);
    expect(looksLikeToken("APP_USR-1234567890123456-010101-abcdef")).toBe(true);
    expect(looksLikeToken("mi clave")).toBe(false);
  });
});

describe("store pages", () => {
  const view = (content = buildStoreContent(STORE_TEMPLATES[0], { name: "Mi negocio" })): StoreView => ({
    content,
    businessName: "Mi negocio",
    base: "/sitio/x",
    products: [shirt, mug],
    currency: "COP",
    shipping: readShipping({}),
    pay: { online: true, delivery: false, transfer: false, transferInfo: "" },
    cartCount: 0,
    whatsapp: true,
    assets: "",
  });
  it("every template is a valid store with six example products", () => {
    for (const t of STORE_TEMPLATES) {
      const c = buildStoreContent(t, { name: "Mi negocio" });
      expect(StoreContentSchema.parse(c)).toEqual(c);
      expect(sampleProducts(t.id)).toHaveLength(6);
      expect(renderHome(view(c))).toContain(c.hero.title.split(" ")[0]);
    }
  });
  it("never lets a text of the owner or of a product become code", () => {
    const evil = '<img src=x onerror=alert(1)>"';
    const c = buildStoreContent(STORE_TEMPLATES[0], { name: "x" });
    const v = { ...view({ ...c, name: evil, hero: { ...c.hero, title: evil, text: evil }, footer: evil }), products: [{ ...shirt, name: evil, description: evil, category: evil }] };
    for (const html of [renderHome(v), renderProduct(v, v.products[0]), renderCart(v, priceCart([{ p: "p1", v: ["M"], q: 1 }], v.products, "COP"))]) expect(html).not.toContain("<img src=x");
  });
  it("does not take a picture or a colour from anywhere", () => {
    const c = buildStoreContent(STORE_TEMPLATES[0], { name: "x" });
    const read = readStoreContent({ ...c, logo: "javascript:alert(1)", look: { ...c.look, primary: "red;}</style>" } });
    expect(read?.logo).toBeNull();
    expect(read?.look.primary).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
