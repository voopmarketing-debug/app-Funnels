import type { StoreContent, StoreLook } from "./content";
import type { StoreProduct } from "./product";

// The ready-made stores: how each one looks, what it says at first and the examples it shows until the owner has
// products. The pictures (public/tienda) are ours, made for these templates.

type Sample = [name: string, category: string, price: number, description: string, options?: [string, string[]][], extra?: { was?: number; badge?: string }];

export type StoreTemplate = {
  id: string;
  name: string;
  /** Who it is for, in the gallery. */
  niche: string;
  look: StoreLook;
  hero: { title: string; text: string; cta: string };
  products: { title: string; text: string };
  story: { title: string; text: string };
  samples: Sample[];
};

export const STORE_TEMPLATES: StoreTemplate[] = [
  {
    id: "moda",
    name: "Percha",
    niche: "Ropa y accesorios",
    look: { primary: "#2f3b2a", bg: "#ffffff", surface: "#edebe5", text: "#1b1d19", headingFont: "Manrope", bodyFont: "Manrope", radius: 0, hero: "foto", card: "limpia" },
    hero: { title: "Piezas que vas a repetir", text: "Ropa y accesorios para todos los días, en los colores que ya usas.", cta: "Ver la colección" },
    products: { title: "Lo nuevo", text: "" },
    story: { title: "Poca ropa, bien escogida", text: "Cuenta aquí cómo eliges tus prendas, de qué están hechas o quién las cose.\n\nDos o tres frases bastan: lo que le dirías a alguien que entra a tu tienda por primera vez." },
    samples: [
      ["Bolso Alba", "Bolsos", 189000, "Bolso de mano estructurado con cierre metálico y correa corta. Cabe el celular, la billetera y un libro.", [["Color", ["Miel", "Negro", "Oliva"]]], { badge: "Nuevo" }],
      ["Gafas Luna", "Accesorios", 98000, "Marco redondo de acetato y lentes con protección UV400. Incluye estuche.", undefined, { was: 128000 }],
      ["Camiseta básica", "Ropa", 59000, "Algodón peinado de 180 gramos. Corte recto, no encoge.", [["Talla", ["S", "M", "L", "XL"]], ["Color", ["Crudo", "Salvia", "Teja", "Carbón"]]]],
      ["Gorra Monte", "Accesorios", 64000, "Gorra de seis paneles con correa ajustable atrás.", [["Color", ["Verde", "Arena"]]]],
      ["Cinturón Nudo", "Accesorios", 79000, "Cuero de 3 centímetros de ancho con hebilla redonda.", [["Talla", ["85", "95", "105"]]]],
      ["Aretes Marea", "Accesorios", 72000, "Argollas con baño de oro y una perla de río.", undefined, { badge: "Últimos" }],
    ],
  },
  {
    id: "belleza",
    name: "Tocador",
    niche: "Belleza y cuidado",
    look: { primary: "#7a2e4a", bg: "#ffffff", surface: "#fbeef0", text: "#2b161d", headingFont: "Fraunces", bodyFont: "Nunito Sans", radius: 24, hero: "mitad", card: "tono" },
    hero: { title: "Tu piel, sin tantos pasos", text: "Una rutina corta con lo que de verdad usas en la mañana y en la noche.", cta: "Armar mi rutina" },
    products: { title: "La rutina", text: "Limpia, trata, hidrata y protege." },
    story: { title: "Qué hay dentro, y qué no", text: "Explica qué ingredientes usas, para qué tipo de piel sirve cada producto y cómo se aplica.\n\nQuien compra cuidado de la piel quiere saber qué se va a poner en la cara." },
    samples: [
      ["Sérum de noche", "Tratamiento", 96000, "Aceite ligero para usar antes de dormir. 30 ml.", undefined, { badge: "Favorito" }],
      ["Crema hidratante", "Hidratación", 84000, "Textura suave que se absorbe rápido. 50 ml.", [["Piel", ["Seca", "Mixta", "Grasa"]]]],
      ["Limpiador facial", "Limpieza", 62000, "Gel sin fragancia para la mañana y la noche. 150 ml."],
      ["Protector solar", "Protección", 78000, "Acabado invisible, no deja rastro blanco. 50 ml.", [["Tono", ["Sin color", "Claro", "Medio"]]], { was: 92000 }],
      ["Labial cremoso", "Maquillaje", 45000, "Color intenso que no reseca.", [["Tono", ["Rojo", "Coral", "Malva"]]]],
      ["Bruma refrescante", "Hidratación", 52000, "Para refrescar la cara durante el día. 100 ml."],
    ],
  },
  {
    id: "tecno",
    name: "Señal",
    niche: "Tecnología",
    look: { primary: "#ff7a3d", bg: "#f3f4f7", surface: "#e4e7ed", text: "#14161b", headingFont: "Space Grotesk", bodyFont: "Inter", radius: 14, hero: "letras", card: "caja" },
    hero: { title: "Suena mejor", text: "Audio, relojes y accesorios, con garantía y quien te responda si algo falla.", cta: "Ver todo" },
    products: { title: "Productos", text: "" },
    story: { title: "Lo probamos antes de venderlo", text: "Cuéntale a tu cliente de dónde vienen tus productos, qué garantía tienen y qué pasa si algo llega mal.\n\nEn tecnología eso pesa más que el precio." },
    samples: [
      ["Audífonos Pulso", "Audio", 289000, "Inalámbricos, con almohadillas suaves y hasta 30 horas de batería.", [["Color", ["Negro", "Arena"]]], { was: 349000 }],
      ["Reloj Trazo", "Relojes", 329000, "Mide pasos, sueño y ritmo cardiaco. Resiste el agua.", [["Correa", ["Naranja", "Negra", "Gris"]]], { badge: "Nuevo" }],
      ["Audífonos Mini", "Audio", 159000, "Con estuche de carga y micrófono para llamadas."],
      ["Parlante Ruta", "Audio", 219000, "Portátil, resistente a salpicaduras, con 12 horas de música.", [["Color", ["Verde", "Negro"]]]],
      ["Batería externa", "Energía", 99000, "10.000 mAh: carga un celular dos veces. Incluye cable."],
      ["Teclado compacto", "Escritorio", 249000, "Mecánico, inalámbrico y con distribución en español."],
    ],
  },
  {
    id: "gourmet",
    name: "Despensa",
    niche: "Café y alimentos",
    look: { primary: "#1f4d3a", bg: "#fffdf8", surface: "#f5ead2", text: "#22261f", headingFont: "Lora", bodyFont: "Work Sans", radius: 8, hero: "marco", card: "limpia" },
    hero: { title: "Lo rico empieza en el origen", text: "Café, miel y chocolate de productores que conocemos por su nombre.", cta: "Llenar la despensa" },
    products: { title: "En la despensa", text: "" },
    story: { title: "De la finca a tu mesa", text: "Di de qué región viene, quién lo produce y cuándo se tostó o se empacó.\n\nEs lo que hace que alguien pague por lo tuyo y no por el del supermercado." },
    samples: [
      ["Café de finca", "Café", 42000, "Tostión media con notas a panela y naranja. Bolsa de 340 gramos.", [["Molienda", ["En grano", "Media", "Fina"]]], { badge: "Recién tostado" }],
      ["Taza Barro", "Para la mesa", 38000, "Cerámica esmaltada, hecha a mano, con su plato."],
      ["Miel cruda", "Dulces", 32000, "Sin mezclar ni calentar. Frasco de 350 gramos."],
      ["Chocolate 70 %", "Dulces", 24000, "Barra de 80 gramos con cacao de un solo origen.", [["Sabor", ["Puro", "Sal marina", "Naranja"]]]],
      ["Aceite de oliva", "Cocina", 68000, "Extra virgen, primera extracción. 500 ml."],
      ["Prensa francesa", "Para la mesa", 119000, "Vidrio resistente al calor. Sirve cuatro tazas.", undefined, { was: 145000 }],
    ],
  },
  {
    id: "hogar",
    name: "Rincón",
    niche: "Hogar y decoración",
    look: { primary: "#2c4bd8", bg: "#ffffff", surface: "#e9ecf8", text: "#161a2c", headingFont: "Work Sans", bodyFont: "Work Sans", radius: 4, hero: "foto", card: "limpia" },
    hero: { title: "Cambia un rincón y cambia la casa", text: "Piezas de color para la mesa, la repisa y ese espacio que no terminas de arreglar.", cta: "Ver piezas" },
    products: { title: "Para empezar", text: "" },
    story: { title: "Hecho para usarse", text: "Habla de los materiales, de las medidas y de cómo se cuida cada pieza.\n\nSi trabajas con artesanos, este es el lugar para nombrarlos." },
    samples: [
      ["Florero Gota", "Decoración", 86000, "Cerámica esmaltada de 28 centímetros de alto.", [["Color", ["Azul", "Blanco", "Ocre"]]], { badge: "Nuevo" }],
      ["Vela de soya", "Aromas", 49000, "Unas 40 horas de luz. El vaso se puede volver a usar.", [["Aroma", ["Cedro", "Lavanda", "Cítricos"]]]],
      ["Lámpara Domo", "Iluminación", 198000, "Base de cerámica y pantalla de lino. Usa bombillo E27."],
      ["Cojín Lino", "Textiles", 72000, "Funda lavable de 45 por 45 centímetros. Incluye relleno.", [["Color", ["Mostaza", "Azul", "Crudo"]]], { was: 89000 }],
      ["Matera con planta", "Decoración", 64000, "Matera de barro con una planta fácil de cuidar."],
      ["Juego de bowls", "Mesa", 112000, "Tres tamaños que se guardan uno dentro del otro."],
    ],
  },
  {
    id: "mascotas",
    name: "Cola feliz",
    niche: "Mascotas",
    look: { primary: "#ffc629", bg: "#ffffff", surface: "#fff5d6", text: "#1e2140", headingFont: "Poppins", bodyFont: "Nunito Sans", radius: 28, hero: "mitad", card: "tono" },
    hero: { title: "Lo que su cola pediría", text: "Comida, juguetes y camas para perros y gatos, hasta la puerta de tu casa.", cta: "Ver productos" },
    products: { title: "Los que más piden", text: "" },
    story: { title: "También tenemos mascotas", text: "Preséntate y presenta a la tuya: quién atiende, cómo escoges los productos y a quién le pueden preguntar.\n\nLa gente compra más tranquila cuando sabe quién está detrás." },
    samples: [
      ["Plato antideslizante", "Comida", 39000, "Base de goma para que no se mueva. Apto para lavavajillas.", [["Tamaño", ["Pequeño", "Grande"]]]],
      ["Pelota resistente", "Juguetes", 22000, "Caucho natural, flota en el agua."],
      ["Hueso para morder", "Juguetes", 28000, "Flexible, ayuda a limpiar los dientes.", [["Tamaño", ["S", "M", "L"]]], { badge: "El más pedido" }],
      ["Cama Nube", "Descanso", 139000, "Bordes acolchados y funda que se lava en casa.", [["Tamaño", ["S", "M", "L"]]], { was: 165000 }],
      ["Collar con placa", "Paseo", 34000, "Ajustable, con placa para grabar su nombre.", [["Talla", ["S", "M", "L"]]]],
      ["Alimento húmedo", "Comida", 14000, "Lata de 300 gramos.", [["Sabor", ["Pollo", "Res", "Salmón"]]]],
    ],
  },
];

export function storeTemplate(id: string): StoreTemplate | undefined {
  return STORE_TEMPLATES.find((t) => t.id === id);
}

const cover = (id: string) => `/tienda/${id}-portada.webp`;

/** A new store from a template, with the name of the business. */
export function buildStoreContent(t: StoreTemplate, business: { name: string }): StoreContent {
  return {
    store: 1,
    template: t.id,
    look: t.look,
    name: business.name.slice(0, 60),
    logo: null,
    announcement: "",
    hero: { kicker: "", ...t.hero, image: cover(t.id) },
    categories: { show: true, title: "Compra por categoría" },
    products: t.products,
    benefits: [
      { icon: "pago", title: "Pago seguro", text: "Tus datos de pago nunca pasan por nosotros." },
      { icon: "envio", title: "Envíos", text: "Te contamos el valor antes de pagar." },
      { icon: "chat", title: "Te respondemos", text: "Escríbenos por WhatsApp si tienes dudas." },
    ],
    story: { show: true, ...t.story, image: t.samples[0] ? `/tienda/${t.id}-1.webp` : null },
    faq: [
      { q: "¿Cómo hago un pedido?", a: "Agrega los productos al carrito, escribe tus datos y elige cómo pagar. Al terminar ves el número de tu pedido y cómo va." },
      { q: "¿Puedo cambiar un producto?", a: "Escríbenos por WhatsApp con el número de tu pedido y lo revisamos contigo." },
    ],
    footer: "",
    instagram: "",
    policies: { shipping: "", returns: "", privacy: "" },
  };
}

/** What the store shows its owner while the catalog is empty. */
export function sampleProducts(templateId: string): StoreProduct[] {
  const t = storeTemplate(templateId) ?? STORE_TEMPLATES[0];
  return t.samples.map(([name, category, price, description, options, extra], i) => ({
    id: `ejemplo-${i + 1}`,
    name,
    description,
    price,
    compareAtPrice: extra?.was ?? null,
    currency: "COP",
    category,
    badge: extra?.badge ?? null,
    images: [`/tienda/${t.id}-${i + 1}.webp`],
    options: (options ?? []).map(([n, values]) => ({ name: n, values })),
    variants: [],
    trackStock: false,
    stock: 0,
    isService: false,
  }));
}
