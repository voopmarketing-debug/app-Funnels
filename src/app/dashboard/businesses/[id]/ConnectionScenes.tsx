import { formatMoney } from "@/lib/currency";
import { fillLevel, initial, templatePieces } from "@/lib/connectionScenes";

// The drawings inside the "Conexiones del agente" cards. Each one shows what that connection does with the business's
// own data when there is any (its product, its photos, its approved message…) and a dashed outline of it when there is
// not. All decorative: the card says the same in words. Styles in conexiones.css (.cx-*).

/** The robot of the landing. `on`: its lights are lit. */
export function Robot({ on = true }: { on?: boolean }) {
  const light = on ? "#b5ff2b" : "#5d655d";
  return (
    <svg viewBox="0 0 220 230" className="cx-robot" aria-hidden="true">
      <line x1="110" y1="26" x2="110" y2="48" stroke="#30382f" strokeWidth="7" strokeLinecap="round" />
      <circle cx="110" cy="18" r="10" fill={on ? "#0b0d0b" : light} />
      <rect x="18" y="84" width="24" height="52" rx="12" fill="#30382f" />
      <rect x="178" y="84" width="24" height="52" rx="12" fill="#30382f" />
      <rect x="32" y="46" width="156" height="118" rx="44" fill="#1a1f1a" />
      <path d="M58 58c20-9 50-11 78-8" stroke="#fff" strokeOpacity=".5" strokeWidth="9" strokeLinecap="round" fill="none" />
      <rect x="50" y="76" width="120" height="66" rx="26" fill="#0b0e0b" />
      <g className="cx-ojos">
        <ellipse cx="86" cy="109" rx="10" ry={on ? 15 : 3} fill={light} />
        <ellipse cx="134" cy="109" rx="10" ry={on ? 15 : 3} fill={light} />
      </g>
      <rect x="66" y="172" width="88" height="58" rx="20" fill="#1a1f1a" />
      <rect x="34" y="178" width="26" height="44" rx="13" fill="#1a1f1a" />
      <rect x="160" y="178" width="26" height="44" rx="13" fill="#1a1f1a" />
      <rect x="88" y="186" width="44" height="26" rx="8" fill="#0b0e0b" />
      <path d="M96 204l9-8 8 5 11-11" stroke={light} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function WhatsAppScene({ on }: { on: boolean }) {
  return (
    <>
      <div className="cx-chat">
        <span className="cx-globo">Hola, ¿me das información?</span>
        <span className="cx-globo cx-globo-ia">¡Claro! Te cuento todo</span>
        <span className="cx-globo">Quiero agendar</span>
      </div>
      <Robot on={on} />
    </>
  );
}

export function PromptScene({ ready }: { ready: boolean }) {
  return (
    <div className="cx-hoja" data-vacia={!ready}>
      <i style={{ width: "52%", height: 9 }} className="cx-tinta" />
      <i />
      <i style={{ width: "84%" }} />
      <i style={{ width: "60%", height: 14 }} className="cx-marca" />
      <i style={{ width: "70%" }} />
    </div>
  );
}

function PhotoGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="3.500" />
      <circle cx="8.500" cy="9.500" r="1.600" />
      <path d="M4 18l5.200-5.200 3.600 3.600 2.700-2.700 4.500 4.300" />
    </svg>
  );
}

export function CatalogScene({ photos, count }: { photos: string[]; count: number }) {
  return (
    <div className="cx-fotos" data-vacia={count === 0}>
      {[0, 1, 2].map((i) => (
        <span key={i}>
          {photos[i] ? (
            // eslint-disable-next-line @next/next/no-img-element -- Blob-hosted photo of the business
            <img src={photos[i]} alt="" loading="lazy" />
          ) : (
            i === 2 && <PhotoGlyph />
          )}
        </span>
      ))}
    </div>
  );
}

export type SceneProduct = { name: string; price: number | null; currency: string; imageUrl: string | null };

export function ProductScene({ product }: { product: SceneProduct | null }) {
  return (
    <div className="cx-producto" data-vacia={!product}>
      <span className="cx-producto-foto">
        {product?.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Blob-hosted product photo
          <img src={product.imageUrl} alt="" loading="lazy" />
        ) : (
          <PhotoGlyph />
        )}
      </span>
      <span className="cx-producto-pie">
        <b>{product?.name ?? "Tu producto"}</b>
        <span>{product ? (product.price === null ? "" : formatMoney(product.price, product.currency)) : "$"}</span>
      </span>
    </div>
  );
}

export function StockScene({ products }: { products: { stock: number; lowStockAt: number }[] }) {
  const shown = products.slice(0, 5);
  const top = Math.max(...shown.map((p) => p.stock), 1);
  return (
    <div className="cx-barras">
      {Array.from({ length: 5 }, (_, i) => {
        const p = shown[i];
        return p ? (
          <i key={i} data-poco={p.stock <= p.lowStockAt} style={{ height: `${fillLevel(p.stock, top)}%` }} />
        ) : (
          <i key={i} data-vacia style={{ height: `${[88, 64, 76, 46, 58][i]}%` }} />
        );
      })}
    </div>
  );
}

export function TemplateScene({ body, tags }: { body: string | null; tags: string[] }) {
  return (
    <div className="cx-plantilla" data-vacia={!body}>
      <p>{templatePieces(body ?? "Hola {{1}}, tu mensaje aquí", body ? tags : ["nombre"]).map((piece, i) => (piece.tag ? <b key={i}>{piece.text}</b> : piece.text))}</p>
    </div>
  );
}

export function WebsiteScene({ name }: { name: string | null }) {
  return (
    <>
      <div className="cx-ventana" data-vacia={!name}>
        <span className="cx-ventana-barra">{name ?? "Tu página"}</span>
        <i style={{ width: "70%", height: 10 }} className="cx-tinta" />
        <i />
        <i style={{ width: "44%", height: 15 }} className="cx-marca" />
      </div>
      <span className="cx-cita">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3.500" y="5" width="17" height="15.500" rx="4" />
          <path d="M3.500 10h17M8 3v4M16 3v4M9 15.200l2.200 2.100 4-4.100" />
        </svg>
      </span>
    </>
  );
}

export function SocialScene({ on }: { on: boolean }) {
  return (
    <svg className="cx-curva" viewBox="0 0 560 120" preserveAspectRatio="none" data-vacia={!on} aria-hidden="true">
      <defs>
        <linearGradient id="cx-curva-luz" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#b5ff2b" stopOpacity=".34" />
          <stop offset="1" stopColor="#b5ff2b" stopOpacity="0" />
        </linearGradient>
      </defs>
      {on && <path d="M0 98c60-4 90-42 150-34s90 30 150 6 90-44 140-34 80-14 120-24v108H0z" fill="url(#cx-curva-luz)" />}
      <path className="cx-curva-linea" d="M0 98c60-4 90-42 150-34s90 30 150 6 90-44 140-34 80-14 120-24" />
    </svg>
  );
}

export function TeamScene({ owner, members }: { owner: string; members: string[] }) {
  const people = [owner, ...members].slice(0, 4);
  return (
    <div className="cx-equipo">
      {people.map((name, i) => (
        <span key={i}>{initial(name)}</span>
      ))}
      {Array.from({ length: Math.max(1, 3 - people.length) }, (_, i) => (
        <span key={`libre-${i}`} data-vacia>
          +
        </span>
      ))}
    </div>
  );
}
