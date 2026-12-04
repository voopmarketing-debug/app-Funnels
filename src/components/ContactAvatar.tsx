import { contactInitial, isBsuid } from "@/lib/contactDisplay";

// WhatsApp doesn't hand over customers' profile photos, so — like WhatsApp
// itself for contacts without one — each chat gets a stable colour picked from
// its phone, with the initial (or a generic silhouette when the name has no
// letters) so conversations are recognisable at a glance.
const PALETTE = [
  "#0ea5a4", "#2563eb", "#7c3aed", "#db2777", "#ea580c",
  "#ca8a04", "#16a34a", "#0891b2", "#9333ea", "#dc2626",
];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const SIZES = {
  sm: "h-8 w-8 text-[12px]",
  md: "h-9 w-9 text-xs",
  lg: "h-10 w-10 text-sm",
  xl: "h-12 w-12 text-base",
} as const;

export function ContactAvatar({
  name,
  phone,
  size = "lg",
  className = "",
}: {
  name: string | null | undefined;
  phone: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const color = PALETTE[hash(phone) % PALETTE.length];
  const hasLetter = !!name?.match(/[\p{L}\p{N}]/u);
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: color }}
      className={`fl-mono inline-flex flex-none select-none items-center justify-center rounded-full font-bold text-white ${SIZES[size]} ${className}`}
    >
      {hasLetter ? (
        contactInitial(name, phone).slice(0, 1)
      ) : (
        <svg viewBox="0 0 24 24" className="h-[60%] w-[60%]" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" />
        </svg>
      )}
    </span>
  );
}

export { isBsuid };
