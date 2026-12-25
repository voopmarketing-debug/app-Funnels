/** A flow in miniature: the trigger, a message and its two ways out. Decorative. */
export function FlowDrawing({ tone = "oscuro" }: { tone?: "claro" | "oscuro" }) {
  const light = tone === "claro";
  const line = light ? "#0b0d0b" : "var(--dib-linea)";
  const card = light ? "#fff" : "var(--dib-carta)";
  const text = light ? "#0b0d0b" : "var(--dib-texto)";
  const soft = light ? "#aab0a6" : "var(--dib-suave)";
  return (
    <svg viewBox="0 0 220 90" className="au-dibujo" aria-hidden="true">
      <path d="M56 45h30M126 45c22 0 12-27 34-27M126 45c22 0 12 27 34 27" fill="none" stroke={line} strokeWidth="2.5" />
      <rect x="4" y="30" width="56" height="30" rx="10" fill={light ? "#0b0d0b" : "var(--dib-inicio)"} />
      <rect x="16" y="41" width="26" height="7" rx="3.5" fill={light ? "#b5ff2b" : "#0b0d0b"} />
      <rect x="84" y="24" width="46" height="42" rx="11" fill={card} />
      <rect x="93" y="35" width="28" height="6" rx="3" fill={text} />
      <rect x="93" y="47" width="18" height="6" rx="3" fill={soft} />
      <rect x="158" y="4" width="56" height="28" rx="10" fill={card} />
      <rect x="168" y="15" width="28" height="6" rx="3" fill={text} />
      <rect x="158" y="58" width="56" height="28" rx="10" fill={card} />
      <rect x="168" y="69" width="20" height="6" rx="3" fill={text} />
    </svg>
  );
}
