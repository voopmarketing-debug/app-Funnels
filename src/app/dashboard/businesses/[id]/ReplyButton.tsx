"use client";

export const REPLY_EVENT = "fl:reply-to";
export type ReplyTarget = { id: string; who: string; text: string };

/** "Responder" on a chat bubble: tells the composer (anywhere on the page) which message to quote. */
export function ReplyButton({ target }: { target: ReplyTarget }) {
  return (
    <button
      type="button"
      aria-label="Responder a este mensaje"
      title="Responder"
      onClick={() => window.dispatchEvent(new CustomEvent<ReplyTarget>(REPLY_EVENT, { detail: target }))}
      className="flex h-7 w-7 flex-none items-center justify-center rounded-full text-ink-faint opacity-60 transition hover:bg-surface-2 hover:text-ink hover:opacity-100 focus-visible:opacity-100 md:opacity-0 md:group-hover/msg:opacity-100"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
        <path d="M9 14L4 9l5-5" />
        <path d="M4 9h10a6 6 0 016 6v3" />
      </svg>
    </button>
  );
}
