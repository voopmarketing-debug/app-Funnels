"use server";

import { headers } from "next/headers";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { clientIpFrom, overLimit } from "@/lib/abuseGuard";
import { sendVerificationEmail } from "@/lib/emailVerification";

export type ResendState = { ok: boolean; message: string };

// A person who did not get the email asks again; a script cannot use this to
// flood an inbox.
const RESEND_PER_USER = 3;
const RESEND_PER_IP = 10;
const RESEND_WINDOW_MS = 60 * 60 * 1000;

export async function resendVerificationEmail(): Promise<ResendState> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, message: "Inicia sesión de nuevo." };
  const userId = session.user.id;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { emailVerifiedAt: true } });
  if (!user) return { ok: false, message: "Inicia sesión de nuevo." };
  if (user.emailVerifiedAt) return { ok: true, message: "Tu correo ya está confirmado." };

  const ip = clientIpFrom(await headers());
  if ((await overLimit(`verify-user:${userId}`, RESEND_PER_USER, RESEND_WINDOW_MS)) || (await overLimit(`verify-ip:${ip}`, RESEND_PER_IP, RESEND_WINDOW_MS))) {
    return { ok: false, message: "Ya te enviamos varios correos. Espera una hora o escríbenos por WhatsApp." };
  }
  const sent = await sendVerificationEmail(userId);
  return sent
    ? { ok: true, message: "Listo, te enviamos un correo nuevo. Revisa también el spam." }
    : { ok: false, message: "No pudimos enviar el correo ahora. Inténtalo en unos minutos o escríbenos por WhatsApp." };
}
