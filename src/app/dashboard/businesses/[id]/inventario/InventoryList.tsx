"use client";

import { Icon } from "@/components/Icon";
import { EmptyState } from "@/app/dashboard/EmptyState";
import { MoreMenu } from "@/app/dashboard/MoreMenu";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { adjustStock, setLowStockAt, setTrackStock } from "@/lib/productActions";
import { askConfirm } from "@/components/ConfirmHost";

export type InventoryRow = {
  id: string;
  name: string;
  category: string | null;
  imageUrl: string | null;
  active: boolean;
  trackStock: boolean;
  stock: number;
  lowStockAt: number;
  sold30: number;
  daysLeft: number | null;
};

type Level = "out" | "low" | "ok";

function levelOf(r: InventoryRow): Level {
  if (r.stock <= 0) return "out";
  if (r.stock <= r.lowStockAt) return "low";
  return "ok";
}

const LEVEL_ORDER: Record<Level, number> = { out: 0, low: 1, ok: 2 };

const LEVEL_LABEL: Record<Level, string> = { out: "Agotado", low: "Por agotarse", ok: "Disponible" };

function digits(value: string): string {
  return value.replace(/[^0-9]/g, "").slice(0, 7);
}

function Thumb({ row }: { row: InventoryRow }) {
  return (
    <span className="in-foto">
      {row.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- Blob-hosted product photo
        <img src={row.imageUrl} alt="" />
      ) : (
        <Icon name="bag" size={22} />
      )}
    </span>
  );
}

/** One tracked product: units, pace, and the add / adjust / alert controls. */
function StockRow({ businessId, row }: { businessId: string; row: InventoryRow }) {
  const router = useRouter();
  const [mode, setMode] = useState<"add" | "set" | null>(null);
  const [value, setValue] = useState("");
  const [alertAt, setAlertAt] = useState(String(row.lowStockAt));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const level = levelOf(row);

  function save() {
    if (!mode || value === "") return;
    setError(null);
    startTransition(async () => {
      const res = await adjustStock(businessId, row.id, mode, Number(value));
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setMode(null);
      setValue("");
      router.refresh();
    });
  }

  function saveAlert() {
    if (alertAt === "" || Number(alertAt) === row.lowStockAt) return;
    startTransition(async () => {
      const res = await setLowStockAt(businessId, row.id, Number(alertAt));
      if (!res.ok) setError(res.error);
      else router.refresh();
    });
  }

  async function stopTracking() {
    if (!(await askConfirm({ title: `¿Dejar de controlar el inventario de "${row.name}"?`, message: "Volverá a mostrarse siempre como disponible.", confirmLabel: "Sí, dejar de controlar", tone: "danger" }))) return;
    startTransition(async () => {
      await setTrackStock(businessId, row.id, false);
      router.refresh();
    });
  }

  return (
    <li className={`pn-card ${isPending ? "opacity-70" : ""}`}>
      <div className="in-quien">
        <Thumb row={row} />
        <div>
          <h2 title={row.name}>{row.name}</h2>
          <p>
            {row.category}
            {row.category && !row.active && " · "}
            {!row.active && "Oculto en tu web"}
          </p>
        </div>
        <span className="pn-chip" data-tono={level === "ok" ? undefined : "coral"}>
          {LEVEL_LABEL[level]}
        </span>
      </div>

      <dl className="in-datos">
        <div>
          <dt>Unidades</dt>
          <dd className={level === "ok" ? undefined : "text-error"}>{row.stock.toLocaleString("es-CO")}</dd>
        </div>
        <div>
          <dt>Vendidos en 30 días</dt>
          <dd>{row.sold30.toLocaleString("es-CO")}</dd>
        </div>
        <div>
          <dt>Se acaba en</dt>
          <dd title="Al ritmo de ventas de los últimos 30 días">{row.stock <= 0 || row.daysLeft === null ? "—" : `${row.daysLeft} ${row.daysLeft === 1 ? "día" : "días"}`}</dd>
        </div>
      </dl>

      <div className="in-acciones">
        {mode ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <label className="text-sm text-ink-muted" htmlFor={`stock-${row.id}`}>
              {mode === "add" ? "¿Cuántas llegaron?" : "¿Cuántas tienes?"}
            </label>
            <input id={`stock-${row.id}`} autoFocus inputMode="numeric" value={value} onChange={(e) => setValue(digits(e.target.value))} placeholder="0" className="in-campo" />
            <button type="submit" disabled={isPending || value === ""} className="pn-btn pn-btn-lima">
              Guardar
            </button>
            <button type="button" onClick={() => setMode(null)} className="pn-btn">
              Cancelar
            </button>
          </form>
        ) : (
          <>
            <button type="button" onClick={() => setMode("add")} className={`pn-btn ${level === "ok" ? "" : "pn-btn-lima"}`}>
              Llegó mercancía
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("set");
                setValue(String(row.stock));
              }}
              className="pn-btn"
            >
              Ajustar
            </button>
            <MoreMenu label={`Opciones de ${row.name}`}>
              <label className="in-aviso">
                Avísame cuando queden
                <input
                  inputMode="numeric"
                  value={alertAt}
                  onChange={(e) => setAlertAt(digits(e.target.value))}
                  onBlur={saveAlert}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  aria-label={`Avisar cuando queden pocas unidades de ${row.name}`}
                  className="in-campo"
                />
              </label>
              <button type="button" onClick={stopTracking} className="pn-op" data-tono="coral">
                Dejar de controlar
              </button>
            </MoreMenu>
          </>
        )}
      </div>
      {error && <p className="text-sm text-error">{error}</p>}
    </li>
  );
}

/** Products not tracking stock yet: one click (plus their current units) turns it on. */
function UntrackedRow({ businessId, row }: { businessId: string; row: InventoryRow }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function start() {
    if (value === "") return;
    setError(null);
    startTransition(async () => {
      const res = await adjustStock(businessId, row.id, "set", Number(value));
      if (!res.ok) setError(res.error);
      else router.refresh();
    });
  }

  return (
    <li className="pn-fila flex-wrap">
      <div className="in-quien flex-1 basis-56">
        <Thumb row={row} />
        <div>
          <h2 title={row.name}>{row.name}</h2>
          {row.sold30 > 0 && <p>{row.sold30} vendidos en 30 días</p>}
        </div>
      </div>
      {open ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            start();
          }}
          className="flex items-center gap-2"
        >
          <input autoFocus inputMode="numeric" value={value} onChange={(e) => setValue(digits(e.target.value))} placeholder="¿Cuántas?" aria-label={`Unidades disponibles de ${row.name}`} className="in-campo" />
          <button type="submit" disabled={isPending || value === ""} className="pn-btn pn-btn-lima">
            Activar
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="pn-btn">
          Controlar
        </button>
      )}
      {error && <p className="w-full text-sm text-error">{error}</p>}
    </li>
  );
}

export function InventoryList({ businessId, rows }: { businessId: string; rows: InventoryRow[] }) {
  const tracked = rows.filter((r) => r.trackStock).sort((a, b) => LEVEL_ORDER[levelOf(a)] - LEVEL_ORDER[levelOf(b)]);
  const untracked = rows.filter((r) => !r.trackStock);

  if (rows.length === 0) {
    return (
      <EmptyState
        scene="producto"
        title="Primero agrega tus productos"
        actions={
          <Link href={`/dashboard/businesses/${businessId}/productos`} className="pn-btn pn-btn-lima">
            Ir al catálogo
          </Link>
        }
      >
        Luego escribes cuántas unidades tienes y cada venta del CRM las descuenta sola.
      </EmptyState>
    );
  }

  return (
    <>
      {tracked.length > 0 && (
        <ul className="in-lista">
          {tracked.map((r) => (
            <StockRow key={r.id} businessId={businessId} row={r} />
          ))}
        </ul>
      )}

      {untracked.length > 0 && (
        <section className="pn-card grid gap-3">
          <div>
            <h2 className="pn-t">Sin control de unidades</h2>
            <p className="text-ink-muted">Siempre salen como disponibles. Escribe cuántas tienes y cada venta del CRM las descuenta sola.</p>
          </div>
          <ul className="grid gap-2">
            {untracked.map((r) => (
              <UntrackedRow key={r.id} businessId={businessId} row={r} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
