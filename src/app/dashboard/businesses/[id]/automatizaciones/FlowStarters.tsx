"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Icon } from "@/components/Icon";
import { draftFlowFromDescription } from "@/lib/automations/automationActions";

// Starting a flow without a blank canvas: describe it in your own words and the
// AI builds a draft that opens in the editor. Nothing is created until the
// person presses Guardar there.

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
  const ideas = useRef<HTMLDialogElement>(null);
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
    <section className="pn-card pn-lima au-pide" aria-labelledby="pide-titulo">
      <div className="au-pide-h">
        <h2 id="pide-titulo">¿Qué quieres automatizar?</h2>
        <button type="button" onClick={() => ideas.current?.showModal()} disabled={!canEdit || busy === "ai"} className="pn-btn" data-chico="">
          Ver {IDEA_COUNT} ideas
        </button>
      </div>
      <form onSubmit={describe}>
        <textarea
          ref={boxRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Cuéntanos qué quieres y armamos el flujo"
          rows={1}
          maxLength={1200}
          disabled={!canEdit || busy === "ai"}
          placeholder="Si preguntan por precios, mándales la lista"
        />
        <button type="submit" disabled={!canEdit || busy === "ai" || short} className="pn-btn pn-btn-lima">
          <Icon name="sparkles" size={16} />
          {busy === "ai" ? "Armando…" : "Armar mi flujo"}
        </button>
      </form>
      {busy === "ai" && (
        <p role="status" className="au-pide-n">
          Tarda unos 15 segundos. Lo revisas antes de encenderlo.
        </p>
      )}
      {error && (
        <p role="alert" className="au-error">
          {error}
        </p>
      )}
      <dialog ref={ideas} className="pn-dialogo au-ideas">
        <h2>Ideas para empezar</h2>
        <div className="au-ideas-g">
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
                        ideas.current?.close();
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
      </dialog>
    </section>
  );
}
