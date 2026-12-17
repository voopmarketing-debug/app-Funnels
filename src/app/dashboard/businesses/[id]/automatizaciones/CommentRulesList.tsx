"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { askConfirm } from "@/components/ConfirmHost";
import { duplicateCommentAutoReply, setCommentAutoReplyEnabled } from "@/lib/socialActions";

export type CommentRuleRow = {
  id: string;
  name: string;
  keywords: string[];
  networks: string[];
  enabled: boolean;
  /** "Todas las publicaciones" or the posts it is limited to. */
  posts: string;
  replyCount: number;
  lastTriggeredLabel: string | null;
};

const NETWORK_LABEL: Record<string, string> = { facebook: "Facebook", instagram: "Instagram" };
const smallButton = "rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-ink-muted transition hover:border-accent hover:text-ink disabled:opacity-40";

// The comment answers (Facebook / Instagram) are made in Redes → Comentarios, but they are flows too:
// listed here so everything that answers customers by itself is in one place.
export function CommentRulesList({ businessId, rows, canEdit }: { businessId: string; rows: CommentRuleRow[]; canEdit: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const base = `/dashboard/businesses/${businessId}/redes/comentarios/automaticas`;

  const run = (id: string, action: () => Promise<unknown>) => {
    setBusy(id);
    startTransition(async () => {
      const res = (await action()) as { ok?: boolean; error?: string } | undefined;
      setBusy(null);
      if (res && res.ok === false && res.error) await askConfirm({ message: res.error, confirmLabel: "Entendido" });
      router.refresh();
    });
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Respuestas a comentarios</h2>
          <p className="text-sm text-ink-muted">Facebook e Instagram: responden el comentario y escriben por privado. Aquí ves cuáles tienes y cuántas veces han respondido.</p>
        </div>
        {canEdit && (
          <Link href={base} className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover">
            + Crear respuesta a comentarios
          </Link>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="fl-card p-5 text-sm text-ink-muted">Todavía no tienes respuestas a comentarios. Crea la primera con el botón de arriba.</div>
      ) : (
        <div className="relative overflow-x-auto rounded-2xl border border-border">
          <table className="w-full min-w-[56rem] text-sm">
            <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="whitespace-nowrap px-4 py-3 text-left font-semibold">Nombre</th>
                <th className="whitespace-nowrap px-4 py-3 text-left font-semibold">Palabras que la activan</th>
                <th className="whitespace-nowrap px-4 py-3 text-left font-semibold">Publicaciones</th>
                <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Respondió</th>
                <th className="whitespace-nowrap px-4 py-3 text-center font-semibold">Estado</th>
                {canEdit && <th className="px-4 py-3" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-surface-2/60">
                  <td className="max-w-[16rem] px-4 py-3">
                    <Link href={`${base}?editar=${r.id}`} className="block truncate font-semibold text-accent hover:underline">
                      {r.name}
                    </Link>
                    <span className="text-xs text-ink-faint">{r.networks.map((n) => NETWORK_LABEL[n] ?? n).join(" · ")}</span>
                  </td>
                  <td className="px-4 py-3">
                    <ul className="flex flex-wrap gap-1.5">
                      {r.keywords.slice(0, 4).map((k) => (
                        <li key={k} className="whitespace-nowrap rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs text-ink">
                          {k}
                        </li>
                      ))}
                      {r.keywords.length > 4 && <li className="text-xs text-ink-faint">+{r.keywords.length - 4}</li>}
                    </ul>
                  </td>
                  <td className="max-w-[16rem] truncate px-4 py-3 text-ink-muted">{r.posts}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                    {r.replyCount.toLocaleString("es-CO")}
                    <span className="block text-[11px] text-ink-faint">{r.lastTriggeredLabel ? `último ${r.lastTriggeredLabel}` : "sin respuestas aún"}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={r.enabled}
                      aria-label={`${r.enabled ? "Apagar" : "Encender"} la respuesta ${r.name}`}
                      disabled={!canEdit || busy === r.id}
                      onClick={() => run(r.id, () => setCommentAutoReplyEnabled(businessId, r.id, !r.enabled))}
                      className={`relative h-6 w-11 rounded-full border align-middle transition disabled:opacity-60 ${r.enabled ? "border-accent bg-accent" : "border-border-strong bg-surface-2"}`}
                    >
                      <span className={`absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white shadow transition-all ${r.enabled ? "left-[22px]" : "left-0.5"}`} />
                    </button>
                    <span className="ml-2 text-xs text-ink-muted">{r.enabled ? "Encendida" : "Apagada"}</span>
                  </td>
                  {canEdit && (
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <Link href={`${base}?editar=${r.id}`} className={smallButton}>
                          Editar
                        </Link>
                        <button type="button" disabled={busy === r.id} onClick={() => run(r.id, () => duplicateCommentAutoReply(businessId, r.id))} className={smallButton}>
                          Duplicar
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
