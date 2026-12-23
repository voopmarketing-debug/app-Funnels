import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FunnelsLogoMark } from "@/components/FunnelsLogoMark";
import { IconCheck, IconColumns, IconGlobe, IconMegaphone, IconMoon, IconRepeat, IconScale, IconSpark, IconStar, IconTooth, IconWrench } from "@/components/landing/Icons";
import { ClassCta, ClassSignupDialog } from "@/components/landing/ClassSignup";
import { Spotlight } from "@/components/landing/Spotlight";
import { VideoSlot } from "@/components/landing/VideoSlot";
import { AUDIENCE_LINE, CLASS_BONUSES, CLASS_DETAILS, CLASS_LEARN, CLASS_LEARN_DETAIL, FOUNDER, SEGMENTS } from "@/lib/landingContent";
import { LANDING_VIDEOS } from "@/lib/landingVideos";
import "../oferta/landing.css";

// Landing B: the same offer as /oferta, but the one action is to watch a free class (name + email, then WhatsApp).
// It is a test page next to /oferta, so it stays out of search engines.
export const metadata: Metadata = {
  title: "Funnels Labs · Clase gratuita: arma el sistema de ventas de tu negocio",
  description: "Una clase corta, dentro de la plataforma, para ver cómo se arma un sistema de ventas con IA que contesta, agenda y hace seguimiento por WhatsApp.",
  robots: { index: false, follow: false },
};

const SEGMENT_ICONS = [IconTooth, IconSpark, IconScale, IconWrench, IconMegaphone];
const LEARN_ICONS = [IconMoon, IconGlobe, IconColumns, IconSpark, IconRepeat, IconMegaphone];
const BONUS_ICONS = [IconSpark, IconGlobe];
const FEATURES_LINE = ["Contesta todo el día", "Agenda tus citas", "CRM por etapas", "Difusiones por WhatsApp", "Páginas web con IA", "Instagram y Messenger", "Un asistente que te ayuda"];

export default function ClasePage() {
  const v = LANDING_VIDEOS.clase;
  return (
    <main className="lp">
      <header className="lp-nav">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <a href="#inicio" className="flex items-center gap-2.5">
            <FunnelsLogoMark className="h-7 w-7 flex-none" />
            <span className="whitespace-nowrap text-sm font-extrabold tracking-tight text-white">Funnels Labs</span>
          </a>
          <Link href="/login" className="hidden text-sm text-ink-muted transition hover:text-white sm:block">
            Iniciar sesión
          </Link>
        </div>
      </header>

      <section id="inicio" className="lp-cover">
        <svg className="lp-cover-lines" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-40 800 C 300 640, 800 960, 1480 700" />
          <path d="M-40 960 C 380 760, 940 1000, 1480 820" />
        </svg>
        <div className="lp-cover-grid" aria-hidden="true" />
        <div className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-4 pt-14 text-center sm:pt-20 lg:py-28 lg:text-left">
          <p className="lp-eyebrow mb-5 !text-base sm:!text-xl">Clase gratuita</p>
          <h1 className="lp-h1 mx-auto max-w-5xl lg:mx-0 lg:max-w-[56%]">
            Arma el sistema de ventas de tu negocio <span className="lp-hl">en una sola clase</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg font-semibold text-white sm:text-xl lg:mx-0 lg:max-w-[48%]">Aprenderás a:</p>
          <ul className="mx-auto mt-4 flex max-w-xl flex-wrap justify-center gap-2.5 lg:mx-0 lg:max-w-[58%] lg:justify-start">
            {CLASS_LEARN.map((item) => (
              <li key={item} className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-[13px] font-medium text-white sm:text-sm">
                <IconCheck size={15} className="flex-none text-[var(--accent)]" />
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:mt-11 sm:flex-row lg:justify-start">
            <ClassCta primary where="clase-hero" label="Ver clase gratuita" className="w-full sm:w-auto" />
          </div>
        </div>
        <div className="lp-robot lp-person" aria-hidden="true">
          <div className="lp-robot-move">
            <Image src={FOUNDER.photo} alt="" width={864} height={1152} priority unoptimized sizes="(min-width:1024px) 46vw, 100vw" className="block h-auto w-full" />
          </div>
        </div>
      </section>

      <section id="quien-soy" className="relative mx-auto max-w-6xl px-4 pb-6 pt-10 sm:px-6 sm:pt-16">
        <div className="lp-expert lp-rise">
          <div className="lp-expert-body">
            <p className="lp-eyebrow">Quién te va a enseñar</p>
            <h2 className="lp-h2 mt-3 !text-[clamp(1.7rem,4.2vw,2.6rem)]">
              <span className="text-[var(--accent)]">{FOUNDER.name}</span>, {FOUNDER.role}
            </h2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {FOUNDER.credentials.map((c) => (
                <li key={c} className="flex items-start gap-3 text-[0.95rem] font-semibold leading-snug text-white">
                  <span className="mt-0.5 inline-flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[rgba(181,255,43,0.15)] text-[var(--accent)]">
                    <IconCheck size={14} />
                  </span>
                  {c}
                </li>
              ))}
            </ul>
            <div className="mt-6 space-y-3 text-base leading-relaxed text-white/70">
              {FOUNDER.story.slice(1).map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>
          </div>
          <div className="lp-expert-photo" aria-hidden="true">
            <span className="lp-expert-block" />
            <Image src={FOUNDER.photo} alt="" width={864} height={1152} unoptimized className="relative h-full w-full rounded-2xl object-cover" />
          </div>
        </div>
      </section>

      <section className="relative py-14 sm:py-20">
        <p className="lp-eyebrow text-center">Hecho para</p>
        <div className="lp-marquee mt-8" aria-label={`Hecho para: ${AUDIENCE_LINE.join(", ")}`}>
          {[0, 1].map((n) => (
            <div key={n} className="lp-track" aria-hidden={n === 1}>
              {AUDIENCE_LINE.map((a) => (
                <span key={a} className="flex items-center gap-10">
                  <span className="lp-big">{a}</span>
                  <IconStar size={26} className="lp-star" />
                </span>
              ))}
            </div>
          ))}
        </div>
        <div className="lp-marquee lp-marquee-rev mt-4" aria-hidden="true">
          {[0, 1].map((n) => (
            <div key={n} className="lp-track">
              {FEATURES_LINE.map((a) => (
                <span key={a} className="flex items-center gap-10">
                  <span className="lp-big lp-outline">{a}</span>
                  <IconStar size={26} className="lp-star" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      {v.src && (
        <section id="clase" className="relative mx-auto max-w-6xl px-6 pb-6 pt-4 sm:pt-10">
          <div className="mx-auto max-w-4xl">
            <VideoSlot src={v.src} poster={v.poster} title="Mira cómo es la clase" slot="clase-promo" />
          </div>
        </section>
      )}

      <section id="aprender" className="relative mx-auto max-w-6xl px-6 py-16 sm:py-24">
        <h2 className="lp-h2 lp-rise text-center">
          Lo que vas a <span className="lp-lime">aprender</span>
        </h2>
        <Spotlight className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CLASS_LEARN_DETAIL.map((item, i) => {
            const Icon = LEARN_ICONS[i];
            return (
              <div key={item.title} className="lp-card lp-rise p-6" style={{ "--i": i } as React.CSSProperties}>
                <span className="lp-icon">
                  <Icon />
                </span>
                <p className="mt-5 text-lg font-bold leading-snug tracking-tight text-white">{item.title}</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.text}</p>
              </div>
            );
          })}
        </Spotlight>
        <div className="mt-12 flex justify-center">
          <ClassCta primary where="clase-aprender" label="Registrarme a la clase ahora" className="w-full sm:w-auto" />
        </div>
      </section>

      <section id="detalles" className="relative mx-auto max-w-6xl px-6 py-16 sm:py-24">
        <h2 className="lp-h2 lp-rise text-center">
          Detalles de <span className="lp-lime">la clase</span>
        </h2>
        <ol className="lp-details mt-12">
          {CLASS_DETAILS.map((d, i) => (
            <li key={d.title} className="lp-rise" style={{ "--i": i } as React.CSSProperties}>
              <span className="lp-details-n">{i + 1}</span>
              <p className="mt-4 text-base font-bold tracking-tight text-white">{d.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{d.text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-12 flex justify-center">
          <ClassCta primary where="clase-detalles" label="Registrarme a la clase ahora" className="w-full sm:w-auto" />
        </div>
      </section>

      <section className="relative mx-auto max-w-5xl px-6 py-16 sm:py-24">
        <h2 className="lp-h2 lp-rise text-center">A quién ayudamos</h2>
        <Spotlight className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
          {SEGMENTS.map((s, i) => {
            const Icon = SEGMENT_ICONS[i];
            return (
              <div key={s.title} className={`lp-card lp-rise flex flex-col items-start gap-5 p-5 max-lg:last:col-span-2 sm:p-6 ${i < 3 ? "lg:col-span-2" : "lg:col-span-3"}`} style={{ "--i": i } as React.CSSProperties}>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white">
                  <Icon />
                </span>
                <p className="text-xl font-extrabold leading-tight tracking-tight text-white sm:text-2xl">{s.title}</p>
              </div>
            );
          })}
        </Spotlight>
      </section>

      <section id="bonos" className="relative mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="lp-offer lp-rise">
          <div className="lp-offer-art" aria-hidden="true">
            {CLASS_BONUSES.map((b, i) => {
              const Icon = BONUS_ICONS[i];
              return (
                <div key={b.title} className={`lp-offer-card ${i === 0 ? "lp-offer-card-a" : "lp-offer-card-b"}`}>
                  <span className="lp-offer-chip">Bono {i + 1}</span>
                  <Icon />
                  <p>{b.title}</p>
                </div>
              );
            })}
          </div>
          <div className="lp-offer-body">
            <FunnelsLogoMark className="h-9 w-9" />
            <p className="lp-eyebrow mt-5">Regístrate hoy</p>
            <p className="mt-2 text-3xl font-extrabold leading-tight tracking-tight text-[var(--accent)] sm:text-4xl">Clase gratuita + 2 bonos</p>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">Solo con tu nombre y tu correo. Sin tarjeta.</p>
            <ul className="mt-5 space-y-2 text-left text-sm font-semibold text-white">
              {CLASS_BONUSES.map((b) => (
                <li key={b.title} className="flex items-start gap-2.5">
                  <IconCheck size={16} className="mt-0.5 flex-none text-[var(--accent)]" />
                  {b.title}
                </li>
              ))}
            </ul>
            <div className="mt-7">
              <ClassCta primary where="clase-bonos" label="Registrarme a la clase ahora" className="w-full" />
            </div>
            <p className="mt-5 text-base font-bold leading-snug text-white">Empieza hoy y sal con tu sistema de ventas listo.</p>
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-5xl px-6 pb-24 pt-10">
        <div className="lp-close lp-rise px-6 py-16 text-center sm:py-20">
          <h2 className="lp-h2 mx-auto max-w-2xl">
            Mientras lo piensas, <span className="lp-lime">alguien escribe y nadie le responde.</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-ink-muted">Mira la clase y sal con un sistema de ventas listo para vender.</p>
          <div className="mt-9 flex justify-center">
            <ClassCta primary where="clase-cierre" label="Ver clase gratuita" className="w-full sm:w-auto" />
          </div>
        </div>
      </section>

      <footer className="relative border-t border-white/10 px-6 py-8 text-center text-sm text-ink-faint">Funnels Labs · Sistemas de ventas con IA</footer>
      <ClassSignupDialog />
    </main>
  );
}
