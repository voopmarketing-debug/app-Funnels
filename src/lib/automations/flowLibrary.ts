import { checkFlow, checkTriggers, type Flow, type Trigger } from "./flow";

// Ready-made conversation flows to start from. They reference no stage, funnel
// or template of any business (only tags and text), so they copy to anyone.
// Where the person must put their own data the text says «(escribe aquí …)»:
// the editor will not let a flow with that left in be switched on.

export type LibraryNiche = "general" | "salud" | "tienda" | "servicios";
export type LibraryFlow = { key: string; niche: LibraryNiche; title: string; description: string; triggers: Trigger[]; flow: Flow };

export const NICHE_LABELS: Record<LibraryNiche, string> = { general: "Para todos", salud: "Clínicas y salud", tienda: "Tiendas", servicios: "Servicios y coaching" };

/** Text that still asks the person to fill something in. */
export const PLACEHOLDER = /\(escribe aquí[^)]*\)/i;

const flows: LibraryFlow[] = [
  {
    key: "bienvenida-menu",
    niche: "general",
    title: "Bienvenida con menú",
    description: "Saluda a quien escribe por primera vez y le deja elegir: precios, agendar o hablar con una persona.",
    triggers: [{ type: "new_conversation" }],
    flow: {
      start: "menu",
      steps: {
        menu: {
          id: "menu",
          type: "list",
          text: "Hola [nombre del lead], gracias por escribir a [nombre del negocio]. ¿En qué te ayudamos?",
          buttonText: "Ver opciones",
          rows: [
            { id: "precios", title: "Precios", next: "precios_msg" },
            { id: "agendar", title: "Agendar una cita", next: "agendar_msg" },
            { id: "persona", title: "Hablar con una persona", next: "persona_aviso" },
          ],
        },
        precios_msg: { id: "precios_msg", type: "message", text: "Con gusto. (escribe aquí tus precios o servicios principales)", next: "precios_tag" },
        precios_tag: { id: "precios_tag", type: "actions", actions: [{ kind: "add_tag", tag: "Pidió precios" }] },
        agendar_msg: { id: "agendar_msg", type: "message", text: "Perfecto. Agenda tu cita aquí: [enlace de agenda]", next: "agendar_tag" },
        agendar_tag: { id: "agendar_tag", type: "actions", actions: [{ kind: "add_tag", tag: "Quiere cita" }] },
        persona_aviso: { id: "persona_aviso", type: "internal", text: "[nombre del lead] quiere hablar con una persona.", next: "persona_pausa" },
        persona_pausa: { id: "persona_pausa", type: "actions", actions: [{ kind: "pause_ai" }], next: "persona_msg" },
        persona_msg: { id: "persona_msg", type: "message", text: "Listo, una persona de nuestro equipo te escribe en breve." },
      },
    },
  },
  {
    key: "calificar-lead",
    niche: "general",
    title: "Calificar a un contacto nuevo",
    description: "Pide el nombre y el correo, los guarda en el contacto y avisa a tu equipo cuando termina.",
    triggers: [{ type: "new_conversation" }],
    flow: {
      start: "nombre",
      steps: {
        nombre: { id: "nombre", type: "validation", kind: "text", prompt: "¡Hola! Para atenderte mejor, ¿cómo te llamas?", saveTo: "name", ok: "correo" },
        correo: { id: "correo", type: "validation", kind: "email", prompt: "Mucho gusto, [nombre del lead]. ¿Cuál es tu correo electrónico?", retryPrompt: "Ese correo no parece válido. ¿Me lo escribes de nuevo?", saveTo: "email", ok: "listo", fail: "listo" },
        listo: { id: "listo", type: "actions", actions: [{ kind: "add_tag", tag: "Calificado" }], next: "aviso" },
        aviso: { id: "aviso", type: "internal", text: "Nuevo contacto calificado: [nombre del lead].", next: "gracias" },
        gracias: { id: "gracias", type: "message", text: "Gracias, [nombre del lead]. Ya quedó registrado y te ayudamos enseguida." },
      },
    },
  },
  {
    key: "quiere-agendar",
    niche: "salud",
    title: "Quiere agendar una cita",
    description: "Cuando alguien escribe «cita», «agendar» o «turno», le envía tu enlace de agenda y lo marca para seguimiento.",
    triggers: [{ type: "message", keywords: ["agendar", "cita", "turno", "reservar"], match: "contains" }],
    flow: {
      start: "enlace",
      steps: {
        enlace: { id: "enlace", type: "message", text: "¡Claro, [nombre del lead]! Puedes elegir tu día y hora aquí: [enlace de agenda]", next: "tag" },
        tag: { id: "tag", type: "actions", actions: [{ kind: "add_tag", tag: "Quiere cita" }] },
      },
    },
  },
  {
    key: "pregunta-precio",
    niche: "tienda",
    title: "Preguntan por el precio",
    description: "Responde cuando escriben «precio» o «cuánto cuesta» y ofrece tres caminos con botones.",
    triggers: [{ type: "message", keywords: ["precio", "cuánto cuesta", "valor", "tarifa"], match: "contains" }],
    flow: {
      start: "pregunta",
      steps: {
        pregunta: {
          id: "pregunta",
          type: "message",
          text: "Hola [nombre del lead], con gusto te cuento. (escribe aquí tus precios o dónde verlos) ¿Qué prefieres?",
          buttons: [
            { id: "asesor", title: "Hablar con asesor", next: "aviso" },
            { id: "agendar", title: "Agendar", next: "agenda" },
            { id: "luego", title: "Después", next: "gracias" },
          ],
        },
        aviso: { id: "aviso", type: "internal", text: "[nombre del lead] pidió precios y quiere un asesor.", next: "pausa" },
        pausa: { id: "pausa", type: "actions", actions: [{ kind: "add_tag", tag: "Quiere asesor" }, { kind: "pause_ai" }], next: "asesor_msg" },
        asesor_msg: { id: "asesor_msg", type: "message", text: "Perfecto, un asesor te escribe en unos minutos." },
        agenda: { id: "agenda", type: "message", text: "Aquí puedes agendar: [enlace de agenda]" },
        gracias: { id: "gracias", type: "message", text: "Sin problema. Escríbenos cuando quieras." },
      },
    },
  },
  {
    key: "horario-ubicacion",
    niche: "general",
    title: "Horario y ubicación",
    description: "Contesta al instante cuando preguntan dónde están o a qué hora atienden.",
    triggers: [{ type: "message", keywords: ["horario", "ubicación", "dirección", "dónde están", "a qué hora"], match: "contains" }],
    flow: {
      start: "info",
      steps: {
        info: { id: "info", type: "message", text: "Estamos en (escribe aquí tu dirección). Atendemos (escribe aquí tu horario). ¿Quieres agendar? [enlace de agenda]" },
      },
    },
  },
  {
    key: "fuera-de-horario",
    niche: "general",
    title: "Aviso fuera de horario",
    description: "Si escriben de noche o muy temprano, avisa cuándo los atiendes. De día, deja que responda el agente.",
    triggers: [{ type: "new_conversation" }],
    flow: {
      start: "hora",
      steps: {
        hora: { id: "hora", type: "condition", match: "any", rules: [{ field: "hour", op: "gte", value: 19 }, { field: "hour", op: "lte", value: 6 }], yes: "aviso", no: "seguir" },
        aviso: { id: "aviso", type: "message", text: "Gracias por escribir a [nombre del negocio], [nombre del lead]. Ahora estamos fuera de horario; te respondemos desde las (escribe aquí tu hora de apertura)." },
        seguir: { id: "seguir", type: "stop" },
      },
    },
  },
  {
    key: "encuesta-postventa",
    niche: "tienda",
    title: "Encuesta después de la compra",
    description: "Cuando un contacto recibe la etiqueta «Cliente», le pregunta cómo le fue y pide una reseña a quien quedó feliz.",
    triggers: [{ type: "tag_added", tag: "Cliente" }],
    flow: {
      start: "pregunta",
      steps: {
        pregunta: {
          id: "pregunta",
          type: "message",
          text: "Gracias por tu compra, [nombre del lead]. ¿Cómo fue tu experiencia?",
          buttons: [
            { id: "bien", title: "Excelente", next: "resena" },
            { id: "regular", title: "Regular", next: "mal" },
            { id: "mala", title: "Mala", next: "mal" },
          ],
        },
        resena: { id: "resena", type: "message", text: "¡Qué alegría! ¿Nos dejas tu opinión? (escribe aquí el enlace de tu reseña)" },
        mal: { id: "mal", type: "internal", text: "[nombre del lead] tuvo una experiencia regular o mala. Escríbele.", next: "mal_tag" },
        mal_tag: { id: "mal_tag", type: "actions", actions: [{ kind: "add_tag", tag: "Revisar experiencia" }], next: "mal_msg" },
        mal_msg: { id: "mal_msg", type: "message", text: "Lamentamos eso. Una persona de nuestro equipo te escribe para resolverlo." },
      },
    },
  },
  {
    key: "info-servicio",
    niche: "servicios",
    title: "Información de tu servicio",
    description: "Cuando preguntan «info» o «cómo funciona», explica tu servicio y pregunta si quieren una llamada.",
    triggers: [{ type: "message", keywords: ["info", "información", "cómo funciona", "servicio"], match: "contains" }],
    flow: {
      start: "explica",
      steps: {
        explica: {
          id: "explica",
          type: "message",
          text: "Hola [nombre del lead]. (escribe aquí en 2 frases qué haces y para quién es). ¿Te gustaría una llamada para contarte más?",
          buttons: [
            { id: "si", title: "Sí, quiero", next: "llamada" },
            { id: "no", title: "Por ahora no", next: "gracias" },
          ],
        },
        llamada: { id: "llamada", type: "message", text: "Genial. Elige un horario aquí: [enlace de agenda]", next: "tag" },
        tag: { id: "tag", type: "actions", actions: [{ kind: "add_tag", tag: "Quiere llamada" }] },
        gracias: { id: "gracias", type: "message", text: "Entendido. Cuando quieras, aquí estamos." },
      },
    },
  },
];

// Fail loudly (in the tests) if a library flow is ever broken.
export const FLOW_LIBRARY: LibraryFlow[] = flows;

export function libraryFlow(key: string): LibraryFlow | null {
  return FLOW_LIBRARY.find((f) => f.key === key) ?? null;
}

/** Every library flow, validated; used by the tests. */
export function libraryProblems(): string[] {
  const out: string[] = [];
  for (const f of FLOW_LIBRARY) {
    const flow = checkFlow(f.flow);
    if (!flow.ok) out.push(`${f.key}: ${flow.errors[0]}`);
    else if (flow.unreachable.length > 0) out.push(`${f.key}: pasos sin entrada (${flow.unreachable.join(", ")})`);
    const triggers = checkTriggers(f.triggers);
    if (!triggers.ok) out.push(`${f.key}: ${triggers.errors[0]}`);
  }
  return out;
}
