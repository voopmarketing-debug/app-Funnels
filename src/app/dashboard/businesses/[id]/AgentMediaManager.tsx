"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { deleteAgentMedia, renameAgentMedia, saveAgentMedia } from "@/lib/actions";
import { exampleChat, isEmptyLabel, labelFromFilename } from "@/lib/agentMediaLabel";
import { MAX_ATTACHMENT_BYTES, maxMbFor } from "@/lib/attachmentLimits";
import { MAX_AGENT_MEDIA_PER_BUSINESS } from "@/lib/attachments";
import { askConfirm } from "@/components/ConfirmHost";
import { Robot } from "./ConnectionScenes";
import { preparePhoto } from "./preparePhoto";
import "./fotos.css";

export type AgentMediaItem = {
  id: string;
  label: string;
  mediaType: string;
  filename: string | null;
  sizeBytes: number;
  url: string;
};

type Pending = { key: number; name: string; percent: number };

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,application/pdf";

function formatSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/**
 * The photos and PDFs the AI sends by itself: the list on the left, the open file with its name in the middle and, on
 * the right, how a customer would receive it on WhatsApp. The name matters: it is all the AI reads to pick a file.
 */
export function AgentMediaManager({ businessId, media }: { businessId: string; media: AgentMediaItem[] }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const nextKey = useRef(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // What is being typed, per file, so opening another one never loses it.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<Pending[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [isUploading, startUploading] = useTransition();
  const [isSaving, startSaving] = useTransition();

  const room = MAX_AGENT_MEDIA_PER_BUSINESS - media.length;
  const selected = media.find((m) => m.id === selectedId) ?? media[0];
  const openId = selected?.id;

  // On a phone the list runs sideways: the open file stays in sight (after an upload it may be past the edge).
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>('[aria-current="true"]')?.parentElement;
    if (list && row) list.scrollTo({ left: row.offsetLeft - (list.clientWidth - row.offsetWidth) / 2, behavior: "smooth" });
  }, [openId]);
  const missing = media.filter((m) => isEmptyLabel(m.label)).length;

  function select(id: string) {
    setSelectedId(id);
    setSaved(false);
    setErrors([]);
  }

  /** Uploads one file straight from the browser to storage (a PDF of several MB can't go through the server). */
  async function uploadOne(original: File, key: number): Promise<{ id: string } | { error: string }> {
    const isPdf = original.type === "application/pdf";
    if (!isPdf && !original.type.startsWith("image/")) return { error: `"${original.name}" no es una foto ni un PDF.` };
    if (isPdf && original.size > MAX_ATTACHMENT_BYTES.document) return { error: `"${original.name}" pesa demasiado: el máximo es ${maxMbFor("document")} MB.` };
    const file = isPdf ? original : await preparePhoto(original);
    if (!file) return { error: `No pudimos abrir "${original.name}". Guárdala como JPG o PNG y súbela otra vez.` };
    try {
      const blob = await upload(`agent-media/${businessId}/${file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "archivo"}`, file, {
        access: "public",
        handleUploadUrl: "/api/attachments/upload",
        clientPayload: JSON.stringify({ businessId }),
        contentType: file.type,
        onUploadProgress: ({ percentage }) => setPending((list) => list.map((p) => (p.key === key ? { ...p, percent: Math.round(percentage) } : p))),
      });
      // The name from the original file keeps its accents; the stored one loses them.
      const result = await saveAgentMedia(businessId, { url: blob.url, label: labelFromFilename(original.name) });
      return result.ok ? { id: result.id } : { error: result.error };
    } catch {
      return { error: `No se pudo subir "${original.name}". Revisa tu conexión e inténtalo de nuevo.` };
    }
  }

  function addFiles(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (inputRef.current) inputRef.current.value = "";
    if (files.length === 0 || isUploading) return;
    const taken = files.slice(0, Math.max(0, room));
    const problems = files.length > taken.length ? [`Solo caben ${MAX_AGENT_MEDIA_PER_BUSINESS} archivos: ${files.length - taken.length} no se subieron. Borra alguno para hacer espacio.`] : [];
    setErrors(problems);
    setSaved(false);
    const queue = taken.map((file) => ({ file, key: nextKey.current++ }));
    setPending(queue.map(({ file, key }) => ({ key, name: file.name, percent: 0 })));
    startUploading(async () => {
      let first: string | null = null;
      // One after another: the server counts them against the limit.
      for (const { file, key } of queue) {
        const result = await uploadOne(file, key);
        if ("id" in result) first ??= result.id;
        else problems.push(result.error);
        setPending((rest) => rest.filter((p) => p.key !== key));
      }
      setErrors([...problems]);
      if (first) setSelectedId(first);
      router.refresh();
    });
  }

  function save(item: AgentMediaItem, label: string) {
    setErrors([]);
    startSaving(async () => {
      try {
        const result = await renameAgentMedia(businessId, item.id, label);
        if (!result.ok) return setErrors([result.error]);
        setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== item.id)));
        setSaved(true);
        router.refresh();
      } catch {
        setErrors(["No se pudo guardar. Revisa tu conexión e inténtalo de nuevo."]);
      }
    });
  }

  async function remove(item: AgentMediaItem) {
    const ok = await askConfirm({ title: `¿Borrar "${item.label}"?`, message: "La IA ya no podrá enviarlo a tus clientes.", confirmLabel: "Sí, borrar", tone: "danger" });
    if (!ok) return;
    setErrors([]);
    startSaving(async () => {
      try {
        await deleteAgentMedia(businessId, item.id);
        setSelectedId(null);
        router.refresh();
      } catch {
        setErrors(["No se pudo borrar. Recarga la página e inténtalo de nuevo."]);
      }
    });
  }

  const picker = (
    <input ref={inputRef} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label="Elegir fotos o PDF" onChange={(e) => addFiles(e.target.files)} />
  );
  const drop = {
    onDragOver: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
    },
    onDrop: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      setDragging(false);
      addFiles(e.dataTransfer.files);
    },
  };
  const uploads = pending.map((p) => (
    <div key={p.key} className="ft-subiendo" role="status">
      <span className="truncate">{p.name}</span>
      <span>{p.percent < 100 ? `${p.percent}%` : "Guardando"}</span>
      <i style={{ width: `${p.percent}%` }} />
    </div>
  ));
  const problems = errors.length > 0 && (
    <div role="alert" className="ft-error">
      {errors.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </div>
  );

  if (!selected) {
    return (
      <div className="ft-marco" data-suelta={dragging} {...drop}>
        {picker}
        {problems}
        <div className="ft-vacio">
          <Robot />
          <div>
            <h3>Sube tu primera foto o tu catálogo</h3>
            <p>Tu IA lo envía sola cuando el cliente lo pide. Arrastra aquí tus archivos o elígelos, varios a la vez.</p>
            <button type="button" disabled={isUploading} onClick={() => inputRef.current?.click()} className="ft-boton" data-tono="negro">
              <UploadIcon />
              {isUploading ? "Subiendo…" : "Elegir archivos"}
            </button>
            <small>
              Hasta {MAX_AGENT_MEDIA_PER_BUSINESS} archivos. PDF de máximo {maxMbFor("document")} MB.
            </small>
          </div>
        </div>
        {uploads}
      </div>
    );
  }

  const nameless = isEmptyLabel(selected.label);
  const draft = drafts[selected.id] ?? (nameless ? "" : selected.label);
  const changed = draft.trim() !== "" && draft.trim() !== selected.label;
  const isPdf = selected.mediaType === "document";
  const chat = exampleChat(draft, selected.mediaType);

  return (
    <div className="ft-marco" data-suelta={dragging} {...drop}>
      {picker}
      {problems}
      <div className="ft-columnas">
        <section className="ft-lista" aria-label="Tus archivos">
          {room > 0 ? (
            <button type="button" disabled={isUploading} onClick={() => inputRef.current?.click()} className="ft-boton ft-subir" data-tono="lima">
              <UploadIcon />
              {isUploading ? "Subiendo…" : "Subir fotos o PDF"}
            </button>
          ) : (
            <p className="ft-lleno">Llegaste al máximo de {MAX_AGENT_MEDIA_PER_BUSINESS} archivos. Borra uno para subir otro.</p>
          )}
          {uploads}
          <ul ref={listRef}>
            {media.map((item) => {
              const empty = isEmptyLabel(item.label);
              return (
                <li key={item.id}>
                  <button type="button" onClick={() => select(item.id)} className="ft-fila" aria-current={item.id === selected.id}>
                    <span className="ft-mini">{item.mediaType === "document" ? <PdfSheet /> : <Photo url={item.url} />}</span>
                    <span className="min-w-0 flex-1 text-left">
                      <b>{empty ? "Sin nombre" : item.label}</b>
                      <small>
                        {item.mediaType === "document" ? "PDF" : "Foto"} · {formatSize(item.sizeBytes)}
                      </small>
                    </span>
                    {empty && <span className="ft-falta">Falta</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="ft-cuenta">
            {media.length} de {MAX_AGENT_MEDIA_PER_BUSINESS} archivos
            {missing > 0 && <span>{missing === 1 ? "A 1 le falta el nombre" : `A ${missing} les falta el nombre`}</span>}
          </p>
        </section>

        <section className="ft-abierto" aria-label="Archivo abierto">
          <div className="ft-grande" data-pdf={isPdf}>
            {isPdf ? (
              <>
                <PdfSheet />
                <a href={selected.url} target="_blank" rel="noopener noreferrer" className="ft-boton" data-tono="negro">
                  Abrir PDF
                </a>
              </>
            ) : (
              <Photo url={selected.url} alt={nameless ? "Foto sin nombre" : selected.label} />
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (changed) save(selected, draft);
            }}
          >
            <label className="ft-campo" data-falta={nameless}>
              <span>¿Qué es? Tu IA elige el archivo por este nombre.</span>
              <input
                type="text"
                value={draft}
                maxLength={200}
                placeholder={isPdf ? "Ej: Catálogo completo con precios" : "Ej: Silla azul, $180.000"}
                onChange={(e) => {
                  setSaved(false);
                  setDrafts((all) => ({ ...all, [selected.id]: e.target.value }));
                }}
              />
            </label>
            <div className="ft-acciones">
              <button type="submit" disabled={!changed || isSaving} className="ft-boton flex-1" data-tono="lima">
                {isSaving ? "Guardando…" : saved && !changed ? "Guardado" : "Guardar"}
              </button>
              <button type="button" disabled={isSaving} onClick={() => remove(selected)} className="ft-boton" data-tono="suave">
                <TrashIcon />
                Borrar
              </button>
            </div>
          </form>
        </section>

        <section className="ft-chat" aria-label="Ejemplo de cómo lo recibe tu cliente">
          <h3>Así lo recibe tu cliente</h3>
          <p className="ft-globo" data-de="cliente">
            {chat.ask}
          </p>
          <div className="ft-envio">
            <div className="ft-globo" data-de="ia">
              <div className="ft-adjunto" data-pdf={isPdf}>
                {isPdf ? <PdfSheet /> : <Photo url={selected.url} />}
              </div>
              <p>{chat.answer}</p>
              <small>Agente IA</small>
            </div>
            <Robot />
          </div>
          <p className="ft-nota">Es un ejemplo. Tu IA escribe el mensaje según la conversación.</p>
        </section>
      </div>
    </div>
  );
}

function Photo({ url, alt = "" }: { url: string; alt?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- a file the business uploaded, already public and of unknown size
  return <img src={url} alt={alt} loading="lazy" />;
}

function PdfSheet() {
  return (
    <svg viewBox="0 0 72 92" className="ft-hoja" aria-hidden="true">
      <path d="M6 2h42l18 18v66a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" fill="#fff" />
      <path d="M48 2l18 18H52a4 4 0 0 1-4-4z" fill="#ffd2c7" />
      <text x="13" y="45" fontFamily="inherit" fontWeight="800" fontSize="17" letterSpacing="-.5" fill="#170400">
        PDF
      </text>
      <path d="M14 58h43M14 67h43M14 76h28" stroke="#c9c9c2" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 16V5M7.5 9.5 12 5l4.5 4.500M5 16.500V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-1.5" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13" />
    </svg>
  );
}
