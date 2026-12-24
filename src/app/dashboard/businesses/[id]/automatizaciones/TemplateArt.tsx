import type { ReactNode } from "react";

// The picture on top of each template card: a chat bubble with what the
// customer will actually read, on one of the brand's three surfaces.

export type Network = "whatsapp" | "instagram" | "facebook";
export type Art = {
  bubble: string;
  /** What the customer answers, or what the button says. */
  reply?: string;
  /** Options shown as buttons inside the bubble. */
  chips?: string[];
};

export const NETWORK_LABEL: Record<Network, string> = { whatsapp: "WhatsApp", instagram: "Instagram", facebook: "Facebook" };

export function NetworkDot({ network, size = 22 }: { network: Network; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": true } as const;
  if (network === "whatsapp") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="12" fill="#0b0d0b" />
        <path d="M12 5.8a6.2 6.2 0 0 0-5.3 9.4L5.8 18.2l3.1-.8A6.2 6.2 0 1 0 12 5.8Z" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M9.8 9.4c.3 1.9 1.9 3.5 3.9 4l.8-.9-1.2-.9-.6.4c-.7-.3-1.3-.9-1.6-1.6l.4-.6-.9-1.2-.8.8Z" fill="#fff" />
      </svg>
    );
  }
  if (network === "instagram") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="12" fill="#0b0d0b" />
        <rect x="6.5" y="6.5" width="11" height="11" rx="3.2" fill="none" stroke="#fff" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="2.6" fill="none" stroke="#fff" strokeWidth="1.5" />
        <circle cx="15.2" cy="8.8" r="0.9" fill="#fff" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="12" fill="#0b0d0b" />
      <path d="M13.2 19v-5.6h1.9l.3-2.2h-2.2V9.8c0-.6.2-1.1 1.1-1.1h1.2V6.8c-.2 0-.9-.1-1.7-.1-1.7 0-2.9 1-2.9 3v1.5H8.9v2.2h2V19h2.3Z" fill="#fff" />
    </svg>
  );
}

export function TemplateArt({ art, networks, tone }: { art: Art; networks: Network[]; tone: "lima" | "gris" | "oscuro" }): ReactNode {
  return (
    <div className="au-arte" data-tono={tone} aria-hidden="true">
      <div className="au-arte-g">
        <p>{art.bubble}</p>
        {art.chips?.slice(0, 3).map((c) => (
          <p key={c} className="au-arte-b">
            {c}
          </p>
        ))}
      </div>
      {art.reply && <p className="au-arte-r">{art.reply}</p>}
      <div className="au-arte-n">
        {networks.map((n) => (
          <NetworkDot key={n} network={n} />
        ))}
      </div>
    </div>
  );
}
