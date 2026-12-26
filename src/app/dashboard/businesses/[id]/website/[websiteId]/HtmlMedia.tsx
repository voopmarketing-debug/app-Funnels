"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/Icon";
import { listWebsiteImagesV2 } from "@/lib/actions";
import { SITE_IMAGE_TYPES, SITE_MEDIA_TYPES, isClip } from "@/lib/siteMedia";
import type { MediaSwap } from "@/lib/websiteContentV2";
import { readLink, type HtmlLink } from "./HtmlLinks";
import { uploadSiteFile } from "./siteUpload";
import "./html.css";

/** A picture, clip or background of the owner's HTML, as the frame tells it. */
export type HtmlPic = { section: number; k: MediaSwap["k"]; u: string; p: string; now: string; changed: boolean; same: number; /** The link the picture is in. */ link?: HtmlLink | null };

const WORD: Record<MediaSwap["k"], string> = { img: "imagen", video: "video", bg: "fondo", before: "fondo", after: "fondo" };

/** Checks what the frame sent (its code is the owner's, not ours). */
export function readPic(raw: unknown, section: number): HtmlPic | null {
  const m = raw as Partial<HtmlPic> | null;
  if (!m || typeof m !== "object" || typeof m.u !== "string" || typeof m.p !== "string" || typeof m.now !== "string" || !m.k || !(m.k in WORD) || !m.u || m.u.length > 1500 || m.p.length > 600) return null;
  return { section, k: m.k, u: m.u, p: m.p, now: /^(https?:|data:image\/)/i.test(m.now) ? m.now : "", changed: !!m.changed, same: typeof m.same === "number" ? m.same : 1, link: m.link ? readLink(m.link, section) : null };
}

export function Thumb({ url, alt = "" }: { url: string; alt?: string }) {
  if (!url) return <Icon name="camera" />;
  return isClip(url) ? (
    <video src={url} muted playsInline preload="metadata" aria-label={alt || undefined} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- any address the owner's page uses
    <img src={url} alt={alt} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
  );
}

/** "Cambiar imagen": upload one (or drag it here), pick one of the business's, or go back to the one in the code. */
export function MediaPicker({ businessId, pic, onLink, onPick, onClose }: { businessId: string; pic: HtmlPic; onLink: (link: HtmlLink) => void; onPick: (url: string | null, everywhere: boolean) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [photos, setPhotos] = useState<{ url: string; label: string }[] | null>(null);
  const [everywhere, setEverywhere] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Gradients drawn before or after an element cannot hold a clip.
  const takesVideo = pic.k === "img" || pic.k === "video" || pic.k === "bg";
  const onlyVideo = pic.k === "video";

  useEffect(() => {
    ref.current?.showModal();
    if (onlyVideo) return;
    let alive = true;
    listWebsiteImagesV2(businessId)
      .then((list) => alive && setPhotos(list))
      .catch(() => alive && setPhotos([]));
    return () => {
      alive = false;
    };
  }, [businessId, onlyVideo]);

  async function send(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (onlyVideo && !file.type.startsWith("video/")) return setError("Aquí va un video (MP4, WebM o MOV).");
    setPercent(0);
    const res = await uploadSiteFile(businessId, file, { video: takesVideo, onProgress: setPercent });
    setPercent(null);
    if (res.ok) onPick(res.url, everywhere);
    else setError(res.error);
  }

  const accept = onlyVideo ? "video/mp4,video/webm,video/quicktime" : (takesVideo ? SITE_MEDIA_TYPES : SITE_IMAGE_TYPES).join(",");
  return (
    <dialog ref={ref} className="pn-dialogo hm-elegir" aria-labelledby="hm-t" onClose={onClose} onClick={(e) => e.target === e.currentTarget && ref.current?.close()}>
      <h2 id="hm-t">Cambiar {WORD[pic.k]}</h2>
      <div className="hm-actual">
        <span className="hm-mini">
          <Thumb url={pic.now} />
        </span>
        <label className="hm-subir" data-ocupado={percent !== null || undefined}>
          <input type="file" accept={accept} className="sr-only" disabled={percent !== null} onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            void send(f);
          }} />
          <Icon name={onlyVideo ? "video" : "camera"} size={22} />
          <b>{percent !== null ? `Subiendo… ${percent}%` : onlyVideo ? "Sube tu video" : takesVideo ? "Sube una foto o un video corto" : "Sube una foto"}</b>
          <small>{percent !== null ? "No cierres esta ventana." : `Tócalo o arrastra el archivo aquí.${takesVideo ? " Video de hasta 25 MB, sin sonido." : ""}`}</small>
        </label>
      </div>
      {pic.same > 1 && (
        <label className="hm-todas">
          <input type="checkbox" checked={everywhere} onChange={(e) => setEverywhere(e.target.checked)} /> Cambiarla en los {pic.same} lugares donde sale
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      {!onlyVideo && photos && photos.length > 0 && (
        <>
          <p className="hm-sub">O usa una de tus fotos</p>
          <ul className="hm-fotos">
            {photos.map((f) => (
              <li key={f.url}>
                <button type="button" title={f.label} aria-label={`Usar ${f.label}`} disabled={percent !== null} onClick={() => onPick(f.url, everywhere)}>
                  <Thumb url={f.url} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {pic.link && !pic.link.sends && (
        <button type="button" className="pn-btn justify-self-start" disabled={percent !== null} onClick={() => pic.link && onLink(pic.link)}>
          <Icon name="link" /> Cambiar a dónde lleva
        </button>
      )}
      <div className="flex justify-end gap-2">
        {pic.changed && (
          <button type="button" className="pn-btn mr-auto" disabled={percent !== null} onClick={() => onPick(null, everywhere)}>
            Volver a la original
          </button>
        )}
        <button type="button" className="pn-btn" onClick={() => ref.current?.close()}>
          Cancelar
        </button>
      </div>
    </dialog>
  );
}

const LESS = "(prefers-reduced-motion: reduce)";
const watchMotion = (tell: () => void) => {
  const q = window.matchMedia(LESS);
  q.addEventListener("change", tell);
  return () => q.removeEventListener("change", tell);
};

/** The left panel of a page that is only the owner's HTML: what can really be done with it, instead of blocks that do not apply. */
export function HtmlPagePanel({ businessId, pics, live, busy, motion, onMotion, onLive, onCode, onChange, children }: { /** The list of buttons. */ children: React.ReactNode; businessId: string; motion: boolean; onMotion: (on: boolean) => void; pics: HtmlPic[] | null; live: boolean; busy: boolean; onLive: (live: boolean) => void; onCode: () => void; onChange: (pic: HtmlPic) => void }) {
  const still = useSyncExternalStore(watchMotion, () => window.matchMedia(LESS).matches, () => false);
  const [clip, setClip] = useState<{ url?: string; percent?: number; error?: string; copied?: boolean } | null>(null);
  const code = clip?.url ? `<video src="${clip.url}" autoplay muted loop playsinline style="width:100%;border-radius:16px"></video>` : "";
  // One tile per picture: the same one can be in several places.
  const tiles = [...new Map((pics ?? []).map((p) => [`${p.k}|${p.u}|${p.now}`, p])).values()].map((p) => ({ ...p, same: (pics ?? []).filter((x) => x.k === p.k && x.u === p.u).length }));

  async function add(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("video/")) return setClip({ error: "Aquí va un video (MP4, WebM o MOV)." });
    setClip({ percent: 0 });
    const res = await uploadSiteFile(businessId, file, { onProgress: (percent) => setClip({ percent }) });
    setClip(res.ok ? { url: res.url } : { error: res.error });
  }

  return (
    <div className="hm-panel">
      <section className="pn-card pn-lima hm-guia">
        <h3>{live ? "Estás probando tu página" : "Toca lo que quieras cambiar"}</h3>
        <p>{live ? "Los botones, pestañas y menús funcionan como los verá tu cliente." : "Toca un texto para escribir, un botón para poner su link, o una foto, un video o un fondo para cambiarlo."}</p>
        <button type="button" className="pn-btn pn-btn-lima" onClick={() => onLive(!live)}>
          {live ? "Volver a editar" : "Probar la página"}
        </button>
      </section>

      <section className={`hm-mov ${still && !motion ? "pn-coral" : ""}`}>
        <div>
          <h3>{still && !motion ? "Tu equipo tiene apagadas las animaciones" : "Animaciones para todos"}</h3>
          <p>
            {still && !motion
              ? "Aquí las ves, pero en la página publicada tú y quien tenga «Reducir movimiento» la verán quieta. Enciéndelas para todos."
              : "Se mueven también para quien tiene «Reducir movimiento» en su equipo."}
          </p>
        </div>
        <button type="button" role="switch" aria-checked={motion} aria-label="Animaciones para todos" disabled={busy} onClick={() => onMotion(!motion)} className="pn-switch">
          <i />
        </button>
      </section>

      <button type="button" className="hm-codigo" onClick={onCode} disabled={busy}>
        <span className="font-mono">{"</>"}</span>
        <span>
          <b>Código de la página</b>
          <small>Edítalo o cambia el archivo .html</small>
        </span>
      </button>

      <section>
        <h3 className="hm-h">A dónde llevan tus botones</h3>
        {live ? <p className="hm-nota">Vuelve a editar para cambiarlos.</p> : children}
      </section>

      <section>
        <h3 className="hm-h">Fotos, videos y fondos {tiles.length > 0 && <span>{tiles.length}</span>}</h3>
        {live ? (
          <p className="hm-nota">Vuelve a editar para cambiarlos.</p>
        ) : pics === null ? (
          <p className="hm-nota">Buscando las fotos de tu página…</p>
        ) : tiles.length === 0 ? (
          <p className="hm-nota">Tu página no tiene fotos ni videos.</p>
        ) : (
          <ul className="hm-lista">
            {tiles.map((p) => (
              <li key={`${p.k}|${p.u}|${p.now}`}>
                <button type="button" disabled={busy} onClick={() => onChange(p)} aria-label={`Cambiar ${WORD[p.k]}`}>
                  <Thumb url={p.now} />
                  <span>{p.changed ? "Cambiada" : p.k === "video" ? "Video" : p.k === "img" ? "Foto" : "Fondo"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section data-zona-archivos="Suelta aquí tu video">
        <h3 className="hm-h">Agregar un video corto</h3>
        {clip?.url ? (
          <div className="hm-clip">
            <Thumb url={clip.url} alt="Tu video" />
            <p>Copia este código y pégalo en el código de tu página, donde quieras que salga.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="pn-btn pn-btn-lima" data-chico="" onClick={async () => {
                await navigator.clipboard.writeText(code).catch(() => undefined);
                setClip((c) => c && { ...c, copied: true });
              }}>
                {clip.copied ? "Copiado" : "Copiar código"}
              </button>
              <button type="button" className="pn-btn" data-chico="" onClick={() => setClip(null)}>
                Subir otro
              </button>
            </div>
          </div>
        ) : (
          <label className="hm-subir" data-ocupado={clip?.percent !== undefined || undefined}>
            <input type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" disabled={clip?.percent !== undefined} onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              void add(f);
            }} />
            <Icon name="video" size={22} />
            <b>{clip?.percent !== undefined ? `Subiendo… ${clip.percent}%` : "Sube tu video"}</b>
            <small>{clip?.error ?? "MP4 de hasta 25 MB. Se repite solo y sin sonido."}</small>
          </label>
        )}
      </section>
    </div>
  );
}
