import { z } from "zod";

// What a buyer chooses of a product (size, colour…) and how many are left of each combination.

export const MAX_OPTIONS = 3;
export const MAX_VALUES = 20;
export const MAX_COMBINATIONS = 100;

const word = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/\s+/g, " ").trim().slice(0, max))
    .refine((s) => s.length > 0);

export const OptionsSchema = z.array(z.object({ name: word(24), values: z.array(word(30)).min(1).max(MAX_VALUES) })).max(MAX_OPTIONS);
export const VariantsSchema = z.array(z.object({ values: z.array(z.string().max(30)).max(MAX_OPTIONS), stock: z.number().int().min(0).max(1_000_000) })).max(MAX_COMBINATIONS);

export type ProductOption = { name: string; values: string[] };
export type ProductVariant = { values: string[]; stock: number };

export type StoreProduct = {
  id: string;
  name: string;
  description: string;
  price: number | null;
  compareAtPrice: number | null;
  currency: string;
  category: string | null;
  badge: string | null;
  images: string[];
  options: ProductOption[];
  variants: ProductVariant[];
  trackStock: boolean;
  stock: number;
  isService: boolean;
};

export function readOptions(raw: unknown): ProductOption[] {
  const parsed = OptionsSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

export function readVariants(raw: unknown): ProductVariant[] {
  const parsed = VariantsSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Every combination of the options, in the order they are shown. */
export function combinations(options: ProductOption[]): string[][] {
  return options.reduce<string[][]>((all, o) => all.flatMap((c) => o.values.map((v) => [...c, v])), [[]]).filter((c) => c.length > 0);
}

/** The units of each combination after the options changed: the ones that stay keep theirs. */
export function matchVariants(options: ProductOption[], current: ProductVariant[]): ProductVariant[] {
  return combinations(options)
    .slice(0, MAX_COMBINATIONS)
    .map((values) => ({ values, stock: current.find((v) => same(v.values, values))?.stock ?? 0 }));
}

/** The choice as the catalog has it, or null when something is missing or does not exist. */
export function validChoice(options: ProductOption[], chosen: string[]): string[] | null {
  if (chosen.length !== options.length) return null;
  return options.every((o, i) => o.values.includes(chosen[i])) ? chosen : null;
}

/** Most of one thing in one order when the product does not track its inventory. */
export const MAX_QTY = 50;

/** How many can still be bought (of that combination, when one is given). */
export function unitsLeft(p: Pick<StoreProduct, "trackStock" | "stock" | "variants" | "options">, chosen?: string[]): number {
  if (!p.trackStock) return MAX_QTY;
  const total = Math.max(0, p.stock);
  if (!chosen || p.options.length === 0 || p.variants.length === 0) return Math.min(MAX_QTY, total);
  const v = p.variants.find((x) => same(x.values, chosen));
  // A sale recorded by hand only lowers the total: the smaller of the two is what is really there.
  return Math.min(MAX_QTY, total, v?.stock ?? 0);
}

export function soldOut(p: StoreProduct): boolean {
  if (!p.trackStock) return false;
  if (p.stock <= 0) return true;
  return p.options.length > 0 && p.variants.length > 0 && p.variants.every((v) => v.stock <= 0);
}

/** Can go in the cart: has a price and is something that is delivered. */
export function buyable(p: StoreProduct, currency: string): boolean {
  return !p.isService && p.price !== null && p.price > 0 && p.currency === currency;
}

/** The variants after some units of one combination left (or came back, with a negative number). */
export function takeFromVariants(variants: ProductVariant[], chosen: string[], units: number): ProductVariant[] {
  return variants.map((v) => (same(v.values, chosen) ? { ...v, stock: Math.max(0, v.stock - units) } : v));
}

/** The currency most of the catalog is in: a store sells in one. */
export function storeCurrency(products: { currency: string }[]): string {
  const n = new Map<string, number>();
  for (const p of products) n.set(p.currency, (n.get(p.currency) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "COP";
}
