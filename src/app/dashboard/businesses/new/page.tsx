import Link from "next/link";
import { auth } from "@/auth";
import { INDUSTRY_OPTIONS } from "@/lib/agentOptions";
import { getAccountLineStatus } from "@/lib/lineLimits";
import { PLAN_LABELS } from "@/lib/plans";
import { SUPPORT_WHATSAPP_LINK } from "@/lib/constants";
import { EmptyState } from "../../EmptyState";
import { PageHead } from "../../PageHead";
import { NewBusinessForm } from "./NewBusinessForm";
import "../../cuenta.css";

export default async function NewBusinessPage() {
  const session = await auth();
  const lineStatus = session?.user?.id ? await getAccountLineStatus(session.user.id) : null;

  return (
    <div className="pn-pagina">
      <PageHead title="Nuevo agente" back={{ href: "/dashboard/agentes", label: "Agentes de IA" }} />
      {lineStatus?.atLimit ? (
        <EmptyState
          scene="aviso"
          title="Llegaste al límite de tu plan"
          actions={
            <>
              <a href={SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="pn-btn pn-btn-lima">
                Hablar con soporte
              </a>
              <Link href="/dashboard/agentes" className="pn-btn">
                Volver
              </Link>
            </>
          }
        >
          Tu plan {PLAN_LABELS[lineStatus.planTier]} permite {lineStatus.limit} {lineStatus.limit === 1 ? "línea" : "líneas"} de WhatsApp y ya tienes{" "}
          {lineStatus.count}. Sube de plan o escríbenos y te ayudamos a agregar más.
        </EmptyState>
      ) : (
        <NewBusinessForm industryOptions={INDUSTRY_OPTIONS} />
      )}
    </div>
  );
}
