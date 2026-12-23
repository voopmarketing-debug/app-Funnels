// Texts of the class registration landing (/clase). The examples inside the mock screens are illustrations, not real customers.

/** «Tu negocio es distinto»: one tab per kind of business, with the pain, what solves it and the result. */
export const NICHES = [
  {
    tab: "Clínicas y odontólogos",
    pain: "Los pacientes escriben fuera de horario para preguntar por una cita o un precio. Nadie responde hasta el día siguiente, y para entonces ya agendaron en otra clínica.",
    solves: ["Agente 24/7", "Agenda de citas", "Recordatorios"],
    result: "Cada paciente recibe respuesta al instante y la cita queda agendada, sin que nadie tenga que estar pegado al celular.",
  },
  {
    tab: "Estéticas y spas",
    pain: "Llegan muchas consultas por Instagram y WhatsApp, pero casi no hay seguimiento. Quien preguntó por un tratamiento y no agendó se pierde para siempre.",
    solves: ["Instagram y WhatsApp", "Seguimiento", "Difusiones"],
    result: "Cada interesada queda en su etapa y recibe seguimiento, y las promociones llegan a quienes sí les interesan.",
  },
  {
    tab: "Abogados",
    pain: "Entran consultas de todo tipo mezcladas con los casos que sí son tuyos. Pierdes horas filtrando, y quien de verdad te necesita ya escribió a otro despacho.",
    solves: ["Agente 24/7", "Filtro de consultas", "Agenda"],
    result: "Las consultas llegan ordenadas y con los datos tomados, y hablas solo con quien de verdad te sirve.",
  },
  {
    tab: "Empresas de servicios",
    pain: "Las cotizaciones y las visitas se quedan en el aire, y tu equipo pasa el día respondiendo lo mismo una y otra vez.",
    solves: ["Respuestas automáticas", "CRM por etapas", "Seguimiento"],
    result: "Tu equipo deja de repetir lo mismo y cada cliente sabe en qué etapa va su solicitud.",
  },
  {
    tab: "Agencias",
    pain: "Tus clientes pagan anuncios y los leads llegan a su WhatsApp, pero nadie los atiende a tiempo. Cada lead sin respuesta es plata de pauta desperdiciada.",
    solves: ["Leads de anuncios", "Agente 24/7", "Medición"],
    result: "Los leads de las campañas se atienden al instante y puedes mostrar qué anuncios sí traen clientes.",
  },
] as const;

/** «Lo que recibes a cambio»: where the customers write today and what the system does with each one. */
export const CHANNELS_TODAY = [
  { label: "WhatsApp", line: "¿Cuánto cuesta y tienen cupo?", tag: "sin responder" },
  { label: "Instagram", line: "Quiero más información", tag: "mensaje sin leer" },
  { label: "Facebook", line: "Comentario en tu publicación", tag: "sin respuesta" },
  { label: "Tu página web", line: "Formulario de contacto", tag: "esperando" },
];

export const SYSTEM_OUTPUT = [
  { label: "Conversación", value: "atendida al instante" },
  { label: "Cliente", value: "en su etapa del CRM" },
  { label: "Cita", value: "agendada" },
  { label: "Seguimiento", value: "programado" },
];

/** «Lo que verás en la clase»: three real parts of the platform. */
export const CLASS_CASES = [
  { title: "Tu agente atiende por ti.", text: "Contesta por WhatsApp a cualquier hora, con el tono de tu negocio, y pasa la conversación a una persona cuando hace falta." },
  { title: "Tus clientes, en orden.", text: "Un CRM con cada cliente en su etapa, para que tú y tu equipo sepan a quién escribirle hoy y qué decirle." },
  { title: "Tus anuncios, medidos.", text: "Qué anuncios traen conversaciones y clientes, y qué ajustar para mejorar los resultados de tus campañas." },
];

/** «Lo que pasa al registrarte» */
export const REGISTER_STEPS = [
  { title: "Te registras", text: "Con tu nombre y tu correo. Sin tarjeta." },
  { title: "Recibes tu clase y tus bonos", text: "Te llegan al correo y por WhatsApp: el link de la clase, la guía de 12 skills y el prompt maestro para tu página web." },
  { title: "La ves cuando quieras", text: "Y si al terminar quieres armar tu sistema, ahí mismo eliges tu plan." },
];
