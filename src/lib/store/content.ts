import { z } from "zod";
import { FONT_OPTIONS } from "@/lib/websiteContent";

// What the owner writes and chooses for a store page (Website.pageType "store"). The products, prices and stock are
// never here: they are the catalog's. What a business charges for shipping and how it gets paid is in StoreSettings.

const line = (max: number) => z.string().trim().max(max).catch("");
const hex = (d: string) => z.string().regex(/^#[0-9a-fA-F]{6}$/).catch(d);
const image = z
  .string()
  .max(600)
  .regex(/^(https:\/\/[^\s"'<>()\\]+|\/tienda\/[a-z0-9-]+\.webp)$/)
  .nullable()
  .catch(null);
const font = z.enum(FONT_OPTIONS).catch("Inter");

export const HERO_STYLES = ["foto", "mitad", "marco", "letras"] as const;
export const CARD_STYLES = ["limpia", "caja", "tono"] as const;
export const BENEFIT_ICONS = ["envio", "pago", "chat", "cambio", "sello", "hoja"] as const;

export const StoreLookSchema = z.object({
  primary: hex("#161412"),
  bg: hex("#ffffff"),
  surface: hex("#f1efec"),
  text: hex("#161412"),
  headingFont: font,
  bodyFont: font,
  radius: z.number().int().min(0).max(32).catch(12),
  hero: z.enum(HERO_STYLES).catch("foto"),
  card: z.enum(CARD_STYLES).catch("limpia"),
});

export const StoreContentSchema = z.object({
  store: z.literal(1),
  template: z.string().max(40).catch(""),
  look: StoreLookSchema,
  name: line(60),
  logo: image,
  announcement: line(120),
  hero: z.object({ kicker: line(50), title: line(90), text: line(240), cta: line(30), image }),
  categories: z.object({ show: z.boolean().catch(true), title: line(60) }),
  products: z.object({ title: line(60), text: line(160) }),
  benefits: z.array(z.object({ icon: z.enum(BENEFIT_ICONS).catch("sello"), title: line(40), text: line(120) })).max(4).catch([]),
  story: z.object({ show: z.boolean().catch(true), title: line(90), text: line(700), image }),
  faq: z.array(z.object({ q: line(120), a: line(600) })).max(12).catch([]),
  footer: line(240),
  instagram: z.string().trim().transform((s) => s.replace(/^.*instagram\.com\//i, "").replace(/^@/, "").replace(/[^\w.].*$/, "")).pipe(z.string().max(40)).catch(""),
  policies: z.object({ shipping: line(3000), returns: line(3000), privacy: line(3000) }),
});
export type StoreContent = z.infer<typeof StoreContentSchema>;
export type StoreLook = z.infer<typeof StoreLookSchema>;

export function readStoreContent(raw: unknown): StoreContent | null {
  const parsed = StoreContentSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
