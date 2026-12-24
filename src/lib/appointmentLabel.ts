/** "Mañana" · "3:00 p. m." — how the ficha says when a client's appointment is, in the reader's time zone. */
export function appointmentLabel(date: Date, now: Date, timeZone: string): { day: string; time: string; past: boolean } {
  const key = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
  // Whole calendar days between both dates, whatever the hour.
  const days = Math.round((Date.parse(key(date)) - Date.parse(key(now))) / 86_400_000);
  const relative = { "-1": "Ayer", "0": "Hoy", "1": "Mañana" }[String(days)];
  const sameYear = key(date).slice(0, 4) === key(now).slice(0, 4);
  const long = new Intl.DateTimeFormat("es-CO", {
    timeZone,
    ...(days > 1 && days < 7 ? { weekday: "long" as const } : {}),
    day: "numeric",
    month: days > 1 && days < 7 ? "short" : "long",
    ...(sameYear ? {} : { year: "numeric" as const }),
  }).format(date);
  const time = new Intl.DateTimeFormat("es-CO", { timeZone, hour: "numeric", minute: "2-digit", hour12: true }).format(date);
  const day = relative ?? long;
  return { day: day.charAt(0).toUpperCase() + day.slice(1), time, past: date.getTime() < now.getTime() };
}
