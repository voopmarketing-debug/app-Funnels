"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { draftFlowFromDescription } from "@/lib/automations/automationActions";
import { FLOW_LIBRARY, NICHE_LABELS, type LibraryNiche } from "@/lib/automations/flowLibrary";

// Two ways to start a flow without a blank canvas: describe it in your own
// words (the AI builds a draft), or take one of the ready-made flows. Both end
// in the editor. Nothing is created until the person presses Guardar there:
// opening one just to look at it leaves no trace.

const EXAMPLES = [
  "Cuando pregunten por precios, mándales una lista de servicios y ofréceles agendar una cita",
  "Pídeles el nombre y el correo a los contactos nuevos y avísame cuando terminen",
  "Si escriben fuera de horario, diles que los atiendo mañana a las 8",
];

export function FlowStarters({ businessId, canEdit }: { businessId: string; canEdit: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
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
      <section className="fl-card-hero space-y-3 p-5" aria-labelledby="describe-title">
        <div>
          <h2 id="describe-title" className="text-lg font-semibold text-ink">
            Cuéntanos qué quieres y lo armamos
          </h2>
          <p className="text-sm text-ink-muted">Escríbelo como se lo explicarías a una persona. La IA arma el flujo y lo abres para revisarlo: no se guarda ni se enciende hasta que tú lo decidas.</p>
        </div>
        <form onSubmit={describe} className="space-y-3">
          <label htmlFor="flow-description" className="sr-only">
            Describe tu flujo
          </label>
          <textarea
            id="flow-description"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={1200}
            disabled={!canEdit || busy === "ai"}
            placeholder="Ej. Cuando alguien pregunte por precios, mándale los servicios y ofrécele agendar una cita."
            className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink outline-none focus:border-accent disabled:opacity-60"
          />
          <div className="flex flex-wrap items-center gap-2">
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" onClick={() => setText(ex)} disabled={!canEdit} className="max-w-full truncate rounded-full border border-border px-3 py-1 text-xs text-ink-muted transition hover:border-accent hover:text-ink disabled:opacity-50">
                {ex}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={!canEdit || busy === "ai" || text.trim().length < 15} className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50">
              {busy === "ai" ? "Armando tu flujo…" : "Armar mi flujo"}
            </button>
            {busy === "ai" && <span className="text-xs text-ink-muted">Tarda unos 15 segundos.</span>}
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
