"use client";

import "./plantillas.css";
import Link from "next/link";
import { Icon, IconText } from "@/components/Icon";
import { EmptyState } from "@/app/dashboard/EmptyState";
import { MoreMenu } from "@/app/dashboard/MoreMenu";
import { PageHead } from "@/app/dashboard/PageHead";
import { useMemo, useRef, useState, useTransition } from "react";
import { deleteMessageTemplate, refreshTemplateStatus, resubmitMessageTemplate } from "@/lib/actions";
import { lintTemplate } from "@/lib/templateLint";
import { askConfirm } from "@/components/ConfirmHost";
import type { TemplateButton } from "@/lib/templateButtons";
import { bodyWithExamples, bodyWithTags, type TagKey } from "@/lib/templateTags";
import { NewTemplateForm, TemplateMessagePreview } from "./TemplateForm";

type Template = {
  id: string;
  name: string;
  language: string;
  category: string;
  bodyText: string;
  headerImageUrl: string | null;
  buttons: TemplateButton[];
  variableTags: TagKey[] | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason: string | null;
  createdAt: Date;
};

const STATUS_TONE = { PENDING: "gris", APPROVED: "lima", REJECTED: "coral" } as const;

const STATUS_HINT: Record<Template["status"], string> = {
  PENDING: "Meta la está revisando: suele tardar entre unos minutos y 1 o 2 días. Pulsa «Revisar estado» para ver si ya cambió.",
  APPROVED: "Aprobada: ya puedes usarla en una difusión.",
  REJECTED: "Meta no la aprobó. Corrige el motivo de abajo con «Editar y volver a enviar»: va a revisión otra vez con el mismo nombre.",
};

const STATUS_LABEL: Record<Template["status"], string> = {
  PENDING: "En revisión",
  APPROVED: "Aprobada",
  REJECTED: "Rechazada",
};

type StatusFilter = "ALL" | Template["status"];

const CATEGORY_LABEL: Record<string, string> = { MARKETING: "Marketing", UTILITY: "Utilidad", AUTHENTICATION: "Autenticación" };
const LANGUAGE_LABEL: Record<string, string> = { es: "Español", en: "Inglés", pt: "Portugués" };
/** Meta only takes "recordatorio_cita" as a name; people read "Recordatorio cita". */
const readable = (name: string) => {
  const text = name.replace(/[_-]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const languageLabel = (code: string) => LANGUAGE_LABEL[code.toLowerCase().split(/[_-]/)[0]] ?? code.toUpperCase();

// Every template drawn the way the customer gets it. Pressing one opens its detail (buttons, Meta's reason when rejected).
export function TemplateManager({
  businessId,
  templates,
  hasWabaId,
  canDelete,
}: {
  canDelete: boolean;
  businessId: string;
  templates: Template[];
  hasWabaId: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const detailRef = useRef<HTMLDialogElement>(null);
  const [formKey, setFormKey] = useState(0);
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      ALL: templates.length,
      APPROVED: templates.filter((t) => t.status === "APPROVED").length,
      PENDING: templates.filter((t) => t.status === "PENDING").length,
      REJECTED: templates.filter((t) => t.status === "REJECTED").length,
    }),
    [templates],
  );
  const q = query.trim().toLowerCase();
  const shown = templates.filter((t) => (filter === "ALL" || t.status === filter) && (!q || t.name.toLowerCase().includes(q) || t.bodyText.toLowerCase().includes(q)));
  const selected = templates.find((t) => t.id === selectedId) ?? null;

  const pills: { key: StatusFilter; label: string }[] = [
    { key: "ALL", label: "Todas" },
    { key: "APPROVED", label: "Aprobadas" },
    { key: "PENDING", label: "En revisión" },
    { key: "REJECTED", label: "Rechazadas" },
  ];

  const create = (
    <button
      type="button"
      onClick={() => {
        setFormKey((k) => k + 1);
        dialogRef.current?.showModal();
      }}
      disabled={!hasWabaId}
      className="pn-btn pn-btn-lima"
    >
      Nueva plantilla
    </button>
  );
  const open = (id: string) => {
    setSelectedId(id);
    detailRef.current?.showModal();
  };

  return (
    <div className="pn-pagina">
      <PageHead title="Plantillas">
        {templates.length > 6 && (
          <label className="pn-busca">
            <Icon name="search" size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar" aria-label="Buscar plantilla" />
          </label>
        )}
        {templates.length > 0 && create}
      </PageHead>

      {!hasWabaId && (
        <p className="pn-card pn-gris">
          Primero conecta tu WhatsApp (o completa su WABA ID): sin eso Meta no deja crear plantillas.{" "}
          <Link href={`/dashboard/businesses/${businessId}#whatsapp`} className="font-semibold underline">
            Ir a la conexión
          </Link>
        </p>
      )}

      {templates.length > 0 && (
        <div className="fl-seg pl-estados" role="tablist" aria-label="Estado de la plantilla">
          {pills
            .filter((pl) => pl.key === "ALL" || counts[pl.key] > 0)
            .map((pl) => (
              <button key={pl.key} type="button" role="tab" aria-selected={filter === pl.key} onClick={() => setFilter(pl.key)} className="fl-seg-item">
                {pl.label} {counts[pl.key]}
              </button>
            ))}
        </div>
      )}

      <dialog
        ref={dialogRef}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialogRef.current?.close();
        }}
        className="fl-card-hero max-h-[90vh] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto p-0"
      >
        <NewTemplateForm key={formKey} businessId={businessId} onClose={() => dialogRef.current?.close()} />
      </dialog>

      {templates.length === 0 ? (
        <EmptyState scene="mensaje" title="Crea tu primera plantilla" actions={hasWabaId && create}>
          Son los mensajes que WhatsApp te deja enviar cuando ya pasaron 24 horas, o a muchos clientes a la vez.
        </EmptyState>
      ) : (
        <ul className="pl-galeria">
          {shown.map((t) => (
            <li key={t.id} className="pn-card">
              <button type="button" className="pl-vista" onClick={() => open(t.id)} aria-label={`Ver la plantilla ${readable(t.name)}`}>
                <span className="pl-globo">
                  {t.headerImageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- uploaded to Vercel Blob
                    <img src={t.headerImageUrl} alt="" loading="lazy" />
                  )}
                  <span className="pl-texto">{bodyWithExamples(t.bodyText, t.variableTags)}</span>
                  {t.buttons.slice(0, 2).map((b, i) => (
                    <span key={i} className="pl-boton">
                      {b.text}
                    </span>
                  ))}
                </span>
              </button>
              <div className="pl-pie">
                <div className="min-w-0">
                  <h2 title={t.name}>{readable(t.name)}</h2>
                  <p>
                    {CATEGORY_LABEL[t.category] ?? t.category} · {languageLabel(t.language)}
                  </p>
                </div>
                <span className="pn-chip" data-tono={STATUS_TONE[t.status]}>
                  {STATUS_LABEL[t.status]}
                </span>
                <MoreMenu label={`Opciones de ${readable(t.name)}`} small>
                  <button type="button" className="pn-op" onClick={() => open(t.id)}>
                    Ver detalle
                  </button>
                  {t.status === "REJECTED" && (
                    <button type="button" className="pn-op" onClick={() => open(t.id)}>
                      Corregir y volver a enviar
                    </button>
                  )}
                  <CardActions businessId={businessId} template={t} canDelete={canDelete} />
                </MoreMenu>
              </div>
            </li>
          ))}
        </ul>
      )}
      {templates.length > 0 && shown.length === 0 && <p className="pn-card text-center text-ink-muted">Ninguna plantilla con este filtro.</p>}

      <dialog
        ref={detailRef}
        onClick={(e) => {
          if (e.target === e.currentTarget) detailRef.current?.close();
        }}
        className="fl-card-hero max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto p-0"
      >
        {selected && (
          <TemplateDetail businessId={businessId} template={selected} canDelete={canDelete} onClose={() => detailRef.current?.close()} />
        )}
      </dialog>
    </div>
  );
}

function useRemove(businessId: string, template: Template, onDone?: () => void) {
  const [isDeleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  async function remove() {
    if (!(await askConfirm({ title: `¿Eliminar la plantilla "${template.name}"?`, message: "También se borra en Meta y ya no podrás usarla en difusiones. Si la vuelves a necesitar, tendrás que crearla y esperar la aprobación de nuevo.", confirmLabel: "Sí, eliminar", tone: "danger" }))) return;
    setDeleteError(null);
    startDelete(async () => {
      const res = await deleteMessageTemplate(businessId, template.id);
      if (!res.ok) setDeleteError(res.error);
      else onDone?.();
    });
  }
  return { remove, isDeleting, deleteError };
}

function CardActions({ businessId, template, canDelete }: { businessId: string; template: Template; canDelete: boolean }) {
  const { remove, isDeleting, deleteError } = useRemove(businessId, template);
  const [checking, startCheck] = useTransition();
  return (
    <>
      {template.status === "PENDING" && (
        <button type="button" className="pn-op" disabled={checking} onClick={() => startCheck(() => refreshTemplateStatus(businessId, template.id))}>
          {checking ? "Consultando…" : "Revisar estado"}
        </button>
      )}
      {canDelete && (
        <button type="button" className="pn-op" data-tono="coral" onClick={remove} disabled={isDeleting}>
          {isDeleting ? "Eliminando…" : "Eliminar"}
        </button>
      )}
      {deleteError && <p className="px-3 py-2 text-sm text-error">{deleteError}</p>}
    </>
  );
}

function TemplateDetail({ businessId, template, canDelete, onClose }: { businessId: string; template: Template; canDelete: boolean; onClose: () => void }) {
  const [isPending, startTransition] = useTransition();
  const { remove, isDeleting, deleteError } = useRemove(businessId, template, onClose);

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-center gap-2 pr-10">
        <h2 className="text-xl font-semibold tracking-tight">{readable(template.name)}</h2>
        <span className="pn-chip" data-tono={STATUS_TONE[template.status]}>
          {STATUS_LABEL[template.status]}
        </span>
        <span className="text-xs text-ink-faint">
          {CATEGORY_LABEL[template.category] ?? template.category} · {languageLabel(template.language)}
        </span>
      </div>
      <button type="button" onClick={onClose} aria-label="Cerrar" title="Cerrar" className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-2 hover:text-ink">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_280px] sm:items-start">
        <div className="space-y-3 text-sm text-ink-muted">
          <p>{STATUS_HINT[template.status]}</p>
          {template.buttons.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {template.buttons.map((btn, i) => (
                <li key={i} className="rounded-full border border-border-strong px-2.5 py-0.5 text-xs font-medium text-ink" title={btn.type === "URL" ? btn.url : btn.type === "PHONE_NUMBER" ? btn.phone : "Respuesta rápida"}>
                  {btn.type === "QUICK_REPLY" ? "Respuesta rápida" : btn.type === "URL" ? "Enlace" : "Llamada"}: {btn.text}
                </li>
              ))}
            </ul>
          )}
          {template.status === "REJECTED" && template.rejectionReason && <p className="text-xs text-error">Motivo de Meta: {template.rejectionReason}</p>}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {template.status === "PENDING" && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => startTransition(() => refreshTemplateStatus(businessId, template.id))}
                className="pn-btn"
              >
                {isPending ? "Consultando…" : "Revisar estado"}
              </button>
            )}
            {canDelete && (
              <button type="button" onClick={remove} disabled={isDeleting} className="pn-btn text-error">
                Eliminar plantilla
              </button>
            )}
          </div>
          {deleteError && <p className="text-sm text-error">{deleteError}</p>}
          {template.status === "REJECTED" && <ResubmitForm businessId={businessId} template={template} onDone={onClose} />}
        </div>
        <TemplateMessagePreview headerImageUrl={template.headerImageUrl} bodyText={bodyWithExamples(template.bodyText, template.variableTags)} buttons={template.buttons} />
      </div>
    </div>
  );
}

/** "Editar y volver a enviar": a rejected template is corrected here and goes back to Meta's review, same name. */
function ResubmitForm({ businessId, template, onDone }: { businessId: string; template: Template; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(() => bodyWithTags(template.bodyText, template.variableTags));
  const [category, setCategory] = useState<"MARKETING" | "UTILITY">(template.category === "UTILITY" ? "UTILITY" : "MARKETING");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const lint = useMemo(
    () => lintTemplate({ bodyText: text, category, buttons: template.buttons.flatMap((b) => (b.type === "URL" ? [{ text: b.text, url: b.url }] : [])) }),
    [text, category, template.buttons],
  );
  const blocking = [...lint.errors, ...lint.promo];

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="pn-btn pn-btn-lima">
        Editar y volver a enviar
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const res = await resubmitMessageTemplate(businessId, template.id, { bodyText: text, category });
          if (!res.ok) return setError(res.error);
          onDone();
        });
      }}
      className="space-y-3 rounded-xl border border-border p-3"
    >
      <div className="space-y-1">
        <label htmlFor={`resubmit-${template.id}`} className="text-xs font-semibold text-ink-muted">
          Texto corregido
        </label>
        <textarea id={`resubmit-${template.id}`} value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={1024} className="w-full resize-y rounded-xl border border-border bg-background p-2.5 text-sm text-ink outline-none focus:border-accent" />
        <p className="text-right text-[11px] text-ink-faint">{text.length} / 1.024</p>
      </div>
      <div className="space-y-1">
        <label htmlFor={`resubmit-cat-${template.id}`} className="text-xs font-semibold text-ink-muted">
          Categoría
        </label>
        <select id={`resubmit-cat-${template.id}`} value={category} onChange={(e) => setCategory(e.target.value as "MARKETING" | "UTILITY")} className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-ink outline-none focus:border-accent">
          <option value="UTILITY">Utilidad: avisa de algo que el cliente ya hizo (cita, pedido, pago)</option>
          <option value="MARKETING">Marketing: promociones, novedades, seguimientos</option>
        </select>
      </div>
      {(blocking.length > 0 || lint.warnings.length > 0) && (
        <ul className="space-y-1 text-xs">
          {blocking.map((m, i) => (
            <li key={`e${i}`} className="text-error">
              ✗ {m}
            </li>
          ))}
          {lint.warnings.map((m, i) => (
            <li key={`w${i}`} className="text-ink-muted">
              <IconText text={`⚠ ${m}`} />
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-ink-muted">Va otra vez a revisión de Meta con el mismo nombre, y mientras la revisan no se puede usar ni editar.</p>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={pending || blocking.length > 0 || text.trim().length < 10} className="pn-btn pn-btn-lima">
          {pending ? "Enviando…" : "Volver a enviar a Meta"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="pn-btn">
          Cancelar
        </button>
      </div>
    </form>
  );
}
