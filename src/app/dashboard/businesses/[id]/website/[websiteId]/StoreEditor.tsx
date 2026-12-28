"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/Icon";
import { useWideScreen } from "@/components/useWideScreen";
import { fromPanelUrl } from "@/lib/panelBackLink";
import { saveStoreContent } from "@/lib/store/actions";
import { BENEFIT_ICONS, type StoreContent, type StoreLook } from "@/lib/store/content";
import { STORE_TEMPLATES } from "@/lib/store/templates";
import { FONT_OPTIONS } from "@/lib/websiteContent";
import { PublicLink } from "../PageAddress";
import { ImagePicker } from "./ImagePicker";
import { PublishControl } from "./PublishControl";
import { DomainSection } from "./WebsiteEditor";
import { TrackingSettings } from "./TrackingSettings";
import "./store.css";

const HERO: Record<StoreLook["hero"], string> = { foto: "Foto completa", mitad: "Mitad y mitad", marco: "Foto con marco", letras: "Letras grandes" };
const CARD: Record<StoreLook["card"], string> = { limpia: "Sin borde", caja: "Con borde", tono: "Con fondo" };
const ROUND: [number, string][] = [
  [0, "Rectas"],
  [8, "Suaves"],
  [16, "Redondas"],
  [28, "Muy redondas"],
];
const PERK: Record<(typeof BENEFIT_ICONS)[number], string> = { envio: "Camión", pago: "Tarjeta", chat: "Mensaje", cambio: "Cambio", sello: "Sello", hoja: "Hoja" };
type Part = "portada" | "inicio" | "estilo" | "ayuda" | "ajustes";
const PARTS: [Part, string][] = [
  ["portada", "Portada"],
  ["inicio", "Inicio"],
  ["estilo", "Estilo"],
  ["ayuda", "Políticas"],
  ["ajustes", "Ajustes"],
];
/** Which tab has the field a text of the page belongs to. */
const partOf = (key: string): Part => (/^(hero|name|logo|announcement)/.test(key) ? "portada" : "inicio");

/** The editor of an online store: what it says and how it looks on the left, the store itself on the right. */
export function StoreEditor({
  businessId,
  websiteId,
  name,
  slug,
  publicUrl,
  initial,
  initialWhatsapp,
  published,
  products,
  canCharge,
  customDomain,
  tracking,
}: {
  businessId: string;
  websiteId: string;
  name: string;
  slug: string;
  publicUrl: string;
  initial: StoreContent;
  initialWhatsapp: string;
  published: boolean;
  products: number;
  canCharge: boolean;
  customDomain: string | null;
  tracking: { metaPixelId: string | null; googleTagId: string | null };
}) {
  const router = useRouter();
  const [c, setC] = useState(initial);
  const [whatsapp, setWhatsapp] = useState(initialWhatsapp);
  const [saved, setSaved] = useState(() => initialWhatsapp + JSON.stringify(initial));
  const [part, setPart] = useState<Part>("portada");
  const wide = useWideScreen();
  const [picked, setDevice] = useState<"pc" | "cel" | null>(null);
  // On a phone, the store as a phone shows it.
  const device = picked ?? (wide === false ? "cel" : "pc");
  const [photo, setPhoto] = useState<"logo" | "hero" | "story" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const draft = JSON.stringify(c);
  const dirty = whatsapp + draft !== saved;

  // The preview is the real store, drawn by the server with what is on the screen.
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const t = setTimeout(() => formRef.current?.requestSubmit(), 450);
    return () => clearTimeout(t);
  }, [draft]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // A text touched on the page: its field, ready to write.
  const [wanted, setWanted] = useState<{ key: string } | null>(null);
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      const key = (e.data as { tienda?: unknown } | null)?.tienda;
      if (e.origin !== window.location.origin || typeof key !== "string") return;
      if (key === "hero.image" || key === "story.image" || key === "logo") return setPhoto(key === "logo" ? "logo" : key === "hero.image" ? "hero" : "story");
      // A new object each time: touching the same text twice goes back to its field.
      setWanted({ key });
      setPart(partOf(key));
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  useEffect(() => {
    if (!wanted) return;
    const el = document.querySelector<HTMLElement>(`[data-campo="${CSS.escape(wanted.key)}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    (el?.matches("input,textarea") ? el : el?.querySelector<HTMLElement>("input,textarea"))?.focus({ preventScroll: true });
  }, [wanted]);

  function save() {
    const sent = whatsapp + draft;
    setError(null);
    start(async () => {
      const res = await saveStoreContent(businessId, websiteId, c, whatsapp).catch(() => ({ ok: false as const, error: "No se pudo guardar. Intenta de nuevo." }));
      if (!res.ok) return setError(res.error);
      setSaved(sent);
      setDone(true);
      router.refresh();
    });
  }

  const look = (patch: Partial<StoreLook>) => setC((x) => ({ ...x, look: { ...x.look, ...patch } }));
  const text = (key: string, label: string, value: string, max: number, set: (v: string) => void, o: { rows?: number; hint?: string; placeholder?: string } = {}) => (
    <label className="te-campo">
      <span>{label}</span>
      {o.rows ? <textarea data-campo={key} rows={o.rows} maxLength={max} value={value} placeholder={o.placeholder} onChange={(e) => set(e.target.value)} /> : <input data-campo={key} maxLength={max} value={value} placeholder={o.placeholder} onChange={(e) => set(e.target.value)} />}
      {o.hint && <small>{o.hint}</small>}
    </label>
  );
  const picture = (which: "logo" | "hero" | "story", label: string, url: string | null) => (
    <div className="te-foto">
      <button type="button" onClick={() => setPhoto(which)} aria-label={`${url ? "Cambiar" : "Poner"} ${label.toLowerCase()}`}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- the owner's photo, any size
          <img src={url} alt="" />
        ) : (
          <Icon name="camera" size={22} />
        )}
      </button>
      <div>
        <b>{label}</b>
        <button type="button" className="pn-btn" data-chico="" onClick={() => setPhoto(which)}>
          {url ? "Cambiar" : "Poner"}
        </button>
      </div>
    </div>
  );
  const color = (key: "primary" | "bg" | "surface" | "text", label: string) => (
    <label className="te-color">
      <input type="color" value={c.look[key]} onChange={(e) => look({ [key]: e.target.value })} />
      <span>{label}</span>
    </label>
  );
  const choose = <T extends string | number>(label: string, value: T, options: [T, string][], set: (v: T) => void) => (
    <div className="te-campo">
      <span>{label}</span>
      <div className="te-ops" role="radiogroup" aria-label={label}>
        {options.map(([k, t]) => (
          <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => set(k)}>
            {t}
          </button>
        ))}
      </div>
    </div>
  );

  const pending3 = [
    products === 0 && { href: `/dashboard/businesses/${businessId}/productos`, text: "Agrega tus productos", hint: "Mientras tanto ves unos de ejemplo." },
    !canCharge && { href: `/dashboard/businesses/${businessId}/pedidos?ver=cobros`, text: "Elige cómo te pagan", hint: "Pago en línea, contraentrega o transferencia, y el valor del envío." },
  ].filter((x): x is { href: string; text: string; hint: string } => !!x);

  return (
    <div className="te-todo">
      <header className="te-cabeza">
        <Link href={`/dashboard/businesses/${businessId}/website`} className="pn-btn" data-solo="" aria-label="Volver a Sitio web">
          <span aria-hidden="true">←</span>
        </Link>
        <h1>{name}</h1>
        <div className="te-acciones">
          <a className="pn-btn" href={fromPanelUrl(publicUrl)} target="_blank" rel="noopener noreferrer">
            <Icon name="eye" /> Ver tienda
          </a>
          <PublishControl businessId={businessId} websiteId={websiteId} name={name} publicUrl={publicUrl} published={published} />
        </div>
      </header>

      {pending3.length > 0 && (
        <ul className="te-falta">
          {pending3.map((x) => (
            <li key={x.href}>
              <Link href={x.href} className="pn-card pn-lima">
                <b>{x.text}</b>
                <span>{x.hint}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="te-mesa">
        <div className="te-panel">
          <div className="fl-seg te-partes" role="radiogroup" aria-label="Qué editar">
            {PARTS.map(([k, t]) => (
              <button key={k} type="button" role="radio" aria-checked={part === k} className="fl-seg-item" onClick={() => setPart(k)}>
                {t}
              </button>
            ))}
          </div>

          <div className="te-campos">
            {part === "portada" && (
              <>
                {text("name", "Nombre de la tienda", c.name, 60, (v) => setC({ ...c, name: v }))}
                {picture("logo", "Logo", c.logo)}
                {text("hero.kicker", "Frase pequeña (opcional)", c.hero.kicker, 50, (v) => setC({ ...c, hero: { ...c.hero, kicker: v } }))}
                {text("hero.title", "Título", c.hero.title, 90, (v) => setC({ ...c, hero: { ...c.hero, title: v } }), { rows: 2 })}
                {text("hero.text", "Texto", c.hero.text, 240, (v) => setC({ ...c, hero: { ...c.hero, text: v } }), { rows: 3 })}
                {text("hero.cta", "Botón", c.hero.cta, 30, (v) => setC({ ...c, hero: { ...c.hero, cta: v } }))}
                {c.look.hero !== "letras" && picture("hero", "Foto de portada", c.hero.image)}
                {text("announcement", "Franja de arriba (opcional)", c.announcement, 120, (v) => setC({ ...c, announcement: v }), { placeholder: "Ej. Envío gratis desde $150.000", hint: "Pon aquí solo lo que de verdad cumples." })}
              </>
            )}

            {part === "inicio" && (
              <>
                {text("products.title", "Título de los productos", c.products.title, 60, (v) => setC({ ...c, products: { ...c.products, title: v } }))}
                {text("products.text", "Texto (opcional)", c.products.text, 160, (v) => setC({ ...c, products: { ...c.products, text: v } }))}
                <Check on={c.categories.show} label="Mostrar las categorías" onChange={(show) => setC({ ...c, categories: { ...c.categories, show } })} />
                {c.categories.show && text("categories.title", "Título de las categorías", c.categories.title, 60, (v) => setC({ ...c, categories: { ...c.categories, title: v } }))}

                <h2>Ventajas</h2>
                {c.benefits.map((b, i) => (
                  <fieldset key={i} className="te-grupo" data-campo={`benefits.${i}`}>
                    <div className="te-fila">
                      <select value={b.icon} aria-label="Dibujo" onChange={(e) => setC({ ...c, benefits: c.benefits.map((x, n) => (n === i ? { ...x, icon: e.target.value as typeof b.icon } : x)) })}>
                        {BENEFIT_ICONS.map((k) => (
                          <option key={k} value={k}>
                            {PERK[k]}
                          </option>
                        ))}
                      </select>
                      <input value={b.title} maxLength={40} aria-label="Ventaja" onChange={(e) => setC({ ...c, benefits: c.benefits.map((x, n) => (n === i ? { ...x, title: e.target.value } : x)) })} />
                      <button type="button" className="pn-btn" data-solo="" aria-label={`Quitar ${b.title}`} onClick={() => setC({ ...c, benefits: c.benefits.filter((_, n) => n !== i) })}>
                        <Icon name="trash" />
                      </button>
                    </div>
                    <input value={b.text} maxLength={120} aria-label="Explicación" onChange={(e) => setC({ ...c, benefits: c.benefits.map((x, n) => (n === i ? { ...x, text: e.target.value } : x)) })} />
                  </fieldset>
                ))}
                {c.benefits.length < 4 && (
                  <button type="button" className="pn-btn te-mas" data-chico="" onClick={() => setC({ ...c, benefits: [...c.benefits, { icon: "sello", title: "Nueva ventaja", text: "" }] })}>
                    <Icon name="plus" /> Agregar ventaja
                  </button>
                )}

                <h2>Tu historia</h2>
                <Check on={c.story.show} label="Mostrar esta parte" onChange={(show) => setC({ ...c, story: { ...c.story, show } })} />
                {c.story.show && (
                  <>
                    {text("story.title", "Título", c.story.title, 90, (v) => setC({ ...c, story: { ...c.story, title: v } }))}
                    {text("story.text", "Texto", c.story.text, 700, (v) => setC({ ...c, story: { ...c.story, text: v } }), { rows: 5 })}
                    {picture("story", "Foto", c.story.image)}
                  </>
                )}

                <h2>Preguntas frecuentes</h2>
                {c.faq.map((x, i) => (
                  <fieldset key={i} className="te-grupo" data-campo={`faq.${i}`}>
                    <div className="te-fila">
                      <input value={x.q} maxLength={120} aria-label="Pregunta" onChange={(e) => setC({ ...c, faq: c.faq.map((y, n) => (n === i ? { ...y, q: e.target.value } : y)) })} />
                      <button type="button" className="pn-btn" data-solo="" aria-label={`Quitar ${x.q}`} onClick={() => setC({ ...c, faq: c.faq.filter((_, n) => n !== i) })}>
                        <Icon name="trash" />
                      </button>
                    </div>
                    <textarea rows={3} value={x.a} maxLength={600} aria-label="Respuesta" onChange={(e) => setC({ ...c, faq: c.faq.map((y, n) => (n === i ? { ...y, a: e.target.value } : y)) })} />
                  </fieldset>
                ))}
                {c.faq.length < 12 && (
                  <button type="button" className="pn-btn te-mas" data-chico="" onClick={() => setC({ ...c, faq: [...c.faq, { q: "", a: "" }] })}>
                    <Icon name="plus" /> Agregar pregunta
                  </button>
                )}

                <h2>Pie de página</h2>
                {text("footer", "Texto", c.footer, 240, (v) => setC({ ...c, footer: v }), { rows: 2, placeholder: "Dirección, horario, NIT…" })}
                {text("instagram", "Instagram", c.instagram, 80, (v) => setC({ ...c, instagram: v }), { placeholder: "@tutienda" })}
              </>
            )}

            {part === "estilo" && (
              <>
                <div className="te-campo">
                  <span>Empezar desde un estilo</span>
                  <div className="te-estilos">
                    {STORE_TEMPLATES.map((t) => (
                      <button key={t.id} type="button" title={`${t.name}: ${t.niche}`} onClick={() => look(t.look)} style={{ background: t.look.bg, color: t.look.text, borderRadius: Math.min(t.look.radius, 16) }}>
                        <i style={{ background: t.look.primary }} />
                        <i style={{ background: t.look.surface }} />
                        {t.name}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="te-colores">
                  {color("primary", "Botones")}
                  {color("bg", "Fondo")}
                  {color("surface", "Fondo suave")}
                  {color("text", "Letra")}
                </div>
                {(["headingFont", "bodyFont"] as const).map((k) => (
                  <label key={k} className="te-campo">
                    <span>{k === "headingFont" ? "Letra de los títulos" : "Letra de los textos"}</span>
                    <select value={c.look[k]} onChange={(e) => look({ [k]: e.target.value as StoreLook["headingFont"] })}>
                      {FONT_OPTIONS.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                  </label>
                ))}
                {choose("Portada", c.look.hero, Object.entries(HERO) as [StoreLook["hero"], string][], (hero) => look({ hero }))}
                {choose("Tarjetas de producto", c.look.card, Object.entries(CARD) as [StoreLook["card"], string][], (card) => look({ card }))}
                {choose("Esquinas", ROUND.reduce((a, b) => (Math.abs(b[0] - c.look.radius) < Math.abs(a[0] - c.look.radius) ? b : a))[0], ROUND, (radius) => look({ radius }))}
              </>
            )}

            {part === "ayuda" && (
              <>
                <p className="te-nota">Tu cliente las lee antes de comprar. Si dejas una vacía, le decimos que te escriba.</p>
                {text("policies.shipping", "Envíos", c.policies.shipping, 3000, (v) => setC({ ...c, policies: { ...c.policies, shipping: v } }), { rows: 5, placeholder: "A qué ciudades envías, cuánto tarda y con qué transportadora." })}
                {text("policies.returns", "Cambios y devoluciones", c.policies.returns, 3000, (v) => setC({ ...c, policies: { ...c.policies, returns: v } }), { rows: 5, placeholder: "Cuántos días tiene para cambiar, en qué estado y quién paga el envío.", hint: "En Colombia, quien compra a distancia tiene 5 días hábiles para arrepentirse, con algunas excepciones. Consulta tu caso con tu abogado." })}
                {text("policies.privacy", "Privacidad", c.policies.privacy, 3000, (v) => setC({ ...c, policies: { ...c.policies, privacy: v } }), { rows: 5, placeholder: "Qué haces con los datos de tus clientes." })}
              </>
            )}

            {part === "ajustes" && (
              <>
                <PublicLink businessId={businessId} websiteId={websiteId} name={name} publicUrl={publicUrl} customDomain={customDomain} />
                {text("whatsapp", "WhatsApp de la tienda", whatsapp, 25, setWhatsapp, { placeholder: "+57 300 123 4567", hint: "A este número te escriben con dudas de un producto o de su pedido. Vacío: no sale el botón." })}
                <Link href={`/dashboard/businesses/${businessId}/pedidos?ver=cobros`} className="pn-btn te-mas">
                  <Icon name="money" /> Cobros y envíos
                </Link>
                <Link href={`/dashboard/businesses/${businessId}/productos`} className="pn-btn te-mas">
                  <Icon name="package" /> Productos
                </Link>
                <DomainSection businessId={businessId} websiteId={websiteId} customDomain={customDomain} />
                <TrackingSettings businessId={businessId} websiteId={websiteId} metaPixelId={tracking.metaPixelId} googleTagId={tracking.googleTagId} />
              </>
            )}
          </div>

          <div className="te-guardar" data-pendiente={dirty || undefined}>
            <button type="button" className="pn-btn pn-btn-lima" disabled={pending || !dirty} onClick={save}>
              {pending ? "Guardando…" : "Guardar cambios"}
            </button>
            {error ? (
              <p role="alert" className="text-error">
                {error}
              </p>
            ) : dirty ? (
              <p>Tus clientes todavía no ven estos cambios.</p>
            ) : (
              done && <p role="status">Guardado.</p>
            )}
          </div>
        </div>

        <div className="te-vista">
          <div className="fl-seg" role="radiogroup" aria-label="Tamaño de la vista">
            {(
              [
                ["pc", "Computador"],
                ["cel", "Celular"],
              ] as const
            ).map(([k, t]) => (
              <button key={k} type="button" role="radio" aria-checked={device === k} className="fl-seg-item" onClick={() => setDevice(k)}>
                {t}
              </button>
            ))}
          </div>
          <form ref={formRef} method="post" action={`/sitio/${slug}/vista?preview=1`} target="vista-tienda" hidden>
            <input type="hidden" name="draft" value={draft} readOnly />
          </form>
          <Preview device={device} />
          <p className="te-nota">Toca un texto o una foto de la tienda para cambiarlo.</p>
        </div>
      </div>

      {photo && (
        <ImagePicker
          businessId={businessId}
          title={photo === "logo" ? "Logo de tu tienda" : photo === "hero" ? "Foto de portada" : "Foto de tu historia"}
          help={photo === "logo" ? "Mejor con fondo transparente (PNG)." : "Horizontal y de buen tamaño se ve mejor."}
          current={photo === "logo" ? c.logo : photo === "hero" ? c.hero.image : c.story.image}
          onPick={(url) => {
            setC(photo === "logo" ? { ...c, logo: url } : photo === "hero" ? { ...c, hero: { ...c.hero, image: url } } : { ...c, story: { ...c.story, image: url } });
            setPhoto(null);
          }}
          onRemove={() => {
            setC(photo === "logo" ? { ...c, logo: null } : photo === "hero" ? { ...c, hero: { ...c.hero, image: null } } : { ...c, story: { ...c.story, image: null } });
            setPhoto(null);
          }}
          onClose={() => setPhoto(null)}
        />
      )}
    </div>
  );
}

function Check({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <div className="te-check">
      <span>{label}</span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} className="pn-switch" onClick={() => onChange(!on)}>
        <i />
      </button>
    </div>
  );
}

/** The store at the width of a computer or a phone, shrunk to the room there is. */
function Preview({ device }: { device: "pc" | "cel" }) {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setRoom(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const width = device === "pc" ? 1280 : 390;
  const scale = room ? Math.min(1, room / width) : 1;
  return (
    <div ref={box} className="te-marco">
      <iframe name="vista-tienda" title="Vista previa de tu tienda" style={{ width, height: `${100 / scale}%`, transform: `scale(${scale})`, marginLeft: Math.max(0, (room - width * scale) / 2) }} />
    </div>
  );
}
