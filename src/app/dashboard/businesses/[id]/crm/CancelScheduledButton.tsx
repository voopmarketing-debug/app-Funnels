"use client";

import { useTransition } from "react";
import { cancelScheduledBroadcast } from "@/lib/actions";
import { askConfirm } from "@/components/ConfirmHost";

export function CancelScheduledButton({ businessId, broadcastId }: { businessId: string; broadcastId: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        if (!(await askConfirm({ title: "¿Cancelar esta difusión programada?", message: "No se enviará a nadie.", confirmLabel: "Sí, cancelar", tone: "danger" }))) return;
        start(async () => {
          await cancelScheduledBroadcast(businessId, broadcastId);
        });
      }}
      className="text-xs font-semibold text-error hover:underline disabled:opacity-50"
    >
      {pending ? "Cancelando..." : "Cancelar"}
    </button>
  );
}
