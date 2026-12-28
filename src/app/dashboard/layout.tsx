import "./panel.css";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NavProgress } from "@/components/NavProgress";
import { auth, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isAgencyAdmin as isAgencyAccount } from "@/lib/authz";
import { DashboardSidebar } from "./DashboardSidebar";
import { BellPlaceholder, NotificationBellLoader, RenewalLoader, countUnreadChats } from "./LayoutLoaders";
import { PushBanner } from "./PushNotifications";
import { NotificationSoundPoller } from "./NotificationSoundPoller";
import { FileDrop } from "@/components/FileDrop";
import { AssistantChat } from "@/components/assistant/AssistantChat";
import { isStoreApp } from "@/lib/storeApp";

// The Asistente Funnels runs a few Claude calls per message from these pages.
export const maxDuration = 120;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  // Signed out, expired, or ended by a password change on another device:
  // straight to the login instead of an empty panel.
  if (!session?.user?.id) redirect("/login");

  // Everything the frame needs before it can draw, asked at the same time (one round trip, not five).
  const userId = session.user.id;
  const [storeApp, isAgencyAdmin, me, primaryBusiness, stores] = await Promise.all([
    isStoreApp(),
    isAgencyAccount(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, activationRequired: true, emailVerifiedAt: true } }),
    // KPIs, CRM and Conversaciones are per-business pages, but the sidebar is global: those nav items
    // link straight to a first business the user has access to (their own, or the first one the
    // agency administers). Hidden entirely if they have no business yet.
    prisma.membership.findFirst({ where: { userId }, orderBy: { createdAt: "asc" }, select: { businessId: true } }),
    // "Pedidos" is only in the menu of the businesses that sell online.
    prisma.website.findMany({ where: { pageType: "store", business: { memberships: { some: { userId } } } }, distinct: ["businessId"], select: { businessId: true } }),
  ]);

  // A new account first confirms its email (the link sent at sign-up).
  if (!isAgencyAdmin && me && !me.emailVerifiedAt) redirect("/verificar-correo");

  // Self-registered accounts can't use the dashboard until they register a
  // card in Mercado Pago (free trial) — see app/activar.
  if (!isAgencyAdmin && me?.activationRequired) redirect("/activar");

  // The red badge on "Conversaciones" is the slowest question of the frame: it is asked now, but
  // the page does not wait for it (the badge appears when the answer arrives).
  const unreadChats = primaryBusiness ? countUnreadChats(primaryBusiness.businessId) : Promise.resolve(0);

  const initials =
    (me?.name || me?.email || "")
      .split(/\s+/)
      .map((w) => w[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase() || "FL";

  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    // flex-col on mobile stacks the sidebar's top bar above the page content
    // (see DashboardSidebar) instead of squeezing them side by side; md:
    // flex-row restores today's row layout unchanged on desktop.
    <div className="fl-app flex min-h-screen flex-col md:flex-row">
      <div className="fl-ambient-bg" />
      <NotificationSoundPoller />
      <FileDrop />
      <Suspense fallback={null}>
        <NavProgress />
      </Suspense>
      <DashboardSidebar
        isAgencyAdmin={isAgencyAdmin}
        primaryBusinessId={primaryBusiness?.businessId ?? null}
        unreadChats={unreadChats}
        storeBusinessIds={stores.map((s) => s.businessId)}
        onSignOut={handleSignOut}
        initials={initials}
        mobileActions={
          <Suspense fallback={<BellPlaceholder />}>
            <NotificationBellLoader userId={userId} />
          </Suspense>
        }
        menuBell={
          <Suspense fallback={<span aria-hidden="true" className="block h-9" />}>
            <NotificationBellLoader userId={userId} inMenu />
          </Suspense>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col md:min-h-screen">
        <main className="min-w-0 flex-1 p-4 md:p-6">
          {!isAgencyAdmin && !storeApp && (
            <Suspense fallback={null}>
              <RenewalLoader userId={userId} />
            </Suspense>
          )}
          <PushBanner />
          {children}
        </main>
      </div>
      <Suspense fallback={null}>
        <AssistantChat />
      </Suspense>
    </div>
  );
}
