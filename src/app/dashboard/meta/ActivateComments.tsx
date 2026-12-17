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
        className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink disabled:opacity-60"
      >
        {pending ? "Activando…" : "Activar avisos de comentarios"}
      </button>
      {result && (
        <ul role="status" className={`space-y-0.5 text-[13px] ${result.ok ? "text-accent" : "text-error"}`}>
          {result.messages.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
