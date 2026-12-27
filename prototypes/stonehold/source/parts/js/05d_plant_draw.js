/* ============================== NINJA QUEST · THE FIFTY PLANTS ============================== */
/* Each plant is painted once (ripe, and picked bare) and kept. Look-alikes share their twin's look
   with one small difference (a blush, a darker cap, jagged leaves...). Also paints the small
   pictures used in the journal and the library. */
const PlantDraw = (() => {
  const cache = new Map(), S = 2;
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(r)},${f(g)},${f(b)})`; };
  const R = (seed, k) => hash2(seed, k, 91);
  /** Paints one plant into a canvas (ground point at bx, by). */
  function paint(p, ripe) {
    const W = 72, H = 84, c = mkCanvas(W * S, H * S), g = c.getContext('2d'), bx = (W / 2) * S, by = (H - 10) * S;
    g.scale(S, S);
    const x0 = W / 2, y0 = H - 10, lf = p.leaf, ac = p.acc, m = p.mark, sd = p.id * 7 + 3;
    const leafCol = m === 'purple' ? shade(lf, -0.1) : lf;
    const ell = (x, y, rx, ry, rot, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill(); };
    const dot = (x, y, r, col, rim) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); if (rim) { g.strokeStyle = rim; g.lineWidth = 0.7; g.stroke(); } g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.35, 0, TAU); g.fill(); };
    const leaf = (x, y, len, ang, col, w = 0.38) => {
      g.save(); g.translate(x, y); g.rotate(ang);
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 0);
      if (m === 'jagged') { for (let k = 1; k <= 4; k++) { g.lineTo(len * k / 4, (k % 2 ? -1 : -0.4) * len * w); } g.lineTo(len, 0); for (let k = 3; k >= 1; k--) g.lineTo(len * k / 4, (k % 2 ? 1 : 0.4) * len * w); }
      else { g.quadraticCurveTo(len * 0.5, -len * w, len, 0); g.quadraticCurveTo(len * 0.5, len * w, 0, 0); }
      g.fill(); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.9, 0); g.stroke();
      if (m === 'purple') { g.strokeStyle = 'rgba(120,40,140,.6)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.7, 0); g.stroke(); }
      g.restore();
    };
    const stem = (x, y, x2, y2, col = '#4a6a2a', w = 1.4) => { g.strokeStyle = m === 'purple' ? '#7a3a8a' : col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + 2, (y + y2) / 2, x2, y2); g.stroke(); };
    const fruit = (x, y, r) => {
      if (!ripe) return;
      dot(x, y, r, ac, 'rgba(0,0,0,.25)');
      if (m === 'blush') ell(x + r * 0.3, y + r * 0.2, r * 0.55, r * 0.45, 0, 'rgba(230,90,120,.55)');
      if (m === 'stripe') { g.strokeStyle = 'rgba(60,30,10,.55)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - r * 0.6, y - r * 0.5); g.lineTo(x + r * 0.6, y + r * 0.5); g.moveTo(x - r * 0.7, y + r * 0.1); g.lineTo(x + r * 0.2, y + r * 0.8); g.stroke(); }
    };
    ell(x0, y0 + 1, 15, 5, 0, 'rgba(0,0,0,.22)');
    const n = (k) => R(sd, k);
    switch (p.form) {
      case 'tree': case 'sapling': {
        const big = p.form === 'tree', th = big ? 40 : 26;
        g.fillStyle = p.form === 'sapling' ? ac : '#6a4a2a'; g.fillRect(x0 - (big ? 3 : 2), y0 - th, big ? 6 : 4, th);
        if (p.form === 'sapling') { g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 0.6; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x0 - 2, y0 - k * 4 - 2); g.lineTo(x0 + 2, y0 - k * 4 - 4); g.stroke(); } }
        const cy = y0 - th - (big ? 8 : 4), cr = big ? 18 : 11;
        for (let k = 0; k < 9; k++) { const a = n(k) * TAU, d = n(k + 20) * cr * 0.7; ell(x0 + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6, cr * 0.55, cr * 0.45, 0, shade(leafCol, (n(k + 40) - 0.5) * 0.35)); }
        ell(x0 - cr * 0.3, cy - cr * 0.35, cr * 0.4, cr * 0.25, 0, 'rgba(255,255,255,.12)');
        if (big) for (let k = 0; k < (ripe ? 7 : 0); k++) { const a = n(k + 60) * TAU, d = n(k + 70) * cr * 0.8; fruit(x0 + Math.cos(a) * d, cy + Math.sin(a) * d * 0.55 + 4, p.name.includes('Stonenut') ? 2.6 : 3.4); }
        break;
      }
      case 'pine': {
        g.fillStyle = '#5a3a20'; g.fillRect(x0 - 2.5, y0 - 16, 5, 16);
        for (let k = 0; k < 4; k++) { const w = 18 - k * 3.5, y = y0 - 12 - k * 11; g.fillStyle = shade(leafCol, k * 0.06); g.beginPath(); g.moveTo(x0 - w, y); g.lineTo(x0, y - 18); g.lineTo(x0 + w, y); g.closePath(); g.fill(); g.fillStyle = 'rgba(240,248,255,.35)'; g.beginPath(); g.moveTo(x0 - w * 0.6, y - 4); g.lineTo(x0, y - 16); g.lineTo(x0 - w * 0.1, y - 6); g.fill(); }
        if (ripe) for (let k = 0; k < 5; k++) { const x = x0 + (n(k) - 0.5) * 22, y = y0 - 18 - n(k + 9) * 26; if (p.name === 'Pitch Pine') dot(x, y, 1.6, ac); else ell(x, y, 2.2, 3.4, 0, ac); }
        break;
      }
      case 'bush': case 'puff': {
        for (let k = 0; k < 10; k++) { const a = Math.PI + n(k) * Math.PI, d = 6 + n(k + 10) * 7; ell(x0 + Math.cos(a) * d * 1.3, y0 - 8 + Math.sin(a) * d, 7, 6, 0, shade(leafCol, (n(k + 30) - 0.5) * 0.3)); }
        ell(x0, y0 - 12, 10, 8, 0, shade(leafCol, 0.08));
        if (m === 'spiky' || p.get === 'thorn') { g.strokeStyle = p.name === 'Iron Thorn' ? '#9a9aaa' : 'rgba(250,240,210,.85)'; g.lineWidth = 0.8; for (let k = 0; k < (m === 'spiky' ? 16 : 9); k++) { const x = x0 + (n(k + 50) - 0.5) * 26, y = y0 - 4 - n(k + 60) * 18, a = n(k + 70) * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); g.stroke(); } }
        if (ripe) for (let k = 0; k < (p.form === 'puff' ? 9 : 8); k++) { const x = x0 + (n(k + 80) - 0.5) * 24, y = y0 - 5 - n(k + 90) * 16; if (p.form === 'puff') { ell(x, y, 3.2, 2.8, 0, '#ffffff'); ell(x - 1, y - 1, 1.6, 1.2, 0, 'rgba(255,255,255,.9)'); } else fruit(x, y, p.name.includes('Snow') || p.name.includes('Shade') || p.name === 'Waxberry' || p.name.includes('Bluedye') ? 1.9 : 2.6); }
        if (p.name.includes('Snow') || p.name.includes('Shade')) ell(x0, y0 - 1, 15, 3.5, 0, 'rgba(250,252,255,.9)');
        break;
      }
      case 'herb': case 'tuft': {
        for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (n(k) - 0.5) * 2.6; leaf(x0, y0 - 2, 9 + n(k + 9) * 6, a, shade(leafCol, (n(k + 20) - 0.5) * 0.3), p.name === 'Featherwort' ? 0.18 : p.name === 'Kingsalt Weed' ? 0.55 : 0.38); }
        if (p.name === 'Silverleaf') for (let k = 0; k < 5; k++) ell(x0 + (n(k + 40) - 0.5) * 14, y0 - 6 - n(k + 41) * 8, 2, 1, n(k) * 3, 'rgba(255,255,255,.55)');
        if (p.name === 'Kingsalt Weed') for (let k = 0; k < 10; k++) dot(x0 + (n(k + 40) - 0.5) * 16, y0 - 3 - n(k + 41) * 10, 0.9, '#ffffff');
        if (p.form === 'tuft' && ripe) for (let k = 0; k < 5; k++) { const x = x0 + (n(k + 50) - 0.5) * 16, y = y0 - 14 - n(k + 51) * 8; stem(x0, y0 - 4, x, y, '#6a8a6a', 0.8); ell(x, y, 3.4, 3, 0, ac); }
        else if (ripe) for (let k = 0; k < 6; k++) { const x = x0 + (n(k + 60) - 0.5) * 16, y = y0 - 10 - n(k + 61) * 7; dot(x, y, 1.4, ac); }
        break;
      }
      case 'fern': for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.38, len = 18 + n(k) * 5; g.save(); g.translate(x0, y0 - 1); g.rotate(a); g.strokeStyle = shade(leafCol, -0.2); g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0); g.stroke(); for (let q = 2; q < len; q += 2.4) { ell(q, -2, 2.2 * (1 - q / len) + 0.6, 1, -0.6, leafCol); ell(q, 2, 2.2 * (1 - q / len) + 0.6, 1, 0.6, shade(leafCol, 0.08)); } g.restore(); } break;
      case 'grass': case 'reed': case 'bamboo': {
        const tall = p.form !== 'grass', cnt = p.form === 'bamboo' ? 4 : tall ? 7 : 11;
        for (let k = 0; k < cnt; k++) {
          const x = x0 + (k - cnt / 2) * (p.form === 'bamboo' ? 5 : 2.6) + (n(k) - 0.5) * 2, top = y0 - (tall ? 34 : 16) - n(k + 10) * (tall ? 14 : 6), bend = (n(k + 20) - 0.5) * 8;
          if (p.form === 'bamboo') { g.fillStyle = shade(leafCol, (n(k) - 0.5) * 0.2); g.fillRect(x - 1.6, top, 3.2, y0 - top); g.fillStyle = 'rgba(40,60,20,.5)'; for (let y = y0 - 8; y > top; y -= 8) g.fillRect(x - 1.8, y, 3.6, 1); leaf(x, top + 6, 9, -0.5 + n(k) * 0.4, ac, 0.25); leaf(x, top + 12, 8, -2.6 + n(k) * 0.4, ac, 0.25); continue; }
          stem(x0 + (k - cnt / 2) * 0.8, y0, x + bend, top, shade(leafCol, (n(k + 30) - 0.5) * 0.3), tall ? 1.3 : 1);
          if (!ripe) continue;
          if (p.name === 'Wild Rice Grass' || p.name === 'Flintgrass') { for (let q = 0; q < 4; q++) dot(x + bend + q * 1.2, top + q * 2.4, 1, ac); }
          else if (p.name === 'Lathergrass') ell(x + bend, top, 2, 1.6, 0, ac);
          else if (p.name === 'Paper Reed') { for (let q = 0; q < 6; q++) { g.strokeStyle = ac; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x + bend, top); g.lineTo(x + bend + Math.cos(q) * 5, top - 3 + Math.sin(q * 2) * 2); g.stroke(); } }
          else ell(x + bend, top - 2, 1.8, 5, 0, ac);
        }
        if (p.get === 'wade' || p.place === 'water') ell(x0, y0 + 1, 16, 4, 0, 'rgba(90,150,200,.35)');
        break;
      }
      case 'vine': {
        for (let k = 0; k < 12; k++) { const x = x0 + (n(k) - 0.5) * 34, y = y0 - 2 - n(k + 12) * 8; leaf(x, y, 7, n(k + 24) * TAU, shade(leafCol, (n(k + 36) - 0.5) * 0.3), 0.6); }
        g.strokeStyle = shade(leafCol, -0.25); g.lineWidth = 1; g.beginPath(); g.moveTo(x0 - 16, y0 - 2); g.bezierCurveTo(x0 - 6, y0 - 10, x0 + 4, y0 + 2, x0 + 16, y0 - 6); g.stroke();
        if (p.name === 'Tigerclaw Vine') { g.strokeStyle = '#2a1a0a'; g.lineWidth = 1.2; for (let k = 0; k < 7; k++) { const x = x0 - 14 + k * 4.5, y = y0 - 4 - n(k) * 4; g.beginPath(); g.arc(x, y, 2.4, Math.PI, Math.PI * 1.7); g.stroke(); } }
        if (!ripe) break;
        if (p.name === 'Duskmelon') { ell(x0 + 4, y0 - 5, 8, 6, 0.2, ac); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 0.7; for (let q = -2; q <= 2; q++) { g.beginPath(); g.ellipse(x0 + 4 + q * 2.6, y0 - 5, 1.2, 5.6, 0.2, 0, TAU); g.stroke(); } }
        else if (p.name === 'Bitter Yam') { for (let k = 0; k < 4; k++) leaf(x0 + (k - 1.5) * 6, y0 - 8, 7, -1.3 - k * 0.2, '#5a9a3a', 0.8); }
        else if (p.name.includes('grape')) { for (let k = 0; k < 9; k++) dot(x0 - 4 + (k % 3) * 3 + (n(k) - 0.5), y0 - 14 + Math.floor(k / 3) * 3, 1.8, ac); }
        else for (let k = 0; k < 6; k++) dot(x0 + (n(k + 50) - 0.5) * 28, y0 - 3 - n(k + 51) * 7, 1.5, ac);
        break;
      }
      case 'mush': case 'morel': {
        for (let k = 0; k < 3; k++) {
          const x = x0 + (k - 1) * 8 + (n(k) - 0.5) * 3, h = 7 + n(k + 3) * 6 - (k === 1 ? 0 : 2), y = y0 - h;
          g.fillStyle = '#ece4d0'; g.fillRect(x - (m === 'dark' ? 1 : 1.6), y, m === 'dark' ? 2 : 3.2, h);
          if (!ripe && k !== 1) continue;
          if (p.form === 'morel') { ell(x, y - 4, 4, 6, 0, ac); g.fillStyle = shade(ac, -0.45); for (let q = 0; q < 8; q++) { g.beginPath(); g.arc(x + (n(q + k * 9) - 0.5) * 5, y - 4 + (n(q + 30 + k) - 0.5) * 8, 0.9, 0, TAU); g.fill(); } }
          else { g.fillStyle = ac; g.beginPath(); g.ellipse(x, y, 6, 4, 0, Math.PI, TAU); g.fill(); ell(x - 2, y - 2, 2, 1, 0, 'rgba(255,255,255,.5)'); }
        }
        break;
      }
      case 'lotus': {
        for (let k = 0; k < 4; k++) { const x = x0 + (n(k) - 0.5) * 22, y = y0 - 1 + (n(k + 4) - 0.5) * 6; ell(x, y, 7, 3.2, 0, shade(leafCol, (n(k + 8) - 0.5) * 0.3)); if (m === 'purple') ell(x, y + 1.6, 6, 1.4, 0, 'rgba(110,40,120,.6)'); g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y - 1); g.stroke(); }
        ell(x0, y0 + 1, 18, 5, 0, 'rgba(90,150,200,.35)');
        if (ripe) { stem(x0 + 2, y0, x0 + 3, y0 - 12, '#4a8a5a', 1.2); for (let q = 0; q < 6; q++) { g.save(); g.translate(x0 + 3, y0 - 12); g.rotate(-Math.PI / 2 + (q - 2.5) * 0.4); ell(3.5, 0, 4, 1.8, 0, ac); g.restore(); } dot(x0 + 3, y0 - 12, 1.4, '#f0d040'); }
        break;
      }
      case 'bell': case 'flower': {
        for (let k = 0; k < 6; k++) leaf(x0, y0 - 1, 8 + n(k) * 4, Math.PI + 0.3 + k * 0.48, shade(leafCol, (n(k + 6) - 0.5) * 0.3), 0.32);
        for (let k = 0; k < 4; k++) {
          const x = x0 + (k - 1.5) * 6, y = y0 - 16 - n(k + 12) * 10;
          stem(x0 + (k - 1.5) * 1.5, y0 - 1, x, y, shade(leafCol, -0.15), 1);
          if (!ripe) continue;
          if (p.form === 'bell') { g.fillStyle = ac; g.beginPath(); g.moveTo(x - 3.4, y + 5); g.quadraticCurveTo(x - 3, y - 1, x, y - 1); g.quadraticCurveTo(x + 3, y - 1, x + 3.4, y + 5); g.closePath(); g.fill(); if (m === 'rim') { g.strokeStyle = '#3a2a4a'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 3.4, y + 5); g.lineTo(x + 3.4, y + 5); g.stroke(); } }
          else if (p.name === 'Cranecrest') { ell(x, y, 2.4, 4, 0.3, ac); ell(x + 1.5, y - 2, 1.6, 2.6, 0.6, shade(ac, 0.2)); }
          else if (p.name === 'Dreamcup') { g.fillStyle = ac; g.beginPath(); g.moveTo(x - 4, y - 3); g.lineTo(x + 4, y - 3); g.lineTo(x + 1.5, y + 2); g.lineTo(x - 1.5, y + 2); g.closePath(); g.fill(); ell(x, y - 3, 4, 1.2, 0, shade(ac, 0.3)); }
          else { for (let q = 0; q < 6; q++) { g.save(); g.translate(x, y); g.rotate(q * TAU / 6); ell(2.6, 0, 2.6, 1.3, 0, '#9a9a9a'); g.restore(); } dot(x, y, 1.6, ac); }
        }
        break;
      }
      case 'moss': {
        ell(x0, y0 - 4, 14, 8, 0, '#7a7468'); ell(x0 - 3, y0 - 8, 9, 4, 0, '#8e887a');
        for (let k = 0; k < 26; k++) { const a = n(k) * TAU, d = n(k + 30) * 11; ell(x0 + Math.cos(a) * d, y0 - 6 + Math.sin(a) * d * 0.45, 2.2, 1.4, a, shade(leafCol, (n(k + 60) - 0.5) * 0.35)); }
        if (ripe) { g.strokeStyle = ac; g.lineWidth = 0.7; for (let k = 0; k < 7; k++) { const x = x0 + (n(k + 90) - 0.5) * 20, y = y0 - 6 + (n(k + 91) - 0.5) * 7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + (n(k) - 0.5) * 3); g.stroke(); if (p.name.includes('Dragon')) ell(x, y, 1.8, 1.2, 0, ac); } }
        break;
      }
    }
    if (m === 'blue') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(80,120,255,.12)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    return { c, w: W * S, h: H * S, ax: bx, ay: by, s: S };
  }
  const get = (p, ripe) => { const k = p.id * 2 + (ripe ? 1 : 0); let sp = cache.get(k); if (!sp) { sp = paint(p, ripe); cache.set(k, sp); } return sp; };
  return {
    get,
    plant(ctx, e, world, t) {
      const p = PLANTS[e.p], ripe = Forage.ripe(world, e), sp = get(p, ripe), s = sp.s, k = 0.62 + e.h * 0.2;
      ctx.drawImage(sp.c, e.sx - (sp.ax / s) * k, e.sy - (sp.ay / s) * k, (sp.w / s) * k, (sp.h / s) * k);
      if (!ripe) return;
      // glowing grapes at night, and a soft glint now and then so plants catch the eye
      if (p.form === 'vine' && p.when === 'night') {
        const a = 0.35 + 0.15 * Math.sin(t * 2 + e.id);
        const gr = ctx.createRadialGradient(e.sx, e.sy - 9, 0, e.sx, e.sy - 9, 22);
        gr.addColorStop(0, p.mark ? `rgba(200,110,255,${a})` : `rgba(110,240,255,${a})`); gr.addColorStop(1, 'rgba(110,240,255,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(e.sx, e.sy - 9, 22, 0, TAU); ctx.fill();
      }
      const q = (t * 0.33 + e.h * 7) % 1;
      if (q < 0.08) {
        const a = 1 - q / 0.08, y = e.sy - 14;
        ctx.strokeStyle = `rgba(255,255,230,${(a * 0.9).toFixed(2)})`; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(e.sx - 5, y); ctx.lineTo(e.sx + 5, y); ctx.moveTo(e.sx, y - 5); ctx.lineTo(e.sx, y + 5); ctx.stroke();
      }
    },
    /** A small picture for the journal and the library. */
    icon(id, size = 56) {
      const p = PLANTS[id], sp = get(p, true), c = document.createElement('canvas');
      c.width = c.height = size * 2; const g = c.getContext('2d'), k = (size * 2) / (sp.h * 0.9);
      g.drawImage(sp.c, (c.width - sp.w * k) / 2, c.height - sp.h * k * 0.98, sp.w * k, sp.h * k);
      c.style.width = c.style.height = size + 'px';
      return c;
    },
  };
})();
