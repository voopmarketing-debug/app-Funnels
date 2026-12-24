"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setPipelineAiEnabled } from "@/lib/actions";

/**
 * The AI switch of one embudo: on, the agent answers every chat of this funnel; off, nobody but the team does.
 * Sits in the CRM toolbar next to the funnel's name.
 */
export function PipelineAiToggle({ businessId, pipelineId, enabled }: { businessId: string; pipelineId: string; enabled: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [on, setOn] = useOptimistic(enabled);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={pending}
      onClick={() =>
        start(async () => {
          setOn(!on);
          await setPipelineAiEnabled(businessId, pipelineId, !on);
          router.refresh();
        })
      }
      title={on ? "La IA responde los chats de este embudo. Toca para apagarla." : "La IA no responde en este embudo: solo tu equipo. Toca para encenderla."}
      className="crm-ia"
    >
      {on ? "IA encendida" : "IA apagada"}
      <i aria-hidden="true" />
    </button>
  );
}
