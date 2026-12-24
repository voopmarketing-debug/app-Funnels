// The look of the booking page that goes with the new landing (public/nueva/index.html): the same light-to-black
// scene with the robot and the giant word, and the booking steps on a white card. Only looks: the steps, the calendar
// and the CRM are the shared ones in agencyAgendaPage.ts, whose styles these go after.

const mask = (paths: string) =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E${paths}%3C/svg%3E")`;
const CALENDAR = mask("%3Crect x='3.5' y='5' width='17' height='15.5' rx='3'/%3E%3Cpath d='M3.5 10h17M8 3v4M16 3v4'/%3E");

export const NUEVA_STYLE = `
:root{--bg:#dfe2dd;--surface:#f3f5f0;--surface-2:#e4e7e0;--border:#dcdfd8;--border-strong:#a9afa5;--text:#0b0d0b;--muted:#4c524b;--faint:#6a7068;--accent-soft:#efffd3;--danger:#b3261e}
html{background:#070907}
body{min-height:100svh;background:linear-gradient(180deg,#dfe2dd 0%,#cfd3cc 30%,#8b9089 56%,#1a1f1a 82%,#070907 100%) fixed;overflow-x:hidden}
body::before{display:none}
.palabra{position:fixed;inset:5vh 0 auto;z-index:0;text-align:center;font-weight:900;font-size:23vw;line-height:.8;letter-spacing:-.045em;color:rgba(70,78,70,.3);white-space:nowrap;user-select:none;animation:sube .9s cubic-bezier(.2,.7,.2,1) both}
@keyframes sube{from{opacity:0;transform:translateY(30%)}}
.lado{position:relative;z-index:1;height:13.5rem;overflow:hidden}
.lado .robot{position:absolute;left:50%;top:1.2rem;width:17rem;transform:translateX(-50%);animation:llega 1.1s cubic-bezier(.2,.7,.2,1) .15s both}
@keyframes llega{from{opacity:0;transform:translateX(-50%) translateY(50px)}}
.lado .visor{animation:late 3.4s ease-in-out infinite}
@keyframes late{50%{opacity:.55}}
.lado .texto{display:none}
.wrap{z-index:2;width:calc(100% - 24px);max-width:560px;margin:-2.2rem auto 32px;padding:22px 20px 26px;border-radius:28px;background:#fff;box-shadow:0 50px 100px -40px rgba(0,0,0,.65)}
.brand svg{box-sizing:border-box;width:36px;height:36px;padding:7px;border-radius:11px;background:#0b0d0b}
.bar span{height:5px}
.bar span.on{background:#0b0d0b}
.bar span.on:nth-last-child(1 of .on){background:var(--accent)}
.eyebrow{display:inline-block;border-radius:999px;background:#0b0d0b;color:var(--accent);padding:6px 12px;font-size:11px;letter-spacing:.08em}
h1,h2{font-weight:600}
.day,.time,.opt,.input,.phone select,.slot{border-color:transparent}
.day.sel{background:#0b0d0b;border-color:#0b0d0b;color:#fff}
.day.sel .dw,.day.sel .dm{color:var(--accent)}
.time:disabled{opacity:1;color:#8d938a;background:transparent;border-color:var(--border)}
.opt.sel{border-color:#0b0d0b;background:var(--accent)}
.opt.sel .chev,.opt.sel .em::before{color:#0b0d0b}
.opt .em{position:relative;width:22px;height:22px;font-size:0;border:2px solid var(--border-strong);border-radius:50%}
.opt.sel .em{border-color:#0b0d0b}
.opt.sel .em::before{content:"";position:absolute;inset:4px;border-radius:50%;background:#0b0d0b}
.skel{background:var(--surface-2)}
.cta{justify-content:space-between;background:#0b0d0b;color:#fff;box-shadow:none}
.cta .arr{background:var(--accent);color:#0b0d0b}
.cta:hover{filter:none}
.cta:disabled{opacity:1;background:var(--surface-2);color:#7c8279}
.cta:disabled .arr{background:#cfd3cc;color:#7c8279}
.slot .ic{font-size:0;background:var(--accent)}
.slot .ic::before{content:"";width:20px;height:20px;background:#0b0d0b;-webkit-mask:${CALENDAR} center/contain no-repeat;mask:${CALENDAR} center/contain no-repeat}
.slot button{color:#0b0d0b;text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:3px;text-underline-offset:4px}
.phone .input,.phone select{font-size:16px;font-weight:400;color:var(--text)}
.input:focus,.phone select:focus{border-color:#0b0d0b}
.check{background:#0b0d0b;color:var(--accent)}
:focus-visible{outline-color:#0b0d0b}
h1:focus-visible,h2:focus-visible{outline:none}
@media (min-width:1000px){
.palabra{right:auto;width:calc(100% - 600px);font-size:calc((100vw - 600px)*.245)}
.lado{position:fixed;inset:0 auto 0 0;width:calc(100% - 600px);height:auto;overflow:visible}
.lado .robot{top:auto;bottom:0;width:min(36rem,58vh,92%)}
.lado::after{content:"";position:absolute;inset:auto -600px 0 0;height:58%;background:linear-gradient(to top,rgba(7,9,7,.94) 6%,rgba(7,9,7,.5) 48%,transparent)}
.lado .texto{display:block;position:absolute;z-index:2;left:clamp(28px,5vw,80px);right:32px;bottom:44px;max-width:34rem;color:#fff}
.lado .texto h2{font-size:clamp(34px,3.6vw,54px);line-height:1;text-transform:uppercase;letter-spacing:-.045em;margin:0 0 16px}
.lado .texto em{font-style:normal;color:var(--accent)}
.lado .texto p{margin:0;max-width:27rem;line-height:1.5;color:rgba(255,255,255,.8)}
.wrap{width:540px;margin:0 36px 0 auto;top:36px;padding:28px 30px 32px}
body{padding-bottom:72px}
}
@media (prefers-reduced-motion:reduce){.palabra,.lado .robot{opacity:1}}
`;

export const NUEVA_ASIDE = `<div class="palabra" aria-hidden="true">AGENDA</div>
<aside class="lado">
<svg class="robot" viewBox="0 0 520 720" aria-hidden="true">
<defs>
<radialGradient id="casco" cx=".38" cy=".22" r=".9"><stop offset="0" stop-color="#4a4f4a"/><stop offset=".25" stop-color="#1a1d1a"/><stop offset="1" stop-color="#000"/></radialGradient>
<linearGradient id="cuerpo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d7dad5"/><stop offset=".45" stop-color="#8d928c"/><stop offset="1" stop-color="#3a3f3a"/></linearGradient>
<linearGradient id="brazo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a9aea8"/><stop offset="1" stop-color="#4b514b"/></linearGradient>
<filter id="brillo" filterUnits="userSpaceOnUse" x="0" y="0" width="520" height="720"><feGaussianBlur stdDeviation="7"/></filter>
</defs>
<rect x="0" y="452" width="118" height="268" rx="56" fill="url(#brazo)"/>
<rect x="402" y="452" width="118" height="268" rx="56" fill="url(#brazo)"/>
<path d="M78 720V520c0-58 60-92 182-92s182 34 182 92v200z" fill="url(#cuerpo)"/>
<path d="M150 468c20 30 60 46 110 46s90-16 110-46M100 590c90-24 230-24 320 0" stroke="#2a2e2a" stroke-width="3" fill="none"/>
<line x1="204" y1="522" x2="192" y2="562" stroke="#b5ff2b" stroke-width="18" stroke-linecap="round" filter="url(#brillo)" opacity=".7"/>
<line x1="204" y1="522" x2="192" y2="562" stroke="#b5ff2b" stroke-width="10" stroke-linecap="round"/>
<path d="M208 380h104v70c-20 14-84 14-104 0z" fill="#6f756e"/>
<ellipse cx="124" cy="232" rx="32" ry="56" fill="#141714"/><ellipse cx="116" cy="232" rx="20" ry="42" fill="none" stroke="#b5ff2b" stroke-width="6"/>
<ellipse cx="396" cy="232" rx="32" ry="56" fill="#141714"/>
<path d="M260 40c86 0 130 78 128 168-2 104-62 196-128 196S134 312 132 208C130 118 174 40 260 40z" fill="url(#casco)"/>
<path d="M176 96c22-34 60-46 96-42" stroke="#fff" stroke-opacity=".55" stroke-width="12" stroke-linecap="round" fill="none"/>
<path d="M360 150c10 40 8 90-6 130" stroke="#fff" stroke-opacity=".22" stroke-width="8" stroke-linecap="round" fill="none"/>
<g class="visor"><path d="M184 238c50-14 102-14 152 2" stroke="#b5ff2b" stroke-width="20" stroke-linecap="round" fill="none" filter="url(#brillo)"/><path d="M184 238c50-14 102-14 152 2" stroke="#e8ffbf" stroke-width="7" stroke-linecap="round" fill="none"/></g>
</svg>
<div class="texto"><h2>Míralo<br><em>funcionando</em><br>en tu negocio.</h2><p>En vivo y con tu caso: ves cómo se agenda una cita, cómo se arma tu página web y cómo se miden tus anuncios.</p></div>
</aside>
`;
