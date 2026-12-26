// Seeded once per business when it's created; after that, the business owns
// and can freely rename/add/delete/reorder its own stages.
export const DEFAULT_PIPELINE_STAGE_NAMES = [
  "Nuevo",
  "En conversación",
  "Interesado",
  "Ganado",
  "Perdido",
];

// Tailwind class fragments cycled by column position — kept to the brand's
// existing palette (accent lime, accent-secondary grey, error red) instead
// of introducing new colors, and independent of whatever the business names
// its stages.
const STAGE_COLOR_PALETTE: { dot: string; border: string }[] = [
  { dot: "bg-ink-faint", border: "border-border" },
  { dot: "bg-accent-secondary", border: "border-accent-secondary/50" },
  { dot: "bg-accent", border: "border-accent/50" },
  { dot: "bg-accent", border: "border-accent" },
  { dot: "bg-error", border: "border-error/50" },
];

export function stageStyle(position: number): { dot: string; border: string } {
  return STAGE_COLOR_PALETTE[position % STAGE_COLOR_PALETTE.length];
}

export type StageTone = {
  tone: "ganada" | "perdida" | "a" | "b" | "c";
  icon: "check" | "eyeOff" | "chat" | "star" | "heart" | "calendar" | "clock" | "person";
};

/**
 * Colour and icon of each stage's bar on the board: the sale is lime, the lost one coral and the rest take turns, so
 * two neighbours never look the same. The icon follows the name the business gave the stage.
 */
export function stageTones(names: string[]): StageTone[] {
  let turn = 0;
  return names.map((name) => {
    const n = name.toLowerCase();
    if (isWonStage(name)) return { tone: "ganada", icon: "check" };
    if (/perdid|descart|\bno\b/.test(n)) return { tone: "perdida", icon: "eyeOff" };
    const tone = (["a", "b", "c"] as const)[turn++ % 3];
    if (/cita|agend|demo|reuni/.test(n)) return { tone, icon: "calendar" };
    if (/contest|espera|seguim|pendient/.test(n)) return { tone, icon: "clock" };
    if (/conversa|chat|contact/.test(n)) return { tone, icon: "chat" };
    if (/nuev|entrante/.test(n)) return { tone, icon: "star" };
    if (/interes|calific/.test(n)) return { tone, icon: "heart" };
    return { tone, icon: "person" };
  });
}

/** The stage where the sale is closed: the board paints it lime. Businesses name it their own way. */
export function isWonStage(name: string): boolean {
  const n = name.toLowerCase();
  return !/\bno\b|perdid/.test(n) && /ganad|vendid|compr[oó]|pagad|pag[oó]\b|cerrad|cliente/.test(n);
}
