"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { moveConversationsToStage, updateConversationStage } from "@/lib/actions";
import { isWonStageName } from "@/lib/sales";
import { locateStage, type PipelineOption } from "@/lib/crmPipelines";
import { SaleDialog } from "./SaleDialog";

type Toast = { text: string; undo?: () => void; viewPipelineId?: string };

/**
 * Moving contacts between stages — and between funnels — from any CRM screen. One place for the save, the
 * refresh, the "Ganado" sale prompt and the confirmation toast (with Deshacer and, when the contact went to
 * another funnel, a link to see it there).
 */
export function useStageMove({
  businessId,
  pipelines,
  currentPipelineId,
  onOptimistic,
}: {
  businessId: string;
  pipelines: PipelineOption[];
  currentPipelineId?: string;
  /** Lets the board show the card in its new column right away (null clears it). */
  onOptimistic?: (conversationId: string, stageId: string | null) => void;
}): { move: (conversationId: string, toStageId: string, fromStageId?: string) => void; moveMany: (ids: string[], toStageId: string) => void; pending: boolean; overlay: ReactNode } {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<Toast | null>(null);
  const [won, setWon] = useState<{ conversationId: string; stageName: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((t: Toast) => {
    if (timer.current) clearTimeout(timer.current);
    setToast(t);
    timer.current = setTimeout(() => setToast(null), 7000);
  }, []);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const describe = useCallback(
    (stageId: string) => {
      const at = locateStage(pipelines, stageId);
      if (!at) return { label: "la nueva etapa", pipelineId: undefined as string | undefined, otherFunnel: false, name: "" };
      const otherFunnel = pipelines.length > 1;
      return { label: otherFunnel ? `${at.pipeline.name} · ${at.stage.name}` : at.stage.name, pipelineId: at.pipeline.id, otherFunnel, name: at.stage.name };
    },
    [pipelines],
  );

  const move = useCallback(
    (conversationId: string, toStageId: string, fromStageId?: string) => {
      onOptimistic?.(conversationId, toStageId);
      startTransition(async () => {
        try {
          await updateConversationStage(businessId, conversationId, toStageId);
        } catch {
          onOptimistic?.(conversationId, null);
          show({ text: "No se pudo mover. Intenta de nuevo." });
          return;
        }
        router.refresh();
        onOptimistic?.(conversationId, null);
        const d = describe(toStageId);
        const left = d.pipelineId !== undefined && currentPipelineId !== undefined && d.pipelineId !== currentPipelineId;
        show({
          text: `Movido a ${d.label}`,
          viewPipelineId: left ? d.pipelineId : undefined,
          undo: fromStageId
            ? () => {
                onOptimistic?.(conversationId, fromStageId);
                startTransition(async () => {
                  await updateConversationStage(businessId, conversationId, fromStageId);
                  router.refresh();
                  onOptimistic?.(conversationId, null);
                  setToast(null);
                });
              }
            : undefined,
        });
        if (d.name && isWonStageName(d.name)) setWon({ conversationId, stageName: d.name });
      });
    },
    [businessId, currentPipelineId, describe, onOptimistic, router, show],
  );

  const moveMany = useCallback(
    (ids: string[], toStageId: string) => {
      startTransition(async () => {
        try {
          const { moved } = await moveConversationsToStage(businessId, ids, toStageId);
          router.refresh();
          const d = describe(toStageId);
          const left = d.pipelineId !== undefined && currentPipelineId !== undefined && d.pipelineId !== currentPipelineId;
          show({
            text: moved === 0 ? `Ya estaban en ${d.label}` : `${moved} ${moved === 1 ? "contacto movido" : "contactos movidos"} a ${d.label}`,
            viewPipelineId: left && moved > 0 ? d.pipelineId : undefined,
          });
        } catch {
          show({ text: "No se pudo mover. Intenta de nuevo." });
        }
      });
    },
    [businessId, currentPipelineId, describe, router, show],
  );

  const overlay = (
    <>
      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 z-[80] flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-full border border-border-strong bg-surface px-4 py-2.5 text-sm text-ink shadow-2xl">
          <span className="min-w-0 truncate font-medium">{toast.text}</span>
          {toast.viewPipelineId && (
            <Link href={`/dashboard/businesses/${businessId}/crm?pipeline=${toast.viewPipelineId}`} className="flex-none font-semibold text-accent hover:underline" onClick={() => setToast(null)}>
              Ver embudo
            </Link>
          )}
          {toast.undo && (
            <button type="button" onClick={toast.undo} className="flex-none font-semibold text-accent hover:underline">
              Deshacer
            </button>
          )}
        </div>
      )}
      {won && (
        <SaleDialog
          key={won.conversationId}
          businessId={businessId}
          conversationId={won.conversationId}
          open
          onClose={() => setWon(null)}
          reason={`Lo pasaste a "${won.stageName}". ¿Cuánto compró? Así queda en tus KPIs de ventas.`}
        />
      )}
    </>
  );

  return { move, moveMany, pending, overlay };
}
