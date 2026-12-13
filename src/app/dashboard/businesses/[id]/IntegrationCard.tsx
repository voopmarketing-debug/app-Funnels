"use client";

import { IconText } from "@/components/Icon";
import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";

export type IntegrationStatus = { tone: "done" | "warn" | "todo"; label: string };

/**
 * One tile of the agent's "Conexiones" grid, Kommo-integrations style: a
 * coloured logo, what it is, and either "✓ Conectado" or a "+ Conectar"
 * button. A card with `children` opens them in a modal (the setup form);
 * a card with `href` goes to that section instead.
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
  logoBackground,
  status,
  actionLabel,
  required = false,
  href,
  dialogTitle,
  children,
}: {
  id: string;
  title: string;
  description: string;
  logo: React.ReactNode;
  logoBackground: string;
  status: IntegrationStatus;
  actionLabel: string;
  required?: boolean;
  href?: string;
  dialogTitle?: string;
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

  const done = status.tone === "done";
  const actionClass = done
    ? "rounded-md px-2.5 py-1.5 text-xs font-semibold text-ink-muted transition hover:bg-surface-2 hover:text-ink"
    : "rounded-md border border-border-strong px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent";

  const action = href ? (
    <Link href={href} className={actionClass}>
      {done ? actionLabel : `+ ${actionLabel}`}
    </Link>
  ) : (
    <button type="button" onClick={open} className={actionClass}>
      {done ? actionLabel : `+ ${actionLabel}`}
    </button>
  );

  // The big tile's action: the whole tile is the button, shown on hover/focus
  // (and it works as a tap on a tablet).
  const tileLabel = done ? actionLabel : `+ ${actionLabel}`;
  const tileClass = "absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition focus-visible:opacity-100 group-hover:opacity-100";
  const tilePill = <span className="rounded-full bg-accent px-5 py-2 text-sm font-bold text-accent-ink">{tileLabel}</span>;
  const statusColor = status.tone === "done" ? "text-accent" : status.tone === "warn" ? "text-error" : "text-white/85";

  return (
    <article id={id} className="scroll-mt-24">
      {/* Phones: one compact row. */}
      <div className="fl-card flex items-center gap-3 p-3 sm:hidden">
        <div className="flex h-14 w-14 flex-none items-center justify-center rounded-xl text-white" style={{ background: logoBackground }}>
          {logo}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-ink">{title}</h3>
            {required && !done && <span className="flex-none rounded-full bg-accent/15 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-accent">Obligatorio</span>}
          </div>
          <p className="line-clamp-2 text-xs text-ink-muted">{description}</p>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <span className={`flex items-center gap-1.5 text-xs font-medium ${status.tone === "done" ? "text-accent" : status.tone === "warn" ? "text-error" : "text-ink-faint"}`}>
              {status.tone === "done" ? "✓" : status.tone === "warn" ? <IconText text="⚠" /> : "○"} {status.label}
            </span>
            {action}
          </div>
        </div>
      </div>

      {/* Larger screens: a big picture tile with the title underneath, like the website templates. */}
      <div className="group hidden min-w-0 sm:block">
        <div className="relative overflow-hidden rounded-[20px] border border-border bg-surface transition group-hover:border-border-strong group-hover:shadow-lg group-focus-within:border-border-strong">
          <div className="flex aspect-[16/9] items-center justify-center text-white [&_svg]:h-14 [&_svg]:w-14" style={{ background: logoBackground }}>
            {logo}
          </div>
          {required && !done && <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-black">Obligatorio</span>}
          <span className={`pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold backdrop-blur ${statusColor}`}>
            {status.tone === "done" ? "✓" : status.tone === "warn" ? <IconText text="⚠" /> : "○"} {status.label}
          </span>
          {href ? (
            <Link href={href} className={tileClass}>
              {tilePill}
            </Link>
          ) : (
            <button type="button" onClick={open} aria-label={`${tileLabel}: ${title}`} className={tileClass}>
              {tilePill}
            </button>
          )}
        </div>
        <div className="mt-3 flex items-center gap-3 px-0.5">
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full text-white [&_svg]:h-5 [&_svg]:w-5" style={{ background: logoBackground }} aria-hidden="true">
            {logo}
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold text-ink">{title}</h3>
            <p className="truncate text-[13px] text-ink-muted" title={description}>
              {description}
            </p>
          </div>
        </div>
      </div>

      {children && (
        <dialog
          ref={dialogRef}
          onClose={handleClose}
          aria-label={dialogTitle ?? title}
          className="fl-popup w-[calc(100%-2rem)] max-w-3xl rounded-3xl border border-border p-0 text-ink"
        >
          <div className="sticky top-0 z-20 flex items-center gap-4 border-b border-border/70 bg-surface/90 px-6 py-4 backdrop-blur">
            <span
              className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl text-white shadow-sm [&_svg]:h-5 [&_svg]:w-5"
              style={{ background: logoBackground }}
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
    </article>
  );
}
