import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getFlowResults, type FlowResults, type Person } from "@/lib/automations/results";

const num = (n: number) => n.toLocaleString("es-CO");
const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—");

function Kpi({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "bad" }) {
  return (
    <div className="fl-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tone === "bad" ? "text-error" : "text-ink"}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-border">
      <div className="h-full rounded-full bg-accent" style={{ width: `${max > 0 && value > 0 ? Math.max(2, (value / max) * 100) : 0}%` }} />
    </div>
  );
}

function People({ people, extra }: { people: Person[]; extra: number }) {
  if (people.length === 0) return null;
  return (
    <p className="mt-1 flex flex-wrap gap-1.5 text-xs text-ink-muted">
      {people.map((p) => (
        <span key={p.id} className="rounded-full border border-border bg-surface-2 px-2 py-0.5">
          {p.name}
        </span>
      ))}
      {extra > 0 && <span className="px-1 py-0.5">y {num(extra)} más</span>}
    </p>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="fl-card p-4 sm:p-5">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      {hint && <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Report({ r }: { r: FlowResults }) {
  const maxStep = Math.max(1, ...r.steps.map((s) => s.reached));
  return (
    <>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Contactos" value={num(r.contacts)} hint={`${num(r.launches)} veces que empezó`} />
        <Kpi label="Respondieron" value={num(r.replied)} hint={`${pct(r.replied, r.contacts)} de los contactos`} />
        <Kpi label="Terminaron el flujo" value={num(r.completed)} hint={`${pct(r.completed, r.launches)} de los que empezaron`} />
        <Kpi label="Siguen dentro" value={num(r.running)} hint="Esperando una respuesta o un tiempo" />
        <Kpi label="Mensajes enviados" value={num(r.sent)} />
        <Kpi label="Entregados" value={num(r.delivered)} hint={`${pct(r.delivered, r.sent)} de los enviados`} />
        <Kpi label="Leídos" value={num(r.read)} hint={`${pct(r.read, r.sent)} de los enviados`} />
        <Kpi label="Fallos" value={num(r.failed + r.messagesFailed)} hint={`${num(r.failed)} flujos detenidos · ${num(r.messagesFailed)} mensajes`} tone={r.failed + r.messagesFailed > 0 ? "bad" : undefined} />
      </section>

      <Section title="Hasta dónde llega la gente" hint="Cuántos contactos pasaron por cada paso, en el orden del flujo.">
        {r.steps.every((s) => s.reached === 0) ? (
          <p className="text-sm text-ink-muted">Todavía no hay datos de pasos. Se anotan desde que este flujo atiende a un contacto.</p>
        ) : (
          <ol className="space-y-3">
            {r.steps.map((s) => (
              <li key={s.id}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-ink">
                    <span className="mr-2 tabular-nums text-ink-faint">{s.number}</span>
                    {s.title}
                  </span>
                  <span className="flex-none tabular-nums text-ink">{num(s.reached)}</span>
                </div>
                <div className="mt-1">
                  <Bar value={s.reached} max={maxStep} />
                </div>
              </li>
            ))}
          </ol>
        )}
      </Section>

      {r.menus.length > 0 && (
        <Section title="Qué opción tocó cada quien" hint="De los menús y botones del flujo: cuántos eligieron cada opción y quiénes.">
          <div className="space-y-6">
            {r.menus.map((m) => {
              const max = Math.max(1, ...m.options.map((o) => o.count));
              return (
                <div key={m.stepId}>
                  <p className="mb-3 text-sm font-semibold text-ink">{m.title}</p>
                  <ul className="space-y-3">
                    {m.options.map((o) => (
                      <li key={o.label}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="min-w-0 truncate text-ink">{o.label}</span>
                          <span className="flex-none tabular-nums text-ink">{num(o.count)}</span>
                        </div>
                        <div className="mt-1">
                          <Bar value={o.count} max={max} />
                        </div>
                        <People people={o.people} extra={o.extra} />
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      <Section title="Clics en los links" hint="Los links que el flujo envía en sus mensajes se miden solos. Cada contacto cuenta una vez por link.">
        {r.links.length === 0 ? (
          <p className="text-sm text-ink-muted">Todavía nadie abrió un link del flujo. Si el flujo envía links (por ejemplo tu agenda), aparecen aquí con quién los abrió.</p>
        ) : (
          <ul className="space-y-4">
            {r.links.map((l) => (
              <li key={l.url}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 break-all text-ink">{l.url}</span>
                  <span className="flex-none tabular-nums font-semibold text-ink">{num(l.count)}</span>
                </div>
                <People people={l.people} extra={l.extra} />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

export default async function FlowResultsPage({ params }: { params: Promise<{ id: string; automationId: string }> }) {
  const { id, automationId } = await params;
  const session = await auth();
  if (!session?.user?.id) return null;
  const membership = await prisma.membership.findUnique({ where: { userId_businessId: { userId: session.user.id, businessId: id } }, select: { role: true } });
  if (!membership) notFound();
  const results = await getFlowResults(id, automationId);
  if (!results) notFound();

  return (
    <div className="mx-auto max-w-[120rem] space-y-5">
      <div>
        <Link href={`/dashboard/businesses/${id}/automatizaciones`} className="text-sm text-ink-muted underline hover:text-ink">
          ← Automatizaciones
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold">{results.name}</h1>
          <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${results.enabled ? "bg-accent/15 text-ink" : "bg-surface-2 text-ink-muted"}`}>{results.enabled ? "Encendido" : "Apagado"}</span>
          <Link href={`/dashboard/businesses/${id}/automatizaciones/${automationId}`} className="text-sm font-semibold text-accent hover:underline">
            Abrir el flujo
          </Link>
        </div>
      </div>
      {results.launches === 0 && results.sent === 0 ? (
        <section className="fl-card p-6 text-sm text-ink-muted">Todavía nadie ha pasado por este flujo. Cuando empiece a atender contactos, aquí verás cuántos respondieron, qué opciones tocaron y quién abrió cada link.</section>
      ) : (
        <Report r={results} />
      )}
    </div>
  );
}
