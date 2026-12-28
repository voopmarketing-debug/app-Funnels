import type { ReactNode } from "react";

// Funnels Labs' own icons for the menu: one clean stroke and one solid piece in the brand's lime (the piece that tells
// what the section is about). On the active row, which is lime itself, that piece takes the colour of the text: see
// --ico in globals.css (.fl-nav-item[data-active]).

const lima = "var(--ico, var(--accent))";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="flex-none" aria-hidden="true">
      {children}
    </svg>
  );
}

/** A bell whose clapper is lit. */
export const BellIcon = () => (
  <Icon>
    <path d="M12 3a6 6 0 0 0-6 6c0 3.600-1.100 5.300-1.900 6.200-.6.700-.2 1.800.8 1.800h14.200c1 0 1.400-1.100.8-1.800C19.100 14.300 18 12.600 18 9a6 6 0 0 0-6-6Z" />
    <path d="M9.200 19.200h5.600a2.800 2.800 0 0 1-5.600 0Z" fill={lima} stroke="none" />
  </Icon>
);

/** The house with its door open. */
export const HomeIcon = () => (
  <Icon>
    <path d="M3.500 11 10.700 4.300a1.900 1.900 0 0 1 2.600 0L20.500 11M5.500 9.500V18a2.500 2.500 0 0 0 2.500 2.500h8a2.500 2.500 0 0 0 2.500-2.500V9.500" />
    <path d="M9.500 20.500V15a2.500 2.500 0 0 1 5 0v5.500Z" fill={lima} stroke="none" />
  </Icon>
);

/** The customer's bubble and, over it, the agent's answer. */
export const ChatIcon = () => (
  <Icon>
    <path d="M15.500 5.700A2.700 2.700 0 0 0 13 4H6.200A2.700 2.700 0 0 0 3.500 6.700v4.600A2.700 2.700 0 0 0 5 13.700V17l2.300-1.800" />
    <path d="M11.200 8.500h7.100A2.700 2.700 0 0 1 21 11.200v3.600a2.700 2.700 0 0 1-1.500 2.400V21l-3.600-3.500h-4.700a2.700 2.700 0 0 1-2.700-2.700v-3.600a2.700 2.700 0 0 1 2.700-2.700Z" fill={lima} stroke="none" />
  </Icon>
);

/** The bag of the store, with its label. */
export const OrdersIcon = () => (
  <Icon>
    <path d="M6.2 8.2h11.600l1.300 10a2.400 2.400 0 0 1-2.400 2.700H7.300a2.400 2.400 0 0 1-2.400-2.700Z" />
    <path d="M8.800 10.500V7a3.200 3.200 0 0 1 6.400 0v3.500" />
    <rect x="8.500" y="13.600" width="7" height="3.600" rx="1.800" fill={lima} stroke="none" />
  </Icon>
);

/** One message that reaches many. */
export const BroadcastIcon = () => (
  <Icon>
    <circle cx="5.800" cy="12" r="3" fill={lima} stroke="none" />
    <path d="M10.500 10.300 15 6.800M11 12h4M10.500 13.700l4.500 3.500" />
    <circle cx="18.300" cy="5.300" r="2.200" />
    <circle cx="18.300" cy="12" r="2.200" />
    <circle cx="18.300" cy="18.700" r="2.200" />
  </Icon>
);

/** A message with its blank to fill in. */
export const TemplateIcon = () => (
  <Icon>
    <path d="M6.500 3.500h11A2.500 2.500 0 0 1 20 6v9a2.500 2.500 0 0 1-2.500 2.500H11L6.500 21v-3.500A2.500 2.500 0 0 1 4 15V6a2.500 2.500 0 0 1 2.500-2.500Z" />
    <path d="M8 7.300h8M8 13.700h3" />
    <rect x="7.200" y="9" width="7.200" height="3" rx="1.500" fill={lima} stroke="none" />
  </Icon>
);

/** The board: a deal moving through its columns. */
export const BoardIcon = () => (
  <Icon>
    <rect x="3.200" y="4" width="4.800" height="16" rx="2.200" />
    <rect x="9.600" y="4" width="4.800" height="11" rx="2.200" />
    <rect x="15.200" y="3.100" width="6.400" height="8.200" rx="2.600" fill={lima} stroke="none" />
  </Icon>
);

/** Customers: one of them in front. */
export const ClientsIcon = () => (
  <Icon>
    <circle cx="9" cy="8" r="3.900" fill={lima} stroke="none" />
    <path d="M2.800 20c.3-3.700 2.800-6 6.200-6s5.900 2.300 6.200 6" />
    <path d="M15.500 4.600a3.500 3.500 0 0 1 0 6.800M18 14.600c1.900.9 3 2.800 3.200 5.400" />
  </Icon>
);

/** The robot of the landing. */
export const AgentIcon = () => (
  <Icon>
    <path d="M12 3.200V6M2.500 11.500v3M21.500 11.500v3" />
    <rect x="5" y="6" width="14" height="12.500" rx="4.800" />
    <rect x="7.600" y="9.300" width="8.800" height="5.400" rx="2.700" fill={lima} stroke="none" />
    <path d="M9 21.200h6" />
  </Icon>
);

/** A step that opens two paths. */
export const FlowIcon = () => (
  <Icon>
    <rect x="2.500" y="8.500" width="7" height="7" rx="2.400" fill={lima} stroke="none" />
    <path d="M9.500 12h2.200a2 2 0 0 0 2-2V8a2 2 0 0 1 1.800-2M11.700 12a2 2 0 0 1 2 2v2a2 2 0 0 0 1.800 2" />
    <rect x="15.500" y="3.300" width="5.700" height="5.400" rx="1.900" />
    <rect x="15.500" y="15.300" width="5.700" height="5.400" rx="1.900" />
  </Icon>
);

/** A post and its like. */
export const SocialIcon = () => (
  <Icon>
    <path d="M20 10.500V7a3.500 3.500 0 0 0-3.500-3.500h-9A3.500 3.500 0 0 0 4 7v9a3.500 3.500 0 0 0 3.500 3.500H10" />
    <path d="M7.500 14.500 10 11.800l1.800 1.700" />
    <circle cx="9" cy="8" r="1.100" />
    <path d="M17 21.300c-2.900-1.900-4.700-3.500-4.700-5.500a2.500 2.500 0 0 1 4.700-1.200 2.500 2.500 0 0 1 4.700 1.200c0 2-1.800 3.600-4.700 5.500Z" fill={lima} stroke="none" />
  </Icon>
);

/** A page with its button. */
export const WebsiteIcon = () => (
  <Icon>
    <rect x="3" y="4" width="18" height="16" rx="3.500" />
    <path d="M3 8.700h18M6.500 12.200h7" />
    <rect x="6" y="14.200" width="7.500" height="3.400" rx="1.700" fill={lima} stroke="none" />
  </Icon>
);

/** The gauge of the landing. */
export const GaugeIcon = () => (
  <Icon>
    <path d="M4.300 18.500a9 9 0 1 1 15.400 0" />
    <path d="M12 14.500 16 9" />
    <circle cx="12" cy="15" r="2.700" fill={lima} stroke="none" />
    <path d="M7 12.500h.01M9.200 8.700h.01" />
  </Icon>
);

/** What is left after costs: a coin going up. */
export const ProfitIcon = () => (
  <Icon>
    <path d="M12.500 5.200A8 8 0 1 0 19 12.500" />
    <path d="M13.200 10c-.4-.8-1.200-1.200-2.200-1.200-1.300 0-2.200.7-2.200 1.700 0 2.300 4.600 1.200 4.600 3.500 0 1-1 1.700-2.400 1.700-1.100 0-2-.5-2.400-1.300M11 7.500v1.300M11 15.700V17" />
    <path d="M18.200 2.600a.9.900 0 0 1 1.400 0l2.600 3.200c.5.600.1 1.500-.7 1.500H16.300c-.8 0-1.200-.9-.7-1.500Z" fill={lima} stroke="none" />
  </Icon>
);

/** The plug that connects WhatsApp for every client. */
export const PlugIcon = () => (
  <Icon>
    <path d="M9 2.800V7M15 2.800V7M12 17v4.200" />
    <path d="M5.500 7h13v3.800a6.200 6.200 0 0 1-13 0Z" fill={lima} stroke={lima} />
  </Icon>
);

/** The assistant's spark. */
export const SparkIcon = () => (
  <Icon>
    <path d="M10 3.500c.9 4.700 2.300 6.100 7 7-4.700.9-6.100 2.300-7 7-.9-4.700-2.300-6.100-7-7 4.700-.9 6.100-2.300 7-7Z" fill={lima} stroke="none" />
    <path d="M18.300 14.500c.4 2 .9 2.600 2.900 3-2 .4-2.500 1-2.900 3-.4-2-1-2.600-3-3 2-.4 2.600-1 3-3Z" strokeWidth="1.500" />
  </Icon>
);

/** News, out loud. */
export const NewsIcon = () => (
  <Icon>
    <path d="M4.700 9.500h3L14 5.200v13.600l-6.300-4.300h-3a1.700 1.700 0 0 1-1.700-1.700v-1.600a1.700 1.700 0 0 1 1.700-1.700ZM7 14.500l1 5" />
    <path d="M17 8.300a4.200 4.200 0 0 1 0 7.400Z" fill={lima} stroke={lima} />
  </Icon>
);

/** A person who answers: the headset. */
export const SupportIcon = () => (
  <Icon>
    <path d="M4.500 13v-1.500a7.500 7.500 0 0 1 15 0V13M19.500 17v.5a3 3 0 0 1-3 3h-2.700" />
    <rect x="2.700" y="12" width="4.600" height="6.400" rx="2.200" fill={lima} stroke="none" />
    <rect x="16.700" y="12" width="4.600" height="6.400" rx="2.200" fill={lima} stroke="none" />
  </Icon>
);

export const ExitIcon = () => (
  <Icon>
    <path d="M13 3.800H7.500A3 3 0 0 0 4.500 6.800v10.400a3 3 0 0 0 3 3H13M9.500 12H15" />
    <path d="M15 8.200c0-.9 1-1.300 1.600-.7l3.800 3.700a1.100 1.100 0 0 1 0 1.600l-3.800 3.700c-.6.600-1.600.2-1.600-.7Z" fill={lima} stroke="none" />
  </Icon>
);
