import Image from "next/image";
import { FunnelsLogoMark } from "@/components/FunnelsLogoMark";

/**
 * The picture on the left of the sign-in / sign-up card: the glass sphere floating over an open hand from the
 * reference, recolored to our lime on black (public/auth/orb.jpg). Always dark whatever the theme, and only
 * decoration (hidden from screen readers). Styles: .fl-auth-* in globals.css.
 */
export function AuthArt() {
  return (
    <div className="fl-auth-art" aria-hidden="true">
      <div className="fl-auth-glow" />
      <div className="fl-auth-img">
        <Image src="/auth/orb.jpg" alt="" fill priority unoptimized sizes="560px" />
      </div>
    </div>
  );
}

export function AuthArtLogo() {
  return (
    <div className="flex items-center gap-3">
      <FunnelsLogoMark className="h-8 w-8 flex-none" />
      <span className="font-bold tracking-tight text-white">Funnels Labs</span>
    </div>
  );
}
