"use client";

import { useActionState } from "react";
import { Icon } from "@/components/Icon";
import { updateOwnProfile, type UpdateProfileState } from "@/lib/actions";

export function AccountForm({
  email,
  name,
  phone,
  city,
  country,
  facebook,
  instagram,
  tiktok,
  linkedin,
}: {
  email: string;
  name: string;
  phone: string;
  city: string;
  country: string;
  facebook: string;
  instagram: string;
  tiktok: string;
  linkedin: string;
}) {
  const [state, formAction, isPending] = useActionState<UpdateProfileState, FormData>(
    updateOwnProfile,
    { error: null, saved: false },
  );

  return (
    <form action={formAction} className="cf-tarjeta cf-form pn-gris">
      <div>
        <h2>Tus datos</h2>
        <p className="cf-sub">Tu agente los usa si le preguntan dónde estás o por tus redes.</p>
      </div>
      <div className="cf-campos">
        <Field label="Nombre" name="name" value={name} required />
        <div className="cf-campo">
          <span>Correo de acceso</span>
          <p className="cf-fijo">{email}</p>
        </div>
        <Field label="WhatsApp" name="phone" type="tel" value={phone} placeholder="+57 300 123 4567" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ciudad" name="city" value={city} placeholder="Bogotá" />
          <Field label="País" name="country" value={country} placeholder="Colombia" />
        </div>
        <Field label="Instagram" name="instagram" value={instagram} placeholder="@tunegocio" />
        <Field label="Facebook" name="facebook" value={facebook} placeholder="facebook.com/tunegocio" />
        <Field label="TikTok" name="tiktok" value={tiktok} placeholder="@tunegocio" />
        <Field label="LinkedIn" name="linkedin" value={linkedin} placeholder="linkedin.com/company/tunegocio" />
      </div>

      {state.error && <p className="text-error">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={isPending} className="pn-btn pn-btn-lima">
          {isPending ? "Guardando…" : "Guardar cambios"}
        </button>
        {state.saved && !isPending && (
          <span role="status" className="flex items-center gap-1.5 font-medium">
            <Icon name="check" />
            Guardado
          </span>
        )}
      </div>
    </form>
  );
}

function Field({ label, name, value, type = "text", placeholder, required }: { label: string; name: string; value: string; type?: string; placeholder?: string; required?: boolean }) {
  return (
    <label className="cf-campo">
      <span>{label}</span>
      <input name={name} type={type} defaultValue={value} placeholder={placeholder} required={required} />
    </label>
  );
}
