import Link from "next/link";
import { MessageIcon } from "../analytics/StatIcons";
import { TargetIcon, TrendIcon } from "./icons";

// Métricas | Anuncios | Comentarios: Redes sociales. The Messenger / Instagram conversations live in Conversaciones.
export function RedesTabs({ businessId, active }: { businessId: string; active: "metricas" | "anuncios" | "comentarios" }) {
  const tabs = [
    { key: "metricas", label: "Métricas", href: `/dashboard/businesses/${businessId}/redes`, icon: <TrendIcon /> },
    { key: "anuncios", label: "Anuncios", href: `/dashboard/businesses/${businessId}/redes/anuncios`, icon: <TargetIcon /> },
    { key: "comentarios", label: "Comentarios", href: `/dashboard/businesses/${businessId}/redes/comentarios`, icon: <MessageIcon /> },
  ] as const;
  return (
    <nav aria-label="Secciones de redes sociales" className="fl-seg grid w-full grid-cols-3 sm:inline-flex sm:w-auto">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={active === t.key ? "page" : undefined}
          className="fl-seg-item text-sm"
        >
          {t.icon}
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
