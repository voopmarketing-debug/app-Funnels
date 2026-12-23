
// The words of the offer landing (/oferta). Written the way the owner talks to
// a client: short sentences, concrete moments, nothing invented. No figures,
// reviews or results that the platform cannot back up.

export { AGENDA_CALL_URL } from "@/lib/constants";

export const AUDIENCE_LINE = ["Clínicas", "Odontólogos", "Estéticas", "Abogados", "Empresas de servicios", "Agencias"];

export const PAINS = [
  "Estás con un paciente o con un cliente y tus conversaciones se llenan de preguntas por el precio. Cuando por fin contestas, ya agendaron con otro.",
  "Te escriben de noche, el domingo o en un festivo. Nadie responde hasta el lunes y, para entonces, ya se decidieron por quien sí contestó.",
  "Pasas la mañana repitiendo lo mismo: precios, horarios, dónde quedas, qué incluye. Y la agenda sigue con huecos.",
];

export const STEPS = [
  { n: "1", title: "Aprende sobre tu empresa", text: "Tus precios, tus horarios, tus preguntas. Le enseñamos a vender como tú." },
  { n: "2", title: "Se conecta con todo", text: "WhatsApp, CRM, agenda y tu web. Un solo sistema, sin piezas sueltas." },
  { n: "3", title: "Trabaja mientras tú descansas", text: "Responde, agenda y vuelve a escribirle a quien se quedó callado. Tú solo recibes el aviso." },
];

/** `image` is the platform on a computer, `imageMobile` the same screen on a phone (both in dark mode). */
export type Benefit = { title: string; problem: string; solution: string; image: string; imageMobile: string; alt: string; width: number; height: number };

export const BENEFITS: Benefit[] = [
  {
    title: "Responde en segundos. Agenda mientras tú descansas.",
    problem: "Te preguntan precios y horarios a todas horas y no alcanzas a contestar: el que no recibe respuesta se va con la competencia.",
    solution: "El asistente responde con lo que tú le enseñaste, manda fotos y deja la cita pedida. También a las 10 de la noche, cuando ya cerraste.",
    image: "/landing/chat-d.jpg",
    imageMobile: "/landing/chat-m.jpg",
    width: 2150,
    height: 1450,
    alt: "Conversación abierta en el CRM, con el botón para pausar la IA",
  },
  {
    title: "Una página web que agenda por ti",
    problem: "Tu página está desactualizada, o ni tienes, y quien te encuentra en Google no sabe cómo pedir una cita.",
    solution: "La IA arma tu página en un minuto con tu estilo. Tú cambias textos y fotos sin saber diseñar, y trae un calendario donde la gente reserva sola.",
    image: "/landing/web-d.jpg",
    imageMobile: "/landing/web-m.jpg",
    width: 2150,
    height: 1450,
    alt: "Editor de páginas web con la vista previa",
  },
  {
    title: "Revive a los clientes que se te enfriaron",
    problem: "Los pacientes de antes no regresan porque nadie les escribe: limpiezas, controles y renovaciones se quedan sin agendar.",
    solution: "Mandas un aviso o una promoción a muchos contactos a la vez, con las plantillas que aprueba Meta. Por ejemplo, una campaña de limpieza a todos tus pacientes.",
    image: "/landing/difusiones-d.jpg",
    imageMobile: "/landing/difusiones-m.jpg",
    width: 2150,
    height: 1450,
    alt: "Lista de plantillas de WhatsApp con su estado de aprobación",
  },
  {
    title: "Cada cliente en su etapa. Tu equipo vende, tú lo ves todo.",
    problem: "Tu equipo de ventas atiende desde chats sueltos y no sabes en qué etapa va cada cliente.",
    solution: "Tienes tu propio CRM: tu fuerza de ventas maneja sus clientes ahí y tú ves en qué etapa está cada uno.",
    image: "/landing/crm-d.jpg",
    imageMobile: "/landing/crm-m.jpg",
    width: 2150,
    height: 1450,
    alt: "Tablero del CRM con las conversaciones por etapas",
  },
  {
    title: "Si no contestan, el sistema insiste. También en Instagram y Facebook.",
    problem: "Los clientes que no contestan se pierden, y quien comenta «info» en tus publicaciones se queda sin respuesta.",
    solution: "Armas flujos con botones y menús: seguimiento a quien no contestó, recordatorio de cita y respuesta automática a quien comenta en Instagram o Facebook.",
    image: "/landing/flujos-d.jpg",
    imageMobile: "/landing/flujos-m.jpg",
    width: 2150,
    height: 1450,
    alt: "Galería de plantillas de flujos y automatizaciones",
  },
  {
    title: "Escríbele lo que necesitas y él lo prepara",
    problem: "Cada cambio en la plataforma te quita tiempo que no tienes: una plantilla, un reporte, un ajuste.",
    solution: "Le escribes «crea una plantilla de bienvenida» o «muéstrame las métricas de la semana» y lo prepara. Tú apruebas antes de que cambie algo.",
    image: "/landing/asistente-d.jpg",
    imageMobile: "/landing/asistente-m.jpg",
    width: 2150,
    height: 1450,
    alt: "El asistente de Funnels abierto dentro del panel",
  },
];

export const SEGMENTS = [
  { title: "Clínicas y odontólogos", text: "Te escriben por el precio de la limpieza mientras tienes un paciente en la silla, y cuando contestas ya se fue. El asistente responde al momento y deja la valoración pedida." },
  { title: "Estéticas y spas", text: "Las clientas escriben de noche, cuando ya cerraste. El asistente contesta precios, manda fotos de los tratamientos y deja la cita agendada." },
  { title: "Abogados", text: "Entran consultas que no son tu caso mezcladas con las que sí. El asistente filtra, toma los datos y agenda la primera cita con quien de verdad te sirve." },
  { title: "Empresas de servicios", text: "Las cotizaciones y las visitas técnicas se quedan en el aire sin respuesta. El asistente toma los datos, responde lo básico y agenda la visita." },
  { title: "Agencias", text: "Tus clientes quieren respuesta al momento. Les ofreces atención automática por WhatsApp, con su propio CRM y su agenda, y tú manejas todo desde un solo lugar." },
];

export const TRUST = [
  { title: "Conexión oficial de WhatsApp", text: "Usamos la API oficial de Meta, la misma que usan las empresas grandes." },
  { title: "Tú sigues mandando", text: "Ves todos los chats, pausas la IA en el que quieras y respondes tú. El asistente nunca actúa a tus espaldas." },
  { title: "No da consejos médicos ni legales", text: "Informa, agenda y toma datos. Tú le dices qué no debe responder y le enseñas a pasarte el chat cuando no sepa." },
];

export const STARTER_POINTS = [
  "Un asistente de IA que atiende tu WhatsApp todo el día",
  "Hasta 400 clientes al mes atendidos por la IA",
  "CRM por etapas, difusiones y plantillas en un solo lugar",
  "2.000 envíos masivos al mes",
  "Tu página web y tu agenda de citas, hechas con IA",
  "KPIs y diagnóstico de ventas con IA",
  "1 línea de WhatsApp y 3 personas en tu equipo",
  "Te ayudamos a conectar tu número",
];

// Bonuses that come with the plan. No terms, dates or amounts are promised here: those live in the agreement.
export const BONUSES = [
  { title: "Clases en vivo cada semana", text: "Para hacer crecer tu negocio con lo que funciona hoy." },
  { title: "Soporte desde la semana 1", text: "Alguien contigo desde el primer día." },
  { title: "Listo desde la semana 1", text: "Tu sistema funcionando, no en lista de espera." },
  { title: "Garantía de prueba", text: "Pruébalo con tranquilidad." },
  { title: "Comunidad para tus dudas", text: "Pregunta y aprende junto a otros usuarios." },
];

// Three questions, each one a pain the visitor already has. No figures or results the platform cannot back up.
export const FAQ = [
  {
    q: "¿Qué pasa cuando te escriben y estás con un paciente o un cliente?",
    a: "El asistente contesta al instante, a cualquier hora, con los precios y horarios que tú le enseñaste, y deja la cita pedida. Tú sigues atendiendo a quien tienes enfrente.",
  },
  {
    q: "¿Y los que preguntan el precio y nunca vuelven a escribir?",
    a: "Les vuelve a escribir por WhatsApp a quienes no contestaron y reactiva a los que se enfriaron. Todo se resuelve en el chat: cada persona queda en su etapa del CRM y te llega una notificación cuando alguien agenda una cita.",
  },
  {
    q: "¿Y si la IA le dice algo que no debe a un cliente?",
    a: "Tú le dices qué no debe responder, ves todos los chats y pausas la IA en el que quieras para responder tú. No da consejos médicos ni legales: informa, agenda y toma datos.",
  },
];

// ---- Landing B: the free class (/clase) ----

export const CLASS_STEPS = [
  { n: "1", title: "Enséñale a vender como tú", text: "Tus precios, tus horarios, tus preguntas: cómo cargarlos para que conteste como lo haría tu mejor vendedor." },
  { n: "2", title: "Conéctalo todo", text: "WhatsApp, CRM, agenda y página web en un solo sistema. Lo ves armado dentro de la plataforma." },
  { n: "3", title: "Déjalo trabajando y mídelo", text: "Que responda, agende y haga seguimiento solo, y tú veas cuántos clientes y citas te trae." },
];

/** What the class teaches, as short lines for the cover of /clase. */
export const CLASS_LEARN = [
  "Vender 24/7 con tu agente",
  "Crear tu sitio web",
  "Organizar tus clientes en un CRM",
  "Tener tu asistente personalizado",
  "Automatizar flujos que atraen clientes",
  "Medir y mejorar tus campañas",
];

/**
 * Who is behind Funnels Labs, for the «Quién soy» block of /clase. Only what Juan has said about himself: edit here.
 * `photo`: a file in public/landing (for example "/landing/juan.jpg"); empty shows the block without a photo.
 */
export const FOUNDER = {
  name: "Juan",
  role: "CEO de Funnels Labs",
  photo: "/landing/juan.jpg",
  credentials: [
    "Fui growth partner de Weibook y Bodytech",
    "He manejado más de 100 millones en presupuesto de pauta",
    "Domino WhatsApp API, automatización, Meta Ads y Google Ads",
    "Hoy te ayudo a escalar con inteligencia artificial en todos esos procesos",
  ],
  story: [
    "Soy Juan, CEO de Funnels Labs. Pasé años en growth marketing en Weibook y Bodytech: montando anuncios, manejando presupuestos de pauta, analizando cada número y optimizando objetivos hasta que la inversión se convirtiera en ventas.",
    "Ahí vi lo que se repite en casi todos los negocios: pagan por atraer gente y después nadie le contesta a tiempo, nadie le hace seguimiento y nadie sabe qué mejorar.",
    "Hoy le meto inteligencia artificial a todos esos procesos. Por eso creé Funnels Labs: para que tengas un sistema de ventas que atienda, ordene y mida por ti, sin armar un equipo gigante.",
  ],
};

/** The two bonus files that come with signing up for the class (served from public/bonos; regenerate with scripts/bonos/guia.cjs). */
export const CLASS_BONUS_GUIDE_URL = "https://funnelslabs.app/bonos/guia-skills-funnels-labs.pdf";
export const CLASS_BONUS_PROMPT_URL = "https://funnelslabs.app/bonos/prompt-maestro-web.txt";

export const CLASS_BONUSES = [
  { title: "Guía de 12 skills para tu negocio", text: "Listas para pegar en Claude: contenido, videos, anuncios, ventas, servicio al cliente, precios y más." },
  { title: "Prompt maestro para tu página web", text: "Elige tu nicho y Claude crea una página realista, con animaciones y lista para vender." },
];

/** The class, point by point: same six topics as the cover chips (CLASS_LEARN), each with a line that says what it is. */
export const CLASS_LEARN_DETAIL = [
  { title: "Vender 24/7 con tu agente", text: "Un agente de ventas que contesta a cualquier hora, con el tono de tu negocio." },
  { title: "Crear tu sitio web", text: "Tu página lista para recibir clientes, hecha con inteligencia artificial." },
  { title: "Organizar tus clientes en un CRM", text: "Cada cliente en su etapa, para saber a quién escribirle hoy." },
  { title: "Tener tu asistente personalizado", text: "Un asistente que te ayuda con las tareas del día a día de tu negocio." },
  { title: "Automatizar flujos que atraen clientes", text: "Respuestas y mensajes automáticos que atraen y atienden clientes." },
  { title: "Medir y mejorar tus campañas", text: "Qué medir en tus anuncios y qué ajustar para mejorar los resultados." },
];

/** «Detalles de la clase»: only what is true of how the class works today. */
export const CLASS_DETAILS = [
  { title: "Formato", text: "Clase en video, lista para ver cuando quieras." },
  { title: "Acceso", text: "Te llega al correo y por WhatsApp apenas te registras." },
  { title: "Qué necesitas", text: "Solo tu celular o tu computador con internet." },
  { title: "Qué recibes", text: "La clase y dos bonos: la guía de skills y el prompt maestro." },
  { title: "Después", text: "Si quieres, al terminar eliges el plan para armar tu sistema." },
];
