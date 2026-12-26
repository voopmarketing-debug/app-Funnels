"use client";

import { useRef, useState } from "react";
import { BroadcastSteps, type BroadcastAudience, type BroadcastInitial, type BroadcastStepsData } from "../difusiones/BroadcastSteps";

export type { BroadcastAudience, BroadcastInitial };

/** The three steps of a broadcast in a window, for the places that are not the Difusiones page (and to repeat one). */
export function BroadcastDialog({
  audience = null,
  initial,
  title = "Nueva difusión",
  triggerLabel = "Nueva difusión",
  triggerClassName = "pn-btn",
  ...data
}: BroadcastStepsData & {
  audience?: BroadcastAudience | null;
  initial?: BroadcastInitial;
  title?: string;
  triggerLabel?: React.ReactNode;
  triggerClassName?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // 0 = never opened: the steps are only built when someone asks for them, and start clean each time.
  const [formKey, setFormKey] = useState(0);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFormKey((k) => k + 1);
          dialogRef.current?.showModal();
        }}
        className={triggerClassName}
      >
        {triggerLabel}
      </button>
      <dialog ref={dialogRef} className="df-ventana" aria-label={title}>
        {formKey > 0 && (
          <>
            <header>
              <h2>{title}</h2>
              <button type="button" className="pn-btn" data-solo="" onClick={() => dialogRef.current?.close()} aria-label="Cerrar" title="Cerrar">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </header>
            <BroadcastSteps key={formKey} {...data} audience={audience} initial={initial} onDone={() => dialogRef.current?.close()} />
          </>
        )}
      </dialog>
    </>
  );
}
