import { CrmView } from "../../crm/CrmView";

// The same screen as Difusiones with this broadcast chosen. On a phone, only its report.
export default async function Page({ params }: { params: Promise<{ id: string; broadcastId: string }> }) {
  const { id, broadcastId } = await params;
  return <CrmView id={id} section="difusiones" query={{}} broadcastId={broadcastId} />;
}
