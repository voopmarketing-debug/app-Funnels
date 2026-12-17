"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { isAgencyAdmin } from "@/lib/authz";
import { subscribeCommentsWebhook } from "@/lib/metaSetup";

/** Agency only: asks Meta to send Facebook / Instagram comments to us the moment they are written. */
export async function activateCommentsWebhook(): Promise<{ ok: boolean; messages: string[] }> {
  const session = await auth();
  if (!session?.user?.id || !(await isAgencyAdmin(session.user.id))) return { ok: false, messages: ["Solo la agencia puede hacerlo."] };
  const result = await subscribeCommentsWebhook();
  revalidatePath("/dashboard/meta");
  return result;
}
