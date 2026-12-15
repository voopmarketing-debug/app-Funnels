"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

export type ReportStatus = "no_enviado" | "enviado" | "entregado" | "leido" | "fallido";
export type ReportRow = {
  conversationId: string;
  name: string;
  phone: string;
  stageName: string;
  status: ReportStatus;
  replied: boolean;
  error: string | null;
};

const STATUS_LABEL: Record<ReportStatus, string> = {
  no_enviado: "No enviado",
  enviado: "Enviado",
  entregado: "Entregado",
  leido: "Leído",
  fallido: "Fallido",
};
const STATUS_TONE: Record<ReportStatus, string> = {
  no_enviado: "bg-error/15 text-error",
  fallido: "bg-error/15 text-error",
  enviado: "bg-surface-2 text-ink-muted",
  entregado: "bg-accent/15 text-ink",
  leido: "bg-accent text-accent-ink",
};

type Filter = "total" | "enviado" | "entregado" | "leido" | "respondido" | "fallido";

// "Rendimiento de mensajes": clicking a tile filters the table below to those contacts (same as Kommo's report).
export function BroadcastReport({ businessId, rows, ctaUrl, clickCount }: { businessId: string; rows: ReportRow[]; ctaUrl: string | null; clickCount: number }) {
  const [filter, setFilter] = useState<Filter>("total");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const sent = rows.filter((r) => r.status !== "no_enviado").length;
    const delivered = rows.filter((r) => r.status === "entregado" || r.status === "leido").length;
    const read = rows.filter((r) => r.status === "leido").length;
    const replied = rows.filter((r) => r.replied).length;
    const failed = rows.filter((r) => r.status === "no_enviado" || r.status === "fallido").length;
    return { total: rows.length, enviado: sent, entregado: delivered, leido: read, respondido: replied, fallido: failed };
  }, [rows]);

  const pct = (n: number) => (rows.length === 0 ? "0%" : `${Math.round((n / rows.length) * 100)}%`);
  const tiles: { key: Filter; label: string; hint: string }[] = [
    { key: "total", label: "Total", hint: "Contactos a los que iba dirigida" },
    { key: "enviado", label: "Enviado", hint: "WhatsApp aceptó el mensaje" },
    { key: "entregado", label: "Entregado", hint: "Llegó al teléfono del contacto" },
    { key: "leido", label: "Leído", hint: "El contacto abrió el mensaje (solo cuenta si tiene confirmación de lectura activada)" },
    { key: "respondido", label: "Respondido", hint: "Te escribió después de recibirlo" },
    { key: "fallido", label: "Fallido", hint: "No se pudo enviar o entregar" },
  ];

  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => {
    const ok =
      filter === "total" ||
      (filter === "enviado" && r.status !== "no_enviado") ||
      (filter === "entregado" && (r.status === "entregado" || r.status === "leido")) ||
      (filter === "leido" && r.status === "leido") ||
      (filter === "respondido" && r.replied) ||
      (filter === "fallido" && (r.status === "no_enviado" || r.status === "fallido"));
    return ok && (!q || r.name.toLowerCase().includes(q) || r.phone.includes(q));
  });

  return (
    <section className="space-y-4 rounded-xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-ink">Rendimiento de mensajes</h2>
        {ctaUrl && (
          <p className="text-xs text-ink-muted">
            Clics al link: <span className="font-semibold text-ink">{clickCount}</span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map((t) => {
          const n = counts[t.key];
          const active = filter === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              title={t.hint}
              aria-pressed={active}
              className={`rounded-lg border px-3 py-2.5 text-left transition ${active ? "border-accent bg-accent/10" : "border-border bg-background hover:border-border-strong"}`}
            >
              <p className={`text-xs font-semibold ${active ? "text-accent" : "text-ink-muted"}`}>{t.label}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-ink">
                {t.key === "total" ? n : pct(n)}
                {t.key !== "total" && <span className="ml-1.5 text-xs font-medium text-ink-faint">{n}</span>}
              </p>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar contacto o teléfono…"
          aria-label="Buscar contacto o teléfono"
          className="h-9 w-0 min-w-0 flex-1 rounded-full border border-border bg-background px-3.5 text-sm text-ink outline-none focus:border-border-strong sm:max-w-xs sm:flex-none sm:w-full"
        />
        <span className="flex-none whitespace-nowrap text-xs text-ink-muted">
          {shown.length} {shown.length === 1 ? "contacto" : "contactos"}
        </span>
      </div>

      {/* On a phone the table is three columns that fit the screen (contact with its phone underneath, stage, status with "Respondió"); from `md` it shows all five. */}
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full table-fixed text-left text-sm md:min-w-[40rem] md:table-auto">
          <thead>
            <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wide text-ink-muted md:text-xs">
              <th className="w-[40%] px-2 py-2.5 md:w-auto md:px-4">Contacto</th>
              <th className="hidden px-4 py-2.5 md:table-cell">Teléfono</th>
              <th className="w-[27%] px-2 py-2.5 md:w-auto md:px-4">Etapa</th>
              <th className="hidden px-4 py-2.5 md:table-cell">Respondió</th>
              <th className="w-[33%] px-2 py-2.5 md:w-auto md:px-4">Estatus</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.conversationId} className="border-b border-border/70 last:border-0 hover:bg-surface-2/60">
                <td className="px-2 py-2.5 md:max-w-[16rem] md:px-4">
                  <Link href={`/dashboard/businesses/${businessId}/conversaciones?conv=${r.conversationId}`} className="block truncate font-semibold text-accent hover:underline">
                    {r.name}
                  </Link>
                  <span className="fl-mono block truncate text-[11px] text-ink-muted md:hidden">{r.phone}</span>
                </td>
                <td className="fl-mono hidden whitespace-nowrap px-4 py-2.5 text-xs text-ink-muted md:table-cell">{r.phone}</td>
                <td className="px-2 py-2.5 text-[11px] text-ink-muted md:whitespace-nowrap md:px-4 md:text-sm">
                  <span className="block truncate">{r.stageName}</span>
                </td>
                <td className="hidden whitespace-nowrap px-4 py-2.5 text-ink-muted md:table-cell">{r.replied ? "Sí" : "—"}</td>
                <td className="whitespace-nowrap px-2 py-2.5 md:px-4">
                  <span title={r.error ?? undefined} className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold md:px-2 md:text-xs ${STATUS_TONE[r.status]}`}>
                    {STATUS_LABEL[r.status]}
                  </span>
                  {r.replied && <span className="mt-1 block text-[11px] text-ink-muted md:hidden">Respondió</span>}
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-ink-muted">
                  Ningún contacto con este filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
