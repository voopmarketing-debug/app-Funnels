"use client";

import { useState, useTransition } from "react";
import { activateCommentsWebhook } from "./actions";

export default function ActivateComments() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; messages: string[] } | null>(null);
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => setResult(await activateCommentsWebhook()))}
        className="pn-btn pn-btn-lima"
      >
        {pending ? "Activando…" : "Activar avisos de comentarios"}
      </button>
      {result && (
        <ul role="status" className={`space-y-0.5 text-sm ${result.ok ? "text-ink" : "text-error"}`}>
          {result.messages.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
