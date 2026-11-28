import Link from "next/link";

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
};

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

// Kommo-style list: one row per broadcast; the name opens its report (who got it, who read it, who answered).
export function BroadcastHistory({ businessId, broadcasts }: { businessId: string; broadcasts: BroadcastRow[] }) {
  if (broadcasts.length === 0) {
    return (
      <div className="fl-card p-6 text-center text-sm text-ink-muted">
        Todavía no has enviado ninguna difusión — usa el botón &quot;Difusión&quot; de arriba para mandar la primera.
      </div>
    );
  }

  return (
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
            </tr>
          </thead>
          <tbody>
            {broadcasts.map((b) => (
              <tr key={b.id} className="border-b border-border/70 transition last:border-0 hover:bg-surface-2/60">
                <td className="max-w-[22rem] px-4 py-3">
                  <Link href={`/dashboard/businesses/${businessId}/difusiones/${b.id}`} className="block truncate font-semibold text-accent hover:underline">
                    {broadcastName(b.createdAt)}
                  </Link>
                  <span className="block truncate text-xs text-ink-faint">{b.message}</span>
                </td>
                <td className="fl-mono whitespace-nowrap px-4 py-3 text-ink">
                  {b.sentCount}/{b.totalRecipients}
                  {b.failedCount + b.failedAfterSend > 0 && <span className="ml-2 text-xs text-error">{b.failedCount + b.failedAfterSend} fallidos</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{duration(b.createdAt, b.completedAt)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{formatBroadcastDateTime(b.createdAt)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{b.creatorName ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
