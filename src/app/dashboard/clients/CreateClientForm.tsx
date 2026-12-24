"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { createClientAccount, type CreateClientState } from "@/lib/actions";
import { INDUSTRY_OPTIONS } from "@/lib/agentOptions";

const INITIAL_STATE: CreateClientState = { error: null, success: null };

// The agency creating a client's account has no plan cap to hit (see the
// "sin límite" note in createClientAccount) — this is the admin-only path
// Juan asked for, distinct from "+ Nuevo agente de IA" which always makes
// the CALLER the owner and is subject to their own plan's line limit.
export function CreateClientForm() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [formKey, setFormKey] = useState(0);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFormKey((k) => k + 1);
          dialogRef.current?.showModal();
        }}
        className="pn-btn pn-btn-lima"
      >
        <Icon name="plus" />
        Crear cliente
      </button>

      <dialog ref={dialogRef} className="pn-dialogo">
        <CreateClientDialogContent key={formKey} onClose={() => dialogRef.current?.close()} />
      </dialog>
    </>
  );
}

function CreateClientDialogContent({ onClose }: { onClose: () => void }) {
  const [state, formAction, isPending] = useActionState(createClientAccount, INITIAL_STATE);
  const [copied, setCopied] = useState(false);

  if (state.success) {
    return (
      <div className="grid gap-4">
        <div className="space-y-1">
          <h2 className="text-ink">Cliente creado</h2>
          <p className="text-sm text-ink-muted">
            <span className="font-semibold text-ink">{state.success.businessName}</span> ya tiene cuenta. Copia la
            contraseña y envíasela por WhatsApp: solo se muestra esta vez.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-[var(--surface-2)] p-2 pl-4">
          <code className="fl-mono flex-1 text-base text-ink">{state.success.password}</code>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(state.success!.password);
              setCopied(true);
            }}
            className="pn-btn"
          >
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Link
            href={`/dashboard/businesses/${state.success.businessId}`}
            className="pn-btn"
          >
            Ver negocio
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="pn-btn pn-btn-lima"
          >
            Cerrar
          </button>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="grid gap-4">
      <div className="space-y-1">
        <h2 className="text-ink">Crear cuenta de cliente</h2>
        <p className="text-sm text-ink-muted">
          Te damos una contraseña para que se la envíes.
        </p>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor="businessName">
          Nombre del negocio
        </label>
        <input
          id="businessName"
          name="businessName"
          required
          placeholder="Clínica Sonrisa"
        />
      </div>

      <div className="grid gap-1.5">
        <label htmlFor="industry">
          Tipo de negocio
        </label>
        <select
          id="industry"
          name="industry"
          defaultValue="otro"
          className="cl-campo w-full"
        >
          {INDUSTRY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor="clientName">
          Nombre del cliente
        </label>
        <input
          id="clientName"
          name="clientName"
          required
          placeholder="María Pérez"
        />
      </div>

      <div className="grid gap-1.5">
        <label htmlFor="email">
          Correo
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
        />
      </div>

      <div className="grid gap-1.5">
        <label htmlFor="phone">
          Teléfono / WhatsApp
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          required
          placeholder="+57 300 123 4567"
        />
      </div>

      {state.error && <p className="text-sm text-error">{state.error}</p>}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          className="pn-btn"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="pn-btn pn-btn-lima"
        >
          {isPending ? "Creando…" : "Crear cliente"}
        </button>
      </div>
    </form>
  );
}
