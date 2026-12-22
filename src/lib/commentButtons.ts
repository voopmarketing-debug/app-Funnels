// Buttons under the private messages of a comment auto-reply, and the follow-up
// messages after the first one (a small ManyChat-style flow). Messenger and
// Instagram show at most three buttons, with a title of up to 20 characters.
// Pure on purpose: the editor (a client component) and the server both use it.

/** A link button ({ text, url }) or a "next message" button ({ text, next: true }) the person taps to go on. */
export type PrivateButton = { text: string; url?: string; next?: boolean };
export type FlowStep = { text: string; buttons: PrivateButton[] };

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
    steps.push({ text, buttons: cleanPrivateButtons((item as { buttons?: unknown }).buttons, true) });
    if (steps.length === MAX_FLOW_MESSAGES - 1) break;
  }
  const last = steps.length - 1;
  if (last >= 0) steps[last] = { ...steps[last], buttons: steps[last].buttons.filter((b) => !b.next) };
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
