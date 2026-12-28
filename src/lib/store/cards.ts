import type { TemplateCard } from "@/lib/nicheTemplates";
import { STORE_TEMPLATES, storeTemplate, type StoreTemplate } from "./templates";

// The stores in the wall of "Sitio web", next to the pages of the other kinds of business.

export const STORES = { id: "tiendas", name: "Tiendas en línea", short: "Tiendas" };

const PREFIX = "tienda-";

/** The store a card of the wall stands for. */
export function storeOfCard(cardId: string): StoreTemplate | undefined {
  return cardId.startsWith(PREFIX) ? storeTemplate(cardId.slice(PREFIX.length)) : undefined;
}

export function listStoreCards(): TemplateCard[] {
  return STORE_TEMPLATES.map((t, i) => ({
    id: PREFIX + t.id,
    nicheId: STORES.id,
    nicheName: STORES.name,
    nicheShort: t.niche,
    emoji: "🛍️",
    number: i + 1,
    name: t.name,
    strategy: `Tienda de ${t.niche.toLowerCase()}: carrito, pago en línea y pedidos en tu panel.`,
    shape: [],
    style: "tienda",
    dark: false,
    colors: { primary: t.look.primary, bg: t.look.bg, surface: t.look.surface, text: t.look.text },
    headingFont: t.look.headingFont,
    heroVariant: "split",
    heroForm: false,
    eyebrow: t.niche,
    heading: t.hero.title,
    highlight: "",
    cta: t.hero.cta,
  }));
}
