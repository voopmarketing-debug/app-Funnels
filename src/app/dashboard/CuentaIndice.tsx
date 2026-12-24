"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { useHash } from "./useHash";

export type CuentaSeccion = "datos" | "avisos" | "contrasena" | "equipo" | "suscripcion" | "eliminar";

const SECCIONES: { key: CuentaSeccion; label: string; icon: IconName }[] = [
  { key: "datos", label: "Tus datos", icon: "person" },
  { key: "avisos", label: "Avisos", icon: "bell" },
  { key: "contrasena", label: "Contraseña", icon: "lock" },
  { key: "equipo", label: "Equipo de ventas", icon: "briefcase" },
  { key: "suscripcion", label: "Mi suscripción", icon: "card" },
  { key: "eliminar", label: "Eliminar mi cuenta", icon: "trash" },
];

/** The list on the left of the account screens: the sections of the profile (they live after the # of its address) and,
    for the agency, its own screens. */
export function CuentaIndice({
  current,
  secciones,
  agencia,
  children,
}: {
  /** A screen of its own; without it, the profile section in the address is the current one. */
  current?: "novedades" | "meta";
  secciones: CuentaSeccion[];
  agencia: boolean;
  children?: React.ReactNode;
}) {
  const hash = useHash();
  const nav = useRef<HTMLElement>(null);
  const active = current ?? (secciones.includes(hash as CuentaSeccion) ? hash : "datos");

  // On a phone the list slides sideways: keep the current one in sight.
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (el && nav.current) nav.current.scrollLeft = el.offsetLeft - nav.current.offsetLeft - 12;
  }, [active]);

  const item = (key: string, href: string, icon: IconName, label: string) => {
    const props = {
      className: "cf-item",
      "aria-current": active === key ? ("page" as const) : undefined,
      "data-tono": key === "eliminar" ? "coral" : undefined,
    };
    const inside = (
      <>
        <Icon name={icon} size={18} />
        <span>{label}</span>
      </>
    );
    // Within the profile a plain anchor is enough: it only changes what is after the #.
    return href.startsWith("#") ? (
      <a key={key} href={href} {...props}>
        {inside}
      </a>
    ) : (
      <Link key={key} href={href} {...props}>
        {inside}
      </Link>
    );
  };

  const sections = SECCIONES.filter((s) => secciones.includes(s.key));
  const base = current ? "/dashboard/account#" : "#";
  return (
    <aside className="cf-indice">
      {children}
      <nav ref={nav} aria-label="Mi cuenta">
        {sections.filter((s) => s.key !== "eliminar").map((s) => item(s.key, base + s.key, s.icon, s.label))}
        {agencia && item("novedades", "/dashboard/novedades", "megaphone", "Novedades")}
        {agencia && item("meta", "/dashboard/meta", "link", "Conexión Meta")}
        {item("guia", "/dashboard/guia-whatsapp", "book", "Guía de WhatsApp")}
        {sections.filter((s) => s.key === "eliminar").map((s) => item(s.key, base + s.key, s.icon, s.label))}
      </nav>
    </aside>
  );
}

/** A block of the profile, shown while one of its sections is the current one. Nothing unmounts, so what was typed stays. */
export function CuentaPanel({ en, secciones, children }: { en: CuentaSeccion[]; secciones: CuentaSeccion[]; children: React.ReactNode }) {
  const hash = useHash() as CuentaSeccion;
  const active = secciones.includes(hash) ? hash : "datos";
  return <div hidden={!en.includes(active)}>{children}</div>;
}
