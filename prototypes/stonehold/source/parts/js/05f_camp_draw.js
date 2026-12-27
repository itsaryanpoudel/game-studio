/* ============================== NINJA QUEST · THE CAMP ============================== */
/* Painted camp buildings (kept once painted), with live flames, smoke, hanging meat, growing
   plants and buzzing bees drawn on top. */
const CampDraw = (() => {
  const cache = new Map(), S = 2;
  const wood = '#7a5230', woodD = '#4a3018', woodL = '#a07040', thatch = '#c8a858', thatchD = '#8a7038';
  function paint(type) {
    const W = 160, H = 140, c = mkCanvas(W * S, H * S), g = c.getContext('2d');
    g.scale(S, S); const x0 = W / 2, y0 = H - 22;
    const ell = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
    const poly = (pts, col, line) => { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.closePath(); g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 1; g.stroke(); } };
    const log = (x1, y1, x2, y2, w, col = wood) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = w * 0.3; g.beginPath(); g.moveTo(x1, y1 - w * 0.2); g.lineTo(x2, y2 - w * 0.2); g.stroke(); };
    const iso = (x, y) => [x0 + (x - y) * 1.0, y0 + (x + y) * 0.5];      // a small iso grid in sprite space
    ell(x0, y0 + 2, 34, 13, 'rgba(0,0,0,.2)');
    switch (type) {
      case 'fire': {
        for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, x = x0 + Math.cos(a) * 15, y = y0 + Math.sin(a) * 7; ell(x, y, 4.5, 3.4, k % 2 ? '#8a8478' : '#a09a8c'); ell(x - 1, y - 1, 2, 1.2, 'rgba(255,255,255,.25)'); }
        ell(x0, y0, 10, 4.5, '#2a2018');
        break;
      }
      case 'leanto': case 'hut': case 'cabin': {
        if (type === 'leanto') {
          const a = iso(-22, -14), b = iso(22, -14), cc = iso(22, 14), d = iso(-22, 14);
          log(a[0], a[1], a[0], a[1] - 34, 3.4); log(b[0], b[1], b[0], b[1] - 34, 3.4);
          poly([[a[0], a[1] - 34], [b[0], b[1] - 34], [cc[0], cc[1]], [d[0], d[1]]], thatch, thatchD);
          g.strokeStyle = thatchD; g.lineWidth = 0.8; for (let k = 1; k < 8; k++) { const t = k / 8; g.beginPath(); g.moveTo(a[0] + (d[0] - a[0]) * t, a[1] - 34 + (d[1] - a[1] + 34) * t); g.lineTo(b[0] + (cc[0] - b[0]) * t, b[1] - 34 + (cc[1] - b[1] + 34) * t); g.stroke(); }
          break;
        }
        const big = type === 'cabin', w = big ? 30 : 24, hh = big ? 28 : 20, roof = big ? 26 : 22;
        const A = iso(-w, -w * 0.7), B = iso(w, -w * 0.7), C = iso(w, w * 0.7), D = iso(-w, w * 0.7);
        // walls
        poly([[D[0], D[1]], [C[0], C[1]], [C[0], C[1] - hh], [D[0], D[1] - hh]], big ? '#8a6038' : '#9a7a4a', woodD);
        poly([[C[0], C[1]], [B[0], B[1]], [B[0], B[1] - hh], [C[0], C[1] - hh]], big ? '#6a4628' : '#7a5e36', woodD);
        if (big) { g.strokeStyle = 'rgba(40,20,8,.55)'; g.lineWidth = 1; for (let k = 1; k < 6; k++) { const y = -hh * k / 6; g.beginPath(); g.moveTo(D[0], D[1] + y); g.lineTo(C[0], C[1] + y); g.lineTo(B[0], B[1] + y); g.stroke(); } }
        else { g.fillStyle = 'rgba(60,40,20,.3)'; for (let k = 0; k < 9; k++) g.fillRect(D[0] + 2 + k * ((C[0] - D[0]) / 9), Math.min(D[1], C[1]) - hh + 2, 1.2, hh); }
        // door
        const mx = (D[0] + C[0]) / 2, my = (D[1] + C[1]) / 2;
        poly([[mx - 5, my - 2.5], [mx + 5, my + 2.5], [mx + 5, my + 2.5 - (big ? 18 : 14)], [mx - 5, my - 2.5 - (big ? 18 : 14)]], '#2a1a0a');
        if (big) { poly([[C[0] + (B[0] - C[0]) * 0.3, C[1] + (B[1] - C[1]) * 0.3 - 18], [C[0] + (B[0] - C[0]) * 0.6, C[1] + (B[1] - C[1]) * 0.6 - 18], [C[0] + (B[0] - C[0]) * 0.6, C[1] + (B[1] - C[1]) * 0.6 - 10], [C[0] + (B[0] - C[0]) * 0.3, C[1] + (B[1] - C[1]) * 0.3 - 10]], '#ffd890'); }
        // roof
        const top1 = [ (A[0] + D[0]) / 2, (A[1] + D[1]) / 2 - hh - roof ], top2 = [ (B[0] + C[0]) / 2, (B[1] + C[1]) / 2 - hh - roof ];
        poly([[D[0] - 3, D[1] - hh + 2], [C[0] + 3, C[1] - hh + 2], top2, top1], big ? '#6a5a4a' : thatch, big ? '#3a2a1a' : thatchD);
        poly([[C[0] + 3, C[1] - hh + 2], [B[0] + 3, B[1] - hh + 2], top2], big ? '#4a3e32' : thatchD);
        if (big) { g.fillStyle = '#5a5048'; g.fillRect(top2[0] - 8, top2[1] - 4, 6, 12); }
        break;
      }
      case 'bed': {
        const A = iso(-16, -8), B = iso(16, -8), C = iso(16, 8), D = iso(-16, 8);
        poly([[A[0], A[1] - 4], [B[0], B[1] - 4], [C[0], C[1] - 4], [D[0], D[1] - 4]], woodL, woodD);
        poly([[A[0] + 2, A[1] - 6], [B[0] - 2, B[1] - 6], [C[0] - 2, C[1] - 7], [D[0] + 2, D[1] - 7]], '#f0ead8');
        ell((B[0] + C[0]) / 2 - 4, (B[1] + C[1]) / 2 - 8, 6, 3, '#ffffff');
        poly([[A[0] + 4, A[1] - 7], [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 7], [(D[0] + C[0]) / 2, (D[1] + C[1]) / 2 - 8], [D[0] + 4, D[1] - 8]], '#a05a3a');
        break;
      }
      case 'snare': {
        // a bent sapling with a cord loop pegged to the ground
        g.strokeStyle = woodD; g.lineWidth = 3.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x0 - 22, y0 + 3); g.quadraticCurveTo(x0 - 28, y0 - 44, x0 + 4, y0 - 50); g.stroke();
        g.strokeStyle = '#e8d8a0'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x0 + 4, y0 - 50); g.lineTo(x0 + 6, y0 - 10); g.stroke();
        g.beginPath(); g.ellipse(x0 + 6, y0 - 4, 10, 5.5, 0, 0, TAU); g.stroke();
        log(x0 + 18, y0 + 2, x0 + 18, y0 - 10, 3, woodL); log(x0 - 6, y0 + 3, x0 - 6, y0 - 7, 3, woodL);
        break;
      }
      case 'fishtrap': {
        // a woven cone basket half sunk in the water, tied to a stake
        g.fillStyle = 'rgba(160,210,230,.35)'; g.beginPath(); g.ellipse(x0, y0, 26, 9, 0, 0, TAU); g.fill();
        const grd = g.createLinearGradient(x0 - 22, 0, x0 + 18, 0); grd.addColorStop(0, '#c8a458'); grd.addColorStop(1, '#8a6a30');
        g.fillStyle = grd; g.beginPath(); g.moveTo(x0 - 20, y0 - 9); g.quadraticCurveTo(x0 + 2, y0 - 16, x0 + 18, y0 - 4); g.quadraticCurveTo(x0 + 2, y0 + 2, x0 - 20, y0 + 1); g.closePath(); g.fill();
        g.strokeStyle = '#6a4a1a'; g.lineWidth = 0.8;
        for (let q = 0; q < 6; q++) { const x = x0 - 16 + q * 6; g.beginPath(); g.moveTo(x, y0 - 10 + q * 0.6); g.lineTo(x + 1, y0 + 1 - q * 0.4); g.stroke(); }
        g.fillStyle = '#3a2a10'; g.beginPath(); g.ellipse(x0 - 20, y0 - 4, 3, 5, 0, 0, TAU); g.fill();
        log(x0 + 20, y0 + 2, x0 + 22, y0 - 20, 2.4, woodD);
        g.strokeStyle = '#d8c490'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + 21, y0 - 16); g.lineTo(x0 + 14, y0 - 6); g.stroke();
        break;
      }
      case 'box': {
        const A = iso(-10, -7), B = iso(10, -7), C = iso(10, 7), D = iso(-10, 7), h = 12;
        poly([[D[0], D[1]], [C[0], C[1]], [C[0], C[1] - h], [D[0], D[1] - h]], woodL, woodD);
        poly([[C[0], C[1]], [B[0], B[1]], [B[0], B[1] - h], [C[0], C[1] - h]], wood, woodD);
        poly([[A[0], A[1] - h], [B[0], B[1] - h], [C[0], C[1] - h], [D[0], D[1] - h]], '#b88a50', woodD);
        g.fillStyle = '#3a3a3a'; g.fillRect((D[0] + C[0]) / 2 - 2, (D[1] + C[1]) / 2 - h + 2, 4, 4);
        break;
      }
      case 'dryrack': case 'smokerack': {
        const A = iso(-20, 0), B = iso(20, 0);
        log(A[0] - 4, A[1], A[0], A[1] - 34, 2.6); log(A[0] + 4, A[1], A[0], A[1] - 34, 2.6);
        log(B[0] - 4, B[1], B[0], B[1] - 34, 2.6); log(B[0] + 4, B[1], B[0], B[1] - 34, 2.6);
        log(A[0], A[1] - 32, B[0], B[1] - 32, 2.4, woodL);
        if (type === 'smokerack') { poly([[A[0] - 4, A[1] - 34], [B[0] + 4, B[1] - 34], [B[0] + 4, B[1] - 38], [A[0] - 4, A[1] - 38]], '#5a4a3a'); }
        break;
      }
      case 'garden': {
        const A = iso(-20, -12), B = iso(20, -12), C = iso(20, 12), D = iso(-20, 12);
        poly([[A[0], A[1]], [B[0], B[1]], [C[0], C[1]], [D[0], D[1]]], '#5a3a20', woodD);
        g.strokeStyle = '#3a2410'; g.lineWidth = 1.4; for (let k = 1; k < 4; k++) { const t = k / 4; g.beginPath(); g.moveTo(A[0] + (D[0] - A[0]) * t, A[1] + (D[1] - A[1]) * t); g.lineTo(B[0] + (C[0] - B[0]) * t, B[1] + (C[1] - B[1]) * t); g.stroke(); }
        for (const [p, q] of [[A, B], [B, C], [C, D], [D, A]]) log(p[0], p[1], q[0], q[1], 2, woodL);
        break;
      }
      case 'hive': {
        log(x0 - 4, y0, x0 - 4, y0 - 18, 2.4); log(x0 + 4, y0, x0 + 4, y0 - 18, 2.4);
        for (let k = 0; k < 4; k++) ell(x0, y0 - 22 - k * 6, 12 - k * 2, 5, k % 2 ? '#d8a840' : '#c09030');
        ell(x0, y0 - 46, 5, 3, '#a87828'); ell(x0 + 2, y0 - 24, 2.5, 1.6, '#2a1a0a');
        break;
      }
    }
    return { c, w: W * S, h: H * S, ax: x0 * S, ay: y0 * S, s: S };
  }
  const get = (type) => { let sp = cache.get(type); if (!sp) { sp = paint(type); cache.set(type, sp); } return sp; };
  const flame = (ctx, x, y, s, t) => {
    const f = 1 + 0.15 * Math.sin(t * 13) + 0.1 * Math.sin(t * 7.7);
    const gl = ctx.createRadialGradient(x, y - 8 * s, 0, x, y - 8 * s, 40 * s); gl.addColorStop(0, 'rgba(255,180,80,.45)'); gl.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y - 8 * s, 40 * s, 0, TAU); ctx.fill();
    for (const [dx, k, col] of [[-4, 0.8, '#ff6a1a'], [3, 0.9, '#ff7a20'], [0, 1.1, '#ff9a2a'], [0, 0.6, '#ffe07a']]) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + (dx - 6 * k) * s, y); ctx.quadraticCurveTo(x + (dx - 5 * k) * s, y - 12 * k * s * f, x + dx * s, y - 22 * k * s * f); ctx.quadraticCurveTo(x + (dx + 5 * k) * s, y - 12 * k * s * f, x + (dx + 6 * k) * s, y); ctx.fill();
    }
  };
  return {
    get,
    draw(ctx, e, world, t) {
      const c = e.c, sp = get(c.type), s = sp.s, k = 0.8;
      ctx.drawImage(sp.c, e.sx - (sp.ax / s) * k, e.sy - (sp.ay / s) * k, (sp.w / s) * k, (sp.h / s) * k);
      if (c.type === 'fire') {
        // logs and flames
        if (c.wood > 0) { ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(e.sx - 7, e.sy + 1); ctx.lineTo(e.sx + 6, e.sy - 2); ctx.moveTo(e.sx - 6, e.sy - 2); ctx.lineTo(e.sx + 7, e.sy + 1); ctx.stroke(); }
        if (c.lit) {
          flame(ctx, e.sx, e.sy - 1, 0.8, t);
          for (let q = 0; q < 3; q++) { const ph = (t * 0.4 + q / 3) % 1; ctx.fillStyle = `rgba(120,120,120,${(0.3 * (1 - ph)).toFixed(2)})`; ctx.beginPath(); ctx.arc(e.sx + Math.sin(t + q) * 4, e.sy - 24 - ph * 40, 4 + ph * 8, 0, TAU); ctx.fill(); }
        }
      }
      if ((c.type === 'dryrack' || c.type === 'smokerack') && c.hang.length) {
        for (let q = 0; q < Math.min(6, c.hang.length); q++) { const x = e.sx - 14 + q * 5.6, y = e.sy - 22; ctx.fillStyle = c.hang[q].done ? '#7a3a1a' : c.hang[q].id === 'fish' ? '#a8b8c0' : '#c04a3a'; ctx.beginPath(); ctx.ellipse(x, y + 4, 2, 4.5, 0, 0, TAU); ctx.fill(); }
        if (c.type === 'smokerack' && Camp.lit(world, c, 3)) for (let q = 0; q < 2; q++) { const ph = (t * 0.3 + q / 2) % 1; ctx.fillStyle = `rgba(150,150,150,${(0.25 * (1 - ph)).toFixed(2)})`; ctx.beginPath(); ctx.arc(e.sx, e.sy - 34 - ph * 30, 5 + ph * 9, 0, TAU); ctx.fill(); }
      }
      if (c.type === 'garden' && c.plant >= 0) {
        const ripe = world.quest.time - c.at >= CCFG.gardenTime * QCFG.dayLen, ps = PlantDraw.get(PLANTS[c.plant], ripe), kk = ripe ? 0.55 : 0.32;
        for (const dx of [-12, 0, 12]) ctx.drawImage(ps.c, e.sx + dx - (ps.ax / ps.s) * kk, e.sy - 2 - (ps.ay / ps.s) * kk, (ps.w / ps.s) * kk, (ps.h / ps.s) * kk);
      }
      if (c.caught && (c.type === 'snare' || c.type === 'fishtrap')) {
        // something is in it: a small body and a bobbing marker so it can be seen from afar
        if (c.type === 'snare') { ctx.fillStyle = c.caught === 'bird' ? '#8a5a3a' : '#a08060'; ctx.beginPath(); ctx.ellipse(e.sx + 3, e.sy - 3, 6, 3.5, 0, 0, TAU); ctx.fill(); }
        else { ctx.fillStyle = '#b8c8d0'; ctx.beginPath(); ctx.ellipse(e.sx - 2, e.sy - 8, 5, 2, 0.2, 0, TAU); ctx.fill(); }
        const b = Math.sin(t * 4) * 2; ctx.fillStyle = '#ffe07a'; ctx.strokeStyle = '#3a2a10'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(e.sx, e.sy - 40 + b, 6, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#3a2a10'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText('!', e.sx, e.sy - 37 + b);
      }
      if (c.type === 'hive') for (let q = 0; q < 5; q++) { const a = t * 3 + q * 1.3; ctx.fillStyle = '#2a1a0a'; ctx.beginPath(); ctx.arc(e.sx + Math.cos(a) * (10 + q), e.sy - 30 + Math.sin(a * 1.3) * 7, 1.1, 0, TAU); ctx.fill(); }
    },
  };
})();
