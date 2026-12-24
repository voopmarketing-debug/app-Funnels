"use client";

import { useEffect } from "react";

/**
 * Two helicopters looking for someone over the city: their lights sweep it, stop, and come back; the first one finds the
 * cursor. The drawing lives in public/landing/helicopteros.js, the same script the main page carries inside its HTML.
 */
export function Helicopters() {
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "/landing/helicopteros.js";
    document.body.append(script);
    return () => {
      script.remove();
      window.dispatchEvent(new Event("helicopteros:fin"));
    };
  }, []);
  return <canvas data-helicopteros="2" data-tono="oscuro" className="cz-helis" aria-hidden="true" />;
}
