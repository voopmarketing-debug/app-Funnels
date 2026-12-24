import "./redes.css";
import type { ReactNode } from "react";
import { PageHead } from "@/app/dashboard/PageHead";
import { RedesTabs } from "./RedesTabs";

/** Same name, tabs and right-hand controls in Métricas, Anuncios and Comentarios. */
export function RedesHead({ businessId, active, children }: { businessId: string; active: "metricas" | "anuncios" | "comentarios"; children?: ReactNode }) {
  return (
    <PageHead title="Redes sociales">
      <RedesTabs businessId={businessId} active={active} />
      {children}
    </PageHead>
  );
}
