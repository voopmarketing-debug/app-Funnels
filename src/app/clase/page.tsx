import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FunnelsLogoMark } from "@/components/FunnelsLogoMark";
import { IconCheck } from "@/components/landing/Icons";
import { ClassCta, ClassInlineForm, ClassSignupDialog } from "@/components/landing/ClassSignup";
import { ScrollStage } from "@/components/landing/clase/ScrollStage";
import { VideoSlot } from "@/components/landing/VideoSlot";
import { CLASS_BONUSES, CLASS_LEARN, FOUNDER } from "@/lib/landingContent";
import { LANDING_VIDEOS } from "@/lib/landingVideos";
import "../oferta/landing.css";
import "./clase.css";

// Landing B: the same offer as /oferta, but the one action is to sign up for a free class (name + email, then WhatsApp).
// Five blocks on one fixed scene: the photo and the background never move, each scroll swaps the text and the floating cards.
// It is a test page next to /oferta, so it stays out of search engines.
export const metadata: Metadata = {
  title: "Funnels Labs · Clase gratuita: arma el sistema de ventas de tu negocio",
  description: "Una clase corta, dentro de la plataforma, para ver cómo se arma un sistema de ventas con IA que contesta, agenda y hace seguimiento por WhatsApp.",
  robots: { index: false, follow: false },
};

const NAV = [
  { href: "#juan", label: "Quién enseña" },
  { href: "#aprender", label: "Qué aprenderás" },
  { href: "#bonos", label: "Bonos" },
];

const STEP_IDS = ["inicio", "juan", "aprender", "bonos", "registro"];
const STEP_LABELS = ["Portada", "Quién enseña", "Qué aprenderás", "Adelanto y bonos", "Registro"];

export default function ClasePage() {
  const v = LANDING_VIDEOS.clase;

  // Always on screen, whatever block is in front: the photo, the glow, the floor and the sparks.
  const backdrop = (
    <>
      <div className="cz-glow" />
      <div className="cz-stars" />
      <div className="cz-floor" />
      <div className="cz-juan">
        <Image src={FOUNDER.photo} alt="" width={864} height={1152} priority unoptimized sizes="(min-width:900px) 440px, 90vw" />
      </div>
    </>
  );

  const steps: React.ReactNode[] = [
    /* 1 · Portada */
    <div key="inicio" className="cz-step-in">
      <p className="cz-eyebrow">Clase gratuita</p>
      <h1 className="cz-h1">
        Arma el sistema de ventas de tu negocio <span className="cz-hl">en una sola clase</span>
      </h1>
      <p className="cz-sub">Te enseño a montar el sistema que contesta, agenda y hace seguimiento por ti. Dentro de la plataforma, funcionando.</p>
      <ClassCta primary where="clase-hero" label="Ver clase gratuita" />
    </div>,

    /* 2 · Quién enseña */
    <div key="juan" className="cz-step-in">
      <p className="cz-eyebrow">Quién te va a enseñar</p>
      <h2 className="cz-h2">Aprende de quien ya manejó más de 100 millones en pauta</h2>
      <p className="cz-sub">
        Soy {FOUNDER.name}, {FOUNDER.role}. Anuncios, análisis y optimización de objetivos, y hoy con inteligencia artificial en todos esos procesos.
      </p>
      <aside className="cz-fl cz-fl-l cz-glass" aria-hidden="true">
        <small>Presupuesto de pauta</small>
        <strong>100M+</strong>
        <span>manejados en anuncios</span>
      </aside>
      <aside className="cz-fl cz-fl-r cz-glass" aria-hidden="true">
        <small>Growth marketing</small>
        <strong>Weibook · Bodytech</strong>
        <span>
          <IconCheck size={13} /> Ventas, análisis y objetivos
        </span>
      </aside>
    </div>,

    /* 3 · Lo que aprenderás */
    <div key="aprender" className="cz-step-in">
      <p className="cz-eyebrow">Lo que aprenderás</p>
      <h2 className="cz-h2">Un sistema de ventas completo, paso a paso</h2>
      <ul className="cz-chips">
        {CLASS_LEARN.map((item) => (
          <li key={item}>
            <IconCheck size={13} />
            {item}
          </li>
        ))}
      </ul>
      <figure className="cz-fl cz-fl-l cz-shot" aria-hidden="true">
        <Image src="/landing/chat-d.jpg" alt="" width={2150} height={1450} unoptimized sizes="260px" />
      </figure>
      <figure className="cz-fl cz-fl-r cz-shot" aria-hidden="true">
        <Image src="/landing/crm-d.jpg" alt="" width={2150} height={1450} unoptimized sizes="260px" />
      </figure>
    </div>,

    /* 4 · Adelanto y bonos */
    <div key="bonos" className="cz-step-in">
      <p className="cz-eyebrow">Adelanto y bonos</p>
      <h2 className="cz-h2">Mira un adelanto y llévate dos bonos</h2>
      <p className="cz-sub">Un adelanto de la clase y, al registrarte, la guía de 12 skills y el prompt maestro para tu página web.</p>
      {v.src && (
        <div className="cz-fl cz-fl-l cz-fl-video">
          <VideoSlot src={v.src} poster={v.poster} title="Mira cómo es la clase" slot="clase-promo" />
        </div>
      )}
      <aside className="cz-fl cz-fl-r cz-glass cz-bonus" aria-hidden="true">
        {CLASS_BONUSES.map((b, i) => (
          <div key={b.title}>
            <small>Bono {i + 1}</small>
            <strong>{b.title}</strong>
          </div>
        ))}
      </aside>
    </div>,

    /* 5 · Registro */
    <div key="registro" className="cz-step-in">
      <p className="cz-eyebrow">Tu lugar en la clase</p>
      <h2 className="cz-h2">Regístrate y recibe tu clase en minutos</h2>
      <p className="cz-sub">La ves cuando quieras y, si luego quieres armar tu sistema, ahí mismo eliges tu plan.</p>
      <ClassInlineForm where="clase-registro" />
      <aside className="cz-fl cz-fl-l cz-glass" aria-hidden="true">
        <small>Paso 01</small>
        <strong>Te registras</strong>
        <span>Con tu nombre y tu correo. Sin tarjeta.</span>
      </aside>
      <aside className="cz-fl cz-fl-r cz-glass" aria-hidden="true">
        <small>Paso 02</small>
        <strong>Recibes tu clase</strong>
        <span>Por correo y por WhatsApp, con tus dos bonos.</span>
      </aside>
    </div>,
  ];

  return (
    <main className="lp cz">
      <header className="cz-nav">
        <div className="cz-wrap cz-nav-in">
          <a href="#inicio" className="cz-brand">
            <FunnelsLogoMark className="h-7 w-7 flex-none" />
            <span>Funnels Labs</span>
          </a>
          <nav className="cz-links" aria-label="Secciones">
            {NAV.map((n) => (
              <a key={n.href} href={n.href}>
                {n.label}
              </a>
            ))}
          </nav>
          <ClassCta where="clase-nav" label="Registrarme" className="cz-nav-cta" />
        </div>
      </header>

      <ScrollStage backdrop={backdrop} steps={steps} ids={STEP_IDS} labels={STEP_LABELS} />

      <footer className="cz-footer">
        <div className="cz-wrap cz-footer-in">
          <a href="#inicio" className="cz-brand">
            <FunnelsLogoMark className="h-7 w-7 flex-none" />
            <span>Funnels Labs</span>
          </a>
          <p>Sistemas de ventas con IA para negocios que venden por WhatsApp.</p>
          <Link href="/login">Iniciar sesión</Link>
        </div>
        <p className="cz-wrap cz-copy">© {new Date().getFullYear()} Funnels Labs</p>
      </footer>
      <ClassSignupDialog />
    </main>
  );
}
