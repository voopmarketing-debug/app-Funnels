"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { FLOW_LIBRARY } from "@/lib/automations/flowLibrary";
import { RECIPE_PRESETS } from "./RecipeGallery";
import { NETWORK_LABEL, TemplateArt, type Art, type Network } from "./TemplateArt";

// One gallery for everything ready-made, like Kommo's: a picture of what the
// customer reads, a title, and one click to start. Three kinds sit together:
//  · flows (WhatsApp conversations) → open in the editor, nothing saved yet
//  · automations by stage (WhatsApp templates sent on a schedule) → setup window
//  · comment replies (Facebook / Instagram) → the rule form, filled in

type Goal = "leads" | "info" | "nurture" | "work";
const GOALS: { key: Goal | "all"; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "leads", label: "Conseguir clientes" },
  { key: "info", label: "Informar" },
  { key: "nurture", label: "Seguir y fidelizar" },
  { key: "work", label: "Ahorrar trabajo" },
];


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
  "bienvenida-menu": { goal: "info", art: { bubble: "¿En qué te ayudamos?", chips: ["Precios", "Agendar una cita", "Hablar con una persona"] } },
  "calificar-lead": { goal: "leads", art: { bubble: "¿Cuál es tu correo electrónico?", reply: "ana@correo.com" } },
  "quiere-agendar": { goal: "leads", art: { bubble: "Perfecto. Agenda tu cita aquí", reply: "¡Quiero una cita!" } },
  "pregunta-precio": { goal: "info", art: { bubble: "¿Qué te interesa?", chips: ["Ver precios", "Agendar", "Hablar con alguien"] } },
  "horario-ubicacion": { goal: "info", art: { bubble: "Estamos en Calle 10 · Lun–Sáb 9 a 6", reply: "¿Dónde quedan?" } },
  "fuera-de-horario": { goal: "work", art: { bubble: "Ahora estamos cerrados. Te atendemos mañana a las 8", reply: "Hola, ¿están?" } },
  "encuesta-postventa": { goal: "nurture", art: { bubble: "¿Cómo te fue con tu compra?", chips: ["Muy bien", "Más o menos"] } },
  "info-servicio": { goal: "info", art: { bubble: "Te cuento cómo funciona. ¿Quieres una llamada?", reply: "Sí, claro" } },
};

const RECIPE_META: Record<string, { goal: Goal; art: Art }> = {
  seguimiento: { goal: "nurture", art: { bubble: "¿Aún quieres tu cita?", reply: "Sí, mañana" } },
  promocion: { goal: "nurture", art: { bubble: "Esta semana 20% de descuento", reply: "¡Lo quiero!" } },
  bienvenida: { goal: "work", art: { bubble: "¡Gracias por escribirnos! Ya te atendemos" } },
  reactivar: { goal: "nurture", art: { bubble: "Hace tiempo no hablamos. ¿Te ayudo con algo?", reply: "Hola, sí" } },
  postventa: { goal: "nurture", art: { bubble: "Gracias por tu compra. ¿Nos dejas tu reseña?", reply: "Con gusto" } },
  "recordatorio-cita": { goal: "work", art: { bubble: "Mañana tienes tu cita a las 10:00", reply: "Confirmo" } },
};

const SOCIAL: { key: string; goal: Goal; title: string; description: string; art: Art; networks: Network[] }[] = [
  { key: "info", goal: "leads", title: "Responde «info» en comentarios", description: "Quien comenta «info» o «precio» recibe una respuesta pública y un mensaje privado con tus datos.", networks: ["instagram", "facebook"], art: { bubble: "info", reply: "Te escribimos por privado" } },
  { key: "descuento", goal: "leads", title: "Envía un código de descuento", description: "Quien comente «descuento» recibe su código por mensaje privado.", networks: ["instagram", "facebook"], art: { bubble: "descuento", reply: "Tu código es: DESC20" } },
  { key: "guia", goal: "leads", title: "Entrega una guía gratuita", description: "Comparte tu guía o catálogo con quien la pida en los comentarios.", networks: ["instagram", "facebook"], art: { bubble: "guía", reply: "Aquí tienes tu guía" } },
  { key: "sorteo", goal: "nurture", title: "Sorteo con comentarios", description: "Confirma la participación a cada persona que comenta y súmala a tus contactos.", networks: ["instagram", "facebook"], art: { bubble: "sorteo", reply: "¡Ya estás participando!" } },
  { key: "reserva", goal: "leads", title: "Reservas desde un comentario", description: "Quien comenta «reserva» recibe tu enlace de agenda por privado.", networks: ["instagram", "facebook"], art: { bubble: "reserva", reply: "Agenda aquí tu lugar" } },
  { key: "catalogo", goal: "info", title: "Envía tu catálogo", description: "Cuando comenten «catálogo» o «menú», se lo mandas por mensaje privado.", networks: ["instagram", "facebook"], art: { bubble: "catálogo", reply: "Mira nuestros productos" } },
  { key: "webinar", goal: "leads", title: "Inscripciones a un evento", description: "Recoge inscritos a tu webinar o evento con una palabra en los comentarios.", networks: ["instagram", "facebook"], art: { bubble: "webinar", reply: "Reserva tu lugar" } },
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
const TONES = ["gris", "lima", "oscuro"] as const;

/** The six on the main screen, each with a short name. */
const FEATURED: { id: string; title: string; tone: (typeof TONES)[number] }[] = [
  { id: "flow-bienvenida-menu", title: "Dar la bienvenida", tone: "gris" },
  { id: "flow-calificar-lead", title: "Pedir los datos", tone: "lima" },
  { id: "flow-quiere-agendar", title: "Agendar una cita", tone: "oscuro" },
  { id: "flow-pregunta-precio", title: "Responder precios", tone: "gris" },
  { id: "recipe-seguimiento", title: "Recuperar interesados", tone: "oscuro" },
  { id: "flow-encuesta-postventa", title: "Pedir una reseña", tone: "gris" },
];

/** Opens a template: the editor for a flow, its window for an automation by stage, the rule form for comments. */
function TemplateButton({ card, businessId, canEdit, canRecipes, className, children }: { card: Card; businessId: string; canEdit: boolean; canRecipes: boolean; className: string; children: (busy: boolean) => ReactNode }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const base = `/dashboard/businesses/${businessId}`;
  if (card.kind === "social")
    return (
      <Link href={`${base}/redes/comentarios/automaticas?plantilla=${encodeURIComponent(card.ref)}`} className={className}>
        {children(false)}
      </Link>
    );
  const allowed = card.kind === "flow" ? canEdit : canRecipes;
  return (
    <button
      type="button"
      title={allowed ? undefined : canEdit ? "Conecta tu WhatsApp para usarla" : "Necesitas el permiso de flujos"}
      disabled={!allowed || busy}
      onClick={() => {
        if (card.kind === "flow") {
          setBusy(true);
          router.push(`${base}/automatizaciones/nuevo?plantilla=${encodeURIComponent(card.ref)}`);
        } else window.dispatchEvent(new CustomEvent("fl-open-recipe", { detail: card.ref }));
      }}
      className={className}
    >
      {children(busy)}
    </button>
  );
}

export function FeaturedTemplates({ businessId, canEdit, canRecipes }: { businessId: string; canEdit: boolean; canRecipes: boolean }) {
  return (
    <section className="au-listos" aria-labelledby="listos-titulo">
      <div className="au-listos-h">
        <h2 id="listos-titulo">O empieza con uno listo</h2>
        <Link href={`/dashboard/businesses/${businessId}/automatizaciones?ver=plantillas`}>
          Ver los {CARDS.length}
          <span aria-hidden="true">→</span>
        </Link>
      </div>
      <ul>
        {FEATURED.map((f) => {
          const card = CARDS.find((c) => c.id === f.id);
          if (!card) return null;
          return (
            <li key={f.id}>
              <TemplateButton card={card} businessId={businessId} canEdit={canEdit} canRecipes={canRecipes} className={`au-listo ${f.tone === "oscuro" ? "" : `pn-${f.tone}`}`}>
                {(busy) => (
                  <>
                    <span className="au-listo-t">
                      <b>{busy ? "Abriendo…" : f.title}</b>
                      <i aria-hidden="true">
                        <Icon name="plus" size={16} />
                      </i>
                    </span>
                    <span className="au-listo-d" aria-hidden="true">
                      <span>{card.art.bubble}</span>
                      {card.art.reply && <span data-lado="cliente">{card.art.reply}</span>}
                      {card.art.chips?.slice(0, 2).map((c) => (
                        <span key={c} data-lado="boton">
                          {c}
                        </span>
                      ))}
                    </span>
                  </>
                )}
              </TemplateButton>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function TemplateGallery({ businessId, canEdit, canRecipes }: { businessId: string; canEdit: boolean; canRecipes: boolean }) {
  const [goal, setGoal] = useState<Goal | "all">("all");
  const [network, setNetwork] = useState<Network | "all">("all");

  const shown = CARDS.filter((c) => (goal === "all" || c.goal === goal) && (network === "all" || c.networks.includes(network)));

  return (
    <section className="grid min-w-0 grid-cols-1 gap-3" aria-label="Plantillas">
      <div className="flex min-w-0 max-w-full flex-wrap gap-2">
          <div className="fl-seg au-metas" role="group" aria-label="Filtrar por objetivo">
            {GOALS.map((g) => (
              <button key={g.key} type="button" onClick={() => setGoal(g.key)} aria-pressed={goal === g.key} className="fl-seg-item">
                {g.label}
              </button>
            ))}
          </div>
          <label className="pn-agente">
            <select value={network} onChange={(e) => setNetwork(e.target.value as Network | "all")} aria-label="Canal">
              <option value="all">Todos los canales</option>
              {(["whatsapp", "instagram", "facebook"] as Network[]).map((n) => (
                <option key={n} value={n}>
                  {NETWORK_LABEL[n]}
                </option>
              ))}
            </select>
          </label>
      </div>

      {!canRecipes && shown.some((c) => c.kind === "recipe") && <p className="text-sm text-ink-muted">Las automatizaciones por etapa necesitan el permiso de flujos y tu WhatsApp conectado.</p>}

      {shown.length === 0 ? (
        <p className="pn-card text-center text-ink-muted">No hay plantillas con ese filtro. Prueba con «Todas».</p>
      ) : (
        <ul className="au-lista">
          {shown.map((c, i) => (
            <li key={c.id}>
              <TemplateButton card={c} businessId={businessId} canEdit={canEdit} canRecipes={canRecipes} className="au-tarjeta">
                {(busy) => (
                  <>
                    <TemplateArt art={c.art} networks={c.networks} tone={TONES[i % 3]} />
                    <span className="au-lista-t">
                      <b>{busy ? "Abriendo…" : c.title}</b>
                      <span>{c.description}</span>
                      <small>{KIND_LABEL[c.kind]}</small>
                    </span>
                  </>
                )}
              </TemplateButton>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
