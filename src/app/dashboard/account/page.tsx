import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { PLAN_LABELS, TEAM_MEMBER_LIMITS } from "@/lib/plans";
import { fetchMpPreapproval } from "@/lib/mercadopago";
import { SUPPORT_WHATSAPP_LINK } from "@/lib/constants";
import { SubscriptionCard } from "./SubscriptionCard";
import { RENEWAL_GRACE_DAYS } from "@/lib/hotmart";
import { PushSettingsCard } from "../PushNotifications";
import { AccountForm } from "./AccountForm";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { TeamMembersManager, type TeamBusiness } from "./TeamMembersManager";
import { DeleteAccountCard } from "./DeleteAccountCard";
import { isAgencyAdmin } from "@/lib/authz";
import { PageHead } from "../PageHead";
import { CuentaIndice, CuentaPanel, type CuentaSeccion } from "../CuentaIndice";
import "../cuenta.css";

// Still inside the free trial: no charge has happened yet.
function isInTrial(createdAt: Date, trialDays: number): boolean {
  return trialDays > 0 && Date.now() < createdAt.getTime() + trialDays * 86_400_000;
}

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return null;

  // Only businesses this user actually owns — an agency ADMIN manages many
  // client businesses and shouldn't see every client's sales team dumped
  // onto their own personal profile page.
  const ownedMemberships = await prisma.membership.findMany({
    where: { userId: session.user.id, role: "OWNER" },
    include: { business: { select: { id: true, name: true, planTier: true, subscriptionEndsAt: true } } },
    orderBy: { createdAt: "asc" },
  });

  const teamBusinesses: TeamBusiness[] = await Promise.all(
    ownedMemberships.map(async (m) => {
      const members = await prisma.membership.findMany({
        where: { businessId: m.business.id, role: "MEMBER" },
        include: { user: { select: { id: true, name: true, email: true } } },
      });
      return {
        businessId: m.business.id,
        businessName: m.business.name,
        limit: TEAM_MEMBER_LIMITS[m.business.planTier],
        members: members.map((mm) => ({ userId: mm.user.id, name: mm.user.name, email: mm.user.email, canManageFlows: mm.canManageFlows })),
      };
    }),
  );

  const initials = (user.name ?? user.email)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const sinceRaw = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "America/Bogota" }).format(user.createdAt);
  const memberSince = sinceRaw.charAt(0).toUpperCase() + sinceRaw.slice(1);
  const businessCount = ownedMemberships.length;
  const planLabel = ownedMemberships[0] ? PLAN_LABELS[ownedMemberships[0].business.planTier] : null;

  // Only accounts paying with a Mercado Pago subscription can cancel it here.
  const sub = user.mpPreapprovalId ? await fetchMpPreapproval(user.mpPreapprovalId).catch(() => null) : null;
  const fmt = (d: Date) => new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "America/Bogota" }).format(d);
  const accessEnd = ownedMemberships.reduce<Date | null>(
    (max, m) => (m.business.subscriptionEndsAt && (!max || m.business.subscriptionEndsAt > max) ? m.business.subscriptionEndsAt : max),
    null,
  );
  const inTrial = !!sub && isInTrial(sub.createdAt, sub.trialDays);
  // What cancelling leaves them: the covered period without the renewal
  // grace days (already removed once it's cancelled — see endAtCoveredPeriod).
  const coveredEnd =
    accessEnd && sub?.status !== "cancelled" ? new Date(accessEnd.getTime() - RENEWAL_GRACE_DAYS * 86_400_000) : accessEnd;

  const agency = await isAgencyAdmin(user.id);
  const sections: CuentaSeccion[] = ["datos", "avisos", "contrasena"];
  if (teamBusinesses.length > 0) sections.push("equipo");
  if (user.mpPreapprovalId) sections.push("suscripcion");
  if (!agency) sections.push("eliminar");

  return (
    <div className="pn-pagina">
      <PageHead title="Mi cuenta" />
      <div className="cf-dos">
        <CuentaIndice secciones={sections} agencia={agency}>
          <div className="cf-persona">
            <span className="cf-sigla" aria-hidden="true">
              {initials || "?"}
            </span>
            <div>
              <b>{user.name || "Mi perfil"}</b>
              <small>
                {planLabel ? `Plan ${planLabel}, ` : ""}
                {businessCount} {businessCount === 1 ? "agente" : "agentes"}
              </small>
              <small>Desde {memberSince.toLowerCase()}</small>
            </div>
          </div>
        </CuentaIndice>

        <div className="cf-lado">
          <CuentaPanel en={["datos"]} secciones={sections}>
            <AccountForm
              email={user.email}
              name={user.name ?? ""}
              phone={user.phone ?? ""}
              city={user.city ?? ""}
              country={user.country ?? ""}
              facebook={user.facebook ?? ""}
              instagram={user.instagram ?? ""}
              tiktok={user.tiktok ?? ""}
              linkedin={user.linkedin ?? ""}
            />
          </CuentaPanel>
          <CuentaPanel en={["datos", "avisos"]} secciones={sections}>
            <PushSettingsCard />
          </CuentaPanel>
          <CuentaPanel en={["contrasena"]} secciones={sections}>
            <ChangePasswordForm />
          </CuentaPanel>
          {teamBusinesses.length > 0 && (
            <CuentaPanel en={["equipo"]} secciones={sections}>
              <TeamMembersManager businesses={teamBusinesses} />
            </CuentaPanel>
          )}
          {user.mpPreapprovalId && (
            <CuentaPanel en={["suscripcion"]} secciones={sections}>
              <SubscriptionCard
                planLabel={planLabel ?? "Starter"}
                status={sub ? (sub.status === "cancelled" ? "cancelled" : "active") : "unknown"}
                accessUntil={coveredEnd ? fmt(coveredEnd) : null}
                nextCharge={sub?.nextPaymentDate && sub.status !== "cancelled" ? fmt(sub.nextPaymentDate) : null}
                inTrial={inTrial}
                supportLink={SUPPORT_WHATSAPP_LINK}
              />
            </CuentaPanel>
          )}
          {!agency && (
            <CuentaPanel en={["eliminar"]} secciones={sections}>
              <DeleteAccountCard hasBusinesses={ownedMemberships.length > 0} hasSubscription={!!user.mpPreapprovalId} />
            </CuentaPanel>
          )}
        </div>
      </div>
    </div>
  );
}
