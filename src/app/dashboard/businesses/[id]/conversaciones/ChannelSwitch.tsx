import Link from "next/link";
import { FacebookGlyph, InstagramGlyph } from "../redes/icons";
import { WhatsAppLogo } from "../IntegrationLogos";
import { ListPicker, PickerArrow } from "./ListPicker";

export type ChatChannel = "whatsapp" | "facebook" | "instagram";

export const CHANNEL_NAME: Record<ChatChannel, string> = { whatsapp: "WhatsApp", facebook: "Messenger", instagram: "Instagram" };

/** The funnels to choose from, when the business has more than one (only WhatsApp chats have a funnel). */
export type ChatFunnels = { options: { id: string; name: string }[]; selectedId: string; defaultId: string };

// The strip beside the list: one icon per channel whose conversations can be shown (WhatsApp is the AI agent's;
// Messenger and Instagram are answered by people, and only the connected ones are offered) and the funnel at the end.
export function ChannelSwitch({
  businessId,
  active,
  facebook,
  instagram,
  funnels,
}: {
  businessId: string;
  active: ChatChannel;
  facebook: boolean;
  instagram: boolean;
  funnels?: ChatFunnels;
}) {
  const base = `/dashboard/businesses/${businessId}/conversaciones`;
  const items = [
    { key: "whatsapp" as const, href: base, show: true, icon: <WhatsAppLogo /> },
    { key: "facebook" as const, href: `${base}?canal=facebook`, show: facebook, icon: <FacebookGlyph /> },
    { key: "instagram" as const, href: `${base}?canal=instagram`, show: instagram, icon: <InstagramGlyph /> },
  ].filter((i) => i.show || i.key === active);
  const funnel = funnels && funnels.options.length > 1 ? funnels : null;
  return (
    <nav className="ch-canales" aria-label="Canales">
      {items.map((it) => (
        <Link key={it.key} href={it.href} aria-label={CHANNEL_NAME[it.key]} title={CHANNEL_NAME[it.key]} aria-current={active === it.key ? "page" : undefined} className="ch-canal">
          {it.icon}
        </Link>
      ))}
      {funnel && (
        <ListPicker
          label="Cambiar de embudo"
          value={funnel.selectedId}
          options={funnel.options.map((f) => ({ value: f.id, label: f.name, href: f.id === funnel.defaultId ? base : `${base}?pipeline=${f.id}` }))}
          className="ch-canal ch-embudo"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M7.5 12h9M10.5 17h3" />
          </svg>
          {funnel.selectedId !== funnel.defaultId && <i aria-hidden="true" />}
        </ListPicker>
      )}
    </nav>
  );
}

/** The list's title: the channel, and under it the agent (a menu when there are several) and the funnel, if not the usual one. */
export function ListHeading({
  channel,
  businesses,
  currentId,
  funnels,
}: {
  channel: ChatChannel;
  businesses: { id: string; name: string }[];
  currentId: string;
  funnels?: ChatFunnels;
}) {
  const agent = businesses.find((b) => b.id === currentId)?.name;
  const funnel = funnels && funnels.selectedId !== funnels.defaultId ? funnels.options.find((f) => f.id === funnels.selectedId)?.name : null;
  return (
    <div className="ch-nombre">
      <h1 className="ch-titulo">{CHANNEL_NAME[channel]}</h1>
      {agent && businesses.length > 1 ? (
        <ListPicker
          label="Cambiar de agente"
          value={currentId}
          options={businesses.map((b) => ({ value: b.id, label: b.name, href: `/dashboard/businesses/${b.id}/conversaciones` }))}
          className="ch-agente"
        >
          <span className="truncate">{agent}</span>
          <PickerArrow />
        </ListPicker>
      ) : (
        agent && <p className="ch-agente truncate">{agent}</p>
      )}
      {funnel && <p className="ch-agente truncate">Embudo: {funnel}</p>}
    </div>
  );
}

/** The magnifying glass of the search boxes. */
export const SearchGlyph = () => (
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className="flex-none" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4 4" />
  </svg>
);
