"use client";

import { locateStage, type PipelineOption } from "@/lib/crmPipelines";
import { StagePicker } from "../../StagePicker";
import { useStageMove } from "../../useStageMove";

/**
 * The contact's stage as the heading of the ficha's "Etapa" tile. One click opens every embudo with its stages, so a
 * lead can be passed to a salesperson's funnel (same menu as the board and the list).
 */
export function StageSelector({
  businessId,
  conversationId,
  stageId,
  pipelines,
}: {
  businessId: string;
  conversationId: string;
  stageId: string;
  pipelines: PipelineOption[];
}) {
  const at = locateStage(pipelines, stageId);
  const { move, pending, overlay } = useStageMove({ businessId, pipelines, currentPipelineId: at?.pipeline.id });

  return (
    <>
      <StagePicker
        pipelines={pipelines}
        currentStageId={stageId}
        onPick={(id) => move(conversationId, id, stageId)}
        disabled={pending}
        title="Mover a otra etapa o embudo"
        className="flex w-full items-center justify-between gap-2 rounded-lg text-left disabled:opacity-60"
      >
        <span className="ch-grande">{at?.stage.name ?? "Sin etapa"}</span>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="flex-none text-ink-muted" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </StagePicker>
      {overlay}
    </>
  );
}
