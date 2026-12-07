import type { Metadata } from "next";
import Image from "next/image";
import { FunnelsLogoMark } from "@/components/FunnelsLogoMark";
import { IconArrow, IconChat, IconColumns, IconGlobe, IconMegaphone, IconRepeat, IconSpark } from "@/components/landing/Icons";
import { Spotlight } from "@/components/landing/Spotlight";
import { VideoSlot } from "@/components/landing/VideoSlot";
import { AGENDA_CALL_URL, AUDIENCE_LINE, FAQ, PAINS, SEGMENTS, STEPS } from "@/lib/landingContent";
import { LANDING_VIDEOS } from "@/lib/landingVideos";
import "../oferta/landing.css";

// The offer in video-sales-letter format: the video first, one goal (book the demo) and no prices.
// It is a test page next to /oferta, so it stays out of search engines.
export const metadata: Metadata = {
  title: "Funnels Labs · Mira cómo dejar de perder citas por WhatsApp",
  description: "Un video corto y una demostración: mira cómo tu negocio contesta, agenda y hace seguimiento por WhatsApp.",
  robots: { index: false, follow: false },
};

function Demo({ where, label = "Agendar demostración gratis", small = false, className = "" }: { where: string; label?: string; small?: boolean; className?: string }) {
  return (
    <a href={AGENDA_CALL_URL} target="_blank" rel="noopener noreferrer" data-cta={where} className={`lp-btn whitespace-nowrap ${small ? "lp-btn-sm" : ""} ${className}`}>
      {label}
      <span className="lp-btn-arrow">
        <IconArrow size={small ? 15 : 18} />
      </span>
    </a>
  );
}

// What the system does, one line each (the offer page has the long version).
const SYSTEM = [
  { icon: IconChat, title: "Contesta y agenda", text: "Responde precios y horarios a cualquier hora, manda fotos y deja la cita pedida." },
  { icon: IconRepeat, title: "Hace seguimiento", text: "Le vuelve a escribir a quien no contestó y te recuerda cada cita para que no se caiga." },
  { icon: IconColumns, title: "Ordena tus clientes", text: "Cada conversación queda en su etapa del CRM: nuevo, interesado, agendado, ganado." },
  { icon: IconMegaphone, title: "Trae clientes de vuelta", text: "Difusiones por WhatsApp con las plantillas que aprueba Meta, y respuestas a los comentarios de Instagram y Facebook." },
  { icon: IconGlobe, title: "Tu página reserva sola", text: "Una página web hecha con IA, con un calendario donde la gente agenda sin escribirte." },
  { icon: IconSpark, title: "Un asistente y tus KPIs", text: "Le pides las cosas en vez de buscarlas, y ves clientes nuevos, citas y ventas." },
];

const FAQ_SKIP = /prueba gratis|cuántos|cancelar/i;

export default function VslPage() {
  const v = LANDING_VIDEOS;
  const faq = FAQ.filter((f) => !FAQ_SKIP.test(f.q));
  return (
    <main className="lp pb-24 md:pb-0">
      <header className="lp-nav">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <a href="#inicio" className="flex items-center gap-2.5">
            <FunnelsLogoMark className="h-7 w-7 flex-none" />
            <span className="whitespace-nowrap text-sm font-extrabold tracking-tight text-white">Funnels Labs</span>
          </a>
          <Demo where="vsl-header" small label="Agendar demo" />
        </div>
      </header>

      {/* Video primero */}
      <section id="inicio" className="lp-hero">
        <div className="lp-hero-bg" />
        <div className="lp-grid" />
        <div className="relative mx-auto max-w-5xl px-6 pb-16 pt-12 text-center sm:pt-16">
          <h1 className="lp-h1 mx-auto max-w-4xl">
            ¿Quién le responde a tu cliente <span className="lp-lime">a las 11 de la noche?</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            Mira el video: así tu negocio contesta, agenda y hace seguimiento por WhatsApp sin que estés pegado al celular.
          </p>
          <div className="mx-auto mt-8 max-w-4xl">
            <VideoSlot slot="vsl" priority src={v.vsl.src} poster={v.vsl.poster} title="Mira cómo funciona en menos de un minuto" hint="Video principal (VSL)" />
          </div>
          <div className="mt-8 flex flex-col items-center gap-4">
            <Demo where="vsl-video" className="w-full sm:w-auto" />
            <p className="text-sm text-ink-muted">Una plataforma hecha para</p>
            <ul className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2 sm:gap-3">
              {AUDIENCE_LINE.map((niche) => (
                <li key={niche} className="rounded-full border border-white/15 bg-white/[0.06] px-4 py-1.5 text-sm font-semibold text-white sm:text-base">
                  {niche}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* El problema */}
      <section className="relative mx-auto max-w-5xl px-6 py-16 sm:py-24">
        <h2 className="lp-h2 lp-rise mx-auto max-w-3xl text-center">Esto te está costando citas todas las semanas</h2>
        <Spotlight className="mt-10 grid gap-4 md:grid-cols-3">
          {PAINS.map((pain, i) => (
            <div key={pain} className="lp-card lp-rise p-6" style={{ "--i": i } as React.CSSProperties}>
              <p className="text-lg font-medium leading-snug text-white">{pain}</p>
            </div>
          ))}
        </Spotlight>
        <p className="lp-rise mx-auto mt-10 max-w-2xl text-center text-xl font-semibold leading-snug text-white sm:text-2xl">
          No es que te falten clientes. Es que <span className="lp-lime">se enfrían esperando una respuesta.</span>
        </p>
      </section>

      {/* La solución: el sistema completo */}
      <section className="relative mx-auto max-w-6xl px-6 py-16 sm:py-24">
        <p className="lp-eyebrow text-center">La solución</p>
        <h2 className="lp-h2 lp-rise mx-auto mt-3 max-w-3xl text-center">Un sistema de ventas por WhatsApp, completo</h2>
        <Spotlight className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SYSTEM.map((s, i) => {
            const Icon = s.icon;
            return (
              <div key={s.title} className="lp-card lp-rise p-6" style={{ "--i": i } as React.CSSProperties}>
                <span className="lp-icon">
                  <Icon />
                </span>
                <p className="mt-5 text-lg font-bold text-white">{s.title}</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{s.text}</p>
              </div>
            );
          })}
        </Spotlight>

        {/* La plataforma por dentro, en el computador y en el celular */}
        <div className="lp-rise mx-auto mt-16 max-w-4xl">
          <div className="lp-shot">
            <div className="relative hidden md:block">
              <div className="lp-browser">
                <div className="flex items-center gap-1.5 border-b border-white/10 bg-white/[0.04] px-3 py-2" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                  <span className="ml-3 truncate rounded-md bg-black/40 px-3 py-0.5 text-[11px] text-ink-faint">agente.funnelslabs.app</span>
                </div>
                <Image src="/landing/chat-d.jpg" alt="Conversación abierta en la plataforma, con el agente de IA respondiendo" width={2160} height={1350} unoptimized loading="lazy" sizes="(min-width:1024px) 56vw, 100vw" className="block h-auto w-full" />
              </div>
              <div className="lp-phone lp-phone-over" aria-hidden="true">
                <Image src="/landing/chat-m.jpg" alt="" width={780} height={1688} unoptimized loading="lazy" className="block h-full w-full object-cover object-top" />
              </div>
            </div>
            <div className="flex justify-center md:hidden">
              <div className="lp-phone lp-phone-solo">
                <Image src="/landing/chat-m.jpg" alt="La plataforma en el celular, con una conversación atendida por el agente de IA" width={780} height={1688} unoptimized loading="lazy" className="block h-full w-full object-cover object-top" />
              </div>
            </div>
          </div>
          <p className="mt-8 text-center text-xs text-ink-faint">Capturas de la plataforma con un negocio de ejemplo.</p>
        </div>
        <div className="mt-12 text-center">
          <Demo where="vsl-sistema" className="w-full sm:w-auto" />
        </div>
      </section>

      {/* Para tu tipo de negocio */}
      <section className="relative mx-auto max-w-6xl px-6 py-16 sm:py-24">
        <h2 className="lp-h2 lp-rise mx-auto max-w-3xl text-center">Tu problema de siempre, resuelto en tu tipo de negocio</h2>
        <Spotlight className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SEGMENTS.map((s, i) => (
            <div key={s.title} className="lp-card lp-rise p-6" style={{ "--i": i } as React.CSSProperties}>
              <p className="text-xl font-extrabold tracking-tight text-white">{s.title}</p>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{s.text}</p>
            </div>
          ))}
        </Spotlight>
      </section>

      {/* Cómo es empezar */}
      <section className="relative mx-auto max-w-6xl px-6 py-16 sm:py-24">
        <p className="lp-eyebrow text-center">Cómo funciona</p>
        <h2 className="lp-h2 lp-rise mx-auto mt-3 max-w-3xl text-center">Así dejas de perder citas en 3 pasos</h2>
        <Spotlight className="lp-steps mt-14 grid gap-6 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.n} className="lp-card lp-rise p-7 text-center" style={{ "--i": i } as React.CSSProperties}>
              <span className="lp-num">{s.n}</span>
              <p className="mt-5 text-xl font-bold tracking-tight text-white">{s.title}</p>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{s.text}</p>
            </div>
          ))}
        </Spotlight>
        <div className="mt-12 text-center">
          <Demo where="vsl-pasos" className="w-full sm:w-auto" />
        </div>
      </section>

      {/* Preguntas */}
      <section className="relative mx-auto max-w-3xl px-6 py-16 sm:py-24">
        <p className="lp-eyebrow text-center">Preguntas</p>
        <h2 className="lp-h2 lp-rise mt-3 text-center">Lo que casi todos preguntan</h2>
        <div className="lp-faq mt-10 space-y-3">
          {faq.map((item) => (
            <details key={item.q} className="group rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 transition">
              <summary className="flex cursor-pointer items-center justify-between gap-4 font-semibold text-white">
                {item.q}
                <span aria-hidden="true" className="flex h-7 w-7 flex-none items-center justify-center rounded-full border border-white/15 text-lg leading-none text-accent transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Cierre */}
      <section className="relative mx-auto max-w-5xl px-6 pb-24 pt-10">
        <div className="lp-close lp-rise px-6 py-16 text-center sm:py-20">
          <h2 className="lp-h2 mx-auto max-w-2xl">
            Mientras lo piensas, <span className="lp-lime">alguien escribe y nadie le responde.</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-ink-muted">Agenda una videollamada gratis: revisamos tu caso y te mostramos cómo quedaría en tu negocio.</p>
          <div className="mt-9">
            <Demo where="vsl-cierre" className="w-full sm:w-auto" />
          </div>
        </div>
      </section>

      <footer className="relative border-t border-white/10 px-6 py-8 text-center text-sm text-ink-faint">Funnels Labs · Asistentes de IA para negocios en Latinoamérica</footer>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[rgba(10,10,10,0.92)] p-3 backdrop-blur md:hidden">
        <Demo where="vsl-fijo" label="Agendar demostración gratis" small className="w-full !justify-between" />
      </div>
    </main>
  );
}
