import { IconText } from "@/components/Icon";
import type { ReactNode } from "react";

// The picture on top of each template card: a pastel panel with a chat bubble
// that shows what the customer will actually read, the way Kommo's gallery
// does it. It is its own little illustration, so it keeps the same colours in
// light and dark mode.

export type Network = "whatsapp" | "instagram" | "facebook";
export type Art = {
  /** Pastel background and the stronger colour of the same family. */
  bg: string;
  ink: string;
  bubble: string;
  /** What the customer answers, or what the button says. */
  reply?: string;
  /** Options shown as buttons inside the bubble. */
  chips?: string[];
  sticker?: string;
};

export const NETWORK_LABEL: Record<Network, string> = { whatsapp: "WhatsApp", instagram: "Instagram", facebook: "Facebook" };

export function NetworkDot({ network, size = 22 }: { network: Network; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": true } as const;
  if (network === "whatsapp") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="12" fill="#25d366" />
        <path d="M12 5.8a6.2 6.2 0 0 0-5.3 9.4L5.8 18.2l3.1-.8A6.2 6.2 0 1 0 12 5.8Z" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M9.8 9.4c.3 1.9 1.9 3.5 3.9 4l.8-.9-1.2-.9-.6.4c-.7-.3-1.3-.9-1.6-1.6l.4-.6-.9-1.2-.8.8Z" fill="#fff" />
      </svg>
    );
  }
  if (network === "instagram") {
    return (
      <svg {...common}>
        <defs>
          <linearGradient id="ig-dot" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#f9a03f" />
            <stop offset="0.5" stopColor="#e1306c" />
            <stop offset="1" stopColor="#7b3fe4" />
          </linearGradient>
        </defs>
        <circle cx="12" cy="12" r="12" fill="url(#ig-dot)" />
        <rect x="6.5" y="6.5" width="11" height="11" rx="3.2" fill="none" stroke="#fff" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="2.6" fill="none" stroke="#fff" strokeWidth="1.5" />
        <circle cx="15.2" cy="8.8" r="0.9" fill="#fff" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="12" fill="#1877f2" />
      <path d="M13.2 19v-5.6h1.9l.3-2.2h-2.2V9.8c0-.6.2-1.1 1.1-1.1h1.2V6.8c-.2 0-.9-.1-1.7-.1-1.7 0-2.9 1-2.9 3v1.5H8.9v2.2h2V19h2.3Z" fill="#fff" />
    </svg>
  );
}

export function TemplateArt({ art, networks }: { art: Art; networks: Network[] }): ReactNode {
  return (
    <div className="relative h-44 overflow-hidden" style={{ backgroundColor: art.bg }} aria-hidden="true">
      <div className="absolute left-4 top-4 max-w-[68%] rounded-2xl rounded-bl-md bg-white px-3 py-2 text-[13px] font-semibold leading-snug text-[#1f2330]" style={{ boxShadow: `0 4px 0 ${art.ink}` }}>
        <p>{art.bubble}</p>
        {art.chips && (
          <div className="mt-1.5 space-y-1">
            {art.chips.slice(0, 3).map((c) => (
              <p key={c} className="rounded-md bg-[#eef0f4] px-2 py-1 text-center text-[11px] font-semibold text-[#4a5163]">
                {c}
              </p>
            ))}
          </div>
        )}
      </div>
      {art.sticker && (
        <span className="absolute right-3 top-3 text-4xl leading-none drop-shadow-sm" style={{ transform: "rotate(8deg)", color: art.ink }} aria-hidden="true">
          <IconText text={art.sticker} />
        </span>
      )}
      {art.reply && (
        <p className="absolute bottom-4 right-4 max-w-[62%] rounded-2xl rounded-br-md px-3 py-1.5 text-[12px] font-semibold leading-snug text-white" style={{ backgroundColor: art.ink }}>
          {art.reply}
        </p>
      )}
      <div className="absolute bottom-3 left-4 flex -space-x-1.5">
        {networks.map((n) => (
          <span key={n} className="rounded-full ring-2 ring-white/80">
            <NetworkDot network={n} />
          </span>
        ))}
      </div>
    </div>
  );
}
