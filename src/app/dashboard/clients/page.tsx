import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { getClientRows } from "@/lib/clientRows";
import { CreateClientForm } from "./CreateClientForm";
import { EmailCheckButton } from "./EmailCheckButton";
import { ClientsList } from "./ClientsList";
import "./clientes.css";

export default async function ClientsPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const now = new Date();
  const rows = await getClientRows(session.user.id, now);
  if (!rows) notFound();

  return (
    <ClientsList rows={rows} nowIso={now.toISOString()} supportHost={process.env.APP_HOST ?? "agente.funnelslabs.app"}>
      <EmailCheckButton />
      <CreateClientForm />
    </ClientsList>
  );
}
