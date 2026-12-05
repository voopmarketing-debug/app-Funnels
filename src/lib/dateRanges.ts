// Split out from analytics.ts so client components (the range <select>) can
// import these without pulling in prisma/pg, which only works server-side.
export type DateRangeKey = "today" | "yesterday" | "7d" | "15d" | "30d";

export const DATE_RANGE_OPTIONS: { key: DateRangeKey; label: string }[] = [
  { key: "today", label: "Hoy" },
  { key: "yesterday", label: "Ayer" },
  { key: "7d", label: "Últimos 7 días" },
  { key: "15d", label: "Últimos 15 días" },
  { key: "30d", label: "Últimos 30 días" },
];

export function isDateRangeKey(value: string): value is DateRangeKey {
  return DATE_RANGE_OPTIONS.some((o) => o.key === value);
}

// A range picked on the calendar: whole days, both included (YYYY-MM-DD).
export type CustomRange = { since: string; until: string };
export type RangeInput = DateRangeKey | CustomRange;

/** The longest custom range: a quarter of daily data is plenty and keeps the page fast. */
export const MAX_CUSTOM_DAYS = 92;

const DAY_MS = 86_400_000;
const isDay = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

/** The ?desde=&hasta= days as a range ending no later than `today`, or null when they are missing or invalid. */
export function parseCustomRange(desde: string | undefined, hasta: string | undefined, today: string): CustomRange | null {
  if (!isDay(desde) || !isDay(hasta)) return null;
  let since = desde;
  let until = hasta < today ? hasta : today;
  if (since > until) [since, until] = [until, since];
  const oldest = new Date(Date.parse(`${until}T00:00:00Z`) - (MAX_CUSTOM_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
  if (since < oldest) since = oldest;
  return { since, until };
}
