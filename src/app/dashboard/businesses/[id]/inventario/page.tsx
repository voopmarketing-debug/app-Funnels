import "../productos/productos.css";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { daysOfStockLeft } from "@/lib/inventory";
import { PageHead } from "@/app/dashboard/PageHead";
import { CatalogTabs } from "../productos/CatalogTabs";
import { InventoryList, type InventoryRow } from "./InventoryList";

function thirtyDaysAgo(): Date {
  return new Date(Date.now() - 30 * 86_400_000);
}

export default async function InventoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) return null;
  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
    select: { id: true },
  });
  if (!membership) notFound();

  const [products, sold] = await Promise.all([
    // Services don't run out, so they never show up here.
    prisma.product.findMany({
      where: { businessId: id, kind: "PRODUCT" },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true, name: true, category: true, imageUrl: true, active: true, trackStock: true, stock: true, lowStockAt: true },
    }),
    prisma.sale.groupBy({
      by: ["productId"],
      where: { businessId: id, productId: { not: null }, closedAt: { gte: thirtyDaysAgo() } },
      _sum: { quantity: true },
    }),
  ]);
  const soldById = new Map(sold.map((s) => [s.productId, s._sum.quantity ?? 0]));

  const rows: InventoryRow[] = products.map((p) => {
    const sold30 = soldById.get(p.id) ?? 0;
    return { ...p, sold30, daysLeft: p.trackStock ? daysOfStockLeft(p.stock, sold30) : null };
  });
  const tracked = rows.filter((r) => r.trackStock);
  const soldOut = tracked.filter((r) => r.stock <= 0).length;
  const low = tracked.filter((r) => r.stock > 0 && r.stock <= r.lowStockAt).length;
  const units = tracked.reduce((sum, r) => sum + r.stock, 0);

  return (
    <div className="pn-pagina">
      <PageHead title="Productos y servicios">
        <CatalogTabs businessId={id} active="inventario" />
      </PageHead>

      {tracked.length > 0 && (
        <section className="pn-rejilla" aria-label="Resumen del inventario">
          <Tile label="Unidades disponibles" value={units} hint="sumando todos" tone="lima" />
          <Tile label="Con inventario" value={tracked.length} hint={`de ${rows.length} productos`} tone="gris" />
          <Tile label="Por agotarse" value={low} hint="llegaron a tu aviso" tone={low ? "coral" : undefined} />
          <Tile label="Agotados" value={soldOut} hint="tu agente no los ofrece" tone={soldOut ? "coral" : undefined} />
        </section>
      )}

      <InventoryList businessId={id} rows={rows} />
    </div>
  );
}

function Tile({ label, value, hint, tone }: { label: string; value: number; hint: string; tone?: "lima" | "gris" | "coral" }) {
  return (
    <div className={`pn-card pn-dato ${tone ? `pn-${tone}` : ""}`}>
      <p className="pn-dato-t">{label}</p>
      <p className="pn-dato-n">{value.toLocaleString("es-CO")}</p>
      <p className="pn-dato-p">{hint}</p>
    </div>
  );
}
