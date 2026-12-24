"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import "./conexiones.css";

export type IntegrationStatus = { tone: "done" | "warn" | "todo"; label: string };

/** The card's colour once it is connected; until then every card is dark with a dashed edge. */
export type CardTone = "lima" | "gris" | "blanco" | "negro";

/**
 * One card of the agent's "Conexiones": a small drawing of what it does
 * (`scene`, see ConnectionScenes.tsx), its state and its action. The whole
 * card is the button: with `children` it opens them in a modal (the setup
 * form); with `href` it goes to that section instead.
 *
 * `id` doubles as a deep link: /dashboard/businesses/[id]#whatsapp opens
 * the WhatsApp form straight away (used by Inicio's "Primeros pasos" and
 * the setup steps at the top of this page).
 */
export function IntegrationCard({
  id,
  title,
  description,
  logo,
  scene,
  tone,
  wide = false,
  status,
  actionLabel,
  required = false,
  href,
  dialogTitle,
  dialogWide = false,
  children,
}: {
  id: string;
  title: string;
  /** One short line: what it is for. */
  description: string;
  /** Small icon for the header of the modal. */
  logo?: React.ReactNode;
  scene: React.ReactNode;
  tone: CardTone;
  /** Takes two columns. */
  wide?: boolean;
  status: IntegrationStatus;
  actionLabel: string;
  required?: boolean;
  href?: string;
  dialogTitle?: string;
  /** The window uses most of the screen, for a form with several columns. */
  dialogWide?: boolean;
  children?: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const open = useCallback(() => {
    if (dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  useEffect(() => {
    if (!children) return;
    function openFromHash() {
      if (window.location.hash === `#${id}`) open();
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, [children, id, open]);

  function handleClose() {
    // Clear the deep link so the same step/link can open it again later.
    if (window.location.hash === `#${id}`) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }

  const missing = status.tone === "todo";
  // Says it all for a screen reader: the drawing is decoration.
  const label = `${title}: ${status.label}. ${actionLabel}`;

  return (
    <>
      <article id={id} className="cx-card" data-tono={missing ? "falta" : tone} data-ancha={wide}>
        <span className="cx-estado" data-aviso={status.tone === "warn"}>
          {missing && required ? "Obligatorio" : status.label}
        </span>
        <div className="cx-escena" aria-hidden="true">
          {scene}
        </div>
        <div className="cx-pie">
          <div>
            <h3>{title}</h3>
            <p>{description}</p>
          </div>
          <span className="cx-accion" aria-hidden="true">
            <span>{actionLabel}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        </div>
        {href ? (
          <Link href={href} className="cx-toque" aria-label={label} title={actionLabel} />
        ) : (
          <button type="button" onClick={open} className="cx-toque" aria-label={label} title={actionLabel} />
        )}
      </article>

      {children && (
        <dialog
          ref={dialogRef}
          onClose={handleClose}
          aria-label={dialogTitle ?? title}
          className={`fl-popup w-[calc(100%-2rem)] rounded-3xl border border-border p-0 text-ink ${dialogWide ? "cx-dialogo max-w-[76rem]" : "max-w-3xl"}`}
        >
          <div className="sticky top-0 z-20 flex items-center gap-4 border-b border-border/70 bg-surface/90 px-6 py-4 backdrop-blur">
            <span
              className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-accent text-accent-ink shadow-sm [&_svg]:h-5 [&_svg]:w-5"
            >
              {logo}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="line-clamp-2 text-lg font-bold leading-tight">{dialogTitle ?? title}</h2>
              <p className="hidden truncate text-xs text-ink-muted sm:block">{description}</p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Cerrar"
              className="flex h-9 w-9 flex-none items-center justify-center rounded-full border border-border bg-surface-2/60 text-ink-muted transition hover:border-border-strong hover:text-ink"
            >
              ✕
            </button>
          </div>
          <div className="p-5 sm:p-6">{children}</div>
        </dialog>
      )}
    </>
  );
}
