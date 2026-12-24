"use client";

import { IconText } from "@/components/Icon";
import { Fragment, useCallback, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  applyAssistantAction,
  discardAssistantAction,
  getAssistantContext,
  getAssistantThread,
  listAssistantThreads,
  sendAssistantMessage,
  transcribeAssistantAudio,
  type ChatAction,
  type ChatItem,
  type ChatView,
} from "@/lib/assistantActions";
import { AGENCY_SCOPE } from "@/lib/assistant/scope";

// The Asistente Funnels: a floating ✦ button on every dashboard page that
// opens a chat. Other screens can open it with a ready question:
//   window.dispatchEvent(new CustomEvent("fl-assistant-open", { detail: { text } }))

export const ASSISTANT_OPEN_EVENT = "fl-assistant-open";
// The scope picked last (per browser). A conversation is NOT restored on its own: each visit starts clean, and the
// clock button lists the earlier ones.
const SCOPE_KEY = "fl-assistant-scope";
// Whether the floating button is hidden (it can cover parts of a screen); the sidebar's «Asistente» always opens the chat.
const HIDDEN_KEY = "fl-assistant-hidden";
// How many bars the recording wave shows.
const BAR_COUNT = 44;
// The microphone the person picked for voice notes (a device id); empty = automatic.
const MIC_KEY = "fl-assistant-mic";

const AGENCY_SUGGESTIONS = [
  "¿Quiénes están en prueba gratis y cuándo les cobran?",
  "¿Qué clientes se vencen esta semana?",
  "¿Qué cliente me está costando más de IA este mes?",
  "¿Quién no ha conectado WhatsApp todavía?",
];

const SUGGESTIONS = [
  "Escríbeme el prompt para mi agente de IA",
  "Lee mis conversaciones y dime cómo mejorar el prompt",
  "Crea una plantilla para recordar citas",
  "Crea una respuesta automática cuando comenten INFO",
  "¿Cómo van mis métricas este mes?",
];

const SECTION_LABELS: [RegExp, string][] = [
  [/\/crm/, "CRM"],
  [/\/analytics/, "KPIs"],
  [/\/templates/, "Plantillas"],
  [/\/website/, "Sitio web"],
  [/\/inventario/, "Inventario"],
  [/\/redes\/comentarios\/automaticas/, "Redes sociales → Respuestas automáticas"],
  [/\/redes\/comentarios/, "Redes sociales → Comentarios"],
  [/\/redes/, "Redes sociales → Métricas"],
  [/\/conversations\//, "una conversación del CRM"],
  [/\/dashboard\/businesses\/[^/]+$/, "Agente de IA (prompt y configuración)"],
  [/\/dashboard\/clients/, "Clientes"],
  [/\/dashboard\/rentabilidad/, "Rentabilidad"],
  [/\/dashboard\/account/, "Mi perfil"],
  [/\/dashboard\/agentes/, "Agentes de IA"],
];

function pageContext(pathname: string): { businessId: string | null; pageLabel: string | null } {
  const m = pathname.match(/\/dashboard\/businesses\/([^/]+)/);
  const businessId = m && m[1] !== "new" ? m[1] : null;
  const pageLabel = SECTION_LABELS.find(([re]) => re.test(pathname))?.[1] ?? (pathname === "/dashboard" ? "Agente de ventas IA" : null);
  return { businessId, pageLabel };
}

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string | null) => {
  try {
    if (v) localStorage.setItem(k, v);
    else localStorage.removeItem(k);
  } catch {
    // Storage blocked: the chat just starts fresh next time.
  }
};

const hiddenListeners = new Set<() => void>();
function subscribeHidden(onChange: () => void) {
  hiddenListeners.add(onChange);
  const onStorage = (e: StorageEvent) => e.key === HIDDEN_KEY && onChange();
  window.addEventListener("storage", onStorage);
  return () => {
    hiddenListeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}
const getHidden = () => read(HIDDEN_KEY) === "1";
// On the server the button is left out; it appears after load unless it was hidden.
const getHiddenOnServer = () => true;
function setHidden(hidden: boolean) {
  write(HIDDEN_KEY, hidden ? "1" : null);
  hiddenListeners.forEach((l) => l());
}

/**
 * Opens the microphone. On a computer that means the computer's own one: with an iPhone nearby, Chrome on a Mac can
 * pick the PHONE's microphone by itself and record silence. On a phone it is simply the phone's.
 */
async function openMicrophone(preferredId: string | null): Promise<MediaStream> {
  if (preferredId) {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: preferredId } } });
    } catch {
      // That microphone is gone: fall back to the automatic choice.
    }
  }
  const first = await navigator.mediaDevices.getUserMedia({ audio: true });
  if (window.matchMedia("(pointer: coarse)").matches) return first;
  try {
    // Names are only readable once the permission is granted, which it is by now.
    const mics = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput");
    const phoneLike = /iphone|ipad|continuity|tel[eé]fono|phone/i;
    const currentId = first.getAudioTracks()[0]?.getSettings().deviceId;
    const current = mics.find((m) => m.deviceId === currentId);
    if (current && !phoneLike.test(current.label)) return first;
    const own =
      mics.find((m) => /built-?in|integrad|macbook|imac|internal|interno|studio display/i.test(m.label) && !phoneLike.test(m.label)) ??
      mics.find((m) => !phoneLike.test(m.label) && m.deviceId !== "default" && m.deviceId !== "communications");
    if (!own) return first;
    first.getTracks().forEach((t) => t.stop());
    return await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: own.deviceId } } });
  } catch {
    return first;
  }
}

function formatClock(totalSeconds: number): string {
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

// ---- Minimal, safe Markdown (bold, lists, paragraphs) for the replies ----

function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}

function Markdown({ text }: { text: string }) {
  const blocks: { kind: "p" | "ul" | "ol"; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    const kind = /^\s*[-*•]\s+/.test(line) ? "ul" : /^\s*\d+[.)]\s+/.test(line) ? "ol" : line.trim() ? "p" : null;
    if (!kind) {
      blocks.push({ kind: "p", lines: [] });
      continue;
    }
    const content = line.replace(/^\s*([-*•]|\d+[.)])\s+/, "").replace(/^#+\s*/, "");
    const last = blocks[blocks.length - 1];
    if (last && last.kind === kind && (kind !== "p" || last.lines.length)) last.lines.push(content);
    else blocks.push({ kind, lines: [content] });
  }
  return (
    <div className="space-y-2">
      {blocks
        .filter((b) => b.lines.length)
        .map((b, i) =>
          b.kind === "p" ? (
            <p key={i} className="whitespace-pre-wrap">
              {b.lines.map((l, j) => (
                <Fragment key={j}>
                  {j > 0 && <br />}
                  <Inline text={l} />
                </Fragment>
              ))}
            </p>
          ) : b.kind === "ul" ? (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {b.lines.map((l, j) => (
                <li key={j}>
                  <Inline text={l} />
                </li>
              ))}
            </ul>
          ) : (
            <ol key={i} className="list-decimal space-y-1 pl-5">
              {b.lines.map((l, j) => (
                <li key={j}>
                  <Inline text={l} />
                </li>
              ))}
            </ol>
          ),
        )}
    </div>
  );
}

// ---- Proposal card ----

function ActionCard({ action: initial }: { action: ChatAction }) {
  const router = useRouter();
  const [action, setAction] = useState(initial);
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const { preview } = action;
  // A template can be reworded here before it is sent to Meta.
  const [draft, setDraft] = useState(initial.preview.body ?? "");
  const editing = !!preview.editableBody && (action.status === "pending" || action.status === "applying");

  function apply() {
    if (preview.danger && !confirming) {
      setConfirming(true);
      return;
    }
    start(async () => {
      setAction(await applyAssistantAction(action.id, editing ? { bodyText: draft } : undefined));
      setConfirming(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-2.5 rounded-2xl border border-accent/40 bg-surface p-3 shadow-sm">
      <p className="flex items-center gap-2 text-sm font-semibold text-ink">
        <span className="fl-ai-badge flex h-6 w-6 flex-none items-center justify-center rounded-lg text-xs text-accent-ink" aria-hidden="true">
          ✦
        </span>
        {preview.title}
      </p>
      <dl className="space-y-1 text-xs">
        {preview.lines.map((l, i) => (
          <div key={i} className="flex gap-2">
            <dt className="w-24 flex-none text-ink-faint">{l.label}</dt>
            <dd className="min-w-0 flex-1 break-words text-ink">{l.value}</dd>
          </div>
        ))}
      </dl>
      {editing && (
        <div className="space-y-1">
          <label htmlFor={`edit-${action.id}`} className="text-xs font-semibold text-ink-muted">
            Puedes cambiar el texto antes de enviarlo
          </label>
          <textarea
            id={`edit-${action.id}`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={6}
            maxLength={1024}
            disabled={pending}
            className="w-full resize-y rounded-xl border border-border bg-background/70 p-2.5 text-xs leading-relaxed text-ink outline-none focus:border-accent"
          />
          <p className="text-right text-[11px] text-ink-faint">{draft.length} / 1.024</p>
        </div>
      )}
      {preview.body && !editing && (
        <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-background/70 p-2.5 font-sans text-xs leading-relaxed text-ink">
          {preview.body}
        </pre>
      )}
      {action.status === "pending" || action.status === "applying" ? (
        <div className="space-y-2">
          {action.result && <p className="text-xs text-error">{action.result}</p>}
          {confirming && preview.danger && <p className="text-xs font-semibold text-[var(--status-warn)]"><IconText text={`⚠️ ${preview.danger} ¿Seguro?`} /></p>}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending || action.status === "applying"}
              onClick={apply}
              className="flex-1 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-60"
            >
              {pending || action.status === "applying" ? "Aplicando…" : confirming ? `Sí, ${(preview.applyLabel ?? "Aplicar").charAt(0).toLowerCase()}${(preview.applyLabel ?? "Aplicar").slice(1)}` : (preview.applyLabel ?? "Aplicar")}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => (confirming ? setConfirming(false) : start(async () => setAction(await discardAssistantAction(action.id))))}
              className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-ink-muted transition hover:text-ink disabled:opacity-60"
            >
              {confirming ? "Cancelar" : "Descartar"}
            </button>
          </div>
        </div>
      ) : (
        <p
          className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
            action.status === "applied" ? "bg-[#0ca30c]/12 text-[var(--status-good)]" : action.status === "failed" ? "bg-error/10 text-error" : "bg-surface-2 text-ink-muted"
          }`}
        >
          {action.status === "applied" ? `✓ ${action.result}` : action.status === "discarded" ? "Descartado" : action.result}
        </p>
      )}
    </div>
  );
}

// ---- Chat ----

const THINKING = ["Revisando tu cuenta…", "Leyendo la información…", "Preparando la respuesta…"];

function Thinking() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % THINKING.length), 2500);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="flex items-center gap-2 text-sm text-ink-muted" role="status">
      <span className="fl-ai-badge h-2 w-2 animate-ping rounded-full" />
      {THINKING[i]}
    </div>
  );
}

function Item({ item }: { item: ChatItem }) {
  if (item.type === "user")
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-accent px-3 py-2 text-sm text-accent-ink">{item.text}</p>
      </div>
    );
  if (item.type === "assistant")
    return (
      <div className="max-w-[92%] break-words text-sm leading-relaxed text-ink">
        <Markdown text={item.text} />
      </div>
    );
  if (item.type === "step") return <p className="text-xs text-ink-faint"><IconText text={`🔎 ${item.label}`} /></p>;
  return <ActionCard action={item.action} />;
}

type Ctx = { isAgency: boolean; businesses: { id: string; name: string }[] };

function ScopeIcon({ agency }: { agency: boolean }) {
  return <span aria-hidden="true"><IconText text={`${agency ? "🏢" : "🤖"}`} /></span>;
}

export function AssistantChat() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [ctx, setCtx] = useState<Ctx | null>(null);
  // An explicit choice (selector, picker or history) wins while the person stays on that page.
  const [picked, setPicked] = useState<{ scope: string; path: string } | null>(null);
  const [views, setViews] = useState<Record<string, ChatView | null>>({});
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [history, setHistory] = useState<{ id: string; title: string; scopeLabel: string }[] | null>(null);
  const [choosing, setChoosing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { businessId, pageLabel } = pageContext(pathname);
  const hidden = useSyncExternalStore(subscribeHidden, getHidden, getHiddenOnServer);

  // Voice: record, turn it into text on the server and send it like a typed message.
  const [rec, setRec] = useState<"idle" | "recording" | "transcribing">("idle");
  const [recSeconds, setRecSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const discardRef = useRef(false);
  const loudestRef = useRef(0);
  const [micLabel, setMicLabel] = useState("");
  // The last moments of the voice, drawn like WhatsApp's recording bar: one bar per instant, the newest on the right.
  const [bars, setBars] = useState<number[]>(() => Array(BAR_COUNT).fill(0));
  const [heard, setHeard] = useState(false);
  const [micMenu, setMicMenu] = useState<{ id: string; label: string }[] | null>(null);
  const [micChoice, setMicChoice] = useState("");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sendRef = useRef<(text: string) => void>(() => {});

  const valid = useCallback(
    (s: string | null | undefined): s is string => !!s && !!ctx && (s === AGENCY_SCOPE ? ctx.isAgency : ctx.businesses.some((b) => b.id === s)),
    [ctx],
  );
  // One business at a time: the one picked here, else the one on screen, else
  // the last one used, else the only one there is. null = ask first.
  const scope: string | null = !ctx
    ? null
    : picked && picked.path === pathname && valid(picked.scope)
      ? picked.scope
      : valid(businessId)
        ? businessId
        : valid(read(SCOPE_KEY))
          ? read(SCOPE_KEY)
          : !ctx.isAgency && ctx.businesses.length === 1
            ? ctx.businesses[0].id
            : null;
  const view = scope ? (views[scope] ?? null) : null;
  const scopeName = scope === AGENCY_SCOPE ? "Mi agencia" : (ctx?.businesses.find((b) => b.id === scope)?.name ?? null);
  const canSwitch = !!ctx && (ctx.isAgency || ctx.businesses.length > 1);

  const choose = useCallback(
    (next: string) => {
      setPicked({ scope: next, path: pathname });
      write(SCOPE_KEY, next);
      setChoosing(false);
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 50);
    },
    [pathname],
  );

  const send = useCallback(
    (raw: string) => {
      const body = raw.trim();
      if (!body || pending || !scope) return;
      setError(null);
      setText("");
      setHistory(null);
      write(SCOPE_KEY, scope);
      // Show the question right away while the assistant works.
      setViews((all) => {
        const v = all[scope];
        return { ...all, [scope]: { threadId: v?.threadId ?? "", title: v?.title ?? body, scope, items: [...(v?.items ?? []), { type: "user", text: body }] } };
      });
      start(async () => {
        const res = await sendAssistantMessage({ threadId: view?.threadId || null, text: body, scope, pageLabel }).catch(() => ({
          ok: false as const,
          error: "No hubo conexión. Intenta de nuevo.",
          view: undefined,
        }));
        if (res.view) {
          const v = res.view;
          setViews((all) => ({ ...all, [v.scope]: v }));
        }
        if (!res.ok) setError(res.error);
      });
    },
    [pageLabel, pending, scope, view?.threadId],
  );

  useEffect(() => {
    sendRef.current = send;
  });

  const MAX_RECORDING_SECONDS = 120;

  function stopTimer() {
    if (recTimerRef.current) clearInterval(recTimerRef.current);
    recTimerRef.current = null;
  }

  function closeAudioMeter() {
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
  }

  function cancelRecording() {
    discardRef.current = true;
    stopTimer();
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    else setRec("idle");
  }

  function stopRecording() {
    stopTimer();
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
  }

  async function startRecording() {
    if (!scope || pending || rec !== "idle") return;
    setError(null);
    try {
      const stream = await openMicrophone(read(MIC_KEY) || null);
      setMicLabel(stream.getAudioTracks()[0]?.label || "");
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      discardRef.current = false;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        closeAudioMeter();
        if (discardRef.current || chunksRef.current.length === 0) {
          discardRef.current = false;
          setRec("idle");
          return;
        }
        // Nothing but silence (wrong or muted microphone): don't send it, a silent clip would come back as made-up words.
        if (loudestRef.current < 0.04) {
          setRec("idle");
          setError("No se escuchó nada. Revisa que tu micrófono esté activo y habla un poco más fuerte.");
          return;
        }
        setRec("transcribing");
        const type = recorder.mimeType || "audio/webm";
        const form = new FormData();
        form.set("audio", new File(chunksRef.current, "nota-de-voz", { type }));
        form.set("scope", scope);
        const res = await transcribeAssistantAudio(form).catch(() => ({ ok: false as const, error: "No hubo conexión. Intenta de nuevo." }));
        setRec("idle");
        if (res.ok) sendRef.current(res.text);
        else setError(res.error);
      };
      recorderRef.current = recorder;
      // A level meter, only to know whether anything was said.
      loudestRef.current = 0;
      setHeard(false);
      setBars(Array(BAR_COUNT).fill(0));
      let analyser: AnalyserNode | null = null;
      try {
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;
        analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(analyser);
      } catch {
        // No meter: the check is skipped (treated as loud enough).
        loudestRef.current = 1;
      }
      const samples = new Uint8Array(analyser?.fftSize ?? 0);
      recorder.start();
      setRec("recording");
      setRecSeconds(0);
      const startedAt = Date.now();
      recTimerRef.current = setInterval(() => {
        if (analyser) {
          analyser.getByteTimeDomainData(samples);
          let peak = 0;
          let sum = 0;
          for (const v of samples) {
            const d = Math.abs(v - 128) / 128;
            peak = Math.max(peak, d);
            sum += d * d;
          }
          loudestRef.current = Math.max(loudestRef.current, peak);
          // The wave follows how loud the voice is right now (RMS), not a single spike.
          const rms = Math.sqrt(sum / samples.length);
          setBars((all) => [...all.slice(1), Math.min(1, rms * 7)]);
          if (peak >= 0.04) setHeard(true);
        }
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        setRecSeconds(elapsed);
        if (elapsed >= MAX_RECORDING_SECONDS) stopRecording();
      }, 120);
    } catch {
      setError("No se pudo usar el micrófono. Revisa el permiso del navegador.");
    }
  }

  // Leaving while recording throws the recording away.
  useEffect(
    () => () => {
      discardRef.current = true;
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    },
    [],
  );

  // The list of microphones this device has (the phone's own, the computer's, a headset…).
  async function toggleMicMenu() {
    if (micMenu) {
      setMicMenu(null);
      return;
    }
    try {
      // Names are only readable once the permission is granted.
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true });
      probe.getTracks().forEach((t) => t.stop());
      const mics = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput" && d.deviceId !== "default" && d.deviceId !== "communications");
      setMicChoice(read(MIC_KEY) ?? "");
      setMicMenu(mics.map((m, i) => ({ id: m.deviceId, label: m.label || `Micrófono ${i + 1}` })));
    } catch {
      setError("No se pudo usar el micrófono. Revisa el permiso del navegador.");
    }
  }

  function pickMic(id: string) {
    write(MIC_KEY, id || null);
    setMicChoice(id);
    setMicMenu(null);
  }

  function closePanel() {
    if (recorderRef.current && recorderRef.current.state === "recording") cancelRecording();
    setOpen(false);
  }
  const closeRef = useRef(closePanel);
  useEffect(() => {
    closeRef.current = closePanel;
  });

  // Open from anywhere (e.g. the agent's prompt editor), optionally with a question.
  useEffect(() => {
    const onOpen = (e: Event) => {
      setOpen(true);
      const preset = (e as CustomEvent<{ text?: string }>).detail?.text;
      if (preset) setText(preset);
      setTimeout(() => inputRef.current?.focus(), 50);
    };
    window.addEventListener(ASSISTANT_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(ASSISTANT_OPEN_EVENT, onOpen);
  }, []);

  // What the person can work on, read once when the chat first opens.
  useEffect(() => {
    if (!open || ctx) return;
    getAssistantContext()
      .then(setCtx)
      .catch(() => setCtx({ isAgency: false, businesses: [] }));
  }, [open, ctx]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [view?.items.length, pending, open, scope]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // On a phone, an open WhatsApp/Messenger chat owns the bottom of the screen.
  // Inside a page's editor (it has its own ✦ IA tab and a bottom bar) the phone has no floating button.
  const inPageEditor = /\/website\/[^/]+$/.test(pathname) && !pathname.endsWith("/website/muestra");
  const chatOpenOnPhone = inPageEditor || !!searchParams.get("conv") || (pathname.includes("/conversaciones") && !!searchParams.get("c"));
  const agencyScope = scope === AGENCY_SCOPE;
  const showPicker = !!ctx && (!scope || choosing);

  const scopeOptions = ctx
    ? [
        ...(ctx.isAgency ? [{ id: AGENCY_SCOPE, name: "Mi agencia", hint: "Todos tus clientes, membresías y rentabilidad" }] : []),
        ...ctx.businesses.map((b) => ({ id: b.id, name: b.name, hint: "Su agente, CRM, plantillas, catálogo y página" })),
      ]
    : [];

  return (
    <>
      {!open && !hidden && (
        <div className={`group fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] right-4 z-40 md:bottom-6 md:right-6 ${chatOpenOnPhone ? "hidden md:block" : ""}`}>
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setTimeout(() => inputRef.current?.focus(), 50);
            }}
            aria-label="Abrir el Asistente Funnels"
            className="fl-raised flex items-center gap-2 rounded-full bg-surface p-2.5 text-sm font-semibold text-ink shadow-lg transition hover:-translate-y-0.5 md:px-4 md:py-3"
          >
            <span className="fl-ai-badge flex h-8 w-8 items-center justify-center rounded-full text-base text-accent-ink md:h-7 md:w-7 md:text-sm" aria-hidden="true">
              ✦
            </span>
            <span className="hidden md:inline">Asistente</span>
          </button>
          <button
            type="button"
            onClick={() => setHidden(true)}
            aria-label="Ocultar el botón del asistente"
            title="Ocultar (lo abres desde «Asistente» en el menú)"
            className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-border-strong bg-surface text-ink-muted shadow transition hover:text-ink md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
          >
            <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Asistente Funnels"
          className="fixed inset-0 z-50 flex flex-col bg-surface pb-[env(safe-area-inset-bottom,0px)] pt-[env(safe-area-inset-top,0px)] md:inset-auto md:bottom-6 md:right-6 md:h-[min(42rem,calc(100dvh-3rem))] md:w-[26rem] md:rounded-3xl md:border md:border-border md:pb-0 md:pt-0 md:shadow-2xl"
        >
          <header className="flex items-center gap-2.5 border-b border-border px-4 py-3">
            <span className="fl-ai-badge flex h-9 w-9 flex-none items-center justify-center rounded-xl text-accent-ink" aria-hidden="true">
              ✦
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-tight text-ink">Asistente Funnels</p>
              {scopeName && canSwitch ? (
                <button
                  type="button"
                  onClick={() => setChoosing((c) => !c)}
                  aria-expanded={choosing}
                  title="Cambiar el negocio con el que trabaja el asistente"
                  className="flex max-w-full items-center gap-1 truncate text-xs font-semibold text-accent hover:underline"
                >
                  <ScopeIcon agency={agencyScope} />
                  <span className="truncate">{scopeName}</span>
                  <span aria-hidden="true">▾</span>
                </button>
              ) : (
                <p className="truncate text-xs text-ink-muted">{scopeName ?? (pageLabel ? `Estás en ${pageLabel}` : "Pídeme lo que necesites de la plataforma")}</p>
              )}
            </div>
            <button
              type="button"
              title="Conversaciones anteriores"
              aria-label="Conversaciones anteriores"
              onClick={() => (history ? setHistory(null) : listAssistantThreads().then(setHistory).catch(() => setHistory([])))}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-2 hover:text-ink"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5M12 7v5l3 2" />
              </svg>
            </button>
            <button
              type="button"
              title="Nueva conversación"
              aria-label="Nueva conversación"
              disabled={!scope}
              onClick={() => {
                if (!scope) return;
                setViews((all) => ({ ...all, [scope]: null }));
                setHistory(null);
                setError(null);
                inputRef.current?.focus();
              }}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-2 hover:text-ink disabled:opacity-40"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Cerrar el asistente"
              onClick={closePanel}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-ink-muted transition hover:bg-surface-2 hover:text-ink"
            >
              ×
            </button>
          </header>

          {history && (
            <div className="max-h-64 overflow-y-auto border-b border-border bg-surface-2/50 p-2">
              {history.length === 0 && <p className="p-2 text-sm text-ink-muted">Aún no tienes conversaciones guardadas.</p>}
              {history.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    setHistory(null);
                    start(async () => {
                      const v = await getAssistantThread(h.id).catch(() => null);
                      if (!v) return;
                      setViews((all) => ({ ...all, [v.scope]: v }));
                      choose(v.scope);
                    });
                  }}
                  className="block w-full rounded-lg px-3 py-2 text-left transition hover:bg-surface"
                >
                  <span className="block truncate text-sm text-ink">{h.title}</span>
                  <span className="block truncate text-xs text-ink-faint">{h.scopeLabel}</span>
                </button>
              ))}
            </div>
          )}

          <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
            {!ctx && <Thinking />}
            {showPicker && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <p className="text-base font-semibold text-ink">¿Con qué trabajamos?</p>
                  <p className="text-sm text-ink-muted">El asistente trabaja con un negocio a la vez, para no mezclar información. Puedes cambiarlo cuando quieras arriba.</p>
                </div>
                <div className="flex flex-col gap-2">
                  {scopeOptions.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => choose(o.id)}
                      aria-current={scope === o.id ? "true" : undefined}
                      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition hover:border-accent/50 hover:bg-accent/10 ${
                        scope === o.id ? "border-accent/60 bg-accent/10" : "border-border bg-surface-2/50"
                      }`}
                    >
                      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-surface text-base">
                        <ScopeIcon agency={o.id === AGENCY_SCOPE} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-ink">{o.name}</span>
                        <span className="block truncate text-xs text-ink-muted">{o.hint}</span>
                      </span>
                    </button>
                  ))}
                  {scopeOptions.length === 0 && <p className="text-sm text-ink-muted">Todavía no tienes negocios. Crea tu primer agente de IA para empezar.</p>}
                </div>
              </div>
            )}
            {!showPicker && scope && !view?.items.length && !pending && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <p className="text-base font-semibold text-ink">{agencyScope ? "¿Qué quieres saber de tus clientes?" : "¿Qué hacemos hoy?"}</p>
                  <p className="text-sm text-ink-muted">
                    {agencyScope
                      ? "Te digo quién está en prueba, quién se vence, quién no ha conectado WhatsApp y cuánto te deja cada cliente. Para cambiar algo de un negocio, elígelo arriba."
                      : "Pídeme cosas en tus palabras: escribo el prompt de tu agente, creo plantillas y respuestas automáticas, cargo productos, edito tu página o reviso tus métricas. Antes de cambiar algo te muestro la propuesta para que la apliques."}
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  {(agencyScope ? AGENCY_SUGGESTIONS : SUGGESTIONS).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-xl border border-border bg-surface-2/50 px-3 py-2.5 text-left text-sm text-ink transition hover:border-accent/50 hover:bg-accent/10"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {!showPicker &&
              view?.items.map((item, i) => <Item key={item.type === "action" ? item.action.id : `${i}-${item.type}`} item={item} />)}
            {pending && ctx && <Thinking />}
            {error && <p className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}
          </div>

          {rec === "idle" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(text);
              }}
              className="relative flex items-end gap-2 border-t border-border p-3"
            >
              <label htmlFor="assistant-input" className="sr-only">
                Escribe tu mensaje al asistente
              </label>
              <textarea
                id="assistant-input"
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(text);
                  }
                }}
                rows={1}
                maxLength={4000}
                disabled={!scope}
                placeholder={scope ? "Escribe lo que necesitas" : "Elige una opción arriba"}
                className="max-h-32 min-h-[2.75rem] flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-base text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none disabled:opacity-60 md:text-sm"
              />
              <button
                type="button"
                onClick={startRecording}
                disabled={pending || !scope}
                aria-label="Hablarle al asistente"
                title="Hablarle al asistente (nota de voz)"
                className="flex h-11 w-11 flex-none items-center justify-center rounded-xl border border-border text-ink-muted transition hover:border-accent hover:text-accent disabled:opacity-50"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
                </svg>
              </button>
              {micMenu && (
                <div className="absolute bottom-full right-3 z-10 mb-2 w-72 max-w-[calc(100%-1.5rem)] rounded-xl border border-border-strong bg-surface p-1.5 shadow-2xl" role="listbox" aria-label="Micrófono">
                  <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-faint">Micrófono</p>
                  {[{ id: "", label: "Automático" }, ...micMenu].map((m) => (
                    <button
                      key={m.id || "auto"}
                      type="button"
                      role="option"
                      aria-selected={micChoice === m.id}
                      onClick={() => pickMic(m.id)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition hover:bg-surface-2 ${micChoice === m.id ? "font-semibold text-ink" : "text-ink-muted"}`}
                    >
                      <span className="min-w-0 flex-1 truncate">{m.label}</span>
                      {micChoice === m.id && <span aria-hidden="true" className="text-accent">✓</span>}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={toggleMicMenu}
                disabled={pending || !scope}
                aria-label="Elegir micrófono"
                title="Elegir el micrófono (del teléfono, del computador…)"
                className="-ml-1 flex h-11 w-7 flex-none items-center justify-center rounded-lg text-ink-faint transition hover:text-ink disabled:opacity-50"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              <button
                type="submit"
                disabled={pending || !text.trim() || !scope}
                aria-label="Enviar"
                className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-accent text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </form>
          ) : (
            <div className="space-y-1.5 border-t border-border p-3" role="status">
              {rec === "recording" ? (
                <>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cancelRecording}
                      aria-label="Cancelar la grabación"
                      title="Cancelar"
                      className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-ink-muted transition hover:bg-error/10 hover:text-error"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                        <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
                      </svg>
                    </button>
                    <div className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-full border border-border bg-background px-4">
                      <span className="relative flex h-2.5 w-2.5 flex-none">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-error opacity-75" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-error" />
                      </span>
                      <span className="fl-mono flex-none text-sm tabular-nums text-ink">{formatClock(recSeconds)}</span>
                      <div className="flex h-7 min-w-0 flex-1 items-center justify-end gap-[2px] overflow-hidden" aria-hidden="true">
                        {bars.map((v, i) => (
                          <span key={i} style={{ height: `${Math.max(14, Math.round(v * 100))}%` }} className={`w-[3px] flex-none rounded-full ${v > 0.1 ? "bg-accent" : "bg-ink-faint/50"}`} />
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={stopRecording}
                      aria-label="Terminar y enviar"
                      title="Terminar y enviar"
                      className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-accent text-accent-ink transition hover:bg-accent-hover"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                        <path d="M5 12h14M13 6l6 6-6 6" />
                      </svg>
                    </button>
                  </div>
                  <p className={`truncate px-1 text-xs ${heard ? "text-accent" : recSeconds >= 2 ? "text-[#b97800]" : "text-ink-muted"}`}>
                    {heard ? "Te estoy escuchando." : recSeconds >= 2 ? "No se escucha tu voz. Acércate al micrófono o revisa que sea el correcto." : "Habla ahora…"}
                    {micLabel && <span className="text-ink-faint"> · {micLabel}</span>}
                  </p>
                </>
              ) : (
                <div className="flex items-center gap-3">
                  <span className="fl-ai-badge h-2 w-2 animate-ping rounded-full" />
                  <span className="text-sm text-ink-muted">Entendiendo tu nota de voz…</span>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
