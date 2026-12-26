import "./resumen.css";
import { Icon } from "@/components/Icon";
import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getAccountActiveContactsThisMonth, getActiveContactsThisMonth } from "@/lib/analytics";
import { LINE_LIMITS, PLAN_LABELS, PLAN_LIMITS, TEAM_MEMBER_LIMITS } from "@/lib/plans";
import { isSubscriptionActive } from "@/lib/subscription";
import { getLiveAnnouncements, safeAnnouncementUrl } from "@/lib/announcements";
import { SUPPORT_WHATSAPP_LINK, supportWhatsAppLink } from "@/lib/constants";
import { contactLabel } from "@/lib/contactDisplay";
import { AnnouncementBanner, NewsCard, type AnnouncementView } from "./AnnouncementViews";
import { BusinessPicker } from "./BusinessPicker";
import { getAccountAddonCapacity } from "@/lib/addons";
import { findPack } from "@/lib/addonPacks";
import { AddonStore } from "@/components/AddonStore";
import { ContactAvatar } from "@/components/ContactAvatar";
import { PageHead } from "./PageHead";
import { EmptyState } from "./EmptyState";
import { Robot } from "./businesses/[id]/ConnectionScenes";
import { AgentSwitch } from "./AgentSwitch";

const TZ = "America/Bogota";
const DAY_MS = 24 * 60 * 60 * 1000;

/** Midnight today in Bogotá, as a UTC instant (Colombia has no DST: UTC−5 year-round). */
function startOfTodayBogota(now: Date): Date {
  const local = new Date(now.getTime() - 5 * 60 * 60 * 1000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) + 5 * 60 * 60 * 1000);
}

function greeting(now: Date): string {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false }).format(now));
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

function formatDay(date: Date): string {
  const text = new Intl.DateTimeFormat("es-CO", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatShort(date: Date): string {
  return new Intl.DateTimeFormat("es-CO", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(date);
}

function toView(a: Awaited<ReturnType<typeof getLiveAnnouncements>>[number]): AnnouncementView {
  return {
    id: a.id,
    title: a.title,
    body: a.body,
    badge: a.badge,
    imageUrl: a.imageUrl,
    ctaLabel: a.ctaLabel,
    ctaUrl: safeAnnouncementUrl(a.ctaUrl),
  };
}

export default async function InicioPage({ searchParams }: { searchParams: Promise<{ b?: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return null;
  const userId = session.user.id;
  const { b } = await searchParams;
  const now = new Date();

  const [user, memberships, announcements] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    prisma.membership.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { role: true, business: { select: { id: true, name: true } } },
    }),
    getLiveAnnouncements(),
  ]);

  const banner = announcements.find((a) => a.kind === "BANNER");
  const news = announcements.filter((a) => a.kind === "NEWS").slice(0, 6);
  const firstName = user?.name?.trim().split(/\s+/)[0];

  // Which agent the summary is about: the one picked in the switcher, else
  // the user's own business, else the first one they can access.
  const current =
    memberships.find((m) => m.business.id === b) ??
    memberships.find((m) => m.role === "OWNER") ??
    memberships[0] ??
    null;

  return (
    <div className="pn-pagina">
      <PageHead title={`${greeting(now)}${firstName ? `, ${firstName}` : ""}`} sub={formatDay(now)}>
        {memberships.length > 1 && current && (
          <BusinessPicker currentId={current.business.id} businesses={memberships.map((m) => ({ id: m.business.id, name: m.business.name }))} />
        )}
      </PageHead>

      {banner && <AnnouncementBanner announcement={toView(banner)} />}

      {current ? (
        <BusinessOverview businessId={current.business.id} role={current.role} now={now} />
      ) : (
        <EmptyState
          scene="mensaje"
          title="Crea tu primer agente de IA"
          actions={
            <Link href="/dashboard/businesses/new" className="pn-btn pn-btn-lima">
              Crear mi agente
            </Link>
          }
        >
          Conecta tu WhatsApp y deja que la IA atienda a tus clientes las 24 horas. Toma menos de 10 minutos.
        </EmptyState>
      )}

      {news.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Novedades</h2>
          <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {news.map((n) => (
              <NewsCard key={n.id} item={toView(n)} />
            ))}
          </div>
        </section>
      )}

      <section className="pn-card rs-ayuda">
        <div>
          <h2 className="pn-t">¿Necesitas ayuda?</h2>
          <p>Escríbenos por WhatsApp o agenda una sesión para dejar tu agente listo.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={supportWhatsAppLink("Hola, quiero agendar una sesión de configuración guiada de mi agente")} target="_blank" rel="noopener noreferrer" className="pn-btn">
            Pedir una sesión
          </a>
          <a href={SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="pn-btn pn-btn-lima">
            Escribir a soporte
          </a>
        </div>
      </section>
    </div>
  );
}

/** What the customer last sent, in one line. */
function lastText(m: { content: string; mediaType: string | null }): string {
  const text = m.content.replace(/\s+/g, " ").trim();
  if (text.startsWith("[No se puede leer")) return "Mensaje que la IA no puede leer";
  // An attachment without a caption is stored with a "[…]" placeholder: name the kind of file instead.
  if (m.mediaType && (!text || /^\[.*\]$/.test(text))) return { image: "Foto", audio: "Nota de voz", video: "Video", document: "Documento" }[m.mediaType] ?? "Archivo";
  return text;
}

async function BusinessOverview({ businessId, role, now }: { businessId: string; role: string; now: Date }) {
  const todayStart = startOfTodayBogota(now);
  const weekAhead = new Date(now.getTime() + 7 * DAY_MS);

  const [business, recentConversations, messagesToday, newContactsToday, upcoming, counts, owner, repliesByAuthor] = await Promise.all([
    prisma.business.findUniqueOrThrow({
      where: { id: businessId },
      include: { agent: { select: { enabled: true, systemPrompt: true } } },
    }),
    prisma.conversation.findMany({
      where: { businessId, lastMessageAt: { gte: new Date(now.getTime() - 30 * DAY_MS) } },
      orderBy: { lastMessageAt: "desc" },
      take: 300,
      select: {
        id: true,
        customerName: true,
        customerPhone: true,
        messages: { orderBy: { createdAt: "desc" }, take: 1, select: { role: true, content: true, mediaType: true } },
      },
    }),
    prisma.message.count({ where: { conversation: { businessId }, role: "CUSTOMER", createdAt: { gte: todayStart } } }),
    prisma.conversation.count({ where: { businessId, createdAt: { gte: todayStart } } }),
    prisma.conversation.findMany({
      where: { businessId, appointmentAt: { gte: now, lte: weekAhead } },
      orderBy: { appointmentAt: "asc" },
      take: 3,
      select: { id: true, customerName: true, customerPhone: true, appointmentAt: true },
    }),
    Promise.all([
      prisma.agentMedia.count({ where: { businessId } }),
      prisma.website.count({ where: { businessId } }),
      prisma.messageTemplate.count({ where: { businessId, status: "APPROVED" } }),
      prisma.conversation.count({ where: { businessId } }),
      prisma.membership.count({ where: { businessId, role: "MEMBER" } }),
    ]),
    prisma.membership.findFirst({ where: { businessId, role: "OWNER" }, select: { userId: true } }),
    prisma.message.groupBy({
      by: ["sentByHuman"],
      where: { conversation: { businessId }, role: "AGENT", createdAt: { gte: new Date(now.getTime() - 7 * DAY_MS) }, NOT: { content: { startsWith: "[ERROR INTERNO" } } },
      _count: true,
    }),
  ]);
  const [mediaCount, websiteCount, approvedTemplates, totalContacts, teamMembers] = counts;
  const waiting = recentConversations.filter((c) => c.messages[0]?.role === "CUSTOMER");
  const canSeePlan = role !== "MEMBER";
  const canSwitch = role !== "MEMBER";
  const base = `/dashboard/businesses/${businessId}`;

  const agentOn = business.agent?.enabled ?? false;
  const connected = !!business.wabaPhoneNumberId && !!business.wabaAccessToken;
  const healthy = connected && business.whatsappHealthOk !== false;
  const working = agentOn && healthy;
  const humanReplies = repliesByAuthor.find((g) => g.sentByHuman)?._count ?? 0;
  const allReplies = repliesByAuthor.reduce((sum, g) => sum + g._count, 0);
  const aiShare = allReplies === 0 ? null : Math.round(((allReplies - humanReplies) / allReplies) * 100);

  const steps = [
    { done: connected, title: "Conecta tu WhatsApp", body: "Pega el Phone Number ID y el token de Meta.", href: `${base}#whatsapp`, cta: "Conectar" },
    {
      done: (business.agent?.systemPrompt?.trim().length ?? 0) >= 120,
      title: "Entrena a tu agente",
      body: "Cuéntale a la IA qué vendes, precios y cómo responder.",
      href: `${base}#instrucciones`,
      cta: "Escribir instrucciones",
    },
    { done: mediaCount > 0, title: "Sube fotos o tu catálogo", body: "La IA podrá enviarlos cuando un cliente los pida.", href: `${base}#catalogo`, cta: "Subir archivos" },
    { done: websiteCount > 0, title: "Crea tu página web", body: "Una landing hecha con IA que lleva clientes a tu WhatsApp.", href: `${base}/website`, cta: "Crear página" },
    {
      done: approvedTemplates > 0,
      title: "Crea una plantilla",
      body: "Para escribirle a clientes después de 24 h y enviar difusiones.",
      href: `${base}/templates`,
      cta: "Crear plantilla",
    },
    { done: totalContacts > 0, title: "Recibe o importa tus clientes", body: "Que te escriban, o importa tu base desde el CRM.", href: `${base}/crm?tab=list`, cta: "Ir al CRM" },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <>
      {canSeePlan && <PlanLimitAlert businessId={businessId} ownerUserId={owner?.userId ?? null} planTier={business.planTier} />}
      <div className="rs-tablero" data-plan={canSeePlan || undefined}>
        <section className="pn-card rs-agente" data-on={working || undefined}>
          <div className="flex items-start justify-between gap-3">
            <h2>{!connected ? "Conecta tu WhatsApp" : !agentOn ? "Tu agente está apagado" : healthy ? "Tu agente responde" : "Revisa la conexión"}</h2>
            {connected && canSwitch && <AgentSwitch businessId={businessId} enabled={agentOn} />}
          </div>
          <Robot on={working} />
          <div className="rs-agente-pie">
            {working && aiShare !== null ? (
              <p>
                <b className="pn-n">{aiShare}%</b>
                <span>de las respuestas las dio la IA en 7 días</span>
              </p>
            ) : (
              <p>
                <span>
                  {!connected
                    ? "Conéctalo y la IA empieza a atender a tus clientes."
                    : !agentOn
                      ? "Los mensajes llegan, pero la IA no contesta."
                      : healthy
                        ? "Listo para atender. Aquí verás cuánto responde solo."
                        : "WhatsApp avisó de un problema y la IA puede no estar respondiendo."}
                </span>
              </p>
            )}
            <Link href={connected ? base : `${base}#whatsapp`} className="pn-btn" data-chico="">
              {connected ? "Configurar" : "Conectar"}
            </Link>
          </div>
        </section>

        <section className="pn-card pn-gris rs-espera">
          <div className="flex items-start justify-between gap-3">
            <h2>
              {waiting.length === 0
                ? "Nadie espera respuesta"
                : `${waiting.length.toLocaleString("es-CO")} ${waiting.length === 1 ? "persona espera" : "personas esperan"} respuesta`}
            </h2>
            <Link href={`${base}/conversaciones`} className="pn-btn pn-btn-lima">
              {waiting.length === 0 ? "Ver chats" : "Responder"}
            </Link>
          </div>
          {waiting.length === 0 ? (
            <p className="text-ink-muted">Estás al día. Cuando alguien escriba y quede sin respuesta, lo verás aquí.</p>
          ) : (
            <ul>
              {waiting.slice(0, 3).map((c) => (
                <li key={c.id}>
                  <Link href={`${base}/conversaciones?conv=${c.id}`}>
                    <ContactAvatar name={c.customerName} phone={c.customerPhone} size="lg" />
                    <span className="min-w-0">
                      <b>{contactLabel(c.customerName, c.customerPhone)}</b>
                      <small>{lastText(c.messages[0])}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="pn-card rs-hoy">
          <h2 className="pn-t">Hoy</h2>
          <Link href={`${base}/conversaciones`}>
            <b className="pn-n">{messagesToday.toLocaleString("es-CO")}</b>
            <span>{messagesToday === 1 ? "mensaje recibido" : "mensajes recibidos"}</span>
          </Link>
          <Link href={`${base}/crm?tab=list`}>
            <b>{newContactsToday.toLocaleString("es-CO")}</b>
            <span>
              {newContactsToday === 1 ? "contacto nuevo" : "contactos nuevos"} · {totalContacts.toLocaleString("es-CO")} en total
            </span>
          </Link>
        </section>

        <section className="pn-card rs-citas">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="pn-t">Próximas citas</h2>
            <span className="text-sm text-ink-muted">7 días</span>
          </div>
          {upcoming.length === 0 ? (
            <p className="text-ink-muted">No hay citas en los próximos 7 días.</p>
          ) : (
            <ul className="grid gap-2">
              {upcoming.map((c) => (
                <li key={c.id}>
                  <Link href={`${base}/conversaciones?conv=${c.id}`} className="pn-fila">
                    <ContactAvatar name={c.customerName} phone={c.customerPhone} size="lg" />
                    <span className="rs-cita">
                      <b>{contactLabel(c.customerName, c.customerPhone)}</b>
                      <span>{formatShort(c.appointmentAt!)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {canSeePlan && (
          <PlanCard
            businessId={businessId}
            ownerUserId={owner?.userId ?? null}
            planTier={business.planTier}
            endsAt={business.subscriptionEndsAt}
            teamMembers={teamMembers}
            now={now}
          />
        )}
      </div>

      {doneCount < steps.length && (
        <section className="pn-card rs-pasos">
          <div>
            <h2 className="pn-t">Primeros pasos</h2>
            <p>
              {doneCount} de {steps.length} listos
            </p>
          </div>
          <ol>
            {steps.map((s) => (
              <li key={s.title}>
                <Link href={s.href} data-listo={s.done || undefined} title={s.body}>
                  <Icon name={s.done ? "check" : "plus"} size={18} />
                  <b>{s.title}</b>
                  <span className="sr-only">{s.done ? "Listo" : s.cta}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

// Upsell at the moment it matters: from 80% of the month's contacts, and
// louder at 100% (the agent stops answering NEW contacts until more
// capacity is added — see the plan check in lib/agent.ts).
async function PlanLimitAlert({
  businessId,
  ownerUserId,
  planTier,
}: {
  businessId: string;
  ownerUserId: string | null;
  planTier: keyof typeof PLAN_LIMITS;
}) {
  const base = PLAN_LIMITS[planTier];
  if (base === null) return null;
  const [contacts, addons] = await Promise.all([
    ownerUserId ? getAccountActiveContactsThisMonth(ownerUserId) : getActiveContactsThisMonth(businessId),
    ownerUserId ? getAccountAddonCapacity(ownerUserId) : Promise.resolve({ extraContacts: 0 }),
  ]);
  const limit = base + addons.extraContacts;
  const ratio = contacts / limit;
  if (ratio < 0.8) return null;
  const full = ratio >= 1;

  return (
    <section className={`pn-card ${full ? "pn-coral" : "pn-gris"} flex flex-wrap items-center gap-3`}>
      <div className="min-w-0 flex-1">
        <p className="pn-t">
          {full
            ? `Llegaste al límite: ${contacts.toLocaleString("es-CO")} de ${limit.toLocaleString("es-CO")} clientes atendidos por IA este mes`
            : `Vas en ${contacts.toLocaleString("es-CO")} de ${limit.toLocaleString("es-CO")} clientes atendidos por IA este mes`}
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          {full
            ? "Tu agente ya no responde a clientes nuevos (los actuales siguen atendidos). Agrega un paquete y vuelve a responder al instante."
            : "Cuando llegues al límite, tu agente dejará de responder a clientes nuevos. Amplía tu capacidad antes."}
        </p>
      </div>
      <div className="flex-none">
        <AddonStore
          businessId={businessId}
          kind="CONTACTS"
          label="Agregar clientes con IA"
          className="pn-btn pn-btn-lima"
        />
      </div>
    </section>
  );
}

async function PlanCard({
  businessId,
  ownerUserId,
  planTier,
  endsAt,
  teamMembers,
  now,
}: {
  businessId: string;
  ownerUserId: string | null;
  planTier: keyof typeof PLAN_LIMITS;
  endsAt: Date | null;
  teamMembers: number;
  now: Date;
}) {
  const [contacts, lines, addons] = await Promise.all([
    ownerUserId ? getAccountActiveContactsThisMonth(ownerUserId) : getActiveContactsThisMonth(businessId),
    ownerUserId ? prisma.membership.count({ where: { userId: ownerUserId, role: "OWNER" } }) : Promise.resolve(1),
    ownerUserId ? getAccountAddonCapacity(ownerUserId) : Promise.resolve({ extraContacts: 0, extraLines: 0, active: [] }),
  ]);
  const active = isSubscriptionActive(endsAt);
  const daysLeft = endsAt ? Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / DAY_MS)) : null;
  // Plan + active packs — the same totals the agent enforces.
  const baseContacts = PLAN_LIMITS[planTier];
  const contactLimit = baseContacts === null ? null : baseContacts + addons.extraContacts;
  const baseLines = LINE_LIMITS[planTier];
  const lineLimit = baseLines === null ? null : baseLines + addons.extraLines;
  const contactRatio = contactLimit ? contacts / contactLimit : 0;

  return (
    <section className="pn-card rs-plan">
      <div className="flex items-center justify-between gap-2">
        <h2 className="pn-t">Plan {PLAN_LABELS[planTier]}</h2>
        <span className="pn-chip" data-tono={!active || (daysLeft !== null && daysLeft <= 5) ? "coral" : "lima"}>
          {!active ? "Vencido" : daysLeft !== null ? `${daysLeft} ${daysLeft === 1 ? "día" : "días"}` : "Activo"}
        </span>
      </div>
      <div>
        <p>
          <b className="pn-n">{contacts.toLocaleString("es-CO")}</b>
          <span> {contactLimit === null ? "clientes con IA este mes" : `de ${contactLimit.toLocaleString("es-CO")} clientes con IA`}</span>
        </p>
        {contactLimit !== null && (
          <div className="pn-barra mt-3" data-tono={contactRatio >= 0.8 ? "coral" : undefined}>
            <i style={{ width: `${Math.max(2, Math.min(100, contactRatio * 100))}%` }} />
          </div>
        )}
        <p className="rs-plan-d">
          {lines}
          {lineLimit !== null && ` de ${lineLimit}`} {lines === 1 && lineLimit === null ? "línea" : "líneas"} · {teamMembers}
          {TEAM_MEMBER_LIMITS[planTier] !== null && ` de ${TEAM_MEMBER_LIMITS[planTier]}`} en tu equipo
        </p>
        {addons.active.map((a) => (
          <p key={a.id} className="rs-plan-d">
            {findPack(a.packKey)?.title ?? `+${a.quantity}`} · vence{" "}
            {new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short" }).format(a.expiresAt)}
          </p>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {contactLimit !== null && <AddonStore businessId={businessId} label="Más contactos" className="pn-btn pn-btn-lima" />}
        <a
          href={supportWhatsAppLink(active ? "Hola, quiero mejorar mi plan de Funnels Labs" : "Hola, quiero renovar mi plan de Funnels Labs")}
          target="_blank"
          rel="noopener noreferrer"
          className="pn-btn"
        >
          {active ? "Cambiar plan" : "Renovar"}
        </a>
      </div>
    </section>
  );
}
