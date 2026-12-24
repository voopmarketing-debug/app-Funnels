import "./kpis.css";
import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";
import { biggestDrop, type FunnelStep } from "@/lib/customerFunnel";

const STEP: Record<FunnelStep["key"], { label: string; icon: IconName }> = {
  wrote: { label: "Te escribieron", icon: "chat" },
  talked: { label: "Conversaron", icon: "bot" },
  booked: { label: "Agendaron", icon: "calendar" },
  bought: { label: "Compraron", icon: "money" },
};
const n0 = (n: number) => n.toLocaleString("es-CO");

/** Of the people who wrote for the first time in the period: how many talked, booked and bought. */
export function CustomerFunnel({ steps }: { steps: FunnelStep[] }) {
  const total = steps[0]?.count ?? 0;
  return (
    <section className="pn-card kp-embudo" aria-label="Clientes nuevos: hasta dónde llegaron">
      <ol>
        {steps.map((s, i) => {
          const pct = total > 0 ? Math.round((s.count / total) * 100) : 0;
          return (
            <li key={s.key} style={{ "--alto": `${pct}%`, "--parte": pct / 100 } as React.CSSProperties}>
              <p className="kp-paso">
                <span>{STEP[s.key].label}</span>
                {i > 0 && total > 0 && <small>{pct}%</small>}
              </p>
              <div className="kp-barra">
                <Icon name={STEP[s.key].icon} size={22} />
                <b>{n0(s.count)}</b>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const LOST: Record<string, { text: (n: string) => string; cta: string; path: string }> = {
  talked: { text: (n) => `${n} escribieron una vez y no volvieron a responder. Un mensaje a las 24 horas los puede traer de vuelta.`, cta: "Crear el seguimiento", path: "/automatizaciones?receta=seguimiento" },
  booked: { text: (n) => `${n} conversaron y no agendaron. Un seguimiento a las 24 horas los puede traer de vuelta.`, cta: "Crear el seguimiento", path: "/automatizaciones?receta=seguimiento" },
  bought: { text: (n) => `${n} agendaron y no han comprado. Escríbeles o registra la venta si ya la cerraste.`, cta: "Ir al CRM", path: "/crm" },
};

/** The one thing to do about it: where most people stay behind. */
export function FunnelTip({ businessId, steps }: { businessId: string; steps: FunnelStep[] }) {
  const drop = biggestDrop(steps);
  const base = `/dashboard/businesses/${businessId}`;
  const tip = drop ? LOST[drop.to.key] : null;
  const empty = (steps[0]?.count ?? 0) === 0;
  const href = tip ? base + tip.path : empty ? `${base}/website` : `${base}/crm`;
  const cta = tip ? tip.cta : empty ? "Crear una página" : "Ir al CRM";
  return (
    <section className="pn-card pn-gris kp-consejo">
      <h2 className="pn-t">{tip ? "Aquí pierdes más clientes" : empty ? "Aún no llegan clientes nuevos" : "No se te escapa nadie"}</h2>
      <p>{tip && drop ? tip.text(n0(drop.lost)) : empty ? "Comparte tu WhatsApp o crea una página para que empiecen a escribirte." : "Todos los que escribieron en este período llegaron hasta el final."}</p>
      <Link href={href} className="pn-btn pn-btn-lima">
        {cta}
      </Link>
    </section>
  );
}
