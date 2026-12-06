// What may be shown to a person from an error caught in a server action.
// Our own errors are short Spanish sentences written for the reader and pass
// through; anything that looks internal (database or Prisma text, stack
// lines, hosts, long tokens) is replaced by the generic fallback, so a failure
// never hands out how the app is built.

const INTERNAL = /prisma|invalid `|constraint|foreign key|unique|ECONN|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up|\bat\s+\S+\s+\(|node_modules|\.tsx?:\d+|\bSELECT\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b|postgres|bearer\s|access_token|[A-Za-z0-9_-]{40,}/i;

export function safeMessage(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  const message = err.message.trim();
  if (!message || message.length > 300 || INTERNAL.test(message)) return fallback;
  return message;
}
