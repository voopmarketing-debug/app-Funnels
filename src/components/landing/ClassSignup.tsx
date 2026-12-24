"use client";

import { useEffect, useRef, useState } from "react";
import { IconArrow } from "./Icons";

const OPEN_EVENT = "open-class-signup";

/** Registers the lead and returns the WhatsApp link to go to, or an error message. */
async function registerForClass(nombre: string, correo: string, website: string): Promise<{ url: string; notice?: string } | { error: string }> {
  try {
    const res = await fetch("/api/clase/registro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre, correo, website_url: website }),
    });
    const json = (await res.json().catch(() => null)) as { ok?: boolean; url?: string; error?: string; notice?: string } | null;
    if (!res.ok || !json?.ok || !json.url) return { error: json?.error ?? "No pudimos registrarte. Intenta de nuevo." };
    (window as unknown as { dataLayer?: unknown[] }).dataLayer?.push({ event: "class_signup" });
    return { url: json.url, notice: json.notice };
  } catch {
    return { error: "No pudimos registrarte. Revisa tu conexión e intenta de nuevo." };
  }
}

/** The same registration, open on the page (name + email + button) instead of inside the dialog. */
export function ClassInlineForm({ where, light = false }: { where: string; light?: boolean }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    const result = await registerForClass(name, email, String(new FormData(e.currentTarget).get("website_url") ?? ""));
    if ("error" in result) {
      setError(result.error);
      setBusy(false);
      return;
    }
    if (result.notice) {
      // Already registered (or over the monthly limit): say so, then take them to our WhatsApp.
      setNotice(result.notice);
      window.setTimeout(() => window.location.assign(result.url), 2800);
      return;
    }
    window.location.assign(result.url);
  }

  return (
    <form onSubmit={submit} data-cta={where} className={`cz-form ${light ? "cz-form-light" : ""}`}>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <input type="text" name="website_url" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="cz-form-row">
        <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} autoComplete="name" placeholder="Tu nombre" aria-label="Tu nombre" />
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={160} autoComplete="email" inputMode="email" placeholder="Tu correo" aria-label="Tu correo" />
        <button type="submit" disabled={busy}>
          {busy ? "Registrándote…" : "Registrarme a la clase"}
        </button>
      </div>
      {error && (
        <p role="alert" className="cz-form-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="cz-form-notice">
          {notice}
        </p>
      )}
      <p className="cz-form-note">Solo tu nombre y tu correo.</p>
    </form>
  );
}

/** A button that opens the registration for the free class (there is one dialog per page, see ClassSignupDialog). */
export function ClassCta({ where, label = "Ver clase gratuita", primary = false, small = false, className = "" }: { where: string; label?: React.ReactNode; primary?: boolean; small?: boolean; className?: string }) {
  const open = () => window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { where } }));
  if (!primary) {
    return (
      <button type="button" onClick={open} data-cta={where} className={`lp-btn-ghost ${className}`}>
        {label}
      </button>
    );
  }
  return (
    <button type="button" onClick={open} data-cta={where} className={`lp-btn whitespace-nowrap ${small ? "lp-btn-sm" : ""} ${className}`}>
      {label}
      <span className="lp-btn-arrow">
        <IconArrow size={small ? 15 : 18} />
      </span>
    </button>
  );
}

/** Name and email, then WhatsApp: the agent greets them there and shares the class link. */
export function ClassSignupDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const open = () => {
      setError(null);
      setNotice(null);
      ref.current?.showModal();
    };
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    const result = await registerForClass(name, email, String(new FormData(e.currentTarget).get("website_url") ?? ""));
    if ("error" in result) {
      setError(result.error);
      setBusy(false);
      return;
    }
    if (result.notice) {
      // Already registered (or over the monthly limit): say so, then take them to our WhatsApp.
      setNotice(result.notice);
      window.setTimeout(() => window.location.assign(result.url), 2800);
      return;
    }
    window.location.assign(result.url);
  }

  const field = "w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 py-3 text-base text-white placeholder:text-white/40 focus:border-[var(--accent)] focus:outline-none";
  return (
    <dialog
      ref={ref}
      aria-labelledby="class-signup-title"
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="m-auto w-[min(92vw,26rem)] rounded-2xl border border-white/10 bg-[#0d0d0d] p-0 text-white backdrop:bg-black/70"
    >
      <form onSubmit={submit} className="relative space-y-4 p-6">
        <button type="button" onClick={() => ref.current?.close()} aria-label="Cerrar" className="absolute right-4 top-4 text-2xl leading-none text-white/50 hover:text-white">
          ×
        </button>
        <div className="space-y-1.5 pr-6">
          <p className="lp-eyebrow">Clase gratuita</p>
          <h2 id="class-signup-title" className="text-2xl font-extrabold leading-tight tracking-tight">
            ¿A dónde te mandamos la clase?
          </h2>
          <p className="text-sm text-white/60">Déjanos tus datos y te escribimos por WhatsApp con el link.</p>
        </div>
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <input type="text" name="website_url" tabIndex={-1} autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="class-name" className="text-xs font-semibold uppercase tracking-wide text-white/60">
            Tu nombre
          </label>
          <input id="class-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} autoComplete="name" placeholder="María Pérez" className={field} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="class-email" className="text-xs font-semibold uppercase tracking-wide text-white/60">
            Tu correo
          </label>
          <input id="class-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={160} autoComplete="email" inputMode="email" placeholder="tu@correo.com" className={field} />
        </div>
        {error && (
          <p role="alert" className="text-sm text-[#ff8a7a]">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm font-semibold text-[var(--accent)]">
            {notice}
          </p>
        )}
        <button type="submit" disabled={busy} className="lp-btn w-full justify-center disabled:opacity-60">
          {busy ? "Registrándote…" : "Registrarme a la clase ahora"}
          <span className="lp-btn-arrow">
            <IconArrow size={18} />
          </span>
        </button>
      </form>
    </dialog>
  );
}
