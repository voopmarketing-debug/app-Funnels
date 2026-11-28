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
  return <CrmView id={id} section="conversaciones" query={sp} />;
}
