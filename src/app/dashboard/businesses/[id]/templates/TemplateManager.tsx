"use client";

import { IconText } from "@/components/Icon";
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

const STATUS_STYLE: Record<Template["status"], string> = {
  PENDING: "bg-[#e4e7e0]/15 text-[#e4e7e0]",
  APPROVED: "bg-accent/15 text-accent",
  REJECTED: "bg-error/15 text-error",
};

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
const languageLabel = (code: string) => LANGUAGE_LABEL[code.toLowerCase().split(/[_-]/)[0]] ?? code.toUpperCase();

// Plantillas as a clean table (like Kommo's "Plantillas de chat"): filter by status, search, one row per template;
// clicking a row opens its detail (how it looks in WhatsApp, buttons, Meta's reason when rejected).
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

  return (
    <div className="space-y-4">
      {!hasWabaId && (
        <div className="rounded-md border-2 border-[#e4e7e0]/50 bg-surface p-4 text-sm text-ink">
          Antes de crear plantillas hay que <strong>conectar tu WhatsApp</strong> (o completar su <strong>WABA ID</strong>): sin eso Meta no deja crearlas. Ve a la página del negocio y abre la tarjeta «WhatsApp Business».
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Estado de la plantilla">
          {pills.map((pl) => (
            <button
              key={pl.key}
              type="button"
              role="tab"
              aria-selected={filter === pl.key}
              onClick={() => setFilter(pl.key)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${filter === pl.key ? "bg-accent/15 text-accent ring-1 ring-accent/40" : "text-ink-muted hover:bg-surface-2 hover:text-ink"}`}
            >
              {pl.label} <span className="ml-0.5 font-medium text-ink-faint">{counts[pl.key]}</span>
            </button>
          ))}
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar plantilla…"
          aria-label="Buscar plantilla"
          className="h-9 w-full max-w-[16rem] rounded-full border border-border bg-background px-3.5 text-sm text-ink outline-none focus:border-border-strong sm:ml-2"
        />
        <button
          type="button"
          onClick={() => {
            setFormKey((k) => k + 1);
            dialogRef.current?.showModal();
          }}
          disabled={!hasWabaId}
          className="ml-auto rounded-md bg-accent px-3.5 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
        >
          + Nueva plantilla
        </button>
      </div>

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
        <div className="rounded-xl border border-border bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-ink">Todavía no tienes plantillas</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">Crea la primera con «+ Nueva plantilla».</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-sm lg:min-w-[46rem]">
            <thead>
              <tr className="border-b border-border text-[10px] font-semibold uppercase tracking-normal text-ink-muted lg:text-xs lg:tracking-wide">
                <th className="px-2.5 py-3 lg:px-4">Nombre</th>
                <th className="px-1.5 py-3 lg:px-4">Estatus</th>
                <th className="px-1.5 py-3 lg:px-4">Categoría</th>
                <th className="hidden px-4 py-3 lg:table-cell">Idioma</th>
                <th className="hidden px-4 py-3 lg:table-cell">Texto</th>
                <th className="w-9 px-1 py-3 lg:w-12 lg:px-2"></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <tr
                  key={t.id}
                  onClick={() => {
                    setSelectedId(t.id);
                    detailRef.current?.showModal();
                  }}
                  className="cursor-pointer border-b border-border/70 transition last:border-0 hover:bg-surface-2/60"
                >
                  <td className="max-w-[6.25rem] truncate px-2.5 py-3 text-[13px] lg:max-w-[16rem] lg:px-4 lg:text-sm">
                    <span className="fl-mono font-semibold text-accent">{t.name}</span>
                  </td>
                  <td className="whitespace-nowrap px-1.5 py-3 lg:px-4">
                    <span className={`rounded-md px-1.5 py-0.5 text-[11px] lg:px-2 lg:text-xs font-semibold ${STATUS_STYLE[t.status]}`}>{STATUS_LABEL[t.status]}</span>
                  </td>
                  <td className="whitespace-nowrap px-1.5 py-3 text-[13px] text-ink-muted lg:px-4 lg:text-sm">{CATEGORY_LABEL[t.category] ?? t.category}</td>
                  <td className="hidden whitespace-nowrap px-4 py-3 text-ink-muted lg:table-cell">{languageLabel(t.language)}</td>
                  <td className="hidden max-w-[22rem] truncate px-4 py-3 text-ink-muted lg:table-cell">{t.bodyText.replace(/\s+/g, " ")}</td>
                  <td className="px-1 py-3 text-right lg:px-2" onClick={(e) => e.stopPropagation()}>
                    <RowActions businessId={businessId} template={t} canDelete={canDelete} />
                  </td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-muted">
                    Ninguna plantilla con este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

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

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
    </svg>
  );
}

function RowActions({ businessId, template, canDelete }: { businessId: string; template: Template; canDelete: boolean }) {
  const { remove, isDeleting, deleteError } = useRemove(businessId, template);
  if (!canDelete) return null;
  return (
    <button
      type="button"
      onClick={remove}
      disabled={isDeleting}
      aria-label={`Eliminar plantilla ${template.name}`}
      title={deleteError ?? "Eliminar plantilla"}
      className={`flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-error/10 hover:text-error disabled:opacity-50 ${deleteError ? "text-error" : "text-ink-faint"}`}
    >
      <TrashIcon />
    </button>
  );
}

function TemplateDetail({ businessId, template, canDelete, onClose }: { businessId: string; template: Template; canDelete: boolean; onClose: () => void }) {
  const [isPending, startTransition] = useTransition();
  const { remove, isDeleting, deleteError } = useRemove(businessId, template, onClose);

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-center gap-2 pr-10">
        <h2 className="fl-mono text-base font-bold text-ink">{template.name}</h2>
        <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[template.status]}`}>{STATUS_LABEL[template.status]}</span>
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
                className="text-xs font-semibold text-accent hover:underline disabled:opacity-60"
              >
                {isPending ? "Consultando..." : "Revisar estado"}
              </button>
            )}
            {canDelete && (
              <button type="button" onClick={remove} disabled={isDeleting} className="text-xs font-semibold text-error hover:underline disabled:opacity-50">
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
      <button type="button" onClick={() => setOpen(true)} className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover">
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
        <button type="submit" disabled={pending || blocking.length > 0 || text.trim().length < 10} className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50">
          {pending ? "Enviando…" : "Volver a enviar a Meta"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-ink-muted transition hover:text-ink">
          Cancelar
        </button>
      </div>
    </form>
  );
}
