// Pure (client + server): the funnels (embudos) of a business as the CRM screens need them to move a contact
// between stages and between funnels.

export type PipelineOption = {
  id: string;
  name: string;
  isDefault: boolean;
  stages: { id: string; name: string; position: number }[];
};

/** Where a stage lives: its funnel and name (null when the stage is not in any of these funnels). */
export function locateStage(pipelines: PipelineOption[], stageId: string): { pipeline: PipelineOption; stage: PipelineOption["stages"][number] } | null {
  for (const pipeline of pipelines) {
    const stage = pipeline.stages.find((s) => s.id === stageId);
    if (stage) return { pipeline, stage };
  }
  return null;
}
