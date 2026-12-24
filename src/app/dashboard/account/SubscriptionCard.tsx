"use client";

import { useState, useTransition } from "react";
import { cancelMySubscription } from "@/lib/subscriptionActions";

/** "Mi suscripción" in Mi cuenta: plan, next charge and the cancel button. */
export function SubscriptionCard({
  planLabel,
  status,
  accessUntil,
  nextCharge,
  inTrial,
  supportLink,
}: {
  planLabel: string;
  status: "active" | "cancelled" | "unknown";
  accessUntil: string | null;
  nextCharge: string | null;
  inTrial: boolean;
  supportLink: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [cancelled, setCancelled] = useState(status === "cancelled");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function cancel() {
    setError(null);
    startTransition(async () => {
      const res = await cancelMySubscription();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCancelled(true);
      setConfirming(false);
    });
  }

  return (
    <section className={`cf-tarjeta cf-form ${cancelled ? "pn-gris" : "pn-lima"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2>Plan {planLabel}</h2>
          <p className="cf-sub">Se cobra cada mes con Mercado Pago</p>
        </div>
        <span className="pn-chip" data-tono={cancelled ? "coral" : "negro"}>
          {cancelled ? "Cancelada" : inTrial ? "Prueba gratis" : "Activa"}
        </span>
      </div>

      {cancelled ? (
        <>
          <p>
            No se te volverá a cobrar.
            {accessUntil && (
              <>
                {" "}
                Puedes seguir usando la plataforma hasta el <strong>{accessUntil}</strong>.
              </>
            )}{" "}
            Tus datos se guardan: si vuelves, todo sigue ahí.
          </p>
          <a href={supportLink} target="_blank" rel="noopener noreferrer" className="pn-btn pn-btn-lima justify-self-start">
            Reactivarla por WhatsApp
          </a>
        </>
      ) : (
        <>
          {nextCharge && (
            <p>
              {inTrial ? "Primer cobro" : "Próximo cobro"}
              <strong className="block text-4xl font-semibold tracking-tight">{nextCharge}</strong>
            </p>
          )}
          {status === "unknown" && <p className="cf-sub">No pudimos consultar Mercado Pago en este momento.</p>}
        </>
      )}

      {!cancelled &&
        (confirming ? (
          <div className="pn-blanco grid gap-3 rounded-3xl p-4">
            <p>
              <strong>¿Cancelar tu suscripción?</strong> No se te cobrará más
              {accessUntil ? ` y sigues con acceso hasta el ${accessUntil}` : ""}. Después tu agente deja de responder, pero tus datos y
              conversaciones se guardan.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={cancel} disabled={isPending} className="pn-btn pn-btn-lima">
                {isPending ? "Cancelando…" : "Sí, cancelar"}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="pn-btn">
                No, seguir
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="justify-self-start underline underline-offset-4">
            Cancelar suscripción
          </button>
        ))}
      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
    </section>
  );
}
