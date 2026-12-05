"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import type { Flow, Trigger } from "@/lib/automations/flow";
import { checkFlow, checkTriggers } from "@/lib/automations/flow";
import { ensureLayout } from "@/lib/automations/flowLayout";
import { FlowStudio } from "../[automationId]/studio/FlowStudio";
import type { EditorData } from "../[automationId]/StepForm";

type Draft = { name: string; triggers: Trigger[]; flow: Flow };

/** The editor for a flow that is not saved yet: it opens with the library flow or the AI draft and creates nothing until «Guardar flujo». */
const noSubscribe = () => () => {};

function parseDraft(raw: string | null): Draft | null {
  try {
    const parsed = raw ? (JSON.parse(raw) as { name?: unknown; triggers?: unknown; flow?: unknown }) : null;
    const triggers = checkTriggers(parsed?.triggers);
    const flow = checkFlow(parsed?.flow);
    if (parsed && typeof parsed.name === "string" && triggers.ok && flow.ok) return { name: parsed.name, triggers: triggers.triggers, flow: ensureLayout(parsed.flow as Flow) };
  } catch {
    // unreadable: treated as missing
  }
  return null;
}

/** The editor for a flow that is not saved yet: it opens with the library flow or the AI draft and creates nothing until «Guardar flujo». */
export function NewFlowEditor({ businessId, data, whatsappConnected, backHref, ready, draftToken }: { businessId: string; data: EditorData; whatsappConnected: boolean; backHref: string; ready: Draft | null; draftToken: string | null }) {
  // An AI draft waits in this browser tab (sessionStorage); the server render has none, the browser finds it after hydrating.
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  const raw = useSyncExternalStore(
    noSubscribe,
    () => {
      try {
        return draftToken ? sessionStorage.getItem(`fl-flow-draft-${draftToken}`) : null;
      } catch {
        return null;
      }
    },
    () => null,
  );
  const draft = useMemo(() => ready ?? parseDraft(raw), [ready, raw]);
  const missing = hydrated && !draft;

  if (draft) {
    return (
      <FlowStudio
        businessId={businessId}
        automationId=""
        isNew
        initialName={draft.name}
        initialEnabled={false}
        initialTriggers={draft.triggers}
        initialFlow={draft.flow}
        data={data}
        canEdit
        whatsappConnected={whatsappConnected}
        backHref={backHref}
      />
    );
  }
  return (
    <div className="mx-auto max-w-md space-y-3 p-8 text-center text-sm text-ink-muted">
      {missing ? (
        <>
          <p>Este borrador ya no está disponible (se guarda solo mientras tienes la pestaña abierta).</p>
          <Link href={backHref} className="font-semibold text-accent underline">
            Volver a Automatizaciones
          </Link>
        </>
      ) : (
        <p>Abriendo el flujo…</p>
      )}
    </div>
  );
}
