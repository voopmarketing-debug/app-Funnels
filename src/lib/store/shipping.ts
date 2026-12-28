import { z } from "zod";

// How a business delivers and what it charges for it.

const price = z.number().int().min(0).max(50_000_000);

export const ShippingSchema = z.object({
  /** flat: one price · zones: by city or area · agree: it is settled afterwards · none: only picked up. */
  mode: z.enum(["flat", "zones", "agree", "none"]).catch("agree"),
  flat: price.catch(0),
  /** Orders from this amount ship free (null: never). */
  freeFrom: price.nullable().catch(null),
  zones: z.array(z.object({ name: z.string().trim().min(1).max(60), price })).max(60).catch([]),
  pickup: z.boolean().catch(false),
  pickupAddress: z.string().trim().max(200).catch(""),
  /** "Enviamos en 2 a 4 días hábiles." */
  note: z.string().trim().max(200).catch(""),
});
export type Shipping = z.infer<typeof ShippingSchema>;

export function readShipping(raw: unknown): Shipping {
  return ShippingSchema.parse(raw && typeof raw === "object" ? raw : {});
}

export const PICKUP = "recoger";

export type ShippingChoice = { value: string; label: string; price: number | null };

/** What the buyer can pick. `price` null: it is agreed afterwards. */
export function shippingChoices(s: Shipping, subtotal: number): ShippingChoice[] {
  const free = s.freeFrom !== null && subtotal >= s.freeFrom;
  const out: ShippingChoice[] = [];
  if (s.mode === "flat") out.push({ value: "envio", label: "Envío a domicilio", price: free ? 0 : s.flat });
  if (s.mode === "zones") s.zones.forEach((z, i) => out.push({ value: `zona-${i}`, label: z.name, price: free ? 0 : z.price }));
  if (s.mode === "agree") out.push({ value: "envio", label: "Envío a domicilio", price: free ? 0 : null });
  if (s.pickup) out.push({ value: PICKUP, label: "Recoger en la tienda", price: 0 });
  // A store with nothing set up yet still sells: the delivery is agreed by WhatsApp.
  return out.length ? out : [{ value: "envio", label: "Envío a domicilio", price: null }];
}

/** How much is missing for free shipping, or null when there is no such thing (or it is already free). */
export function missingForFree(s: Shipping, subtotal: number): number | null {
  if (s.freeFrom === null || s.mode === "none" || subtotal <= 0 || subtotal >= s.freeFrom) return null;
  return s.freeFrom - subtotal;
}
