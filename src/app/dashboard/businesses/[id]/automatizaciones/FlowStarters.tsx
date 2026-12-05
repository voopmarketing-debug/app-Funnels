"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { draftFlowFromDescription } from "@/lib/automations/automationActions";
import { FLOW_LIBRARY, NICHE_LABELS, type LibraryNiche } from "@/lib/automations/flowLibrary";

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
  const [niche, setNiche] = useState<LibraryNiche | "all">("all");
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

  function startFromLibrary(key: string) {
    setBusy(key);
    router.push(`${newPage}?plantilla=${encodeURIComponent(key)}`);
  }

  const shown = FLOW_LIBRARY.filter((f) => niche === "all" || f.niche === niche);
  const chip = (active: boolean) => `rounded-full border px-3 py-1 text-xs font-semibold transition ${active ? "border-accent bg-accent text-accent-ink" : "border-border text-ink-muted hover:border-accent hover:text-ink"}`;

  return (
    <div className="space-y-6">
      <section className="fl-card-hero space-y-5 p-6" aria-labelledby="describe-title">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-accent/15 text-accent">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
              <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z" />
              <path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" />
            </svg>
          </span>
          <div className="min-w-0">
            <h2 id="describe-title" className="text-lg font-semibold text-ink">
              Cuéntanos qué quieres y lo armamos
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">Escríbelo como se lo explicarías a una persona. La IA arma el flujo y lo abres para revisarlo: no se guarda ni se enciende hasta que tú lo decidas.</p>
          </div>
        </div>
        <form onSubmit={describe} className="space-y-4">
          <div className="relative">
            <label htmlFor="flow-description" className="sr-only">
              Describe tu flujo
            </label>
            <textarea
              id="flow-description"
              ref={boxRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              maxLength={1200}
              disabled={!canEdit || busy === "ai"}
              placeholder="Ej. Cuando alguien pregunte por precios, mándale los servicios y ofrécele agendar una cita. Si dice que sí, mándale mi enlace de agenda y avísale a mi equipo."
              className="min-h-[10rem] w-full resize-y rounded-2xl border border-border bg-background px-4 py-3.5 text-[15px] leading-relaxed text-ink outline-none transition placeholder:text-ink-faint focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
            />
            <span className="pointer-events-none absolute bottom-3 right-4 text-[11px] tabular-nums text-ink-faint">{text.length}/1200</span>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setIdeasOpen((v) => !v)}
              aria-expanded={ideasOpen}
              disabled={!canEdit}
              className="inline-flex items-center gap-2 rounded-xl border border-border px-3.5 py-2 text-sm font-semibold text-ink transition hover:border-accent disabled:opacity-50"
            >
              Ver ideas para empezar
              <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-ink-muted">{IDEA_COUNT}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={`h-4 w-4 text-ink-muted transition ${ideasOpen ? "rotate-180" : ""}`} aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {ideasOpen && (
              <div className="max-h-80 space-y-4 overflow-y-auto rounded-2xl border border-border bg-background/60 p-3 sm:p-4">
                {IDEAS.map((g) => (
                  <div key={g.group} className="space-y-1.5">
                    <p className="px-1 text-[11px] font-bold uppercase tracking-wide text-ink-faint">{g.group}</p>
                    <ul className="space-y-1">
                      {g.items.map((idea) => (
                        <li key={idea}>
                          <button
                            type="button"
                            onClick={() => {
                              setText(idea);
                              setIdeasOpen(false);
                              setTimeout(() => boxRef.current?.focus(), 0);
                            }}
                            className="w-full rounded-xl border border-transparent px-3 py-2 text-left text-sm leading-snug text-ink-muted transition hover:border-accent/50 hover:bg-surface-2 hover:text-ink"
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
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-border/70 pt-4">
            <button type="submit" disabled={!canEdit || busy === "ai" || text.trim().length < 15} className="rounded-xl bg-accent px-6 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50">
              {busy === "ai" ? "Armando tu flujo…" : "Armar mi flujo"}
            </button>
            <span className="text-xs text-ink-muted">{busy === "ai" ? "Tarda unos 15 segundos." : text.trim().length < 15 ? "Escribe al menos una frase para empezar." : "Lo revisas antes de guardarlo."}</span>
          </div>
        </form>
        {error && (
          <p role="alert" className="rounded-xl border border-[#d03b3b]/40 bg-[#d03b3b]/10 px-4 py-3 text-sm text-ink">
            {error}
          </p>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="library-title">
        <div>
          <h2 id="library-title" className="text-lg font-semibold text-ink">
            Flujos listos para personalizar
          </h2>
          <p className="text-sm text-ink-muted">Ábrelo para verlo. Si te sirve, cámbiale los textos que dicen «(escribe aquí …)», guárdalo y enciéndelo. Si lo cierras sin guardar, no queda nada.</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por rubro">
          <button type="button" onClick={() => setNiche("all")} aria-pressed={niche === "all"} className={chip(niche === "all")}>
            Todos
          </button>
          {(Object.keys(NICHE_LABELS) as LibraryNiche[]).map((n) => (
            <button key={n} type="button" onClick={() => setNiche(n)} aria-pressed={niche === n} className={chip(niche === n)}>
              {NICHE_LABELS[n]}
            </button>
          ))}
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((f) => (
            <li key={f.key} className="fl-card flex flex-col justify-between gap-3 p-4">
              <div className="space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-faint">{NICHE_LABELS[f.niche]}</p>
                <h3 className="text-sm font-semibold text-ink">{f.title}</h3>
                <p className="text-xs leading-relaxed text-ink-muted">{f.description}</p>
              </div>
              <button type="button" disabled={!canEdit || busy === f.key} onClick={() => startFromLibrary(f.key)} className="self-start rounded-lg border border-border-strong px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent disabled:opacity-40">
                {busy === f.key ? "Abriendo…" : "Ver y usar este flujo"}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
