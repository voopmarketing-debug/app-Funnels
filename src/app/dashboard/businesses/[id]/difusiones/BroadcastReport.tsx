"use client";

import { useState } from "react";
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
  no_enviado: "No le llegó",
  enviado: "Enviado",
  entregado: "Le llegó",
  leido: "Lo leyó",
  fallido: "No le llegó",
};
const STATUS_TONE: Record<ReportStatus, string | undefined> = { no_enviado: "coral", fallido: "coral", enviado: undefined, entregado: "gris", leido: "gris" };

type Filter = "respondieron" | "leyeron" | "llego" | "no";
// Someone who answered did get it and read it, even when WhatsApp never sent the notice.
const PASSES: Record<Filter, (r: ReportRow) => boolean> = {
  respondieron: (r) => r.replied,
  leyeron: (r) => r.replied || r.status === "leido",
  llego: (r) => r.replied || r.status === "entregado" || r.status === "leido",
  no: (r) => !r.replied && (r.status === "no_enviado" || r.status === "fallido"),
};
const GROUPS: { key: Filter; label: string; title: string; tone?: "lima" | "gris"; hint: string }[] = [
  { key: "respondieron", label: "Te respondieron", title: "Quién te respondió", tone: "lima", hint: "Te escribieron después de recibirlo" },
  { key: "leyeron", label: "Lo leyeron", title: "Quién lo leyó", tone: "gris", hint: "Solo cuenta a quienes tienen activada la confirmación de lectura" },
  { key: "llego", label: "Les llegó", title: "A quién le llegó", hint: "Llegó al celular de la persona" },
  { key: "no", label: "No les llegó", title: "A quién no le llegó", hint: "WhatsApp no pudo entregarlo" },
];

// Four numbers in plain words; pressing one leaves only those people in the list below.
export function BroadcastReport({ businessId, rows, clicks }: { businessId: string; rows: ReportRow[]; /** Presses on the measured link, or null without one. */ clicks: number | null }) {
  const [filter, setFilter] = useState<Filter | null>(() => (rows.some((r) => r.replied) ? "respondieron" : null));
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => (!filter || PASSES[filter](r)) && (!q || r.name.toLowerCase().includes(q) || r.phone.includes(q)));

  return (
    <>
      <ul className="df-numeros">
        {GROUPS.map((g) => (
          <li key={g.key}>
            <button type="button" className={`pn-card ${g.tone ? `pn-${g.tone}` : ""}`} title={g.hint} aria-pressed={filter === g.key} onClick={() => setFilter(filter === g.key ? null : g.key)}>
              <span>{g.label}</span>
              <b>{rows.filter(PASSES[g.key]).length.toLocaleString("es-CO")}</b>
            </button>
          </li>
        ))}
      </ul>
      {clicks !== null && (
        <p className="text-ink-muted">
          <b className="text-ink">{clicks.toLocaleString("es-CO")}</b> {clicks === 1 ? "clic" : "clics"} en el link
        </p>
      )}

      <section className="pn-card df-personas">
        <header>
          <h2 className="pn-t">{GROUPS.find((g) => g.key === filter)?.title ?? "Todas las personas"}</h2>
          {filter && (
            <button type="button" className="pn-btn" data-chico="" onClick={() => setFilter(null)}>
              Ver todas
            </button>
          )}
          {rows.length > 8 && (
            <label className="pn-busca">
              <Icon name="search" size={16} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre o teléfono" aria-label="Buscar persona o teléfono" />
            </label>
          )}
        </header>

        <ul className="df-gente">
          {shown.map((r) => (
            <li key={r.conversationId} className="pn-fila">
              <ContactAvatar name={r.name} phone={r.phone} />
              <span className="df-gente-t">
                <b>
                  <Link href={`/dashboard/businesses/${businessId}/conversaciones?conv=${r.conversationId}`}>{r.name}</Link>
                </b>
                <small>{r.error && (r.status === "fallido" || r.status === "no_enviado") ? r.error : `${r.phone}, ${r.stageName}`}</small>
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
        {shown.length === 0 && <p className="text-ink-muted">Nadie en este grupo.</p>}
      </section>
    </>
  );
}
