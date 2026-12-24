import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { isAgencyAdmin } from "@/lib/authz";
import { Icon, type IconName } from "@/components/Icon";
import { PageHead } from "../PageHead";
import { CuentaIndice } from "../CuentaIndice";
import "../cuenta.css";
import ActivateComments from "./ActivateComments";
import { envChecks, metaChecks, MANUAL_STEPS, type SetupCheck } from "@/lib/metaSetup";

// Agency-only: is everything ready for clients to press "Continuar con
// Facebook"? What can be checked from here is checked; what only Meta's own
// website can confirm is a short list, in order.
export const dynamic = "force-dynamic";

const MARK: Record<SetupCheck["status"], { icon: IconName; tone?: "lima" | "coral"; label: string }> = {
  ok: { icon: "check", tone: "lima", label: "Listo" },
  fail: { icon: "warn", tone: "coral", label: "Falta" },
  unknown: { icon: "info", label: "Sin confirmar" },
};

function CheckRow({ check }: { check: SetupCheck }) {
  const m = MARK[check.status];
  return (
    <li className="cf-revisa">
      <span className="pn-ico" data-tono={m.tone}>
        <Icon name={m.icon} />
        <span className="sr-only">{m.label}</span>
      </span>
      <div>
        <b>{check.label}</b>
        <p>{check.detail}</p>
        {check.fix && <p className="mt-1.5 !text-ink">{check.fix}</p>}
      </div>
    </li>
  );
}

export default async function MetaSetupPage() {
  const session = await auth();
  if (!session?.user?.id || !(await isAgencyAdmin(session.user.id))) notFound();

  const checks = [...envChecks(), ...(await metaChecks())];
  const failing = checks.filter((c) => c.status === "fail").length;
  const configReady = checks.find((c) => c.id === "META_WA_CONFIG_ID")?.status === "ok";

  const ready = configReady && failing === 0;
  // What is missing goes first: it is what there is to do.
  const order: Record<SetupCheck["status"], number> = { fail: 0, unknown: 1, ok: 2 };
  const sorted = [...checks].sort((a, b) => order[a.status] - order[b.status]);

  return (
    <div className="pn-pagina">
      <PageHead title="Conexión Meta" />
      <div className="cf-dos">
        <CuentaIndice current="meta" agencia secciones={["datos", "avisos", "contrasena", "equipo"]} />
        <div className="cf-lado">
          <section className={`cf-tarjeta ${ready ? "pn-lima" : "pn-coral"}`}>
            <h2>{ready ? "Todo listo de nuestro lado" : failing === 1 ? "Falta 1 cosa" : failing ? `Faltan ${failing} cosas` : "Falta confirmar la configuración"}</h2>
            <p className="cf-sub">Con esto listo, tus clientes conectan su WhatsApp con un solo botón.</p>
          </section>

          <section className="cf-tarjeta cf-form pn-gris">
            <h2>Lo que revisamos solos</h2>
            <ul className="cf-filas">
              {sorted.map((c) => (
                <CheckRow key={c.id} check={c} />
              ))}
            </ul>
            {checks.find((c) => c.id === "comments-webhook")?.status === "fail" && <ActivateComments />}
          </section>

          <section className="pn-card cf-tarjeta cf-form">
            <div>
              <h2>Lo que haces tú en Meta</h2>
              <p className="cf-sub">Hazlo en este orden. Los dos primeros son los que más tardan.</p>
            </div>
            <ol className="cf-filas">
              {MANUAL_STEPS.map((step, i) => (
                <li key={step.id} className="cf-revisa">
                  <span className="pn-ico font-semibold" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div>
                    <b>{step.title}</b>
                    <p>{step.how}</p>
                    {step.link && (
                      <a href={step.link.href} target="_blank" rel="noopener noreferrer" className="pn-btn mt-2.5" data-chico="">
                        {step.link.label}
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            <p className="cf-sub">
              Mientras Meta no apruebe el acceso avanzado, el botón de Facebook solo sirve para personas con un rol en tu app (tú y tus probadores). Los demás clientes pueden conectarse con el token o con tu ayuda.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
