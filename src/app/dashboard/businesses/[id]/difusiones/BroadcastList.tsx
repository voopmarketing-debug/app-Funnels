"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icon";

export type BroadcastListItem = { id: string; title: string; when: string; state: string | null; failed: boolean; text: string };

export function BroadcastList({ businessId, items, selectedId }: { businessId: string; items: BroadcastListItem[]; selectedId?: string }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = items.filter((b) => !q || b.title.toLowerCase().includes(q) || b.text.toLowerCase().includes(q));
  return (
    <section className="pn-card df-lista" aria-label="Tus difusiones">
      {items.length > 5 && (
        <label className="pn-busca">
          <Icon name="search" size={16} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar difusión" aria-label="Buscar difusión" />
        </label>
      )}
      <ul>
        {shown.map((b) => (
          <li key={b.id}>
            <Link href={`/dashboard/businesses/${businessId}/difusiones/${b.id}`} scroll={false} aria-current={b.id === selectedId ? "true" : undefined}>
              <b>{b.title}</b>
              <span>
                {b.when}
                {b.state && (
                  <em className="pn-chip" data-tono={b.failed ? "coral" : "lima"}>
                    {b.state}
                  </em>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="p-2 text-sm text-ink-muted">Ninguna difusión con ese nombre.</p>}
    </section>
  );
}
