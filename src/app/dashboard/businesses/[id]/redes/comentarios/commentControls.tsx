"use client";

import { Icon } from "@/components/Icon";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { actOnSocialComment, setSocialCommentDone } from "@/lib/socialActions";
import type { CommentNetwork } from "@/lib/metaComments";

type Mode = null | "reply" | "private";

export function CommentActions({
  businessId,
  comment,
  hidden,
  done,
  canPrivate,
  authorName,
}: {
  businessId: string;
  comment: { id: string; network: CommentNetwork };
  hidden: boolean;
  done: boolean;
  canPrivate: boolean;
  authorName: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string } | void>, after?: () => void) {
    setError(null);
    setNotice(null);
    start(async () => {
      const res = await fn();
      if (res && !res.ok) {
        setError(res.error);
        return;
      }
      after?.();
      router.refresh();
    });
  }

  function send() {
    const body = text.trim();
    if (!body || !mode || pending) return;
    const kind = mode;
    run(
      () => actOnSocialComment(businessId, comment, { kind, text: body }),
      () => {
        setText("");
        setMode(null);
        setNotice(kind === "private" ? "Mensaje privado enviado. La conversación sigue en Mensajes." : "Respuesta publicada.");
      },
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" disabled={pending} onClick={() => setMode(mode === "reply" ? null : "reply")} className="pn-btn" data-chico="" data-tono={mode === "reply" ? "blanco" : undefined}>
          <Icon name="chat" /> Responder
        </button>
        <button
          type="button"
          disabled={pending || !canPrivate}
          title={canPrivate ? "Le llega un mensaje privado por Messenger o Instagram Direct" : "Meta solo deja escribir por privado durante 7 días después del comentario"}
          onClick={() => setMode(mode === "private" ? null : "private")}
          className="pn-btn" data-chico="" data-tono={mode === "private" ? "blanco" : undefined}
        >
          <Icon name="mail" /> Mensaje privado
        </button>
        <button
          type="button"
          disabled={pending}
          title={hidden ? "Volver a mostrarlo a todos" : "Solo lo verán quien lo escribió y sus amigos"}
          onClick={() => run(() => actOnSocialComment(businessId, comment, { kind: "hide", hidden: !hidden }))}
          className="pn-btn" data-chico=""
        >
          <Icon name={hidden ? "eye" : "eyeOff"} /> {hidden ? "Mostrar" : "Ocultar"}
        </button>
        <button
          type="button"
          disabled={pending}
          title={done ? "Volver a la lista de pendientes" : "No necesita respuesta (un emoji, una etiqueta a un amigo)"}
          onClick={() => run(() => setSocialCommentDone(businessId, comment, !done))}
          className="pn-btn" data-chico=""
        >
          <Icon name={done ? "refresh" : "check"} /> {done ? "Pendiente" : "Listo"}
        </button>
      </div>

      {mode && (
        <div className="space-y-2 rounded-2xl bg-surface-2 p-3">
          <label htmlFor={`reply-${comment.id}`} className="block text-sm text-ink-muted">
            {mode === "reply" ? `Respuesta pública para ${authorName}` : `Mensaje privado para ${authorName} (Meta deja enviar uno por comentario)`}
          </label>
          <textarea
            id={`reply-${comment.id}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
            }}
            rows={2}
            maxLength={2000}
            autoFocus
            placeholder={mode === "reply" ? "¡Gracias por comentar! …" : "Hola, te escribo por tu comentario…"}
            className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2 text-base text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none"
          />
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => setMode(null)} className="pn-btn" data-chico="">
              Cancelar
            </button>
            <button
              type="button"
              disabled={pending || !text.trim()}
              onClick={send}
              className="pn-btn pn-btn-lima" data-chico=""
            >
              {pending ? "Enviando…" : mode === "reply" ? "Publicar respuesta" : "Enviar privado"}
            </button>
          </div>
        </div>
      )}
      {error && <p className="text-sm text-error">{error}</p>}
      {notice && <p className="text-sm text-[var(--status-good)]">{notice}</p>}
    </div>
  );
}
