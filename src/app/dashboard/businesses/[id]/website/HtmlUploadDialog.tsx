"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { createHtmlWebsite } from "@/lib/actions";
import { SAMPLE_HTML } from "@/lib/htmlSample";
import { cleanAddress } from "@/lib/pageAddress";
import { AddressField } from "./PageAddress";
import { SparklesIcon, UploadIcon } from "./[websiteId]/builderIcons";

const MAX = 100_000;

/**
 * "Subir mi HTML": the owner brings a whole page they made (an .html file picked from the phone or
 * computer, or pasted code) and it becomes a page of the platform. It is shown alone, inside an
 * isolated frame, so its code can run but cannot touch the platform. The file can also be dragged onto the window
 * (see FileDrop) or onto the screen behind it, which opens it with that file (`initialFile`).
 */
export function HtmlUploadDialog({ businessId, publicUrlBase, needsWhatsapp, initialFile, onClose }: { businessId: string; publicUrlBase: string; needsWhatsapp: boolean; initialFile?: File | null; onClose: () => void }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  // The address goes after the name until the owner writes their own.
  const [ownAddress, setOwnAddress] = useState<string | null>(null);
  const address = ownAddress ?? cleanAddress(name);
  const [whatsapp, setWhatsapp] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, pending]);

  async function pickFile(file: File) {
    setError(null);
    if (file.size > 1_000_000) {
      setError("El archivo es muy pesado. El HTML puede tener hasta 100.000 caracteres (las imágenes van aparte, con un enlace).");
      return;
    }
    try {
      const text = await file.text();
      setCode(text);
      setFileName(file.name);
      if (!name.trim()) setName(file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 80));
    } catch {
      setError("No pudimos leer ese archivo. Prueba pegando el código.");
    }
  }

  // Once: the file that was dropped on the screen.
  const firstFile = useRef(initialFile ?? null);
  useEffect(() => {
    const f = firstFile.current;
    firstFile.current = null;
    if (f) void pickFile(f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function create() {
    setError(null);
    if (!code.trim()) {
      setError("Elige un archivo .html o pega tu código primero.");
      return;
    }
    if (code.length > MAX) {
      setError(`El HTML es muy largo (${code.length.toLocaleString("es")} caracteres): el máximo es ${MAX.toLocaleString("es")}.`);
      return;
    }
    const digits = whatsapp.replace(/\D/g, "");
    if (needsWhatsapp && (digits.length < 8 || digits.length > 15)) {
      setError("Escribe tu WhatsApp con el indicativo del país, por ejemplo +57 300 123 4567.");
      return;
    }
    startTransition(async () => {
      const res = await createHtmlWebsite(businessId, { name: name.trim() || undefined, address: address || undefined, html: code, whatsappNumber: needsWhatsapp ? whatsapp : undefined });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/dashboard/businesses/${businessId}/website/${res.id}`);
    });
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && !pending && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Subir mi HTML" className="flex max-h-[100dvh] w-full max-w-2xl flex-col gap-3 overflow-y-auto rounded-t-3xl border border-border-strong bg-surface p-5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] text-ink shadow-2xl sm:max-h-[92dvh] sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Subir mi HTML</h2>
            <p className="text-ink-muted">Trae una página que ya tienes y publícala desde aquí.</p>
          </div>
          <button type="button" onClick={onClose} disabled={pending} aria-label="Cerrar" className="pn-btn" data-solo="">
            ×
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".html,.htm,text/html"
          className="sr-only"
          aria-label="Elegir un archivo HTML"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void pickFile(f);
          }}
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => fileRef.current?.click()} className="flex h-14 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border-strong px-3 text-sm font-semibold transition hover:border-accent hover:text-accent">
            <UploadIcon className="mr-1.5 inline h-4 w-4 -translate-y-px" /> <span>{fileName ? "Cambiar archivo" : <>Elige<span className="[@media(hover:none)]:hidden"> o arrastra</span> tu .html</>}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCode(SAMPLE_HTML);
              setFileName(null);
              setName("Página de prueba");
              setError(null);
            }}
            className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-surface-2 px-3 text-sm font-semibold transition hover:border-accent hover:text-accent"
          >
            <SparklesIcon className="mr-1.5 inline h-4 w-4 -translate-y-px" /> Probar con un ejemplo
          </button>
        </div>
        {fileName && <p className="text-sm text-ink-muted">Archivo: <strong className="text-ink">{fileName}</strong></p>}

        <label htmlFor="html-upload-code" className="text-sm text-ink-muted">
          O pega tu código
        </label>
        <textarea
          id="html-upload-code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setFileName(null);
          }}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          placeholder={"<!doctype html>\n<html>…</html>"}
          className="min-h-[7rem] w-full resize-y rounded-xl border border-border bg-background p-3 font-mono text-[12px] leading-snug outline-none focus:border-accent sm:min-h-[8.5rem]"
        />
        <p className="-mt-2 text-right text-sm text-ink-muted">
          {code.length.toLocaleString("es")} / {MAX.toLocaleString("es")} caracteres
        </p>

        <div className="grid gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div>
            <label htmlFor="html-upload-name" className="text-sm text-ink-muted">
              Nombre
            </label>
            <input id="html-upload-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Mi página HTML" className="mt-1 h-[3.2rem] w-full rounded-2xl border border-transparent bg-surface-2 px-4 text-base outline-none focus:border-accent" />
          </div>
          <AddressField businessId={businessId} websiteId={null} base={publicUrlBase} value={address} onChange={(v) => setOwnAddress(v || null)} />
          {needsWhatsapp && (
            <div>
              <label htmlFor="html-upload-wa" className="text-sm text-ink-muted">
                Tu WhatsApp
              </label>
              <input id="html-upload-wa" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} inputMode="tel" placeholder="+57 300 123 4567" className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-accent" />
            </div>
          )}
        </div>

        <p className="rounded-2xl bg-surface-2 p-3.5 text-sm text-ink-muted">
          Si tu HTML trae un formulario sin dirección propia (sin action), guardamos cada contacto en tu CRM: usa un campo de nombre y uno de correo o teléfono. Después podrás cambiar los textos, las fotos y los fondos tocándolos en la página.
        </p>

        {error && <p role="alert" className="rounded-lg border border-error/40 bg-error/5 p-2.5 text-sm text-error">{error}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={pending} className="pn-btn">
            Cancelar
          </button>
          <button type="button" onClick={create} disabled={pending || !code.trim()} className="pn-btn pn-btn-lima">
            {pending ? "Creando tu página…" : "Crear mi página"}
          </button>
        </div>
      </div>
    </div>
  );
}
