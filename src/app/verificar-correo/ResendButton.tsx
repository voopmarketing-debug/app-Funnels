"use client";

import { useState, useTransition } from "react";
import { resendVerificationEmail, type ResendState } from "@/lib/verifyActions";

export function ResendButton() {
  const [pending, start] = useTransition();
  const [state, setState] = useState<ResendState | null>(null);
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setState(await resendVerificationEmail());
          })
        }
        className="w-full rounded-lg border border-border-strong px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-accent disabled:opacity-60"
      >
        {pending ? "Enviando…" : "Enviarme el correo otra vez"}
      </button>
      {state && (
        <p role="status" className={`text-xs ${state.ok ? "text-accent" : "text-error"}`}>
          {state.message}
        </p>
      )}
    </div>
  );
}
