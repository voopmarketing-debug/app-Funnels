"use client";

import { Icon } from "@/components/Icon";
import Link from "next/link";
import { useRef } from "react";
import type { PlanTier } from "@prisma/client";
import { PLAN_LABELS } from "@/lib/plans";
import { SUPPORT_WHATSAPP_LINK } from "@/lib/constants";
import { AddonStore } from "@/components/AddonStore";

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
      <Link href="/dashboard/businesses/new" className="pn-btn pn-btn-lima">
        <Icon name="plus" />
        Nuevo agente
      </Link>
    );
  }

  return (
    <>
      <button type="button" onClick={() => dialogRef.current?.showModal()} className="pn-btn pn-btn-lima">
        <Icon name="plus" />
        Nuevo agente
      </button>

      <dialog ref={dialogRef} className="pn-dialogo">
        <div className="grid gap-4">
          <span className="pn-ico" data-tono="lima">
            <Icon name="lock" />
          </span>
          <div>
            <h2>Llegaste al límite de tu plan</h2>
            <p className="mt-1 text-ink-muted">
              Tu plan {PLAN_LABELS[planTier]} permite {limit} {limit === 1 ? "línea" : "líneas"} de WhatsApp y ya tienes {count}. Agrega una más y crea tu agente.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {billingBusinessId && <AddonStore businessId={billingBusinessId} kind="LINE" label="Agregar una línea" className="pn-btn pn-btn-lima" />}
            <a href={SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="pn-btn">
              Hablar con soporte
            </a>
            <button type="button" onClick={() => dialogRef.current?.close()} className="pn-btn">
              Cerrar
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
