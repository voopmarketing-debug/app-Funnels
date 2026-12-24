"use client";

import { Icon } from "@/components/Icon";
import { useState, useTransition } from "react";
import { sendTestEmail, type EmailCheckResult } from "@/lib/emailCheck";

export function EmailCheckButton() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<EmailCheckResult | null>(null);
  return (
    <>
      <button type="button" disabled={pending} onClick={() => start(async () => setResult(await sendTestEmail()))} className="pn-btn">
        <Icon name="mail" />
        {pending ? "Probando…" : "Probar correos"}
      </button>
      {result && (
        <p role="status" className={`order-last w-full text-sm sm:text-right ${result.ok ? "text-[var(--status-good)]" : "text-error"}`}>
          {result.message}
        </p>
      )}
    </>
  );
}
