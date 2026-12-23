import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FunnelsLogoMark } from "@/components/FunnelsLogoMark";
import { IconCheck } from "@/components/landing/Icons";
import { ClassCta, ClassInlineForm, ClassSignupDialog } from "@/components/landing/ClassSignup";
import { LearnCarousel } from "@/components/landing/clase/LearnCarousel";
import { LossCalculator } from "@/components/landing/clase/LossCalculator";
import { NicheTabs } from "@/components/landing/clase/NicheTabs";
import { VideoSlot } from "@/components/landing/VideoSlot";
import { CLASS_BONUSES, FOUNDER } from "@/lib/landingContent";
import { CHANNELS_TODAY, CLASS_CASES, REGISTER_STEPS, SYSTEM_OUTPUT } from "@/lib/claseContent";
import { LANDING_VIDEOS } from "@/lib/landingVideos";
import "../oferta/landing.css";
import "./clase.css";

// Landing B: the same offer as /oferta, but the one action is to sign up for a free class (name + email, then WhatsApp).
// It is a test page next to /oferta, so it stays out of search engines.
export const metadata: Metadata = {
  title: "Funnels Labs · Clase gratuita: arma el sistema de ventas de tu negocio",
  description: "Una clase corta, dentro de la plataforma, para ver cómo se arma un sistema de ventas con IA que contesta, agenda y hace seguimiento por WhatsApp.",
  robots: { index: false, follow: false },
};

const NAV = [
  { href: "#aprender", label: "Qué aprenderás" },
  { href: "#negocio", label: "Para quién es" },
  { href: "#clase", label: "Ver cómo funciona" },
  { href: "#costo", label: "Lo que te cuesta" },
  { href: "#juan", label: "Quién enseña" },
];

export default function ClasePage() {
  const v = LANDING_VIDEOS.clase;
  return (
    <main className="lp cz">
      <header className="cz-nav">
        <div className="cz-wrap cz-nav-in">
          <a href="#inicio" className="cz-brand">
            <FunnelsLogoMark className="h-8 w-8 flex-none" />
            <span>Funnels Labs</span>
          </a>
          <nav className="cz-links" aria-label="Secciones">
            {NAV.map((n) => (
              <a key={n.href} href={n.href}>
                {n.label}
              </a>
            ))}
          </nav>
          <ClassCta where="clase-nav" label="Registrarme a la clase" className="cz-nav-cta" />
        </div>
      </header>

      {/* 1 · Portada */}
      <section id="inicio" className="cz-hero">
        <div className="cz-hero-photo" aria-hidden="true">
          <Image src={FOUNDER.photo} alt="" width={864} height={1152} priority unoptimized sizes="(min-width:1024px) 50vw, 100vw" />
        </div>
        <div className="cz-wrap cz-hero-in">
          <div className="cz-hero-copy">
            <p className="cz-eyebrow">Clase gratuita · Sistema de ventas con IA</p>
            <h1 className="cz-h cz-h-hero">
              En algún lugar de tu WhatsApp, un cliente está intentando comprarte algo.
            </h1>
            <p className="cz-lead">
              Simplemente, nadie le contesta a tiempo. En una sola clase te enseño a armar el sistema de ventas que contesta, agenda y hace seguimiento por ti. Dentro de la plataforma, funcionando.
            </p>
            <ClassInlineForm where="clase-hero" />
          </div>
          <div className="cz-hero-cards" aria-hidden="true">
            <div className="cz-glass">
              <div className="cz-glass-head">
                <b>Cliente nuevo</b>
                <span className="cz-pill">Alta intención de compra</span>
              </div>
              <p className="cz-glass-sub">Escribió hace 3 horas</p>
              <p className="cz-glass-quote">“¿Cuánto cuesta y tienen cupo esta semana?”</p>
            </div>
            <div className="cz-glass">
              <p className="cz-label">Conversaciones sin responder</p>
              {["¿Tienen disponibilidad mañana?", "Quiero más información", "¿Hacen envíos?"].map((q, i) => (
                <div key={q} className="cz-glass-row">
                  <span>{q}</span>
                  <em>{["hace 5 h", "hace 1 día", "hace 2 días"][i]}</em>
                </div>
              ))}
            </div>
            <div className="cz-glass cz-glass-alert">
              <b>Una venta se está enfriando.</b>
              <span>Nadie respondió. El cliente ya está mirando otras opciones.</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2 · Por qué confiar */}
      <section className="cz-white">
        <div className="cz-wrap">
          <p className="cz-eyebrow cz-eyebrow-dark">Por qué confiar en esta clase</p>
          <div className="cz-stat-grid">
            <div className="cz-stat">
              <p className="cz-stat-n">100M+</p>
              <p className="cz-stat-cap">manejados en presupuesto de pauta</p>
            </div>
            <ul className="cz-checks">
              {[...FOUNDER.credentials, "La clase se ve dentro de la plataforma, con el sistema funcionando."].map((c) => (
                <li key={c}>
                  <span>
                    <IconCheck size={14} />
                  </span>
                  {c}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 3 · Para quién es */}
      <section id="negocio" className="cz-dark cz-dots">
        <div className="cz-wrap">
          <div className="cz-split">
            <h2 className="cz-h">Tu negocio es distinto. La clase se adapta.</h2>
            <p className="cz-lead">Encuentra el tuyo y mira qué cambia cuando alguien contesta, agenda y hace seguimiento por ti.</p>
          </div>
          <NicheTabs />
        </div>
      </section>

      {/* 4 · Lo que vas a aprender */}
      <section id="aprender" className="cz-gray">
        <div className="cz-wrap">
          <div className="cz-split cz-split-top">
            <div>
              <p className="cz-eyebrow cz-eyebrow-dark">Lo que vas a aprender</p>
              <h2 className="cz-h cz-h-dark">Un sistema de ventas completo. Explicado paso a paso.</h2>
              <p className="cz-lead cz-lead-dark">Todo lo que ves en la clase es la plataforma real, la misma que usan los negocios que ya venden con ella.</p>
            </div>
            <div className="cz-laptop" aria-hidden="true">
              <Image src="/landing/chat-d.jpg" alt="" width={2150} height={1450} unoptimized sizes="(min-width:1024px) 560px, 100vw" />
            </div>
          </div>
          <LearnCarousel />
        </div>
      </section>

      {/* 5 · El verdadero problema */}
      <section className="cz-dark cz-dots">
        <div className="cz-wrap">
          <p className="cz-eyebrow">El verdadero problema</p>
          <div className="cz-split">
            <h2 className="cz-h">Cuatro canales. Nadie responde a tiempo.</h2>
            <p className="cz-lead">Tus clientes te escriben por WhatsApp, Instagram, Facebook y tu página web. Cada mensaje sin respuesta es una venta que se enfría. Con el sistema, todo llega a un solo lugar y se atiende.</p>
          </div>
          <div className="cz-flow">
            <div>
              <p className="cz-label">Hoy, en tus canales</p>
              <div className="cz-mono-cards">
                {CHANNELS_TODAY.map((c) => (
                  <div key={c.label} className="cz-mono-card">
                    <div>
                      <small>{c.label}</small>
                      <span>{c.line}</span>
                    </div>
                    <em>{c.tag}</em>
                  </div>
                ))}
              </div>
            </div>
            <div className="cz-hub" aria-hidden="true">
              <span className="cz-hub-ring" />
              <FunnelsLogoMark className="cz-hub-logo" />
            </div>
            <div>
              <p className="cz-label">Lo que recibes a cambio</p>
              <div className="cz-out-card">
                <p className="cz-out-title">Un sistema que atiende por ti</p>
                {SYSTEM_OUTPUT.map((r) => (
                  <div key={r.label} className="cz-out-row">
                    <span>{r.label}</span>
                    <em>{r.value}</em>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="cz-eyebrow cz-sub">Lo que verás en la clase</p>
          <div className="cz-cases">
            {CLASS_CASES.map((c) => (
              <div key={c.title} className="cz-case">
                <h3>{c.title}</h3>
                <p>{c.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6 · Míralo tú mismo */}
      {v.src && (
        <section id="clase" className="cz-white cz-center">
          <div className="cz-wrap">
            <p className="cz-eyebrow cz-eyebrow-dark">Mira cómo funciona</p>
            <h2 className="cz-h cz-h-dark">Míralo tú mismo.</h2>
            <p className="cz-lead cz-lead-dark cz-lead-center">Un adelanto de la clase, para que veas de qué se trata antes de registrarte.</p>
            <div className="cz-monitor">
              <div className="cz-monitor-screen">
                <VideoSlot src={v.src} poster={v.poster} title="Mira cómo es la clase" slot="clase-promo" />
              </div>
              <span className="cz-monitor-stand" aria-hidden="true" />
            </div>
          </div>
        </section>
      )}

      {/* 7 · Lo que te cuesta */}
      <section id="costo" className="cz-white cz-center cz-calc-sec">
        <div className="cz-wrap">
          <p className="cz-eyebrow cz-eyebrow-dark">Lo que te cuesta</p>
          <h2 className="cz-h cz-h-dark">Los mensajes sin responder te están costando ventas.</h2>
          <p className="cz-lead cz-lead-dark cz-lead-center">Pon tus números y mira cuánto dinero se queda en el camino cada mes.</p>
          <LossCalculator />
        </div>
      </section>

      {/* 8 · Qué pasa al registrarte */}
      <section className="cz-dark cz-dots">
        <div className="cz-wrap cz-split cz-split-top">
          <div>
            <p className="cz-eyebrow">Lo que pasa al registrarte</p>
            <h2 className="cz-h">¿Listo para ver la clase?</h2>
            <p className="cz-lead">Registrarte toma un minuto. Esto es lo que pasa después.</p>
            <div className="cz-btn-row">
              <ClassCta primary where="clase-pasos" label="Registrarme a la clase ahora" />
            </div>
          </div>
          <ol className="cz-steps">
            {REGISTER_STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="cz-step-n">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 9 · Registro + bonos */}
      <section className="cz-gray cz-center">
        <div className="cz-wrap">
          <p className="cz-eyebrow cz-eyebrow-dark">Convierte tus conversaciones en ventas</p>
          <h2 className="cz-h cz-h-dark">Tus clientes ya te escriben. Sé el primero en responderles.</h2>
          <p className="cz-lead cz-lead-dark cz-lead-center">Regístrate a la clase gratuita y recibe, además, dos bonos.</p>
          <div className="cz-form-wrap">
            <ClassInlineForm where="clase-registro" light />
          </div>
          <div className="cz-bonus">
            {CLASS_BONUSES.map((b, i) => (
              <div key={b.title}>
                <span>Bono {i + 1}</span>
                <h3>{b.title}</h3>
                <p>{b.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10 · Quién enseña */}
      <section id="juan" className="cz-white">
        <div className="cz-wrap cz-juan">
          <div className="cz-juan-photo">
            <Image src={FOUNDER.photo} alt={`${FOUNDER.name}, ${FOUNDER.role}`} width={864} height={1152} unoptimized sizes="(min-width:900px) 440px, 100vw" />
          </div>
          <div>
            <p className="cz-eyebrow cz-eyebrow-dark">Quién te va a enseñar</p>
            <h2 className="cz-h cz-h-dark">
              {FOUNDER.name}, {FOUNDER.role}.
            </h2>
            <div className="cz-story">
              {FOUNDER.story.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>
            <div className="cz-btn-row">
              <ClassCta primary where="clase-juan" label="Registrarme a la clase ahora" />
            </div>
          </div>
        </div>
      </section>

      {/* 11 · Cierre */}
      <section className="cz-black cz-center">
        <div className="cz-wrap">
          <h2 className="cz-h cz-h-close">No persigas a tus clientes. Haz que te escriban.</h2>
          <div className="cz-btn-row cz-btn-row-center">
            <ClassCta primary where="clase-cierre" label="Registrarme a la clase ahora" />
            <a href="#aprender" className="cz-outline">
              Ver qué voy a aprender
            </a>
          </div>
        </div>
      </section>

      <footer className="cz-footer">
        <div className="cz-wrap cz-footer-in">
          <div>
            <a href="#inicio" className="cz-brand">
              <FunnelsLogoMark className="h-8 w-8 flex-none" />
              <span>Funnels Labs</span>
            </a>
            <p>Sistemas de ventas con IA para negocios que venden por WhatsApp.</p>
          </div>
          <div>
            <p className="cz-label">La clase</p>
            {NAV.map((n) => (
              <a key={n.href} href={n.href}>
                {n.label}
              </a>
            ))}
          </div>
          <div>
            <p className="cz-label">Funnels Labs</p>
            <Link href="/login">Iniciar sesión</Link>
          </div>
        </div>
        <p className="cz-wrap cz-copy">© {new Date().getFullYear()} Funnels Labs</p>
      </footer>
      <ClassSignupDialog />
    </main>
  );
}
