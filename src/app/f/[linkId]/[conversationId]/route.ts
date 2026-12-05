import { NextRequest, NextResponse } from "next/server";
import { registerFlowLinkClick } from "@/lib/automations/linkTracking";

// A link sent inside a conversation flow goes through here: it notes who opened
// it (for the flow's Resultados) and redirects to the real address. The target
// is always read from our own record of that link, never from the request.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ linkId: string; conversationId: string }> }) {
  const { linkId, conversationId } = await params;
  const target = await registerFlowLinkClick(linkId, conversationId);
  if (!target) return new NextResponse("Enlace no encontrado", { status: 404 });
  return NextResponse.redirect(target, { status: 302 });
}
