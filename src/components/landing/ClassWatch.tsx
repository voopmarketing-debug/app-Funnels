"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { IconArrow, IconCheck } from "./Icons";
import { ClassPlayer } from "./ClassPlayer";
import { videoSource } from "@/lib/landingVideos";
import { Spotlight } from "./Spotlight";

const UNLOCK_KEY = "fl-class-unlocked";
const UNLOCK_EVENT = "fl-class-unlocked-change";
const STARTER_URL = "https://agente.funnelslabs.app/register";

/**
 * The class page: the video first. After `gateSeconds` of it watched, the plans appear below it (and stay once seen);
 * the Starter button goes straight to creating the account, where the trial is activated.
 */
export function ClassWatch({ src, poster, code, gateSeconds, starterPoints, agendaUrl, priceStarter, pricePro, preview = false }: { src: string; poster?: string; code: string | null; gateSeconds: number; starterPoints: string[]; agendaUrl: string; priceStarter: string; pricePro: string; preview?: boolean }) {
  const hasVideo = !!videoSource(src);
  const [seconds, setSeconds] = useState(0);
  // A video shorter than the usual minutes opens the plans a few seconds before it ends (never the case for the real class).
  const [duration, setDuration] = useState(0);
  const gate = duration > 0 ? Math.max(5, Math.min(gateSeconds, Math.floor(duration) - 3)) : gateSeconds;
  // Once seen, the plans stay open on later visits (kept in this browser). Server render: closed.
  const seen = useSyncExternalStore(
    (notify) => {
      window.addEventListener("storage", notify);
      window.addEventListener(UNLOCK_EVENT, notify);
      return () => {
        window.removeEventListener("storage", notify);
        window.removeEventListener(UNLOCK_EVENT, notify);
      };
    },
    () => {
      try {
        return window.localStorage.getItem(UNLOCK_KEY) === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );
  const [reached, setReached] = useState(false);
  // The plans only appear after the class has been watched (or once seen before). `?planes=1` opens them for the team to review.
  const unlocked = seen || reached || preview;

  const onGate = useCallback(() => {
    setReached(true);
    try {
      window.localStorage.setItem(UNLOCK_KEY, "1");
      window.dispatchEvent(new Event(UNLOCK_EVENT));
    } catch {
      /* private window: it just unlocks again next visit */
    }
    (window as unknown as { dataLayer?: unknown[] }).dataLayer?.push({ event: "class_gate_reached" });
  }, []);

  const left = Math.max(0, gate - seconds);
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");

  return (
    <>
      <div className="mx-auto max-w-4xl">
        <ClassPlayer src={src} poster={poster} title="Clase gratuita: tu sistema de ventas" code={code} gateSeconds={gate} onSeconds={setSeconds} onGate={onGate} onDuration={setDuration} />
        {!unlocked && hasVideo && (
          <p className="mt-5 text-center text-sm text-ink-muted" aria-live="polite">
            Sigue viendo: los planes aparecen en <span className="font-semibold text-white">{mm}:{ss}</span>
          </p>
        )}
      </div>

      {unlocked && (
        <section id="planes" className="mx-auto mt-16 max-w-6xl scroll-mt-20">
          <p className="lp-eyebrow text-center">Siguiente paso</p>
          <h2 className="lp-h2 mx-auto mt-3 max-w-3xl text-center">Lo que viste, funcionando en tu negocio</h2>
          <p className="mx-auto mt-4 max-w-xl text-center text-sm text-ink-muted">Precios en USD. Pago mensual. Cancelas cuando quieras.</p>
          <Spotlight className="mx-auto mt-10 grid items-stretch gap-6 lg:grid-cols-3">
            <div className="lp-hot">
              <div className="lp-hot-in flex h-full flex-col p-7">
                <div className="flex items-center justify-between">
                  <p className="lp-eyebrow">Starter</p>
                  <span className="rounded-full bg-[rgba(181,255,43,0.15)] px-3 py-1 text-[11px] font-semibold text-[#c9ff5c]">Para empezar</span>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <p className="text-5xl font-extrabold tracking-tight text-white">{priceStarter}</p>
                  <p className="text-base font-semibold text-ink-muted">USD / mes</p>
                </div>
                <ul className="lp-dotlist mt-6 space-y-2.5 text-sm text-ink-muted">
                  {starterPoints.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <a href={STARTER_URL} data-cta="clase-starter" className="lp-btn mt-8 w-full justify-center whitespace-nowrap">
                  Empezar con Starter
                  <span className="lp-btn-arrow">
                    <IconArrow size={18} />
                  </span>
                </a>
              </div>
            </div>
            <div className="lp-card flex flex-col p-7">
              <p className="lp-eyebrow !text-ink-muted">Pro</p>
              <div className="mt-4 flex items-baseline gap-2">
                <p className="text-4xl font-extrabold tracking-tight text-white">{pricePro}</p>
                <p className="text-base font-semibold text-ink-muted">USD / mes</p>
              </div>
              <p className="mt-2 text-sm text-ink-muted">Para varias sedes o mucho volumen.</p>
              <ul className="lp-dotlist mt-6 space-y-2.5 text-sm text-ink-muted">
                <li>Todo lo de Starter</li>
                <li>Hasta 1.200 clientes al mes con la IA</li>
                <li>Hasta 3 líneas de WhatsApp</li>
                <li>10.000 envíos masivos por línea</li>
                <li>Hasta 10 personas en tu equipo</li>
              </ul>
              <div className="mt-auto pt-8">
                <a href={agendaUrl} target="_blank" rel="noopener noreferrer" data-cta="clase-pro" className="lp-btn-ghost w-full">
                  Agendar demostración
                </a>
              </div>
            </div>
            <div className="lp-card flex flex-col p-7">
              <p className="lp-eyebrow !text-ink-muted">Lo hacemos por ti</p>
              <p className="mt-4 text-2xl font-extrabold tracking-tight text-white">Lo armamos y lo manejamos por ti</p>
              <p className="mt-2 text-sm text-ink-muted">Tú no armas nada. Agenda una demostración.</p>
              <ul className="lp-dotlist mt-6 space-y-2.5 text-sm text-ink-muted">
                <li>Plataforma incluida (plan Starter)</li>
                <li>La dejamos lista y funcionando</li>
                <li>Ajustamos respuestas y creamos automatizaciones por ti</li>
              </ul>
              <div className="mt-auto pt-8">
                <a href={agendaUrl} target="_blank" rel="noopener noreferrer" data-cta="clase-consultoria" className="lp-btn-ghost w-full">
                  Agendar demostración
                </a>
              </div>
            </div>
          </Spotlight>
          <p className="mx-auto mt-8 flex max-w-xl items-center justify-center gap-2 text-center text-sm text-ink-muted">
            <IconCheck size={16} />
            Creas tu cuenta, activas tu prueba y nosotros te ayudamos a conectar tu WhatsApp.
          </p>
        </section>
      )}
    </>
  );
}
