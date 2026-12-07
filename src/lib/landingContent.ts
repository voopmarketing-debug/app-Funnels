import { TRIAL_DAYS } from "@/lib/plans";

// The words of the offer landing (/oferta). Written the way the owner talks to
// a client: short sentences, concrete moments, nothing invented. No figures,
// reviews or results that the platform cannot back up.

export { AGENDA_CALL_URL } from "@/lib/constants";

export const AUDIENCE_LINE = ["Clínicas", "Odontólogos", "Estéticas", "Abogados", "Contadores", "Empresas de servicios"];

export const PAINS = [
  "Estás con un paciente o con un cliente y el WhatsApp se llena de preguntas por el precio. Cuando por fin contestas, ya agendaron con otro.",
  "Te escriben de noche, el domingo o en un festivo. Nadie responde hasta el lunes y, para entonces, ya se decidieron por quien sí contestó.",
  "Pasas la mañana repitiendo lo mismo: precios, horarios, dónde quedas, qué incluye. Y la agenda sigue con huecos.",
];

export const STEPS = [
  { n: "1", title: "Le enseñas tu negocio", text: "Escribes tus precios, tus horarios y las preguntas que más te hacen, como si le explicaras todo a alguien nuevo en la recepción." },
  { n: "2", title: "Conectamos tu WhatsApp", text: "Te acompañamos en una llamada de unos 30 a 45 minutos para conectar tu número oficial. No tienes que pelear con Meta." },
  { n: "3", title: "Empieza a agendar por ti", text: "Contesta al instante, a cualquier hora, y deja la cita pedida. Tú ves cada chat y puedes pausar la IA en el que quieras." },
];

/** `image` is the platform on a computer, `imageMobile` the same screen on a phone (both in dark mode). */
export type Benefit = { title: string; problem: string; solution: string; image: string; imageMobile: string; alt: string; width: number; height: number };

export const BENEFITS: Benefit[] = [
  {
    title: "Contesta en segundos y deja la cita agendada",
    problem: "Te preguntan precios y horarios a todas horas y no alcanzas a contestar: el que no recibe respuesta se va con la competencia.",
    solution: "El asistente responde con lo que tú le enseñaste, manda fotos y deja la cita pedida. También a las 10 de la noche, cuando ya cerraste.",
    image: "/landing/chat-d.jpg",
    imageMobile: "/landing/chat-m.jpg",
    width: 2160,
    height: 1350,
    alt: "Conversación abierta en el CRM, con el botón para pausar la IA",
  },
  {
    title: "Una página web que reserva por ti",
    problem: "Tu página está desactualizada, o ni tienes, y quien te encuentra en Google no sabe cómo pedir una cita.",
    solution: "La IA arma tu página en un minuto con tu estilo. Tú cambias textos y fotos sin saber diseñar, y trae un calendario donde la gente reserva sola.",
    image: "/landing/web-d.jpg",
    imageMobile: "/landing/web-m.jpg",
    width: 2160,
    height: 1350,
    alt: "Editor de páginas web con la vista previa",
  },
  {
    title: "Haz que vuelvan los clientes que ya no vienen",
    problem: "Los pacientes de antes no regresan porque nadie les escribe: limpiezas, controles y renovaciones se quedan sin agendar.",
    solution: "Mandas un aviso o una promoción a muchos contactos a la vez, con las plantillas que aprueba Meta. Por ejemplo, una campaña de limpieza a todos tus pacientes.",
    image: "/landing/difusiones-d.jpg",
    imageMobile: "/landing/difusiones-m.jpg",
    width: 2160,
    height: 1350,
    alt: "Lista de plantillas de WhatsApp con su estado de aprobación",
  },
  {
    title: "Sabes a quién llamar hoy",
    problem: "Las conversaciones se mezclan en el celular: no sabes quién pidió precio, quién ya agendó y a quién dejaste esperando.",
    solution: "Cada conversación queda guardada en su etapa: nuevo, interesado, agendado, ganado. Ves de un vistazo quién espera respuesta.",
    image: "/landing/crm-d.jpg",
    imageMobile: "/landing/crm-m.jpg",
    width: 2160,
    height: 1350,
    alt: "Tablero del CRM con las conversaciones por etapas",
  },
  {
    title: "Seguimiento automático, también desde Instagram y Facebook",
    problem: "Los clientes que no contestan se pierden, y quien comenta «info» en tus publicaciones se queda sin respuesta.",
    solution: "Armas flujos con botones y menús: seguimiento a quien no contestó, recordatorio de cita y respuesta automática a quien comenta en Instagram o Facebook.",
    image: "/landing/flujos-d.jpg",
    imageMobile: "/landing/flujos-m.jpg",
    width: 2160,
    height: 1350,
    alt: "Galería de plantillas de flujos y automatizaciones",
  },
  {
    title: "Pídele las cosas en vez de buscarlas en el panel",
    problem: "Cada cambio en la plataforma te quita tiempo que no tienes: una plantilla, un reporte, un ajuste.",
    solution: "Le escribes «crea una plantilla de bienvenida» o «muéstrame las métricas de la semana» y lo prepara. Tú apruebas antes de que cambie algo.",
    image: "/landing/asistente-d.jpg",
    imageMobile: "/landing/asistente-m.jpg",
    width: 2160,
    height: 1350,
    alt: "El asistente de Funnels abierto dentro del panel",
  },
];

export const SEGMENTS = [
  { title: "Clínicas y odontólogos", text: "Te escriben por el precio de la limpieza mientras tienes un paciente en la silla, y cuando contestas ya se fue. El asistente responde al momento y deja la valoración pedida." },
  { title: "Estéticas y spas", text: "Las clientas escriben de noche, cuando ya cerraste. El asistente contesta precios, manda fotos de los tratamientos y deja la cita agendada." },
  { title: "Abogados", text: "Entran consultas que no son tu caso mezcladas con las que sí. El asistente filtra, toma los datos y agenda la primera cita con quien de verdad te sirve." },
  { title: "Contadores", text: "En época de declaraciones te escriben cien personas con las mismas dudas. El asistente responde requisitos y plazos y agenda las asesorías." },
  { title: "Empresas de servicios", text: "Las cotizaciones y las visitas técnicas se quedan en el aire en WhatsApp. El asistente toma los datos, responde lo básico y agenda la visita." },
];

export const TRUST = [
  { title: "Conexión oficial de WhatsApp", text: "Usamos la API oficial de Meta, la misma que usan las empresas grandes." },
  { title: "Tú sigues mandando", text: "Ves todos los chats, pausas la IA en el que quieras y respondes tú. El asistente nunca actúa a tus espaldas." },
  { title: "No da consejos médicos ni legales", text: "Informa, agenda y toma datos. Tú le dices qué no debe responder y le enseñas a pasarte el chat cuando no sepa." },
];

export const STARTER_POINTS = [
  "Un asistente que contesta tu WhatsApp todo el día, con memoria de cada conversación",
  "Hasta 400 clientes atendidos por la IA al mes",
  "CRM por etapas, difusiones y plantillas de WhatsApp",
  "2.000 envíos masivos al mes",
  "Páginas web y agenda de citas creadas con IA",
  "Métricas de tu negocio y diagnóstico de ventas con IA",
  "1 línea de WhatsApp y hasta 3 personas en tu equipo",
  "Soporte por WhatsApp y acompañamiento para conectar tu número",
];

export const FAQ = [
  { q: "¿Cómo es la demostración?", a: "Es una videollamada gratis y sin compromiso. Respondes 3 preguntas rápidas, eliges el día y la hora, y te llega la confirmación por WhatsApp. En la llamada revisamos tu caso y te mostramos en vivo cómo dejar de perder clientes por no responder a tiempo." },
  { q: "¿Cómo funciona la prueba gratis?", a: `Tienes ${TRIAL_DAYS} días con el plan Starter completo. Creas tu cuenta y registras tu tarjeta en Mercado Pago, pero no te cobramos nada hasta que termina la prueba. Si antes no te sirve, cancelas y listo.` },
  { q: "¿De verdad hay que hacer una llamada?", a: "Te acompañamos en una llamada de 30 a 45 minutos para conectar tu número a la API oficial de Meta. Es lo único un poco técnico y lo hacemos juntos." },
  { q: "¿Pierdo el control de lo que dice?", a: "No. Ves todos los chats, pausas la IA en el que quieras y respondes tú. El asistente nunca actúa a tus espaldas." },
  { q: "¿Puede dar consejos médicos o legales?", a: "No. Está hecho para informar, agendar y tomar datos. Tú le dices qué no debe responder y puedes enseñarle a pasarte el chat cuando no sepa algo." },
  { q: "¿Cuántos clientes puedo atender?", a: "El plan Starter atiende hasta 400 clientes distintos al mes, y a cada uno le responde todas las veces que haga falta. Tu CRM guarda tus contactos sin que tengas que contarlos (el uso justo es de 20.000 en Starter). Si te quedas corto, agregas un paquete desde tu panel." },
  { q: "¿Cuántos mensajes masivos puedo enviar?", a: "Starter incluye 2.000 envíos al mes y Pro 10.000, por línea de WhatsApp. Se renuevan el día 1 de cada mes y se mandan con plantillas que aprueba Meta." },
  { q: "¿Puedo cancelar cuando quiera?", a: "Sí. Sigues con acceso hasta el final del periodo que ya pagaste, sin penalización." },
  { q: "¿Sirve para mi tipo de negocio?", a: "Si vives de citas y consultas (clínicas, odontólogos, estéticas, abogados, contadores, empresas de servicios), sí. Si tienes dudas, agenda una demostración y te decimos con honestidad si te conviene." },
];
