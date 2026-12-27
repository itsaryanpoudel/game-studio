/* ============================== NINJA QUEST · SHOP AND INN PICTURES ============================== */
/* Painted once per kind: a timber inn with a tiled roof, a hanging sign and lit windows; shops as
   roofed stalls with a striped awning, goods on the counter and a sign for their trade. A lantern
   glows on each at night, and a keeper stands behind the counter. */
const SiteDraw = (() => {
  const cache = new Map(), S = 2;
  const AWN = { general: ['#c0392b', '#f4e6c8'], herbal: ['#3f7d3a', '#e8f0d0'], smith: ['#3a4a5a', '#d8d0c0'], trader: ['#a0601a', '#f0dcb0'] };
  function paint(kind) {
    const W = 220, H = 230, c = mkCanvas(W * S, H * S), g = c.getContext('2d');
    g.scale(S, S); const x0 = W / 2, y0 = H - 30;
    const poly = (pts, col, line, lw = 1.2) => { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.closePath(); g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };
    const iso = (x, y, z = 0) => [x0 + (x - y) * 1.0, y0 + (x + y) * 0.5 - z];
    const box = (x, y, w, d, h, cTop, cL, cR, line) => {
      const A = iso(x, y), B = iso(x + w, y), C = iso(x + w, y + d), D = iso(x, y + d);
      poly([D, C, [C[0], C[1] - h], [D[0], D[1] - h]], cL, line);
      poly([C, B, [B[0], B[1] - h], [C[0], C[1] - h]], cR, line);
      if (cTop) poly([[A[0], A[1] - h], [B[0], B[1] - h], [C[0], C[1] - h], [D[0], D[1] - h]], cTop, line);
    };
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x0, y0 + 4, 74, 30, 0, 0, TAU); g.fill();
    if (kind === 'inn') {
      // stone footing, timber walls, a steep tiled roof with a chimney
      box(-34, -26, 68, 52, 8, null, '#8a8478', '#a39c8e', '#4a463e');
      const wl = '#e8d8b0', wr = '#d4c094', beam = '#5a3a1e';
      { const D = iso(-34, 26, 8), C = iso(34, 26, 8), B = iso(34, -26, 8);
        poly([D, C, [C[0], C[1] - 52], [D[0], D[1] - 52]], wl, beam, 1.6);
        poly([C, B, [B[0], B[1] - 52], [C[0], C[1] - 52]], wr, beam, 1.6);
        g.strokeStyle = beam; g.lineWidth = 2.4;
        for (const t of [0.25, 0.5, 0.75]) { const P = [D[0] + (C[0] - D[0]) * t, D[1] + (C[1] - D[1]) * t]; g.beginPath(); g.moveTo(P[0], P[1]); g.lineTo(P[0], P[1] - 52); g.stroke(); }
        for (const t of [0.33, 0.66]) { const P = [C[0] + (B[0] - C[0]) * t, C[1] + (B[1] - C[1]) * t]; g.beginPath(); g.moveTo(P[0], P[1]); g.lineTo(P[0], P[1] - 52); g.stroke(); }
        g.beginPath(); g.moveTo(D[0], D[1] - 26); g.lineTo(C[0], C[1] - 26); g.lineTo(B[0], B[1] - 26); g.stroke();
        // windows (lit) and a door
        g.fillStyle = '#ffd27a';
        for (const t of [0.13, 0.38, 0.63, 0.87]) { const P = [D[0] + (C[0] - D[0]) * t, D[1] + (C[1] - D[1]) * t]; g.fillRect(P[0] - 4, P[1] - 46, 8, 9); if (t !== 0.38) g.fillRect(P[0] - 4, P[1] - 20, 8, 9); }
        for (const t of [0.17, 0.5, 0.83]) { const P = [C[0] + (B[0] - C[0]) * t, C[1] + (B[1] - C[1]) * t]; g.fillRect(P[0] - 3, P[1] - 46, 7, 9); }
        const Dp = [D[0] + (C[0] - D[0]) * 0.38, D[1] + (C[1] - D[1]) * 0.38];
        g.fillStyle = '#4a2a12'; g.fillRect(Dp[0] - 6, Dp[1] - 20, 12, 20); g.fillStyle = '#c89a40'; g.fillRect(Dp[0] + 3, Dp[1] - 11, 2, 2);
        // roof
        const A2 = iso(-38, -30, 60), B2 = iso(38, -30, 60), C2 = iso(38, 30, 60), D2 = iso(-38, 30, 60), rA = iso(-38, 0, 96), rB = iso(38, 0, 96);
        poly([D2, C2, rB, rA], '#8a3a2a', '#3a1a10', 1.6);
        poly([C2, B2, rB], '#6a2a1e', '#3a1a10', 1.6);
        g.strokeStyle = 'rgba(40,15,8,.45)'; g.lineWidth = 1;
        for (let q = 1; q < 6; q++) { const t = q / 6; g.beginPath(); g.moveTo(D2[0] + (rA[0] - D2[0]) * t, D2[1] + (rA[1] - D2[1]) * t); g.lineTo(C2[0] + (rB[0] - C2[0]) * t, C2[1] + (rB[1] - C2[1]) * t); g.stroke(); }
        void A2;
        // chimney
        const ch = iso(20, -6, 96); g.fillStyle = '#7a7266'; g.fillRect(ch[0] - 5, ch[1] - 22, 10, 26); g.fillStyle = '#5a544a'; g.fillRect(ch[0] - 6, ch[1] - 24, 12, 4);
        // hanging sign with a bed
        const sg = iso(-34, 30, 40); g.strokeStyle = beam; g.lineWidth = 2.5; g.beginPath(); g.moveTo(sg[0], sg[1]); g.lineTo(sg[0] - 18, sg[1] + 9); g.stroke();
        g.fillStyle = '#3a2410'; g.fillRect(sg[0] - 30, sg[1] + 10, 22, 16); g.fillStyle = '#f0d890'; g.fillRect(sg[0] - 28, sg[1] + 12, 18, 12);
        g.fillStyle = '#6a3a1a'; g.fillRect(sg[0] - 26, sg[1] + 18, 14, 3); g.fillRect(sg[0] - 26, sg[1] + 15, 4, 3); g.fillRect(sg[0] - 26, sg[1] + 21, 2, 2); g.fillRect(sg[0] - 14, sg[1] + 21, 2, 2);
      }
    } else {
      const [aw, aw2] = AWN[kind];
      // a wooden stall: back wall, counter, posts and a striped awning
      box(-30, -22, 60, 10, 46, null, '#9a6a3a', '#7a522a', '#3a2410');
      box(-30, 4, 60, 14, 18, '#b8854a', '#a0703a', '#805a2a', '#3a2410');
      g.strokeStyle = '#4a2e14'; g.lineWidth = 3;
      for (const [x, y] of [[-30, 18], [30, 18], [30, -22]]) { const P = iso(x, y), Q2 = iso(x, y, 56); g.beginPath(); g.moveTo(P[0], P[1]); g.lineTo(Q2[0], Q2[1]); g.stroke(); }
      const a1 = iso(-34, -24, 62), a2 = iso(34, -24, 62), a3 = iso(34, 24, 50), a4 = iso(-34, 24, 50);
      for (let q = 0; q < 8; q++) {
        const t0 = q / 8, t1 = (q + 1) / 8, L = (p, r, t) => [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t];
        poly([L(a4, a3, t0), L(a4, a3, t1), L(a1, a2, t1), L(a1, a2, t0)], q % 2 ? aw2 : aw);
      }
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a4[0], a4[1]); g.lineTo(a3[0], a3[1]); g.lineTo(a2[0], a2[1]); g.lineTo(a1[0], a1[1]); g.closePath(); g.stroke();
      // scalloped edge
      for (let q = 0; q < 8; q++) { const t = (q + 0.5) / 8, P = [a4[0] + (a3[0] - a4[0]) * t, a4[1] + (a3[1] - a4[1]) * t]; g.fillStyle = q % 2 ? aw2 : aw; g.beginPath(); g.arc(P[0], P[1], 4.2, 0, Math.PI); g.fill(); }
      // goods on the counter
      const top = (x, y) => iso(x, y, 18);
      const goods = {
        general: (P, q) => { g.fillStyle = ['#c8a050', '#e8e0c8', '#8a5a2a', '#d0b070'][q % 4]; g.beginPath(); g.ellipse(P[0], P[1] - 4, 6, 5, 0, 0, TAU); g.fill(); g.strokeStyle = '#5a3a1a'; g.lineWidth = 1; g.stroke(); },
        herbal: (P, q) => { g.fillStyle = ['#6aa84a', '#a8c060', '#4a8a5a', '#c0d080'][q % 4]; g.beginPath(); g.arc(P[0], P[1] - 5, 5, 0, TAU); g.fill(); g.fillStyle = '#8a6a9a'; g.fillRect(P[0] - 2, P[1] - 13, 4, 6); },
        smith: (P, q) => { g.strokeStyle = '#c8ccd0'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(P[0] - 6, P[1] - 2); g.lineTo(P[0] + 6, P[1] - 8 - q % 2 * 3); g.stroke(); g.fillStyle = '#5a3a1a'; g.fillRect(P[0] - 8, P[1] - 3, 4, 3); },
        trader: (P, q) => { g.fillStyle = ['#8a5a3a', '#b08050', '#d0c0a0', '#6a4a2a'][q % 4]; g.beginPath(); g.ellipse(P[0], P[1] - 3, 7, 4, 0.2, 0, TAU); g.fill(); },
      }[kind];
      [[-22, 9], [-8, 9], [6, 9], [20, 9]].forEach(([x, y], q) => goods(top(x, y), q));
      if (kind === 'smith') { const an = iso(-46, 14); g.fillStyle = '#3a3a40'; g.fillRect(an[0] - 10, an[1] - 14, 20, 6); g.fillRect(an[0] - 5, an[1] - 8, 10, 8); g.fillStyle = '#ff8a2a'; g.beginPath(); g.arc(an[0] + 22, an[1] - 4, 5, 0, TAU); g.fill(); }
      if (kind === 'trader') { const pen = iso(-50, 0); g.strokeStyle = '#6a4a22'; g.lineWidth = 2; for (let q = 0; q < 4; q++) { g.beginPath(); g.moveTo(pen[0] + q * 8, pen[1] + q * 4); g.lineTo(pen[0] + q * 8, pen[1] + q * 4 - 14); g.stroke(); } g.beginPath(); g.moveTo(pen[0], pen[1] - 10); g.lineTo(pen[0] + 24, pen[1] + 2); g.stroke(); }
      // the trade sign on a pole
      const sp = iso(34, 26), sq = iso(34, 26, 74); g.strokeStyle = '#4a2e14'; g.lineWidth = 3; g.beginPath(); g.moveTo(sp[0], sp[1]); g.lineTo(sq[0], sq[1]); g.stroke();
      g.fillStyle = '#3a2410'; g.beginPath(); g.arc(sq[0], sq[1], 12, 0, TAU); g.fill(); g.fillStyle = '#f0dca0'; g.beginPath(); g.arc(sq[0], sq[1], 10, 0, TAU); g.fill();
      g.font = '13px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SITE_KINDS[kind][1], sq[0], sq[1] + 1);
    }
    return { c, w: W * S, h: H * S, ax: x0 * S, ay: y0 * S, s: S };
  }
  const get = (kind) => { let sp = cache.get(kind); if (!sp) { sp = paint(kind); cache.set(kind, sp); } return sp; };
  function draw(ctx, e, world, t) {
    const s = e.c.site, sp = get(s.kind), k = s.kind === 'inn' ? 0.95 : 0.8;
    ctx.drawImage(sp.c, e.sx - (sp.ax / sp.s) * k, e.sy - (sp.ay / sp.s) * k, (sp.w / sp.s) * k, (sp.h / sp.s) * k);
    // the keeper behind the counter
    if (s.kind !== 'inn') { const kx = e.sx + 2, ky = e.sy - 30; ctx.fillStyle = '#e8c8a0'; ctx.beginPath(); ctx.arc(kx, ky - 10, 4, 0, TAU); ctx.fill(); ctx.fillStyle = ['#5a6a8a', '#8a5a4a', '#5a7a4a', '#7a6a4a'][s.id % 4]; ctx.fillRect(kx - 5, ky - 6, 10, 10); }
    // the lantern, glowing at night
    const night = Quest.sky(world).dark;
    const lx = e.sx + (s.kind === 'inn' ? -30 : 24), ly = e.sy - (s.kind === 'inn' ? 34 : 50);
    if (night > 0.05) { const gl = ctx.createRadialGradient(lx, ly, 0, lx, ly, 26); gl.addColorStop(0, `rgba(255,200,110,${(0.6 * night).toFixed(2)})`); gl.addColorStop(1, 'rgba(255,160,60,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(lx, ly, 26, 0, TAU); ctx.fill(); }
    ctx.fillStyle = night > 0.05 ? '#ffd27a' : '#c8a060'; ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 1;
    ctx.fillRect(lx - 2.5, ly - 3.5, 5, 7); ctx.strokeRect(lx - 2.5, ly - 3.5, 5, 7);
    // its name floats above when you come close
    const h = Ninja.hero(world);
    if (h && Math.hypot(h.x - s.x, h.y - s.y) < 6) {
      const txt = `${SITE_KINDS[s.kind][1]} ${s.name}`, y = e.sy - (s.kind === 'inn' ? 118 : 88);
      ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const w = ctx.measureText(txt).width + 14; ctx.fillStyle = 'rgba(30,18,6,.82)'; ctx.fillRect(e.sx - w / 2, y - 10, w, 20);
      ctx.fillStyle = '#ffe9b0'; ctx.fillText(txt, e.sx, y + 1);
    }
    void t;
  }
  return { get, draw };
})();
{
  const draw = CampDraw.draw;
  CampDraw.draw = function (ctx, e, world, t) { if (e.c && e.c.type === 'site') return SiteDraw.draw(ctx, e, world, t); return draw.call(this, ctx, e, world, t); };
}
