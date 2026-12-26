"use client";

import { fromPanelUrl } from "@/lib/panelBackLink";
import { useId, useRef, useState, useTransition, type RefObject } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAgendaPage, deleteWebsitePage, renameWebsitePage } from "@/lib/actions";
import { AGENDA_STYLES, type AgendaStyle } from "@/lib/agendaStyles";
import { Icon } from "@/components/Icon";
import { MoreMenu } from "@/app/dashboard/MoreMenu";
import { CoverOptions, type Covers } from "./covers";
import { StyleCard } from "./[websiteId]/AgendaEditor";
import { askConfirm } from "@/components/ConfirmHost";

export type SitePage = {
  id: string;
  pageType: string;
  name: string;
  purpose: string | null;
  slug: string;
  customDomain: string | null;
  viewCount: number;
  whatsappClicks: number;
  leadCount: number;
  hasTracking: boolean;
  // Which library template it came from, so pages from different templates can be compared.
  templateLabel?: string | null;
  published: boolean;
};

const n0 = (n: number) => n.toLocaleString("es-CO");

/** "Tus páginas": each one as a window with its visits and what it brought. */
export function WebsitePagesList({ businessId, pages, publicUrlBase, covers, search = true }: { businessId: string; pages: SitePage[]; publicUrlBase: string; covers: Covers; /** False where the screen already has a search box. */ search?: boolean }) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "published" | "draft" | "agenda">("all");
  const [all, setAll] = useState(false);
  const q = query.trim().toLowerCase();
  const matching = pages.filter((p) => {
    if (filter === "published" && !p.published) return false;
    if (filter === "draft" && p.published) return false;
    if (filter === "agenda" && p.pageType !== "agenda") return false;
    return !q || `${p.name} ${p.slug} ${p.templateLabel ?? ""}`.toLowerCase().includes(q);
  });
  const searching = !!q || filter !== "all";
  const shown = all || searching ? matching : matching.slice(0, 6);

  return (
    <section className="grid min-w-0 gap-3" aria-label="Tus páginas">
      {pages.length > 3 && (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="fl-seg sw-desliza" role="radiogroup" aria-label="Filtrar páginas">
            {(
              [
                ["all", "Todas"],
                ["published", "Publicadas"],
                ["draft", "Borradores"],
                ["agenda", "Agendas"],
              ] as const
            ).map(([key, label]) => (
              <button key={key} type="button" role="radio" aria-checked={filter === key} onClick={() => setFilter(key)} className="fl-seg-item">
                {label}
              </button>
            ))}
          </div>
          {search && (
            <label className="pn-busca sm:ml-auto">
              <Icon name="search" size={16} />
              <input id={searchId} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar página" aria-label="Buscar página" />
            </label>
          )}
        </div>
      )}
      {shown.length > 0 ? (
        <ul className="sw-paginas">
          {shown.map((page) => (
            <li key={page.id}>
              <PageCard businessId={businessId} page={page} publicUrl={`${publicUrlBase}/${page.slug}`} cover={covers[`page:${page.id}`]} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="pn-card text-center text-ink-muted">No encontramos páginas con eso. Prueba con otra palabra o cambia el filtro.</p>
      )}
      {shown.length < matching.length && (
        <button type="button" className="pn-btn justify-self-center" onClick={() => setAll(true)}>
          Ver las {matching.length} páginas
        </button>
      )}
    </section>
  );
}

/** One of your pages as a pin: it shows itself (or the picture you gave it), and under it its name and what it brought. */
export function PageCard({ businessId, page, publicUrl, cover }: { businessId: string; page: SitePage; publicUrl: string; cover?: Covers[string] }) {
  const router = useRouter();
  const [isDeleting, startTransition] = useTransition();
  const [isRenaming, startRenaming] = useTransition();
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameValue, setNameValue] = useState(page.name);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const editHref = `/dashboard/businesses/${businessId}/website/${page.id}`;
  const isAgenda = page.pageType === "agenda";
  const address = page.customDomain ? `https://${page.customDomain}` : publicUrl;

  function startEditingName() {
    setNameValue(page.name);
    setRenameError(null);
    setIsEditingName(true);
    // Wait for the input to mount before focusing it.
    setTimeout(() => nameInputRef.current?.select(), 0);
  }

  function saveName() {
    const trimmed = nameValue.trim();
    if (!trimmed || trimmed === page.name) {
      setIsEditingName(false);
      return;
    }
    startRenaming(async () => {
      try {
        await renameWebsitePage(businessId, page.id, trimmed);
        setIsEditingName(false);
        router.refresh();
      } catch (err) {
        setRenameError(err instanceof Error ? err.message : "No se pudo guardar el nombre");
      }
    });
  }

  return (
    <div className="sw-pin" data-borrando={isDeleting || undefined} data-zona-archivos="Suelta para ponerla de portada">
      <Link href={editHref} className="sw-foto" aria-label={`Editar ${page.name}`} style={cover && { aspectRatio: 1 / cover.ratio }}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- uploaded to Vercel Blob, no next/image remote config
          <img src={cover.url} alt="" loading="lazy" />
        ) : (
          /* Live scaled-down render of the real page: the iframe renders at 4x the box size then is scaled to 25%, so it
             always fills the box whatever the card's width. ?preview=1 keeps this thumbnail from counting as a real visit
             every time the owner opens this list (see app/sitio/[slug]/route.ts). */
          <iframe src={`${publicUrl}?preview=1`} loading="lazy" tabIndex={-1} title={page.name} />
        )}
        <span className="sw-estado" data-tono={page.published ? "lima" : undefined}>
          {page.published ? "Publicada" : "Borrador"}
        </span>
        <span className="sw-usar">Editar</span>
      </Link>
      <div className="sw-pie">
        {isEditingName ? (
          <input
            ref={nameInputRef}
            value={nameValue}
            onChange={(e) => setNameValue(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                saveName();
              }
              if (e.key === "Escape") setIsEditingName(false);
            }}
            disabled={isRenaming}
            maxLength={60}
            aria-label="Nombre de la página"
            className="sw-nombre-campo"
          />
        ) : (
          <h3 title={page.name}>{page.name}</h3>
        )}
        <MoreMenu label={`Opciones de ${page.name}`} small>
          <p className="max-w-64 px-3 py-2 text-sm text-ink-muted">
            <span className="block truncate text-ink">{address.replace(/^https?:\/\//, "")}</span>
            {page.templateLabel && <span className="block truncate">Plantilla: {page.templateLabel}</span>}
            {page.purpose && <span className="block truncate">{page.purpose}</span>}
          </p>
          <Link href={editHref} className="pn-op">
            <Icon name="pencil" /> Editar
          </Link>
          <a href={fromPanelUrl(publicUrl)} target="_blank" rel="noopener noreferrer" className="pn-op" data-cierra="">
            <Icon name="eye" /> Ver página
          </a>
          <button
            type="button"
            className="pn-op"
            onClick={async () => {
              await navigator.clipboard.writeText(address).catch(() => undefined);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            <Icon name="link" /> {copied ? "Copiado" : "Copiar enlace"}
          </button>
          <button type="button" className="pn-op" data-cierra="" onClick={startEditingName}>
            <Icon name="paperclip" /> Cambiar nombre
          </button>
          <CoverOptions businessId={businessId} coverKey={`page:${page.id}`} custom={!!cover} onError={setCoverError} />
          {/* Shortcut to the Meta Pixel / Google tag settings, which live in the editor (Ajustes) and were easy to miss. */}
          <Link href={`${editHref}?tab=ajustes#pixel`} className="pn-op">
            <Icon name="megaphone" /> {page.hasTracking ? "Píxel activo" : "Poner píxel de anuncios"}
          </Link>
          <button
            type="button"
            className="pn-op"
            data-tono="coral"
            data-cierra=""
            disabled={isDeleting}
            onClick={async () => {
              if (await askConfirm({ title: `¿Eliminar la página "${page.name}"?`, message: "Esto no se puede deshacer.", confirmLabel: "Sí, eliminar", tone: "danger" })) {
                startTransition(async () => {
                  await deleteWebsitePage(businessId, page.id);
                  router.refresh();
                });
              }
            }}
          >
            <Icon name="trash" /> {isDeleting ? "Eliminando…" : "Eliminar"}
          </button>
        </MoreMenu>
      </div>
      {(renameError || coverError) && <p className="px-1 text-sm text-error">{renameError ?? coverError}</p>}
      <div className="sw-numeros">
        <p>
          <span>
            <b>{n0(page.viewCount)}</b> {page.viewCount === 1 ? "visita" : "visitas"}
          </span>
          {isAgenda ? (
            <span>
              <b>{n0(page.leadCount)}</b> {page.leadCount === 1 ? "cita" : "citas"}
            </span>
          ) : (
            <span>
              <b>{n0(page.whatsappClicks)}</b> a WhatsApp
            </span>
          )}
          {!isAgenda && page.leadCount > 0 && (
            <span>
              <b>{n0(page.leadCount)}</b> {page.leadCount === 1 ? "registro" : "registros"}
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

/** A real booking calendar (see lib/agendaTemplate.ts): asks for a name and a look; the rest is set in its own editor. */
export function AgendaDialog({ businessId, dialogRef }: { businessId: string; dialogRef: RefObject<HTMLDialogElement | null> }) {
  const [formKey, setFormKey] = useState(0);
  return (
    <dialog ref={dialogRef} className="pn-dialogo sw-agenda" onClose={() => setFormKey((k) => k + 1)}>
      <NewAgendaForm key={formKey} businessId={businessId} onClose={() => dialogRef.current?.close()} />
    </dialog>
  );
}

type FormState = { error: string | null };
const INITIAL_STATE: FormState = { error: null };

function NewAgendaForm({ businessId, onClose }: { businessId: string; onClose: () => void }) {
  const router = useRouter();
  const [state, setState] = useState<FormState>(INITIAL_STATE);
  const [style, setStyle] = useState<AgendaStyle>("cielo");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    const name = String(formData.get("name") ?? "").trim();

    startTransition(async () => {
      try {
        const { id } = await createAgendaPage(businessId, { name: name || undefined, style });
        onClose();
        router.push(`/dashboard/businesses/${businessId}/website/${id}`);
      } catch (err) {
        setState({ error: err instanceof Error ? err.message : "No se pudo crear la agenda" });
      }
    });
  }

  return (
    <form action={handleSubmit}>
      <h2>Nueva agenda</h2>
      <p className="text-ink-muted">Tus clientes eligen día y hora y quedan agendados.</p>
      <label htmlFor="agenda-name">Nombre (opcional)</label>
      <input id="agenda-name" name="name" placeholder="Ej: Agenda tu cita" />
      <p className="text-ink-muted">Estilo</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {AGENDA_STYLES.map((id) => (
          <StyleCard key={id} id={id} accent="#b5ff2b" selected={style === id} onSelect={() => setStyle(id)} />
        ))}
      </div>
      {state.error && <p className="text-error">{state.error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="pn-btn">
          Cancelar
        </button>
        <button type="submit" disabled={isPending} className="pn-btn pn-btn-lima">
          {isPending ? "Creando…" : "Crear agenda"}
        </button>
      </div>
    </form>
  );
}
