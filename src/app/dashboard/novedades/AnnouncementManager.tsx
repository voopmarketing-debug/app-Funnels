"use client";

import { Icon } from "@/components/Icon";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import {
  deleteAnnouncement,
  moveAnnouncement,
  saveAnnouncement,
  toggleAnnouncementPublished,
  type SaveAnnouncementState,
} from "@/lib/announcementActions";
import { AnnouncementBanner, NewsCard } from "../AnnouncementViews";
import { askConfirm } from "@/components/ConfirmHost";
import { PageHead } from "../PageHead";
import { MoreMenu } from "../MoreMenu";
import { CuentaIndice } from "../CuentaIndice";

export type AdminAnnouncement = {
  id: string;
  kind: "BANNER" | "NEWS";
  title: string;
  body: string;
  badge: string | null;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  published: boolean;
  startsAt: string | null;
  endsAt: string | null;
};

type Draft = Omit<AdminAnnouncement, "id"> & { id: string | null };

const EMPTY: Record<"BANNER" | "NEWS", Draft> = {
  BANNER: {
    id: null,
    kind: "BANNER",
    title: "",
    body: "",
    badge: "Nuevo",
    imageUrl: null,
    ctaLabel: "",
    ctaUrl: "",
    published: true,
    startsAt: null,
    endsAt: null,
  },
  NEWS: {
    id: null,
    kind: "NEWS",
    title: "",
    body: "",
    badge: "Novedad",
    imageUrl: null,
    ctaLabel: "",
    ctaUrl: "",
    published: true,
    startsAt: null,
    endsAt: null,
  },
};

/** ISO → value for <input type="datetime-local"> in the viewer's own timezone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function statusOf(a: AdminAnnouncement, now: number): { label: string; tone?: "lima" | "gris" | "coral" } {
  if (!a.published) return { label: "Borrador" };
  if (a.startsAt && new Date(a.startsAt).getTime() > now) return { label: "Programado", tone: "gris" };
  if (a.endsAt && new Date(a.endsAt).getTime() < now) return { label: "Vencido", tone: "coral" };
  return { label: "Publicado", tone: "lima" };
}

export function AnnouncementManager({ items }: { items: AdminAnnouncement[] }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  // Captured once per mount (not during render) so status chips are stable.
  const [now] = useState(() => Date.now());

  function openEditor(next: Draft) {
    setDraft(next);
    setTimeout(() => editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  const banners = items.filter((i) => i.kind === "BANNER");
  const news = items.filter((i) => i.kind === "NEWS");

  return (
    <div className="pn-pagina">
      <PageHead title="Novedades">
        <button type="button" onClick={() => openEditor(EMPTY.BANNER)} className="pn-btn">
          <Icon name="plus" />
          Banner
        </button>
        <button type="button" onClick={() => openEditor(EMPTY.NEWS)} className="pn-btn pn-btn-lima">
          <Icon name="plus" />
          Novedad
        </button>
      </PageHead>

      <div className="cf-dos">
        <CuentaIndice current="novedades" agencia secciones={["datos", "avisos", "contrasena", "equipo"]} />
        <div className="cf-lado">
          {draft && (
            <div ref={editorRef} className="scroll-mt-4">
              <AnnouncementEditor key={draft.id ?? `new-${draft.kind}`} draft={draft} onDone={() => setDraft(null)} />
            </div>
          )}
          <AnnouncementList
            title="Banner"
            hint="El anuncio grande de arriba en el inicio de tus clientes. Se muestra el primero publicado."
            empty="Todavía no hay banners. Crea uno para destacar una campaña o un lanzamiento."
            items={banners}
            now={now}
            onEdit={openEditor}
          />
          <AnnouncementList
            title="Novedades"
            hint="La lista de lo nuevo en la plataforma."
            empty="Todavía no hay novedades."
            items={news}
            now={now}
            onEdit={openEditor}
          />
        </div>
      </div>
    </div>
  );
}

function AnnouncementList({
  title,
  hint,
  empty,
  items,
  now,
  onEdit,
}: {
  title: string;
  hint: string;
  empty: string;
  items: AdminAnnouncement[];
  now: number;
  onEdit: (d: Draft) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const run = (fn: () => Promise<void>) => startTransition(fn);

  return (
    <section className="pn-card cf-tarjeta cf-form">
      <div>
        <h2>{title}</h2>
        <p className="cf-sub">{items.length === 0 ? empty : hint}</p>
      </div>
      {items.length > 0 && (
        <ul className={`cf-filas ${isPending ? "opacity-60" : ""}`}>
          {items.map((a, i) => {
            const status = statusOf(a, now);
            return (
              <li key={a.id} className="cf-nov">
                <span className="cf-nov-foto">
                  {a.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- Vercel Blob URL
                    <img src={a.imageUrl} alt="" />
                  ) : (
                    <Icon name="megaphone" />
                  )}
                </span>
                <div className="min-w-0">
                  <b>{a.title}</b>
                  <p>{a.body}</p>
                </div>
                <span className="pn-chip" data-tono={status.tone}>
                  {status.label}
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => onEdit(a)} className="pn-btn" data-chico="">
                    Editar
                  </button>
                  <MoreMenu small label={`Más opciones de ${a.title}`}>
                    <button type="button" className="pn-op" data-cierra="" onClick={() => run(() => toggleAnnouncementPublished(a.id))}>
                      <Icon name={a.published ? "eyeOff" : "eye"} />
                      {a.published ? "Ocultar" : "Publicar"}
                    </button>
                    {i > 0 && (
                      <button type="button" className="pn-op" data-cierra="" onClick={() => run(() => moveAnnouncement(a.id, "up"))}>
                        <Icon name="arrowUp" />
                        Subir
                      </button>
                    )}
                    {i < items.length - 1 && (
                      <button type="button" className="pn-op" data-cierra="" onClick={() => run(() => moveAnnouncement(a.id, "down"))}>
                        <Icon name="arrowDown" />
                        Bajar
                      </button>
                    )}
                    <button
                      type="button"
                      className="pn-op"
                      data-tono="coral"
                      data-cierra=""
                      onClick={async () => {
                        if (await askConfirm({ title: `¿Eliminar "${a.title}"?`, message: "Esta acción no se puede deshacer.", confirmLabel: "Sí, eliminar", tone: "danger" })) run(() => deleteAnnouncement(a.id));
                      }}
                    >
                      <Icon name="trash" />
                      Eliminar
                    </button>
                  </MoreMenu>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const INITIAL_STATE: SaveAnnouncementState = { error: null, savedAt: null };

function AnnouncementEditor({ draft, onDone }: { draft: Draft; onDone: () => void }) {
  const [state, formAction, isPending] = useActionState(saveAnnouncement, INITIAL_STATE);
  const [, startSubmit] = useTransition();
  // Submitted via onSubmit rather than <form action>: React resets a form
  // after an action-prop submission, which wiped every field whenever the
  // server returned a validation error (e.g. a bad link) — the admin had to
  // retype everything just to fix one field.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startSubmit(() => formAction(data));
  }
  const [preview, setPreview] = useState(draft);
  const [localImage, setLocalImage] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);

  useEffect(() => {
    if (state.savedAt) onDone();
  }, [state.savedAt, onDone]);

  useEffect(() => () => {
    if (localImage) URL.revokeObjectURL(localImage);
  }, [localImage]);

  const set = (patch: Partial<Draft>) => setPreview((p) => ({ ...p, ...patch }));
  const shownImage = removeImage ? null : (localImage ?? preview.imageUrl);
  const previewView = {
    id: preview.id ?? "preview",
    title: preview.title || "Título de ejemplo",
    body: preview.body || "Aquí va el texto que verán tus clientes.",
    badge: preview.badge || null,
    imageUrl: shownImage,
    ctaLabel: preview.ctaLabel || null,
    ctaUrl: preview.ctaUrl || null,
  };

  return (
    <div className="grid items-start gap-[0.9rem] min-[1200px]:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
      <form onSubmit={onSubmit} className="cf-tarjeta cf-form pn-gris">
        <h2>
          {draft.id ? "Editar" : "Crear"} {draft.kind === "BANNER" ? "banner" : "novedad"}
        </h2>
        {draft.id && <input type="hidden" name="id" value={draft.id} />}
        <input type="hidden" name="kind" value={draft.kind} />
        <input type="hidden" name="imageUrl" value={preview.imageUrl ?? ""} />
        {removeImage && <input type="hidden" name="removeImage" value="1" />}

        <div className="cf-campos">
          <label className="cf-campo cf-ancho">
            <span>Título</span>
            <input name="title" required maxLength={120} defaultValue={draft.title} onChange={(e) => set({ title: e.target.value })} />
          </label>
          <label className="cf-campo cf-ancho">
            <span>Texto</span>
            <textarea name="body" required rows={3} maxLength={600} defaultValue={draft.body} onChange={(e) => set({ body: e.target.value })} />
          </label>
          <div className="cf-campo cf-ancho">
            <span>Imagen</span>
            <div className="flex flex-wrap items-center gap-2">
              <label className="pn-btn cursor-pointer focus-within:outline-2 focus-within:outline-offset-2" data-tono="blanco">
                <input
                  type="file"
                  name="image"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    setRemoveImage(false);
                    setLocalImage(file ? URL.createObjectURL(file) : null);
                  }}
                />
                {shownImage ? "Cambiar imagen" : "Subir imagen"}
              </label>
              {shownImage && (
                <button type="button" onClick={() => setRemoveImage(true)} className="pn-btn">
                  Quitar imagen
                </button>
              )}
            </div>
            <small>JPG, PNG o WEBP de máximo 3,5 MB.</small>
          </div>
          <label className="cf-campo">
            <span>Etiqueta</span>
            <input name="badge" maxLength={20} placeholder="Nuevo, Promo…" defaultValue={draft.badge ?? ""} onChange={(e) => set({ badge: e.target.value })} />
          </label>
          <label className="cf-campo">
            <span>Texto del botón</span>
            <input name="ctaLabel" maxLength={40} placeholder="Probar ahora" defaultValue={draft.ctaLabel ?? ""} onChange={(e) => set({ ctaLabel: e.target.value })} />
          </label>
          <label className="cf-campo cf-ancho">
            <span>Enlace del botón</span>
            <input name="ctaUrl" placeholder="https://… o /dashboard/agentes" defaultValue={draft.ctaUrl ?? ""} onChange={(e) => set({ ctaUrl: e.target.value })} />
          </label>
          <label className="cf-campo">
            <span>Mostrar desde</span>
            <input type="datetime-local" name="startsAt" defaultValue={toLocalInput(draft.startsAt)} />
          </label>
          <label className="cf-campo">
            <span>Mostrar hasta</span>
            <input type="datetime-local" name="endsAt" defaultValue={toLocalInput(draft.endsAt)} />
          </label>
        </div>
        <p className="cf-sub">Deja las fechas vacías para mostrarlo desde ya y sin fin.</p>

        <label className="flex items-center gap-2.5 font-medium">
          <input type="checkbox" name="published" defaultChecked={draft.published} className="h-5 w-5 accent-[var(--accent)]" />
          Publicado, lo ven tus clientes
        </label>

        {state.error && <p className="text-error">{state.error}</p>}

        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={isPending} className="pn-btn pn-btn-lima">
            {isPending ? "Guardando…" : "Guardar"}
          </button>
          <button type="button" onClick={onDone} className="pn-btn" data-tono="blanco">
            Cancelar
          </button>
        </div>
      </form>

      <div className="pn-card grid gap-3 min-[1200px]:sticky min-[1200px]:top-4">
        <p className="pn-t">Así se ve</p>
        {draft.kind === "BANNER" ? (
          <AnnouncementBanner announcement={previewView} preview />
        ) : (
          <div className="max-w-xs">
            <NewsCard item={previewView} />
          </div>
        )}
      </div>
    </div>
  );
}
