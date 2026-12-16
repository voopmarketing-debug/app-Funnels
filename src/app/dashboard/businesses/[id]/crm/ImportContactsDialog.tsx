"use client";

import { IconText } from "@/components/Icon";
import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { importContacts, type ImportContactsResult } from "@/lib/actions";
import { validateColombianMobile } from "@/lib/phone";
import {
  IMPORT_TEMPLATE_EXAMPLE,
  IMPORT_TEMPLATE_HEADERS,
  MAX_IMPORT_ROWS,
  rowsFromCsv,
  rowsFromPicker,
  rowsFromVcf,
  type ImportContactRow,
  type PickedContact,
} from "@/lib/contactImport";

type ContactsPicker = { select: (props: string[], opts?: { multiple?: boolean }) => Promise<PickedContact[]> };

// Android's browser can ask for permission and open the phone's own contact list; iPhone's Safari cannot (the .vcf file covers it).
const hasContactPicker = () => "contacts" in navigator && "ContactsManager" in window;
const noSubscribe = () => () => {};

// Sent in chunks: a server action's request body is capped at 1MB, which a
// few thousand rows with notes could exceed.
const IMPORT_CHUNK_SIZE = 1000;

// Excel's "CSV" export on Windows is often Windows-1252, not UTF-8 — decoding
// it as UTF-8 would turn every "María" into "Mar�a". Try strict UTF-8 first,
// fall back to Windows-1252.
function decodeCsv(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

function downloadTemplate() {
  // ";" + BOM so a double-click opens it in Excel (Spanish locale) with real
  // columns and accents intact; the importer detects either separator.
  const csv = "﻿" + [IMPORT_TEMPLATE_HEADERS.join(";"), IMPORT_TEMPLATE_EXAMPLE.join(";")].join("\r\n") + "\r\n";
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "plantilla-contactos.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function ImportContactsDialog({ businessId, stages, iconOnly = false }: { businessId: string; stages: { id: string; name: string }[]; iconOnly?: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [formKey, setFormKey] = useState(0);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFormKey((k) => k + 1);
          dialogRef.current?.showModal();
        }}
        title="Importar contactos"
        aria-label="Importar contactos"
        className={`rounded-md border border-border-strong text-xs font-semibold text-ink transition hover:border-accent hover:text-accent ${iconOnly ? "h-8 w-8" : "px-3 py-1.5"}`}
      >
        {iconOnly ? "⇪" : "⇪ Importar"}
      </button>
      <dialog ref={dialogRef} className="fl-card-hero w-[calc(100%-2rem)] max-w-lg p-0">
        <ImportForm key={formKey} businessId={businessId} stages={stages} onClose={() => dialogRef.current?.close()} />
      </dialog>
    </>
  );
}

function ImportForm({
  businessId,
  stages,
  onClose,
}: {
  businessId: string;
  stages: { id: string; name: string }[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportContactRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [stageId, setStageId] = useState(stages[0]?.id ?? "");
  const [result, setResult] = useState<ImportContactsResult | null>(null);
  const canPick = useSyncExternalStore(noSubscribe, hasContactPicker, () => false);
  // Only Colombian mobiles that bring their +57 in the file are imported; this previews how many, and why the rest are left out.
  const check = (() => {
    let valid = 0;
    const reasons = new Map<string, number>();
    for (const r of rows) {
      const c = validateColombianMobile(r.phone ?? "");
      if (c.ok) valid++;
      else reasons.set(c.reason, (reasons.get(c.reason) ?? 0) + 1);
    }
    return { valid, invalid: rows.length - valid, reasons: Array.from(reasons.entries()).sort((a, b) => b[1] - a[1]) };
  })();

  async function onFile(file: File | undefined) {
    setError(null);
    setRows([]);
    setResult(null);
    if (!file) return;
    setFileName(file.name);
    const isVcf = /\.vcf$/i.test(file.name);
    if (!isVcf && !/\.(csv|txt)$/i.test(file.name)) {
      setError('Sube el archivo de contactos de tu celular (.vcf) o un .csv. En Excel: Archivo → Guardar como → "CSV UTF-8". En Google Sheets: Archivo → Descargar → CSV.');
      return;
    }
    const text = decodeCsv(await file.arrayBuffer());
    const parsed = isVcf ? rowsFromVcf(text) : rowsFromCsv(text);
    if (parsed.error) setError(parsed.error);
    else setRows(parsed.rows);
  }

  async function pickFromPhone() {
    setError(null);
    setRows([]);
    setResult(null);
    try {
      const picked = await (navigator as unknown as { contacts: ContactsPicker }).contacts.select(["name", "tel", "email"], { multiple: true });
      if (picked.length === 0) return;
      const parsed = rowsFromPicker(picked);
      setFileName("Contactos que elegiste en tu celular");
      if (parsed.error) setError(parsed.error);
      else setRows(parsed.rows);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError("No pudimos abrir tus contactos. Sube el archivo .vcf de tu celular.");
    }
  }

  function runImport() {
    setError(null);
    startTransition(async () => {
      try {
        const total: ImportContactsResult = { created: 0, updated: 0, skipped: [] };
        for (let i = 0; i < rows.length; i += IMPORT_CHUNK_SIZE) {
          const res = await importContacts(businessId, rows.slice(i, i + IMPORT_CHUNK_SIZE), {
            stageId: stageId || null,
            rowOffset: i,
          });
          total.created += res.created;
          total.updated += res.updated;
          total.skipped.push(...res.skipped);
        }
        setResult(total);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "No se pudo importar");
      }
    });
  }

  const inputClass =
    "w-full rounded-md border border-border bg-background px-3 py-2 text-base text-ink outline-none focus:border-accent md:text-sm";

  if (result) {
    return (
      <div className="space-y-4 p-5">
        <h2 className="text-base font-semibold text-ink">Importación terminada</h2>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-md border border-border bg-background p-3">
            <p className="text-xl font-bold text-accent">{result.created}</p>
            <p className="text-[13px] text-ink-muted">nuevos</p>
          </div>
          <div className="rounded-md border border-border bg-background p-3">
            <p className="text-xl font-bold text-ink">{result.updated}</p>
            <p className="text-[13px] text-ink-muted">actualizados</p>
          </div>
          <div className="rounded-md border border-border bg-background p-3">
            <p className={`text-xl font-bold ${result.skipped.length ? "text-error" : "text-ink"}`}>{result.skipped.length}</p>
            <p className="text-[13px] text-ink-muted">con problemas</p>
          </div>
        </div>
        {result.skipped.length > 0 && (
          <ul className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-border bg-background p-3 text-xs text-ink-muted">
            {result.skipped.slice(0, 50).map((s, i) => (
              <li key={i}>
                {s.row > 0 && <span className="fl-mono text-ink-faint">Fila {s.row}:</span>} {s.reason}
              </li>
            ))}
            {result.skipped.length > 50 && <li>…y {result.skipped.length - 50} más</li>}
          </ul>
        )}
        <p className="text-[13px] text-ink-faint">
          Los contactos que ya existían conservaron su etapa y sus datos; solo se completaron los campos vacíos y se sumaron etiquetas.
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
          >
            Listo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-5">
      <div>
        <h2 className="text-base font-semibold text-ink">Importar contactos</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Trae los contactos de tu celular o de una hoja de cálculo. Solo el teléfono es obligatorio; hasta {MAX_IMPORT_ROWS.toLocaleString("es-CO")} contactos por vez.
        </p>
        <p className="mt-2 rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-xs font-medium text-ink">
          Solo se importan celulares de Colombia, y cada número debe traer su indicativo en el archivo: <span className="fl-mono">+57 300 123 4567</span>. Los que no lo traen se omiten.
        </p>
      </div>

      {canPick && (
        <button
          type="button"
          onClick={pickFromPhone}
          className="w-full rounded-md bg-accent px-3 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
        >
          Elegir de mis contactos del celular
        </button>
      )}

      <details className="rounded-md border border-border px-3 py-2 text-[13px] text-ink-muted">
        <summary className="cursor-pointer font-semibold text-ink">¿Cómo saco los contactos de mi celular?</summary>
        <ul className="mt-2 space-y-1.5">
          <li>
            <span className="font-semibold text-ink">iPhone:</span> desde un computador entra a <span className="fl-mono">icloud.com/contacts</span>, selecciona todos los contactos, toca la rueda de ajustes y elige «Exportar vCard». Sube ese archivo aquí.
          </li>
          <li>
            <span className="font-semibold text-ink">Android:</span> abre Contactos → menú ⋮ → Ajustes → Exportar → guarda el archivo .vcf. Súbelo aquí. En Chrome también puedes tocar «Elegir de mis contactos».
          </li>
          <li>
            <span className="font-semibold text-ink">Google Contactos:</span> contacts.google.com → Exportar → vCard o CSV.
          </li>
        </ul>
        <p className="mt-2 text-ink-faint">Los contactos quedan con la etiqueta «Importado del celular». Los chats viejos de WhatsApp no se pasan, solo los contactos. Revisa que tus contactos tengan guardado el +57: los que no lo tienen se omiten.</p>
      </details>

      <details className="rounded-md border border-border px-3 py-2 text-[13px] text-ink-muted">
        <summary className="cursor-pointer font-semibold text-ink">Desde Excel o Google Sheets (CSV)</summary>
        <div className="mt-2 space-y-2">
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-surface-2 text-ink-muted">
                <tr>
                  {IMPORT_TEMPLATE_HEADERS.map((h) => (
                    <th key={h} className="fl-mono whitespace-nowrap px-2 py-1.5 font-semibold">
                      {h}
                      {h === "telefono" && " *"}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="text-ink-faint">
                  {IMPORT_TEMPLATE_EXAMPLE.map((v, i) => (
                    <td key={i} className="whitespace-nowrap px-2 py-1.5">
                      {v}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <ul className="space-y-0.5 text-ink-faint">
            <li>• Teléfono con el indicativo +57 incluido (ej. +57 300 123 4567). Sin él, el contacto se omite.</li>
            <li>• Varias etiquetas en la misma celda, separadas por punto y coma (;).</li>
            <li>• Un teléfono que ya está en el CRM no se duplica: se completan sus datos vacíos.</li>
          </ul>
          <button type="button" onClick={downloadTemplate} className="text-xs font-semibold text-accent hover:underline">
            ↓ Descargar plantilla de ejemplo
          </button>
        </div>
      </details>

      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border-strong bg-background px-3 py-4 text-sm text-ink-muted transition hover:border-accent hover:text-ink">
        <input type="file" accept=".vcf,.csv,.txt,text/vcard,text/x-vcard,text/directory,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        {fileName ? <IconText text={`📄 ${fileName}`} /> : "Elegir archivo (.vcf del celular o .csv)"}
      </label>

      {rows.length > 0 && (
        <div className="space-y-1 text-xs">
          {check.valid > 0 && (
            <p className="text-accent">
              ✓ {check.valid.toLocaleString("es-CO")} contacto{check.valid === 1 ? "" : "s"} listo{check.valid === 1 ? "" : "s"} para importar
            </p>
          )}
          {check.invalid > 0 && (
            <div className="rounded-md border border-error/40 bg-error/10 px-3 py-2 text-error">
              <p className="font-semibold">
                {check.invalid.toLocaleString("es-CO")} contacto{check.invalid === 1 ? "" : "s"} se omitir{check.invalid === 1 ? "á" : "án"}:
              </p>
              <ul className="mt-0.5 space-y-0.5">
                {check.reasons.map(([reason, n]) => (
                  <li key={reason}>
                    • {reason}: {n.toLocaleString("es-CO")}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {stages.length > 0 && (
        <label className="block space-y-1">
          <span className="text-xs font-medium text-ink-muted">Etapa para los nuevos</span>
          <select value={stageId} onChange={(e) => setStageId(e.target.value)} className={inputClass}>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {error && <p className="text-xs font-medium text-error">{error}</p>}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-border px-4 py-2 text-sm text-ink-muted transition hover:text-ink"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={runImport}
          disabled={isPending || check.valid === 0}
          className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
        >
          {isPending ? "Importando..." : "Importar"}
        </button>
      </div>
    </div>
  );
}
