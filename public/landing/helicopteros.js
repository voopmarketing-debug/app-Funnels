/* Helicópteros buscando a alguien: vuelan arriba y su luz recorre la escena, se detiene, vuelve y sigue. Si hay cursor,
   el primero lo encuentra y lo sigue. Va en un <canvas data-helicopteros="2" data-tono="oscuro|claro"> dentro del bloque.
   Con «reducir movimiento» van a mitad de velocidad (el dueño los quiere siempre en movimiento). */
(function () {
  function iniciar(lienzo) {
    var c = lienzo.getContext("2d"), bloque = lienzo.closest("section");
    if (!c || !bloque || lienzo.dataset.listo) return;
    lienzo.dataset.listo = "1";
    var claro = lienzo.dataset.tono === "claro", W = 0, H = 0, cursor = null, visible = true, vivo = true, t = 0, antes = 0;
    var ritmo = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.5 : 1;
    var azar = function (a, b) { return a + Math.random() * (b - a); };
    var suave = function (p) { return p * p * (3 - 2 * p); };

    function medir() {
      var r = bloque.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5);
      W = r.width; H = r.height;
      lienzo.width = Math.round(W * d); lienzo.height = Math.round(H * d);
      c.setTransform(d, 0, 0, d, 0, 0);
    }
    // Un punto nuevo donde buscar, dentro de lo que alcanza la luz de ese helicóptero
    function punto(h) {
      var cerca = Math.random() < 0.35;
      return cerca
        ? { x: Math.min(0.96, Math.max(0.04, h.b.x + azar(-0.14, 0.14))), y: Math.min(0.94, Math.max(0.42, h.b.y + azar(-0.12, 0.12))) }
        : { x: azar(0.04, 0.96), y: azar(0.42, 0.94) };
    }
    var flota = [], n = Number(lienzo.dataset.helicopteros) || 2;
    for (var i = 0; i < n; i++) {
      var p0 = { x: i ? 0.8 : 0.2, y: 0.72 };
      flota.push({ centro: i ? 0.74 : 0.27, amp: 0.17, w: 0.11 + i * 0.03, fase: i * 2.1, a: p0, b: p0, desde: 0, dura: 0.1, quieto: 0.6 + i, luz: { x: p0.x, y: p0.y }, vx: 0, x: 0, y: 0 });
    }

    function volar(h, i, dt) {
      var s = t * h.w + h.fase, x = W * (h.centro + h.amp * Math.sin(s)), arriba = claro ? Math.max(104, H * 0.15) : Math.max(52, H * 0.1);
      h.vx = Math.cos(s) * h.amp * W * h.w;
      h.x = x; h.y = arriba + i * 34 + Math.sin(t * 0.9 + i) * 7;
      var meta;
      if (i === 0 && cursor) {
        meta = cursor;
      } else {
        var pasado = t - h.desde;
        if (pasado > h.dura + h.quieto) {
          h.a = h.b; h.b = punto(h); h.desde = t; pasado = 0;
          h.dura = 1.1 + Math.abs(h.b.x - h.a.x) * 3.4; h.quieto = azar(0.5, 1.7);
        }
        var p = suave(Math.min(1, pasado / h.dura));
        // mientras se detiene, revisa el lugar con círculos pequeños
        var ojo = p === 1 ? 0.016 : 0.005;
        meta = { x: h.a.x + (h.b.x - h.a.x) * p + Math.cos(t * 2.6 + i) * ojo, y: h.a.y + (h.b.y - h.a.y) * p + Math.sin(t * 3.1 + i) * ojo };
      }
      var k = 1 - Math.pow(0.002, dt);
      h.luz.x += (meta.x - h.luz.x) * k; h.luz.y += (meta.y - h.luz.y) * k;
    }

    function rayo(h, e) {
      var lx = h.x + (h.vx < 0 ? -1 : 1) * 14 * e, ly = h.y + 15 * e, tx = h.luz.x * W, ty = h.luz.y * H;
      var dx = tx - lx, dy = ty - ly, largo = Math.hypot(dx, dy) || 1, nx = -dy / largo, ny = dx / largo;
      var R = Math.min(150, Math.max(64, W * 0.085)) * (0.7 + (0.5 * largo) / H);
      // El cono, en varias capas para que el borde quede suave
      for (var q = 0; q < 12; q++) {
        var r = R * (1.1 - q * 0.08), f = claro ? 0.06 : 0.04, g = c.createLinearGradient(lx, ly, tx, ty);
        g.addColorStop(0, "rgba(246,255,220," + f * 3.4 + ")");
        g.addColorStop(0.45, "rgba(205,255,110," + f * 1.5 + ")");
        g.addColorStop(0.8, "rgba(181,255,43," + f + ")"); g.addColorStop(1, "rgba(181,255,43,0)");
        c.fillStyle = g; c.beginPath();
        c.moveTo(lx - nx * 3 * e, ly - ny * 3 * e); c.lineTo(tx - nx * r, ty - ny * r * 0.62); c.lineTo(tx + nx * r, ty + ny * r * 0.62); c.lineTo(lx + nx * 3 * e, ly + ny * 3 * e);
        c.fill();
      }
      // El círculo de luz sobre lo que alumbra
      c.save(); c.translate(tx, ty); c.scale(1, 0.62);
      var m = c.createRadialGradient(0, 0, 0, 0, 0, R * 1.18);
      m.addColorStop(0, "rgba(248,255,226," + (claro ? 0.8 : 0.62) + ")"); m.addColorStop(0.55, "rgba(205,255,110," + (claro ? 0.6 : 0.42) + ")");
      m.addColorStop(0.84, "rgba(181,255,43," + (claro ? 0.38 : 0.24) + ")"); m.addColorStop(1, "rgba(181,255,43,0)");
      c.fillStyle = m; c.beginPath(); c.arc(0, 0, R * 1.18, 0, 7); c.fill(); c.restore();
      // El foco
      var b = c.createRadialGradient(lx, ly, 0, lx, ly, 26 * e);
      b.addColorStop(0, "rgba(255,255,255,1)"); b.addColorStop(0.25, "rgba(235,255,180,.8)"); b.addColorStop(1, "rgba(181,255,43,0)");
      c.fillStyle = b; c.beginPath(); c.arc(lx, ly, 26 * e, 0, 7); c.fill();
      return R;
    }

    function nave(h, i, e) {
      c.save(); c.translate(h.x, h.y); c.scale(h.vx < 0 ? -e : e, e); c.rotate(Math.min(0.12, Math.abs(h.vx) / 420));
      c.fillStyle = "#050805"; c.strokeStyle = claro ? "#050805" : "rgba(181,255,43,.55)"; c.lineWidth = 1.2; c.lineJoin = "round";
      c.beginPath(); // cabina, cola y aleta
      c.moveTo(33, 3); c.bezierCurveTo(30, -11, 12, -14, -4, -12); c.lineTo(-58, -8); c.lineTo(-68, -20); c.lineTo(-73, -20); c.lineTo(-68, -3); c.lineTo(-18, 5);
      c.bezierCurveTo(-8, 14, 24, 15, 33, 3); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "rgba(181,255,43,.8)"; c.beginPath(); c.moveTo(29, 0); c.bezierCurveTo(26, -8, 18, -9.500, 11, -9.500); c.lineTo(12, 1); c.closePath(); c.fill();
      c.strokeStyle = claro ? "#050805" : "rgba(210,255,140,.75)"; c.lineWidth = 2; c.beginPath(); // patines y mástil
      c.moveTo(-14, 21); c.lineTo(26, 21); c.moveTo(-6, 11); c.lineTo(-8, 21); c.moveTo(14, 12); c.lineTo(16, 21); c.moveTo(2, -12); c.lineTo(2, -19); c.stroke();
      var giro = Math.cos(t * 34 + i); // hélices
      c.fillStyle = claro ? "rgba(5,8,5,.16)" : "rgba(214,255,150,.16)"; c.beginPath(); c.ellipse(2, -20, 58, 4, 0, 0, 7); c.fill();
      c.lineWidth = 2.4; c.beginPath(); c.moveTo(2 - 56 * giro, -20); c.lineTo(2 + 56 * giro, -20); c.stroke();
      c.lineWidth = 1.6; c.beginPath(); var a = t * 40; c.moveTo(-71 - Math.cos(a) * 9, -12 - Math.sin(a) * 9); c.lineTo(-71 + Math.cos(a) * 9, -12 + Math.sin(a) * 9); c.stroke();
      if ((t * 1.3 + i * 0.5) % 1 < 0.16) { c.fillStyle = "#ff5a3c"; c.shadowColor = "#ff5a3c"; c.shadowBlur = 14; c.beginPath(); c.arc(-70, -21, 3, 0, 7); c.fill(); }
      c.restore();
    }

    function cuadro(ahora) {
      if (!vivo) return;
      requestAnimationFrame(cuadro);
      if (!visible || document.hidden) { antes = ahora; return; }
      var dt = Math.min(0.05, (ahora - antes) / 1000) * ritmo; antes = ahora; t += dt;
      c.clearRect(0, 0, W, H);
      var e = W < 700 ? 0.62 : Math.min(1.15, W / 1300);
      flota.forEach(function (h, i) {
        volar(h, i, dt);
        var R = rayo(h, e);
        // El bloque puede encender su propia imagen justo donde cae la luz
        bloque.style.setProperty("--fx" + i, (h.luz.x * W).toFixed(1) + "px");
        bloque.style.setProperty("--fy" + i, (h.luz.y * H).toFixed(1) + "px");
        bloque.style.setProperty("--fr" + i, R.toFixed(1) + "px");
      });
      flota.forEach(function (h, i) { nave(h, i, e); });
    }

    var alMover = function (ev) {
      if (ev.pointerType === "touch") return;
      var r = bloque.getBoundingClientRect();
      cursor = { x: (ev.clientX - r.left) / r.width, y: Math.max(0.3, (ev.clientY - r.top) / r.height) };
    };
    var alSalir = function () { cursor = null; };
    bloque.addEventListener("pointermove", alMover); bloque.addEventListener("pointerleave", alSalir);
    var ro = new ResizeObserver(medir); ro.observe(bloque);
    var io = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }); io.observe(bloque);
    medir(); requestAnimationFrame(cuadro);
    addEventListener("helicopteros:fin", function () {
      vivo = false; ro.disconnect(); io.disconnect(); delete lienzo.dataset.listo;
      bloque.removeEventListener("pointermove", alMover); bloque.removeEventListener("pointerleave", alSalir);
    }, { once: true });
  }
  document.querySelectorAll("canvas[data-helicopteros]").forEach(iniciar);
})();
