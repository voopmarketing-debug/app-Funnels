import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { confirmEmailToken } from "@/lib/emailVerification";
import { maskEmail } from "@/lib/logPrivacy";
import { SUPPORT_WHATSAPP_LINK } from "@/lib/constants";
import { FunnelsLogoMark } from "@/components/FunnelsLogoMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ResendButton } from "./ResendButton";

export const metadata = { title: "Confirma tu correo" };

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden p-6">
      <div className="fl-ambient-bg" />
      <div className="fl-grid-bg pointer-events-none absolute inset-0" />
      <ThemeToggle className="fl-nav-icon absolute right-4 top-4 z-10" />
      <div className="relative w-full max-w-sm space-y-6 fl-card-hero p-7">
        <div className="flex items-center gap-3">
          <FunnelsLogoMark className="h-7 w-7 flex-none" />
          <span className="text-sm font-bold tracking-tight text-ink">Funnels Labs</span>
        </div>
        {children}
      </div>
    </main>
  );
}

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const session = await auth();

  // Came from the link in the email.
  if (token) {
    const result = await confirmEmailToken(token);
    if (result === "ok") {
      return (
        <Shell>
          <div className="space-y-4 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent text-2xl text-accent-ink">✓</span>
            <h1 className="text-xl font-bold">¡Correo confirmado!</h1>
            <p className="text-sm text-ink-muted">Ya puedes seguir con tu cuenta.</p>
            <Link href={session?.user?.id ? "/dashboard" : "/login"} className="block w-full rounded-lg bg-accent px-4 py-3 font-semibold text-accent-ink transition hover:bg-accent-hover">
              {session?.user?.id ? "Continuar" : "Iniciar sesión"}
            </Link>
          </div>
        </Shell>
      );
    }
    return (
      <Shell>
        <div className="space-y-4">
          <h1 className="text-xl font-bold">Este enlace no sirve</h1>
          <p className="text-sm text-ink-muted">Venció o ya se usó. Inicia sesión y te enviamos uno nuevo.</p>
          <Link href="/login?callbackUrl=%2Fverificar-correo" className="block w-full rounded-lg bg-accent px-4 py-3 text-center font-semibold text-accent-ink transition hover:bg-accent-hover">
            Iniciar sesión
          </Link>
        </div>
      </Shell>
    );
  }

  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fverificar-correo");
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true, emailVerifiedAt: true } });
  if (!user) redirect("/login");
  if (user.emailVerifiedAt) redirect("/dashboard");

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <Shell>
      <div className="space-y-5">
        <div className="space-y-2">
          <h1 className="text-xl font-bold">Confirma tu correo</h1>
          <p className="text-sm text-ink-muted">
            Te enviamos un enlace a <strong className="text-ink">{maskEmail(user.email)}</strong>. Ábrelo para seguir. Si no lo ves, revisa el spam.
          </p>
        </div>
        <ResendButton />
        <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
          <a href={SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
            Escríbenos por WhatsApp
          </a>
          <form action={logout}>
            <button type="submit" className="underline hover:text-ink">
              Salir
            </button>
          </form>
        </div>
      </div>
    </Shell>
  );
}
