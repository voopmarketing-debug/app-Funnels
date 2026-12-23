import type { Metadata } from "next";
import { FunnelsLogoMark } from "@/components/FunnelsLogoMark";
import { ClassWatch } from "@/components/landing/ClassWatch";
import { CLASS_GATE_SECONDS, isClassCode } from "@/lib/classLead";
import { AGENDA_CALL_URL, STARTER_POINTS } from "@/lib/landingContent";
import { LANDING_VIDEOS } from "@/lib/landingVideos";
import "../../oferta/landing.css";

// The class itself: the exclusive page whose link the agent sends on WhatsApp. Not for search engines.
export const metadata: Metadata = {
  title: "Funnels Labs · Tu clase gratuita",
  description: "La clase: cómo armar el sistema de ventas de tu negocio dentro de la plataforma.",
  robots: { index: false, follow: false },
};

export default async function ClaseVerPage({ searchParams }: { searchParams: Promise<{ c?: string; planes?: string }> }) {
  const { c, planes } = await searchParams;
  const code = typeof c === "string" && isClassCode(c.toUpperCase()) ? c.toUpperCase() : null;
  const v = LANDING_VIDEOS.claseVer;
  return (
    <main className="lp">
      <header className="lp-nav">
        <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-6 py-3">
          <FunnelsLogoMark className="h-7 w-7 flex-none" />
          <span className="whitespace-nowrap text-sm font-extrabold tracking-tight text-white">Funnels Labs</span>
        </div>
      </header>
      <section className="relative mx-auto max-w-6xl px-6 pb-24 pt-10 sm:pt-16">
        <p className="lp-eyebrow text-center">Clase gratuita</p>
        <h1 className="lp-h2 mx-auto mt-3 mb-10 max-w-3xl text-center">Cómo armar el sistema de ventas de tu negocio</h1>
        <ClassWatch src={v.src} poster={v.poster} code={code} gateSeconds={CLASS_GATE_SECONDS} starterPoints={STARTER_POINTS} agendaUrl={AGENDA_CALL_URL} priceStarter="$97" pricePro="$297" preview={planes === "1"} />
      </section>
    </main>
  );
}
