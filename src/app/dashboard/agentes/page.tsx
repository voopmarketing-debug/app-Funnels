import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isAgencyAdmin as isAgencyAccount } from "@/lib/authz";
import { getActiveContactsThisMonth } from "@/lib/analytics";
import { PLAN_LIMITS, planUsageStatus } from "@/lib/plans";
import { getAccountLineStatus } from "@/lib/lineLimits";
import { BusinessCardMenu } from "../BusinessCardMenu";
import { NewBusinessButton } from "../NewBusinessButton";
import { PageHead } from "../PageHead";
import { EmptyState } from "../EmptyState";
import { Icon } from "@/components/Icon";
import "../cuenta.css";

const PLAN_BADGE: Record<"warning" | "critical", string> = {
  warning: "Cerca del límite",
  critical: "Pasó el límite",
};

// registerBusiness() only grants the agency an ADMIN membership on a client
// business at the exact moment that business registers, and only if the
// agency's own account already existed by then — so it can miss businesses
// created before AGENCY_ADMIN_EMAIL was configured, or before the agency
// account existed. This runs on every /dashboard load for that one account
// and adopts any business it's missing, so "see every client" always holds
// without needing a one-off DB fix.
async function backfillAgencyAdminMemberships(userId: string, userEmail: string | null | undefined) {
  const agencyAdminEmail = process.env.AGENCY_ADMIN_EMAIL?.trim().toLowerCase();
  if (!agencyAdminEmail || userEmail?.trim().toLowerCase() !== agencyAdminEmail) return;

  const businesses = await prisma.business.findMany({ select: { id: true } });
  if (businesses.length === 0) return;

  await prisma.membership.createMany({
    data: businesses.map((b) => ({ userId, businessId: b.id, role: "ADMIN" as const })),
    skipDuplicates: true,
  });
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  await backfillAgencyAdminMemberships(session.user.id, session.user.email);

  const lineStatus = await getAccountLineStatus(session.user.id);

  const memberships = await prisma.membership.findMany({
    where: { userId: session.user.id },
    include: { business: { include: { agent: true, _count: { select: { conversations: true } } } } },
    orderBy: { createdAt: "desc" },
  });

  // Only the agency (ADMIN) needs the over-limit heads-up here — an OWNER
  // already sees their own plan usage on the business page. Skip the extra
  // queries for businesses where it won't be shown.
  const adminBusinessIds = memberships.filter((m) => m.role === "ADMIN").map((m) => m.business.id);
  // Being the agency is a global privilege, not tied to the role on this one
  // business — an agency admin can rename any agent, including one where
  // they happen to be the OWNER (their own internal/demo business) rather
  // than ADMIN. A plain client can also rename, but only their own (see the
  // role === "OWNER" check where this is used below).
  const isAgencyAdmin = adminBusinessIds.length > 0 || (await isAgencyAccount(session.user.id));
  const activeContactsEntries = await Promise.all(
    adminBusinessIds.map(async (businessId) => [businessId, await getActiveContactsThisMonth(businessId)] as const),
  );
  const activeContactsByBusiness = new Map(activeContactsEntries);

  const newButton = (
    <NewBusinessButton
      atLimit={lineStatus.atLimit}
      limit={lineStatus.limit}
      count={lineStatus.count}
      planTier={lineStatus.planTier}
      billingBusinessId={memberships.find((m) => m.role === "OWNER")?.business.id ?? null}
    />
  );

  return (
    <div className="pn-pagina">
      <PageHead title="Agentes de IA">{memberships.length > 0 && newButton}</PageHead>

      {memberships.length === 0 && (
        <EmptyState scene="mensaje" title="Crea tu primer agente" actions={newButton}>
          Conecta su WhatsApp, cuéntale qué vendes y empieza a responder.
        </EmptyState>
      )}

      <ul className="cf-agentes">
        {memberships.map(({ business, role }) => {
          const used = activeContactsByBusiness.get(business.id);
          const status = role === "ADMIN" && used !== undefined ? planUsageStatus(used, PLAN_LIMITS[business.planTier]) : null;
          const badge = status === "warning" || status === "critical" ? PLAN_BADGE[status] : null;
          const on = !!business.agent?.enabled;

          return (
            <li key={business.id} className="cf-agente">
              <div className="cf-agente-a">
                <span className="pn-ico" data-tono={on ? "lima" : undefined}>
                  <Icon name="bot" />
                </span>
                {badge && (
                  <span className="pn-chip ml-auto" data-tono="coral">
                    {badge}
                  </span>
                )}
                {(role === "OWNER" || isAgencyAdmin) && <BusinessCardMenu businessId={business.id} currentName={business.name} canRename />}
              </div>
              <h2>
                <Link href={`/dashboard/businesses/${business.id}`}>{business.name}</Link>
              </h2>
              <p>
                {on ? "Respondiendo" : "Apagado"}, {business._count.conversations.toLocaleString("es-CO")}{" "}
                {business._count.conversations === 1 ? "conversación" : "conversaciones"}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
