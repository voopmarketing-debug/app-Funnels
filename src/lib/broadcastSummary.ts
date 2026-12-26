// How a broadcast is told in words: its name, when it goes out and what happened with it.

const TZ = "America/Bogota";

export function formatBroadcastWhen(date: Date): string {
  return new Intl.DateTimeFormat("es-CO", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(date);
}

/** "recordatorio_cita" → "Recordatorio cita"; without a template, how the message starts. */
export function broadcastTitle(templateName: string | null, message: string): string {
  if (templateName) {
    const text = templateName.replace(/[_-]+/g, " ").trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  const line = message.replace(/\s+/g, " ").trim();
  return line.length > 48 ? `${line.slice(0, 47).replace(/[\s.,;:¿¡]+$/, "")}…` : line || "Difusión";
}

export function people(n: number): string {
  return `${n.toLocaleString("es-CO")} ${n === 1 ? "persona" : "personas"}`;
}

export type SummaryPart = { text: string; tone?: "fuerte" | "lima" };
export type BroadcastNumbers = {
  status: string;
  total: number;
  sent: number;
  /** Confirmed by WhatsApp as received. Its notices take a while, so right after sending this can still be 0. */
  delivered: number;
  replied: number;
  failReason: string | null;
};

/** The one sentence of each broadcast in the list. */
export function broadcastSummary(b: BroadcastNumbers): { parts: SummaryPart[]; state: "bien" | "mal" | "espera" } {
  if (b.status === "SCHEDULED") return { state: "espera", parts: [{ text: "Le llegará a " }, { text: people(b.total), tone: "fuerte" }] };
  if (b.status === "SENDING") return { state: "espera", parts: [{ text: "Se está enviando a " }, { text: people(b.total), tone: "fuerte" }] };
  if (b.status === "FAILED") return { state: "mal", parts: [{ text: `No se envió. ${b.failReason ?? ""}`.trim() }] };
  // Someone who answered did get it, even when WhatsApp never sent the notice.
  const arrived = Math.max(b.delivered, b.replied);
  if (b.sent === 0 && arrived === 0) return { state: "mal", parts: [{ text: "No le llegó a nadie" }] };
  return {
    state: "bien",
    parts: [
      { text: arrived > 0 ? "Le llegó a " : "Se envió a " },
      { text: people(arrived > 0 ? arrived : b.sent), tone: "fuerte" },
      { text: " y " },
      b.replied > 0 ? { text: `${b.replied.toLocaleString("es-CO")} te ${b.replied === 1 ? "respondió" : "respondieron"}`, tone: "lima" } : { text: "nadie ha respondido todavía" },
    ],
  };
}
