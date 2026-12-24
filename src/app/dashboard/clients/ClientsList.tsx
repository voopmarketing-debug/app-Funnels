"use client";

import { Icon } from "@/components/Icon";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { PageHead } from "../PageHead";
import { SubscriptionDatesEditor } from "./SubscriptionDatesEditor";
import { AddonGrantCell } from "./AddonGrantCell";
import { ResetPasswordButton } from "./ResetPasswordButton";
import { RenewalReminderButton } from "./RenewalReminderButton";
import { PendingCardStrip } from "./PendingCardStrip";
import type { ClientRow } from "@/lib/clientRows";

export type { ClientRow } from "@/lib/clientRows";

type Status = "nocard" | "trial" | "active" | "expiring" | "expired" | "unset";
const DAY_MS = 86_400_000;

const STATUS: Record<Status, { label: string; tone?: "lima" | "gris" | "coral" }> = {
  nocard: { label: "Sin tarjeta" },
  trial: { label: "En prueba", tone: "gris" },
  active: { label: "Mes activo", tone: "lima" },
  expiring: { label: "Por vencer", tone: "coral" },
  expired: { label: "Vencido", tone: "coral" },
  unset: { label: "Sin fecha" },
};

const FILTERS: { key: "all" | Status; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "active", label: "Mes activo" },
  { key: "trial", label: "En prueba" },
  { key: "expiring", label: "Por vencer" },
  { key: "expired", label: "Vencidos" },
  { key: "nocard", label: "Sin tarjeta" },
  { key: "unset", label: "Sin fecha" },
];

function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" }).format(new Date(iso));
}

function relative(iso: string | null, now: number): string {
  if (!iso) return "Sin actividad";
  const days = Math.floor((now - new Date(iso).getTime()) / DAY_MS);
  if (days <= 0) return "Hoy";
  if (days === 1) return "Ayer";
  if (days < 30) return `Hace ${days} días`;
  return `Hace ${Math.floor(days / 30)} ${Math.floor(days / 30) === 1 ? "mes" : "meses"}`;
}

function statusOf(endsAt: string | null, now: number): { status: Exclude<Status, "nocard" | "trial">; days: number | null } {
  if (!endsAt) return { status: "unset", days: null };
  const diff = new Date(endsAt).getTime() - now;
  if (diff <= 0) return { status: "expired", days: -Math.floor(-diff / DAY_MS) };
  const days = Math.ceil(diff / DAY_MS);
  if (days <= 7) return { status: "expiring", days };
  return { status: "active", days };
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

function waLink(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 ? `57${digits}` : digits}`;
}

/** What the client still has, for the bar: a paid month is 30 days, the trial about 10. */
function daysShare(days: number | null, status: Status): number {
  if (days === null || days <= 0) return 0;
  return Math.min(100, (days / (status === "trial" ? 10 : 30)) * 100);
}

export function ClientsList({ rows, nowIso, supportHost, children }: { rows: ClientRow[]; nowIso: string; supportHost: string; children: ReactNode }) {
  const now = new Date(nowIso).getTime();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | Status>("all");
  const [open, setOpen] = useState<string | null>(null);

  const enriched = useMemo(
    () =>
      rows.map((r) => {
        if (r.pendingCard) return { ...r, status: "nocard" as Status, days: null };
        const s = statusOf(r.endsAt, now);
        // A running trial is its own state; once it ends unpaid it shows as expired.
        return { ...r, ...s, status: (r.billing === "trial" && s.status !== "expired" ? "trial" : s.status) as Status };
      }),
    [rows, now],
  );
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: enriched.length };
    for (const r of enriched) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [enriched]);

  const pays = enriched.filter((r) => r.status === "active" || r.status === "expiring" || r.status === "unset");
  const mrr = pays.reduce((sum, r) => sum + r.priceUsd, 0);
  const trialMrr = enriched.filter((r) => r.status === "trial").reduce((sum, r) => sum + r.priceUsd, 0);

  const q = query.trim().toLowerCase();
  const visible = enriched.filter(
    (r) =>
      (filter === "all" || r.status === filter) &&
      (!q || [r.name, r.email, r.phone ?? "", ...r.lines.map((l) => l.name)].some((v) => v.toLowerCase().includes(q))),
  );

  // Leads to close first, then whoever needs attention, then the rest.
  const ORDER: Record<Status, number> = { nocard: 0, expired: 1, expiring: 2, trial: 3, unset: 4, active: 5 };
  const sorted = [...visible].sort((a, b) => ORDER[a.status] - ORDER[b.status]);

  return (
    <div className="pn-pagina">
      <PageHead title="Clientes">
        <label className="pn-busca cl-busca">
          <Icon name="search" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre, correo o negocio" aria-label="Buscar cliente" />
        </label>
        {children}
      </PageHead>

      <div className="cl-filtros">
        {FILTERS.filter((f) => f.key !== "unset" || counts.unset).map((f) => (
          <button key={f.key} type="button" className="cl-filtro" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
            <b>{(counts[f.key] ?? 0).toLocaleString("es-CO")}</b>
            {f.label}
          </button>
        ))}
        <div className="cl-filtro pn-gris">
          <b>US${mrr.toLocaleString("es-CO")}</b>
          {trialMrr ? `Al mes, +US$${trialMrr.toLocaleString("es-CO")} en pruebas` : "Ingreso al mes, aprox."}
        </div>
      </div>

      {sorted.length === 0 && <p className="pn-card text-ink-muted">{rows.length ? "No hay clientes con ese filtro." : "Todavía no hay clientes. Crea el primero."}</p>}

      <div className="grid gap-2">
        {sorted.map((r) => {
          const s = STATUS[r.status];
          const isOpen = open === r.userId;
          const connected = r.lines.filter((l) => l.whatsappConnected).length;
          const days = r.days ?? 0;
          // Who has to be chased: a plan nobody renews by itself, near its end or past it.
          const manualCharge = !r.autoRenew && !r.pendingCard && (r.status === "expiring" || r.status === "expired");
          const left =
            r.status === "nocard"
              ? `Se registró ${relative(r.joinedAt, now).toLowerCase()}`
              : r.status === "expired"
                ? `${r.billing === "trial" ? "La prueba terminó sin pago" : "Venció"} ${days === 0 ? "hoy" : `hace ${Math.abs(days)} ${Math.abs(days) === 1 ? "día" : "días"}`}`
                : r.status === "unset"
                  ? "Sin fecha de vencimiento"
                  : days === 1
                    ? "Le queda 1 día"
                    : `Le quedan ${days} días`;
          const business = r.lines.map((l) => l.name).join(", ") || r.name;
          return (
            <article key={r.userId} className="cl-cliente">
              <button type="button" onClick={() => setOpen(isOpen ? null : r.userId)} aria-expanded={isOpen} className="cl-fila">
                <span className="cl-sigla" aria-hidden="true">
                  {initials(business) || "?"}
                </span>
                <span className="cl-nombre">
                  <b>{business}</b>
                  <small>{r.name}</small>
                </span>
                <span className="pn-chip justify-self-start" data-tono={s.tone}>
                  {s.label}
                </span>
                <span className="cl-dias">
                  {left}
                  {manualCharge && ", cobro manual"}
                  <span className="pn-barra" data-tono={days <= 7 ? "coral" : undefined}>
                    <i style={{ width: `${daysShare(r.days, r.status)}%` }} />
                  </span>
                </span>
                <span className="cl-precio">{r.status === "nocard" ? "" : r.status === "trial" ? "Gratis" : `US$${r.priceUsd}`}</span>
                <span className="pn-btn" data-chico="">
                  {isOpen ? "Cerrar" : "Abrir"}
                </span>
              </button>

              {r.pendingCard && (isOpen || filter === "nocard") && (
                <PendingCardStrip
                  userId={r.userId}
                  name={r.name}
                  business={r.lines[0]?.name ?? r.name}
                  phone={r.phone}
                  openedCheckout={!!r.checkoutOpenedAt}
                  activationUrl={`https://${supportHost}/activar`}
                />
              )}

              {isOpen && (
                <div className="cl-ficha">
                  <div className="flex flex-wrap items-center gap-2">
                    {r.lines.map((l) => (
                      <Link key={l.businessId} href={`/dashboard/businesses/${l.businessId}`} className="pn-btn" data-tono="lima">
                        Entrar a {l.name}
                      </Link>
                    ))}
                    {r.phone && (
                      <a href={waLink(r.phone)} target="_blank" rel="noopener noreferrer" className="pn-btn">
                        <Icon name="chat" />
                        {r.phone}
                      </a>
                    )}
                    <a href={`mailto:${r.email}`} className="pn-btn min-w-0 !flex-initial">
                      <Icon name="mail" />
                      <span className="truncate">{r.email}</span>
                    </a>
                    <Link href="/dashboard/rentabilidad" className="pn-btn">
                      Ver su rentabilidad
                    </Link>
                    {r.location && (
                      <span className="flex items-center gap-1.5 text-sm text-ink-muted">
                        <Icon name="pin" />
                        {r.location}
                      </span>
                    )}
                  </div>

                  <dl className="cl-datos">
                    {[
                      { k: "Plan", v: `${r.planLabel}, US$${r.priceUsd}/mes${r.customPrice ? "*" : ""}` },
                      {
                        k: "Membresía",
                        v: r.pendingCard ? "Sin activar" : r.endsAt ? `${r.status === "trial" ? "Prueba hasta" : "Hasta"} ${fmtDate(r.endsAt)}` : "Sin fecha",
                        sub: r.startedAt ? `Desde ${fmtDate(r.startedAt)}` : undefined,
                      },
                      {
                        k: "Último pago",
                        v: r.lastPayment ? fmtDate(r.lastPayment) : r.pendingCard || r.billing === "trial" ? "Aún no" : "Manual",
                        sub: r.lastPayment
                          ? `Automático, ${r.paymentProvider}`
                          : r.status === "trial" && r.trialChargeAt
                            ? `Tarjeta registrada, cobro ${fmtDate(r.trialChargeAt)}`
                            : r.cardOnFile
                              ? "Tarjeta registrada"
                              : undefined,
                      },
                      {
                        k: "Atendidos este mes",
                        v: `${r.contacts.toLocaleString("es-CO")} de ${r.contactLimit?.toLocaleString("es-CO") ?? "∞"}`,
                        sub: r.contactLimit ? `${Math.round((r.contacts / r.contactLimit) * 100)}% de su cupo` : "Sin límite",
                      },
                      { k: "Líneas de WhatsApp", v: `${connected} de ${r.lines.length} conectada${r.lines.length === 1 ? "" : "s"}`, sub: `Plan: hasta ${r.lineLimit ?? "∞"}` },
                      { k: "Última actividad", v: relative(r.lastActivity, now), sub: `Equipo ${r.team}/${r.teamLimit ?? "∞"}, ${r.websites} página${r.websites === 1 ? "" : "s"}` },
                      { k: "Cliente desde", v: fmtDate(r.joinedAt), sub: r.addons.length ? `${r.addons.length} paquete${r.addons.length === 1 ? "" : "s"} activo${r.addons.length === 1 ? "" : "s"}` : undefined },
                    ].map((d) => (
                      <div key={d.k} className="cl-dato">
                        <dt>{d.k}</dt>
                        <dd>{d.v}</dd>
                        {d.sub && <dd>{d.sub}</dd>}
                      </div>
                    ))}
                  </dl>

                  <div className="cl-tareas">
                    <div className="cl-tarea">
                      <h3 className="pn-t">Membresía</h3>
                      <p>
                        {r.autoRenew
                          ? "Cobro automático: se renueva sola con cada pago. Cámbiala aquí solo en casos especiales."
                          : "Cobro manual: nadie lo cobra solo. Recibe avisos automáticos antes de vencer y renueva con un botón."}
                      </p>
                      {!r.autoRenew && !r.pendingCard && <RenewalReminderButton userId={r.userId} />}
                      {r.lines.map((l) => (
                        <div key={l.businessId} className="grid gap-2">
                          {r.lines.length > 1 && <p className="text-sm font-medium text-ink">{l.name}</p>}
                          <SubscriptionDatesEditor
                            businessId={l.businessId}
                            startedAt={l.startedAt ? new Date(l.startedAt) : null}
                            endsAt={l.endsAt ? new Date(l.endsAt) : null}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="cl-tarea">
                      <h3 className="pn-t">Paquetes extra</h3>
                      <AddonGrantCell
                        ownerUserId={r.userId}
                        active={r.addons.map((a) => ({ id: a.id, title: a.title, expiresAt: a.expiresAt ? fmtDate(a.expiresAt) : "" }))}
                      />
                    </div>
                    <div className="cl-tarea">
                      <h3 className="pn-t">Acceso</h3>
                      <p>Genera una contraseña nueva para entrar a revisar su cuenta o enviársela.</p>
                      <ResetPasswordButton userId={r.userId} />
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
      {rows.some((r) => r.customPrice) && <p className="text-sm text-ink-muted">* Precio especial definido en Rentabilidad.</p>}
    </div>
  );
}
