import type { StepType } from "@/lib/automations/flow";

// How each step is presented in the editor: its name, what it does in one
// line, and the colour family of its icon. The order is the order of the menu
// "Agrega el siguiente paso".

export type StepGroup = "mensajes" | "logica" | "datos" | "tiempo" | "control" | "integracion";

export const STEP_META: Record<StepType, { label: string; hint: string; group: StepGroup }> = {
  message: { label: "Mensaje", hint: "Envía un texto, con botones si quieres, o una plantilla aprobada.", group: "mensajes" },
  reaction: { label: "Reacción", hint: "Pone un emoji al último mensaje del cliente.", group: "mensajes" },
  comment: { label: "Comentario", hint: "Deja una nota interna que solo ve tu equipo.", group: "datos" },
  internal: { label: "Enviar mensaje interno", hint: "Avisa a tu equipo con una notificación.", group: "datos" },
  list: { label: "Mensaje de lista (WhatsApp)", hint: "Un menú de opciones; cada una lleva a un camino.", group: "mensajes" },
  ai_condition: { label: "Condición de IA", hint: "La IA entiende lo que dijo el cliente y elige el camino.", group: "logica" },
  pause: { label: "Esperar", hint: "Espera un tiempo (o hasta antes de una cita) y continúa.", group: "tiempo" },
  actions: { label: "Cambiar datos del contacto", hint: "Por detrás, sin escribirle al cliente: lo mueve de etapa, le pone etiquetas, guarda sus datos o pausa la IA.", group: "datos" },
  condition: { label: "Si pasa esto…", hint: "Elige un camino según etiquetas, etapa, hora, o si el cliente respondió.", group: "logica" },
  validation: { label: "Preguntar un dato", hint: "Pide un correo, teléfono o fecha y revisa que esté bien.", group: "logica" },
  goto: { label: "Ir a otro paso", hint: "Salta a otro punto del flujo.", group: "control" },
  start_flow: { label: "Iniciar otro flujo", hint: "Pasa la conversación a otro flujo.", group: "control" },
  http: { label: "Enviar a una URL", hint: "Avisa a otro sistema con los datos del lead.", group: "integracion" },
  round_robin: { label: "Round Robin", hint: "Reparte los leads por turnos entre los embudos del equipo.", group: "datos" },
  stop: { label: "Parar flujo", hint: "Termina el flujo aquí.", group: "control" },
};

export const MENU_ORDER: StepType[] = ["message", "reaction", "comment", "internal", "list", "ai_condition", "pause", "actions", "condition", "validation", "goto", "start_flow", "http", "round_robin", "stop"];

export const GROUP_COLOR: Record<StepGroup, string> = {
  mensajes: "linear-gradient(135deg, #3b82f6, #1d4ed8)",
  logica: "linear-gradient(135deg, #8b5cf6, #6d28d9)",
  datos: "linear-gradient(135deg, #16a34a, #0f6e35)",
  tiempo: "linear-gradient(135deg, #f59e0b, #d9620b)",
  control: "linear-gradient(135deg, #6b7280, #374151)",
  integracion: "linear-gradient(135deg, #06b6d4, #0e7490)",
};

export const ACTION_LABELS = {
  move_stage: "Mover el contacto a otra etapa",
  add_tag: "Ponerle una etiqueta",
  remove_tag: "Quitarle una etiqueta",
  set_name: "Guardar su nombre",
  set_email: "Guardar su correo",
  set_notes: "Agregar una nota",
  pause_ai: "Pausar la IA en este chat",
  resume_ai: "Reactivar la IA en este chat",
} as const;

/** The groups of the action menu, so it reads by what it touches. */
export const ACTION_GROUPS: { label: string; keys: (keyof typeof ACTION_LABELS)[] }[] = [
  { label: "En tu CRM", keys: ["move_stage", "add_tag", "remove_tag"] },
  { label: "En la ficha del contacto", keys: ["set_name", "set_email", "set_notes"] },
  { label: "La IA en este chat", keys: ["pause_ai", "resume_ai"] },
];

/** What each action does, in one plain sentence (shown under the menu). */
export const ACTION_HINTS: Record<keyof typeof ACTION_LABELS, string> = {
  move_stage: "Lo pasa a otra etapa de tu CRM; el cambio se ve en el tablero de ventas.",
  add_tag: "Lo marca con una etiqueta para encontrarlo y filtrarlo después. Si la etiqueta no existe, se crea sola.",
  remove_tag: "Le quita una etiqueta que tenía.",
  set_name: "Guarda ese nombre en la ficha del contacto.",
  set_email: "Guarda ese correo en la ficha del contacto.",
  set_notes: "Suma esa nota a la ficha del contacto. Solo la ve tu equipo.",
  pause_ai: "La IA deja de contestar en este chat: lo atiende tu equipo.",
  resume_ai: "La IA vuelve a contestar en este chat.",
};

export const RULE_FIELDS = [
  { field: "tag", label: "Etiqueta" },
  { field: "stage", label: "Etapa" },
  { field: "message", label: "Lo que escribió el cliente" },
  { field: "hour", label: "Hora del día" },
  { field: "appointment", label: "Cita agendada" },
  { field: "email", label: "Correo" },
  { field: "name", label: "Nombre" },
  { field: "replied", label: "El cliente respondió" },
] as const;

export const VALIDATION_LABELS = { email: "Un correo", phone: "Un teléfono", number: "Un número", date: "Una fecha (25/12/2026)", text: "Un texto" } as const;
