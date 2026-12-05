"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FLOW_LIBRARY } from "@/lib/automations/flowLibrary";
import { RECIPE_PRESETS } from "./RecipeGallery";
import { NETWORK_LABEL, NetworkDot, TemplateArt, type Art, type Network } from "./TemplateArt";

// One gallery for everything ready-made, like Kommo's: a picture of what the
// customer reads, a title, and one click to start. Three kinds sit together:
//  · flows (WhatsApp conversations) → open in the editor, nothing saved yet
//  · automations by stage (WhatsApp templates sent on a schedule) → setup window
//  · comment replies (Facebook / Instagram) → the rule form, filled in

type Goal = "leads" | "info" | "nurture" | "work";
const GOALS: { key: Goal | "all"; label: string }[] = [
  { key: "all", label: "Todas las plantillas" },
  { key: "leads", label: "Conseguir clientes" },
  { key: "info", label: "Informar" },
  { key: "nurture", label: "Seguir y fidelizar" },
  { key: "work", label: "Ahorrar trabajo" },
];

const GREEN = { bg: "#dcf3c9", ink: "#4c9a2a" };
const PINK = { bg: "#ffd9e8", ink: "#d6478f" };
const YELLOW = { bg: "#ffe8b0", ink: "#d99a12" };
const BLUE = { bg: "#d7e0fb", ink: "#4560d6" };
const LILAC = { bg: "#e7defb", ink: "#7a52d4" };
const CYAN = { bg: "#cdeef2", ink: "#2a97a6" };

type Card = {
  id: string;
  kind: "flow" | "recipe" | "social";
  goal: Goal;
  networks: Network[];
  title: string;
  description: string;
  art: Art;
  /** Flow key, recipe key or comment-template key. */
  ref: string;
};

const FLOW_META: Record<string, { goal: Goal; art: Art }> = {
  "bienvenida-menu": { goal: "info", art: { ...GREEN, bubble: "¿En qué te ayudamos?", chips: ["Precios", "Agendar una cita", "Hablar con una persona"], sticker: "👋" } },
  "calificar-lead": { goal: "leads", art: { ...YELLOW, bubble: "¿Cuál es tu correo electrónico?", reply: "ana@correo.com", sticker: "✉️" } },
  "quiere-agendar": { goal: "leads", art: { ...BLUE, bubble: "Perfecto. Agenda tu cita aquí", reply: "¡Quiero una cita!", sticker: "📅" } },
  "pregunta-precio": { goal: "info", art: { ...PINK, bubble: "¿Qué te interesa?", chips: ["Ver precios", "Agendar", "Hablar con alguien"], sticker: "💬" } },
  "horario-ubicacion": { goal: "info", art: { ...CYAN, bubble: "Estamos en Calle 10 · Lun–Sáb 9 a 6", reply: "¿Dónde quedan?", sticker: "📍" } },
  "fuera-de-horario": { goal: "work", art: { ...LILAC, bubble: "Ahora estamos cerrados. Te atendemos mañana a las 8", reply: "Hola, ¿están?", sticker: "🌙" } },
  "encuesta-postventa": { goal: "nurture", art: { ...YELLOW, bubble: "¿Cómo te fue con tu compra?", chips: ["Muy bien", "Más o menos"], sticker: "⭐" } },
  "info-servicio": { goal: "info", art: { ...GREEN, bubble: "Te cuento cómo funciona. ¿Quieres una llamada?", reply: "Sí, claro", sticker: "📞" } },
};

const RECIPE_META: Record<string, { goal: Goal; art: Art }> = {
  seguimiento: { goal: "nurture", art: { ...PINK, bubble: "¿Aún quieres tu cita?", reply: "Sí, mañana", sticker: "⏰" } },
  promocion: { goal: "nurture", art: { ...YELLOW, bubble: "Esta semana 20% de descuento", reply: "¡Lo quiero!", sticker: "🛍️" } },
  bienvenida: { goal: "work", art: { ...GREEN, bubble: "¡Gracias por escribirnos! Ya te atendemos", sticker: "🙌" } },
  reactivar: { goal: "nurture", art: { ...LILAC, bubble: "Hace tiempo no hablamos. ¿Te ayudo con algo?", reply: "Hola, sí", sticker: "🔔" } },
  postventa: { goal: "nurture", art: { ...BLUE, bubble: "Gracias por tu compra. ¿Nos dejas tu reseña?", reply: "Con gusto", sticker: "⭐" } },
  "recordatorio-cita": { goal: "work", art: { ...CYAN, bubble: "Mañana tienes tu cita a las 10:00", reply: "Confirmo", sticker: "📅" } },
};

const SOCIAL: { key: string; goal: Goal; title: string; description: string; art: Art; networks: Network[] }[] = [
  { key: "info", goal: "leads", title: "Responde «info» en comentarios", description: "Quien comenta «info» o «precio» recibe una respuesta pública y un mensaje privado con tus datos.", networks: ["instagram", "facebook"], art: { ...PINK, bubble: "info", reply: "Te escribimos por privado", sticker: "💬" } },
  { key: "descuento", goal: "leads", title: "Envía un código de descuento", description: "Quien comente «descuento» recibe su código por mensaje privado.", networks: ["instagram", "facebook"], art: { ...YELLOW, bubble: "descuento", reply: "Tu código es: DESC20", sticker: "🎁" } },
  { key: "guia", goal: "leads", title: "Entrega una guía gratuita", description: "Comparte tu guía o catálogo con quien la pida en los comentarios.", networks: ["instagram", "facebook"], art: { ...BLUE, bubble: "guía", reply: "Aquí tienes tu guía", sticker: "📘" } },
  { key: "sorteo", goal: "nurture", title: "Sorteo con comentarios", description: "Confirma la participación a cada persona que comenta y súmala a tus contactos.", networks: ["instagram", "facebook"], art: { ...GREEN, bubble: "sorteo", reply: "¡Ya estás participando!", sticker: "🍀" } },
  { key: "reserva", goal: "leads", title: "Reservas desde un comentario", description: "Quien comenta «reserva» recibe tu enlace de agenda por privado.", networks: ["instagram", "facebook"], art: { ...LILAC, bubble: "reserva", reply: "Agenda aquí tu lugar", sticker: "📅" } },
  { key: "catalogo", goal: "info", title: "Envía tu catálogo", description: "Cuando comenten «catálogo» o «menú», se lo mandas por mensaje privado.", networks: ["instagram", "facebook"], art: { ...CYAN, bubble: "catálogo", reply: "Mira nuestros productos", sticker: "🛍️" } },
  { key: "webinar", goal: "leads", title: "Inscripciones a un evento", description: "Recoge inscritos a tu webinar o evento con una palabra en los comentarios.", networks: ["instagram", "facebook"], art: { ...YELLOW, bubble: "webinar", reply: "Reserva tu lugar", sticker: "🎟️" } },
];

function buildCards(): Card[] {
  const flows: Card[] = FLOW_LIBRARY.flatMap((f) => {
    const meta = FLOW_META[f.key];
    return meta ? [{ id: `flow-${f.key}`, kind: "flow" as const, goal: meta.goal, networks: ["whatsapp" as Network], title: f.title, description: f.description, art: meta.art, ref: f.key }] : [];
  });
  const recipes: Card[] = RECIPE_PRESETS.flatMap((p) => {
    const meta = RECIPE_META[p.key];
    return meta ? [{ id: `recipe-${p.key}`, kind: "recipe" as const, goal: meta.goal, networks: ["whatsapp" as Network], title: p.title, description: p.description, art: meta.art, ref: p.key }] : [];
  });
  const social: Card[] = SOCIAL.map((s) => ({ id: `social-${s.key}`, kind: "social", goal: s.goal, networks: s.networks, title: s.title, description: s.description, art: s.art, ref: s.key }));
  return [...flows, ...social, ...recipes];
}
const CARDS = buildCards();

const KIND_LABEL: Record<Card["kind"], string> = { flow: "Flujo", recipe: "Automatización por etapa", social: "Respuesta a comentarios" };
const pill = (on: boolean) => `rounded-lg border px-3.5 py-2 text-sm transition ${on ? "border-accent bg-accent/10 font-semibold text-ink" : "border-transparent bg-surface-2 text-ink-muted hover:text-ink"}`;

export function TemplateGallery({ businessId, canEdit, canRecipes }: { businessId: string; canEdit: boolean; canRecipes: boolean }) {
  const router = useRouter();
  const [goal, setGoal] = useState<Goal | "all">("all");
  const [network, setNetwork] = useState<Network | "all">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const base = `/dashboard/businesses/${businessId}`;

  const shown = CARDS.filter((c) => (goal === "all" || c.goal === goal) && (network === "all" || c.networks.includes(network)));

  const body = (c: Card) => (
    <>
      <div className="overflow-hidden transition duration-200 group-hover:brightness-[1.03]">
        <TemplateArt art={c.art} networks={c.networks} />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-faint">{busy === c.id ? "Abriendo…" : KIND_LABEL[c.kind]}</p>
        <h3 className="text-[15px] font-semibold leading-snug text-ink">{c.title}</h3>
        <p className="line-clamp-3 text-xs leading-relaxed text-ink-muted">{c.description}</p>
      </div>
    </>
  );
  const cardClass = "group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface text-left transition hover:border-accent hover:shadow-[0_12px_32px_-18px_rgba(var(--glow-accent),0.45)] focus-visible:border-accent disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:border-border disabled:hover:shadow-none";

  return (
    <section className="space-y-4" aria-labelledby="gallery-title">
      <div className="space-y-1">
        <h2 id="gallery-title" className="text-lg font-semibold text-ink">
          Plantillas listas
        </h2>
        <p className="text-sm text-ink-muted">Elige una, mírala y cámbiale lo que quieras. Si la cierras sin guardar, no queda nada.</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por objetivo">
        {GOALS.map((g) => (
          <button key={g.key} type="button" onClick={() => setGoal(g.key)} aria-pressed={goal === g.key} className={pill(goal === g.key)}>
            {g.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por canal">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-ink-faint">Canal</span>
        <button type="button" onClick={() => setNetwork("all")} aria-pressed={network === "all"} className={`${pill(network === "all")} !px-3 !py-1.5 !text-xs`}>
          Todos
        </button>
        {(["whatsapp", "instagram", "facebook"] as Network[]).map((n) => (
          <button key={n} type="button" onClick={() => setNetwork(n)} aria-pressed={network === n} className={`${pill(network === n)} inline-flex items-center gap-1.5 !px-3 !py-1.5 !text-xs`}>
            <NetworkDot network={n} size={16} />
            {NETWORK_LABEL[n]}
          </button>
        ))}
      </div>

      {!canRecipes && shown.some((c) => c.kind === "recipe") && <p className="rounded-xl border border-border px-4 py-3 text-sm text-ink-muted">Las automatizaciones por etapa necesitan el permiso de flujos y tu WhatsApp conectado.</p>}

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-border px-4 py-8 text-center text-sm text-ink-muted">No hay plantillas con ese filtro. Prueba con «Todas las plantillas».</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((c) => (
            <li key={c.id}>
              {c.kind === "social" ? (
                <Link href={`${base}/redes/comentarios/automaticas?plantilla=${encodeURIComponent(c.ref)}`} className={cardClass}>
                  {body(c)}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={c.kind === "flow" ? !canEdit || busy === c.id : !canRecipes}
                  onClick={() => {
                    if (c.kind === "flow") {
                      setBusy(c.id);
                      router.push(`${base}/automatizaciones/nuevo?plantilla=${encodeURIComponent(c.ref)}`);
                    } else window.dispatchEvent(new CustomEvent("fl-open-recipe", { detail: c.ref }));
                  }}
                  className={cardClass}
                >
                  {body(c)}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
