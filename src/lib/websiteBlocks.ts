import { BUTTON_LINK, ExtraSchema, FIELD_COLOR_KEY, FIELD_COLOR_VALUE, HTML_MAX_CHARS, MAX_EXTRAS, incompleteHtmlReason, SECTION_LABELS, WebsiteContentV2Schema, type Section, type SectionType, type WebsiteContentV2, MediaSwapSchema, LinkSwapSchema, MAX_SWAPS, type MediaSwap } from "@/lib/websiteContentV2";
import { mergeLook, type LookPatch } from "@/lib/websiteLook";
import { cellsFor } from "@/lib/websiteStructures";
import { replaceEditableText, styleEditableText } from "@/lib/htmlText";
import { z } from "zod";

// The builder's block operations: add a block from the library, duplicate,
// delete, move, restyle. Pure functions over the page content; the server
// action only loads the page, applies one of these and saves the result.
// The portada (index 0) always stays first and can't be removed.

export const MAX_SECTIONS = 30;

/** The countdown date: "2026-12-12T19:00" (the business's own time, Colombia) or a full ISO date. */
export function eventDateOk(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})?$/.test(value) && !Number.isNaN(Date.parse(toIsoWithZone(value)));
}

/** Dates typed without a zone are Colombian time (UTC-5, no daylight saving). */
export function toIsoWithZone(value: string): string {
  return /(Z|[+-]\d{2}:\d{2})$/.test(value) ? value : `${value.length === 16 ? `${value}:00` : value}-05:00`;
}

export type BlockEntry = { type: Exclude<SectionType, "hero">; label: string; help: string; group: "texto" | "venta" | "confianza" | "captura" };

/** What the "Agregar bloque" library offers, in the order it shows them. */
export const BLOCK_LIBRARY: BlockEntry[] = [
  { type: "layout", label: SECTION_LABELS.layout, help: "Elige una estructura de columnas y arrastra elementos a cada una.", group: "texto" },
  { type: "features", label: SECTION_LABELS.features, help: "Tarjetas con ícono: lo que ofreces o por qué elegirte.", group: "texto" },
  { type: "steps", label: SECTION_LABELS.steps, help: "Pasos numerados para explicar cómo trabajas.", group: "texto" },
  { type: "host", label: SECTION_LABELS.host, help: "Foto y presentación de ti o de tu negocio.", group: "texto" },
  { type: "gallery", label: SECTION_LABELS.gallery, help: "Rejilla con tus fotos más recientes.", group: "texto" },
  { type: "productGrid", label: SECTION_LABELS.productGrid, help: "Tus productos con precio y botón de pedido.", group: "venta" },
  { type: "productSpotlight", label: SECTION_LABELS.productSpotlight, help: "Un producto protagonista con detalles.", group: "venta" },
  { type: "promo", label: SECTION_LABELS.promo, help: "Franja de color con un mensaje y un botón.", group: "venta" },
  { type: "showroom", label: SECTION_LABELS.showroom, help: "Visor para girar el producto, con globos de características.", group: "venta" },
  { type: "quoter", label: SECTION_LABELS.quoter, help: "El cliente mueve su presupuesto y ve qué le alcanza.", group: "venta" },
  { type: "fan", label: SECTION_LABELS.fan, help: "Colección en abanico que gira sola y se arrastra.", group: "venta" },
  { type: "traveler", label: SECTION_LABELS.traveler, help: "Tu producto acompaña el scroll y cambia de lugar en cada escena.", group: "venta" },
  { type: "marquee", label: SECTION_LABELS.marquee, help: "Frases gigantes que se desplazan al fondo.", group: "texto" },
  { type: "html", label: SECTION_LABELS.html, help: "Pega tu propio código HTML (widgets, formularios, scripts, embeds).", group: "texto" },
  { type: "event", label: SECTION_LABELS.event, help: "Fecha, hora y lugar de tu evento, con cuenta regresiva.", group: "captura" },
  { type: "offer", label: SECTION_LABELS.offer, help: "Caja con tu oferta: qué incluye, precio y botón.", group: "venta" },
  { type: "guarantee", label: SECTION_LABELS.guarantee, help: "Tu garantía, con los términos reales.", group: "confianza" },
  { type: "testimonials", label: SECTION_LABELS.testimonials, help: "Frases reales de clientes que te dieron permiso.", group: "confianza" },
  { type: "video", label: SECTION_LABELS.video, help: "Tu video de YouTube, Vimeo, Wistia o Loom pegando el enlace.", group: "venta" },
  { type: "comparison", label: SECTION_LABELS.comparison, help: "Tabla: tú frente a las otras opciones.", group: "venta" },
  { type: "trustBar", label: SECTION_LABELS.trustBar, help: "Garantías cortas con ícono.", group: "confianza" },
  { type: "stats", label: SECTION_LABELS.stats, help: "Cifras grandes (solo si son reales).", group: "confianza" },
  { type: "objections", label: SECTION_LABELS.objections, help: "Preguntas frecuentes que se abren y cierran.", group: "confianza" },
  { type: "agenda", label: SECTION_LABELS.agenda, help: "Programa o calendario de un evento.", group: "captura" },
  { type: "leadForm", label: SECTION_LABELS.leadForm, help: "Formulario para que te dejen sus datos.", group: "captura" },
  { type: "cta", label: SECTION_LABELS.cta, help: "Llamado final con un botón grande.", group: "captura" },
];

export const GROUP_LABELS: Record<BlockEntry["group"], string> = { texto: "Contenido", venta: "Ventas", confianza: "Confianza", captura: "Contacto" };

/** A new block with text the owner replaces by clicking on it. */
export function newSection(type: Exclude<SectionType, "hero">, ctx: { firstProductId?: string | null } = {}): Section | null {
  const item = (title: string, description: string) => ({ title, description });
  const icon = (name: "check" | "shield" | "clock" | "heart" | "star" | "chat" | "bolt") => name;
  switch (type) {
    case "features":
      return { type, variant: "cards", kicker: "Lo que ofrecemos", heading: "Escribe aquí tu título", intro: null, items: [
        { icon: icon("check"), ...item("Primer beneficio", "Cuéntale al cliente qué gana con esto.") },
        { icon: icon("heart"), ...item("Segundo beneficio", "Una frase corta y concreta.") },
        { icon: icon("bolt"), ...item("Tercer beneficio", "Evita frases generales: da un dato real.") },
      ] };
    case "steps":
      return { type, kicker: "Cómo funciona", heading: "Así de fácil es empezar", items: [item("Escríbenos", "Cuéntanos qué necesitas."), item("Te asesoramos", "Te respondemos con una propuesta."), item("Listo", "Recibes lo que acordamos.")] };
    case "host":
      return { type, kicker: "Quién te acompaña", heading: "Conoce a quién está detrás", name: "Tu nombre", role: "Tu cargo o especialidad", body: "Presenta aquí a la persona o al negocio: de dónde viene, qué lo hace diferente y por qué confiar." };
    case "gallery":
      return { type, kicker: null, heading: "Mira nuestro trabajo" };
    case "productGrid":
      return { type, variant: "grid", kicker: "Catálogo", heading: "Nuestros productos", productIds: [], showCategoryFilter: false };
    case "productSpotlight":
      return ctx.firstProductId ? { type, productId: ctx.firstProductId, heading: "Por qué te va a encantar", bullets: [{ icon: icon("star"), ...item("Primer detalle", "Lo mejor de este producto.") }, { icon: icon("shield"), ...item("Segundo detalle", "Otra razón para elegirlo.") }], specs: [] } : null;
    case "promo":
      return { type, tone: "accent", kicker: "Solo en {mes}", heading: "Tu mensaje destacado", body: "Cuéntale al cliente por qué debe escribirte hoy.", ctaLabel: "Escríbenos", countdown: true, seal: null };
    case "showroom":
      return ctx.firstProductId ? { type, kicker: "Míralo de cerca", heading: "Gíralo, compáralo, elígelo", productIds: [], bubbles: [item("Primera característica", "Lo que más destaca de tu producto."), item("Segunda característica", "Otro dato real que le importa al cliente.")], facts: [{ title: "Garantía", description: "Escribe el dato real" }, { title: "Entrega", description: "Escribe el dato real" }, { title: "Asesoría", description: "Por WhatsApp" }] } : null;
    case "quoter":
      return ctx.firstProductId ? { type, kicker: "Cotizador", heading: "Mira qué te alcanza", intro: "Mueve la barra con tu presupuesto.", productIds: [], months: 48, note: null } : null;
    case "fan":
      return ctx.firstProductId ? { type, kicker: "La colección", heading: "Elige tu favorito", intro: "Arrastra para ver todos.", productIds: [] } : null;
    case "traveler":
      return ctx.firstProductId ? { type, kicker: "El ritual", heading: "Así se vive", productId: ctx.firstProductId, scenes: [item("Primera escena", "Cuenta el primer momento de la experiencia."), item("Segunda escena", "Cuenta el segundo momento."), item("Tercera escena", "Cierra con el resultado.")] } : null;
    case "layout":
      return { type, structure: null, cells: [] };
    case "marquee":
      return { type, lines: ["Escribe una frase corta", "Y otra distinta"] };
    case "html":
      return { type, code: "", height: 0 };
    case "event":
      return { type, kicker: "Próxima fecha", heading: "Reserva tu lugar", when: "", where: "", date: "", ctaLabel: "Reservar mi lugar" };
    case "offer":
      return { type, kicker: "Tu oferta", heading: "Escribe el nombre de tu oferta", body: "Cuenta en una frase qué recibe quien la toma.", price: "", priceNote: null, includes: ["Primera cosa que incluye", "Segunda cosa que incluye"], ctaLabel: "Lo quiero" };
    case "guarantee":
      return { type, heading: "Tu garantía", body: "Escribe aquí los términos reales de tu garantía." };
    case "testimonials":
      return { type, kicker: "Lo que dicen", heading: "Clientes que ya lo vivieron", items: [{ quote: "Escribe aquí el testimonio real de un cliente.", name: "Nombre del cliente", role: "" }] };
    case "video":
      return { type, kicker: "Míralo en un minuto", heading: "Mira cómo funciona", intro: null, url: "" };
    case "comparison":
      return { type, heading: "Por qué elegirnos", usLabel: "Nosotros", othersLabel: "Lo típico", rows: [
        { label: "Atención", us: "Directa por WhatsApp", others: "Formularios y esperas" },
        { label: "Respuesta", us: "Rápida", others: "Lenta" },
        { label: "Trato", us: "Personalizado", others: "Genérico" },
      ] };
    case "trustBar":
      return { type, items: [{ icon: icon("chat"), ...item("Atención por WhatsApp", "Te respondemos directo.") }, { icon: icon("clock"), ...item("Respuesta rápida", "Sin esperas largas.") }, { icon: icon("shield"), ...item("Sin compromiso", "Pregunta lo que necesites.") }] };
    case "stats":
      return { type, items: [{ value: "00", label: "Escribe qué mide esta cifra" }, { value: "00", label: "Escribe qué mide esta cifra" }, { value: "00", label: "Escribe qué mide esta cifra" }] };
    case "objections":
      return { type, kicker: "Preguntas frecuentes", heading: "Resolvemos tus dudas", items: [
        { question: "¿Primera pregunta de tus clientes?", answer: "Responde con claridad y en pocas palabras." },
        { question: "¿Segunda pregunta?", answer: "Empieza con sí, no o depende, y da la razón." },
        { question: "¿Tercera pregunta?", answer: "Quita el miedo que frena la compra." },
      ] };
    case "agenda":
      return { type, kicker: "Programa", heading: "Qué vamos a ver", items: [{ when: "Fecha y hora", title: "Primer momento", description: "De qué trata." }, { when: "Fecha y hora", title: "Segundo momento", description: "De qué trata." }] };
    case "leadForm":
      return { type, kicker: null, heading: "Déjanos tus datos", body: "Te escribimos pronto. Sin compromiso.", buttonLabel: "Quiero que me contacten" };
    case "cta":
      return { type, heading: "¿Hablamos hoy?", body: "Escríbenos por WhatsApp y te respondemos al momento.", ctaLabel: "Escribir por WhatsApp" };
  }
}

export type BlockOp =
  | { kind: "add"; type: Exclude<SectionType, "hero">; at?: number }
  | { kind: "duplicate"; index: number }
  | { kind: "remove"; index: number }
  | { kind: "move"; from: number; to: number }
  | { kind: "look"; index: number; patch: LookPatch }
  /** The color of one text of a block (null: back to the automatic color). */
  /** Where one button of a block goes (null: back to the page's own link). */
  /** The look of one button of a block: only the fields sent change (null clears one). */
  /** Picks (or changes) the structure of a Contenedor: its elements are laid out again in the new columns. */
  /** Options of a video block (start, end, autoplay…). Only the fields sent change; false/null/0 puts one back to the default. */
  | { kind: "videoOpts"; index: number; opts: Record<string, number | boolean | null> }
  | { kind: "layoutStructure"; index: number; structure: string | null }
  /** The elements of one column of a Contenedor. */
  | { kind: "cellItems"; index: number; cell: number; items: unknown[] }
  | { kind: "buttonStyle"; index: number; key: string; patch: { bg?: string | null; color?: string | null; shape?: string | null; w?: string | null; h?: string | null; fs?: string | null } }
  | { kind: "buttonLink"; index: number; key: string; url: string | null }
  | { kind: "fieldColor"; index: number; key: string; color: string | null }
  | { kind: "html"; index: number; code: string; height: number }
  /** Changes one picture, clip or background of the owner's HTML; `t` null goes back to the one in the code. */
  /** Where a button of the owner's HTML goes (`p` "" = every one with that address, `t` null = as the page has it). */
  | { kind: "htmlLink"; index: number; u: string; p: string; t: string | null }
  | { kind: "htmlMedia"; index: number; k: MediaSwap["k"]; u: string; p: string; t: string | null }
  /** One text of a "Código HTML" block, changed by clicking it on the page (textIndex = its number among the code's texts). */
  | { kind: "htmlText"; index: number; textIndex: number; text: string }
  /** Colour, letter, size… of a text of the owner's HTML, or of some of its words. `text` when it was also rewritten. */
  | { kind: "htmlStyle"; index: number; textIndex: number; text: string | null; from: number; to: number; style: string }
  | { kind: "eventDate"; index: number; date: string }
  | { kind: "extras"; index: number; extras: unknown[] }
  | { kind: "galleryLayout"; index: number; layout: "grid" | "mosaic" | "carousel" };

export type BlockResult = { ok: true; content: WebsiteContentV2; focus: number } | { ok: false; error: string };

const isInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);

/** Rebuilds `hidden` after the sections were reordered: `order[newIndex]` is the old index it came from (-1 for a new one). */
function remapHidden(hidden: number[], order: number[]): number[] {
  const was = new Set(hidden);
  return order.flatMap((from, to) => (from >= 0 && was.has(from) ? [to] : []));
}

export function applyBlockOp(current: WebsiteContentV2, op: BlockOp, ctx: { firstProductId?: string | null } = {}): BlockResult {
  const next = structuredClone(current) as WebsiteContentV2;
  const n = next.sections.length;
  const bad = (error: string): BlockResult => ({ ok: false, error });
  let focus = 0;

  switch (op.kind) {
    case "add": {
      if (n >= MAX_SECTIONS) return bad(`La página ya tiene el máximo de ${MAX_SECTIONS} bloques.`);
      const at = op.at === undefined ? n : op.at;
      if (!isInt(at) || at < 1 || at > n) return bad("No se pudo agregar el bloque ahí.");
      const made = newSection(op.type, ctx);
      if (!made) return bad("Para usar este bloque primero agrega un producto en Productos.");
      const order = [...Array.from({ length: n }, (_, i) => i)];
      order.splice(at, 0, -1);
      next.sections.splice(at, 0, made);
      next.hidden = remapHidden(current.hidden, order);
      focus = at;
      break;
    }
    case "duplicate": {
      if (!isInt(op.index) || op.index < 1 || op.index >= n) return bad("Ese bloque no se puede duplicar.");
      if (n >= MAX_SECTIONS) return bad(`La página ya tiene el máximo de ${MAX_SECTIONS} bloques.`);
      const order = Array.from({ length: n }, (_, i) => i);
      order.splice(op.index + 1, 0, -1);
      next.sections.splice(op.index + 1, 0, structuredClone(next.sections[op.index]));
      next.hidden = remapHidden(current.hidden, order);
      focus = op.index + 1;
      break;
    }
    case "remove": {
      if (!isInt(op.index) || op.index < 1 || op.index >= n) return bad("Ese bloque no se puede eliminar.");
      const order = Array.from({ length: n }, (_, i) => i);
      order.splice(op.index, 1);
      next.sections.splice(op.index, 1);
      next.hidden = remapHidden(current.hidden, order);
      focus = Math.min(op.index, next.sections.length - 1);
      break;
    }
    case "move": {
      const { from, to } = op;
      if (!isInt(from) || !isInt(to) || from < 1 || to < 1 || from >= n || to >= n) return bad("No se pudo mover ese bloque.");
      if (from === to) return { ok: true, content: current, focus: from };
      const order = Array.from({ length: n }, (_, i) => i);
      const [o] = order.splice(from, 1);
      order.splice(to, 0, o);
      const [moved] = next.sections.splice(from, 1);
      next.sections.splice(to, 0, moved);
      next.hidden = remapHidden(current.hidden, order);
      focus = to;
      break;
    }
    case "look": {
      if (!isInt(op.index) || op.index < 0 || op.index >= n) return bad("No se pudo cambiar el estilo de ese bloque.");
      const section = next.sections[op.index];
      const look = mergeLook(section.look, op.patch);
      if (look) section.look = look;
      else delete section.look;
      focus = op.index;
      break;
    }
    case "videoOpts": {
      const section = isInt(op.index) ? next.sections[op.index] : undefined;
      if (!section || section.type !== "video") return bad("Ese bloque no es un video.");
      const cur = { ...(section.opts ?? {}) } as Record<string, unknown>;
      for (const [k, v] of Object.entries(op.opts ?? {})) {
        if (k === "start" || k === "end") {
          if (v === null || v === 0) delete cur[k];
          else if (typeof v === "number" && Number.isInteger(v) && v > 0 && v <= 86400) cur[k] = v;
          else return bad("El tiempo no es válido.");
        } else if (k === "autoplay" || k === "mute" || k === "loop") {
          if (v === true) cur[k] = true;
          else delete cur[k];
        } else if (k === "controls" || k === "related") {
          if (v === false) cur[k] = false;
          else delete cur[k];
        } else return bad("Esa opción no existe.");
      }
      if (typeof cur.start === "number" && typeof cur.end === "number" && cur.end <= cur.start) return bad("La hora de finalización debe ser después de la de inicio.");
      if (Object.keys(cur).length) section.opts = cur as typeof section.opts;
      else delete section.opts;
      focus = op.index;
      break;
    }
    case "layoutStructure": {
      const section = isInt(op.index) ? next.sections[op.index] : undefined;
      if (!section || section.type !== "layout") return bad("Ese bloque no tiene estructura.");
      const cells = cellsFor(op.structure);
      if (op.structure && cells.length === 0) return bad("Esa estructura no existe.");
      // What was in the old columns goes, in order, into the new ones.
      const items = section.cells.flatMap((c) => c.items);
      const per = cells.length ? Math.ceil(items.length / cells.length) : 0;
      section.structure = op.structure;
      section.cells = cells.map((c, k) => ({ ...c, items: items.slice(k * per, (k + 1) * per) }));
      focus = op.index;
      break;
    }
    case "cellItems": {
      const section = isInt(op.index) ? next.sections[op.index] : undefined;
      if (!section || section.type !== "layout" || !isInt(op.cell) || op.cell < 0 || op.cell >= section.cells.length) return bad("Esa columna ya no existe.");
      const parsed = z.array(ExtraSchema).max(8).safeParse(op.items);
      if (!parsed.success) return bad("Ese elemento no es válido (los botones llevan enlace https://, tel:, mailto: o #).");
      section.cells[op.cell].items = parsed.data;
      focus = op.index;
      break;
    }
    case "buttonStyle": {
      if (!isInt(op.index) || op.index < 0 || op.index >= n || typeof op.key !== "string" || !FIELD_COLOR_KEY.test(op.key)) return bad("No se pudo cambiar ese botón.");
      const p = op.patch ?? {};
      if ((p.bg && !FIELD_COLOR_VALUE.test(p.bg)) || (p.color && !FIELD_COLOR_VALUE.test(p.color)) || (p.shape && !["square", "soft", "round"].includes(p.shape)) || (p.w && !/^(?:[2-9]\d|100)$/.test(p.w)) || (p.h && !/^(?:[6-9]|[1-4]\d|50)$/.test(p.h)) || (p.fs && !/^(?:[5-9]\d|1\d\d|200)$/.test(p.fs))) return bad("Ese color, forma o tamaño no es válido.");
      const section = next.sections[op.index];
      const all = { ...(section.bs ?? {}) } as Record<string, Record<string, unknown>>;
      const one = { ...(all[op.key] ?? {}) };
      for (const k of ["bg", "color", "shape", "w", "h", "fs"] as const) {
        if (!(k in p)) continue;
        if (p[k]) one[k] = p[k];
        else delete one[k];
      }
      if (Object.keys(one).length) all[op.key] = one;
      else delete all[op.key];
      if (Object.keys(all).length) section.bs = all as typeof section.bs;
      else delete section.bs;
      focus = op.index;
      break;
    }
    case "buttonLink": {
      if (!isInt(op.index) || op.index < 0 || op.index >= n || typeof op.key !== "string" || !FIELD_COLOR_KEY.test(op.key)) return bad("No se pudo cambiar el enlace de ese botón.");
      const url = typeof op.url === "string" ? op.url.trim() : null;
      if (url && !BUTTON_LINK.test(url)) return bad("Pon un enlace que empiece con https://, tel:, mailto: o #.");
      const section = next.sections[op.index];
      const links = { ...(section.links ?? {}) };
      if (!url) delete links[op.key];
      else links[op.key] = url;
      if (Object.keys(links).length > 0) section.links = links;
      else delete section.links;
      focus = op.index;
      break;
    }
    case "fieldColor": {
      if (!isInt(op.index) || op.index < 0 || op.index >= n || typeof op.key !== "string" || !FIELD_COLOR_KEY.test(op.key)) return bad("No se pudo cambiar el color de ese texto.");
      if (op.color !== null && !FIELD_COLOR_VALUE.test(op.color)) return bad("Ese color no es válido.");
      const section = next.sections[op.index];
      const fc = { ...(section.fc ?? {}) };
      if (op.color === null) delete fc[op.key];
      else if (Object.keys(fc).length < 40 || op.key in fc) fc[op.key] = op.color;
      if (Object.keys(fc).length > 0) section.fc = fc;
      else delete section.fc;
      focus = op.index;
      break;
    }
    case "htmlText": {
      const section = isInt(op.index) ? next.sections[op.index] : undefined;
      if (!section || section.type !== "html" || !isInt(op.textIndex) || typeof op.text !== "string") return bad("No se pudo cambiar el texto.");
      const code = replaceEditableText(section.code, op.textIndex, op.text);
      if (code === null) return bad("Ese texto no se puede dejar vacío. Si quieres quitarlo, edita el código.");
      if (code.length > HTML_MAX_CHARS) return bad("El código es demasiado largo (máximo 100.000 caracteres).");
      section.code = code;
      focus = op.index;
      break;
    }
    case "htmlStyle": {
      const section = isInt(op.index) ? next.sections[op.index] : undefined;
      if (!section || section.type !== "html" || !isInt(op.textIndex) || !isInt(op.from) || !isInt(op.to) || typeof op.style !== "string") return bad("No se pudo cambiar el texto.");
      const code = styleEditableText(section.code, op.textIndex, { text: op.text, from: op.from, to: op.to, style: op.style });
      if (code === null) return bad("No se pudo dar ese formato al texto.");
      if (code.length > HTML_MAX_CHARS) return bad("El código es demasiado largo (máximo 100.000 caracteres).");
      section.code = code;
      focus = op.index;
      break;
    }
    case "htmlMedia": {
      const section = isInt(op.index) ? next.sections[op.index] : undefined;
      if (!section || section.type !== "html") return bad("No se pudo cambiar la imagen.");
      // Changing it everywhere replaces what each place had.
      const rest = (section.swaps ?? []).filter((s) => !(s.k === op.k && s.u === op.u && (op.p === "" || s.p === op.p)));
      if (op.t !== null) {
        const made = MediaSwapSchema.safeParse({ k: op.k, u: op.u, p: op.p, t: op.t });
        if (!made.success) return bad("No se pudo cambiar la imagen.");
        if (rest.length >= MAX_SWAPS) return bad(`Ya cambiaste ${MAX_SWAPS} imágenes en esta página.`);
        rest.push(made.data);
      }
      if (rest.length) section.swaps = rest;
      else delete section.swaps;
      focus = op.index;
      break;
    }
    case "htmlLink": {
      const section = isInt(op.index) ? next.sections[op.index] : undefined;
      if (!section || section.type !== "html") return bad("No se pudo cambiar el link.");
      // "#" and buttons without an address have nothing in common: each one is its own.
      if (op.p === "" && (op.u === "#" || op.u === "button")) return bad("Ese botón se cambia uno por uno.");
      const rest = (section.hrefs ?? []).filter((s) => !(s.u === op.u && (op.p === "" || s.p === op.p)));
      if (op.t !== null) {
        const made = LinkSwapSchema.safeParse({ u: op.u, p: op.p, t: op.t.trim() });
        if (!made.success) return bad("Revisa el link: debe empezar con https:// (también sirven tel:, mailto: o #).");
        if (rest.length >= MAX_SWAPS) return bad(`Ya cambiaste ${MAX_SWAPS} links en esta página.`);
        rest.push(made.data);
      }
      if (rest.length) section.hrefs = rest;
      else delete section.hrefs;
      focus = op.index;
      break;
    }
    case "html": {
      const section = isInt(op.index) ? next.sections[op.index] : undefined;
      if (!section || section.type !== "html" || typeof op.code !== "string" || !isInt(op.height)) return bad("No se pudo guardar el código.");
      if (op.code.length > HTML_MAX_CHARS) return bad("El código es demasiado largo (máximo 100.000 caracteres).");
      const cut = op.code.trim() ? incompleteHtmlReason(op.code) : null;
      if (cut) return bad(cut);
      section.code = op.code;
      section.height = Math.min(3000, Math.max(0, op.height));
      focus = op.index;
      break;
    }
    case "extras": {
      const section = isInt(op.index) ? next.sections[op.index] : undefined;
      if (!section || !Array.isArray(op.extras) || op.extras.length > MAX_EXTRAS) return bad("No se pudo cambiar los elementos de este bloque.");
      const parsed = op.extras.map((x) => ExtraSchema.safeParse(x));
      if (parsed.some((r) => !r.success)) return bad("Revisa el enlace del botón: debe empezar con https:// (también sirven tel:, mailto: o #).");
      const list = parsed.flatMap((r) => (r.success ? [r.data] : []));
      if (list.length) section.extras = list;
      else delete section.extras;
      focus = op.index;
      break;
    }
    case "galleryLayout": {
      const section = isInt(op.index) ? next.sections[op.index] : undefined;
      if (!section || section.type !== "gallery" || !["grid", "mosaic", "carousel"].includes(op.layout)) return bad("No se pudo cambiar el diseño de la galería.");
      if (op.layout === "grid") delete section.layout;
      else section.layout = op.layout;
      focus = op.index;
      break;
    }
    case "eventDate": {
      const section = isInt(op.index) ? next.sections[op.index] : undefined;
      if (!section || section.type !== "event" || typeof op.date !== "string") return bad("No se pudo guardar la fecha.");
      const date = op.date.trim();
      if (date && !eventDateOk(date)) return bad("Esa fecha no es válida.");
      section.date = date;
      focus = op.index;
      break;
    }
    default:
      return bad("Acción no reconocida.");
  }
  const parsed = WebsiteContentV2Schema.safeParse(next);
  return parsed.success ? { ok: true, content: parsed.data, focus } : bad("El cambio no es válido.");
}

/**
 * After the AI rewrote the page: gives each section back the owner's own
 * styling (look) and hidden state. Sections are matched by type + heading
 * first, then by position + type, so a rewritten title keeps its style.
 */
export function carryOver(current: WebsiteContentV2, next: WebsiteContentV2): WebsiteContentV2 {
  const heading = (s: Section) => ("heading" in s && typeof s.heading === "string" ? s.heading : "");
  const used = new Set<number>();
  const source = next.sections.map((s, i) => {
    let match = current.sections.findIndex((c, ci) => !used.has(ci) && c.type === s.type && heading(c) === heading(s));
    if (match < 0 && current.sections[i]?.type === s.type && !used.has(i)) match = i;
    if (match >= 0) used.add(match);
    return match;
  });
  const sections = next.sections.map((s, i) => {
    const old = current.sections[source[i]];
    return old?.look && !s.look ? ({ ...s, look: old.look } as Section) : s;
  });
  return { ...next, sections, hidden: remapHidden(current.hidden, source).filter((i) => i > 0), counters: current.counters };
}
