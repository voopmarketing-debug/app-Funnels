"use client";

import { useState } from "react";
import Link from "next/link";
import { formatPhone } from "@/lib/contactDisplay";
import { ContactAvatar } from "@/components/ContactAvatar";
import type { AppointmentRow } from "@/lib/appointmentsList";
import { Card } from "../redes/DashboardParts";

// Who booked: a name, a date, and (opening the row) what they answered in the booking form.

const when = (iso: string) => {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat("es-CO", { weekday: "short", day: "numeric", month: "short", timeZone: "America/Bogota" }).format(d).replace(",", "");
  const time = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" }).format(d).replace(/\s?([ap])\.?\s?m\./i, " $1m");
  return { date, time };
};

function Row({ r, businessId }: { r: AppointmentRow; businessId: string }) {
  const [open, setOpen] = useState(false);
  const { date, time } = when(r.at);
  const hasDetails = r.answers.length > 0 || !!r.note || !!r.email;
  return (
    <li>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 md:flex-nowrap md:py-2.5">
        <ContactAvatar name={r.name} phone={r.phone} size="md" />
        <div className="min-w-0 flex-1 basis-32">
          <p className="truncate text-sm font-semibold text-ink">
            {r.conversationId ? (
              <Link href={`/dashboard/businesses/${businessId}/conversaciones?conv=${r.conversationId}`} className="hover:text-accent hover:underline">
                {r.name}
              </Link>
            ) : (
              r.name
            )}
          </p>
          <p className="truncate text-xs text-ink-muted">
            {formatPhone(r.phone)}
            {r.service && ` · ${r.service}`}
            {r.professional && ` · ${r.professional}`}
          </p>
        </div>
        <div className="flex-none text-right">
          <p className="text-sm font-semibold tabular-nums text-ink first-letter:uppercase">{date}</p>
          <p className="text-xs tabular-nums text-ink-muted">{time}</p>
        </div>
        {/* Where it was booked is plain text; the way into the chat is a real button. */}
        <span className="hidden flex-none text-[11px] text-ink-faint md:inline" title={r.source === "agenda" ? "Agendó en tu página de agenda" : "Quedó registrada desde una conversación"}>
          {r.source === "agenda" ? "desde la agenda web" : "desde un chat"}
        </span>
        {/* On a phone the buttons take their own line under the name; from md they sit in the row. */}
        <div className="flex w-full items-center gap-2 pl-[3.25rem] md:w-auto md:flex-none md:gap-3 md:pl-0">
          {r.conversationId && (
            <Link
              href={`/dashboard/businesses/${businessId}/conversaciones?conv=${r.conversationId}`}
              className="flex-none rounded-md border border-border-strong px-2.5 py-1 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent"
            >
              Abrir chat
            </Link>
          )}
          {hasDetails ? (
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Ver lo que respondió ${r.name}`} className="flex-none rounded-md px-2 py-1 text-xs font-semibold text-accent hover:bg-surface-2">
              {open ? "Ocultar" : "Ver datos"}
            </button>
          ) : (
            <span className="hidden w-[4.5rem] flex-none md:block" aria-hidden="true" />
          )}
        </div>
      </div>
      {open && (
        <dl className="mb-2 ml-12 space-y-1.5 rounded-xl bg-surface-2/60 p-3 text-sm">
          {r.email && (
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-ink-muted">Correo</dt>
              <dd className="font-medium text-ink">{r.email}</dd>
            </div>
          )}
          {r.note && (
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-ink-muted">Nota</dt>
              <dd className="font-medium text-ink">{r.note}</dd>
            </div>
          )}
          {r.answers.map((a, i) => (
            <div key={i} className="flex flex-wrap gap-x-2">
              <dt className="text-ink-muted">{a.label}</dt>
              <dd className="font-medium text-ink">{a.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}

export function AppointmentsCard({ businessId, period, upcoming, periodLabel }: { businessId: string; period: AppointmentRow[]; upcoming: AppointmentRow[]; periodLabel: string }) {
  const [tab, setTab] = useState<"period" | "upcoming">(period.length === 0 && upcoming.length > 0 ? "upcoming" : "period");
  const list = tab === "period" ? period : upcoming;
  return (
    <Card title="Quién agendó">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div role="radiogroup" aria-label="Qué citas ver" className="fl-seg">
          <button type="button" role="radio" aria-checked={tab === "period"} onClick={() => setTab("period")} className="fl-seg-item px-3 py-1 text-xs">
            {periodLabel}
            <span className="font-normal text-ink-muted tabular-nums">{period.length}</span>
          </button>
          <button type="button" role="radio" aria-checked={tab === "upcoming"} onClick={() => setTab("upcoming")} className="fl-seg-item px-3 py-1 text-xs">
            Próximas
            <span className="font-normal text-ink-muted tabular-nums">{upcoming.length}</span>
          </button>
        </div>
      </div>
      {list.length === 0 ? (
        <p className="py-3 text-sm text-ink-muted">{tab === "period" ? "Nadie agendó en este periodo." : "No hay citas próximas."}</p>
      ) : (
        <ul className="max-h-96 divide-y divide-border overflow-y-auto pr-1">
          {list.map((r) => (
            <Row key={r.key} r={r} businessId={businessId} />
          ))}
        </ul>
      )}
    </Card>
  );
}
