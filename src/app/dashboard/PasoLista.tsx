import { Icon } from "@/components/Icon";

/** The steps of a path, on the left: done, current and what is still ahead, with how far along it is. */
export function PasoLista({
  pasos,
  actual,
  onIr,
  libre = false,
  children,
}: {
  pasos: string[];
  /** Index of the current step. */
  actual: number;
  onIr: (paso: number) => void;
  /** Every step can be opened, not only the ones already done. */
  libre?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <aside className="cf-indice cf-pasos">
      {children}
      <nav aria-label="Pasos">
        {pasos.map((paso, i) => (
          <button
            key={paso}
            type="button"
            className="cf-item cf-paso"
            aria-current={i === actual ? "step" : undefined}
            data-hecho={i < actual ? "" : undefined}
            disabled={!libre && i > actual}
            onClick={() => onIr(i)}
            aria-label={`Paso ${i + 1}: ${paso}`}
          >
            <i aria-hidden="true">{i < actual ? <Icon name="check" /> : i + 1}</i>
            <span>{paso}</span>
          </button>
        ))}
      </nav>
      {actual >= 0 && (
        <div className="cf-avance">
          Vas en el paso {actual + 1} de {pasos.length}
          <div className="pn-barra">
            <i style={{ width: `${((actual + 1) / pasos.length) * 100}%` }} />
          </div>
        </div>
      )}
    </aside>
  );
}
