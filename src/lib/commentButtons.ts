// Buttons under the private messages of a comment auto-reply, and the follow-up
// messages after the first one (a small ManyChat-style flow). Messenger and
// Instagram show at most three buttons, with a title of up to 20 characters.
// Pure on purpose: the editor (a client component) and the server both use it.

/** A link button ({ text, url }) or a "next message" button ({ text, next: true }) the person taps to go on. */
export type PrivateButton = { text: string; url?: string; next?: boolean };
export type FlowStep = {
  text: string;
  buttons: PrivateButton[];
  /** Seconds to wait before sending this message (after the tap, or after the message before it when that one goes on by itself). */
  delay?: number;
  /** After this message, the next one goes out by itself (no tap needed). */
  auto?: boolean;
};

/** The pauses people can choose, in seconds. Up to 23 hours: after 24 Meta no longer lets us write. */
export const DELAY_OPTIONS: { seconds: number; label: string }[] = [
  { seconds: 0, label: "Sin pausa" },
  { seconds: 3, label: "3 segundos" },
  { seconds: 5, label: "5 segundos" },
  { seconds: 10, label: "10 segundos" },
  { seconds: 20, label: "20 segundos" },
  { seconds: 60, label: "1 minuto" },
  { seconds: 300, label: "5 minutos" },
  { seconds: 1800, label: "30 minutos" },
  { seconds: 3600, label: "1 hora" },
  { seconds: 21600, label: "6 horas" },
  { seconds: 82800, label: "23 horas" },
];
/** Pauses up to this long are waited inside the request; longer ones are scheduled. */
export const INLINE_DELAY_SECONDS = 20;

const nearestDelay = (value: unknown): number => {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return DELAY_OPTIONS.reduce((best, o) => (Math.abs(o.seconds - n) < Math.abs(best - n) ? o.seconds : best), 0);
};

export const MAX_PRIVATE_BUTTONS = 3;
export const MAX_BUTTON_TITLE = 20;
/** The first private message plus its follow-ups. */
export const MAX_FLOW_MESSAGES = 15;
/** A message with buttons is a "button template": Meta allows 640 characters. */
export const MAX_BUTTON_TEXT = 640;
export const MAX_STEP_TEXT = 1000;

/** The buttons that are complete and valid (https link, or a next-message button when `allowNext`); anything else is dropped. */
export function cleanPrivateButtons(value: unknown, allowNext = false): PrivateButton[] {
  if (!Array.isArray(value)) return [];
  const out: PrivateButton[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const text = String((item as { text?: unknown }).text ?? "").trim().slice(0, MAX_BUTTON_TITLE);
    if (!text) continue;
    if (allowNext && (item as { next?: unknown }).next === true) {
      out.push({ text, next: true });
    } else {
      const raw = String((item as { url?: unknown }).url ?? "").trim();
      if (!raw) continue;
      let url: URL;
      try {
        url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      } catch {
        continue;
      }
      if (url.protocol !== "https:" && url.protocol !== "http:") continue;
      out.push({ text, url: url.toString() });
    }
    if (out.length === MAX_PRIVATE_BUTTONS) break;
  }
  return out;
}

/**
 * The follow-up messages: empty ones are dropped, at most MAX_FLOW_MESSAGES - 1 are kept, and "next" buttons only
 * stay where there is a message after them (the last message can only have links).
 */
export function cleanFlowSteps(value: unknown): FlowStep[] {
  if (!Array.isArray(value)) return [];
  const steps: FlowStep[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const text = String((item as { text?: unknown }).text ?? "").trim().slice(0, MAX_STEP_TEXT);
    if (!text) continue;
    const delay = nearestDelay((item as { delay?: unknown }).delay);
    const auto = (item as { auto?: unknown }).auto === true;
    // A message that goes on by itself has no «siguiente» button: the next one does not wait for a tap.
    const buttons = cleanPrivateButtons((item as { buttons?: unknown }).buttons, true).filter((b) => !(auto && b.next));
    steps.push({ text, buttons, ...(delay ? { delay } : {}), ...(auto ? { auto: true } : {}) });
    if (steps.length === MAX_FLOW_MESSAGES - 1) break;
  }
  const last = steps.length - 1;
  if (last >= 0) {
    const { auto: _auto, ...rest } = steps[last];
    steps[last] = { ...rest, buttons: rest.buttons.filter((b) => !b.next) };
  }
  return steps;
}

/** The buttons of the first message: "next" ones only count when there are follow-up messages. */
export function cleanFirstButtons(value: unknown, hasSteps: boolean): PrivateButton[] {
  return cleanPrivateButtons(value, hasSteps);
}

/** What the button payload says when tapped: rule `ruleId`, go to message number `index` (1 = the first follow-up). */
export function flowPayload(ruleId: string, index: number): string {
  return `cf:${ruleId}:${index}`;
}

export function parseFlowPayload(payload: unknown): { ruleId: string; index: number } | null {
  const m = typeof payload === "string" ? /^cf:([A-Za-z0-9_-]{8,64}):(\d{1,2})$/.exec(payload) : null;
  if (!m) return null;
  const index = Number(m[2]);
  return index >= 1 && index < MAX_FLOW_MESSAGES ? { ruleId: m[1], index } : null;
}
