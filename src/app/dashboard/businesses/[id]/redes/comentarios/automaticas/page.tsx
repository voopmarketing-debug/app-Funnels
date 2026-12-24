import { cleanFlowSteps, cleanPrivateButtons } from "@/lib/commentButtons";
import { cleanPostTargets } from "@/lib/commentPosts";
import { PageHead } from "@/app/dashboard/PageHead";
import "../../redes.css";
import { commentTemplate } from "@/lib/commentTemplates";
import { after } from "next/server";
import { nudgeCommentAutoReplies } from "@/lib/commentAutoReply";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { decryptSecret } from "@/lib/crypto";
import { freshPostThumbnails } from "@/lib/metaComments";
import { prisma } from "@/lib/prisma";
import { shortDateTime } from "../../format";
import { AutoReplyManager, type RuleView } from "./AutoReplyEditor";

// Keyword auto-replies for comments (ManyChat-style). The rules live here;
// lib/commentAutoReply.ts applies them from Meta's webhook and the sweep.

const STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  sent: { label: "Enviado", tone: "text-[var(--status-good)]" },
  partial: { label: "Enviado en parte", tone: "text-[var(--status-warn)]" },
  failed: { label: "No se pudo", tone: "text-[var(--status-bad)]" },
  pending: { label: "Enviando…", tone: "text-ink-muted" },
};

export default async function AutoRepliesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ plantilla?: string; editar?: string }> }) {
  const { id } = await params;
  const { plantilla, editar } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) return null;
  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
    include: { business: { select: { socialConnection: { select: { fbPageId: true, igUserId: true, fbPageName: true, pageAccessToken: true } } } } },
  });
  if (!membership) notFound();
  // Looking at the rules: also answer any new comment that is waiting.
  after(() => nudgeCommentAutoReplies([id], 20_000).catch((err) => console.error("[comment auto-replies] sweep failed", err)));
  const connection = membership.business.socialConnection;
  const canEdit = membership.role !== "MEMBER";

  const [rules, logs] = await Promise.all([
    prisma.commentAutoReply.findMany({ where: { businessId: id }, orderBy: { createdAt: "asc" } }),
    prisma.commentAutoReplyLog.findMany({ where: { businessId: id }, orderBy: { createdAt: "desc" }, take: 15 }),
  ]);
  const ruleName = new Map(rules.map((r) => [r.id, r.name]));
  // The pictures saved with each rule expire (Meta signs its links), so ask for current ones.
  const savedTargets = rules.flatMap((r) => cleanPostTargets(r.postTargets));
  const fresh =
    savedTargets.length > 0 && connection?.pageAccessToken
      ? await freshPostThumbnails({ targets: savedTargets, pageToken: decryptSecret(connection.pageAccessToken) }).catch(() => new Map<string, string>())
      : new Map<string, string>();
  const views: RuleView[] = rules.map((r) => ({
    id: r.id,
    name: r.name,
    keywords: r.keywords,
    networks: r.networks,
    publicReplies: r.publicReplies,
    privateMessage: r.privateMessage,
    privateButtons: cleanPrivateButtons(r.privateButtons, true),
    flowSteps: cleanFlowSteps(r.flowSteps),
    postTargets: cleanPostTargets(r.postTargets).map((t) => ({ ...t, thumbnail: fresh.get(t.id) ?? t.thumbnail })),
    enabled: r.enabled,
    replyCount: r.replyCount,
    lastTriggeredLabel: r.lastTriggeredAt ? shortDateTime(r.lastTriggeredAt.toISOString()) : null,
  }));

  return (
    <div className="pn-pagina">
      <PageHead title="Respuestas automáticas" back={{ href: `/dashboard/businesses/${id}/redes/comentarios`, label: "Comentarios" }} />

      {!connection?.fbPageId && (
        <section className="pn-card pn-coral">
          <h2 className="pn-t">Primero conecta tu página de Facebook</h2>
          <p>Puedes dejar tus reglas listas; empiezan a responder cuando conectes tus redes en Métricas.</p>
        </section>
      )}

      {rules.length === 0 && (
        <ol className="rd-pasos">
          <li className="pn-card pn-lima">
            <b>Pide una palabra</b>
            <span>En tu publicación: «Comenta INFO y te enviamos los precios».</span>
          </li>
          <li className="pn-card pn-gris">
            <b>La plataforma la ve</b>
            <span>En segundos, o máximo en 10 minutos. Solo comentarios nuevos.</span>
          </li>
          <li className="pn-card pn-blanco">
            <b>Responde y escribe por privado</b>
            <span>La conversación sigue en Conversaciones, con tu equipo.</span>
          </li>
        </ol>
      )}

      <AutoReplyManager businessId={id} rules={views} hasIg={!!connection?.igUserId} canEdit={canEdit} preset={commentTemplate(plantilla)} editId={editar} />

      {logs.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold tracking-tight">Últimas respuestas</h2>
          <div className="pn-card divide-y divide-border !p-0">
            {logs.map((l) => {
              const s = STATUS_LABEL[l.status] ?? STATUS_LABEL.pending;
              return (
                <div key={l.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold text-ink">{l.author ?? "Alguien"}</span>{" "}
                    <span className="text-ink-muted">en {l.network === "instagram" ? "Instagram" : "Facebook"}: «{l.comment.slice(0, 120)}»</span>
                    {l.error && <span className="mt-0.5 block text-sm text-[var(--status-bad)]">{l.error}</span>}
                  </span>
                  <span className="text-sm text-ink-muted sm:flex-none sm:text-right">
                    {ruleName.get(l.ruleId) ?? "Regla borrada"} · <span className={`font-semibold ${s.tone}`}>{s.label}</span> · {shortDateTime(l.createdAt.toISOString())}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
