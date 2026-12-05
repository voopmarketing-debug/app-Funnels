import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// Where the logo and a fresh login land: the agent's own page (what is filled in
// first), or the "create your first agent" screen when there is no business yet.
export default async function InicioRedirect() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const first = await prisma.membership.findFirst({ where: { userId: session.user.id }, orderBy: { createdAt: "asc" }, select: { businessId: true } });
  redirect(first ? `/dashboard/businesses/${first.businessId}` : "/dashboard");
}
