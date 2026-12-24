"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, use, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { FunnelsLogoBadge } from "@/components/FunnelsLogoMark";
import { AgentIcon, BoardIcon, BroadcastIcon, ChatIcon, ClientsIcon, ExitIcon, FlowIcon, GaugeIcon, HomeIcon, NewsIcon, PlugIcon, ProfileIcon, ProfitIcon, SocialIcon, SparkIcon, SupportIcon, TemplateIcon, WebsiteIcon } from "@/components/MenuIcons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SUPPORT_WHATSAPP_LINK } from "@/lib/constants";
import { NAV_PINNED_KEY, navPinned } from "@/lib/theme";

function MenuIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="flex-none">
      <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="flex-none">
      <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// "Dejarlo abierto": remembered in this browser and mirrored on <html data-nav="fija">, which is what the CSS reads
// (lib/theme.ts sets it before the first paint, so the page never jumps).
const pinnedListeners = new Set<() => void>();
function subscribePinned(cb: () => void) {
  pinnedListeners.add(cb);
  return () => {
    pinnedListeners.delete(cb);
  };
}
function setNavPinned(pinned: boolean) {
  if (pinned) document.documentElement.setAttribute("data-nav", "fija");
  else document.documentElement.removeAttribute("data-nav");
  try {
    window.localStorage.setItem(NAV_PINNED_KEY, pinned ? "1" : "0");
  } catch {
    // Blocked storage: the choice lasts until the page reloads.
  }
  pinnedListeners.forEach((cb) => cb());
}

function PinButton({ atTop = false }: { atTop?: boolean }) {
  const pinned = useSyncExternalStore(subscribePinned, navPinned, () => false);
  return (
    <button
      type="button"
      onClick={(e) => {
        setNavPinned(!pinned);
        e.currentTarget.blur();
      }}
      aria-pressed={pinned}
      title={pinned ? "Plegar el menú" : "Dejarlo abierto"}
      aria-label={pinned ? "Plegar el menú" : "Dejarlo abierto"}
      className={atTop ? "fl-nav-pin fl-nav-text" : "fl-nav-item"}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className={`flex-none transition-transform ${pinned ? "rotate-180" : ""}`} aria-hidden="true">
        <path d="M5 5v14M10 12h10M15.5 7.5 20 12l-4.500 4.500" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!atTop && <span className="fl-nav-text">{pinned ? "Plegar el menú" : "Dejarlo abierto"}</span>}
    </button>
  );
}

type NavItem = { href: string; label: string; icon: React.ReactNode; active: boolean; badge?: number | Promise<number> };

function UnreadBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="fl-nav-badge bg-[var(--status-bad,#d03b3b)] text-white" aria-label={`${count} sin leer`}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

/** The count arrives later than the page: the badge shows up when it does. */
function AsyncUnreadBadge({ promise }: { promise: Promise<number> }) {
  return <UnreadBadge count={use(promise)} />;
}
type NavGroup = { id: string; title: string; items: NavItem[] };

/** Every option is always in sight: a group is only a title over its links. */
function NavGroupSection({ group }: { group: NavGroup }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="fl-nav-title px-3 pb-0.5 pt-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
        <span className="fl-nav-text">{group.title}</span>
      </p>
      <div className="flex flex-col gap-1">
        {group.items.map((item) => (
          <Link key={item.href} href={item.href} className="fl-nav-item" data-active={item.active}>
            {item.icon}
            <span className="fl-nav-text">{item.label}</span>
            {typeof item.badge === "number" ? (
              <UnreadBadge count={item.badge} />
            ) : item.badge ? (
              <Suspense fallback={null}>
                <AsyncUnreadBadge promise={item.badge} />
              </Suspense>
            ) : null}
          </Link>
        ))}
      </div>
    </div>
  );
}

// The link list, shared by the always-visible desktop <aside> and the
// slide-in mobile drawer below — kept in one place so the two never drift
// out of sync with each other.
function NavLinks({
  isAgencyAdmin,
  primaryBusinessId,
  pathname,
  unreadChats,
  onSignOut,
  rail = false,
}: {
  isAgencyAdmin: boolean;
  primaryBusinessId: string | null;
  pathname: string;
  /** The desktop menu (always unfolded, rows that share the whole height). */
  rail?: boolean;
  unreadChats: number | Promise<number>;
  onSignOut: () => Promise<void>;
}) {
  const isActive = (href: string) => (href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href));

  // On a short screen the list scrolls: the section the person is in stays in sight.
  const listRef = useRef<HTMLElement>(null);
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [pathname]);

  const biz = primaryBusinessId ? `/dashboard/businesses/${primaryBusinessId}` : null;
  // Inicio is the agent's own page (connect WhatsApp, instructions, catalog, team: what is filled in first).
  const homeActive = biz
    ? pathname.startsWith("/dashboard/agentes") ||
      pathname === "/dashboard/businesses/new" ||
      pathname === biz ||
      pathname.startsWith(`${biz}/productos`) ||
      pathname.startsWith(`${biz}/inventario`)
    : pathname === "/dashboard";
  const item = (href: string, label: string, icon: React.ReactNode, active = isActive(href), badge?: number | Promise<number>): NavItem => ({ href, label, icon, active, badge });

  // Empty groups (a login without a business, or a non-agency login) drop out.
  const groups: NavGroup[] = [
    {
      id: "comunicaciones",
      title: "Comunicaciones",
      items: [
        biz && item(`${biz}/conversaciones`, "Conversaciones", <ChatIcon />, undefined, unreadChats),
        biz && item(`${biz}/difusiones`, "Difusiones", <BroadcastIcon />),
        biz && item(`${biz}/templates`, "Plantillas", <TemplateIcon />),
      ].filter((x): x is NavItem => !!x),
    },
    {
      id: "ventas",
      title: "Ventas",
      items: [biz && item(`${biz}/crm`, "CRM", <BoardIcon />), isAgencyAdmin && item("/dashboard/clients", "Clientes", <ClientsIcon />)].filter(
        (x): x is NavItem => !!x,
      ),
    },
    {
      id: "ia",
      title: "IA y flujos",
      items: [
        // The agent's setup page (connections, instructions, catalog, team) for
        // the current business; the list of every agent is one click away from there.
        // The day-to-day summary of the agent (what Inicio used to be): messages today, first steps, appointments, news.
        biz && item("/dashboard", "Agente de ventas IA", <AgentIcon />),
        biz && item(`${biz}/automatizaciones`, "Automatizaciones", <FlowIcon />),
      ].filter((x): x is NavItem => !!x),
    },
    {
      id: "marketing",
      title: "Marketing",
      items: [biz && item(`${biz}/redes`, "Redes sociales", <SocialIcon />), biz && item(`${biz}/website`, "Sitio web", <WebsiteIcon />)].filter(
        (x): x is NavItem => !!x,
      ),
    },
    {
      id: "analisis",
      title: "Análisis",
      items: [biz && item(`${biz}/analytics`, "KPIs", <GaugeIcon />), isAgencyAdmin && item("/dashboard/rentabilidad", "Rentabilidad", <ProfitIcon />)].filter(
        (x): x is NavItem => !!x,
      ),
    },
    {
      id: "integraciones",
      title: "Integraciones",
      items: [isAgencyAdmin && item("/dashboard/meta", "Conexión Meta", <PlugIcon />)].filter((x): x is NavItem => !!x),
    },
  ].filter((g) => g.items.length > 0);

  // The desktop rows share the whole height of the screen (globals.css divides it by these two numbers): notifications,
  // Inicio, every section, and the ones at the foot (Novedades is only for the agency).
  const railRows = 2 + groups.reduce((n, g) => n + g.items.length, 0) + 4 + (isAgencyAdmin ? 1 : 0);
  useEffect(() => {
    if (!rail) return;
    const panel = listRef.current?.closest<HTMLElement>(".fl-rail-panel");
    panel?.style.setProperty("--filas", String(railRows));
    panel?.style.setProperty("--titulos", String(groups.length));
  }, [rail, railRows, groups.length]);

  return (
    <>
      <nav ref={listRef} className="fl-nav-list flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3">
        <Link href={biz ?? "/dashboard"} className="fl-nav-item" data-active={homeActive}>
          <HomeIcon />
          <span className="fl-nav-text">Inicio</span>
        </Link>
        {groups.map((group) => (
          <NavGroupSection key={group.id} group={group} />
        ))}
      </nav>

      <div className="fl-nav-foot flex flex-col gap-1 border-t border-border px-3 pt-3">
        {/* The floating button can be hidden; this always opens the assistant. */}
        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("fl-assistant-open"))} className="fl-nav-item">
          <SparkIcon />
          <span className="fl-nav-text">Asistente</span>
        </button>
        {isAgencyAdmin && (
          <Link href="/dashboard/novedades" className="fl-nav-item" data-active={isActive("/dashboard/novedades")}>
            <NewsIcon />
            <span className="fl-nav-text">Novedades</span>
          </Link>
        )}
        <Link href="/dashboard/account" className="fl-nav-item" data-active={isActive("/dashboard/account")}>
          <ProfileIcon />
          <span className="fl-nav-text">Mi perfil</span>
        </Link>
        <ThemeToggle className="fl-nav-item" showLabel />
        <a href={SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="fl-nav-item">
          <SupportIcon />
          <span className="fl-nav-text">Soporte</span>
        </a>
        <form action={onSignOut}>
          <button type="submit" className="fl-nav-item">
            <ExitIcon />
            <span className="fl-nav-text">Salir</span>
          </button>
        </form>
      </div>
    </>
  );
}

export function DashboardSidebar({
  isAgencyAdmin,
  primaryBusinessId,
  unreadChats,
  onSignOut,
  mobileActions,
  menuBell,
}: {
  isAgencyAdmin: boolean;
  primaryBusinessId: string | null;
  // Chats with customer messages nobody on the team has opened yet.
  unreadChats: number | Promise<number>;
  onSignOut: () => Promise<void>;
  // Rendered in the mobile top bar next to the menu button (e.g. the
  // notification bell), so mobile doesn't need a second header row.
  mobileActions?: React.ReactNode;
  // The notification bell as a row of the desktop menu.
  menuBell?: React.ReactNode;
}) {
  const realPathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  // The item just tapped, highlighted right away (before the next page has
  // loaded) so the tap visibly registers.
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const pathname = pendingPath ?? realPathname;

  // Conversaciones, CRM, KPIs… follow the business that is open, not always the
  // first one (for the agency that is its own): opening a client's agent and
  // tapping Conversaciones must stay on that client. Pages outside a business
  // (Clientes, Mi perfil) keep the last one that was open.
  const openBusinessId = realPathname.match(/^\/dashboard\/businesses\/([^/]+)/)?.[1];
  const [lastBusinessId, setLastBusinessId] = useState<string | null>(null);
  const seenBusinessId = openBusinessId && openBusinessId !== "new" ? openBusinessId : null;
  if (seenBusinessId && seenBusinessId !== lastBusinessId) setLastBusinessId(seenBusinessId);
  const navBusinessId = seenBusinessId ?? lastBusinessId ?? primaryBusinessId;
  // The unread badge is counted for the first business only.
  const navUnread = navBusinessId === primaryBusinessId ? unreadChats : 0;

  // Route changed: close the drawer and drop the optimistic highlight
  // (adjusted during render, React's pattern for state derived from props).
  const [lastPathname, setLastPathname] = useState(realPathname);
  if (lastPathname !== realPathname) {
    setLastPathname(realPathname);
    setMobileOpen(false);
    setPendingPath(null);
  }

  // Any link tapped in the menu: close the drawer at once (not when the next
  // page finishes loading) and highlight the destination. Runs in the
  // bubble phase, after <Link> has started its client-side navigation —
  // unmounting the drawer before that would turn it into a full reload.
  function handleNavTap(e: React.MouseEvent) {
    const link = (e.target as Element).closest("a");
    if (!link || link.target === "_blank") return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    setMobileOpen(false);
    if (url.pathname !== realPathname) setPendingPath(url.pathname);
  }

  return (
    <>
      {/* Mobile-only top bar — hidden entirely on md+ (md:hidden), so it
          never appears alongside or instead of the desktop sidebar below. */}
      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-border bg-surface px-4 py-2.5 md:hidden">
        <Link href="/dashboard/inicio" className="flex items-center gap-2.5">
          <FunnelsLogoBadge size="sm" />
          <span className="text-base font-bold tracking-tight text-ink">Funnels Labs</span>
        </Link>
        <div className="flex items-center gap-2">
          {mobileActions}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menú"
            className="flex h-11 w-11 items-center justify-center rounded-md border border-border text-ink-muted transition hover:border-accent hover:text-accent"
          >
            <MenuIcon />
          </button>
        </div>
      </div>

      {/* Mobile slide-in drawer — position:fixed takes it out of the page's
          normal flow entirely, so it never affects layout on any screen
          size, desktop included, whether open or not. */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <aside onClick={handleNavTap} className="relative flex h-full w-64 flex-col gap-2 bg-surface py-5 shadow-xl">
            <div className="mb-2 flex items-center justify-between px-4">
              <Link href="/dashboard/inicio" className="flex items-center gap-2.5">
                <FunnelsLogoBadge size="sm" />
                <span className="text-base font-bold tracking-tight text-ink">Funnels Labs</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Cerrar menú"
                className="text-ink-muted transition hover:text-ink"
              >
                <CloseIcon />
              </button>
            </div>
            <NavLinks isAgencyAdmin={isAgencyAdmin} primaryBusinessId={navBusinessId} pathname={pathname} unreadChats={navUnread} onSignOut={onSignOut} />
          </aside>
        </div>
      )}

      {/* Desktop menu: a strip of icons that opens over the page when the pointer (or the keyboard) reaches it, so the
          page keeps the whole width. "Dejarlo abierto" pins it. All the sizes and states are in globals.css (.fl-rail). */}
      <aside onClick={handleNavTap} className="fl-rail">
        <div className="fl-rail-panel">
          <div className="flex flex-none items-center justify-between pr-2">
            <Link href="/dashboard/inicio" className="flex items-center gap-3 px-2" aria-label="Funnels Labs, inicio">
              <FunnelsLogoBadge />
              <span className="fl-nav-text text-[17px] font-extrabold tracking-tight text-ink">Funnels Labs</span>
            </Link>
            <PinButton atTop />
          </div>
          <div className="flex-none px-2">{menuBell}</div>
          <NavLinks rail isAgencyAdmin={isAgencyAdmin} primaryBusinessId={navBusinessId} pathname={pathname} unreadChats={navUnread} onSignOut={onSignOut} />
          <div className="fl-nav-pin-touch flex-none px-2">
            <PinButton />
          </div>
        </div>
      </aside>
    </>
  );
}
