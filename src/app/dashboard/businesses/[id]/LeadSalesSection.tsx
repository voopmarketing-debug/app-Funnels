"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { deleteSale, getConversationSales } from "@/lib/saleActions";
import type { SaleRow } from "@/lib/sales";
import { SaleDialog } from "./SaleDialog";
import { askConfirm } from "@/components/ConfirmHost";
import { formatMoney } from "@/lib/currency";

function money(value: number, currency = "COP"): string {
  return formatMoney(value, currency);
}

/**
 * What this contact has bought, as tiles of the ficha: the count goes first (with `beside` next to it), the rest of the
 * ficha (`children`) in the middle and "Registrar venta" at the end.
 */
export function LeadSalesSection({
  businessId,
  conversationId,
  beside,
  children,
}: {
  businessId: string;
  conversationId: string;
  beside?: ReactNode;
  children?: ReactNode;
}) {
  const [sales, setSales] = useState<SaleRow[] | null>(null);
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    getConversationSales(businessId, conversationId).then((res) => {
      if (!cancelled) setSales(res.ok ? res.sales : []);
    });
    return () => {
      cancelled = true;
    };
  }, [businessId, conversationId]);

  async function remove(sale: SaleRow) {
    if (!(await askConfirm({ message: `¿Borrar la venta de ${money(sale.amount, sale.currency)}?`, confirmLabel: "Sí, borrar", tone: "danger" }))) return;
    setSales((prev) => prev?.filter((s) => s.id !== sale.id) ?? null);
    startTransition(async () => {
      const res = await deleteSale(businessId, sale.id);
      if (!res.ok) setSales((prev) => (prev ? [sale, ...prev] : [sale]));
    });
  }

  // One total per currency: US$97 and $97.000 pesos are never added together.
  const totals = new Map<string, number>();
  for (const s of sales ?? []) totals.set(s.currency, (totals.get(s.currency) ?? 0) + s.amount);
  const totalLabel = [...totals.entries()].map(([currency, amount]) => money(amount, currency)).join(" · ");

  return (
    <>
      <section className="ch-dato" aria-label="Compras">
        <h3>Compras</h3>
        <p className="ch-grande">{sales === null ? "…" : sales.length}</p>
        {totalLabel && <p className="mt-0.5 text-[13px] text-ink-muted">{totalLabel}</p>}
      </section>
      {beside}
      {sales && sales.length > 0 && (
        <section className="ch-dato" data-ancho>
          <h3>Lo que ha comprado</h3>
          <ul className="space-y-1.5">
            {sales.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold tabular-nums text-ink">{money(s.amount, s.currency)}</p>
                  <p className="truncate text-xs text-ink-muted">
                    {s.quantity > 1 ? `${s.quantity} × ` : ""}
                    {s.productName ?? "Venta"} · {new Date(s.closedAt).toLocaleDateString("es-CO", { day: "numeric", month: "short" })}
                    {s.aiAssisted && <span className="text-accent"> · con IA</span>}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => remove(s)}
                  aria-label={`Borrar la venta de ${money(s.amount, s.currency)}`}
                  title="Borrar venta"
                  className="flex h-8 w-8 flex-none items-center justify-center rounded-full text-ink-faint transition hover:bg-surface-2 hover:text-error"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {children}
      <button type="button" onClick={() => setOpen(true)} className="ch-boton col-span-2" data-tono="lima">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M14.5 9.3c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.4.7-2.4 1.8 0 2.4 5 1.3 5 3.7 0 1.1-1.1 1.9-2.6 1.9-1.2 0-2.1-.5-2.6-1.4M12 6.7v1.4M12 15.5V17" />
        </svg>
        Registrar venta
      </button>
      <SaleDialog
        businessId={businessId}
        conversationId={conversationId}
        open={open}
        onClose={() => setOpen(false)}
        onSaved={(sale) => setSales((prev) => [sale, ...(prev ?? [])])}
      />
    </>
  );
}
