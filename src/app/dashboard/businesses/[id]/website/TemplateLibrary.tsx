"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ComponentProps } from "react";
import { createBlankWebsite, createWebsiteFromSavedTemplate, createWebsiteFromTemplate, deleteSavedPageTemplate } from "@/lib/actions";
import type { TemplateCard } from "@/lib/websiteNicheTemplates";
import { DevicePreviewFrame } from "@/components/DevicePreviewFrame";
import { Icon } from "@/components/Icon";
import { EmptyState } from "@/app/dashboard/EmptyState";
import { PageHead } from "@/app/dashboard/PageHead";
import { AgendaDialog, WebsitePagesList } from "./WebsitePagesList";
import "./sitio.css";
import { ScaledPagePreview } from "@/components/ScaledPagePreview";
import { HtmlUploadDialog } from "./HtmlUploadDialog";

const PAGE = 10;
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

type Tone = "all" | "light" | "dark";

/** A page saved as a template ("Mis plantillas"; for the agency admin also "De clientes"). */
export type SavedTemplateCard = { id: string; name: string; createdAt: string; own: boolean; owner: string };

/**
 * "Sitio web": the account's pages first, with their visits, and the template library under them. "Ver" shows a template
 * in full; "Usar" creates the page at once, with no AI and no cost, and opens the builder to edit it. On a phone only the
 * pages show: the builder is for the computer.
 */
export function TemplateLibrary({
  businessId,
  cards,
  savedTemplates,
  isAdmin,
  needsWhatsapp,
  pagesList,
  summary,
}: {
  businessId: string;
  cards: TemplateCard[];
  savedTemplates: SavedTemplateCard[];
  isAdmin: boolean;
  needsWhatsapp: boolean;
  pagesList: ComponentProps<typeof WebsitePagesList>;
  /** "1.152 visitas · 154 clics a WhatsApp": every page together. */
  summary: string;
}) {
  const router = useRouter();
  const [niche, setNiche] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [tone, setTone] = useState<Tone>("all");
  const [page, setPage] = useState(0);
  const [big, setBig] = useState<TemplateCard | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [busy, setBusy] = useState<TemplateCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [whatsapp, setWhatsapp] = useState("");
  const [blankBusy, setBlankBusy] = useState(false);
  const [htmlOpen, setHtmlOpen] = useState(false);
  const [, startTransition] = useTransition();
  const newRef = useRef<HTMLDialogElement>(null);
  const agendaRef = useRef<HTMLDialogElement>(null);
  const [savedBusy, setSavedBusy] = useState<string | null>(null);
  const mine = savedTemplates.filter((t) => t.own);
  const others = savedTemplates.filter((t) => !t.own);

  const niches = useMemo(() => {
    const seen = new Map<string, { id: string; name: string; short: string; count: number }>();
    for (const c of cards) {
      const n = seen.get(c.nicheId) ?? { id: c.nicheId, name: c.nicheName, short: c.nicheShort, count: 0 };
      n.count++;
      seen.set(c.nicheId, n);
    }
    return [...seen.values()];
  }, [cards]);

  const shown = useMemo(() => {
    const q = plain(query.trim());
    return cards.filter((c) => {
      if (niche !== "all" && c.nicheId !== niche) return false;
      if (tone === "dark" && !c.dark) return false;
      if (tone === "light" && c.dark) return false;
      if (q && !plain(`${c.nicheName} ${c.name} ${c.heading} ${c.strategy} ${c.eyebrow}`).includes(q)) return false;
      return true;
    });
  }, [cards, niche, query, tone]);

  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const current = Math.min(page, pages - 1);
  const visible = shown.slice(current * PAGE, current * PAGE + PAGE);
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

  const chooseTemplate = () => {
    newRef.current?.close();
    document.getElementById("plantillas")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const bigIndex = big ? shown.findIndex((c) => c.id === big.id) : -1;

  return (
    <div className="pn-pagina">
      <PageHead title="Sitio web" sub={summary || undefined}>
        <button type="button" onClick={() => setHtmlOpen(true)} className="pn-btn max-md:!hidden">
          <Icon name="arrowUp" /> Subir HTML
        </button>
        <button type="button" onClick={() => newRef.current?.showModal()} className="pn-btn pn-btn-lima max-md:!hidden">
          <Icon name="plus" /> Crear página
        </button>
        <button type="button" onClick={() => agendaRef.current?.showModal()} className="pn-btn pn-btn-lima md:!hidden">
          <Icon name="plus" /> Agenda
        </button>
      </PageHead>

      <dialog ref={newRef} className="pn-dialogo sw-crear" aria-label="Crear página" onClick={(e) => e.target === e.currentTarget && newRef.current?.close()}>
        <h2>¿Qué quieres crear?</h2>
        <button type="button" onClick={chooseTemplate} className="pn-card pn-lima">
          <Icon name="sparkles" size={24} />
          <b>Con una plantilla</b>
          <span>Ya viene diseñada para tu tipo de negocio.</span>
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
      </dialog>
      <AgendaDialog businessId={businessId} dialogRef={agendaRef} />

      {pagesList.pages.length > 0 ? (
        <WebsitePagesList {...pagesList} />
      ) : (
        <EmptyState
          scene="sitio"
          title="Tu primera página"
          actions={
            <button type="button" onClick={chooseTemplate} className="pn-btn pn-btn-lima max-md:!hidden">
              Elegir una plantilla
            </button>
          }
        >
          <span className="max-md:hidden">Elige una plantilla para tu negocio, cámbiale los textos y publícala.</span>
          <span className="md:hidden">Para crear y editar páginas, entra desde un computador.</span>
        </EmptyState>
      )}

      <div id="plantillas" className="grid min-w-0 scroll-mt-6 gap-3 pt-2 max-md:hidden">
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

      {error && <p className="pn-card pn-coral">{error}</p>}

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h2 className="mr-auto text-2xl font-semibold tracking-tight">Empieza con una plantilla</h2>
        <label className="pn-busca">
          <Icon name="search" size={16} />
          <input
            id="template-search"
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Buscar plantilla"
            aria-label="Buscar plantilla"
          />
        </label>
        <div className="fl-seg" role="radiogroup" aria-label="Color de fondo">
          {([["all", "Todas"], ["light", "Claras"], ["dark", "Oscuras"]] as const).map(([key, text]) => (
            <button key={key} type="button" role="radio" aria-checked={tone === key} onClick={() => { setTone(key); setPage(0); }} className="fl-seg-item">
              {text}
            </button>
          ))}
        </div>
      </div>
      <nav aria-label="Tipos de negocio" className="sw-nichos">
        {[{ id: "all", label: "Todas" }, ...niches.map((n) => ({ id: n.id, label: n.short })), { id: "mine", label: `Mis plantillas${mine.length ? ` ${mine.length}` : ""}` }, ...(isAdmin ? [{ id: "others", label: `De clientes${others.length ? ` ${others.length}` : ""}` }] : [])].map((n) => (
          <button
            key={n.id}
            type="button"
            aria-current={niche === n.id}
            onClick={() => {
              setNiche(n.id);
              setPage(0);
            }}
          >
            {n.label}
          </button>
        ))}
      </nav>

      {niche === "mine" || niche === "others" ? (
        (niche === "mine" ? mine : others).length === 0 ? (
          <div className="pn-card py-8 text-center">
            <p className="pn-t">{niche === "mine" ? "Aún no tienes plantillas guardadas" : "Los clientes aún no guardan plantillas"}</p>
            {niche === "mine" && <p className="mt-1 text-ink-muted">Abre una página con tu código HTML y usa Ajustes, Guardar como plantilla.</p>}
          </div>
        ) : (
          <ul className="sw-plantillas">
            {(niche === "mine" ? mine : others).map((t) => (
              <li key={t.id} className="pn-card">
                <div className="sw-muestra">
                  <ScaledPagePreview src={`/dashboard/businesses/${businessId}/website/muestra?saved=${t.id}`} aspect={0.72} title={`Plantilla guardada: ${t.name}`} />
                </div>
                <div className="sw-plantilla-pie">
                  <b>{t.name}</b>
                  <small>{niche === "others" ? t.owner : "Mi plantilla"}</small>
                  {(t.own || isAdmin) && (
                    <button type="button" disabled={!!savedBusy} onClick={() => removeSaved(t)} className="pn-btn" data-chico="" data-solo="" aria-label={`Quitar ${t.name}`} title="Quitar">
                      <Icon name="trash" />
                    </button>
                  )}
                  <button type="button" disabled={!!savedBusy} onClick={() => openSaved(t)} className="pn-btn" data-chico="">
                    {savedBusy === t.id ? "Abriendo…" : "Usar"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : shown.length === 0 ? (
        <div className="pn-card py-8 text-center">
          <p className="pn-t">No encontramos plantillas con eso</p>
          <p className="mt-1 text-ink-muted">Prueba con otra palabra o cambia el filtro.</p>
        </div>
      ) : (
        <ul className="sw-plantillas">
          {visible.map((card) => (
            <li key={card.id} className="pn-card" title={card.strategy}>
              <button type="button" onClick={() => setBig(card)} className="sw-muestra" aria-label={`Ver ${card.nicheName}, ${card.name}`}>
                <ScaledPagePreview src={previewSrc(card.id)} aspect={0.72} title={`Plantilla: ${card.nicheName}, ${label(card)}`} />
                <span className="pn-btn sw-editar" data-tono="blanco">
                  Ver
                </span>
              </button>
              <div className="sw-plantilla-pie">
                <b>{card.name}</b>
                <small>{card.nicheShort}</small>
                <button type="button" onClick={() => publish(card)} className="pn-btn" data-chico="">
                  Usar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && niche !== "mine" && niche !== "others" && (
        <nav aria-label="Páginas de plantillas" className="flex items-center justify-center gap-3 pt-1">
          <button type="button" disabled={current === 0} aria-label="Anterior" onClick={() => { setPage(current - 1); document.getElementById("plantillas")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className="pn-btn" data-solo="">
            ‹
          </button>
          <p className="text-sm tabular-nums text-ink-muted">
            <strong className="text-ink">{current + 1}</strong> / {pages}
          </p>
          <button type="button" disabled={current >= pages - 1} aria-label="Siguiente" onClick={() => { setPage(current + 1); document.getElementById("plantillas")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className="pn-btn pn-btn-lima" data-solo="">
            ›
          </button>
        </nav>
      )}
      </div>

      {htmlOpen && <HtmlUploadDialog businessId={businessId} needsWhatsapp={needsWhatsapp} onClose={() => setHtmlOpen(false)} />}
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
