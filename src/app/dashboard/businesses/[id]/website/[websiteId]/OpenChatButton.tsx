"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createContact } from "@/lib/actions";
import { ChatIcon } from "./builderIcons";

/**
 * The chat icon on an appointment: opens that person's conversation INSIDE the
 * platform (not WhatsApp Web), so everything is written from one place. If the
 * person has no conversation yet, the contact is created first; the chat then
 * offers a template when the 24-hour window is closed, or free text when open.
 */
export function OpenChatButton({
  businessId,
  phone,
  name,
  className,
}: {
  businessId: string;
  phone: string;
  name?: string;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function open() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await createContact(businessId, { phone, name });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        router.push(`/dashboard/businesses/${businessId}/conversaciones?conv=${result.conversationId}`);
      } catch {
        setError("No se pudo abrir la conversación. Inténtalo de nuevo.");
      }
    });
  }

  return (
    <span className="flex flex-none flex-col items-end gap-1">
      <button
        type="button"
        onClick={open}
        disabled={pending}
        title="Abrir la conversación en la plataforma"
        aria-label="Abrir la conversación en la plataforma"
        className={className}
      >
        <ChatIcon className={`h-4 w-4 ${pending ? "animate-pulse" : ""}`} />
      </button>
      {error && (
        <span role="alert" className="max-w-[12rem] text-right text-[11px] text-red-400">
          {error}
        </span>
      )}
    </span>
  );
}
