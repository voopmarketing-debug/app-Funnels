"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { updateBusinessName, deleteBusiness } from "@/lib/actions";
import { MoreMenu } from "./MoreMenu";

/** The three dots of an agent: rename it or delete it. */
export function BusinessCardMenu({ businessId, currentName, canRename }: { businessId: string; currentName: string; canRename: boolean }) {
  const router = useRouter();
  const rename = useRef<HTMLDialogElement>(null);
  const remove = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(currentName);
  const [confirmName, setConfirmName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function open(dialog: HTMLDialogElement | null) {
    setName(currentName);
    setConfirmName("");
    setError(null);
    dialog?.showModal();
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError("Escribe un nombre.");
    startTransition(async () => {
      try {
        await updateBusinessName(businessId, trimmed);
        rename.current?.close();
        router.refresh();
      } catch {
        setError("No se pudo guardar, intenta de nuevo.");
      }
    });
  }

  function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    if (confirmName.trim() !== currentName) return setError("El nombre no coincide. Escríbelo exactamente igual.");
    startTransition(async () => {
      try {
        await deleteBusiness(businessId);
        remove.current?.close();
        router.refresh();
      } catch {
        setError("No se pudo eliminar, intenta de nuevo.");
      }
    });
  }

  return (
    <MoreMenu small label={`Opciones de ${currentName}`}>
      {canRename && (
        <button type="button" className="pn-op" onClick={() => open(rename.current)}>
          <Icon name="pencil" />
          Cambiar nombre
        </button>
      )}
      <button type="button" className="pn-op" data-tono="coral" onClick={() => open(remove.current)}>
        <Icon name="trash" />
        Eliminar
      </button>

      <dialog ref={rename} className="pn-dialogo">
        <form onSubmit={handleSave}>
          <h2>Cambiar nombre</h2>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre del agente" />
          {error && <p className="text-sm text-error">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={isPending} className="pn-btn pn-btn-lima">
              {isPending ? "Guardando…" : "Guardar"}
            </button>
            <button type="button" onClick={() => rename.current?.close()} className="pn-btn">
              Cancelar
            </button>
          </div>
        </form>
      </dialog>

      <dialog ref={remove} className="pn-dialogo">
        <form onSubmit={handleDelete}>
          <h2>¿Eliminar este agente?</h2>
          <p className="text-ink-muted">
            Se borran para siempre el agente, sus conversaciones de WhatsApp y su CRM. Escribe <strong className="text-ink">{currentName}</strong> para confirmar.
          </p>
          <input
            autoFocus
            value={confirmName}
            onChange={(e) => {
              setConfirmName(e.target.value);
              setError(null);
            }}
            aria-label="Escribe el nombre para confirmar"
          />
          {error && <p className="text-sm text-error">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={isPending} className="pn-btn !bg-[#ff6b4a] !text-[#0b0d0b]">
              {isPending ? "Eliminando…" : "Eliminar para siempre"}
            </button>
            <button type="button" onClick={() => remove.current?.close()} className="pn-btn">
              Cancelar
            </button>
          </div>
        </form>
      </dialog>
    </MoreMenu>
  );
}
