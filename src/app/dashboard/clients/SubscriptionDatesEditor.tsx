"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateBusinessSubscription } from "@/lib/actions";

// Converts a Date to the yyyy-mm-dd string <input type="date"> needs, in
// local time (not toISOString, which shifts by the UTC offset and can show
// the wrong day) — this is a display date, not a timestamp.
function toDateInputValue(date: Date | null): string {
  if (!date) return "";
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function SubscriptionDatesEditor({
  businessId,
  startedAt,
  endsAt,
}: {
  businessId: string;
  startedAt: Date | null;
  endsAt: Date | null;
}) {
  const router = useRouter();
  const [start, setStart] = useState(toDateInputValue(startedAt));
  const [end, setEnd] = useState(toDateInputValue(endsAt));
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const dirty = start !== toDateInputValue(startedAt) || end !== toDateInputValue(endsAt);

  function handleSave() {
    setError(null);
    startTransition(async () => {
      try {
        await updateBusinessSubscription(businessId, { startedAt: start || null, endsAt: end || null });
        router.refresh();
      } catch {
        setError("No se pudo guardar");
      }
    });
  }

  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-sm text-ink-muted">
          Empezó
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="cl-campo w-full" />
        </label>
        <label className="grid gap-1 text-sm text-ink-muted">
          Vence
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="cl-campo w-full" />
        </label>
      </div>
      {dirty && (
        <button type="button" disabled={isPending} onClick={handleSave} className="pn-btn pn-btn-lima justify-self-start">
          {isPending ? "Guardando…" : "Guardar fechas"}
        </button>
      )}
      {error && <span className="text-sm text-error">{error}</span>}
    </div>
  );
}
