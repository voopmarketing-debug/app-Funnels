"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const POLL_INTERVAL_MS = 3000;

/**
 * Invisible — just keeps the CRM (chat list, open thread, board) in sync
 * with new inbound WhatsApp messages without a manual page reload. Polls a
 * cheap signature (message count + latest timestamp) rather than the real
 * data, and only triggers a real refetch (router.refresh, re-runs this
 * route's Server Components) when that signature actually changes.
 */
export function CrmLivePoller({ businessId }: { businessId: string }) {
  const router = useRouter();
  const lastSignatureRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      let signature: string;
      try {
        if (document.visibilityState === "hidden") return;
        // A plain fetch, not a Server Action: never holds up navigation.
        const res = await fetch(`/api/live/activity/${businessId}`, { cache: "no-store" });
        if (!res.ok) return;
        signature = ((await res.json()) as { signature: string }).signature;
      } catch {
        return; // transient error — next tick tries again
      }
      if (cancelled) return;

      if (lastSignatureRef.current === null) {
        // First tick just establishes the baseline — nothing changed yet.
        lastSignatureRef.current = signature;
        return;
      }
      if (signature !== lastSignatureRef.current) {
        lastSignatureRef.current = signature;
        router.refresh();
      }
    }

    const interval = setInterval(poll, POLL_INTERVAL_MS);
    // Back on the tab (or the phone unlocked): catch up right away instead of waiting for the next tick.
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [businessId, router]);

  return null;
}
