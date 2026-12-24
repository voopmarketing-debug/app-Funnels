import { contactInitial } from "@/lib/contactDisplay";

/** The contact's initial (or a silhouette when the name has no letters) in the look of Conversaciones. */
export function ChatAvatar({ name, phone }: { name: string | null | undefined; phone: string }) {
  return (
    <span aria-hidden="true" className="ch-av">
      {name?.match(/[\p{L}\p{N}]/u) ? (
        contactInitial(name, phone).slice(0, 1)
      ) : (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" />
        </svg>
      )}
    </span>
  );
}
