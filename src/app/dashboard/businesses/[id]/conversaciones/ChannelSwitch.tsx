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
    <div className="flex flex-wrap gap-1" role="tablist" aria-label="Canal">
      {items.map((it) => (
        <Link
          key={it.key}
          href={it.href}
          role="tab"
          aria-selected={active === it.key}
          className="ch-filtro flex-auto justify-center !gap-1 !px-1.5 !text-xs [&_svg]:h-3 [&_svg]:w-3 [&_svg]:flex-none"
        >
          {it.icon}
          {it.label}
        </Link>
      ))}
    </div>
  );
}
