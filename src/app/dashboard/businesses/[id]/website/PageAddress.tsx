"use client";

import "./sitio.css";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/Icon";
import { ADDRESS_MAX, addressProblem, cleanAddress, typedAddress } from "@/lib/pageAddress";
import { checkPageAddress, savePageAddress } from "@/lib/pageAddressActions";
import { fromPanelUrl } from "@/lib/panelBackLink";

const short = (url: string) => url.replace(/^https?:\/\//, "");

/** The last part of a page's link, with its beginning in front and whether it is free while it is written. */
export function AddressField({ businessId, websiteId, base, current, value, onChange }: { businessId: string; websiteId: string | null; base: string; current?: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  const address = cleanAddress(value);
  const [answer, setAnswer] = useState<{ address: string; free: boolean; error?: string } | null>(null);
  const known = !address || address === current || !!addressProblem(address);

  useEffect(() => {
    if (known) return;
    let alive = true;
    const timer = setTimeout(async () => {
      const res = await checkPageAddress(businessId, websiteId, address).catch(() => null);
      if (alive && res) setAnswer(res.ok ? { address, free: res.free } : { address, free: false, error: res.error });
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [businessId, websiteId, address, known]);

  const problem = address ? addressProblem(address) : null;
  const fresh = answer?.address === address ? answer : null;
  const [tone, text] = problem
    ? ["mal", problem]
    : !address || address === current
      ? ["", "Letras, números y guiones."]
      : !fresh
        ? ["", "Revisando…"]
        : fresh.free
          ? ["bien", "Está libre."]
          : ["mal", fresh.error ?? "Ya la usa otra página. Prueba con otra."];

  return (
    <div className="sw-dir">
      <label htmlFor={id}>Dirección</label>
      <div className="sw-dir-caja">
        <span>{short(base)}/</span>
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(typedAddress(e.target.value))}
          onBlur={() => onChange(address)}
          maxLength={ADDRESS_MAX}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="nombre-de-tu-pagina"
          aria-describedby={`${id}-n`}
        />
      </div>
      <p id={`${id}-n`} data-tono={tone || undefined} aria-live="polite">
        {tone === "bien" && <Icon name="check" size={14} />}
        {text}
      </p>
    </div>
  );
}

/**
 * Name and address of a page: what is asked before publishing it, and what can be changed afterwards. Links already
 * shared keep working: the old address leads to the new one.
 */
export function PageAddressDialog({
  businessId,
  websiteId,
  name: firstName,
  nameHint = "Solo lo ves tú, para reconocerla.",
  publicUrl,
  publish = false,
  customDomain,
  onClose,
  onPublished,
}: {
  businessId: string;
  websiteId: string;
  name: string;
  nameHint?: string;
  publicUrl: string;
  /** Publishes it too: the button of a draft. */
  publish?: boolean;
  customDomain?: string | null;
  onClose: () => void;
  onPublished?: () => void;
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  // As they were when it opened: saving brings new ones to the screen behind.
  const [first] = useState(() => {
    const cut = publicUrl.lastIndexOf("/");
    return { base: publicUrl.slice(0, cut), slug: publicUrl.slice(cut + 1) };
  });
  const [name, setName] = useState(firstName);
  const [address, setAddress] = useState(first.slug);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const changed = cleanAddress(address) !== first.slug;

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  function save(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    setError(null);
    start(async () => {
      const res = await savePageAddress(businessId, websiteId, { name, address, publish }).catch(() => null);
      if (!res?.ok) {
        setError(res?.error ?? "No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
        return;
      }
      if (publish) onPublished?.();
      router.refresh();
      if (publish || changed) setDone(`${first.base}/${res.slug}`);
      else ref.current?.close();
    });
  }

  return (
    <dialog ref={ref} className="pn-dialogo sw-publicar" aria-labelledby="sw-publicar-t" onClose={onClose} onClick={(e) => e.target === e.currentTarget && !pending && ref.current?.close()}>
      {done ? (
        <div className="sw-lista">
          <h2 id="sw-publicar-t">{publish ? "Tu página está publicada" : "Dirección cambiada"}</h2>
          <p className="sw-link">{short(done)}</p>
          {!publish && <p className="text-ink-muted">El link anterior sigue funcionando y lleva a este.</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="pn-btn"
              onClick={async () => {
                await navigator.clipboard.writeText(done).catch(() => undefined);
                setCopied(true);
              }}
            >
              <Icon name={copied ? "check" : "link"} /> {copied ? "Copiado" : "Copiar link"}
            </button>
            <a href={fromPanelUrl(done)} target="_blank" rel="noopener noreferrer" className="pn-btn pn-btn-lima">
              Ver página
            </a>
          </div>
        </div>
      ) : (
        <form onSubmit={save}>
          <h2 id="sw-publicar-t">{publish ? "Publicar tu página" : "Nombre y dirección"}</h2>
          <div className="sw-dir">
            <label htmlFor="sw-publicar-n">Nombre</label>
            <input id="sw-publicar-n" value={name} onChange={(e) => {
                setError(null);
                setName(e.target.value);
              }} maxLength={80} required autoComplete="off" />
            <p>{nameHint}</p>
          </div>
          <AddressField businessId={businessId} websiteId={websiteId} base={first.base} current={first.slug} value={address} onChange={(v) => {
              if (cleanAddress(v) !== cleanAddress(address)) setError(null);
              setAddress(v);
            }}
          />
          {customDomain && <p className="sw-nota">Tu dominio {customDomain} no cambia.</p>}
          {changed && !publish && <p className="sw-nota">El link anterior sigue funcionando: lleva a la nueva dirección.</p>}
          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="pn-btn" disabled={pending} onClick={() => ref.current?.close()}>
              Cancelar
            </button>
            <button type="submit" className="pn-btn pn-btn-lima" disabled={pending || !name.trim() || !!addressProblem(cleanAddress(address))}>
              {pending ? (publish ? "Publicando…" : "Guardando…") : publish ? "Publicar" : "Guardar"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

/** The public link of a page in the panel of its editor: open it, copy it or change its address. */
export function PublicLink({ businessId, websiteId, name, nameHint, publicUrl, customDomain }: { businessId: string; websiteId: string; name: string; nameHint?: string; publicUrl: string; customDomain?: string | null }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <div className="sw-enlace">
      <a href={fromPanelUrl(publicUrl)} target="_blank" rel="noopener noreferrer" title="Abrir la página en otra pestaña">
        {short(publicUrl)}
      </a>
      <div>
        <button
          type="button"
          className="pn-btn"
          data-chico=""
          onClick={async () => {
            await navigator.clipboard.writeText(publicUrl).catch(() => undefined);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          <Icon name={copied ? "check" : "link"} /> {copied ? "Copiado" : "Copiar"}
        </button>
        <button type="button" className="pn-btn" data-chico="" onClick={() => setOpen(true)}>
          <Icon name="pencil" /> Cambiar link
        </button>
      </div>
      {open && <PageAddressDialog businessId={businessId} websiteId={websiteId} name={name} nameHint={nameHint} publicUrl={publicUrl} customDomain={customDomain} onClose={() => setOpen(false)} />}
    </div>
  );
}
