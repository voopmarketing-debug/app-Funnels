"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { createBlankWebsite, createWebsiteFromSavedTemplate, createWebsiteFromTemplate, deleteSavedPageTemplate, updateSavedPageTemplate } from "@/lib/actions";
import type { TemplateCard } from "@/lib/websiteNicheTemplates";
import { DevicePreviewFrame } from "@/components/DevicePreviewFrame";
import { Icon, type IconName } from "@/components/Icon";
import { EmptyState } from "@/app/dashboard/EmptyState";
import { MoreMenu } from "@/app/dashboard/MoreMenu";
import { PageHead } from "@/app/dashboard/PageHead";
import { AgendaDialog, PageCard, WebsitePagesList } from "./WebsitePagesList";
import { CoverOptions, type Covers } from "./covers";
import { Muro, type Pin } from "./Muro";
import "./sitio.css";
import { ScaledPagePreview } from "@/components/ScaledPagePreview";
import { FILES_EVENT, type FilesOver } from "@/components/FileDrop";
import { useWideScreen } from "@/components/useWideScreen";
import { HtmlUploadDialog } from "./HtmlUploadDialog";

/** How tall the picture of a template shows (height / width), so the wall is uneven. Its image is a page of 1 x 2. */
const TALL = [1.5, 0.78, 1.9, 1.12, 0.78, 1.6, 1.25];
/** The soft color of each chip, in the tone of its kind of business (lib/nicheTemplates/skins.ts). */
const CHIP: Record<string, string> = {
  tiendas: "#ffd9a8",
  embudos: "#cdbdf7",
  contadores: "#b9e6dc",
  esteticas: "#f8cfe0",
  odontologos: "#bfe3f6",
  abogados: "#ecd6a8",
  psicologos: "#cbe5d5",
  veterinarias: "#fcd5ac",
  gimnasios: "#d3f58a",
  inmobiliarias: "#c6d3fb",
};
const pictureOf = (id: string) => `/plantillas/${id}.webp`;
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

type Tone = "all" | "light" | "dark";

/**
 * A page saved as a template ("Mis plantillas"; for the agency admin also "De clientes"). `auto`: it follows one of the
 * agency's pages by itself. `shared`: every account sees it.
 */
export type SavedTemplateCard = { id: string; name: string; createdAt: string; own: boolean; owner: string; niche: string | null; shared: boolean; auto: boolean; canShare: boolean };

/**
 * "Sitio web": a wall of pictures. A search box, the kinds of business as chips, and then the account's pages followed by
 * every template. Pressing a template shows it in full; "Usar" creates the page at once, with no AI and no cost, and opens
 * the builder. On a phone only the account's pages show: the builder is for the computer.
 */
export function TemplateLibrary({
  businessId,
  cards,
  savedTemplates,
  isAdmin,
  needsWhatsapp,
  pagesList,
  summary,
  covers,
}: {
  businessId: string;
  cards: TemplateCard[];
  savedTemplates: SavedTemplateCard[];
  isAdmin: boolean;
  needsWhatsapp: boolean;
  pagesList: Omit<ComponentProps<typeof WebsitePagesList>, "covers">;
  /** "1.152 visitas · 154 clics a WhatsApp": every page together. */
  summary: string;
  covers: Covers;
}) {
  const router = useRouter();
  // The wall is for the computer: on a phone it is not even there, hidden or not.
  const wide = useWideScreen();
  const [niche, setNiche] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [tone, setTone] = useState<Tone>("all");
  const [big, setBig] = useState<TemplateCard | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [busy, setBusy] = useState<TemplateCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [whatsapp, setWhatsapp] = useState("");
  const [blankBusy, setBlankBusy] = useState(false);
  const [htmlOpen, setHtmlOpen] = useState(false);
  // An .html dragged anywhere on this screen opens "Subir mi HTML" with it.
  const [htmlFile, setHtmlFile] = useState<File | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = pageRef.current;
    const onFiles = (e: Event) => {
      const { phase, files } = (e as CustomEvent<FilesOver>).detail;
      if (phase !== "drop" || !files[0]) return;
      setHtmlFile(files[0]);
      setHtmlOpen(true);
    };
    el?.addEventListener(FILES_EVENT, onFiles);
    return () => el?.removeEventListener(FILES_EVENT, onFiles);
  }, []);
  const [, startTransition] = useTransition();
  const newRef = useRef<HTMLDialogElement>(null);
  const agendaRef = useRef<HTMLDialogElement>(null);
  const [savedBusy, setSavedBusy] = useState<string | null>(null);
  const mine = savedTemplates.filter((t) => t.own);
  const others = savedTemplates.filter((t) => !t.own && !t.shared);

  // The kinds of business take turns, each starting at a different template, so neighbours never look alike. The ones with
  // a picture of their own go first.
  const ordered = useMemo(() => {
    const groups = new Map<string, TemplateCard[]>();
    for (const c of cards) groups.set(c.nicheId, [...(groups.get(c.nicheId) ?? []), c]);
    const lists = [...groups.values()];
    const out: TemplateCard[] = [];
    for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) lists.forEach((l, j) => i < l.length && out.push(l[(i + j * 5) % l.length]));
    const own = (c: TemplateCard) => Number(!!covers[`template:${c.id}`]);
    return out.sort((a, b) => own(b) - own(a));
  }, [cards, covers]);

  const niches = useMemo(() => {
    const seen = new Map<string, { id: string; name: string; short: string; count: number }>();
    for (const c of cards) {
      const n = seen.get(c.nicheId) ?? { id: c.nicheId, name: c.nicheName, short: c.nicheId === "tiendas" ? "Tiendas" : c.nicheShort, count: 0 };
      n.count++;
      seen.set(c.nicheId, n);
    }
    return [...seen.values()];
  }, [cards]);

  const shown = useMemo(() => {
    const q = plain(query.trim());
    return ordered.filter((c) => {
      if (niche !== "all" && c.nicheId !== niche) return false;
      if (tone === "dark" && !c.dark) return false;
      if (tone === "light" && c.dark) return false;
      if (q && !plain(`${c.nicheName} ${c.name} ${c.heading} ${c.strategy} ${c.eyebrow}`).includes(q)) return false;
      return true;
    });
  }, [ordered, niche, query, tone]);

  const digits = whatsapp.replace(/\D/g, "");
  const whatsappMissing = needsWhatsapp && (digits.length < 8 || digits.length > 15);
  const previewSrc = (id: string) => `/dashboard/businesses/${businessId}/website/muestra?template=${id}`;
  const label = (c: TemplateCard) => `${c.number} · ${c.name}`;

  useEffect(() => {
    if (!big) return;
    const idx = shown.findIndex((c) => c.id === big.id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBig(null);
      if (e.key === "ArrowRight" && idx >= 0 && shown[idx + 1]) setBig(shown[idx + 1]);
      if (e.key === "ArrowLeft" && idx > 0) setBig(shown[idx - 1]);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [big, shown]);

  function publish(card: TemplateCard) {
    if (busy) return;
    if (whatsappMissing) {
      setBig(null);
      setError("Escribe tu WhatsApp para que los botones de la página te lleven a él.");
      document.getElementById("template-whatsapp")?.focus();
      document.getElementById("template-whatsapp")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setError(null);
    setBusy(card);
    startTransition(async () => {
      try {
        const result = await createWebsiteFromTemplate(businessId, { templateId: card.id, whatsappNumber: needsWhatsapp ? whatsapp : undefined });
        if (!result.ok) throw new Error(result.error);
        router.push(`/dashboard/businesses/${businessId}/website/${result.id}`);
      } catch (err) {
        setBusy(null);
        setBig(null);
        setError(err instanceof Error ? err.message : "No se pudo crear la página");
      }
    });
  }

  function openSaved(t: SavedTemplateCard) {
    if (busy || blankBusy || savedBusy) return;
    if (whatsappMissing) {
      setError("Escribe tu WhatsApp para que los botones de la página te lleven a él.");
      document.getElementById("template-whatsapp")?.focus();
      return;
    }
    setError(null);
    setSavedBusy(t.id);
    startTransition(async () => {
      const result = await createWebsiteFromSavedTemplate(businessId, t.id, { whatsappNumber: needsWhatsapp ? whatsapp : undefined });
      if (!result.ok) {
        setSavedBusy(null);
        setError(result.error);
        return;
      }
      router.push(`/dashboard/businesses/${businessId}/website/${result.id}`);
    });
  }

  function removeSaved(t: SavedTemplateCard) {
    if (savedBusy || !window.confirm(`¿Quitar la plantilla "${t.name}"?`)) return;
    setSavedBusy(t.id);
    startTransition(async () => {
      const result = await deleteSavedPageTemplate(businessId, t.id);
      setSavedBusy(null);
      if (!result.ok) setError(result.error);
      else router.refresh();
    });
  }

  function fileSaved(t: SavedTemplateCard, patch: { niche?: string | null; shared?: boolean }) {
    setError(null);
    startTransition(async () => {
      const result = await updateSavedPageTemplate(businessId, t.id, patch);
      if (!result.ok) setError(result.error);
      else router.refresh();
    });
  }

  function createBlank() {
    if (busy || blankBusy) return;
    if (whatsappMissing) {
      setError("Escribe tu WhatsApp para que los botones de la página te lleven a él.");
      document.getElementById("template-whatsapp")?.focus();
      document.getElementById("template-whatsapp")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setError(null);
    setBlankBusy(true);
    startTransition(async () => {
      try {
        const result = await createBlankWebsite(businessId, { whatsappNumber: needsWhatsapp ? whatsapp : undefined });
        if (!result.ok) throw new Error(result.error);
        router.push(`/dashboard/businesses/${businessId}/website/${result.id}`);
      } catch (err) {
        setBlankBusy(false);
        setError(err instanceof Error ? err.message : "No se pudo crear la página");
      }
    });
  }

  if (blankBusy || busy) {
    return (
      <div className="pn-pagina">
        <EmptyState scene="sitio" title={blankBusy ? "Creando tu página en blanco" : "Preparando tu página"}>
          Un momento: la abrimos para que la edites y la publiques cuando quieras.
        </EmptyState>
      </div>
    );
  }

  const chooseTemplate = (kind = "all") => {
    newRef.current?.close();
    setNiche(kind);
    document.getElementById("template-search")?.focus();
  };
  const bigIndex = big ? shown.findIndex((c) => c.id === big.id) : -1;
  const q = plain(query.trim());
  const nicheName = new Map(niches.map((n) => [n.id, n.short]));
  // In a niche, the account's own and the ones the agency shows. In "Todo" a page is already there as a page.
  const inNiche = tone !== "all" ? [] : savedTemplates.filter((t) => (t.own || t.shared) && (niche === "all" ? !(t.own && t.auto) : t.niche === niche));
  const saved = (niche === "others" ? others : niche === "mine" ? mine : inNiche).filter((t) => !q || plain(`${t.name} ${t.owner} ${nicheName.get(t.niche ?? "") ?? ""}`).includes(q));
  const isLibrary = niche !== "pages" && niche !== "mine" && niche !== "others";

  const pins: Pin[] = [];
  if (niche === "all" && tone === "all") {
    const pages = pagesList.pages.filter((p) => !q || plain(`${p.name} ${p.slug} ${p.templateLabel ?? ""}`).includes(q));
    for (const p of q ? pages : pages.slice(0, 5)) {
      const cover = covers[`page:${p.id}`];
      pins.push({ key: p.id, height: (cover?.ratio ?? 1) + 0.38, node: <PageCard businessId={businessId} page={p} publicUrl={`${pagesList.publicUrlBase}/${p.slug}`} cover={cover} /> });
    }
  }
  // The ones made by hand go before the ready-made ones.
  if (niche !== "pages")
    for (const t of saved) {
      const cover = covers[`saved:${t.id}`];
      pins.push({
        key: t.id,
        height: (cover?.ratio ?? 1.3) + 0.28,
        node: (
          <div className="sw-pin" data-zona-archivos="Suelta para ponerla de portada">
            <div className="sw-foto" style={{ aspectRatio: 1 / (cover?.ratio ?? 1.3) }}>
              {cover ? (
                // eslint-disable-next-line @next/next/no-img-element -- uploaded to Vercel Blob, no next/image remote config
                <img src={cover.url} alt="" loading="lazy" />
              ) : (
                <ScaledPagePreview src={`/dashboard/businesses/${businessId}/website/muestra?saved=${t.id}`} aspect={1.3} title={`Plantilla guardada: ${t.name}`} />
              )}
              <button type="button" className="sw-abrir" disabled={!!savedBusy} onClick={() => openSaved(t)} aria-label={`Usar ${t.name}`} />
              <button type="button" className="sw-usar" disabled={!!savedBusy} onClick={() => openSaved(t)}>
                {savedBusy === t.id ? "Abriendo…" : "Usar"}
              </button>
            </div>
            <PinFoot title={t.name} sub={niche === "others" ? t.owner : !t.own ? (nicheName.get(t.niche ?? "") ?? "Plantilla") : t.shared ? "La ven tus clientes" : niche === "mine" ? (nicheName.get(t.niche ?? "") ?? "Sin nicho") : "Solo la ves tú"}>
              <button type="button" className="pn-op" data-cierra="" onClick={() => openSaved(t)}>
                <Icon name="plus" /> Usar esta plantilla
              </button>
              {t.own && (
                <label className="pn-op">
                  <Icon name="briefcase" /> Nicho
                  <select value={t.niche ?? ""} onChange={(e) => fileSaved(t, { niche: e.target.value || null })} className="ml-auto max-w-36 rounded-lg bg-surface-2 px-2 py-1 text-sm text-ink">
                    <option value="">Sin nicho</option>
                    {niches
                      .filter((n) => n.id !== "embudos" && n.id !== "tiendas")
                      .map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.short}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {t.canShare && (
                <button type="button" className="pn-op" data-cierra="" onClick={() => fileSaved(t, { shared: !t.shared })}>
                  <Icon name={t.shared ? "eyeOff" : "eye"} /> {t.shared ? "Dejar de mostrarla a mis clientes" : "Mostrarla a mis clientes"}
                </button>
              )}
              {(t.own || isAdmin) && (
                <>
                  <CoverOptions businessId={businessId} coverKey={`saved:${t.id}`} custom={!!cover} onError={setError} />
                  <button type="button" className="pn-op" data-tono="coral" data-cierra="" onClick={() => removeSaved(t)}>
                    <Icon name="trash" /> Quitar
                  </button>
                </>
              )}
            </PinFoot>
          </div>
        ),
      });
    }

  if (isLibrary)
    shown.forEach((card, i) => {
      const cover = covers[`template:${card.id}`];
      const ratio = cover?.ratio ?? TALL[i % TALL.length];
      pins.push({
        key: card.id,
        height: ratio + 0.28,
        node: (
          <div className="sw-pin" title={card.strategy} data-zona-archivos="Suelta para ponerla de portada">
            <div className="sw-foto" style={{ aspectRatio: 1 / ratio, background: card.colors.bg }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- already at the size of a pin */}
              <img src={cover?.url ?? pictureOf(card.id)} alt="" loading="lazy" decoding="async" data-larga={cover ? undefined : ""} />
              <button type="button" className="sw-abrir" onClick={() => setBig(card)} aria-label={`Ver ${card.nicheName}, ${card.name}`} />
              <button type="button" className="sw-usar" onClick={() => publish(card)}>
                Usar
              </button>
            </div>
            <PinFoot title={card.name} sub={card.nicheShort}>
              <button type="button" className="pn-op" data-cierra="" onClick={() => setBig(card)}>
                <Icon name="eye" /> Ver completa
              </button>
              <button type="button" className="pn-op" data-cierra="" onClick={() => publish(card)}>
                <Icon name="plus" /> Usar esta plantilla
              </button>
              {isAdmin && <CoverOptions businessId={businessId} coverKey={`template:${card.id}`} custom={!!cover} onError={setError} />}
            </PinFoot>
          </div>
        ),
      });
    });
  const chips: { id: string; label: string; color: string; picture?: string; icon?: IconName }[] = [
    { id: "all", label: "Todo", color: "#e4e7e0" },
    ...(pagesList.pages.length ? [{ id: "pages", label: `Tus páginas ${pagesList.pages.length}`, color: "#b5ff2b", icon: "briefcase" as const }] : []),
    ...niches.map((n) => {
      const first = ordered.find((c) => c.nicheId === n.id)!;
      return { id: n.id, label: n.short, color: CHIP[n.id] ?? "#e4e7e0", picture: covers[`template:${first.id}`]?.url ?? pictureOf(first.id) };
    }),
    { id: "mine", label: `Mis plantillas${mine.length ? ` ${mine.length}` : ""}`, color: "#ffffff", icon: "star" },
    ...(isAdmin ? [{ id: "others", label: `De clientes${others.length ? ` ${others.length}` : ""}`, color: "#ffffff", icon: "person" as const }] : []),
  ];

  const newAgenda = (
    <button type="button" onClick={() => agendaRef.current?.showModal()} className="pn-btn pn-btn-lima">
      <Icon name="plus" /> Agenda
    </button>
  );

  return (
    <div ref={pageRef} className="pn-pagina" data-zona-evento=".html,.htm,text/html" data-texto="Suelta tu .html para crear una página">
      <dialog ref={newRef} className="pn-dialogo sw-crear" aria-label="Crear página" onClick={(e) => e.target === e.currentTarget && newRef.current?.close()}>
        <h2>¿Qué quieres crear?</h2>
        <button type="button" onClick={() => chooseTemplate()} className="pn-card pn-lima">
          <Icon name="sparkles" size={24} />
          <b>Con una plantilla</b>
          <span>Ya viene diseñada para tu tipo de negocio.</span>
        </button>
        <button type="button" onClick={() => chooseTemplate("tiendas")} className="pn-card pn-gris">
          <Icon name="bag" size={24} />
          <b>Una tienda en línea</b>
          <span>Con carrito, pago y pedidos.</span>
        </button>
        <button
          type="button"
          onClick={() => {
            newRef.current?.close();
            agendaRef.current?.showModal();
          }}
          className="pn-card pn-gris"
        >
          <Icon name="calendar" size={24} />
          <b>Una agenda de citas</b>
          <span>Tus clientes eligen día y hora.</span>
        </button>
        <button
          type="button"
          onClick={() => {
            newRef.current?.close();
            createBlank();
          }}
          className="pn-card pn-blanco"
        >
          <Icon name="pencil" size={24} />
          <b>En blanco</b>
          <span>Agregas los bloques tú.</span>
        </button>
        <button
          type="button"
          onClick={() => {
            newRef.current?.close();
            setHtmlOpen(true);
          }}
          className="pn-card pn-blanco"
        >
          <Icon name="arrowUp" size={24} />
          <b>Subir mi HTML</b>
          <span>Traes una página que ya tienes.</span>
        </button>
      </dialog>
      <AgendaDialog businessId={businessId} dialogRef={agendaRef} />

      <div className="grid min-w-0 gap-3 md:hidden">
        <PageHead title="Sitio web" sub={summary || undefined}>
          {newAgenda}
        </PageHead>
        {pagesList.pages.length > 0 ? (
          <WebsitePagesList {...pagesList} covers={covers} />
        ) : (
          <EmptyState scene="sitio" title="Tu primera página">
            Para crear y editar páginas, entra desde un computador.
          </EmptyState>
        )}
      </div>

      {wide && (
      <div className="grid min-w-0 gap-4 max-md:hidden">
      <h1 className="sr-only">Sitio web</h1>
      <div className="sw-barra">
        <div className="sw-buscador">
          <Icon name="search" size={20} />
          <input id="template-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Busca una página o una plantilla" aria-label="Buscar página o plantilla" />
          {query && (
            <button type="button" className="sw-borrar" onClick={() => setQuery("")} aria-label="Borrar la búsqueda">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
          <select value={tone} onChange={(e) => setTone(e.target.value as Tone)} aria-label="Color de las plantillas">
            <option value="all">Todas las plantillas</option>
            <option value="light">Plantillas claras</option>
            <option value="dark">Plantillas oscuras</option>
          </select>
        </div>
        <button type="button" onClick={() => newRef.current?.showModal()} className="pn-btn pn-btn-lima sw-nueva">
          <Icon name="plus" /> Crear página
        </button>
      </div>
      <Categories>
        {chips.map((c) => (
          <button key={c.id} type="button" className="sw-chip" aria-current={niche === c.id} onClick={() => setNiche(c.id)} style={{ background: c.color }}>
            {c.picture && <span style={{ backgroundImage: `url("${c.picture}")` }} />}
            {c.icon && (
              <span>
                <Icon name={c.icon} size={22} />
              </span>
            )}
            <b>{c.label}</b>
          </button>
        ))}
      </Categories>
      {needsWhatsapp && (
        <label className="pn-card block max-w-xl space-y-1.5">
          <span className="pn-t block">¿A qué WhatsApp te van a escribir tus clientes?</span>
          <input
            id="template-whatsapp"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="+57 300 123 4567"
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-base text-ink outline-none focus:border-accent"
          />
          <span className="block text-sm text-ink-muted">Todos los botones de tu página llevan a este número. Lo guardamos en tu perfil.</span>
        </label>
      )}

      {error && (
        <p role="alert" className="pn-card pn-coral sw-aviso">
          {error}
        </p>
      )}

      {niche === "pages" ? (
        <>
          {summary && <p className="text-lg text-ink-muted">{summary}</p>}
          <WebsitePagesList {...pagesList} pages={q ? pagesList.pages.filter((p) => plain(`${p.name} ${p.slug} ${p.templateLabel ?? ""}`).includes(q)) : pagesList.pages} covers={covers} search={false} />
        </>
      ) : pins.length > 0 ? (
        <Muro key={niche} pins={pins} label="Páginas y plantillas" />
      ) : (
        <EmptyState scene="sitio" title={niche === "mine" && !q ? "Aún no tienes plantillas guardadas" : niche === "others" && !q ? "Los clientes aún no guardan plantillas" : "No encontramos nada con eso"}>
          {niche === "mine" && !q ? "Abre una página con tu código HTML y usa Ajustes, Guardar como plantilla." : niche === "others" && !q ? undefined : "Prueba con otra palabra o elige otra categoría."}
        </EmptyState>
      )}
      </div>
      )}

      {htmlOpen && <HtmlUploadDialog businessId={businessId} publicUrlBase={pagesList.publicUrlBase} needsWhatsapp={needsWhatsapp} initialFile={htmlFile} onClose={() => { setHtmlOpen(false); setHtmlFile(null); }} />}
      {big && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/70 p-3 backdrop-blur-sm md:p-6" role="dialog" aria-modal="true" aria-label={`Vista previa: ${big.nicheName}, ${label(big)}`}>
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 pb-3">
            <div className="fl-seg">
              {(["desktop", "mobile"] as const).map((d) => (
                <button key={d} type="button" onClick={() => setDevice(d)} aria-pressed={device === d} className="fl-seg-item">
                  {d === "desktop" ? "Computador" : "Celular"}
                </button>
              ))}
            </div>
            <div className="flex min-w-0 flex-1 items-center justify-center gap-2 text-sm font-semibold text-white">
              <button type="button" aria-label="Plantilla anterior" disabled={bigIndex <= 0} onClick={() => setBig(shown[bigIndex - 1])} className="pn-btn" data-chico="" data-solo="">
                ‹
              </button>
              <span className="min-w-0 truncate">
                {big.nicheName} · {label(big)}
              </span>
              <button type="button" aria-label="Plantilla siguiente" disabled={bigIndex < 0 || bigIndex >= shown.length - 1} onClick={() => setBig(shown[bigIndex + 1])} className="pn-btn" data-chico="" data-solo="">
                ›
              </button>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setBig(null)} className="pn-btn" data-tono="blanco">
                Cerrar
              </button>
              <button type="button" onClick={() => publish(big)} className="pn-btn pn-btn-lima">
                Usar
              </button>
            </div>
          </div>
          <div className={`mx-auto min-h-0 w-full flex-1 overflow-hidden rounded-3xl bg-white ${device === "mobile" ? "max-w-[390px]" : "max-w-6xl"}`}>
            <DevicePreviewFrame key={big.id} src={previewSrc(big.id)} device={device} />
          </div>
        </div>
      )}
    </div>
  );
}

function PinFoot({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="sw-pie">
      <div>
        <h3 title={title}>{title}</h3>
        <small>{sub}</small>
      </div>
      <MoreMenu label={`Opciones de ${title}`} small>
        {children}
      </MoreMenu>
    </div>
  );
}

/** The row of chips. When it does not fit, an arrow slides it: not everyone has a wheel that goes sideways. */
function Categories({ children }: { children: ReactNode }) {
  const row = useRef<HTMLElement>(null);
  const [more, setMore] = useState(false);
  const check = () => {
    const el = row.current;
    if (el) setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="sw-categorias">
      <nav ref={row} aria-label="Categorías" className="sw-chips" onScroll={check}>
        {children}
      </nav>
      {more && (
        <button type="button" className="sw-mas" aria-label="Ver más categorías" onClick={() => row.current?.scrollBy({ left: row.current.clientWidth * 0.7, behavior: "smooth" })}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </button>
      )}
    </div>
  );
}
