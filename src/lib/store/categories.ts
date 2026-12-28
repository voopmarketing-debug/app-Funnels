import type { StoreProduct } from "./product";

export function categorySlug(name: string | null): string {
  return (name ?? "otros").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "otros";
}

/** The kinds of product of a store, in catalog order, with a picture of one of them. */
export function storeCategories(products: StoreProduct[]): { name: string; slug: string; image: string | null }[] {
  const seen = new Map<string, { name: string; slug: string; image: string | null }>();
  for (const p of products) {
    const slug = categorySlug(p.category);
    const c = seen.get(slug);
    if (!c) seen.set(slug, { name: p.category ?? "Otros", slug, image: p.images[0] ?? null });
    else if (!c.image) c.image = p.images[0] ?? null;
  }
  return [...seen.values()];
}
