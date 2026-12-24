"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { EmptyState } from "@/app/dashboard/EmptyState";
import { MoreMenu } from "@/app/dashboard/MoreMenu";
import { Switch } from "@/app/dashboard/Switch";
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

  const create = (
    <Link href={base} className="pn-btn pn-btn-lima">
      Crear respuesta
    </Link>
  );

  if (rows.length === 0)
    return (
      <EmptyState scene="redes" title="Responde los comentarios solo" actions={canEdit && create}>
        Cuando comenten la palabra que elijas en Facebook o Instagram, reciben tu respuesta y un mensaje privado.
      </EmptyState>
    );

  return (
    <div className="grid gap-3">
      {canEdit && <div className="flex justify-end">{create}</div>}
      <ul className="au-flujos">
        {rows.map((r) => (
          <li key={r.id} className={`pn-card ${r.enabled ? "pn-lima" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <h3>
                <Link href={`${base}?editar=${r.id}`}>{r.name}</Link>
              </h3>
              <Switch on={r.enabled} label={`${r.enabled ? "Apagar" : "Encender"} la respuesta ${r.name}`} disabled={!canEdit || busy === r.id} onClick={() => run(r.id, () => setCommentAutoReplyEnabled(businessId, r.id, !r.enabled))} />
            </div>
            <p className="au-disparo">
              {r.networks.map((n) => NETWORK_LABEL[n] ?? n).join(" · ")} · {r.posts}
            </p>
            <ul className="au-palabras">
              {r.keywords.slice(0, 6).map((k) => (
                <li key={k}>{k}</li>
              ))}
              {r.keywords.length > 6 && <li>+{r.keywords.length - 6}</li>}
            </ul>
            <div className="au-flujo-pie">
              <p>
                <span>
                  <b>{r.replyCount.toLocaleString("es-CO")}</b> {r.replyCount === 1 ? "respuesta" : "respuestas"}
                </span>
                {r.lastTriggeredLabel && <span>última {r.lastTriggeredLabel}</span>}
              </p>
              {canEdit && (
                <MoreMenu label={`Opciones de ${r.name}`} small>
                  <Link href={`${base}?editar=${r.id}`} className="pn-op">
                    Editar
                  </Link>
                  <button type="button" className="pn-op" disabled={busy === r.id} onClick={() => run(r.id, () => duplicateCommentAutoReply(businessId, r.id))}>
                    Duplicar
                  </button>
                </MoreMenu>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
