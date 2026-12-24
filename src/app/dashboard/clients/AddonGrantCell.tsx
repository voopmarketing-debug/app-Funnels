"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ADDON_PACKS } from "@/lib/addonPacks";
import { grantAddonManually } from "@/lib/addonActions";
import { askConfirm } from "@/components/ConfirmHost";

/** Agency-only: see a client's active packs and grant one by hand. */
export function AddonGrantCell({
  ownerUserId,
  active,
}: {
  ownerUserId: string;
  active: { id: string; title: string; expiresAt: string }[];
}) {
  const router = useRouter();
  const [packKey, setPackKey] = useState(ADDON_PACKS[0].key);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function grant() {
    const pack = ADDON_PACKS.find((p) => p.key === packKey);
    if (!pack || !(await askConfirm({ title: `¿Activar ${pack.title}?`, message: "Se activa por 30 días a este cliente.", confirmLabel: "Sí, activar" }))) return;
    setError(null);
    startTransition(async () => {
      try {
        await grantAddonManually(ownerUserId, packKey);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "No se pudo activar");
      }
    });
  }

  return (
    <div className="grid gap-2">
      {active.map((a) => (
        <p key={a.id} className="text-sm text-ink">
          {a.title} <span className="text-ink-muted">vence {a.expiresAt}</span>
        </p>
      ))}
      <div className="flex items-center gap-2">
        <select
          value={packKey}
          onChange={(e) => setPackKey(e.target.value)}
          aria-label="Paquete a activar"
          className="cl-campo flex-1"
        >
          {ADDON_PACKS.filter((p) => !p.retired).map((p) => (
            <option key={p.key} value={p.key}>
              {p.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={grant}
          disabled={isPending}
          className="pn-btn"
        >
          {isPending ? "…" : "Activar"}
        </button>
      </div>
      {error && <p className="text-sm text-error">{error}</p>}
    </div>
  );
}
