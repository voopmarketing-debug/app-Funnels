import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { parseRange, todayInColombia } from "@/lib/socialRanges";
import { EmptyState } from "@/app/dashboard/EmptyState";
import { RedesHead } from "../RedesHead";
import { DateRangePicker } from "../DateRangePicker";
import { AdsReport } from "../AdsReport";
import { CreativesReport } from "../CreativesReport";

// Meta Ads on their own tab, with their own dates: looking back a year at old
// campaigns shouldn't change the dates of followers and posts.

function AdsSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true">
      <div className="pn-card h-72 animate-pulse" />
      <div className="pn-card h-40 animate-pulse" />
      <div className="pn-card h-64 animate-pulse" />
    </div>
  );
}

function CreativesSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <h2 className="text-xl font-semibold tracking-tight">Tus anuncios, uno por uno</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="pn-card h-28 animate-pulse" />
        ))}
      </div>
      <div className="pn-card h-64 animate-pulse" />
    </div>
  );
}

export default async function AnunciosPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ desde?: string; hasta?: string }>;
}) {
  const { id } = await params;
  const { desde, hasta } = await searchParams;
  const today = todayInColombia();
  const range = parseRange({ desde, hasta }, today);

  const session = await auth();
  if (!session?.user?.id) return null;
  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId: id } },
    include: { business: { select: { socialConnection: { select: { adAccountId: true, adAccountName: true, adCurrency: true, userAccessToken: true } } } } },
  });
  if (!membership) notFound();
  const { business } = membership;
  const connection = business.socialConnection;
  const canManage = membership.role !== "MEMBER";
  const ready = Boolean(connection?.adAccountId && connection.userAccessToken);

  return (
    <div className="pn-pagina">
      <RedesHead businessId={id} active="anuncios">
        {ready && <DateRangePicker value={range} today={today} align="right" />}
      </RedesHead>

      {ready ? (
        <>
          <Suspense key={`${range.since}:${range.until}`} fallback={<AdsSkeleton />}>
            <AdsReport businessId={id} range={range} canManage={canManage} accountId={connection!.adAccountId!} accountName={connection?.adAccountName ?? null} />
          </Suspense>
          {/* Dozens of Meta calls of their own: the account totals above don't wait for them. */}
          <Suspense key={`creatives:${range.since}:${range.until}`} fallback={<CreativesSkeleton />}>
            <CreativesReport businessId={id} range={range} currency={connection?.adCurrency ?? "USD"} />
          </Suspense>
        </>
      ) : (
        <EmptyState
          scene="redes"
          title="Conecta tu cuenta de anuncios"
          actions={
            canManage && (
              <Link href={`/dashboard/businesses/${id}/redes${connection ? "?choose=1" : ""}`} className="pn-btn pn-btn-lima">
                {connection ? "Elegir cuenta" : "Ir a conectar"}
              </Link>
            )
          }
        >
          Verás cuánto inviertes, qué te trae cada campaña y qué hacer con ella. Solo leemos: no tocamos tus anuncios.
        </EmptyState>
      )}
    </div>
  );
}
