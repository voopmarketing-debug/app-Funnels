"use client";

import { IconText } from "@/components/Icon";
import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { dismissNeedsHuman, toggleConversationAiPaused } from "@/lib/actions";

// Who answers this one chat: the AI agent or a person on the team. Pausing
// the AI here only affects this contact (e.g. one who only sends promos, or
// a client the business wants to attend personally).
export function AiPauseButton({
  businessId,
  conversationId,
  aiPaused,
  compact = false,
}: {
  businessId: string;
  conversationId: string;
  aiPaused: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [paused, setPaused] = useOptimistic(aiPaused);

  const [failed, setFailed] = useState(false);

  function choose(nextPaused: boolean) {
    if (nextPaused === paused) return;
    setFailed(false);
    startTransition(async () => {
      setPaused(nextPaused);
      try {
        await toggleConversationAiPaused(businessId, conversationId, nextPaused);
      } catch {
        // No signal on the phone: it was NOT saved, so say so instead of silently going back.
        setFailed(true);
      }
      router.refresh();
    });
  }

  return (
    <div
      role="radiogroup"
      aria-label="Quién responde este chat"
      className={`fl-seg flex-none ${compact ? "" : "grid w-full grid-cols-2"} ${isPending ? "opacity-70" : ""}`}
    >
      <button
        type="button"
        role="radio"
        aria-checked={!paused}
        onClick={() => choose(false)}
        title="La IA responde sola en este chat"
        className="fl-seg-item whitespace-nowrap px-3 py-1.5 text-[13px]"
      >
        <span aria-hidden="true"><IconText text="🤖" /></span> {compact ? "IA" : "Responde la IA"}
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={paused}
        onClick={() => choose(true)}
        title="La IA no responde en este chat: lo atiende una persona"
        className="fl-seg-item whitespace-nowrap px-3 py-1.5 text-[13px]"
      >
        <span aria-hidden="true"><IconText text="🙋" /></span> {compact ? "Tú" : "Respondo yo"}
      </button>
      {failed && (
        <p role="alert" className="col-span-2 mt-1 text-xs font-medium text-error">
          No se pudo guardar el cambio. Revisa tu conexión y vuelve a intentarlo.
        </p>
      )}
    </div>
  );
}

// Shown on top of the chat when it waits for a person: the customer sent
// something the AI can't read, or the AI is paused here.
export function HumanAttentionBanner({
  businessId,
  conversationId,
  aiPaused,
  needsHuman,
}: {
  businessId: string;
  conversationId: string;
  aiPaused: boolean;
  needsHuman: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  if (!needsHuman && !aiPaused) return null;

  const run = (fn: () => Promise<void>) =>
    startTransition(async () => {
      await fn();
      router.refresh();
    });

  if (needsHuman) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[#fab219]/40 bg-[#fab219]/10 px-3 py-2.5 md:px-4">
        <p className="min-w-[12rem] flex-1 text-sm text-ink">
          <span className="font-semibold"><IconText text="🙋 Este chat te necesita." /></span> Llegó algo que la IA no puede leer (publicidad de otra empresa, botones o una foto
          de «ver una vez»), así que no respondió. Míralo en el celular.
        </p>
        <div className="flex flex-none gap-2">
          {!aiPaused && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => run(() => toggleConversationAiPaused(businessId, conversationId, true))}
              className="rounded-lg border border-border-strong px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent disabled:opacity-60"
            >
              Pausar la IA en este chat
            </button>
          )}
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(() => dismissNeedsHuman(businessId, conversationId))}
            className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-60"
          >
            Ya lo revisé
          </button>
        </div>
      </div>
    );
  }

  const resume = (
    <button
      type="button"
      disabled={isPending}
      onClick={() => run(() => toggleConversationAiPaused(businessId, conversationId, false))}
      className="flex-none rounded-lg border border-border-strong px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent disabled:opacity-60"
    >
      <IconText text="🤖 Que responda la IA" />
    </button>
  );
  const note = (
    <>
      <span className="font-semibold text-ink"><IconText text="🙋 Tú atiendes este chat." /></span> La IA no responde a este contacto hasta que la vuelvas a activar.
    </>
  );

  return (
    <>
      {/* Phone: one folded line that opens with a tap, so the chat keeps its room. */}
      <details className="group border-b border-border bg-surface-2/70 px-3 py-2 md:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
          <span><IconText text="🙋 Tú atiendes este chat" /></span>
          <span aria-hidden="true" className="text-ink-muted transition group-open:rotate-180">▾</span>
        </summary>
        <div className="mt-2 space-y-2">
          <p className="text-sm text-ink-muted">La IA no responde a este contacto hasta que la vuelvas a activar.</p>
          {resume}
        </div>
      </details>
      <div className="hidden flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-surface-2/70 px-3 py-2 md:flex md:px-4">
        <p className="min-w-[12rem] flex-1 text-sm text-ink-muted">{note}</p>
        {resume}
      </div>
    </>
  );
}
