"use client";

import { useState } from "react";
import { ClassCta } from "../ClassSignup";

const WEEKS_PER_MONTH = 4.33;
const money = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

/** «Lo que te cuesta»: a small estimate from the numbers the person types. It promises nothing. */
export function LossCalculator() {
  const [weekly, setWeekly] = useState(40);
  const [missed, setMissed] = useState(25);
  const [buyers, setBuyers] = useState(2);
  const [value, setValue] = useState(100000);

  const lostChats = Math.round(weekly * (missed / 100) * WEEKS_PER_MONTH);
  const lostSales = lostChats * (buyers / 10);
  const lostMoney = lostSales * value;

  return (
    <div className="cz-phone">
      <div className="cz-phone-notch" aria-hidden="true" />
      <div className="cz-calc-in">
        <label htmlFor="calc-weekly" className="cz-label cz-label-dark">
          ¿Cuántas conversaciones nuevas te llegan por semana?
        </label>
        <div className="cz-slider-row">
          <input id="calc-weekly" type="range" min={5} max={300} step={5} value={weekly} onChange={(e) => setWeekly(Number(e.target.value))} className="cz-range" style={{ "--p": `${((weekly - 5) / 295) * 100}%` } as React.CSSProperties} />
          <span className="cz-mono">{weekly} / semana</span>
        </div>

        <p className="cz-label cz-label-dark">¿Cuántas se quedan sin respuesta o se contestan tarde?</p>
        <div className="cz-opts" role="group" aria-label="Porcentaje sin respuesta">
          {[10, 25, 40, 60].map((v) => (
            <button key={v} type="button" aria-pressed={missed === v} onClick={() => setMissed(v)}>
              {v}%
            </button>
          ))}
        </div>

        <p className="cz-label cz-label-dark">De cada 10 que sí atiendes, ¿cuántos te compran?</p>
        <div className="cz-opts" role="group" aria-label="Compradores de cada 10">
          {[1, 2, 3, 4, 5].map((v) => (
            <button key={v} type="button" aria-pressed={buyers === v} onClick={() => setBuyers(v)}>
              {v}
            </button>
          ))}
        </div>

        <label htmlFor="calc-value" className="cz-label cz-label-dark">
          ¿Cuánto vale una venta?
        </label>
        <div className="cz-money">
          <span>$</span>
          <input id="calc-value" inputMode="numeric" value={value ? value.toLocaleString("es-CO") : ""} onChange={(e) => setValue(Number(e.target.value.replace(/\D/g, "")) || 0)} />
        </div>
      </div>

      <div className="cz-calc-out">
        <p className="cz-label cz-label-green">Lo que se puede estar perdiendo cada mes</p>
        <p className="cz-big" aria-live="polite">
          {money(lostMoney)}
        </p>
        <p className="cz-calc-line">
          Unas <b>{lostChats}</b> conversaciones al mes se quedan sin atender, y con las que compran serían cerca de <b>{Math.round(lostSales * 10) / 10}</b> ventas que no se cierran.
        </p>
        <div className="cz-callout">
          <p className="cz-label cz-label-green">Para eso es la clase</p>
          <p>Un agente que contesta a cualquier hora atiende esas conversaciones, y el CRM te dice a quién escribirle después.</p>
        </div>
        <ClassCta primary where="clase-calculadora" label="Quiero dejar de perderlas" className="w-full" />
        <p className="cz-fine">Es una estimación con los números que tú escribes. No es una promesa de resultados.</p>
      </div>
    </div>
  );
}
