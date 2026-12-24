"use client";

/** The on/off switch of the platform. It takes the colours of the surface it sits on (panel.css). */
export function Switch({ on, label, disabled, title, onClick }: { on: boolean; label: string; disabled?: boolean; title?: string; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} title={title} disabled={disabled} onClick={onClick} className="pn-switch">
      <i />
    </button>
  );
}
