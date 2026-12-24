"use client";

import { useState, useTransition } from "react";
import { deleteMyAccount } from "@/lib/accountDeletionActions";

export function DeleteAccountCard({ hasBusinesses, hasSubscription }: { hasBusinesses: boolean; hasSubscription: boolean }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await deleteMyAccount(password);
      // On success the action signs you out and redirects: only an error comes back here.
      if (res && !res.ok) setError(res.error);
    });
  }

  return (
    <section className="cf-tarjeta cf-form pn-coral">
      <div>
        <h2>Eliminar mi cuenta</h2>
        <p className="cf-sub">
          Borra tu cuenta y tus datos
          {hasBusinesses ? ", con tus negocios, conversaciones y contactos" : ""}
          {hasSubscription ? ". También cancelamos tu suscripción para que no te cobren más" : ""}. No se puede deshacer.
        </p>
      </div>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="pn-btn pn-btn-lima justify-self-start">
          Eliminar mi cuenta
        </button>
      ) : (
        <form onSubmit={submit} className="grid max-w-md gap-4">
          <label className="cf-campo">
            <span>Escribe tu contraseña para confirmar</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </label>
          {error && (
            <p role="alert" className="font-semibold">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={isPending || !password} className="pn-btn pn-btn-lima">
              {isPending ? "Eliminando…" : "Eliminar para siempre"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setPassword("");
                setError(null);
              }}
              disabled={isPending}
              className="pn-btn"
              data-tono="blanco"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
