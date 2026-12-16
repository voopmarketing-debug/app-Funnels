import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { CrmView } from "../crm/CrmView";
import SocialConversations, { type SocialChannel } from "./SocialInbox";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; conv?: string; pipeline?: string; canal?: string; c?: string; f?: string; q?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  // Messenger and Instagram conversations live here too, picked with ?canal=.
  const canal: SocialChannel | null = sp.canal === "facebook" || sp.canal === "instagram" ? sp.canal : null;
  if (canal) return <SocialConversations id={id} canal={canal} sp={{ c: sp.c, f: sp.f, q: sp.q }} />;

  // A business with no WhatsApp yet has nothing to list: say so, instead of an empty inbox.
  const [business, chats] = await Promise.all([
    prisma.business.findUnique({ where: { id }, select: { name: true, wabaPhoneNumberId: true, wabaAccessToken: true } }),
    prisma.conversation.count({ where: { businessId: id } }),
  ]);
  if (business && chats === 0 && !(business.wabaPhoneNumberId && business.wabaAccessToken)) {
    return (
      <div className="fl-card mx-auto mt-6 max-w-xl space-y-3 p-8 text-center">
        <h2 className="text-lg font-bold text-ink">WhatsApp sin conectar</h2>
        <p className="text-sm text-ink-muted">
          {business.name} todavía no tiene un número de WhatsApp conectado, por eso no hay conversaciones. Conéctalo y
          aquí aparecerán los chats de tus clientes.
        </p>
        <Link
          href={`/dashboard/businesses/${id}`}
          className="inline-block rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
        >
          Conectar WhatsApp
        </Link>
      </div>
    );
  }
  return <CrmView id={id} section="conversaciones" query={sp} />;
}
