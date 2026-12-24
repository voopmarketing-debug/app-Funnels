import Link from "next/link";

// Métricas | Anuncios | Comentarios: Redes sociales. The Messenger / Instagram conversations live in Conversaciones.
export function RedesTabs({ businessId, active }: { businessId: string; active: "metricas" | "anuncios" | "comentarios" }) {
  const base = `/dashboard/businesses/${businessId}/redes`;
  const tabs = [
    { key: "metricas", label: "Métricas", href: base },
    { key: "anuncios", label: "Anuncios", href: `${base}/anuncios` },
    { key: "comentarios", label: "Comentarios", href: `${base}/comentarios` },
  ] as const;
  return (
    <nav aria-label="Secciones de redes sociales" className="fl-seg">
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} aria-current={active === t.key ? "page" : undefined} className="fl-seg-item">
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
