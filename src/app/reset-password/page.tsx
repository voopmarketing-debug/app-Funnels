import { FunnelsLogoBadge } from "@/components/FunnelsLogoMark";
import { ResetPasswordForm } from "./ResetPasswordForm";
import { SUPPORT_WHATSAPP_LINK } from "@/lib/constants";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden p-6">
      <div className="fl-ambient-bg" />
      <div className="fl-grid-bg pointer-events-none absolute inset-0" />

      <div className="relative w-full max-w-sm space-y-6 fl-card-hero p-7">
        <div className="flex items-center gap-3">
          <FunnelsLogoBadge size="sm" />
          <span className="text-sm font-bold tracking-tight text-ink">Funnels Labs</span>
        </div>

        <div className="space-y-1">
          <h1 className="text-xl font-bold">Elige tu nueva contraseña</h1>
        </div>

        <ResetPasswordForm token={token ?? ""} />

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
      </div>
    </main>
  );
}
