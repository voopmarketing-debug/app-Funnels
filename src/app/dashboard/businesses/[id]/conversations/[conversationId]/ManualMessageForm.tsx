"use client";

import { IconText } from "@/components/Icon";
import { startTransition, useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { upload } from "@vercel/blob/client";
import { sendManualMessage, sendTemplateMessage } from "@/lib/actions";
import { MAX_ATTACHMENT_BYTES, maxMbFor, resolveMediaType } from "@/lib/attachmentLimits";
import { EmojiPicker } from "@/components/EmojiPicker";
import { TemplateMenu, type TemplateOption } from "./TemplateMenu";
import { REPLY_EVENT, type ReplyTarget } from "../../ReplyButton";

type SendState = { sentCount: number; error: string | null };


// Below this a file can still ride inside the Server Action request itself
// (Next's body limit is 4MB, see next.config.ts) — used only as a fallback
// if the direct-to-storage upload fails for some reason.
const IN_REQUEST_FALLBACK_BYTES = 3.5 * 1024 * 1024;

function safeUploadName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "archivo";
}

function formatMb(bytes: number): string {
  // Rounded UP so a file just over the limit never reads as "20.0 MB".
  return `${(Math.ceil((bytes / (1024 * 1024)) * 10) / 10).toFixed(1)} MB`;
}

function formatSeconds(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

// Re-renders the countdown every 30s; the server snapshot is null so the
// server HTML and hydration never disagree about "now".
function subscribeClock(onChange: () => void) {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
}
const getMinuteNow = () => Math.floor(Date.now() / 60_000) * 60_000;

function formatRemaining(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60_000));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

function BoltIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M13 2.5L4.5 13.5H11l-1 8 8.5-11H12l1-8z" />
    </svg>
  );
}

const ICON_BUTTON =
  "flex h-9 w-9 flex-none items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-2 hover:text-ink disabled:opacity-50";

export function ManualMessageForm({
  businessId,
  conversationId,
  windowOpen,
  windowExpiresAt = null,
  templates = [],
  recipientLabel,
}: {
  businessId: string;
  conversationId: string;
  windowOpen: boolean;
  windowExpiresAt?: string | null;
  /** Approved templates, offered from the ⚡ button of the box (the way to write once the 24 h window closed). */
  templates?: TemplateOption[];
  recipientLabel?: string;
}) {
  // The 24h window can run out while the chat is open: the template notice then appears by itself.
  const clock = useSyncExternalStore(subscribeClock, getMinuteNow, () => null);
  const windowClosed = !windowOpen || (windowExpiresAt !== null && clock !== null && new Date(windowExpiresAt).getTime() <= clock);
  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // Where the caret was last — mobile browsers drop a textarea's selection
  // once it loses focus (tapping the emoji panel), so it's tracked here.
  const caretRef = useRef<{ start: number; end: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const discardRecordingRef = useRef(false);

  const [quote, setQuote] = useState<{ target: ReplyTarget; conversationId: string } | null>(null);
  const [state, formAction, isPending] = useActionState<SendState, FormData>(
    async (prevState, formData) => {
      try {
        const result = formData.get("templateId")
          ? await sendTemplateMessage(businessId, conversationId, formData)
          : await sendManualMessage(businessId, conversationId, formData);
        // The actions return the reason (production masks thrown errors).
        if (!result.ok) return { sentCount: prevState.sentCount, error: result.error };
        setQuote(null);
        return { sentCount: prevState.sentCount + 1, error: null };
      } catch (err) {
        return {
          sentCount: prevState.sentCount,
          error: err instanceof Error ? err.message : "No se pudo enviar el mensaje",
        };
      }
    },
    { sentCount: 0, error: null },
  );

  // The chosen template stays until it is sent (a new send makes `state.sentCount` move on, which clears it).
  const [picked, setPicked] = useState<{ template: TemplateOption; at: number } | null>(null);
  const template = picked && picked.at === state.sentCount ? picked.template : null;
  // The message being replied to (quoted), kept until a send goes through or it is cancelled.
  const replyTo = quote && quote.conversationId === conversationId ? quote.target : null;
  useEffect(() => {
    function onReply(e: Event) {
      const target = (e as CustomEvent<ReplyTarget>).detail;
      setQuote({ target, conversationId });
      setTimeout(() => textareaRef.current?.focus(), 0);
    }
    window.addEventListener(REPLY_EVENT, onReply);
    return () => window.removeEventListener(REPLY_EVENT, onReply);
  }, [conversationId]);
  const [isRecording, setIsRecording] = useState(false);
  const [pendingFileName, setPendingFileName] = useState<string | null>(null);
  const [selectedMicId, setSelectedMicId] = useState<string>("");
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const isUploading = uploadPercent !== null;
  const isBusy = isPending || isUploading;

  useEffect(() => {
    if (!isPending && !state.error) {
      formRef.current?.reset();
      caretRef.current = null;
      setPendingFileName(null);
    }
  }, [isPending, state.sentCount, state.error]);

  function clearTemplate() {
    setPicked(null);
    setTimeout(() => textareaRef.current?.focus(), 0);
  }

  function clearPickedFile() {
    if (fileInputRef.current) fileInputRef.current.value = "";
    setPendingFileName(null);
  }

  /**
   * Files go straight from the browser to our storage (Vercel Blob) and only
   * their URL is sent to the server — Server Actions can't carry more than
   * ~4MB, while WhatsApp allows up to 16MB (audio/video) and 20MB
   * (documents). The server re-checks the real size and type before sending.
   */
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isBusy) return;
    setLocalError(null);
    const formData = new FormData(e.currentTarget);
    const fileEntry = formData.get("file");
    const file = fileEntry instanceof File && fileEntry.size > 0 ? fileEntry : null;
    if (template) {
      formData.set("templateId", template.id);
      formData.delete("text");
      formData.delete("file");
      startTransition(() => formAction(formData));
      return;
    }
    if (!file && !String(formData.get("text") ?? "").trim()) return;
    if (replyTo) formData.set("replyTo", replyTo.id);

    if (file) {
      const contentType = (file.type || "application/octet-stream").split(";")[0].trim();
      const mediaType = resolveMediaType(contentType);
      if (!mediaType) {
        setLocalError("Ese tipo de archivo no se puede enviar por WhatsApp");
        clearPickedFile();
        return;
      }
      if (file.size > MAX_ATTACHMENT_BYTES[mediaType]) {
        setLocalError(
          `"${file.name}" pesa ${formatMb(file.size)} y WhatsApp permite máximo ${maxMbFor(mediaType)} MB para este tipo de archivo`,
        );
        clearPickedFile();
        return;
      }

      setUploadPercent(0);
      try {
        const blob = await upload(`chat/${businessId}/${safeUploadName(file.name)}`, file, {
          access: "public",
          handleUploadUrl: "/api/attachments/upload",
          clientPayload: JSON.stringify({ businessId }),
          contentType,
          multipart: file.size > 5 * 1024 * 1024,
          onUploadProgress: ({ percentage }) => setUploadPercent(Math.round(percentage)),
        });
        formData.delete("file");
        formData.set("fileUrl", blob.url);
        formData.set("fileName", file.name);
      } catch (err) {
        // Small files can still go the old way, inside the request itself.
        if (file.size > IN_REQUEST_FALLBACK_BYTES) {
          setUploadPercent(null);
          setLocalError(
            `No se pudo subir el archivo (${err instanceof Error ? err.message : "error de conexión"}). Revisa tu internet e intenta de nuevo.`,
          );
          return;
        }
      }
      setUploadPercent(null);
    }

    startTransition(() => formAction(formData));
  }

  function insertEmoji(emoji: string) {
    const el = textareaRef.current;
    if (!el) return;
    const caret = caretRef.current ?? { start: el.value.length, end: el.value.length };
    const start = Math.min(caret.start, el.value.length);
    const end = Math.min(Math.max(caret.end, start), el.value.length);
    el.setRangeText(emoji, start, end, "end");
    caretRef.current = { start: start + emoji.length, end: start + emoji.length };
    // On touch screens focusing would pop the keyboard over the picker.
    if (window.matchMedia("(pointer: fine)").matches) el.focus();
  }

  // Lists available microphones so the person recording can pick their
  // computer's own mic instead of whatever the browser/OS defaults to —
  // on macOS with an iPhone nearby (Continuity), Chrome sometimes defaults
  // getUserMedia to the PHONE's mic instead of the computer's, producing a
  // silent recording since nobody's talking into the phone. Device labels
  // are blank until mic permission has been granted at least once, so the
  // picker only becomes useful after the first recording.
  useEffect(() => {
    let cancelled = false;
    async function loadDevices() {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (cancelled) return;
        const mics = devices.filter((d) => d.kind === "audioinput");
        const saved = localStorage.getItem("funnels-preferred-mic");
        if (saved && mics.some((m) => m.deviceId === saved)) setSelectedMicId(saved);
      } catch {
        // enumerateDevices isn't available/blocked — recording still falls
        // back to the browser's default mic, just without a picker.
      }
    }
    loadDevices();
    navigator.mediaDevices?.addEventListener?.("devicechange", loadDevices);
    return () => {
      cancelled = true;
      navigator.mediaDevices?.removeEventListener?.("devicechange", loadDevices);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (recordingIntervalRef.current) clearInterval(recordingIntervalRef.current);
    };
  }, []);

  function handleFilePicked() {
    const file = fileInputRef.current?.files?.[0];
    if (!file) return;
    setPendingFileName(file.name);
    formRef.current?.requestSubmit();
  }

  function stopRecordingInterval() {
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
  }

  function cancelRecording() {
    discardRecordingRef.current = true;
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
    stopRecordingInterval();
  }

  async function toggleRecording() {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      stopRecordingInterval();
      return;
    }

    try {
      const audioConstraint = selectedMicId ? { deviceId: { exact: selectedMicId } } : true;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      discardRecordingRef.current = false;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (discardRecordingRef.current) return;

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size === 0 || !fileInputRef.current) return;

        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(new File([blob], "nota-de-voz.webm", { type: blob.type }));
        fileInputRef.current.files = dataTransfer.files;
        setPendingFileName("Nota de voz");
        formRef.current?.requestSubmit();
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      recordingIntervalRef.current = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    } catch {
      alert("No se pudo acceder al micrófono. Revisa los permisos del navegador.");
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="border-t border-border bg-surface p-2 md:p-3">
      <input ref={fileInputRef} type="file" name="file" hidden onChange={handleFilePicked} />
      {/* Kommo-style composer: the text gets the full width, tools sit in a
          quiet row underneath with the 24h window countdown and Enviar. */}
      <div className="rounded-xl border border-border bg-background transition focus-within:border-accent/60">
        {replyTo && !isRecording && (
          <div className="mx-2 mt-2 flex items-start gap-2 rounded-lg border-l-4 border-accent bg-surface-2 px-3 py-1.5 text-xs">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-accent">Respondiendo a {replyTo.who}</p>
              <p className="truncate text-ink-muted">{replyTo.text}</p>
            </div>
            <button type="button" aria-label="Cancelar respuesta" onClick={() => setQuote(null)} className="flex h-6 w-6 flex-none items-center justify-center rounded-full text-ink-muted hover:bg-border/60 hover:text-ink">
              ✕
            </button>
          </div>
        )}
        {recipientLabel && !isRecording && (
          <p className="hidden truncate px-3 pt-2 text-[13px] text-ink-faint md:block">
            Responder a <span className="font-semibold text-ink-muted">{recipientLabel}</span> por WhatsApp
          </p>
        )}
        {isRecording ? (
          <div className="flex items-center gap-2 px-3 py-3">
            <span className="relative flex h-2.5 w-2.5 flex-none">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-error opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-error" />
            </span>
            <span className="text-sm font-semibold text-error">Grabando nota de voz</span>
            <span className="fl-mono text-xs text-error/80">{formatSeconds(recordingSeconds)}</span>
            <button
              type="button"
              onClick={cancelRecording}
              className="ml-auto text-xs font-medium text-ink-muted hover:text-error"
            >
              Cancelar
            </button>
          </div>
        ) : template ? (
          <div className="px-3 py-2">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-accent">
              <BoltIcon className="h-3.5 w-3.5" />
              <span className="min-w-0 truncate">{template.name}</span>
              <button type="button" onClick={clearTemplate} aria-label="Quitar plantilla" title="Quitar plantilla" className="flex h-5 w-5 flex-none items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-2 hover:text-ink">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </p>
            {/* The text of a template is fixed by Meta, so it can't be edited — but deleting it (Borrar, Suprimir, cortar, Esc) removes the template. */}
            <textarea
              readOnly
              autoFocus
              rows={Math.min(6, Math.max(2, Math.ceil(template.bodyText.length / 90)))}
              value={template.bodyText}
              aria-label="Texto de la plantilla"
              onKeyDown={(e) => {
                if (e.key === "Backspace" || e.key === "Delete" || e.key === "Escape" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "x")) {
                  e.preventDefault();
                  clearTemplate();
                } else if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              onCut={(e) => {
                e.preventDefault();
                clearTemplate();
              }}
              className="block max-h-40 w-full resize-none bg-transparent text-base text-ink outline-none md:text-sm"
            />
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            name="text"
            onSelect={(e) => {
              caretRef.current = { start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd };
            }}
            rows={2}
            placeholder={windowClosed ? "" : "Escribe un mensaje…"}
            disabled={windowClosed}
            // text-base (16px) on phones: iOS Safari auto-zooms the whole
            // page into any focused field smaller than that.
            className="block max-h-40 min-h-[2.75rem] w-full resize-none bg-transparent px-3 py-2 text-base text-ink outline-none placeholder:text-ink-faint md:min-h-[3.5rem] md:text-sm"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
        )}
        <div className="flex items-center gap-0.5 px-1.5 pb-1.5">
          {!isRecording && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isBusy}
              title="Adjuntar archivo o imagen"
              aria-label="Adjuntar archivo o imagen"
              className={ICON_BUTTON}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                <path d="M21 11.5l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9" />
              </svg>
            </button>
          )}
          <button
            type="button"
            onClick={toggleRecording}
            disabled={isBusy}
            title={isRecording ? "Detener y enviar grabación" : "Grabar nota de voz"}
            aria-label={isRecording ? "Detener y enviar grabación" : "Grabar nota de voz"}
            className={isRecording ? `${ICON_BUTTON} !bg-error !text-white` : ICON_BUTTON}
          >
            {isRecording ? (
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
              </svg>
            )}
          </button>
          {!isRecording && <EmojiPicker onPick={insertEmoji} disabled={isBusy} buttonClassName={ICON_BUTTON} />}
          {!isRecording && (
            <TemplateMenu
              templates={templates}
              onPick={(t) => setPicked({ template: t, at: state.sentCount })}
              disabled={isBusy}
              highlight={windowClosed && !template}
              className={ICON_BUTTON}
            >
              <BoltIcon className="h-5 w-5" />
            </TemplateMenu>
          )}
          <div className="ml-auto flex min-w-0 items-center gap-3 pl-2">
            {template && (
              <button type="button" onClick={() => setPicked(null)} className="text-sm font-medium text-ink-muted transition hover:text-ink">
                Cancelar
              </button>
            )}
            {!windowClosed && windowExpiresAt && clock !== null && (
              <span className="hidden truncate text-xs text-ink-faint md:inline" title="Tiempo para escribir mensajes libres">
                Sesión: {formatRemaining(new Date(windowExpiresAt).getTime() - clock)}
              </span>
            )}
            {!isRecording && (
              <button
                type="submit"
                disabled={isBusy || (windowClosed && !template)}
                className="flex h-9 flex-none items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-60"
              >
                {isUploading ? `${uploadPercent}%` : isPending ? "Enviando…" : template ? "Enviar plantilla" : "Enviar"}
                {!isBusy && (
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                    <path d="M3.4 20.4l17.45-7.48a1 1 0 0 0 0-1.84L3.4 3.6a.99.99 0 0 0-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z" />
                  </svg>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
      {isUploading && (
        <div className="mt-1.5 flex items-center gap-2 px-1" role="status" aria-live="polite">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${uploadPercent}%` }} />
          </div>
          <span className="fl-mono flex-none text-[12px] text-ink-muted">
            Subiendo {pendingFileName} · {uploadPercent}%
          </span>
        </div>
      )}
      {localError ? (
        <p className="mt-1.5 px-1 text-xs font-medium text-error"><IconText text={`⚠ ${localError}`} /></p>
      ) : state.error ? (
        <p className="mt-1.5 px-1 text-xs font-medium text-error"><IconText text={`⚠ No se pudo enviar: ${state.error}`} /></p>
      ) : isUploading ? null : pendingFileName ? (
        <p className="fl-mono mt-1.5 px-1 text-[12px] text-ink-faint">Adjunto: {pendingFileName}</p>
      ) : null}
    </form>
  );
}
