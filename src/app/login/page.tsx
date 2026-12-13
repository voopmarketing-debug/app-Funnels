"use client";

import { IconText } from "@/components/Icon";
import { signIn } from "next-auth/react";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SignupShell, CheckList } from "@/components/SignupShell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SUPPORT_WHATSAPP_LINK } from "@/lib/constants";
import { safeCallbackPath } from "@/lib/safeRedirect";
import { useIsStoreApp } from "@/lib/useStoreApp";

function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path
        d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path
        d="M3 3l18 18M10.6 10.6a3 3 0 0 0 4.24 4.24M9.3 5.3A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a13.2 13.2 0 0 1-3.1 3.9M6.1 6.1C3.9 7.6 2 10 2 12s3.5 7 10 7c1.3 0 2.4-.2 3.4-.6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const searchParams = useSearchParams();
  const storeApp = useIsStoreApp();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Controlled: a form action resets its fields when it ends, which used to erase the email after a wrong password.
  const [email, setEmail] = useState("");

  // Only our own pages (never another site, however the address is written).
  const callbackUrl = safeCallbackPath(searchParams.get("callbackUrl"), "/dashboard/inicio");
  // Coming back from Mercado Pago in a browser where they weren't signed in.
  const backFromMercadoPago = callbackUrl.startsWith("/activar") && callbackUrl.includes("estado=listo");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError(null);

    let result: Awaited<ReturnType<typeof signIn>> | undefined;
    try {
      result = await signIn("credentials", {
        email: formData.get("email"),
        password: formData.get("password"),
        redirect: false,
      });
    } catch {
      setLoading(false);
      setError("No pudimos conectar. Revisa tu internet e inténtalo de nuevo.");
      return;
    }

    if (result?.error) {
      setLoading(false);
      setError("Credenciales inválidas.");
      return;
    }

    // A full page load, not router.push: the panel then reads the fresh
    // session cookie on the first try (a client-side navigation could land
    // back on this page and need a second sign-in).
    window.location.assign(callbackUrl);
  }

  return (
    <SignupShell
      topRight={<ThemeToggle className="fl-nav-icon" />}
      aside={
        <>
          <div className="space-y-3">
            <h2 className="text-3xl font-bold leading-tight text-ink [text-wrap:balance]">Tu negocio, respondiendo en WhatsApp 24/7 con IA</h2>
            <p className="text-ink-muted">Entra a tu panel para ver tus conversaciones, tu CRM y cómo va tu agente.</p>
          </div>
          <CheckList
            items={["Conversaciones y CRM en un solo lugar", "KPIs y diagnóstico de ventas con IA", "Páginas web creadas con IA", "Soporte por WhatsApp cuando lo necesites"]}
          />
        </>
      }
    >
      <form action={handleSubmit} autoComplete="on" className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl font-bold">Iniciar sesión</h1>
          <p className="text-sm text-ink-muted">Entra con el correo y la contraseña de tu cuenta.</p>
        </div>

        {backFromMercadoPago && (
          <p className="rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-ink">
            <strong><IconText text="✅ Tu tarjeta quedó registrada." /></strong> Inicia sesión con el correo y la contraseña que creaste para entrar a tu
            panel.
          </p>
        )}

        {searchParams.get("registered") === "1" && (
          <p className="rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-accent">
            Cuenta creada. Ya puedes iniciar sesión.
          </p>
        )}

        {searchParams.get("reset") === "1" && (
          <p className="rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-accent">
            Contraseña actualizada. Ya puedes iniciar sesión con la nueva.
          </p>
        )}

        <div className="space-y-1">
          <label htmlFor="email" className="fl-mono text-xs tracking-wide text-ink-muted uppercase">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="tu@correo.com"
            autoComplete="username"
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-ink outline-none focus:border-accent"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="password" className="fl-mono text-xs tracking-wide text-ink-muted uppercase">
            Contraseña
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              className="w-full rounded-md border border-border bg-background px-3 py-2 pr-10 text-ink outline-none focus:border-accent"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-faint transition hover:text-ink"
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
        </div>

        {error && <p className="text-sm text-error">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-accent px-3 py-2 font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
        >
          {loading ? "Entrando..." : "Entrar"}
        </button>

        {!storeApp && (
          <p className="text-center text-sm text-ink-muted">
            ¿Eres cliente nuevo?{" "}
            <Link href="/register" className="text-accent hover:underline">
              Crea tu cuenta
            </Link>
          </p>
        )}

        <p className="text-center text-sm text-ink-muted">
          ¿Necesitas ayuda?{" "}
          <a
            href={SUPPORT_WHATSAPP_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent hover:underline"
          >
            Escríbenos por WhatsApp
          </a>
        </p>
      </form>
    </SignupShell>
  );
}
