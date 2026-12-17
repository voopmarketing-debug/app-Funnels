import Link from "next/link";
import { CancelScheduledButton } from "./CancelScheduledButton";
import { BroadcastDialog } from "./BroadcastDialog";
import type { PipelineOption } from "@/lib/crmPipelines";

export type BroadcastRow = {
  id: string;
  message: string;
  stageName: string | null;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  delivered: number;
  read: number;
  failedAfterSend: number;
  ctaUrl: string | null;
  clickCount: number;
  createdAt: Date;
  completedAt: Date | null;
  creatorName: string | null;
  status: string;
  scheduledAt: Date | null;
  /** Who and what it went to, to repeat it from "Duplicar". */
  repeat: { templateId: string; pipelineId: string | null; stageId: string | null; conversationIds: string[] | null; audienceLabel: string | null } | null;
};

/** What the "Nueva difusión" dialog needs, so every row can open it already filled in. */
export type BroadcastDialogData = {
  businessName: string;
  pipelines: PipelineOption[];
  defaultPipelineId: string;
  templates: { id: string; name: string; bodyText: string }[];
  stageCounts: Record<string, number>;
  totalConversations: number;
};

const DUPLICATE_CLASS = "rounded-md px-2.5 py-1 text-xs font-semibold text-ink-muted transition hover:bg-surface-2 hover:text-ink";

function DuplicateButton({ businessId, row, dialog }: { businessId: string; row: BroadcastRow; dialog?: BroadcastDialogData }) {
  if (!dialog || !row.repeat) return null;
  const { repeat } = row;
  return (
    <BroadcastDialog
      businessId={businessId}
      {...dialog}
      audience={repeat.conversationIds?.length ? { ids: repeat.conversationIds, label: repeat.audienceLabel ?? "Contactos elegidos" } : null}
      initial={{ templateId: repeat.templateId, pipelineId: repeat.pipelineId ?? undefined, stageId: repeat.stageId ?? undefined }}
      triggerLabel="Duplicar"
      triggerTitle="Duplicar difusión"
      triggerClassName={DUPLICATE_CLASS}
    />
  );
}

const TZ = "America/Bogota";

export function formatBroadcastDate(date: Date): string {
  return new Intl.DateTimeFormat("es-CO", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

export function formatBroadcastDateTime(date: Date): string {
  return new Intl.DateTimeFormat("es-CO", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(date);
}

export function broadcastName(createdAt: Date): string {
  return `Difusión (${formatBroadcastDate(createdAt)})`;
}

function duration(from: Date, to: Date | null): string {
  if (!to) return "—";
  const s = Math.max(0, Math.round((to.getTime() - from.getTime()) / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m} min ${s % 60 ? `${s % 60} s` : ""}`.trim() : `${Math.floor(m / 60)} h ${m % 60} min`;
}

// Kommo-style lists: the ones waiting for their time, then the ones already sent; the name opens the report.
export function BroadcastHistory({ businessId, broadcasts, dialog }: { businessId: string; broadcasts: BroadcastRow[]; dialog?: BroadcastDialogData }) {
  const scheduled = broadcasts.filter((b) => b.status === "SCHEDULED").sort((a, b) => (a.scheduledAt?.getTime() ?? 0) - (b.scheduledAt?.getTime() ?? 0));
  const done = broadcasts.filter((b) => b.status !== "SCHEDULED");

  if (broadcasts.length === 0) {
    return (
      <div className="fl-card p-6 text-center text-sm text-ink-muted">
        Todavía no has enviado ninguna difusión — usa el botón &quot;Nueva difusión&quot; de arriba para mandar la primera.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {scheduled.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-ink">Difusiones programadas</h2>
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">Nombre de la difusión</th>
                  <th className="px-4 py-3">Contactos</th>
                  <th className="px-4 py-3">Fecha de inicio</th>
                  <th className="px-4 py-3">Creador</th>
                  <th className="w-36 px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {scheduled.map((b) => (
                  <tr key={b.id} className="border-b border-border/70 last:border-0 hover:bg-surface-2/60">
                    <td className="max-w-[22rem] px-4 py-3">
                      <Link href={`/dashboard/businesses/${businessId}/difusiones/${b.id}`} className="block truncate font-semibold text-accent hover:underline">
                        {broadcastName(b.createdAt)}
                      </Link>
                      <span className="block truncate text-xs text-ink-faint">{b.stageName ?? "Todos los contactos"} · {b.message}</span>
                    </td>
                    <td className="fl-mono whitespace-nowrap px-4 py-3 text-ink">{b.totalRecipients}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{b.scheduledAt ? formatBroadcastDateTime(b.scheduledAt) : "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{b.creatorName ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <DuplicateButton businessId={businessId} row={b} dialog={dialog} />
                        <CancelScheduledButton businessId={businessId} broadcastId={b.id} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {done.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-bold text-ink">Difusiones completadas</h2>
            <p className="text-sm text-ink-muted">Para abrir el informe de una difusión, haz clic en su nombre.</p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">Nombre de la difusión</th>
                  <th className="px-4 py-3">Resultado</th>
                  <th className="px-4 py-3">Duración</th>
                  <th className="px-4 py-3">Fecha de inicio</th>
                  <th className="px-4 py-3">Creador</th>
                  <th className="w-24 px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {done.map((b) => (
                  <tr key={b.id} className="border-b border-border/70 transition last:border-0 hover:bg-surface-2/60">
                    <td className="max-w-[22rem] px-4 py-3">
                      <Link href={`/dashboard/businesses/${businessId}/difusiones/${b.id}`} className="block truncate font-semibold text-accent hover:underline">
                        {broadcastName(b.createdAt)}
                      </Link>
                      <span className="block truncate text-xs text-ink-faint">{b.message}</span>
                    </td>
                    <td className="fl-mono whitespace-nowrap px-4 py-3 text-ink">
                      {b.sentCount}/{b.totalRecipients}
                      {b.status === "FAILED" ? (
                        <span className="ml-2 text-xs text-error">falló</span>
                      ) : (
                        b.failedCount + b.failedAfterSend > 0 && <span className="ml-2 text-xs text-error">{b.failedCount + b.failedAfterSend} fallidos</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{duration(b.createdAt, b.completedAt)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{formatBroadcastDateTime(b.createdAt)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{b.creatorName ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <DuplicateButton businessId={businessId} row={b} dialog={dialog} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
