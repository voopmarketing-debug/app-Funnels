"use client";

import { setDrawer, setFixed, useFicha } from "./fichaState";

function CardIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="15" rx="3.5" />
      <circle cx="8.7" cy="10.5" r="2" />
      <path d="M5.8 15.8c.5-1.7 1.6-2.5 2.9-2.5s2.4.8 2.9 2.5M14.5 9.5H18M14.5 13H18" />
    </svg>
  );
}

/** "Ver ficha" / "Ocultar ficha" in the chat header: the client's data, always one visible button away. */
export function FichaButton({ conversationId }: { conversationId: string }) {
  const { fixed, drawer } = useFicha(conversationId);
  return (
    <>
      <button type="button" className="ch-boton ch-solo-fija" aria-expanded={fixed} onClick={() => setFixed(!fixed)}>
        <CardIcon />
        {fixed ? "Ocultar ficha" : "Ver ficha"}
      </button>
      <button type="button" className="ch-boton ch-solo-cajon" aria-expanded={drawer} onClick={() => setDrawer(conversationId)}>
        <CardIcon />
        Ver ficha
      </button>
    </>
  );
}
