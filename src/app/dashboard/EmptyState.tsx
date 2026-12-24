import type { ReactNode } from "react";

const K = "#0b0d0b";
const L = "#b5ff2b";

/* One small drawing per kind of screen, made of the same shapes as the cards of Inicio. */
const SCENES: Record<string, ReactNode> = {
  mensaje: (
    <>
      <rect x="20" y="18" width="150" height="58" rx="18" fill="#fff" />
      <rect x="38" y="36" width="92" height="8" rx="4" fill={K} />
      <rect x="38" y="52" width="60" height="8" rx="4" fill={K} opacity=".3" />
      <rect x="72" y="88" width="150" height="50" rx="18" fill={K} />
      <rect x="92" y="109" width="76" height="8" rx="4" fill={L} />
    </>
  ),
  envio: (
    <>
      <path d="M94 78C130 78 122 32 158 32M94 78H158M94 78c36 0 28 46 64 46" fill="none" stroke={K} strokeWidth="4" />
      <rect x="22" y="50" width="76" height="56" rx="18" fill={K} />
      <path d="m46 78 28-12-9 25-6-10Z" fill={L} />
      {[14, 60, 106].map((y) => (
        <g key={y}>
          <rect x="156" y={y} width="66" height="36" rx="13" fill="#fff" />
          <rect x="170" y={y + 14} width="36" height="8" rx="4" fill={K} />
        </g>
      ))}
    </>
  ),
  flujo: (
    <>
      <path d="M86 78h26M168 66c22 0 14-34 30-34M168 90c22 0 14 34 30 34" fill="none" stroke={K} strokeWidth="4" />
      <rect x="12" y="54" width="76" height="48" rx="16" fill={K} />
      <rect x="30" y="74" width="34" height="8" rx="4" fill={L} />
      <rect x="110" y="44" width="62" height="68" rx="16" fill="#fff" />
      <rect x="124" y="62" width="34" height="8" rx="4" fill={K} />
      <rect x="124" y="80" width="22" height="8" rx="4" fill={K} opacity=".3" />
      <rect x="192" y="14" width="38" height="36" rx="13" fill="#fff" />
      <rect x="192" y="106" width="38" height="36" rx="13" fill={L} stroke={K} strokeWidth="3" />
    </>
  ),
  producto: (
    <>
      <rect x="16" y="26" width="64" height="106" rx="18" fill="#fff" />
      <rect x="26" y="36" width="44" height="54" rx="12" fill="#cfd4ca" />
      <rect x="160" y="26" width="64" height="106" rx="18" fill="#fff" />
      <rect x="170" y="36" width="44" height="54" rx="12" fill="#cfd4ca" />
      <rect x="80" y="10" width="80" height="134" rx="20" fill={K} />
      <rect x="92" y="22" width="56" height="70" rx="13" fill={L} />
      <path d="M107 50h26l5 28h-36Z" fill={K} />
      <path d="M112 50a8 8 0 0 1 16 0" fill="none" stroke={K} strokeWidth="4" />
      <rect x="92" y="104" width="38" height="8" rx="4" fill="#fff" />
      <rect x="92" y="120" width="24" height="8" rx="4" fill={L} />
      <rect x="26" y="102" width="30" height="8" rx="4" fill={K} />
      <rect x="170" y="102" width="30" height="8" rx="4" fill={K} />
    </>
  ),
  redes: (
    <>
      <rect x="28" y="22" width="84" height="112" rx="20" fill="#fff" />
      <rect x="40" y="34" width="60" height="64" rx="13" fill={L} />
      <path d="m62 56 18 11-18 11Z" fill={K} />
      <rect x="40" y="110" width="40" height="8" rx="4" fill={K} />
      <rect x="126" y="36" width="88" height="44" rx="16" fill={K} />
      <path d="M150 66c-8-6-12-10-12-15a6 6 0 0 1 12-3 6 6 0 0 1 12 3c0 5-4 9-12 15Z" fill={L} />
      <rect x="174" y="54" width="26" height="8" rx="4" fill="#fff" />
      <rect x="126" y="92" width="66" height="34" rx="14" fill="#fff" />
      <rect x="140" y="105" width="38" height="8" rx="4" fill={K} />
    </>
  ),
  sitio: (
    <>
      <rect x="22" y="14" width="196" height="128" rx="20" fill="#fff" />
      <rect x="22" y="14" width="196" height="28" rx="14" fill={K} />
      <circle cx="40" cy="28" r="5" fill={L} />
      <rect x="40" y="60" width="72" height="11" rx="5" fill={K} />
      <rect x="40" y="78" width="52" height="11" rx="5" fill={K} />
      <rect x="40" y="104" width="50" height="20" rx="10" fill={L} stroke={K} strokeWidth="3" />
      <rect x="132" y="56" width="68" height="70" rx="14" fill="#cfd4ca" />
      <circle cx="166" cy="82" r="12" fill={K} />
      <path d="M144 126q22-32 44 0Z" fill={K} />
    </>
  ),
  personas: (
    <>
      <rect x="30" y="16" width="180" height="36" rx="16" fill="#fff" />
      <rect x="30" y="60" width="180" height="36" rx="16" fill={K} />
      <rect x="30" y="104" width="180" height="36" rx="16" fill="#fff" />
      <rect x="38" y="23" width="22" height="22" rx="8" fill="#cfd4ca" />
      <rect x="38" y="67" width="22" height="22" rx="8" fill={L} />
      <rect x="38" y="111" width="22" height="22" rx="8" fill="#cfd4ca" />
      <rect x="72" y="30" width="60" height="8" rx="4" fill={K} />
      <rect x="72" y="74" width="80" height="8" rx="4" fill="#fff" />
      <rect x="72" y="118" width="48" height="8" rx="4" fill={K} />
    </>
  ),
  aviso: (
    <>
      <path d="M52 62v32l22 4 74 34V24L74 58Z" fill={K} />
      <rect x="38" y="60" width="34" height="38" rx="12" fill={L} stroke={K} strokeWidth="4" />
      <path d="M166 54q18 24 0 48M184 40q28 38 0 76" fill="none" stroke={K} strokeWidth="6" strokeLinecap="round" />
    </>
  ),
};

/** A screen with nothing in it yet: a drawing, one idea and the button that starts it. */
export function EmptyState({
  scene,
  title,
  children,
  actions,
  tone = "gris",
}: {
  scene: "mensaje" | "envio" | "flujo" | "producto" | "redes" | "sitio" | "personas" | "aviso";
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  tone?: "gris" | "lima";
}) {
  return (
    <section className={`pn-vacio pn-${tone}`}>
      <svg viewBox="0 0 240 156" aria-hidden="true">
        {SCENES[scene]}
      </svg>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {actions && <div className="pn-vacio-b">{actions}</div>}
    </section>
  );
}
