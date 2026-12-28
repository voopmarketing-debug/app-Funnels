"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { EmptyState } from "@/app/dashboard/EmptyState";
import { ClientDate } from "@/components/ClientDate";
import { askConfirm } from "@/components/ConfirmHost";
import { Icon } from "@/components/Icon";
import { formatMoney } from "@/lib/currency";
import { clearOrderAlert, setOrderPaid, setOrderStatus } from "@/lib/store/actions";

type Status = "NEW" | "PREPARING" | "SHIPPED" | "DELIVERED" | "CANCELLED";
export type OrderRow = {
  id: string;
  number: number;
  status: Status;
  payment: "PENDING" | "PAID" | "REFUNDED";
  method: string;
  mpStatus: string | null;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  city: string | null;
  zone: string | null;
  notes: string | null;
  items: { id: string; name: string; choice: string[]; qty: number; price: number; image: string | null }[];
  subtotal: number;
  shipping: number;
  shippingKnown: boolean;
  total: number;
  currency: string;
  alert: string | null;
  conversationId: string | null;
  createdAt: string;
};

/** An online order nobody finished paying: it is not work yet, it is somebody to write to. */
const unpaid = (o: OrderRow) => o.method === "online" && o.payment === "PENDING" && o.status !== "CANCELLED";
const statusName = (o: OrderRow, s: Status = o.status) => ({ NEW: "Nuevo", PREPARING: "Preparando", SHIPPED: o.address ? "Enviado" : "Listo para recoger", DELIVERED: "Entregado", CANCELLED: "Cancelado" })[s];
const METHOD: Record<string, string> = { online: "En línea", delivery: "Contraentrega", transfer: "Transferencia" };

function payName(o: OrderRow): { text: string; tone?: string } {
  if (o.payment === "PAID") return { text: "Pagado", tone: "lima" };
  if (o.payment === "REFUNDED") return { text: "Devuelto" };
  if (o.method === "online") return o.mpStatus === "rejected" ? { text: "Pago rechazado", tone: "coral" } : o.mpStatus === "pending" || o.mpStatus === "in_process" ? { text: "Pago en proceso" } : { text: "Sin pagar" };
  return { text: o.method === "delivery" ? "Paga al recibir" : "Falta la transferencia", tone: o.method === "transfer" ? "coral" : undefined };
}

type Filter = "todo" | "listos" | "sinpagar" | "cancelados";

export function OrdersView({ businessId, orders, hasStore }: { businessId: string; orders: OrderRow[]; hasStore: boolean }) {
  const [filter, setFilter] = useState<Filter>("todo");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const open = orders.find((o) => o.id === openId) ?? null;

  if (orders.length === 0)
    return (
      <EmptyState scene="sitio" title={hasStore ? "Aquí llegan tus pedidos" : "Todavía no tienes tienda"}>
        {hasStore ? (
          <>
            Antes de compartir tu tienda, <Link href={`/dashboard/businesses/${businessId}/pedidos?ver=cobros`} className="underline">elige cómo te pagan y cuánto cobras por el envío</Link>.
          </>
        ) : (
          <>
            Créala en <Link href={`/dashboard/businesses/${businessId}/website`} className="underline">Sitio web</Link> con una plantilla de tienda.
          </>
        )}
      </EmptyState>
    );

  // Money given back: nothing left to do with it, unless it had already been delivered.
  const dropped = (o: OrderRow) => o.status === "CANCELLED" || (o.payment === "REFUNDED" && o.status !== "DELIVERED");
  const work = (o: OrderRow) => !unpaid(o) && !dropped(o);
  const groups: { key: Filter; label: string; match: (o: OrderRow) => boolean }[] = [
    { key: "todo", label: "Por entregar", match: (o) => work(o) && o.status !== "DELIVERED" },
    { key: "listos", label: "Entregados", match: (o) => work(o) && o.status === "DELIVERED" },
    { key: "sinpagar", label: "Sin pagar", match: unpaid },
    { key: "cancelados", label: "Cancelados", match: dropped },
  ];
  const q = query.trim().toLowerCase().replace(/^#/, "");
  const shown = orders.filter((o) => (q ? `${o.number} ${o.name} ${o.phone}`.toLowerCase().includes(q) : groups.find((g) => g.key === filter)!.match(o)));

  return (
    <>
      <div className="pd-barra">
        <div className="fl-seg" role="radiogroup" aria-label="Filtrar pedidos">
          {groups.map((g) => {
            const n = orders.filter(g.match).length;
            return (
              <button key={g.key} type="button" role="radio" aria-checked={!q && filter === g.key} className="fl-seg-item" onClick={() => { setFilter(g.key); setQuery(""); }}>
                {g.label} {n > 0 && <span className="pd-n">{n}</span>}
              </button>
            );
          })}
        </div>
        <label className="pn-busca">
          <Icon name="search" size={16} />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Número, nombre o celular" aria-label="Buscar pedido" />
        </label>
      </div>
      {shown.length === 0 ? (
        <p className="pn-card text-center text-ink-muted">{q ? "No encontramos ese pedido." : filter === "todo" ? "No tienes pedidos por entregar." : "Nada por aquí."}</p>
      ) : (
        <ul className="pd-lista">
          {shown.map((o) => {
            const pay = payName(o);
            const units = o.items.reduce((n, i) => n + i.qty, 0);
            return (
              <li key={o.id}>
                <button type="button" onClick={() => setOpenId(o.id)} data-alerta={o.alert ? "" : undefined}>
                  <span className="pd-num">#{o.number}</span>
                  <span className="pd-quien">
                    <b>{o.name}</b>
                    <small>
                      {o.items[0]?.name}
                      {units > 1 ? ` y ${units - 1} más` : ""} · {o.city ?? (o.address ? "" : "Recoge")}
                    </small>
                  </span>
                  <span className="pn-chip" data-tono={pay.tone}>{pay.text}</span>
                  <span className="pd-estado">{unpaid(o) ? "" : statusName(o)}</span>
                  <span className="pd-total">
                    <b>{formatMoney(o.total, o.currency)}</b>
                    <small>
                      <ClientDate date={o.createdAt} options={{ day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }} />
                    </small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {open && <OrderDialog key={open.id} businessId={businessId} order={open} onClose={() => setOpenId(null)} />}
    </>
  );
}

const NEXT: Partial<Record<Status, Status>> = { NEW: "PREPARING", PREPARING: "SHIPPED", SHIPPED: "DELIVERED" };

function OrderDialog({ businessId, order: o, onClose }: { businessId: string; order: OrderRow; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const run = (job: () => Promise<{ ok: true } | { ok: false; error: string }>) => {
    setError(null);
    start(async () => {
      const res = await job().catch(() => ({ ok: false as const, error: "No se pudo guardar. Intenta de nuevo." }));
      if (!res.ok) setError(res.error);
      else router.refresh();
    });
  };
  const pay = payName(o);
  const next = NEXT[o.status];
  const waiting = unpaid(o);
  const digits = o.phone.replace(/\D/g, "");
  const hello = encodeURIComponent(waiting ? `Hola ${o.name.split(" ")[0]}, vi que dejaste tu pedido #${o.number} sin terminar. ¿Te ayudo con algo?` : `Hola ${o.name.split(" ")[0]}, te escribo por tu pedido #${o.number}.`);
  const action = next ? { PREPARING: "Empezar a preparar", SHIPPED: o.address ? "Marcar enviado" : "Marcar listo", DELIVERED: "Marcar entregado" }[next as "PREPARING" | "SHIPPED" | "DELIVERED"] : null;

  return (
    <dialog ref={ref} className="pn-dialogo pd-ficha" aria-label={`Pedido ${o.number}`} onClose={onClose} onClick={(e) => e.target === e.currentTarget && ref.current?.close()}>
      <header>
        <h2>Pedido #{o.number}</h2>
        <p>
          <span className="pn-chip" data-tono={pay.tone}>{pay.text}</span> {!waiting && <span className="pn-chip">{statusName(o)}</span>}
        </p>
      </header>
      {o.alert && (
        <div className="pd-ojo" role="alert">
          <p>{o.alert}</p>
          <button type="button" className="pn-btn" data-chico="" disabled={pending} onClick={() => run(() => clearOrderAlert(businessId, o.id))}>
            Ya lo resolví
          </button>
        </div>
      )}
      <ul className="pd-items">
        {o.items.map((i, n) => (
          <li key={n}>
            {i.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- the product's own photo, any size
              <img src={i.image} alt="" />
            ) : (
              <span aria-hidden="true">{i.name.slice(0, 1)}</span>
            )}
            <div>
              <b>
                {i.qty} × {i.name}
              </b>
              {i.choice.length > 0 && <small>{i.choice.join(" · ")}</small>}
            </div>
            <span>{formatMoney(i.price * i.qty, o.currency)}</span>
          </li>
        ))}
      </ul>
      <dl className="pd-cuentas">
        <div>
          <dt>Envío{o.zone ? ` (${o.zone})` : ""}</dt>
          <dd>{o.address === null ? "Recoge en la tienda" : !o.shippingKnown ? "Por acordar" : o.shipping ? formatMoney(o.shipping, o.currency) : "Gratis"}</dd>
        </div>
        <div>
          <dt>Pago</dt>
          <dd>{METHOD[o.method] ?? o.method}</dd>
        </div>
        <div className="pd-suma">
          <dt>Total</dt>
          <dd>{formatMoney(o.total, o.currency)}</dd>
        </div>
      </dl>
      <div className="pd-datos">
        <p>
          <b>{o.name}</b>
          <br />
          {o.phone}
          {o.email && (
            <>
              <br />
              {o.email}
            </>
          )}
        </p>
        {o.address && (
          <p>
            <b>Entregar en</b>
            <br />
            {o.address}
            <br />
            {o.city}
          </p>
        )}
        {o.notes && (
          <p>
            <b>Indicaciones</b>
            <br />
            {o.notes}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      <footer>
        {o.conversationId ? (
          <Link className="pn-btn" href={`/dashboard/businesses/${businessId}/conversations/${o.conversationId}`}>
            <Icon name="chat" /> Abrir chat
          </Link>
        ) : null}
        <a className="pn-btn" href={`https://wa.me/${digits}?text=${hello}`} target="_blank" rel="noopener noreferrer">
          <Icon name="phone" /> WhatsApp
        </a>
        {o.payment === "PENDING" && o.status !== "CANCELLED" && (
          <button
            type="button"
            className="pn-btn"
            disabled={pending}
            onClick={async () => {
              if (waiting && !(await askConfirm({ title: "¿Ya te pagaron este pedido?", message: "Mercado Pago no nos ha confirmado el pago. Márcalo solo si te pagaron de otra forma.", confirmLabel: "Sí, ya me pagaron" }))) return;
              run(() => setOrderPaid(businessId, o.id));
            }}
          >
            <Icon name="money" /> Marcar pagado
          </button>
        )}
        {o.status === "CANCELLED" ? (
          <button type="button" className="pn-btn" disabled={pending} onClick={() => run(() => setOrderStatus(businessId, o.id, "NEW"))}>
            Volver a abrirlo
          </button>
        ) : (
          o.status !== "DELIVERED" && (
            <button
              type="button"
              className="pn-btn"
              disabled={pending}
              onClick={async () => {
                if (await askConfirm({ title: `¿Cancelar el pedido #${o.number}?`, message: `${o.payment === "PAID" ? "El dinero no se devuelve solo: hazlo desde Mercado Pago. " : ""}Las unidades vuelven a tu inventario.`, confirmLabel: "Sí, cancelar", tone: "danger" })) run(() => setOrderStatus(businessId, o.id, "CANCELLED"));
              }}
            >
              Cancelar pedido
            </button>
          )
        )}
        {next && action && !waiting && o.payment !== "REFUNDED" && o.status !== "CANCELLED" && (
          <button type="button" className="pn-btn pn-btn-lima" disabled={pending} onClick={() => run(() => setOrderStatus(businessId, o.id, next))}>
            {pending ? "Guardando…" : action}
          </button>
        )}
      </footer>
    </dialog>
  );
}
