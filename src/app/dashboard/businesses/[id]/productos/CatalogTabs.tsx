import Link from "next/link";

/** Catálogo | Inventario: the two halves of the same thing. */
export function CatalogTabs({ businessId, active }: { businessId: string; active: "catalogo" | "inventario" }) {
  const base = `/dashboard/businesses/${businessId}`;
  return (
    <nav className="fl-seg" aria-label="Qué ver">
      <Link href={`${base}/productos`} className="fl-seg-item" aria-current={active === "catalogo" ? "page" : undefined}>
        Catálogo
      </Link>
      <Link href={`${base}/inventario`} className="fl-seg-item" aria-current={active === "inventario" ? "page" : undefined}>
        Inventario
      </Link>
    </nav>
  );
}
