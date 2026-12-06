import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { maskEmail } from "@/lib/logPrivacy";

// Confirming that a sign-up's email belongs to the person who typed it: a link
// is emailed, and until it is opened the dashboard asks for it (see
// app/verificar-correo). Only a SHA-256 of the token is stored, like the
// password-reset token, so reading the database is not enough to confirm an
// address.

export const VERIFY_TOKEN_TTL_MS = 48 * 60 * 60 * 1000;

/** Emails go out through the Apps Script webhook: without it nothing can be confirmed, so the step is skipped. */
export function emailVerificationAvailable(): boolean {
  return !!process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim();
}

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

/** A fixed, server-controlled host (never the request's Host header, so a spoofed host cannot redirect the link). */
export function verificationUrl(rawToken: string): string {
  const appHost = process.env.APP_HOST ?? "agente.funnelslabs.app";
  return `https://${appHost}/verificar-correo?token=${rawToken}`;
}

export function verificationEmailHtml(name: string | null, url: string): string {
  const hello = name ? `Hola ${name.replace(/[<>&"]/g, "")},` : "Hola,";
  return `
    <p>${hello}</p>
    <p>Para terminar de crear tu cuenta en Funnels Labs, confirma que este correo es tuyo:</p>
    <p><a href="${url}">Confirmar mi correo</a></p>
    <p>El enlace vence en 48 horas. Si tú no creaste esta cuenta, ignora este correo.</p>
  `;
}

/** Makes a fresh link for the account and emails it. True when the email was sent. */
export async function sendVerificationEmail(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true, emailVerifiedAt: true } });
  if (!user || user.emailVerifiedAt) return true;
  const rawToken = crypto.randomBytes(32).toString("hex");
  await prisma.user.update({
    where: { id: userId },
    data: { emailVerifyTokenHash: hashToken(rawToken), emailVerifyExpiresAt: new Date(Date.now() + VERIFY_TOKEN_TTL_MS) },
  });
  const sent = await sendEmail({ to: user.email, subject: "Confirma tu correo — Funnels Labs", html: verificationEmailHtml(user.name, verificationUrl(rawToken)) });
  console.log(`[verify] link ${sent ? "sent" : "NOT sent"} to`, maskEmail(user.email));
  return sent;
}

/** Confirms the address the link was sent to. Opening it twice is fine. */
export async function confirmEmailToken(rawToken: string): Promise<"ok" | "invalid"> {
  if (!/^[a-f0-9]{64}$/.test(rawToken)) return "invalid";
  const user = await prisma.user.findFirst({
    where: { emailVerifyTokenHash: hashToken(rawToken), emailVerifyExpiresAt: { gt: new Date() } },
    select: { id: true },
  });
  if (!user) return "invalid";
  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerifiedAt: new Date(), emailVerifyTokenHash: null, emailVerifyExpiresAt: null },
  });
  return "ok";
}
