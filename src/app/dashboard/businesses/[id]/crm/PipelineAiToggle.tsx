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
      className={`inline-flex h-8 flex-none items-center gap-2 whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold transition disabled:opacity-60 ${
        on ? "border-accent/40 bg-accent/10 text-accent" : "border-[#fab219]/50 bg-[#fab219]/10 text-ink"
      }`}
    >
      <span className={`relative h-4 w-7 flex-none rounded-full transition ${on ? "bg-accent" : "bg-ink-faint/60"}`} aria-hidden="true">
        <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${on ? "left-3.5" : "left-0.5"}`} />
      </span>
      {on ? "IA encendida" : "IA apagada"}
    </button>
  );
}
