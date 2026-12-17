"use client";

import { IconText } from "@/components/Icon";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  deleteCommentAutoReply,
  duplicateCommentAutoReply,
  listRulePosts,
  runCommentAutoRepliesNow,
  saveCommentAutoReply,
  setCommentAutoReplyEnabled,
  type AutoReplyInput,
} from "@/lib/socialActions";
import { askConfirm } from "@/components/ConfirmHost";
import { VariableMenu } from "@/components/VariableMenu";
import { COMMENT_VARIABLES } from "@/lib/commentVariables";
import { MAX_BUTTON_TITLE, MAX_PRIVATE_BUTTONS, type PrivateButton } from "@/lib/commentButtons";
import { MAX_POST_TARGETS, type PostTarget } from "@/lib/commentPosts";
import { MAX_KEYWORDS, parseKeywords } from "@/lib/commentKeywords";
import type { RulePost } from "@/lib/metaComments";

const VARIABLE_ITEMS = COMMENT_VARIABLES.map((v) => ({ key: v.token, label: v.label, help: v.help }));

/** Puts a piece of data where the cursor is in the text box with this id. */
function insertToken(id: string, token: string, current: string, set: (value: string) => void) {
  const box = document.getElementById(id) as HTMLTextAreaElement | null;
  const start = box?.selectionStart ?? current.length;
  const end = box?.selectionEnd ?? current.length;
  const next = `${current.slice(0, start)}${token}${current.slice(end)}`;
  if (next.length > 1000) return;
  set(next);
  requestAnimationFrame(() => {
    box?.focus();
    box?.setSelectionRange(start + token.length, start + token.length);
  });
}

export type RuleView = {
  id: string;
  name: string;
  keywords: string[];
  networks: string[];
  publicReplies: string[];
  privateMessage: string | null;
  privateButtons: PrivateButton[];
  postTargets: PostTarget[];
  enabled: boolean;
  replyCount: number;
  lastTriggeredLabel: string | null;
};

const NETWORK_LABEL: Record<string, string> = { facebook: "Facebook", instagram: "Instagram" };

const EXAMPLE: AutoReplyInput = {
  name: "Pide info",
  keywords: "info, precio, cuánto, valor",
  networks: ["facebook", "instagram"],
  publicReplies: ["¡Hola {nombre}! Te enviamos la información por mensaje privado 📩", "¡Claro {nombre}! Revisa tus mensajes, ya te escribimos 😊"],
  privateMessage: "¡Hola {nombre}! Gracias por comentar 🙌 Te cuento los precios y cómo agendar. ¿Para qué día te gustaría?",
};

const fieldBase =
  "rounded-lg border border-border bg-background px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none";
const field = `w-full ${fieldBase}`;

function TargetThumb({ t, size }: { t: PostTarget; size: string }) {
  // A picture link that no longer loads (Meta's expire) falls back to the network's letters instead of a broken image.
  const [failed, setFailed] = useState(false);
  return t.thumbnail && !failed ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={t.thumbnail} alt="" className={`${size} flex-none rounded-md object-cover`} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
  ) : (
    <span className={`${size} flex flex-none items-center justify-center rounded-md bg-surface-2 text-[10px] text-ink-faint`}>{t.network === "facebook" ? "FB" : "IG"}</span>
  );
}

function PostGrid({ posts, selected, onToggle }: { posts: RulePost[]; selected: PostTarget[]; onToggle: (p: RulePost) => void }) {
  if (posts.length === 0) return <p className="text-sm text-ink-muted">No encontré publicaciones con este filtro. Prueba con «Todas».</p>;
  return (
    <ul className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 lg:grid-cols-5">
      {posts.map((p) => {
        const on = selected.some((t) => t.id === p.id);
        return (
          <li key={p.id}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(p)}
              className={`group relative block w-full overflow-hidden rounded-xl border text-left transition ${on ? "border-accent ring-2 ring-accent" : "border-border hover:border-border-strong"}`}
            >
              {p.thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.thumbnail} alt="" className="aspect-square w-full object-cover" loading="lazy" />
              ) : (
                <span className="flex aspect-square w-full items-center justify-center bg-surface-2 text-xs text-ink-faint">{p.type}</span>
              )}
              <span className="absolute left-1.5 top-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">{p.network === "facebook" ? "Facebook" : "Instagram"} · {p.type}</span>
              {on && <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-ink">✓</span>}
              <span className="block truncate px-2 py-1.5 text-xs text-ink">{p.text || "Sin texto"}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function RuleForm({
  businessId,
  rule,
  preset,
  hasIg,
  onDone,
}: {
  businessId: string;
  rule: RuleView | null;
  /** A ready-made rule to start a new one from. */
  preset?: AutoReplyInput | null;
  hasIg: boolean;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(rule?.name ?? preset?.name ?? "");
  // The words are bubbles: each one is confirmed with Enter, so what is saved is what is seen.
  const [keywords, setKeywords] = useState<string[]>(rule?.keywords ?? parseKeywords(preset?.keywords ?? ""));
  const [draft, setDraft] = useState("");
  const [keywordNote, setKeywordNote] = useState<string | null>(null);
  const [networks, setNetworks] = useState<string[]>(rule?.networks ?? (preset ? (hasIg ? preset.networks : ["facebook"]) : hasIg ? ["facebook", "instagram"] : ["facebook"]));
  const [replies, setReplies] = useState<string[]>(rule?.publicReplies.length ? rule.publicReplies : preset?.publicReplies.length ? preset.publicReplies : [""]);
  const [privateMessage, setPrivateMessage] = useState(rule?.privateMessage ?? preset?.privateMessage ?? "");
  const [buttons, setButtons] = useState<PrivateButton[]>(rule?.privateButtons ?? []);
  // Which publications the rule covers: all of them, or only the ones picked here.
  const [scope, setScope] = useState<"all" | "some">(rule?.postTargets.length ? "some" : "all");
  const [targets, setTargets] = useState<PostTarget[]>(rule?.postTargets ?? []);
  const [posts, setPosts] = useState<RulePost[] | null>(null);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [postsError, setPostsError] = useState<string | null>(null);
  const [onlyVideos, setOnlyVideos] = useState(true);

  function useExample() {
    setName(EXAMPLE.name);
    setKeywords(parseKeywords(EXAMPLE.keywords));
    setDraft("");
    setNetworks(hasIg ? EXAMPLE.networks : ["facebook"]);
    setReplies(EXAMPLE.publicReplies);
    setPrivateMessage(EXAMPLE.privateMessage);
  }

  async function loadPosts() {
    setLoadingPosts(true);
    setPostsError(null);
    const res = await listRulePosts(businessId);
    setLoadingPosts(false);
    if (res.ok) setPosts(res.posts);
    else setPostsError(res.error);
  }

  function chooseScope(next: "all" | "some") {
    setScope(next);
    if (next === "some" && !posts && !loadingPosts) void loadPosts();
  }

  function addKeywords(text: string) {
    const added = parseKeywords(text);
    if (added.length === 0) return;
    const repeated = added.filter((k) => keywords.includes(k));
    setKeywordNote(repeated.length > 0 ? `«${repeated.join("», «")}» ya está en la lista: mayúsculas y tildes cuentan igual, no hace falta repetirla.` : null);
    setKeywords((prev) => [...prev, ...added.filter((k) => !prev.includes(k))].slice(0, MAX_KEYWORDS));
  }

  function togglePost(p: RulePost) {
    setTargets((prev) =>
      prev.some((t) => t.id === p.id) ? prev.filter((t) => t.id !== p.id) : prev.length >= MAX_POST_TARGETS ? prev : [...prev, { id: p.id, network: p.network, text: p.text.slice(0, 140), thumbnail: p.thumbnail }],
    );
  }

  function save() {
    setError(null);
    if (scope === "some" && targets.length === 0) {
      setError("Elige al menos una publicación, o deja «Todas las publicaciones».");
      return;
    }
    // A word typed but not yet confirmed with Enter still counts.
    const finalKeywords = [...keywords, ...parseKeywords(draft).filter((k) => !keywords.includes(k))].slice(0, MAX_KEYWORDS);
    setKeywords(finalKeywords);
    setDraft("");
    start(async () => {
      const res = await saveCommentAutoReply(businessId, rule?.id ?? null, { name, keywords: finalKeywords.join(", "), networks, publicReplies: replies, privateMessage, privateButtons: buttons, postTargets: scope === "some" ? targets : [] });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (res.warning) window.alert(res.warning);
      onDone();
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {!rule && (
        <button type="button" onClick={useExample} className="text-sm font-semibold text-accent hover:underline">
          <IconText text="✨ Llenar con un ejemplo" />
        </button>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="rule-keywords" className="block text-sm font-semibold text-ink">
            Palabras clave
          </label>
          <div className={`${field} flex min-h-[2.75rem] flex-wrap items-center gap-1.5 !py-1.5 focus-within:border-accent`}>
            {keywords.map((k) => (
              <span key={k} className="inline-flex max-w-full items-center gap-1 rounded-full border border-accent/50 bg-accent/10 py-0.5 pl-3 pr-1 text-sm text-ink">
                <span className="truncate">{k}</span>
                <button
                  type="button"
                  aria-label={`Quitar la palabra ${k}`}
                  onClick={() => setKeywords(keywords.filter((x) => x !== k))}
                  className="flex h-5 w-5 flex-none items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-2 hover:text-ink"
                >
                  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </span>
            ))}
            <input
              id="rule-keywords"
              value={draft}
              onChange={(e) => {
                const v = e.target.value;
                setKeywordNote(null);
                // Pasting "info, precio, quiero" (or typing a comma) closes the words at once.
                if (/[,;\n]/.test(v)) {
                  addKeywords(v);
                  setDraft("");
                } else setDraft(v);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addKeywords(draft);
                  setDraft("");
                } else if (e.key === "Backspace" && draft === "" && keywords.length > 0) {
                  setKeywords(keywords.slice(0, -1));
                }
              }}
              onBlur={() => {
                addKeywords(draft);
                setDraft("");
              }}
              disabled={keywords.length >= MAX_KEYWORDS}
              placeholder={keywords.length === 0 ? "Escribe una palabra y pulsa Enter" : "Otra palabra…"}
              className="min-w-[8rem] flex-1 bg-transparent py-1 text-ink outline-none placeholder:text-ink-faint focus-visible:!shadow-none"
            />
          </div>
          <p className="text-xs text-ink-muted">
            Escribe una palabra y pulsa <strong>Enter</strong>: queda en una burbuja. Mayúsculas, tildes, plurales y letras repetidas («laboratorioo») cuentan solas.
            Agrega aparte otras formas, como «labo». Si escribes varias palabras juntas, cuentan como una sola frase.
          </p>
          {keywordNote && <p className="text-xs font-semibold text-[var(--status-warn)]">{keywordNote}</p>}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="rule-name" className="block text-sm font-semibold text-ink">
            Nombre de la regla <span className="font-normal text-ink-muted">(opcional)</span>
          </label>
          <input id="rule-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Ej. Promo blanqueamiento" className={field} />
        </div>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-semibold text-ink">Dónde responde</legend>
        <div className="flex flex-wrap gap-2">
          {(["facebook", "instagram"] as const).map((n) => {
            const on = networks.includes(n);
            const disabled = n === "instagram" && !hasIg;
            return (
              <button
                key={n}
                type="button"
                aria-pressed={on}
                disabled={disabled}
                title={disabled ? "Tu página no tiene una cuenta de Instagram conectada" : undefined}
                onClick={() => setNetworks(on ? networks.filter((x) => x !== n) : [...networks, n])}
                className="fl-chip rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
              >
                {on ? "✓ " : ""}
                {NETWORK_LABEL[n]}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-2">
        <p className="text-sm font-semibold text-ink">En qué publicaciones responde</p>
        <div role="radiogroup" aria-label="En qué publicaciones responde" className="fl-seg">
          <button type="button" role="radio" aria-checked={scope === "all"} onClick={() => chooseScope("all")} className="fl-seg-item">
            Todas las publicaciones
          </button>
          <button type="button" role="radio" aria-checked={scope === "some"} onClick={() => chooseScope("some")} className="fl-seg-item">
            Elegir publicaciones
          </button>
        </div>
        {scope === "some" && (
          <div className="space-y-2 rounded-xl border border-border p-3">
            {targets.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Publicaciones elegidas">
                {targets.map((t) => (
                  <li key={t.id} className="flex items-center gap-2 rounded-lg border border-accent bg-surface-2 py-1 pl-1 pr-2 text-xs text-ink">
                    <TargetThumb t={t} size="h-8 w-8" />
                    <span className="max-w-32 truncate">{t.text || (t.network === "facebook" ? "Publicación de Facebook" : "Publicación de Instagram")}</span>
                    <button type="button" aria-label="Quitar publicación" onClick={() => setTargets(targets.filter((x) => x.id !== t.id))} className="text-ink-muted hover:text-ink">
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div role="radiogroup" aria-label="Qué publicaciones mostrar" className="fl-seg">
                <button type="button" role="radio" aria-checked={onlyVideos} onClick={() => setOnlyVideos(true)} className="fl-seg-item px-3 py-1 text-xs">
                  Solo videos
                </button>
                <button type="button" role="radio" aria-checked={!onlyVideos} onClick={() => setOnlyVideos(false)} className="fl-seg-item px-3 py-1 text-xs">
                  Todas
                </button>
              </div>
              <span className="text-xs text-ink-muted">
                {targets.length}/{MAX_POST_TARGETS} elegidas
              </span>
            </div>
            {loadingPosts && <p className="text-sm text-ink-muted">Cargando tus publicaciones…</p>}
            {postsError && (
              <p className="text-sm text-error">
                {postsError}{" "}
                <button type="button" onClick={() => void loadPosts()} className="font-semibold underline">
                  Reintentar
                </button>
              </p>
            )}
            {posts && (
              <PostGrid posts={posts.filter((p) => networks.includes(p.network) && (!onlyVideos || p.isVideo))} selected={targets} onToggle={togglePost} />
            )}
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-ink">Respuesta pública en el comentario</p>
        <p className="text-xs text-ink-muted">
          Si escribes varias, la plataforma elige una al azar. Con el menú Datos pones el nombre de quien comentó.
        </p>
        {replies.map((r, i) => (
          <div key={i} className="flex gap-2">
            <label htmlFor={`rule-reply-${i}`} className="sr-only">
              Respuesta {i + 1}
            </label>
            <div className="min-w-0 flex-1 space-y-1.5">
              <textarea
                id={`rule-reply-${i}`}
                value={r}
                onChange={(e) => setReplies(replies.map((x, j) => (j === i ? e.target.value : x)))}
                rows={2}
                maxLength={1000}
                placeholder="¡Hola {nombre}! Te escribimos por privado 📩"
                className={field}
              />
              <VariableMenu items={VARIABLE_ITEMS} onPick={(token) => insertToken(`rule-reply-${i}`, token, r, (v) => setReplies(replies.map((x, j) => (j === i ? v : x))))} />
            </div>
            {replies.length > 1 && (
              <button
                type="button"
                onClick={() => setReplies(replies.filter((_, j) => j !== i))}
                aria-label={`Quitar respuesta ${i + 1}`}
                className="h-9 flex-none rounded-lg px-2 text-ink-muted hover:bg-surface-2 hover:text-ink"
              >
                ✕
              </button>
            )}
          </div>
        ))}
        {replies.length < 5 && (
          <button type="button" onClick={() => setReplies([...replies, ""])} className="text-xs font-semibold text-accent hover:underline">
            + Otra versión
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="rule-private" className="block text-sm font-semibold text-ink">
          Mensaje privado <span className="font-normal text-ink-muted">(opcional)</span>
        </label>
        <textarea
          id="rule-private"
          value={privateMessage}
          onChange={(e) => setPrivateMessage(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="¡Hola {nombre}! Gracias por comentar. Te cuento…"
          className={field}
        />
        <VariableMenu items={VARIABLE_ITEMS} onPick={(token) => insertToken("rule-private", token, privateMessage, setPrivateMessage)} />
        <div className="space-y-2 rounded-xl border border-dashed border-border-strong p-3">
          <p className="text-sm font-semibold text-ink">
            Botones <span className="font-normal text-ink-muted">(opcional, hasta {MAX_PRIVATE_BUTTONS})</span>
          </p>
          {buttons.map((b, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                aria-label={`Texto del botón ${i + 1}`}
                value={b.text}
                maxLength={MAX_BUTTON_TITLE}
                onChange={(e) => setButtons(buttons.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
                placeholder="Texto del botón"
                className={`${fieldBase} w-40 flex-none`}
              />
              <input
                aria-label={`Enlace del botón ${i + 1}`}
                type="url"
                inputMode="url"
                value={b.url}
                onChange={(e) => setButtons(buttons.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))}
                placeholder="https://… (tu recurso o enlace de respuesta)"
                className={`${fieldBase} min-w-0 flex-1`}
              />
              <button type="button" onClick={() => setButtons(buttons.filter((_, j) => j !== i))} aria-label={`Quitar botón ${i + 1}`} className="h-9 flex-none rounded-lg px-2 text-ink-muted hover:bg-surface-2 hover:text-ink">
                ✕
              </button>
            </div>
          ))}
          {buttons.length < MAX_PRIVATE_BUTTONS && (
            <button type="button" onClick={() => setButtons([...buttons, { text: "", url: "" }])} className="rounded-lg border border-border px-3 py-1.5 text-sm font-semibold text-ink transition hover:border-accent">
              + Agregar botón con enlace
            </button>
          )}
          {privateMessage.trim() && (
            <div className="mt-1 max-w-sm space-y-1" aria-label="Así lo verá la persona">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Así lo verá</p>
              <div className="overflow-hidden rounded-2xl border border-border bg-surface-2">
                <p className="whitespace-pre-wrap px-3 py-2 text-sm text-ink">{privateMessage}</p>
                {buttons
                  .filter((b) => b.text.trim())
                  .map((b, i) => (
                    <span key={i} className="block border-t border-border px-3 py-2 text-center text-sm font-semibold text-accent">
                      {b.text}
                    </span>
                  ))}
              </div>
            </div>
          )}
        </div>
        <p className="text-xs text-ink-muted">Le llega por Messenger o Instagram Direct. Lo que conteste aparece en Conversaciones para que tu equipo siga la conversación.</p>
      </div>

      {error && <p className="text-sm text-error">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className="rounded-lg px-4 py-2 text-sm font-semibold text-ink-muted hover:text-ink">
          Cancelar
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={save}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? "Guardando…" : rule ? "Guardar cambios" : "Crear regla"}
        </button>
      </div>
    </div>
  );
}

export function AutoReplyManager({ businessId, rules, hasIg, canEdit, preset, editId }: { businessId: string; rules: RuleView[]; hasIg: boolean; canEdit: boolean; preset?: AutoReplyInput | null; editId?: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>((rules.length === 0 || preset) && canEdit ? "new" : canEdit && editId && rules.some((r) => r.id === editId) ? editId : null);
  const [pending, start] = useTransition();
  const [checked, setChecked] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink">Tus reglas</h2>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            {rules.some((r) => r.enabled) && (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await runCommentAutoRepliesNow(businessId);
                    setChecked(res.answered ? `Se respondieron ${res.answered} comentario${res.answered === 1 ? "" : "s"}.` : "No hay comentarios nuevos con esas palabras.");
                    router.refresh();
                  })
                }
                className="rounded-lg border border-border-strong px-3 py-2 text-sm font-semibold text-ink transition hover:border-accent disabled:opacity-60"
              >
                {pending ? "Revisando…" : "↻ Revisar comentarios ahora"}
              </button>
            )}
            {editing !== "new" && (
              <button type="button" onClick={() => setEditing("new")} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover">
                + Nueva regla
              </button>
            )}
          </div>
        )}
      </div>
      {checked && <p className="text-sm text-ink-muted">{checked}</p>}

      {editing === "new" && (
        <section className="fl-card-hero space-y-1 p-5">
          <h3 className="text-base font-semibold text-ink">Nueva respuesta automática</h3>
          <RuleForm businessId={businessId} rule={null} preset={preset} hasIg={hasIg} onDone={() => setEditing(null)} />
        </section>
      )}

      {rules.length === 0 && editing !== "new" && (
        <p className="fl-card p-6 text-center text-sm text-ink-muted">Aún no tienes reglas. Crea la primera y la plataforma empezará a responder sola.</p>
      )}

      <ul className="space-y-3">
        {rules.map((r) => (
          <li key={r.id} className={`fl-card space-y-3 p-4 ${r.enabled ? "" : "opacity-70"}`}>
            {editing === r.id ? (
              <RuleForm businessId={businessId} rule={r} hasIg={hasIg} onDone={() => setEditing(null)} />
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <p className="font-semibold text-ink">
                      {r.name}{" "}
                      <span className="text-xs font-normal text-ink-muted">· {r.networks.map((n) => NETWORK_LABEL[n]).join(" y ")}</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {r.keywords.map((k) => (
                        <span key={k} className="rounded-md bg-accent/15 px-2 py-0.5 text-xs font-semibold text-accent">
                          {k}
                        </span>
                      ))}
                    </div>
                  </div>
                  {canEdit && (
                    <div role="radiogroup" aria-label={`Estado de ${r.name}`} className="fl-seg flex-none">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={r.enabled}
                        onClick={() => start(async () => { await setCommentAutoReplyEnabled(businessId, r.id, true); router.refresh(); })}
                        className="fl-seg-item px-3 py-1 text-xs"
                      >
                        Activa
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={!r.enabled}
                        onClick={() => start(async () => { await setCommentAutoReplyEnabled(businessId, r.id, false); router.refresh(); })}
                        className="fl-seg-item px-3 py-1 text-xs"
                      >
                        Pausada
                      </button>
                    </div>
                  )}
                </div>
                <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                  {r.postTargets.length === 0 ? (
                    "Responde en todas las publicaciones"
                  ) : (
                    <>
                      Solo en:
                      {r.postTargets.map((t) => (
                        <span key={t.id} className="flex items-center gap-1.5 rounded-lg border border-border py-0.5 pl-0.5 pr-2">
                          <TargetThumb t={t} size="h-6 w-6" />
                          <span className="max-w-28 truncate">{t.text || (t.network === "facebook" ? "Facebook" : "Instagram")}</span>
                        </span>
                      ))}
                    </>
                  )}
                </p>
                <div className="grid gap-2 md:grid-cols-2">
                  <div className="rounded-xl border border-border bg-surface-2/50 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      <IconText text={`💬 Responde en público${r.publicReplies.length > 1 ? ` · ${r.publicReplies.length} versiones` : ""}`} />
                    </p>
                    <p className="mt-1 text-sm text-ink">{r.publicReplies[0] ?? <span className="text-ink-muted">No responde en público</span>}</p>
                  </div>
                  <div className="rounded-xl border border-border bg-surface-2/50 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint"><IconText text="✉️ Mensaje privado" /></p>
                    <p className="mt-1 text-sm text-ink">{r.privateMessage ?? <span className="text-ink-muted">No envía mensaje privado</span>}</p>
                    {r.privateMessage && r.privateButtons.length > 0 && (
                      <p className="mt-1.5 flex flex-wrap gap-1.5">
                        {r.privateButtons.map((b) => (
                          <span key={b.url} className="rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                            {b.text}
                          </span>
                        ))}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-ink-muted">
                    {r.replyCount > 0 ? `Respondió ${r.replyCount} comentario${r.replyCount === 1 ? "" : "s"}${r.lastTriggeredLabel ? ` · último ${r.lastTriggeredLabel}` : ""}` : "Todavía no ha respondido ningún comentario"}
                  </p>
                  {canEdit && (
                    <div className="flex gap-1">
                      <button type="button" onClick={() => setEditing(r.id)} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-2 hover:text-ink">
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          start(async () => {
                            const res = await duplicateCommentAutoReply(businessId, r.id);
                            if (!res.ok) await askConfirm({ message: res.error, confirmLabel: "Entendido" });
                            router.refresh();
                          })
                        }
                        className="rounded-lg px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-2 hover:text-ink disabled:opacity-60"
                      >
                        Duplicar
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!(await askConfirm({ message: `¿Borrar la regla «${r.name}»?`, confirmLabel: "Sí, borrar", tone: "danger" }))) return;
                          start(async () => {
                            await deleteCommentAutoReply(businessId, r.id);
                            router.refresh();
                          });
                        }}
                        className="rounded-lg px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-surface-2 hover:text-error"
                      >
                        Borrar
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
