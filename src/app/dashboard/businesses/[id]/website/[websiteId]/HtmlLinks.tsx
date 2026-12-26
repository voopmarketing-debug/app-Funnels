"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { listLinkTargets } from "@/lib/actions";
import { isSampleNumber, phoneDigits, prettyNumber, readWhatsapp, typedLink, whatsappUrl, type TargetKind } from "@/lib/buttonTargets";
import "./html.css";

/** A button or link of the owner's HTML, as the frame tells it. `u`: what the page gives it; `now`: where it goes. */
export type HtmlLink = { section: number; u: string; p: string; now: string; changed: boolean; same: number; label: string; sends: boolean };
export type PagePlace = { id: string; name: string };
export type LinkTargets = Awaited<ReturnType<typeof listLinkTargets>>;

/** Checks what the frame sent (its code is the owner's, not ours). */
export function readLink(raw: unknown, section: number): HtmlLink | null {
  const m = raw as Partial<HtmlLink> | null;
  if (!m || typeof m !== "object" || typeof m.u !== "string" || typeof m.p !== "string" || typeof m.now !== "string" || !m.u || m.u.length > 1500 || m.p.length > 600) return null;
  return { section, u: m.u, p: m.p, now: m.now.slice(0, 1500), changed: !!m.changed, same: typeof m.same === "number" ? m.same : 1, label: typeof m.label === "string" ? m.label.slice(0, 80) : "", sends: !!m.sends };
}

export function readPlaces(raw: unknown): PagePlace[] {
  return Array.isArray(raw) ? raw.slice(0, 24).filter((x): x is PagePlace => !!x && typeof x.id === "string" && /^[A-Za-z0-9_-]{1,60}$/.test(x.id) && typeof x.name === "string") : [];
}

/** Buttons that share an address can be changed together; "#" and buttons without one cannot. */
const together = (l: HtmlLink) => l.same > 1 && l.u !== "#" && l.u !== "button";
const samePage = (a: string, b: string) => a.replace(/[?#].*$/, "").replace(/\/$/, "") === b.replace(/[?#].*$/, "").replace(/\/$/, "");

/** Where it goes, in a line. */
function goesTo(now: string, targets: LinkTargets | null, places: PagePlace[]): { icon: "chat" | "calendar" | "link" | "arrowDown"; text: string; alert?: boolean } {
  const wa = readWhatsapp(now);
  if (wa) return isSampleNumber(wa.number) ? { icon: "chat", text: "WhatsApp con número de ejemplo", alert: true } : { icon: "chat", text: `WhatsApp ${prettyNumber(wa.number)}` };
  if (now === "button") return { icon: "arrowDown", text: "Hace algo dentro de la página" };
  if (now === "#") return { icon: "link", text: "Sin link" };
  if (now.startsWith("#")) return { icon: "arrowDown", text: `Baja a: ${places.find((x) => x.id === now.slice(1))?.name ?? now.slice(1)}` };
  const page = targets?.pages.find((x) => samePage(x.url, now));
  if (page) return { icon: page.agenda ? "calendar" : "link", text: page.agenda ? `Calendario: ${page.name}` : `Página: ${page.name}` };
  return { icon: "link", text: now.replace(/^(https?:\/\/(www\.)?|tel:|mailto:)/, "") };
}

export function useLinkTargets(businessId: string, websiteId: string, on: boolean): LinkTargets | null {
  const [targets, setTargets] = useState<LinkTargets | null>(null);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    listLinkTargets(businessId, websiteId)
      .then((t) => alive && setTargets(t))
      .catch(() => alive && setTargets({ whatsapp: { number: "", connected: false }, pages: [] }));
    return () => {
      alive = false;
    };
  }, [businessId, websiteId, on]);
  return targets;
}

/** "¿A dónde lleva?": the business's WhatsApp, a calendar or page of theirs, a part of this page, or any link. */
export function LinkPicker({ link, targets, places, all = false, onPick, onClose }: { link: HtmlLink; targets: LinkTargets; places: PagePlace[]; /** Opened from the list: every button that goes there. */ all?: boolean; onPick: (url: string | null, everywhere: boolean) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const wa = readWhatsapp(link.now);
  const page = targets.pages.find((x) => samePage(x.url, link.now));
  const [kind, setKind] = useState<TargetKind>(wa ? "whatsapp" : page ? "pagina" : /^#./.test(link.now) && places.some((x) => x.id === link.now.slice(1)) ? "parte" : link.now === "#" || link.now === "button" ? "whatsapp" : "link");
  const own = targets.whatsapp.number;
  const [number, setNumber] = useState(prettyNumber(wa && !isSampleNumber(wa.number) ? wa.number : own).replace("sin número", ""));
  const [text, setText] = useState(wa?.text ?? "");
  const [pageUrl, setPageUrl] = useState(page?.url ?? targets.pages.find((x) => x.agenda)?.url ?? targets.pages[0]?.url ?? "");
  const [place, setPlace] = useState(places.find((x) => x.id === link.now.slice(1))?.id ?? places[0]?.id ?? "");
  const [url, setUrl] = useState(wa || page || /^(#|button$)/.test(link.now) ? "" : link.now);
  const [everywhere, setEverywhere] = useState(all && together(link));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  function save(e: React.FormEvent) {
    e.preventDefault();
    const next = kind === "whatsapp" ? whatsappUrl(number, text) : kind === "pagina" ? (page?.url === pageUrl ? link.now : pageUrl) : kind === "parte" ? place && `#${place}` : typedLink(url);
    if (!next) return setError(kind === "whatsapp" ? "Escribe el número con el indicativo del país, por ejemplo +57 300 123 4567." : "Ese link no está completo. Ejemplo: https://tupagina.com");
    onPick(next, everywhere);
  }

  const options: { key: TargetKind; label: string; icon: "chat" | "calendar" | "arrowDown" | "link" }[] = [
    { key: "whatsapp", label: "WhatsApp", icon: "chat" },
    ...(targets.pages.length ? [{ key: "pagina" as const, label: "Calendario o página", icon: "calendar" as const }] : []),
    ...(places.length ? [{ key: "parte" as const, label: "Parte de esta página", icon: "arrowDown" as const }] : []),
    { key: "link", label: "Otro link", icon: "link" },
  ];
  const isOwn = !!own && phoneDigits(number) === phoneDigits(own);
  const agendas = targets.pages.filter((x) => x.agenda);
  const others = targets.pages.filter((x) => !x.agenda);

  return (
    <dialog ref={ref} className="pn-dialogo hm-elegir" aria-labelledby={`${id}-t`} onClose={onClose} onClick={(e) => e.target === e.currentTarget && ref.current?.close()}>
      <form className="contents" onSubmit={save} noValidate>
        <div>
          <h2 id={`${id}-t`}>{all && link.same > 1 ? "¿A dónde llevan estos botones?" : "¿A dónde lleva este botón?"}</h2>
          {link.label && <p className="hl-nombre">{link.label}</p>}
        </div>
        {link.now === "button" && <p className="hl-nota">Hoy este botón hace algo dentro de la página. Si le pones un link, solo llevará a ese link.</p>}
        <div className="hl-tipos" role="radiogroup" aria-label="A dónde lleva">
          {options.map((o) => (
            <label key={o.key}>
              <input type="radio" name={`${id}-k`} className="sr-only" checked={kind === o.key} onChange={() => {
                setKind(o.key);
                setError(null);
              }} />
              <Icon name={o.icon} size={20} />
              {o.label}
            </label>
          ))}
        </div>

        {kind === "whatsapp" && (
          <>
            <div className="hl-campo">
              <label htmlFor={`${id}-n`}>Número de WhatsApp</label>
              <input id={`${id}-n`} type="tel" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="+57 300 123 4567" maxLength={25} />
              {isOwn ? (
                <p data-ok="">
                  <Icon name="check" size={14} /> {targets.whatsapp.connected ? "Es tu WhatsApp conectado: ahí contesta tu agente." : "Es el WhatsApp de tu negocio."}
                </p>
              ) : own ? (
                <button type="button" className="pn-btn" data-chico="" onClick={() => setNumber(prettyNumber(phoneDigits(own) ?? own))}>
                  Usar {targets.whatsapp.connected ? "mi WhatsApp conectado" : "el de mi negocio"}: {prettyNumber(phoneDigits(own) ?? own)}
                </button>
              ) : (
                <p>Con el indicativo del país.</p>
              )}
            </div>
            <div className="hl-campo">
              <label htmlFor={`${id}-m`}>Mensaje que ya sale escrito (opcional)</label>
              <input id={`${id}-m`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Hola, quiero más información" maxLength={300} />
            </div>
          </>
        )}
        {kind === "pagina" && (
          <div className="hl-campo">
            <label htmlFor={`${id}-p`}>Elige tu calendario o página</label>
            <select id={`${id}-p`} value={pageUrl} onChange={(e) => setPageUrl(e.target.value)}>
              {agendas.length > 0 && (
                <optgroup label="Calendarios">
                  {agendas.map((x) => (
                    <option key={x.url} value={x.url}>{x.name}</option>
                  ))}
                </optgroup>
              )}
              {others.length > 0 && (
                <optgroup label="Páginas">
                  {others.map((x) => (
                    <option key={x.url} value={x.url}>{x.name}</option>
                  ))}
                </optgroup>
              )}
            </select>
            <p>{pageUrl.replace(/^https:\/\//, "")}</p>
          </div>
        )}
        {kind === "parte" && (
          <div className="hl-campo">
            <label htmlFor={`${id}-s`}>Al tocarlo, la página baja hasta</label>
            <select id={`${id}-s`} value={place} onChange={(e) => setPlace(e.target.value)}>
              {places.map((x) => (
                <option key={x.id} value={x.id}>{x.name}</option>
              ))}
            </select>
          </div>
        )}
        {kind === "link" && (
          <div className="hl-campo">
            <label htmlFor={`${id}-u`}>Pega el link</label>
            <input id={`${id}-u`} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={1200} />
            <p>También sirve un correo, o tel:+573001234567 para llamar.</p>
          </div>
        )}

        {together(link) && (
          <label className="hm-todas">
            <input type="checkbox" checked={everywhere} onChange={(e) => setEverywhere(e.target.checked)} /> Cambiar también los otros {link.same - 1} que llevan al mismo lugar
          </label>
        )}
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {link.changed && (
            <button type="button" className="pn-btn mr-auto" onClick={() => onPick(null, everywhere)}>
              Volver al original
            </button>
          )}
          <button type="button" className="pn-btn" onClick={() => ref.current?.close()}>
            Cancelar
          </button>
          <button type="submit" className="pn-btn pn-btn-lima">
            Guardar link
          </button>
        </div>
      </form>
    </dialog>
  );
}

/** Every place the buttons of the page go to, to check them and change them at once. */
export function HtmlLinksList({ links, places, targets, busy, onChange }: { links: HtmlLink[] | null; places: PagePlace[]; targets: LinkTargets | null; busy: boolean; onChange: (link: HtmlLink) => void }) {
  // The menu that goes to parts of the page and the buttons that do something in it work already: they are changed by touching them.
  const out = (links ?? []).filter((l) => l.now !== "button" && !/^#./.test(l.now));
  const groups = [...new Map(out.map((l) => [l.u === "#" ? `${l.u}${l.p}` : `${l.u}|${l.now}`, l])).values()].map((l) => ({
    link: l,
    names: [...new Set(out.filter((x) => (l.u === "#" ? x.p === l.p : x.u === l.u && x.now === l.now)).map((x) => x.label || "Icono"))],
    count: l.u === "#" ? 1 : out.filter((x) => x.u === l.u && x.now === l.now).length,
  }));
  if (links === null) return <p className="hm-nota">Buscando los botones de tu página…</p>;
  if (groups.length === 0) return <p className="hm-nota">Ningún botón sale de tu página. Toca uno para ponerle link.</p>;
  return (
    <ul className="hl-lista">
      {groups.map(({ link, names, count }) => {
        const to = goesTo(link.now, targets, places);
        return (
          <li key={`${link.u}${link.p}${link.now}`}>
            <button type="button" disabled={busy || !targets} onClick={() => onChange(count > 1 ? link : { ...link, same: 1 })} data-alerta={to.alert || undefined}>
              <Icon name={to.icon} size={18} />
              <span>
                <b>{to.text}</b>
                <small>{count > 1 ? `${count} botones: ${names.slice(0, 2).join(", ")}${names.length > 2 ? "…" : ""}` : names[0]}</small>
              </span>
              <Icon name="pencil" size={15} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
