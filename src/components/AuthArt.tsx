import { FunnelsLogoMark } from "@/components/FunnelsLogoMark";

/**
 * The picture on the left of the sign-in / sign-up card: a lime energy sphere with rings orbiting it,
 * on a dark grid, with a few small status chips floating around. Pure SVG + CSS (classes in globals.css),
 * always dark whatever the theme, and only decoration (hidden from screen readers).
 */
export function AuthArt() {
  return (
    <div className="fl-auth-art" aria-hidden="true">
      <div className="fl-auth-grid" />
      <div className="fl-auth-glow" />
      <div className="fl-auth-sparks" />

      <div className="fl-auth-orb-wrap">
        <svg viewBox="0 0 400 400" className="fl-auth-orb" role="presentation">
          <defs>
            <radialGradient id="fl-orb-body" cx="0.34" cy="0.28" r="0.85">
              <stop offset="0" stopColor="#f6ffd6" />
              <stop offset="0.18" stopColor="#c8ff55" />
              <stop offset="0.5" stopColor="#7fc100" />
              <stop offset="0.82" stopColor="#1d4a00" />
              <stop offset="1" stopColor="#041000" />
            </radialGradient>
            <radialGradient id="fl-orb-base" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#b5ff2b" stopOpacity="0.55" />
              <stop offset="1" stopColor="#b5ff2b" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="fl-orb-band" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <clipPath id="fl-orb-clip">
              <circle cx="200" cy="190" r="112" />
            </clipPath>
          </defs>

          {/* Hologram base */}
          <ellipse cx="200" cy="334" rx="150" ry="26" fill="url(#fl-orb-base)" />
          <ellipse cx="200" cy="334" rx="112" ry="19" fill="none" stroke="#b5ff2b" strokeOpacity="0.5" />
          <ellipse cx="200" cy="334" rx="72" ry="12" fill="none" stroke="#b5ff2b" strokeOpacity="0.35" />
          <path d="M200 304 V 322" stroke="#b5ff2b" strokeOpacity="0.5" />

          {/* Back half of the orbits (behind the sphere) */}
          <g className="fl-auth-ring fl-auth-ring-a">
            <path d="M 18 190 A 182 54 0 0 1 382 190" fill="none" stroke="#b5ff2b" strokeOpacity="0.5" strokeWidth="1.4" transform="rotate(-24 200 190)" />
          </g>
          <g className="fl-auth-ring fl-auth-ring-b">
            <path d="M 40 190 A 160 42 0 0 1 360 190" fill="none" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="3 6" transform="rotate(30 200 190)" />
          </g>

          {/* Sphere */}
          <circle cx="200" cy="190" r="112" fill="url(#fl-orb-body)" />
          <g clipPath="url(#fl-orb-clip)">
            <ellipse cx="170" cy="120" rx="70" ry="38" fill="url(#fl-orb-band)" transform="rotate(-24 170 120)" />
            <path d="M 80 230 Q 200 178 320 226" fill="none" stroke="#041000" strokeOpacity="0.55" strokeWidth="14" strokeLinecap="round" />
            <path d="M 96 262 Q 200 218 306 258" fill="none" stroke="#041000" strokeOpacity="0.45" strokeWidth="10" strokeLinecap="round" />
            <path d="M 124 290 Q 200 258 280 288" fill="none" stroke="#041000" strokeOpacity="0.4" strokeWidth="7" strokeLinecap="round" />
          </g>
          <circle cx="200" cy="190" r="112" fill="none" stroke="#e8ffb0" strokeOpacity="0.35" />

          {/* Front half of the orbits (in front of the sphere) */}
          <g className="fl-auth-ring fl-auth-ring-a">
            <path d="M 18 190 A 182 54 0 0 0 382 190" fill="none" stroke="#b5ff2b" strokeOpacity="0.85" strokeWidth="1.8" transform="rotate(-24 200 190)" />
            <circle cx="340" cy="244" r="5" fill="#b5ff2b" transform="rotate(-24 200 190)" />
          </g>
          <g className="fl-auth-ring fl-auth-ring-b">
            <path d="M 40 190 A 160 42 0 0 0 360 190" fill="none" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 6" transform="rotate(30 200 190)" />
            <circle cx="92" cy="214" r="3.5" fill="#ffffff" transform="rotate(30 200 190)" />
          </g>
        </svg>
        <span className="fl-auth-chip fl-auth-chip-a">
          <i /> Agente activo
        </span>
        <span className="fl-auth-chip fl-auth-chip-b">Cita agendada</span>
        <span className="fl-auth-chip fl-auth-chip-c">Seguimiento programado</span>
      </div>

    </div>
  );
}

/** Logo in the corner of the picture. */
export function AuthArtLogo() {
  return (
    <div className="flex items-center gap-3">
      <FunnelsLogoMark className="h-8 w-8 flex-none" />
      <span className="font-bold tracking-tight text-white">Funnels Labs</span>
    </div>
  );
}
