import type { AutoReplyInput } from "@/lib/socialActions";

// Ready-made rules for answering comments on Facebook and Instagram posts
// ("comenta INFO y te escribimos"). Picking one opens the new-rule form with
// these values filled in; nothing is saved until the person presses Guardar.

export const COMMENT_TEMPLATES: { key: string; rule: AutoReplyInput }[] = [
  {
    key: "info",
    rule: {
      name: "Piden información",
      keywords: "info, precio, cuánto, valor",
      networks: ["facebook", "instagram"],
      publicReplies: ["¡Hola {nombre}! Te enviamos la información por mensaje privado 📩", "¡Claro {nombre}! Revisa tus mensajes, ya te escribimos 😊"],
      privateMessage: "¡Hola {nombre}! Gracias por comentar 🙌 Te cuento los precios y cómo agendar. ¿Para qué día te gustaría?",
    },
  },
  {
    key: "descuento",
    rule: {
      name: "Código de descuento",
      keywords: "descuento, cupon, promo",
      networks: ["facebook", "instagram"],
      publicReplies: ["¡Hola {nombre}! Te acabamos de enviar tu código por mensaje privado 🎁", "¡Listo {nombre}! Revisa tus mensajes: ahí está tu descuento 😉"],
      privateMessage: "¡Hola {nombre}! Tu código de descuento es: (escribe aquí tu código). Úsalo al hacer tu pedido o al agendar tu cita.",
    },
  },
  {
    key: "guia",
    rule: {
      name: "Guía gratuita",
      keywords: "guia, guía, quiero la guia",
      networks: ["facebook", "instagram"],
      publicReplies: ["¡Hola {nombre}! Te mandamos la guía por mensaje privado 📘", "¡Con gusto {nombre}! Ya la tienes en tus mensajes 😊"],
      privateMessage: "¡Hola {nombre}! Aquí tienes tu guía gratuita: (escribe aquí el enlace de la guía). Si tienes dudas, respóndeme por aquí.",
    },
  },
  {
    key: "sorteo",
    rule: {
      name: "Sorteo",
      keywords: "sorteo, participo, yo quiero",
      networks: ["facebook", "instagram"],
      publicReplies: ["¡Ya estás participando, {nombre}! 🍀 Mucha suerte", "¡Listo {nombre}, quedaste dentro del sorteo! 🎉"],
      privateMessage: "¡Hola {nombre}! Quedaste inscrito en el sorteo 🎁 Anunciamos al ganador el (escribe aquí la fecha). ¡Mucha suerte!",
    },
  },
  {
    key: "reserva",
    rule: {
      name: "Quieren reservar",
      keywords: "reserva, reservar, cita, agendar",
      networks: ["facebook", "instagram"],
      publicReplies: ["¡Hola {nombre}! Te escribimos por privado para reservar tu lugar 📅", "¡Perfecto {nombre}! Revisa tus mensajes para agendar 😊"],
      privateMessage: "¡Hola {nombre}! Para reservar tu lugar agenda aquí: (escribe aquí tu enlace de agenda). Si prefieres, dime qué día te queda bien y lo coordinamos.",
    },
  },
  {
    key: "catalogo",
    rule: {
      name: "Catálogo o menú",
      keywords: "catalogo, catálogo, menu, menú, productos",
      networks: ["facebook", "instagram"],
      publicReplies: ["¡Hola {nombre}! Te enviamos el catálogo por mensaje privado 🛍️", "¡Claro {nombre}! Ya lo tienes en tus mensajes 😊"],
      privateMessage: "¡Hola {nombre}! Aquí está nuestro catálogo: (escribe aquí el enlace de tu catálogo). Cuéntame qué te gustó y te ayudo.",
    },
  },
  {
    key: "webinar",
    rule: {
      name: "Inscripción a evento",
      keywords: "webinar, evento, inscribirme, quiero ir",
      networks: ["facebook", "instagram"],
      publicReplies: ["¡Hola {nombre}! Te enviamos el enlace para inscribirte por privado ✅", "¡Genial {nombre}! Revisa tus mensajes para apartar tu lugar 🙌"],
      privateMessage: "¡Hola {nombre}! Aquí te inscribes: (escribe aquí el enlace de inscripción). Es el (escribe aquí la fecha y hora).",
    },
  },
];

export function commentTemplate(key: string | undefined): AutoReplyInput | null {
  return COMMENT_TEMPLATES.find((t) => t.key === key)?.rule ?? null;
}
