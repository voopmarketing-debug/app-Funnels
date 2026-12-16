"use client";

import { IconText } from "@/components/Icon";
import Link from "next/link";
import { useRef } from "react";
import type { PlanTier } from "@prisma/client";
import { PLAN_LABELS } from "@/lib/plans";
import { SUPPORT_WHATSAPP_LINK } from "@/lib/constants";
import { AddonStore } from "@/components/AddonStore";

const BUTTON_CLASS =
  "rounded-md bg-accent px-3 py-2 text-sm font-semibold text-accent-ink shadow-[0_8px_20px_-8px_rgba(181,255,43,0.6)] transition hover:bg-accent-hover";

// Shown once a client's account has reached its plan's WhatsApp-line cap
// (see getAccountLineStatus) — a pop-up instead of the create-business form,
// so hitting the wall doesn't feel like a broken page, and points them at
// upgrading or talking to the agency instead.
export function NewBusinessButton({
  atLimit,
  limit,
  count,
  planTier,
  billingBusinessId = null,
}: {
  atLimit: boolean;
  limit: number | null;
  count: number;
  planTier: PlanTier;
  // Any business this account owns — used to buy an extra line from here.
  billingBusinessId?: string | null;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  if (!atLimit) {
    return (
      <Link href="/dashboard/businesses/new" className={BUTTON_CLASS}>
        + Nuevo agente de IA
      </Link>
    );
  }

  return (
    <>
      <button type="button" onClick={() => dialogRef.current?.showModal()} className={BUTTON_CLASS}>
        + Nuevo agente de IA
      </button>

      <dialog ref={dialogRef} className="fl-card-hero w-[min(92vw,50rem)] max-w-none p-0">
        <div className="space-y-5 p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-2xl">
            <IconText text="🔒" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-ink">Llegaste al límite de tu plan</h2>
            <p className="text-sm text-ink-muted">
              Tu plan <span className="font-semibold text-ink">{PLAN_LABELS[planTier]}</span> permite {limit}{" "}
              {limit === 1 ? "línea" : "líneas"} de WhatsApp y ya tienes {count}. Agrega una más y crea tu agente.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-nowrap sm:justify-center">
            {billingBusinessId && (
              <AddonStore
                businessId={billingBusinessId}
                kind="LINE"
                label="Agregar una línea"
                className="whitespace-nowrap rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
              />
            )}
            <a
              href={SUPPORT_WHATSAPP_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="whitespace-nowrap rounded-md border border-border-strong px-4 py-2 text-sm font-medium text-ink transition hover:border-accent"
            >
              Hablar con soporte
            </a>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="whitespace-nowrap rounded-md border border-border-strong px-4 py-2 text-sm font-medium text-ink transition hover:border-accent"
            >
              Cerrar
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
