"use client";

import { useState } from "react";
import { NICHES } from "@/lib/claseContent";

/** Tabs by kind of business: pain, what solves it and the result. */
export function NicheTabs() {
  const [i, setI] = useState(0);
  const n = NICHES[i];
  return (
    <div className="cz-niche">
      <div className="cz-chips" role="tablist" aria-label="Tipo de negocio">
        {NICHES.map((x, k) => (
          <button key={x.tab} id={`niche-tab-${k}`} role="tab" type="button" aria-selected={k === i} aria-controls="niche-panel" onClick={() => setI(k)} className="cz-chip">
            {x.tab}
          </button>
        ))}
      </div>
      <div id="niche-panel" role="tabpanel" aria-labelledby={`niche-tab-${i}`} className="cz-niche-panel">
        <p className="cz-niche-title">
          {n.tab}
          <span aria-hidden="true" />
        </p>
        <p className="cz-label">El dolor</p>
        <p className="cz-niche-text">{n.pain}</p>
        <p className="cz-label">¿Qué lo soluciona?</p>
        <p className="cz-tags">
          {n.solves.map((t) => (
            <span key={t} className="cz-tag">
              {t}
            </span>
          ))}
        </p>
        <p className="cz-label">El resultado</p>
        <p className="cz-niche-text">{n.result}</p>
      </div>
    </div>
  );
}
