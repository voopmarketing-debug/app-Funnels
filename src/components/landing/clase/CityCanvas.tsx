"use client";

import { useEffect, useRef } from "react";

/**
 * The night city behind the cover, drawn with code so it is sharp on any screen: five layers of skyscrapers
 * with lit windows that flicker, green fog between the layers, a slow sway and a parallax that follows the
 * pointer. A bright green light follows the cursor (windows near it glow); on phones, which have no cursor,
 * that light wanders by itself. With "reduce motion" it draws one still frame and stops.
 */

type Win = { x: number; y: number; s: number; phase: number; speed: number; amber: boolean };
type Layer = {
  parallax: number;
  fog: number;
  top: string;
  bottom: string;
  hMax: number;
  edge: number;
  blds: { x: number; w: number; top: number; h: number; spire: number; crown: number }[];
  wins: Win[];
};

// Farthest to nearest: far towers are lighter and sit in the fog, near ones are almost black silhouettes.
const LAYERS = [
  { parallax: 4, fog: 0.34, top: "#2f8541", bottom: "#10401e", cell: 3.4, hMax: 0.4, wMin: 14, wMax: 34, lit: 0.5 },
  { parallax: 9, fog: 0.26, top: "#22693a", bottom: "#0b3017", cell: 4.2, hMax: 0.52, wMin: 20, wMax: 46, lit: 0.44 },
  { parallax: 17, fog: 0.18, top: "#174e27", bottom: "#082010", cell: 5.6, hMax: 0.66, wMin: 30, wMax: 70, lit: 0.36 },
  { parallax: 30, fog: 0.1, top: "#0d3519", bottom: "#05130a", cell: 7.6, hMax: 0.82, wMin: 44, wMax: 100, lit: 0.3 },
  { parallax: 50, fog: 0, top: "#071f0e", bottom: "#020805", cell: 10, hMax: 1.0, wMin: 64, wMax: 140, lit: 0.24 },
] as const;

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function build(W: number, H: number): Layer[] {
  const rand = rng(20261223);
  return LAYERS.map((L, li) => {
    const blds: Layer["blds"] = [];
    const wins: Win[] = [];
    const margin = L.parallax * 2 + 60;
    let x = -margin;
    const maxH = H * L.hMax;
    while (x < W + margin) {
      const w = L.wMin + rand() * (L.wMax - L.wMin);
      const h = maxH * (0.28 + rand() * 0.72);
      const spire = rand() < 0.22 ? 10 + rand() * 40 * (1 + li * 0.3) : 0;
      const crown = rand() < 0.28 ? h * (0.05 + rand() * 0.08) : 0;
      const top = H - h;
      blds.push({ x, w, top, h, spire, crown });
      const pad = Math.max(3, L.cell * 0.5);
      const cols = Math.floor((w - pad * 2) / L.cell);
      const rows = Math.floor((h - pad * 2) / (L.cell * 1.8));
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          if (rand() > L.lit * (0.55 + 0.45 * (r / Math.max(1, rows)))) continue;
          wins.push({
            x: x + pad + c * L.cell,
            y: top + pad + r * L.cell * 1.8,
            s: Math.max(1.1, L.cell * 0.5),
            phase: rand() * Math.PI * 2,
            speed: 0.4 + rand() * 1.8,
            amber: rand() < 0.1,
          });
        }
      }
      x += w + (rand() < 0.3 ? rand() * 8 : 1);
    }
    return { parallax: L.parallax, fog: L.fog, top: L.top, bottom: L.bottom, hMax: L.hMax, edge: 0.14 + li * 0.1, blds, wins };
  });
}

export function CityCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = window.matchMedia("(hover: none)").matches;
    let W = 0;
    let H = 0;
    let layers: Layer[] = [];
    let tx = 0.5;
    let ty = 0.45;
    let px = 0.5;
    let py = 0.45;
    let target = 0;
    let level = 0;
    let raf = 0;
    let last = 0;
    let visible = true;

    const draw = (now: number) => {
      const t = now / 1000;
      if (touch && !still) {
        tx = 0.5 + 0.38 * Math.sin(t * 0.37);
        ty = 0.5 + 0.28 * Math.sin(t * 0.29 + 1.3);
        target = 1;
      }
      px += (tx - px) * 0.08;
      py += (ty - py) * 0.08;
      level += (target - level) * 0.08;
      const cx = px * W;
      const cy = py * H;
      const sway = Math.sin(t * 0.18) * 0.5;
      const mx = (px - 0.5) * 2;

      // sky
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#010603");
      sky.addColorStop(0.42, "#07200e");
      sky.addColorStop(0.68, "#2a8a38");
      sky.addColorStop(0.84, "#154a1d");
      sky.addColorStop(1, "#03100a");
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      layers.forEach((L, li) => {
        const off = -(mx + sway * 0.4) * L.parallax;
        const body = ctx.createLinearGradient(0, H * (1 - L.hMax), 0, H);
        body.addColorStop(0, L.top);
        body.addColorStop(1, L.bottom);
        ctx.fillStyle = body;
        for (const b of L.blds) {
          ctx.fillRect(b.x + off, b.top, b.w, b.h + 2);
          if (b.crown) ctx.fillRect(b.x + off + b.w * 0.2, b.top - b.crown, b.w * 0.6, b.crown + 1);
          if (b.spire) ctx.fillRect(b.x + off + b.w / 2 - 1, b.top - b.crown - b.spire, 2, b.spire + 1);
        }
        // rim light on the edges, so the towers read against the fog
        ctx.fillStyle = `rgba(181,255,43,${L.edge})`;
        for (const b of L.blds) {
          ctx.fillRect(b.x + off, b.top, b.w, 1);
          ctx.fillRect(b.x + off, b.top, 1, b.h);
          if (b.crown) ctx.fillRect(b.x + off + b.w * 0.2, b.top - b.crown, b.w * 0.6, 1);
        }
        // windows
        const R = 230 * Math.sqrt(1 + li * 0.3);
        for (const w of L.wins) {
          const wx = w.x + off;
          const flick = 0.5 + 0.5 * Math.sin(t * w.speed + w.phase);
          let a = 0.28 + 0.72 * flick * flick;
          let s = w.s;
          const dx = wx - cx;
          const dy = w.y - cy;
          const d2 = dx * dx + dy * dy;
          if (level > 0.01 && d2 < R * R) {
            const k = (1 - Math.sqrt(d2) / R) * level;
            a = Math.min(1, a + k);
            s += k * 1.6;
          }
          ctx.fillStyle = w.amber ? `rgba(255,170,70,${a})` : `rgba(190,255,70,${a * (0.55 + li * 0.1)})`;
          ctx.fillRect(wx, w.y, s, s * 1.2);
        }
        // green fog in front of this layer (the farther the layer, the thicker)
        if (L.fog > 0) {
          const f = ctx.createLinearGradient(0, H * 0.3, 0, H);
          f.addColorStop(0, "rgba(60,190,70,0)");
          f.addColorStop(1, `rgba(70,210,80,${L.fog})`);
          ctx.fillStyle = f;
          ctx.fillRect(0, 0, W, H);
        }
      });

      // drifting fog banks and the light under the cursor, added on top
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) {
        const fx = ((t * (6 + i * 3) + i * W * 0.4) % (W * 1.6)) - W * 0.3;
        const fy = H * (0.55 + 0.12 * Math.sin(t * 0.2 + i * 2));
        const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, W * 0.32);
        g.addColorStop(0, "rgba(90,230,70,0.16)");
        g.addColorStop(1, "rgba(90,230,70,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      if (level > 0.01) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 300);
        g.addColorStop(0, `rgba(181,255,43,${0.34 * level})`);
        g.addColorStop(0.45, `rgba(120,255,60,${0.12 * level})`);
        g.addColorStop(1, "rgba(120,255,60,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.globalCompositeOperation = "source-over";
    };

    const resize = () => {
      const r = host.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      layers = build(W, H);
      draw(performance.now());
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden || now - last < 33) return;
      last = now;
      draw(now);
    };

    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      tx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      ty = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      if (!touch) target = 1;
    };
    const leave = () => {
      if (!touch) target = 0;
    };

    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    if (!still) {
      raf = requestAnimationFrame(loop);
      host.addEventListener("pointermove", move);
      host.addEventListener("pointerenter", move);
      host.addEventListener("pointerleave", leave);
    }
    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    });
    io.observe(host);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerenter", move);
      host.removeEventListener("pointerleave", leave);
    };
  }, []);

  return <canvas ref={ref} className="cz-canvas" aria-hidden="true" />;
}
