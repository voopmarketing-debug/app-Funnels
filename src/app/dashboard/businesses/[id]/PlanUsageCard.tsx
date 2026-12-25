"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateBusinessPlan } from "@/lib/actions";
import { PLAN_TIERS, PLAN_LABELS, planUsageStatus, type PlanUsageStatus } from "@/lib/plans";
import type { PlanTier } from "@prisma/client";
import { RingStat } from "@/components/RingStat";
import { AddonStore } from "@/components/AddonStore";

const STATUS_STYLES: Record<PlanUsageStatus, { bar: string; label: string; text: string }> = {
  good: { bar: "var(--punto-bien)", label: "Bien", text: "var(--status-good)" },
  warning: { bar: "var(--punto-medio)", label: "Cerca del límite", text: "var(--status-warn)" },
  critical: { bar: "var(--punto-mal)", label: "Límite superado", text: "var(--status-bad)" },
  unlimited: { bar: "var(--punto-bien)", label: "Ilimitado", text: "var(--ink-faint)" },
};

export function PlanUsageCard({
  businessId,
  planTier,
  used,
  limit,
  status,
  repliesUsed,
  repliesLimit,
  canEditPlan,
}: {
  businessId: string;
  planTier: PlanTier;
  used: number;
  limit: number | null;
  status: PlanUsageStatus;
  /** AI replies this month across the account's lines, and its allowance (null = unlimited). */
  repliesUsed: number;
  repliesLimit: number | null;
  canEditPlan: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingPlan, setPendingPlan] = useState<PlanTier | null>(null);

  const style = STATUS_STYLES[status];
  const pct = limit === null ? 100 : Math.min(100, (used / limit) * 100);
  const replyStatus = planUsageStatus(repliesUsed, repliesLimit);
  const replyStyle = STATUS_STYLES[replyStatus];
  const replyPct = repliesLimit === null ? 0 : Math.min(100, (repliesUsed / repliesLimit) * 100);

  function handlePlanChange(newPlan: PlanTier) {
    setPendingPlan(newPlan);
    startTransition(async () => {
      await updateBusinessPlan(businessId, newPlan);
      router.refresh();
    });
  }

  return (
    <div className="fl-card-hero flex flex-wrap items-center gap-5 p-4">
      <RingStat percent={pct} gradientId={`plan-usage-${businessId}`} gradientFrom={style.bar} gradientTo={style.bar}>
        <span className="fl-mono text-sm font-semibold text-ink">{limit === null ? "∞" : `${Math.round(pct)}%`}</span>
      </RingStat>

      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <p className="text-sm font-semibold text-ink">Plan {PLAN_LABELS[planTier]}</p>
            {status !== "unlimited" && (
              <span className="flex items-center gap-1.5 text-xs" style={{ color: style.text }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: style.bar }} />
                {style.label}
              </span>
            )}
          </div>

          {canEditPlan && (
            <select
              value={pendingPlan ?? planTier}
              disabled={isPending}
              onChange={(e) => handlePlanChange(e.target.value as PlanTier)}
              className="fl-mono rounded-md border border-border bg-background px-2 py-1 text-xs uppercase tracking-wide text-ink-muted outline-none focus:border-accent"
            >
              {PLAN_TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {PLAN_LABELS[tier]}
                </option>
              ))}
            </select>
          )}
        </div>

        <p className="fl-mono text-xs text-ink-muted">
          {used} / {limit === null ? "∞" : limit} clientes atendidos por IA este mes · contactos en CRM ilimitados
        </p>

        {repliesLimit !== null && (
          <div className="space-y-1 pt-1">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-ink">Respuestas de IA este mes</span>
              <span className="fl-mono" style={{ color: replyStyle.text }}>
                {repliesUsed.toLocaleString("es-CO")} / {repliesLimit.toLocaleString("es-CO")}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(replyPct)} aria-label="Respuestas de IA usadas este mes">
              <div className="h-full rounded-full transition-all" style={{ width: `${replyPct}%`, backgroundColor: replyStyle.bar }} />
            </div>
            {replyStatus === "critical" && (
              <p className="text-xs text-ink-muted">Tu agente se pausó hasta el próximo mes. Responde tú desde el CRM o amplía el cupo para reactivarlo al instante.</p>
            )}
            {replyStatus === "warning" && <p className="text-xs text-ink-muted">Vas por más del 80 %. Si necesitas más respuestas este mes, amplía el cupo.</p>}
          </div>
        )}
      </div>
      {limit !== null && (
        <div className="w-full flex-none sm:w-auto">
          <AddonStore
            businessId={businessId}
            label="Ampliar cupo de IA"
            className="w-full rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover sm:w-auto"
          />
        </div>
      )}
    </div>
  );
}
