"use client";

import { stageStyle } from "@/lib/crmStages";
import { locateStage, type PipelineOption } from "@/lib/crmPipelines";
import { StagePicker } from "../../StagePicker";
import { useStageMove } from "../../useStageMove";

/**
 * The contact's funnel and stage in the chat header. One click opens every embudo with its stages, so a lead
 * can be passed to a salesperson's funnel (same menu as the board and the list).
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
        className="flex max-w-[15rem] flex-none items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-[13px] text-ink transition hover:border-border-strong disabled:opacity-60"
      >
        <span className={`h-2.5 w-2.5 flex-none rounded-full ${at ? stageStyle(at.stage.position).dot : "bg-ink-faint"}`} />
        <span className="min-w-0 truncate">
          {pipelines.length > 1 && at ? <span className="text-ink-muted">{at.pipeline.name} · </span> : null}
          <span className="font-semibold">{at?.stage.name ?? "Etapa"}</span>
        </span>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="flex-none text-ink-faint" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </StagePicker>
      {overlay}
    </>
  );
}
