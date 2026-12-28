import { ensureContrast } from "@/lib/colorContrast";
import { formatMoney } from "@/lib/currency";
import { escapeHtml } from "@/lib/htmlEscape";
import { HONEYPOT_HTML } from "@/lib/honeypot";
import { SERIF_FONTS } from "@/lib/websiteContent";
import type { Cart } from "./cart";
import type { StoreContent } from "./content";
import { buyable, soldOut, unitsLeft, type StoreProduct } from "./product";
import { missingForFree, PICKUP, shippingChoices, type Shipping } from "./shipping";
import { STORE_CSS } from "./styles";
import { STORE_SCRIPT } from "./script";
import { categorySlug, storeCategories } from "./categories";

// The pages of an online store, as plain HTML: everything (choosing a size, the cart, paying) works with forms and
// links alone; the script only makes it quicker. Pure: what it needs comes in `StoreView`.

export type StorePay = { online: boolean; delivery: boolean; transfer: boolean; transferInfo: string };

export type StoreView = {
  content: StoreContent;
  businessName: string;
  /** "/sitio/<slug>", or "" on the client's own domain. */
  base: string;
  products: StoreProduct[];
  currency: string;
  shipping: Shipping;
  pay: StorePay;
  cartCount: number;
  whatsapp: boolean;
  /** The owner looking from the panel: links keep the preview and nothing is bought. */
  preview?: boolean;
  /** With marks for the editor: touching a text takes the owner to its field. */
  edit?: boolean;
  /** The products are the template's examples (the catalog is still empty). */
  samples?: boolean;
  /** Where the pictures of the templates are (they are the platform's, also on a client's own domain). */
  assets: string;
};

const esc = escapeHtml;

export function storeUrl(v: Pick<StoreView, "base" | "preview">, path = "", query: Record<string, string> = {}): string {
  const q = new URLSearchParams(query);
  if (v.preview) q.set("preview", "1");
  const s = q.toString();
  return `${v.base}${path}` + (s ? `?${s}` : "") || "/";
}

const ICON: Record<string, string> = {
  bolsa: '<path d="M6 8h12l1 12H5L6 8Z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
  buscar: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  menu: '<path d="M4 8h16M4 16h16"/>',
  envio: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
  pago: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M3 10.5h18M7 15h3"/>',
  chat: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>',
  cambio: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>',
  sello: '<circle cx="12" cy="10" r="6"/><path d="m9.5 10 1.8 1.8 3.2-3.4M9 15.5 8 21l4-2 4 2-1-5.5"/>',
  hoja: '<path d="M5 19C5 10 11 5 20 5c0 9-5 14-13 14M5 21c1-5 4-8 8-10"/>',
  quitar: '<path d="M6 7h12M10 7V5h4v2M7.5 7l.8 12h7.4l.8-12"/>',
  ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
};
const icon = (k: string, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] ?? ICON.sello}</svg>`;

const paragraphs = (s: string) =>
  s
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");

function picture(v: StoreView, url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith("/tienda/") ? `${v.assets}${url}` : /^https:\/\//.test(url) ? url : null;
}

const money = (v: StoreView, n: number) => esc(formatMoney(n, v.currency));

function price(p: StoreProduct): string {
  if (p.price === null) return `<span class="price">Precio a convenir</span>`;
  const was = p.compareAtPrice && p.compareAtPrice > p.price ? p.compareAtPrice : null;
  return `<span class="price">${was ? `<span class="sr">Ahora </span>` : ""}${esc(formatMoney(p.price, p.currency))}</span>${was ? `<s class="was"><span class="sr">Antes </span>${esc(formatMoney(was, p.currency))}</s>` : ""}`;
}

function tag(p: StoreProduct): string {
  if (soldOut(p)) return `<span class="tag tag-out">Agotado</span>`;
  if (p.badge) return `<span class="tag">${esc(p.badge)}</span>`;
  return p.price && p.compareAtPrice && p.compareAtPrice > p.price ? `<span class="tag">-${Math.round((1 - p.price / p.compareAtPrice) * 100)}%</span>` : "";
}

function productImage(v: StoreView, p: StoreProduct, eager = false): string {
  const src = picture(v, p.images[0]);
  return src
    ? `<img src="${esc(src)}" alt="${esc(p.name)}"${eager ? "" : ' loading="lazy"'} decoding="async" width="600" height="750">`
    : `<span class="noimg" aria-hidden="true">${esc(p.name.slice(0, 1).toUpperCase())}</span>`;
}

function card(v: StoreView, p: StoreProduct): string {
  const second = picture(v, p.images[1]);
  return `<li class="card${soldOut(p) ? " out" : ""}"><a href="${esc(storeUrl(v, `/producto/${p.id}`))}">
    <span class="card-img">${productImage(v, p)}${second ? `<img class="alt" src="${esc(second)}" alt="" loading="lazy" decoding="async">` : ""}${tag(p)}</span>
    <span class="card-txt"><span class="card-name">${esc(p.name)}</span><span class="card-price">${price(p)}</span></span>
  </a></li>`;
}

// Rows without holes: three across when four would leave one or two alone.
const grid = (v: StoreView, list: StoreProduct[]) => `<ul class="grid${list.length <= 9 && list.length % 4 !== 0 ? " tres" : ""}">${list.map((p) => card(v, p)).join("")}</ul>`;

/** Marks a text for the editor. */
const f = (v: StoreView, key: string) => (v.edit ? ` data-f="${key}"` : "");

function shell(v: StoreView, page: { title: string; description?: string; image?: string | null; body: string; kind: string; bare?: boolean; head?: string }): string {
  const c = v.content;
  const l = c.look;
  const name = c.name || v.businessName;
  const text = ensureContrast(l.text, l.bg, 7);
  const accent = ensureContrast(l.primary, l.bg, 4.5);
  // White only where it reads well: on an orange or a yellow button the text is dark.
  const onPrimary = ensureContrast("#ffffff", l.primary, 4.5) === "#ffffff" ? "#ffffff" : "#0a0a0a";
  const stack = (x: string) => `"${x}",${SERIF_FONTS.has(x) ? "Georgia,serif" : "system-ui,sans-serif"}`;
  const fonts = [...new Set([l.headingFont, l.bodyFont])].map((x) => `family=${x.replace(/ /g, "+")}:wght@400;500;600;700`).join("&");
  const cats = storeCategories(v.products);
  const logo = picture(v, c.logo);
  const links = cats.length > 1 ? cats.slice(0, 7).map((x) => `<a href="${esc(storeUrl(v, `/categoria/${x.slug}`))}">${esc(x.name)}</a>`).join("") : "";
  const all = `<a href="${esc(storeUrl(v, "/productos"))}">Todos los productos</a>`;
  const brand = `<a class="brand" href="${esc(storeUrl(v))}"${f(v, logo ? "logo" : "name")}>${logo ? `<img src="${esc(logo)}" alt="${esc(name)}">` : esc(name)}</a>`;
  const bag = `<a class="bag" href="${esc(storeUrl(v, "/carrito"))}" aria-label="Carrito: ${v.cartCount} ${v.cartCount === 1 ? "producto" : "productos"}">${icon("bolsa")}${v.cartCount ? `<b>${v.cartCount}</b>` : ""}</a>`;
  const wa = v.whatsapp ? storeUrl(v, "/ir", { label: "tienda" }) : null;
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(page.title === name ? name : `${page.title} · ${name}`)}</title>
${page.description ? `<meta name="description" content="${esc(page.description.slice(0, 160))}"><meta property="og:description" content="${esc(page.description.slice(0, 160))}">` : ""}
<meta property="og:title" content="${esc(page.title)}"><meta property="og:type" content="website"><meta property="og:site_name" content="${esc(name)}">
${page.image ? `<meta property="og:image" content="${esc(page.image)}">` : ""}
<meta name="theme-color" content="${l.bg}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${esc(fonts)}&amp;display=swap">
<style>:root{--p:${l.primary};--on-p:${onPrimary};--a:${accent};--bg:${l.bg};--s:${l.surface};--t:${text};--r:${l.radius}px;--hf:${stack(l.headingFont)};--bf:${stack(l.bodyFont)}}${STORE_CSS}</style>
${page.head ?? ""}
</head>
<body class="k-${page.kind} c-${l.card}">
<a class="skip" href="#contenido">Ir al contenido</a>
${c.announcement && !page.bare ? `<p class="annc"${f(v, "announcement")}>${esc(c.announcement)}</p>` : ""}
<header class="top"><div class="w">
  ${page.bare ? "" : `<details class="burger"><summary aria-label="Menú">${icon("menu")}</summary><nav aria-label="Categorías">${all}${links}${wa ? `<a href="${esc(wa)}">Escríbenos por WhatsApp</a>` : ""}</nav></details>`}
  ${brand}
  ${page.bare ? "" : `<nav class="nav" aria-label="Categorías">${all}${links}</nav>`}
  <div class="tools">${page.bare ? "" : `<a class="find" href="${esc(storeUrl(v, "/productos"))}#buscar" aria-label="Buscar">${icon("buscar")}</a>`}${bag}</div>
</div></header>
<main id="contenido">
${page.body}
</main>
${
  page.bare
    ? ""
    : `<footer class="foot"><div class="w">
  <div class="foot-a"><p class="foot-name">${esc(name)}</p>${c.footer || v.edit ? `<p${f(v, "footer")}>${esc(c.footer)}</p>` : ""}</div>
  <nav aria-label="Ayuda">${all}${wa ? `<a href="${esc(wa)}">WhatsApp</a>` : ""}${c.instagram ? `<a href="https://www.instagram.com/${esc(c.instagram)}/" target="_blank" rel="noopener">Instagram</a>` : ""}<a href="${esc(storeUrl(v, "/politicas"))}">Envíos, cambios y privacidad</a></nav>
</div></footer>`
}
<script>${STORE_SCRIPT}</script>
</body>
</html>`;
}

const sampleNote = (v: StoreView) => (v.samples ? `<p class="aviso">Estos productos son de ejemplo y solo los ves tú. Cuando agregues los tuyos en <b>Productos</b>, salen aquí solos.</p>` : "");

export function renderHome(v: StoreView): string {
  const c = v.content;
  const cats = storeCategories(v.products);
  const img = picture(v, c.hero.image);
  const hero = `<section class="hero hero-${c.look.hero}">
    ${img && c.look.hero !== "letras" ? `<div class="hero-img"${f(v, "hero.image")}><img src="${esc(img)}" alt="" fetchpriority="high"></div>` : ""}
    <div class="hero-txt">
      ${c.hero.kicker ? `<p class="hero-k"${f(v, "hero.kicker")}>${esc(c.hero.kicker)}</p>` : ""}
      <h1${f(v, "hero.title")}>${esc(c.hero.title || c.name || v.businessName)}</h1>
      ${c.hero.text ? `<p class="hero-p"${f(v, "hero.text")}>${esc(c.hero.text)}</p>` : ""}
      <a class="btn" href="${esc(storeUrl(v, "/productos"))}"${f(v, "hero.cta")}>${esc(c.hero.cta || "Ver productos")}</a>
    </div>
  </section>`;
  const shown = v.products.slice(0, 12);
  const story = picture(v, c.story.image);
  const goods = `<section class="sec w" id="productos"><div class="sec-h"><div><h2${f(v, "products.title")}>${esc(c.products.title || "Productos")}</h2>${c.products.text ? `<p${f(v, "products.text")}>${esc(c.products.text)}</p>` : ""}</div>${v.products.length > shown.length ? `<a class="more" href="${esc(storeUrl(v, "/productos"))}">Ver los ${v.products.length}</a>` : ""}</div>
  ${sampleNote(v)}${shown.length ? grid(v, shown) : `<p class="vacio">Muy pronto vas a encontrar aquí nuestros productos.</p>`}</section>`;
  const extras = `${c.benefits.length ? `<section class="perks"><ul class="w">${c.benefits.map((b, i) => (b.icon === "chat" && !v.whatsapp && !v.edit) ? "" : `<li${f(v, `benefits.${i}`)}>${icon(b.icon, 26)}<div><b>${esc(b.title)}</b>${b.text ? `<span>${esc(b.text)}</span>` : ""}</div></li>`).join("")}</ul></section>` : ""}
  ${
    c.categories.show && cats.length > 1
      ? `<section class="sec cats w"><h2${f(v, "categories.title")}>${esc(c.categories.title || "Compra por categoría")}</h2><ul>${cats
          .slice(0, 6)
          .map((x) => {
            const pic = picture(v, x.image);
            return `<li><a href="${esc(storeUrl(v, `/categoria/${x.slug}`))}"><span class="cat-img">${pic ? `<img src="${esc(pic)}" alt="" loading="lazy" decoding="async">` : ""}</span><span>${esc(x.name)}</span></a></li>`;
          })
          .join("")}</ul></section>`
      : ""
  }`;
  // The one of big letters has its products coming up over it: they go first.
  const body = `${hero}
  ${c.look.hero === "letras" ? goods + extras : extras + goods}
  ${c.story.show && (c.story.title || c.story.text) ? `<section class="story${story ? "" : " solo"}"><div class="w">${story ? `<div class="story-img"${f(v, "story.image")}><img src="${esc(story)}" alt="" loading="lazy" decoding="async"></div>` : ""}<div><h2${f(v, "story.title")}>${esc(c.story.title)}</h2><div${f(v, "story.text")}>${paragraphs(c.story.text)}</div></div></div></section>` : ""}
  ${c.faq.length ? `<section class="sec w faq"><h2>Preguntas frecuentes</h2><div>${c.faq.map((x, i) => `<details${f(v, `faq.${i}`)}><summary>${esc(x.q)}</summary>${paragraphs(x.a)}</details>`).join("")}</div></section>` : ""}`;
  return shell(v, { title: c.name || v.businessName, description: c.hero.text, image: img, body, kind: "home" });
}

export function renderList(v: StoreView, o: { category?: { name: string; slug: string }; query?: string }): string {
  const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const q = o.query?.trim().slice(0, 60) ?? "";
  const words = plain(q).split(/\s+/).filter(Boolean);
  const list = v.products.filter((p) => (!o.category || categorySlug(p.category) === o.category.slug) && words.every((x) => plain(`${p.name} ${p.category ?? ""} ${p.description}`).includes(x)));
  const cats = storeCategories(v.products);
  const title = o.category?.name ?? (q ? `Resultados de «${q}»` : "Todos los productos");
  const body = `<section class="sec w list"><div class="list-h"><h1>${esc(title)}</h1>
    <form action="${esc(storeUrl({ base: v.base }, "/productos"))}" role="search" id="buscar"><label class="sr" for="q">Buscar</label><input id="q" type="search" name="q" value="${esc(q)}" placeholder="Buscar en la tienda">${v.preview ? '<input type="hidden" name="preview" value="1">' : ""}<button aria-label="Buscar">${icon("buscar", 20)}</button></form></div>
    ${cats.length > 1 ? `<nav class="chips" aria-label="Categorías"><a href="${esc(storeUrl(v, "/productos"))}"${!o.category && !q ? ' aria-current="page"' : ""}>Todo</a>${cats.map((x) => `<a href="${esc(storeUrl(v, `/categoria/${x.slug}`))}"${x.slug === o.category?.slug ? ' aria-current="page"' : ""}>${esc(x.name)}</a>`).join("")}</nav>` : ""}
    ${sampleNote(v)}${list.length ? grid(v, list) : `<p class="vacio">${q ? "No encontramos nada con eso. Prueba con otra palabra." : "Todavía no hay productos aquí."}</p>`}</section>`;
  return shell(v, { title, body, kind: "list" });
}

/** "Llega en…", "Gratis desde…": what the store promises about the delivery, only what the owner set up. */
function deliveryLines(v: StoreView): string {
  const s = v.shipping;
  const out: string[] = [];
  if (s.freeFrom !== null && s.mode !== "none") out.push(s.freeFrom === 0 ? "Envío gratis" : `Envío gratis desde ${formatMoney(s.freeFrom, v.currency)}`);
  else if (s.mode === "flat") out.push(s.flat === 0 ? "Envío gratis" : `Envío: ${formatMoney(s.flat, v.currency)}`);
  if (s.note) out.push(s.note);
  if (s.pickup) out.push(`Puedes recogerlo${s.pickupAddress ? ` en ${s.pickupAddress}` : " en la tienda"}`);
  return out.length ? `<ul class="deliv">${out.map((x) => `<li>${icon("envio", 20)}${esc(x)}</li>`).join("")}</ul>` : "";
}

export function renderProduct(v: StoreView, p: StoreProduct, o: { error?: string } = {}): string {
  const imgs = p.images.map((x) => picture(v, x)).filter((x): x is string => !!x);
  const out = soldOut(p);
  const can = buyable(p, v.currency) && !out;
  const left = p.trackStock ? unitsLeft(p) : null;
  const related = v.products.filter((x) => x.id !== p.id && !soldOut(x)).sort((a, b) => Number(b.category === p.category) - Number(a.category === p.category)).slice(0, 4);
  const stock = p.trackStock && p.options.length ? ` data-stock="${esc(JSON.stringify(p.variants.map((x) => [x.values.join("|"), Math.min(x.stock, p.stock)])))}"` : "";
  const ask = v.whatsapp ? storeUrl(v, "/ir", v.samples ? { label: "producto" } : { label: `pedido:${p.name}`.slice(0, 80), p: p.id }) : null;
  const buy = v.samples
    ? `<p class="aviso">Producto de ejemplo: así se verán los tuyos.</p><button class="btn wide" disabled>Agregar al carrito</button>`
    : can
      ? `<div class="buy"><div class="qty"><label class="sr" for="cant">Cantidad</label><button type="button" data-less aria-label="Una menos">−</button><input id="cant" name="q" type="number" inputmode="numeric" min="1" max="${unitsLeft(p)}" value="1"><button type="button" data-more aria-label="Una más">+</button></div><button class="btn" data-add>Agregar al carrito</button></div>`
      : out
        ? `<button class="btn wide" disabled>Agotado</button>${ask ? `<a class="btn ghost wide" href="${esc(ask)}">Preguntar por WhatsApp</a>` : ""}`
        : ask
          ? `<a class="btn wide" href="${esc(ask)}">${p.isService ? "Agendar por WhatsApp" : "Consultar por WhatsApp"}</a>`
          : "";
  const body = `<div class="w prod">
    <nav class="miga" aria-label="Dónde estás"><a href="${esc(storeUrl(v))}">Inicio</a>${p.category ? `<a href="${esc(storeUrl(v, `/categoria/${categorySlug(p.category)}`))}">${esc(p.category)}</a>` : `<a href="${esc(storeUrl(v, "/productos"))}">Productos</a>`}</nav>
    <div class="gal${imgs.length > 1 ? "" : " una"}">${imgs.length ? `<div class="gal-main">${imgs.map((x, i) => `<img id="foto-${i + 1}" src="${esc(x)}" alt="${esc(i ? `${p.name}, foto ${i + 1}` : p.name)}"${i ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async">`).join("")}</div>${imgs.length > 1 ? `<div class="gal-min">${imgs.map((x, i) => `<a href="#foto-${i + 1}" data-foto="${i}"${i ? "" : ' aria-current="true"'}><img src="${esc(x)}" alt="Ver la foto ${i + 1}" loading="lazy" decoding="async"></a>`).join("")}</div>` : ""}` : `<div class="gal-main">${productImage(v, p, true)}</div>`}${tag(p)}</div>
    <div class="info">
      <h1>${esc(p.name)}</h1>
      <p class="info-price">${price(p)}</p>
      ${o.error ? `<p class="error" role="alert">${esc(o.error)}</p>` : ""}
      <form method="post" action="${esc(storeUrl(v, "/carrito"))}" class="elige"${stock}>
        <input type="hidden" name="op" value="add"><input type="hidden" name="p" value="${esc(p.id)}">
        ${p.options.map((x, i) => `<fieldset><legend>${esc(x.name)}<span data-elegido></span></legend><div class="ops">${x.values.map((val) => `<label><input type="radio" name="o${i}" value="${esc(val)}" required${x.values.length === 1 ? " checked" : ""}${can || v.samples ? "" : " disabled"}><span>${esc(val)}</span></label>`).join("")}</div></fieldset>`).join("")}
        ${left !== null && left > 0 && left <= 5 && !p.options.length ? `<p class="quedan">${left === 1 ? "Queda la última unidad" : `Quedan ${left} unidades`}</p>` : `<p class="quedan" data-quedan hidden></p>`}
        ${buy}
      </form>
      ${p.isService ? "" : deliveryLines(v)}
      ${p.description ? `<div class="desc">${paragraphs(p.description)}</div>` : ""}
      ${v.content.policies.shipping ? `<details class="mas"><summary>Envíos</summary>${paragraphs(v.content.policies.shipping)}</details>` : ""}
      ${v.content.policies.returns ? `<details class="mas"><summary>Cambios y devoluciones</summary>${paragraphs(v.content.policies.returns)}</details>` : ""}
    </div>
  </div>
  ${related.length ? `<section class="sec w"><h2>También te puede gustar</h2>${grid(v, related)}</section>` : ""}`;
  const data =
    p.price !== null && !v.samples && !v.preview
      ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description || undefined, image: imgs, offers: { "@type": "Offer", price: p.price, priceCurrency: p.currency, availability: `https://schema.org/${out ? "OutOfStock" : "InStock"}` } }).replace(/</g, "\\u003c")}</script>`
      : "";
  return shell(v, { title: p.name, description: p.description, image: imgs[0], body, kind: "prod", head: data });
}

function summaryLines(v: StoreView, cart: Cart): string {
  return `<ul class="res">${cart.items.map((i) => `<li><span class="res-img">${productImage(v, i.product)}<b>${i.qty}</b></span><span class="res-n">${esc(i.product.name)}${i.choice.length ? `<small>${esc(i.choice.join(" · "))}</small>` : ""}</span><span>${money(v, i.amount)}</span></li>`).join("")}</ul>`;
}

export function renderCart(v: StoreView, cart: Cart, o: { added?: boolean } = {}): string {
  const miss = missingForFree(v.shipping, cart.subtotal);
  const hidden = (i: Cart["items"][number]) => `<input type="hidden" name="p" value="${esc(i.product.id)}">${i.choice.map((x, n) => `<input type="hidden" name="o${n}" value="${esc(x)}">`).join("")}`;
  const body = `<div class="w carro"><h1>Tu carrito</h1>
    ${o.added && cart.items.length ? `<p class="bien" role="status">${icon("ok", 20)}Agregado a tu carrito</p>` : ""}
    ${cart.notes.length ? `<div class="error" role="status">${cart.notes.map((x) => `<p>${esc(x)}</p>`).join("")}</div>` : ""}
    ${
      cart.items.length === 0
        ? `<div class="vacio"><p>Todavía no has agregado nada.</p><a class="btn" href="${esc(storeUrl(v, "/productos"))}">Ver productos</a></div>`
        : `<div class="carro-g"><ul class="lineas">${cart.items
            .map(
              (i) => `<li><a class="lin-img" href="${esc(storeUrl(v, `/producto/${i.product.id}`))}">${productImage(v, i.product)}</a>
        <div class="lin-n"><a href="${esc(storeUrl(v, `/producto/${i.product.id}`))}">${esc(i.product.name)}</a>${i.choice.length ? `<small>${esc(i.choice.join(" · "))}</small>` : ""}<small>${money(v, i.price)}</small></div>
        <form method="post" action="${esc(storeUrl(v, "/carrito"))}" class="qty" data-auto><input type="hidden" name="op" value="set">${hidden(i)}<button name="q" value="${i.qty - 1}" aria-label="Una menos de ${esc(i.product.name)}">−</button><output>${i.qty}</output><button name="q" value="${i.qty + 1}" aria-label="Una más de ${esc(i.product.name)}"${i.qty >= i.max ? " disabled" : ""}>+</button></form>
        <b class="lin-t">${money(v, i.amount)}</b>
        <form method="post" action="${esc(storeUrl(v, "/carrito"))}"><input type="hidden" name="op" value="set">${hidden(i)}<button class="x" name="q" value="0" aria-label="Quitar ${esc(i.product.name)}">${icon("quitar", 20)}</button></form></li>`,
            )
            .join("")}</ul>
      <aside class="caja">
        ${miss !== null ? `<div class="falta"><p>Te faltan <b>${money(v, miss)}</b> para el envío gratis</p><span><i style="width:${Math.round((cart.subtotal / (cart.subtotal + miss)) * 100)}%"></i></span></div>` : ""}
        <p class="fila"><span>Productos</span><b>${money(v, cart.subtotal)}</b></p>
        <p class="nota">El envío se calcula en el siguiente paso.</p>
        <a class="btn wide" href="${esc(storeUrl(v, "/comprar"))}">Comprar</a>
        <a class="seguir" href="${esc(storeUrl(v, "/productos"))}">Seguir mirando</a>
      </aside></div>`
    }</div>`;
  return shell(v, { title: "Tu carrito", body, kind: "cart" });
}

export type CheckoutValues = Partial<Record<"name" | "phone" | "email" | "address" | "city" | "notes" | "ship" | "method", string>>;

export function renderCheckout(v: StoreView, cart: Cart, o: { formKey: string; values?: CheckoutValues; error?: string }): string {
  const val = o.values ?? {};
  const ships = shippingChoices(v.shipping, cart.subtotal);
  const ship = ships.find((s) => s.value === val.ship) ?? ships[0];
  const methods = [
    ...(v.pay.online ? [{ value: "online", label: "Pagar en línea", hint: "Tarjeta, PSE y otros medios, con Mercado Pago" }] : []),
    ...(v.pay.delivery ? [{ value: "delivery", label: "Pagar al recibir", hint: "En efectivo, cuando te llegue" }] : []),
    ...(v.pay.transfer ? [{ value: "transfer", label: "Transferencia", hint: "Te mostramos los datos al terminar" }] : []),
  ];
  const method = methods.find((m) => m.value === val.method) ?? methods[0];
  const shipText = (p: number | null) => (p === null ? "Por acordar" : p === 0 ? "Gratis" : money(v, p));
  const field = (name: keyof CheckoutValues, label: string, attrs: string, optional = false) => `<p class="campo"><label for="${name}">${label}${optional ? " <small>(opcional)</small>" : ""}</label><input id="${name}" name="${name}" value="${esc(val[name] ?? "")}" ${attrs}${optional ? "" : " required"}></p>`;
  const body = `<div class="w compra"><h1>Terminar compra</h1>
  ${o.error ? `<p class="error" role="alert">${esc(o.error)}</p>` : ""}
  ${v.preview ? `<p class="aviso">Vista previa: aquí no se crean pedidos. Para probar una compra, abre tu tienda con «Ver tienda».</p>` : ""}
  <form method="post" action="${esc(storeUrl(v, "/comprar"))}" class="carro-g" data-compra data-sub="${cart.subtotal}">
    <input type="hidden" name="k" value="${esc(o.formKey)}">${HONEYPOT_HTML}
    <div>
      <fieldset><legend>Tus datos</legend>
        ${field("name", "Nombre y apellido", 'autocomplete="name" maxlength="100"')}
        ${field("phone", "Celular (WhatsApp)", 'type="tel" inputmode="tel" autocomplete="tel" maxlength="25" placeholder="300 123 4567"')}
        ${field("email", "Correo, para enviarte el recibo", 'type="email" autocomplete="email" maxlength="120"', true)}
      </fieldset>
      <fieldset><legend>Entrega</legend>
        <div class="radios">${ships.map((s) => `<label><input type="radio" name="ship" value="${esc(s.value)}" data-price="${s.price ?? ""}"${s.value === PICKUP ? " data-recoge" : ""}${s === ship ? " checked" : ""}><span>${esc(s.label)}${s.value === PICKUP && v.shipping.pickupAddress ? `<small>${esc(v.shipping.pickupAddress)}</small>` : ""}</span><b>${shipText(s.price)}</b></label>`).join("")}</div>
        ${v.shipping.note ? `<p class="nota">${esc(v.shipping.note)}</p>` : ""}
        <div class="dir">
        ${field("address", "Dirección", `autocomplete="street-address" maxlength="160" placeholder="Calle, número, apartamento, barrio"`, false).replace(" required", ships.every((s) => s.value !== PICKUP) ? " required" : " data-dir")}
        ${field("city", "Ciudad y departamento", `autocomplete="address-level2" maxlength="80"`, false).replace(" required", ships.every((s) => s.value !== PICKUP) ? " required" : " data-dir")}
        </div>
        ${field("notes", "Indicaciones para la entrega", 'maxlength="300"', true)}
      </fieldset>
      <fieldset><legend>Pago</legend>
        ${methods.length ? `<div class="radios">${methods.map((m) => `<label><input type="radio" name="method" value="${m.value}"${m === method ? " checked" : ""}><span>${m.label}<small>${m.hint}</small></span></label>`).join("")}</div>` : `<p class="nota">Al terminar te escribimos por WhatsApp para acordar el pago.</p><input type="hidden" name="method" value="transfer">`}
      </fieldset>
      <label class="acepto"><input type="checkbox" name="acepto" value="1" required><span>Acepto que usen mis datos para gestionar mi pedido. <a href="${esc(storeUrl(v, "/politicas"))}#privacidad" target="_blank">Ver política</a></span></label>
    </div>
    <aside class="caja">${summaryLines(v, cart)}
      <p class="fila"><span>Productos</span><b>${money(v, cart.subtotal)}</b></p>
      <p class="fila"><span>Envío</span><b data-envio>${shipText(ship.price)}</b></p>
      <p class="fila total"><span>Total</span><b data-total>${money(v, cart.subtotal + (ship.price ?? 0))}</b></p>
      <p class="nota" data-aparte${ship.price === null ? "" : " hidden"}>El valor del envío te lo confirmamos por WhatsApp.</p>
      <button class="btn wide"${v.preview ? " disabled" : ""} data-pagar="Ir a pagar" data-pedir="Hacer pedido">${method?.value === "online" ? "Ir a pagar" : "Hacer pedido"}</button>
      <a class="seguir" href="${esc(storeUrl(v, "/carrito"))}">Volver al carrito</a>
    </aside>
  </form></div>`;
  return shell(v, { title: "Terminar compra", body, kind: "buy", bare: true });
}

export type OrderView = {
  number: number;
  token: string;
  status: "NEW" | "PREPARING" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  payment: "PENDING" | "PAID" | "REFUNDED";
  method: string;
  mpStatus: string | null;
  name: string;
  address: string | null;
  city: string | null;
  items: { name: string; choice: string[]; qty: number; price: number; image: string | null }[];
  subtotal: number;
  shipping: number;
  shippingKnown: boolean;
  total: number;
  currency: string;
};

export function renderOrder(v: StoreView, o: OrderView): string {
  const online = o.method === "online";
  const waiting = online && o.payment === "PENDING";
  const processing = waiting && (o.mpStatus === "pending" || o.mpStatus === "in_process" || o.mpStatus === "authorized");
  const dead = o.status === "CANCELLED";
  const first = o.name.split(" ")[0];
  const [title, text] = dead
    ? ["Este pedido se canceló", "Si tienes dudas, escríbenos."]
    : o.payment === "REFUNDED"
      ? ["Te devolvimos el dinero", "Mercado Pago lo abona al medio con el que pagaste."]
      : processing
        ? ["Tu pago está en proceso", "Apenas se confirme, empezamos con tu pedido. Puede tardar unos minutos, o hasta que pagues si elegiste efectivo."]
        : waiting
          ? [o.mpStatus === "rejected" ? "El pago no pasó" : "Falta el pago", o.mpStatus === "rejected" ? "No se te cobró nada. Prueba otra vez o usa otro medio de pago." : "Tu pedido está guardado. Termínalo cuando quieras."]
          : [`Gracias, ${first}`, online || o.payment === "PAID" ? "Recibimos tu pago y ya estamos con tu pedido." : "Recibimos tu pedido. Te escribimos por WhatsApp para coordinar la entrega."];
  const STEPS = ["NEW", "PREPARING", "SHIPPED", "DELIVERED"] as const;
  const LABEL = { NEW: "Recibido", PREPARING: "Preparando", SHIPPED: o.address ? "En camino" : "Listo para recoger", DELIVERED: "Entregado" };
  const at = STEPS.indexOf(o.status as (typeof STEPS)[number]);
  const cash = (n: number) => esc(formatMoney(n, o.currency));
  const body = `<div class="w pedido">
    <p class="ped-n">Pedido #${o.number}</p><h1>${esc(title)}</h1><p class="ped-t">${esc(text)}</p>
    ${waiting && !processing && !dead ? `<a class="btn" href="${esc(storeUrl(v, `/pedido/${o.token}/pagar`))}">${o.mpStatus === "rejected" ? "Intentar de nuevo" : "Pagar ahora"}</a>` : ""}
    ${!waiting && !dead && o.payment !== "REFUNDED" ? `<ol class="pasos">${STEPS.map((s, i) => `<li${i <= at ? ' class="ya"' : ""}${i === at ? ' aria-current="step"' : ""}><i>${i <= at ? icon("ok", 16) : ""}</i>${LABEL[s]}</li>`).join("")}</ol>` : ""}
    ${o.method === "transfer" && o.payment === "PENDING" && !dead && v.pay.transferInfo ? `<section class="caja datos"><h2>Datos para la transferencia</h2>${paragraphs(v.pay.transferInfo)}<p class="nota">Envíanos el comprobante por WhatsApp con el número del pedido.</p></section>` : ""}
    <section class="caja"><ul class="res">${o.items
      .map((i) => {
        const pic = picture(v, i.image);
        return `<li><span class="res-img">${pic ? `<img src="${esc(pic)}" alt="">` : `<span class="noimg">${esc(i.name.slice(0, 1))}</span>`}<b>${i.qty}</b></span><span class="res-n">${esc(i.name)}${i.choice.length ? `<small>${esc(i.choice.join(" · "))}</small>` : ""}</span><span>${cash(i.price * i.qty)}</span></li>`;
      })
      .join("")}</ul>
      <p class="fila"><span>Productos</span><b>${cash(o.subtotal)}</b></p>
      <p class="fila"><span>Envío</span><b>${o.address === null ? "Recoges en la tienda" : !o.shippingKnown ? "Por acordar" : o.shipping ? cash(o.shipping) : "Gratis"}</b></p>
      <p class="fila total"><span>Total</span><b>${cash(o.total)}</b></p>
      ${o.address ? `<p class="nota">Entrega en ${esc([o.address, o.city].filter(Boolean).join(", "))}</p>` : v.shipping.pickupAddress ? `<p class="nota">Recoge en ${esc(v.shipping.pickupAddress)}</p>` : ""}
    </section>
    <div class="ped-b">${v.whatsapp ? `<a class="btn ghost" href="${esc(storeUrl(v, "/ir", { label: `pedido-${o.number}` }))}">Escribir por WhatsApp</a>` : ""}<a class="seguir" href="${esc(storeUrl(v))}">Volver a la tienda</a></div>
  </div>`;
  return shell(v, { title: `Pedido #${o.number}`, body, kind: "order", bare: true, head: `<meta name="robots" content="noindex">${processing ? '<meta http-equiv="refresh" content="20">' : ""}` });
}

/** Between the store and Mercado Pago: a page that takes the buyer there (and a button, if it does not). */
export function renderGoPay(v: StoreView, url: string | null, back: string): string {
  const body = url
    ? `<div class="w pedido"><h1>Te llevamos a Mercado Pago</h1><p class="ped-t">Allí pagas de forma segura y vuelves aquí solo.</p><a class="btn" href="${esc(url)}">Ir a pagar</a></div>`
    : `<div class="w pedido"><h1>No pudimos abrir el pago</h1><p class="ped-t">Tu pedido está guardado y no se te cobró nada. Intenta de nuevo en un momento o escríbenos.</p><a class="btn" href="${esc(back)}">Volver a mi pedido</a></div>`;
  return shell(v, { title: "Pagar", body, kind: "order", bare: true, head: `<meta name="robots" content="noindex">${url ? `<meta http-equiv="refresh" content="0;url=${esc(url)}">` : ""}` });
}

export function renderPolicies(v: StoreView): string {
  const p = v.content.policies;
  const name = v.content.name || v.businessName;
  const part = (id: string, title: string, text: string, none: string) => `<section id="${id}"><h2>${title}</h2>${paragraphs(text || none)}</section>`;
  return shell(v, {
    title: "Envíos, cambios y privacidad",
    kind: "text",
    body: `<div class="w texto"><h1>Envíos, cambios y privacidad</h1>
    ${part("envios", "Envíos", p.shipping, "Escríbenos y te contamos cuánto tarda y cuánto cuesta el envío a tu ciudad.")}
    ${part("cambios", "Cambios y devoluciones", p.returns, "Escríbenos con el número de tu pedido y te ayudamos.")}
    ${part("privacidad", "Privacidad", p.privacy, `${name} usa los datos que dejas al comprar para entregar tu pedido, darte soporte y cumplir con la ley. No los vende. Puedes pedir que los corrijamos o los borremos cuando quieras: escríbenos.`)}</div>`,
  });
}

export function renderMissing(v: StoreView, text = "No encontramos esta página."): string {
  return shell(v, { title: "No encontrado", kind: "text", body: `<div class="w vacio"><h1>${esc(text)}</h1><a class="btn" href="${esc(storeUrl(v, "/productos"))}">Ver productos</a></div>` });
}
