"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { inviteTeamMember, removeTeamMember, setTeamMemberFlowAccess } from "@/lib/actions";
import { askConfirm } from "@/components/ConfirmHost";
import { Switch } from "../Switch";

export type TeamMember = { userId: string; name: string | null; email: string; canManageFlows: boolean };

export type TeamBusiness = {
  businessId: string;
  businessName: string;
  limit: number | null;
  members: TeamMember[];
};

export function TeamMembersManager({ businesses }: { businesses: TeamBusiness[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [isSubmitting, startSubmitting] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState(businesses[0]?.businessId ?? "");

  if (businesses.length === 0) return null;

  const selected = businesses.find((b) => b.businessId === selectedId) ?? businesses[0];
  const atLimit = selected.limit !== null && selected.members.length >= selected.limit;

  function handleInvite(formData: FormData) {
    setError(null);
    setNotice(null);
    startSubmitting(async () => {
      try {
        const res = await inviteTeamMember(selected.businessId, formData);
        setNotice(
          res.status === "created"
            ? `Cuenta creada para ${res.email}. Ya puede entrar con el correo y la contraseña que pusiste.`
            : `${res.email} ya tenía cuenta. La agregamos a "${selected.businessName}" y entra con su contraseña de siempre.`,
        );
        formRef.current?.reset();
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "No se pudo crear esta cuenta");
      }
    });
  }

  function handleFlowAccess(userId: string, allowed: boolean) {
    setError(null);
    setNotice(null);
    startSubmitting(async () => {
      try {
        await setTeamMemberFlowAccess(selected.businessId, userId, allowed);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "No se pudo cambiar el permiso");
      }
    });
  }

  async function handleRemove(userId: string, label: string) {
    if (!(await askConfirm({ title: `¿Quitar a "${label}" del equipo?`, message: `Ya no podrá entrar a "${selected.businessName}".`, confirmLabel: "Sí, quitar", tone: "danger" })))
      return;
    setRemovingId(userId);
    startSubmitting(async () => {
      await removeTeamMember(selected.businessId, userId);
      setRemovingId(null);
      router.refresh();
    });
  }

  return (
    <section className="cf-tarjeta cf-form pn-gris">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2>Equipo de ventas</h2>
          <p className="cf-sub max-w-2xl">
            Cada vendedor entra con su usuario y trabaja sus chats y el CRM. No ve tu plan, tus claves de WhatsApp ni la configuración del
            agente, y no puede borrar nada del negocio.
          </p>
        </div>
        <span className="pn-chip" data-tono="negro">
          {selected.limit !== null ? `${selected.members.length} de ${selected.limit}` : selected.members.length}{" "}
          {selected.limit === 1 || (selected.limit === null && selected.members.length === 1) ? "persona" : "personas"}
        </span>
      </div>

      {businesses.length > 1 && (
        <label className="cf-campo max-w-md">
          <span>Negocio</span>
          <select
            value={selected.businessId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setError(null);
              setNotice(null);
            }}
          >
            {businesses.map((b) => (
              <option key={b.businessId} value={b.businessId}>
                {b.businessName}
              </option>
            ))}
          </select>
        </label>
      )}

      {selected.members.length > 0 && (
        <ul className="cf-filas">
          {selected.members.map((member) => {
            const label = member.name ?? member.email;
            return (
              <li key={member.userId} className="pn-fila flex-wrap !bg-white">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="break-words font-semibold">{label}</p>
                  <p className="break-words text-sm text-ink-muted">{member.email}</p>
                </div>
                <div className="flex flex-none items-center gap-2 text-sm" title="Si lo apagas, esta persona ve los flujos pero no los crea ni los cambia">
                  Crea flujos
                  <Switch
                    on={member.canManageFlows}
                    disabled={isSubmitting}
                    onClick={() => handleFlowAccess(member.userId, !member.canManageFlows)}
                    label={`Puede crear flujos: ${label}`}
                  />
                </div>
                <button type="button" disabled={removingId === member.userId} onClick={() => handleRemove(member.userId, label)} className="pn-btn" data-chico="">
                  Quitar
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {atLimit ? (
        <p className="cf-sub">
          Llegaste al máximo de {selected.limit} {selected.limit === 1 ? "persona" : "personas"} de tu plan. Quita a alguien o sube de plan para tener más cupos.
        </p>
      ) : (
        <form ref={formRef} action={handleInvite} className="cf-form">
          <h3 className="pn-t">Agregar a alguien</h3>
          <div className="cf-campos cf-tres">
            <label className="cf-campo">
              <span>Nombre</span>
              <input type="text" name="name" required placeholder="Ej: Juan Pérez" disabled={isSubmitting} />
            </label>
            <label className="cf-campo">
              <span>Correo</span>
              <input type="email" name="email" required placeholder="correo@ejemplo.com" disabled={isSubmitting} />
            </label>
            <label className="cf-campo">
              <span>Contraseña</span>
              <input type="password" name="password" required minLength={10} autoComplete="new-password" placeholder="Mínimo 10 caracteres" disabled={isSubmitting} />
            </label>
          </div>
          <p className="cf-sub">Tú eliges la contraseña y se la compartes. Si ese correo ya tiene cuenta, entra con la suya de siempre.</p>
          <button type="submit" disabled={isSubmitting} className="pn-btn pn-btn-lima justify-self-start">
            {isSubmitting ? "Creando…" : "Crear usuario"}
          </button>
        </form>
      )}
      {error && <p className="text-error">{error}</p>}
      {notice && (
        <p role="status" className="font-medium">
          {notice}
        </p>
      )}
    </section>
  );
}
