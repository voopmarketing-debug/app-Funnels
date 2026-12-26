"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ContactAvatar } from "@/components/ContactAvatar";
import { Icon } from "@/components/Icon";
import type { SummaryPart } from "@/lib/broadcastSummary";

export type BroadcastListItem = {
  id: string;
  title: string;
  when: string;
  state: "bien" | "mal" | "espera";
  parts: SummaryPart[];
  /** A few of those who answered. */
  faces: { conversationId: string; name: string | null; phone: string }[];
  text: string;
  /** What to do with it, instead of opening it. */
  action?: ReactNode;
};

const LOOK = { bien: ["check", "lima"], mal: ["warn", "coral"], espera: ["clock", undefined] } as const;

/** Each broadcast told in one sentence. Pressing it opens the detail. */
export function BroadcastList({ businessId, title, items }: { businessId: string; title: string; items: BroadcastListItem[] }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = items.filter((b) => !q || b.title.toLowerCase().includes(q) || b.text.toLowerCase().includes(q));
  return (
    <section className="df-envios">
      <header>
        <h2>{title}</h2>
        {items.length > 5 && (
          <label className="pn-busca">
            <Icon name="search" size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar" aria-label="Buscar difusión" />
          </label>
        )}
      </header>
      <ul>
        {shown.map((b) => {
          const href = `/dashboard/businesses/${businessId}/difusiones/${b.id}`;
          const [icon, tone] = LOOK[b.state];
          return (
            <li key={b.id} className="pn-card df-envio">
              <span className="pn-ico" data-tono={tone}>
                <Icon name={icon} size={19} />
              </span>
              <div className="df-envio-t">
                <Link href={href}>{b.title}</Link>
                <span>{b.when}</span>
              </div>
              <p>
                {b.parts.map((p, i) =>
                  p.tone ? (
                    <b key={i} data-tono={p.tone}>
                      {p.text}
                    </b>
                  ) : (
                    p.text
                  ),
                )}
              </p>
              <div className="df-envio-b">
                {b.faces.length > 0 && (
                  <span className="df-caras">
                    {b.faces.map((f) => (
                      <ContactAvatar key={f.conversationId} name={f.name} phone={f.phone} size="sm" />
                    ))}
                  </span>
                )}
                {b.action ?? (
                  <Link href={href} className="pn-btn" tabIndex={-1} aria-hidden="true">
                    {b.faces.length > 0 ? "Ver respuestas" : "Ver detalle"}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="text-ink-muted">Ninguna difusión con ese nombre.</p>}
    </section>
  );
}
