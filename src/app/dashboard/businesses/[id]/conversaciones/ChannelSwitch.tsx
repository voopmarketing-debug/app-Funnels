import Link from "next/link";
import { FacebookGlyph, InstagramGlyph } from "../redes/icons";

// WhatsApp | Messenger | Instagram: the channel whose conversations are shown. WhatsApp is the AI agent's; Messenger and
// Instagram are answered by people. Only the connected ones are offered.
export function ChannelSwitch({ businessId, active, facebook, instagram }: { businessId: string; active: "whatsapp" | "facebook" | "instagram"; facebook: boolean; instagram: boolean }) {
  if (!facebook && !instagram) return null;
  const base = `/dashboard/businesses/${businessId}/conversaciones`;
  const items = [
    { key: "whatsapp" as const, label: "WhatsApp", href: base, show: true, icon: null },
    { key: "facebook" as const, label: "Messenger", href: `${base}?canal=facebook`, show: facebook, icon: <FacebookGlyph /> },
    { key: "instagram" as const, label: "Instagram", href: `${base}?canal=instagram`, show: instagram, icon: <InstagramGlyph /> },
  ].filter((i) => i.show);
  return (
    <div className="flex flex-nowrap items-center gap-1" role="tablist" aria-label="Canal">
      {items.map((it) => (
        <Link
          key={it.key}
          href={it.href}
          role="tab"
          aria-selected={active === it.key}
          className={`inline-flex min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-semibold transition [&_svg]:h-3 [&_svg]:w-3 [&_svg]:flex-none ${
            active === it.key ? "bg-accent/15 text-accent ring-1 ring-accent/40" : "border border-border text-ink-muted hover:bg-surface-2 hover:text-ink"
          }`}
        >
          {it.icon}
          {it.label}
        </Link>
      ))}
    </div>
  );
}
