"use client";

import { useActionState, useEffect, useRef } from "react";
import { changeOwnPassword, type ChangePasswordState } from "@/lib/actions";

export function ChangePasswordForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState<ChangePasswordState, FormData>(changeOwnPassword, {
    error: null,
    saved: false,
  });

  useEffect(() => {
    if (state.saved) formRef.current?.reset();
  }, [state.saved]);

  return (
    <form ref={formRef} action={formAction} className="cf-tarjeta cf-form pn-gris">
      <div>
        <h2>Cambia tu contraseña</h2>
        <p className="cf-sub">Al cambiarla se cierra tu sesión en todos tus dispositivos y entras con la nueva.</p>
      </div>
      <div className="grid max-w-md gap-4">
        <label className="cf-campo">
          <span>Contraseña actual</span>
          <input name="currentPassword" type="password" required autoComplete="current-password" />
        </label>
        <label className="cf-campo">
          <span>Contraseña nueva</span>
          <input name="newPassword" type="password" required autoComplete="new-password" />
          <small>Mínimo 10 caracteres.</small>
        </label>
        <label className="cf-campo">
          <span>Repite la nueva</span>
          <input name="confirmPassword" type="password" required autoComplete="new-password" />
        </label>
      </div>

      {state.error && <p className="text-error">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={isPending} className="pn-btn pn-btn-lima">
          {isPending ? "Guardando…" : "Cambiar contraseña"}
        </button>
        {state.saved && !isPending && (
          <span role="status" className="font-medium">
            Contraseña cambiada
          </span>
        )}
      </div>
    </form>
  );
}
