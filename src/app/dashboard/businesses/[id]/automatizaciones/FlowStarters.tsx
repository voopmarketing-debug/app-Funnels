"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Icon } from "@/components/Icon";
import { draftFlowFromDescription } from "@/lib/automations/automationActions";

// Two ways to start a flow without a blank canvas: describe it in your own
// words (the AI builds a draft), or take one of the ready-made flows. Both end
// in the editor. Nothing is created until the person presses Guardar there:
// opening one just to look at it leaves no trace.

// Ideas to start from, by what the flow is for. Picking one fills the box; the person edits it.
const IDEAS: { group: string; items: string[] }[] = [
  {
    group: "Bienvenida",
    items: [
      "A cada chat nuevo salúdalo y pregúntale qué busca con un menú: precios, agendar o hablar con una persona",
      "Cuando alguien escriba por primera vez, preséntate, cuéntale en dos frases qué hacemos y pregúntale en qué podemos ayudarle",
    ],
  },
  {
    group: "Ventas",
    items: [
      "Cuando pregunten por precios, mándales una lista de servicios y ofréceles agendar una cita",
      "Si preguntan por un servicio, mándales su descripción y ofréceles agendar una cita",
      "Cuando escriban «comprar» o «pedido», pregúntales qué producto quieren y avisa a mi equipo",
    ],
  },
  {
    group: "Citas",
    items: [
      "Cuando escriban «cita» o «agendar», mándales mi enlace de agenda y márcalos como «Quiere cita»",
      "Pregúntales qué día prefieren, guarda la respuesta en las notas y avisa a mi equipo",
    ],
  },
  {
    group: "Datos del contacto",
    items: [
      "Pídeles el nombre y el correo a los contactos nuevos y avísame cuando terminen",
      "Pregúntales su presupuesto con tres opciones y ponles una etiqueta según lo que elijan",
    ],
  },
  {
    group: "Atención",
    items: [
      "Si escriben fuera de horario, diles que los atiendo mañana a las 8",
      "Cuando alguien pida hablar con una persona, avisa a mi equipo y pausa la IA en ese chat",
      "Si preguntan por la dirección o el horario, mándales dónde estamos y ofréceles agendar",
    ],
  },
  {
    group: "Después de la compra",
    items: ["Cuando alguien diga que ya compró, agradécele y pídele que nos deje su reseña"],
  },
];
const IDEA_COUNT = IDEAS.reduce((n, g) => n + g.items.length, 0);

export function FlowStarters({ businessId, canEdit }: { businessId: string; canEdit: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [ideasOpen, setIdeasOpen] = useState(false);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const newPage = `/dashboard/businesses/${businessId}/automatizaciones/nuevo`;

  function describe(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("ai");
    startTransition(async () => {
      const res = await draftFlowFromDescription(businessId, text);
      if (!res.ok) {
        setBusy(null);
        return setError(res.error);
      }
      // The draft travels to the editor in this browser tab; the server keeps nothing yet.
      try {
        const token = `${new Date().getTime()}`;
        sessionStorage.setItem(`fl-flow-draft-${token}`, JSON.stringify({ name: res.name, triggers: res.triggers, flow: res.flow }));
        router.push(`${newPage}?borrador=${token}`);
      } catch {
        setBusy(null);
        setError("No se pudo abrir el borrador en este navegador. Inténtalo de nuevo.");
      }
    });
  }

  const short = text.trim().length < 15;

  return (
    <section className="pn-card pn-gris au-pide">
      <form onSubmit={describe}>
        <span className="au-pide-i" aria-hidden="true">
          <Icon name="sparkles" size={22} />
        </span>
        <label htmlFor="flow-description" className="sr-only">
          Cuéntanos qué quieres y armamos el flujo
        </label>
        <textarea
          id="flow-description"
          ref={boxRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={text.length > 90 ? 4 : 2}
          maxLength={1200}
          disabled={!canEdit || busy === "ai"}
          placeholder="Cuéntanos qué quieres. Ej: si preguntan por precios, mándales la lista y ofréceles una cita"
        />
        <button type="submit" disabled={!canEdit || busy === "ai" || short} className="pn-btn pn-btn-lima">
          {busy === "ai" ? "Armando…" : "Armar mi flujo"}
        </button>
      </form>
      <div className="au-pide-pie">
        <button type="button" onClick={() => setIdeasOpen((v) => !v)} aria-expanded={ideasOpen} disabled={!canEdit} className="pn-btn" data-chico="">
          {ideasOpen ? "Cerrar ideas" : `Ver ${IDEA_COUNT} ideas`}
        </button>
        <span>{busy === "ai" ? "Tarda unos 15 segundos." : "Lo revisas antes de guardarlo o encenderlo."}</span>
      </div>
      {error && (
        <p role="alert" className="au-error">
          {error}
        </p>
      )}
      {ideasOpen && (
        <div className="au-ideas">
          {IDEAS.map((g) => (
            <div key={g.group}>
              <h3>{g.group}</h3>
              <ul>
                {g.items.map((idea) => (
                  <li key={idea}>
                    <button
                      type="button"
                      onClick={() => {
                        setText(idea);
                        setIdeasOpen(false);
                        setTimeout(() => boxRef.current?.focus(), 0);
                      }}
                    >
                      {idea}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
