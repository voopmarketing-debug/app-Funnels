import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { MAX_CATALOG_PRODUCTS } from "@/lib/inventory";
import { asCurrency } from "@/lib/currency";
import { readOptions, readVariants } from "@/lib/store/product";
import { ProductManager, type ManagedProduct } from "./ProductManager";

export default async function ProductsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) return null;
  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
    select: { id: true },
  });
  if (!membership) notFound();

  const products = await prisma.product.findMany({
    where: { businessId: id },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
  const items: ManagedProduct[] = products.map((p) => ({
    id: p.id,
    kind: p.kind,
    name: p.name,
    description: p.description,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    currency: asCurrency(p.currency),
    category: p.category,
    badge: p.badge,
    imageUrl: p.imageUrl,
    galleryUrls: p.galleryUrls,
    active: p.active,
    trackStock: p.trackStock,
    stock: p.stock,
    lowStockAt: p.lowStockAt,
    options: readOptions(p.options),
    variants: readVariants(p.variants),
  }));

  return <ProductManager businessId={id} products={items} maxProducts={MAX_CATALOG_PRODUCTS} />;
}
