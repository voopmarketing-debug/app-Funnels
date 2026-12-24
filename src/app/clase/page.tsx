import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FunnelsLogoMark } from "@/components/FunnelsLogoMark";
import { IconCheck, IconGlobe, IconSpark } from "@/components/landing/Icons";
import { ClassCta, ClassInlineForm, ClassSignupDialog } from "@/components/landing/ClassSignup";
import { HeroGlow } from "@/components/landing/clase/HeroGlow";
import { CLASS_BONUSES, CLASS_LEARN_DETAIL, FOUNDER } from "@/lib/landingContent";
import { LEARN_VISUALS, REGISTER_STEPS } from "@/lib/claseContent";
import "../oferta/landing.css";
import "./clase.css";

// Landing B: the same offer as /oferta, but the one action is to sign up for a free class (name + email, then WhatsApp).
// Five blocks only. It is a test page next to /oferta, so it stays out of search engines.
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

// Lo que se resuelve con la plataforma: el problema y, al lado, lo que lo arregla.
const FIXES = [
  ["Clientes que escriben y nadie contesta", "Un agente de IA que responde al instante"],
  ["Interesados que se enfrían sin seguimiento", "CRM y automatizaciones que los retoman por ti"],
  ["Pauta sin saber qué funciona", "Métricas claras para decidir y escalar"],
] as const;

export default function ClasePage() {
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

      {/* 1 · Portada: la ciudad de noche; el verde brillante aparece donde pasa el cursor */}
      <section id="inicio" className="cz-hero">
        <div className="cz-bg" aria-hidden="true">
          <Image src="/landing/city.jpg" alt="" fill priority unoptimized sizes="100vw" className="cz-bg-img" />
          <Image src="/landing/city.jpg" alt="" fill unoptimized sizes="100vw" className="cz-bg-amb" />
          <Image src="/landing/city.jpg" alt="" fill unoptimized sizes="100vw" className="cz-bg-lit" />
          <div className="cz-fog cz-fog-a" />
          <div className="cz-fog cz-fog-b" />
          {/* Reflectores que barren el cielo; el primero termina en el logo proyectado sobre las nubes */}
          <div className="cz-luces">
            <div className="cz-haz cz-haz-logo">
              <i />
              <span className="cz-senal">
                <FunnelsLogoMark />
              </span>
            </div>
            {["b", "c", "d", "e"].map((k) => (
              <div key={k} className={`cz-haz cz-haz-${k}`}>
                <i />
              </div>
            ))}
          </div>
        </div>
        <HeroGlow />
        <div className="cz-wrap cz-hero-in">
          <span className="cz-pill">
            <FunnelsLogoMark className="h-5 w-5" />
            Clase gratuita
          </span>
          <h1 className="cz-h1">
            Arma el sistema de ventas de tu negocio <span className="cz-hl">en una sola clase</span>
          </h1>
          <p className="cz-sub">
            <span className="cz-sub-long">
              En una clase gratis te muestro, paso a paso, cómo armar el sistema de ventas de tu negocio con IA: contesta a tus clientes, agenda citas y les hace seguimiento <strong>aunque tú no estés</strong>. También creas tu sitio web y mucho más. Sales con un <strong>sistema listo para usar</strong>.
            </span>
            <span className="cz-sub-short">
              Te muestro cómo armar tu sistema de ventas con IA: contesta, agenda y hace seguimiento <strong>aunque no estés</strong>. Sales con todo <strong>listo para usar</strong>.
            </span>
          </p>
          <ClassCta primary where="clase-hero" label="Ver clase gratuita" />
        </div>
      </section>

      {/* 2 · Quién enseña */}
      <section id="juan" className="cz-sec cz-teach-sec">
        <div className="cz-wrap cz-teach">
          <div className="cz-teach-photo">
            <div className="cz-teach-stage">
              <Image src="/landing/juan-retrato.jpg" alt="Juan, CEO de Funnels Labs" fill unoptimized sizes="(min-width:900px) 544px, 90vw" />
              <div className="cz-teach-fade" aria-hidden="true" />
              <ul className="cz-tags" aria-hidden="true">
                <li>WhatsApp API</li>
                <li>Automatización</li>
                <li>Meta Ads</li>
                <li>Google Ads</li>
              </ul>
            </div>
            <aside className="cz-stat cz-stat-a" aria-hidden="true">
              <small>He manejado en pauta</small>
              <strong>+100 millones</strong>
            </aside>
            <aside className="cz-stat cz-stat-b" aria-hidden="true">
              <small>Growth partner</small>
              <strong>Weibook · Bodytech</strong>
            </aside>
          </div>
          <div className="cz-teach-copy">
            <p className="cz-eyebrow">Quién te va a enseñar</p>
            <h2 className="cz-h2">He manejado más de 100 millones en pauta. Ahora te enseño a no perder ventas</h2>
            <p className="cz-lead">
              Soy {FOUNDER.name}, {FOUNDER.role}. En Weibook y Bodytech vi cómo se pierden ventas porque <strong>nadie contesta a tiempo</strong>. Por eso creé una plataforma donde un agente de IA <strong>conoce todos tus productos y servicios</strong>: responde, vende, agenda y hace seguimiento por ti, las 24 horas.
            </p>
            <ul className="cz-fix">
              {FIXES.map(([pain, fix]) => (
                <li key={pain}>
                  <span className="cz-fix-pain">{pain}</span>
                  <span className="cz-fix-sol">
                    <IconCheck size={15} />
                    {fix}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 3 · Lo que aprenderás */}
      <section id="aprender" className="cz-sec cz-sec-alt">
        <div className="cz-wrap cz-center">
          <p className="cz-eyebrow">Lo que aprenderás</p>
          <h2 className="cz-h2">Un sistema de ventas completo, paso a paso</h2>
          <div className="cz-grid">
            {CLASS_LEARN_DETAIL.map((item, i) => {
              const shot = LEARN_VISUALS[i];
              return (
                <article key={item.title} className="cz-card">
                  <div className="cz-card-vis" aria-hidden="true">
                    {shot ? (
                      <Image src={shot} alt="" width={2150} height={1450} unoptimized sizes="(min-width:900px) 360px, 90vw" />
                    ) : (
                      <div className="cz-kpi">
                        <p className="cz-kpi-head">
                          <span>Tus campañas</span>
                          <em>Datos de ejemplo</em>
                        </p>
                        <div className="cz-kpi-tiles">
                          <div>
                            <small>Mensajes</small>
                            <strong>128</strong>
                          </div>
                          <div>
                            <small>Citas</small>
                            <strong>34</strong>
                          </div>
                          <div>
                            <small>Costo por cita</small>
                            <strong>$12.400</strong>
                          </div>
                        </div>
                        <ul className="cz-kpi-bars">
                          <li>
                            <span>Meta Ads</span>
                            <i style={{ width: "82%" }} />
                            <b>21 citas</b>
                          </li>
                          <li>
                            <span>Google Ads</span>
                            <i style={{ width: "42%" }} />
                            <b>13 citas</b>
                          </li>
                        </ul>
                        <p className="cz-kpi-tip">
                          <IconCheck size={13} /> Qué ajustar: más presupuesto a Meta Ads
                        </p>
                      </div>
                    )}
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4 · Bonos */}
      <section id="bonos" className="cz-sec cz-sec-bonus">
        <div className="cz-wrap cz-center">
          <p className="cz-eyebrow">Bonos incluidos</p>
          <h2 className="cz-h2">
            Regístrate y llévate
            <br />
            <span className="cz-hl">dos bonos gratis</span>
          </h2>
          <p className="cz-lead">Además de la clase, te llegan al correo y por WhatsApp apenas te registras.</p>
          <div className="cz-bonus">
            {CLASS_BONUSES.map((b, i) => {
              const Icon = i === 0 ? IconSpark : IconGlobe;
              return (
                <article key={b.title} className={`cz-bonus-card cz-bonus-${i === 0 ? "a" : "b"}`}>
                  <span className="cz-bonus-chip">Bono {i + 1}</span>
                  <span className="cz-bonus-icon" aria-hidden="true">
                    <Icon size={30} />
                  </span>
                  <h3>{b.title}</h3>
                  <p>{b.text}</p>
                  <span className="cz-bonus-free">
                    <IconCheck size={14} /> Incluido con tu registro
                  </span>
                </article>
              );
            })}
          </div>
          <div className="cz-bonus-cta">
            <ClassCta primary where="clase-bonos" label="Registrarme a la clase ahora" />
          </div>
        </div>
      </section>

      {/* 5 · Registro */}
      <section id="registro" className="cz-sec cz-sec-alt cz-last">
        <div className="cz-wrap cz-center">
          <p className="cz-eyebrow">Tu lugar en la clase</p>
          <h2 className="cz-h2">Regístrate y recibe tu clase en minutos</h2>
          <ol className="cz-steps">
            {REGISTER_STEPS.map((s, i) => (
              <li key={s.title}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="cz-form-wrap">
            <ClassInlineForm where="clase-registro" />
          </div>
        </div>
      </section>

      <footer className="cz-footer">
        <div className="cz-wrap cz-footer-in">
          <a href="#inicio" className="cz-brand">
            <FunnelsLogoMark className="h-7 w-7 flex-none" />
            <span>Funnels Labs</span>
          </a>
          <p>Sistemas de ventas con IA para negocios</p>
          <Link href="/login">Iniciar sesión</Link>
        </div>
        <p className="cz-wrap cz-copy">© {new Date().getFullYear()} Funnels Labs</p>
      </footer>
      <ClassSignupDialog />
    </main>
  );
}
