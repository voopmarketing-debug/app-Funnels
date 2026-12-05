import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { canEditFlows } from "@/lib/flowAccess";
import { ensureLayout } from "@/lib/automations/flowLayout";
import { libraryFlow } from "@/lib/automations/flowLibrary";
import { loadEditorData } from "../editorData";
import { NewFlowEditor } from "./NewFlowEditor";

// A flow that does not exist yet: a ready-made one from the library (?plantilla=)
// or a draft the AI just built (?borrador=, kept in the browser tab). It is only
// created when the person presses «Guardar flujo» in the editor.
export default async function NewFlowPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ plantilla?: string; borrador?: string }> }) {
  const { id } = await params;
  const { plantilla, borrador } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) return null;
  const membership = await prisma.membership.findUnique({ where: { userId_businessId: { userId: session.user.id, businessId: id } }, select: { role: true, canManageFlows: true } });
  if (!membership || !canEditFlows(membership.role, membership.canManageFlows)) notFound();
  const { editorData, whatsappConnected } = await loadEditorData(id);
  const item = plantilla ? libraryFlow(plantilla) : null;
  if (!item && !borrador) notFound();

  return (
    <NewFlowEditor
      businessId={id}
      data={editorData}
      whatsappConnected={whatsappConnected}
      backHref={`/dashboard/businesses/${id}/automatizaciones`}
      ready={item ? { name: item.title, triggers: item.triggers, flow: ensureLayout(item.flow) } : null}
      draftToken={item ? null : (borrador ?? null)}
    />
  );
}
