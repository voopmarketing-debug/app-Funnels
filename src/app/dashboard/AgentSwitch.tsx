"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleAgentEnabled } from "@/lib/actions";
import { askConfirm } from "@/components/ConfirmHost";

/** The agent's on/off switch. Turning it off stops every AI reply on that WhatsApp, so it asks first. */
export function AgentSwitch({ businessId, enabled }: { businessId: string; enabled: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  async function flip() {
    if (enabled && !(await askConfirm({ title: "¿Apagar el agente?", message: "La IA dejará de responder a todos los clientes de este WhatsApp. Los mensajes seguirán llegando al CRM.", confirmLabel: "Sí, apagar", tone: "danger" }))) return;
    start(async () => {
      await toggleAgentEnabled(businessId, !enabled);
      router.refresh();
    });
  }

  return (
    <button type="button" role="switch" aria-checked={enabled} aria-label={enabled ? "Apagar el agente" : "Encender el agente"} onClick={flip} disabled={pending} className="rs-switch">
      <i />
    </button>
  );
}
