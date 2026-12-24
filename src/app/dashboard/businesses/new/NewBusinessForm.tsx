"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createBusiness } from "@/lib/actions";
import { PasoLista } from "../../PasoLista";

type CreateState = { error: string | null };

const STEPS = ["Tu negocio", "Conecta WhatsApp", "Qué debe saber"];

export function NewBusinessForm({ industryOptions }: { industryOptions: { value: string; label: string }[] }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(0);
  const [, startSubmit] = useTransition();
  const [state, formAction, isPending] = useActionState<CreateState, FormData>(
    async (_prevState, formData) => {
      try {
        const result = await createBusiness(formData);
        if (result?.error) return { error: result.error };
      } catch (err) {
        return { error: err instanceof Error ? err.message : "No se pudo crear el agente, intenta de nuevo" };
      }
      router.push("/dashboard/agentes");
      return { error: null };
    },
    { error: null },
  );

  function goTo(next: number) {
    setStep(next);
    // The new step is on screen after this render: put the cursor in its first field.
    setTimeout(() => form.current?.querySelector<HTMLElement>(`[data-paso="${next}"] :is(input, textarea)`)?.focus({ preventScroll: true }), 30);
  }

  // Sent by hand and not with action={…}: React empties a form after its action, and an error would erase everything typed.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = e.currentTarget.querySelectorAll<HTMLInputElement>(`[data-paso="${step}"] :is(input, select, textarea)`);
    for (const field of fields) if (!field.reportValidity()) return;
    if (step < STEPS.length - 1) return goTo(step + 1);
    const data = new FormData(e.currentTarget);
    startSubmit(() => formAction(data));
  }

  return (
    <div className="cf-dos">
      <PasoLista pasos={STEPS} actual={step} onIr={goTo} />

      <form ref={form} onSubmit={onSubmit} noValidate className="cf-hoja pn-gris">
        <div data-paso="0" hidden={step !== 0} className="grid gap-6">
          <div className="cf-hoja-t">
            <h2>Cuéntanos de tu negocio</h2>
            <p>Así se llamará tu agente en la plataforma.</p>
          </div>
          <div className="grid max-w-xl gap-5">
            <label className="cf-campo">
              <span>Nombre del negocio</span>
              <input name="name" required placeholder="Pizzería El Sabor" disabled={isPending} />
            </label>
            <label className="cf-campo">
              <span>Tipo de negocio</span>
              <select name="industry" defaultValue="otro" disabled={isPending}>
                {industryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div data-paso="1" hidden={step !== 1} className="grid gap-6">
          <div className="cf-hoja-t">
            <h2>Conecta tu WhatsApp</h2>
            <p>
              Necesitas dos datos de Meta.{" "}
              <a href="/dashboard/guia-whatsapp#token" target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline underline-offset-4">
                Ver dónde están
              </a>
            </p>
          </div>
          <div className="grid max-w-xl gap-5">
            <label className="cf-campo">
              <span>Phone Number ID</span>
              <input name="wabaPhoneNumberId" required inputMode="numeric" placeholder="123456789012345" disabled={isPending} />
              <small>Un número largo, de unos 15 dígitos, en la Configuración de la API de WhatsApp Manager. No es tu teléfono.</small>
            </label>
            <label className="cf-campo">
              <span>Token de acceso</span>
              <input name="wabaAccessToken" type="password" autoComplete="off" required placeholder="EAAG…" disabled={isPending} />
              <small>El token permanente de tu usuario del sistema. Antes de crear el agente comprobamos con Meta que funcione.</small>
            </label>
          </div>
        </div>

        <div data-paso="2" hidden={step !== 2} className="grid gap-6">
          <div className="cf-hoja-t">
            <h2>¿Qué debe saber tu agente?</h2>
            <p>Pega sus instrucciones: qué vendes, precios, horarios y cómo quieres que hable. Después las puedes cambiar.</p>
          </div>
          <label className="cf-campo">
            <span className="sr-only">Instrucciones del agente</span>
            <textarea name="systemPrompt" required rows={13} disabled={isPending} placeholder="Eres el asesor de ventas de…" />
          </label>
        </div>

        {state.error && !isPending && (
          <p role="alert" className="font-medium text-error">
            {state.error}
          </p>
        )}

        <div className="cf-pie">
          {step > 0 ? (
            <button type="button" onClick={() => goTo(step - 1)} disabled={isPending} className="pn-btn" data-tono="blanco">
              Atrás
            </button>
          ) : (
            <span />
          )}
          <button type="submit" disabled={isPending} className="pn-btn pn-btn-lima">
            {step < STEPS.length - 1 ? "Continuar" : isPending ? "Creando…" : "Crear agente"}
          </button>
        </div>
      </form>
    </div>
  );
}
