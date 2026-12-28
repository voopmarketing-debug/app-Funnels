"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { askConfirm } from "@/components/ConfirmHost";
import { Icon } from "@/components/Icon";
import { connectMercadoPago, disconnectMercadoPago, saveSelling, type SellingInput } from "@/lib/store/actions";
import type { Shipping } from "@/lib/store/shipping";

const digits = (s: string) => Number(s.replace(/\D/g, "").slice(0, 8)) || 0;

/** How the business gets paid and what it charges for delivering: shared by all its stores. */
export function SellingForm({ businessId, account, canConnect, initial }: { businessId: string; account: { name: string; currency: string } | null; canConnect: boolean; initial: SellingInput }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(v) !== saved;
  const ship = (patch: Partial<Shipping>) => setV((x) => ({ ...x, shipping: { ...x.shipping, ...patch } }));
  const s = v.shipping;

  function save() {
    const sent = JSON.stringify(v);
    setError(null);
    start(async () => {
      const res = await saveSelling(businessId, v).catch(() => ({ ok: false as const, error: "No se pudo guardar. Intenta de nuevo." }));
      if (!res.ok) return setError(res.error);
      setSaved(sent);
      setDone(true);
      router.refresh();
    });
  }

  const money = (label: string, value: number, set: (n: number) => void, hint?: string) => (
    <label className="pd-campo">
      <span>{label}</span>
      <input inputMode="numeric" value={value ? value.toLocaleString("es-CO") : ""} placeholder="0" onChange={(e) => set(digits(e.target.value))} />
      {hint && <small>{hint}</small>}
    </label>
  );

  return (
    <div className="pd-form">
      <OnlinePay businessId={businessId} account={account} canConnect={canConnect} />

      <section className="pn-card">
        <h2 className="pn-t">Otras formas de pago</h2>
        <Toggle on={v.cashOnDelivery} title="Pago al recibir" text="El cliente paga en efectivo cuando le llega." onChange={(on) => setV({ ...v, cashOnDelivery: on })} />
        <Toggle on={v.transfer} title="Transferencia" text="Al terminar la compra le mostramos tus datos." onChange={(on) => setV({ ...v, transfer: on })} />
        {v.transfer && (
          <label className="pd-campo">
            <span>Tus datos para la transferencia</span>
            <textarea rows={3} maxLength={600} value={v.transferInfo} onChange={(e) => setV({ ...v, transferInfo: e.target.value })} placeholder={"Bancolombia, ahorros 000-000000-00\nA nombre de…\nNequi 300 000 0000"} />
          </label>
        )}
      </section>

      <section className="pn-card">
        <h2 className="pn-t">Envíos</h2>
        <div className="pd-modos" role="radiogroup" aria-label="Cómo cobras el envío">
          {(
            [
              ["flat", "Un solo precio", "Cuesta igual a todas partes"],
              ["zones", "Por ciudad o zona", "Cada una con su valor"],
              ["agree", "Lo acordamos después", "Le confirmas el valor por WhatsApp"],
              ["none", "No hago envíos", "Solo recogen en mi tienda"],
            ] as const
          ).map(([key, title, text]) => (
            <label key={key}>
              <input type="radio" name="modo" className="sr-only" checked={s.mode === key} onChange={() => ship({ mode: key, ...(key === "zones" && s.zones.length === 0 ? { zones: [{ name: "", price: 0 }] } : {}), ...(key === "none" ? { pickup: true } : {}) })} />
              <b>{title}</b>
              <small>{text}</small>
            </label>
          ))}
        </div>
        {s.mode === "flat" && money("Valor del envío", s.flat, (flat) => ship({ flat }), "En 0, el envío es gratis para todos.")}
        {s.mode === "zones" && (
          <div className="pd-zonas">
            {s.zones.map((z, i) => (
              <div key={i}>
                <input value={z.name} maxLength={60} placeholder="Ej. Bogotá" aria-label="Ciudad o zona" onChange={(e) => ship({ zones: s.zones.map((x, n) => (n === i ? { ...x, name: e.target.value } : x)) })} />
                <input inputMode="numeric" value={z.price ? z.price.toLocaleString("es-CO") : ""} placeholder="Gratis" aria-label={`Valor para ${z.name || "esta zona"}`} onChange={(e) => ship({ zones: s.zones.map((x, n) => (n === i ? { ...x, price: digits(e.target.value) } : x)) })} />
                <button type="button" className="pn-btn" data-solo="" aria-label={`Quitar ${z.name || "esta zona"}`} onClick={() => ship({ zones: s.zones.filter((_, n) => n !== i) })}>
                  <Icon name="trash" />
                </button>
              </div>
            ))}
            <button type="button" className="pn-btn" data-chico="" onClick={() => ship({ zones: [...s.zones, { name: "", price: 0 }] })}>
              <Icon name="plus" /> Agregar zona
            </button>
          </div>
        )}
        {s.mode !== "none" && s.mode !== "agree" && (
          <>
            <Toggle on={s.freeFrom !== null} title="Envío gratis desde cierto valor" text="Tu tienda le dice al cliente cuánto le falta." onChange={(on) => ship({ freeFrom: on ? 150000 : null })} />
            {s.freeFrom !== null && money("Gratis en compras desde", s.freeFrom, (freeFrom) => ship({ freeFrom }))}
          </>
        )}
        <Toggle on={s.pickup} title="Recoger en la tienda" text="El cliente pasa por su pedido, sin envío." onChange={(pickup) => ship({ pickup })} />
        {s.pickup && (
          <label className="pd-campo">
            <span>Dirección para recoger</span>
            <input value={s.pickupAddress} maxLength={200} onChange={(e) => ship({ pickupAddress: e.target.value })} placeholder="Calle, número, barrio y ciudad" />
          </label>
        )}
        <label className="pd-campo">
          <span>Cuánto se demora (opcional)</span>
          <input value={s.note} maxLength={200} onChange={(e) => ship({ note: e.target.value })} placeholder="Ej. Llega en 2 a 4 días hábiles" />
        </label>
      </section>

      <section className="pn-card">
        <h2 className="pn-t">Avisos</h2>
        <label className="pd-campo">
          <span>Correo para avisarte de cada pedido (opcional)</span>
          <input type="email" value={v.notifyEmail} maxLength={254} onChange={(e) => setV({ ...v, notifyEmail: e.target.value })} placeholder="ventas@tunegocio.com" />
          <small>También te avisamos en la campana de la plataforma y en tu celular.</small>
        </label>
      </section>

      <div className="pd-guardar" data-pendiente={dirty || undefined}>
        <button type="button" className="pn-btn pn-btn-lima" disabled={pending || !dirty} onClick={save}>
          {pending ? "Guardando…" : "Guardar cambios"}
        </button>
        {error ? (
          <p role="alert" className="text-error">
            {error}
          </p>
        ) : dirty ? (
          <p>Tienes cambios sin guardar.</p>
        ) : (
          done && <p role="status">Guardado.</p>
        )}
      </div>
    </div>
  );
}

function Toggle({ on, title, text, onChange }: { on: boolean; title: string; text: string; onChange: (on: boolean) => void }) {
  return (
    <div className="pd-toggle">
      <div>
        <b>{title}</b>
        <small>{text}</small>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label={title} className="pn-switch" onClick={() => onChange(!on)}>
        <i />
      </button>
    </div>
  );
}

/** The business's own Mercado Pago. What is pasted here goes to the server once and never comes back. */
function OnlinePay({ businessId, account, canConnect }: { businessId: string; account: { name: string; currency: string } | null; canConnect: boolean }) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (account)
    return (
      <section className="pn-card pn-lima pd-mp">
        <div>
          <h2 className="pn-t">Pago en línea activo</h2>
          <p>
            Cuenta de Mercado Pago: <b>{account.name}</b>. El dinero llega directo a esa cuenta.
          </p>
          {account.currency !== "COP" && <p>Esta cuenta cobra en {account.currency}: tus productos deben estar en esa moneda.</p>}
        </div>
        {canConnect && (
          <button
            type="button"
            className="pn-btn"
            disabled={pending}
            onClick={async () => {
              if (!(await askConfirm({ title: "¿Desconectar Mercado Pago?", message: "Tus clientes ya no podrán pagar en línea, y no nos enteraremos de los pagos que estén en proceso.", confirmLabel: "Sí, desconectar", tone: "danger" }))) return;
              start(async () => {
                await disconnectMercadoPago(businessId);
                router.refresh();
              });
            }}
          >
            Desconectar
          </button>
        )}
      </section>
    );

  return (
    <section className="pn-card">
      <h2 className="pn-t">Pago en línea con Mercado Pago</h2>
      <p className="mt-1 text-ink-muted">Tarjetas, PSE y los demás medios de tu cuenta. El dinero te llega directo: nosotros no lo tocamos.</p>
      {canConnect ? (
        <>
          <ol className="pd-pasos">
            <li>
              Entra a{" "}
              <a href="https://www.mercadopago.com.co/developers/panel/app" target="_blank" rel="noopener noreferrer">
                Tus integraciones
              </a>{" "}
              con la cuenta donde quieres recibir el dinero.
            </li>
            <li>
              Crea una aplicación: elige <b>Pagos en línea</b> y <b>Checkout Pro</b>.
            </li>
            <li>
              Abre <b>Credenciales de producción</b> y copia el <b>Access Token</b> (empieza por APP_USR).
            </li>
          </ol>
          <form
            className="pd-token"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              start(async () => {
                const res = await connectMercadoPago(businessId, token).catch(() => ({ ok: false as const, error: "No se pudo conectar. Intenta de nuevo." }));
                if (!res.ok) return setError(res.error);
                setToken("");
                router.refresh();
              });
            }}
          >
            <input type="password" autoComplete="off" spellCheck={false} value={token} onChange={(e) => setToken(e.target.value)} placeholder="Pega aquí tu Access Token" aria-label="Access Token de Mercado Pago" />
            <button type="submit" className="pn-btn pn-btn-lima" disabled={pending || token.trim().length < 20}>
              {pending ? "Revisando…" : "Conectar"}
            </button>
          </form>
          <p className="mt-2 text-sm text-ink-muted">Es una clave: no la compartas por chat. La guardamos cifrada y nadie la vuelve a ver, ni tú.</p>
          {error && (
            <p role="alert" className="mt-2 text-error">
              {error}
            </p>
          )}
        </>
      ) : (
        <p className="mt-2 text-ink-muted">Solo el dueño del negocio puede conectarlo.</p>
      )}
    </section>
  );
}
