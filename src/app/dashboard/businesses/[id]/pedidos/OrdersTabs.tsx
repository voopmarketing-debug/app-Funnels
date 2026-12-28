import Link from "next/link";

export function OrdersTabs({ businessId, active }: { businessId: string; active: "pedidos" | "cobros" }) {
  const base = `/dashboard/businesses/${businessId}/pedidos`;
  return (
    <nav className="fl-seg" aria-label="Qué ver">
      <Link href={base} className="fl-seg-item" aria-current={active === "pedidos" ? "page" : undefined}>
        Pedidos
      </Link>
      <Link href={`${base}?ver=cobros`} className="fl-seg-item" aria-current={active === "cobros" ? "page" : undefined}>
        Cobros y envíos
      </Link>
    </nav>
  );
}
