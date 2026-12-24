"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ContactAvatar } from "@/components/ContactAvatar";
import { Icon } from "@/components/Icon";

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
const STATUS_TONE: Record<ReportStatus, string | undefined> = { no_enviado: "coral", fallido: "coral", enviado: undefined, entregado: "gris", leido: "lima" };

type Filter = "total" | "enviado" | "entregado" | "leido" | "respondido" | "fallido";

// Pressing a bar (or a tab) leaves only those contacts in the list below.
export function BroadcastReport({ businessId, rows, clicks }: { businessId: string; rows: ReportRow[]; /** Presses on the measured link, or null without one. */ clicks: number | null }) {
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

  const bars: { key: Filter; label: string; hint: string }[] = [
    { key: "enviado", label: "Enviados", hint: "WhatsApp aceptó el mensaje" },
    { key: "entregado", label: "Recibidos", hint: "Llegó al teléfono del contacto" },
    { key: "leido", label: "Leídos", hint: "Lo abrieron (solo cuenta si tienen la confirmación de lectura activada)" },
    { key: "respondido", label: "Respondieron", hint: "Te escribieron después de recibirlo" },
  ];
  const tabs: { key: Filter; label: string }[] = [
    { key: "total", label: "Todos" },
    { key: "respondido", label: "Respondieron" },
    { key: "fallido", label: "Fallidos" },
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
    <>
      <ul className="df-barras">
        {bars.map((b) => {
          const n = counts[b.key];
          return (
            <li key={b.key}>
              <button type="button" title={b.hint} aria-pressed={filter === b.key} onClick={() => setFilter(filter === b.key ? "total" : b.key)} style={{ width: `max(${rows.length === 0 ? 0 : Math.round((n / rows.length) * 100)}%, 11.5rem)` }}>
                <span>{b.label}</span>
                <b>{n.toLocaleString("es-CO")}</b>
              </button>
            </li>
          );
        })}
      </ul>
      {clicks !== null && (
        <p className="text-ink-muted">
          <b className="text-ink">{clicks.toLocaleString("es-CO")}</b> {clicks === 1 ? "clic" : "clics"} en el link
        </p>
      )}

      <div className="df-quien">
        <div className="fl-seg" role="group" aria-label="Qué contactos ver">
          {tabs.map((t) => (
            <button key={t.key} type="button" className="fl-seg-item" aria-pressed={filter === t.key} onClick={() => setFilter(t.key)}>
              {t.label} {counts[t.key]}
            </button>
          ))}
        </div>
        {rows.length > 8 && (
          <label className="pn-busca">
            <Icon name="search" size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre o teléfono" aria-label="Buscar contacto o teléfono" />
          </label>
        )}
      </div>

      <ul className="df-gente">
        {shown.map((r) => (
          <li key={r.conversationId} className="pn-fila">
            <ContactAvatar name={r.name} phone={r.phone} />
            <span className="df-gente-t">
              <b>
                <Link href={`/dashboard/businesses/${businessId}/conversaciones?conv=${r.conversationId}`}>{r.name}</Link>
              </b>
              <small>{r.error && (r.status === "fallido" || r.status === "no_enviado") ? r.error : `${r.phone} · ${r.stageName}`}</small>
            </span>
            <span className="pn-chip" data-tono={r.replied ? "lima" : STATUS_TONE[r.status]} title={r.error ?? undefined}>
              {r.replied ? "Respondió" : STATUS_LABEL[r.status]}
            </span>
            <Link href={`/dashboard/businesses/${businessId}/conversaciones?conv=${r.conversationId}`} className="pn-btn" data-chico="">
              Abrir chat
            </Link>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="text-ink-muted">Ningún contacto con este filtro.</p>}
    </>
  );
}
