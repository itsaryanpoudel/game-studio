/* ============================== NINJA QUEST · WILD ANIMALS ============================== */
/* Side-view painted animals with walk, run and flight frames, a fallen pose, a blood trail on the
   ground, and the wind arrow. Frames are painted once and kept. */
const AnimalDraw = (() => {
  const cache = new Map(), S = 2, now = () => performance.now() / 1000;
  // per form: body length, body height, leg length, neck [length, angle], head [length, height], tail, extras
  const F = {
    deer: { bl: 30, bh: 13, leg: 22, neck: [12, -1.05], head: [11, 6], tail: 'short', ears: 'long', extra: 'antler' },
    elk: { bl: 34, bh: 16, leg: 23, neck: [12, -0.85], head: [12, 7], tail: 'short', ears: 'long', extra: 'bigAntler', hump: 1 },
    goat: { bl: 26, bh: 13, leg: 15, neck: [8, -1.0], head: [9, 6], tail: 'short', ears: 'side', extra: 'horns', beard: 1 },
    boar: { bl: 30, bh: 17, leg: 10, neck: [4, -0.2], head: [12, 9], tail: 'thin', ears: 'small', extra: 'tusks', mane: 1 },
    badger: { bl: 26, bh: 11, leg: 6, neck: [3, 0], head: [10, 7], tail: 'short', ears: 'small', extra: 'stripe' },
    dog: { bl: 28, bh: 11, leg: 16, neck: [8, -0.75], head: [11, 6], tail: 'bushy', ears: 'point' },
    bear: { bl: 36, bh: 22, leg: 14, neck: [5, -0.3], head: [12, 10], tail: 'stub', ears: 'round', hump: 1 },
    tiger: { bl: 38, bh: 14, leg: 14, neck: [5, -0.4], head: [11, 9], tail: 'long', ears: 'round', extra: 'stripes' },
    hare: { bl: 16, bh: 10, leg: 6, neck: [2, -0.6], head: [7, 6], tail: 'puff', ears: 'hare' },
    squirrel: { bl: 13, bh: 8, leg: 5, neck: [2, -0.6], head: [6, 5], tail: 'curl', ears: 'small' },
    lizard: { bl: 22, bh: 6, leg: 4, neck: [3, 0], head: [8, 4], tail: 'lizard', ears: 'none' },
  };
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(r)},${f(g)},${f(b)})`; };
  function paint(D, pose, fr) {
    const sz = D.size, W = 120, H = 110, c = mkCanvas(W * S, H * S), g = c.getContext('2d');
    g.scale(S, S);
    const ox = W / 2, oy = H - 14, [body, belly, dark] = D.col;
    g.translate(ox, oy); g.scale(sz, sz);
    if (pose === 'dead') { g.translate(0, -4); g.rotate(-1.45); g.translate(0, 6); }
    const ell = (x, y, rx, ry, r, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), r || 0, 0, TAU); g.fill(); };
    const line = (pts, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]); g.stroke(); };
    const ph = (fr / 8) * TAU, run = pose === 'run', moving = pose === 'walk' || run;
    const f = F[D.form];
    if (f) {
      const { bl, bh, leg } = f, top = -leg - bh / 2;
      const bob = moving ? Math.sin(ph * 2) * (run ? 1.6 : 0.6) : 0, by = top + bob;
      const sw = moving ? (run ? 0.85 : 0.45) : 0;
      // legs: far pair darker, near pair lighter
      const legAt = (x, a, col, w) => { const kx = Math.sin(a) * leg * 0.55, k2 = Math.sin(a + 0.6) * leg * 0.25; line([[x, by + bh * 0.25], [x + kx * 0.6, by + bh / 2 + leg * 0.5], [x + kx + k2, by + bh / 2 + leg]], col, w); };
      const lw = Math.max(1.6, bl * 0.09);
      const hop = D.form === 'hare' || D.form === 'squirrel';
      const a1 = hop ? Math.sin(ph) * sw * 1.2 : Math.sin(ph) * sw, a2 = hop ? a1 : Math.sin(ph + Math.PI) * sw;
      legAt(-bl * 0.36, a2, shade(body, -0.35), lw); legAt(bl * 0.34, a1, shade(body, -0.35), lw);
      // tail
      const tx = -bl / 2, ty = by - bh * 0.1;
      if (f.tail === 'bushy') line([[tx, ty], [tx - 8, ty + 4 + Math.sin(ph) * 2], [tx - 13, ty + 2]], body, 5);
      else if (f.tail === 'long') line([[tx, ty], [tx - 10, ty - 2], [tx - 17, ty - 8 + Math.sin(ph) * 3], [tx - 20, ty - 12]], body, 3);
      else if (f.tail === 'curl') { line([[tx, ty + 2], [tx - 6, ty - 4], [tx - 4, ty - 12], [tx + 2, ty - 13]], body, 6); }
      else if (f.tail === 'lizard') line([[tx, ty + 2], [tx - 10, ty + 3 + Math.sin(ph) * 2], [tx - 20, ty + 1]], body, 3);
      else if (f.tail === 'puff') ell(tx, ty, 3, 3, 0, '#ffffff');
      else if (f.tail === 'thin') line([[tx, ty], [tx - 4, ty + 5]], dark, 1.2);
      else if (f.tail !== 'stub') ell(tx - 1, ty, 2.5, 3.5, 0.5, f.tail === 'short' ? belly : body);
      // body
      ell(0, by, bl / 2, bh / 2, 0, body);
      ell(0, by + bh * 0.22, bl * 0.4, bh * 0.25, 0, belly);
      if (f.hump) ell(bl * 0.18, by - bh * 0.35, bl * 0.22, bh * 0.3, 0, shade(body, -0.08));
      if (f.mane) line([[-bl * 0.2, by - bh / 2 + 1], [bl * 0.1, by - bh / 2 - 2], [bl * 0.38, by - bh / 2 + 1]], dark, 3);
      if (f.extra === 'stripes') { g.strokeStyle = dark; g.lineWidth = 2; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(k * bl * 0.12, by - bh / 2 + 1); g.quadraticCurveTo(k * bl * 0.12 + 2, by, k * bl * 0.12 - 1, by + bh * 0.3); g.stroke(); } }
      ell(-bl * 0.12, by - bh * 0.2, bl * 0.3, bh * 0.16, 0, 'rgba(255,255,255,.12)');
      // near legs
      legAt(-bl * 0.3, a1, body, lw); legAt(bl * 0.4, a2, body, lw);
      // neck and head
      const [nl, na] = f.neck, nx = bl * 0.42, ny = by - bh * 0.15, hx = nx + Math.cos(na) * nl, hy = ny + Math.sin(na) * nl + (pose === 'idle' && D.form === 'deer' && fr % 4 === 1 ? 10 : 0);
      if (nl > 3) line([[nx, ny], [hx, hy]], body, f.head[1] * 0.9);
      const [hl, hh] = f.head;
      ell(hx + hl * 0.3, hy, hl / 2, hh / 2, 0.18, body);
      ell(hx + hl * 0.72, hy + hh * 0.1, hl * 0.22, hh * 0.32, 0.2, f.extra === 'tusks' ? shade(body, 0.15) : shade(body, -0.15));
      ell(hx + hl * 0.85, hy + hh * 0.05, 1, 1, 0, '#111');
      ell(hx + hl * 0.32, hy - hh * 0.12, 1.3, 1.3, 0, '#111'); ell(hx + hl * 0.36, hy - hh * 0.18, 0.45, 0.45, 0, '#fff');
      if (f.extra === 'stripe') { line([[hx - 2, hy - hh * 0.3], [hx + hl * 0.8, hy - 1]], dark, 2.2); }
      // ears
      const ex = hx + hl * 0.05, ey = hy - hh * 0.4;
      if (f.ears === 'long') { ell(ex - 1, ey - 3, 1.8, 4, -0.5, body); }
      else if (f.ears === 'point') { g.fillStyle = shade(body, -0.1); g.beginPath(); g.moveTo(ex - 2, ey + 1); g.lineTo(ex, ey - 6); g.lineTo(ex + 2.5, ey + 1); g.fill(); }
      else if (f.ears === 'hare') { ell(ex - 1, ey - 6, 1.6, 6, -0.35, body); ell(ex - 1, ey - 6, 0.7, 4.5, -0.35, '#e8b8a8'); }
      else if (f.ears === 'round') ell(ex, ey, 2.4, 2.2, 0, shade(body, -0.15));
      else if (f.ears === 'small' || f.ears === 'side') ell(ex, ey + 1, 1.6, 1.4, 0, shade(body, -0.15));
      // antlers, horns, tusks
      if (f.extra === 'antler' || f.extra === 'bigAntler') {
        const big = f.extra === 'bigAntler' ? 1.7 : 1, col = D.key === 'stag' ? '#bfe8ff' : '#d8c8a0';
        line([[ex + 1, ey - 1], [ex - 4 * big, ey - 10 * big], [ex - 10 * big, ey - 14 * big]], col, 1.4 * big);
        line([[ex - 4 * big, ey - 10 * big], [ex + 2 * big, ey - 15 * big]], col, 1.2 * big);
        line([[ex - 1 * big, ey - 5 * big], [ex + 4 * big, ey - 8 * big]], col, 1.1 * big);
        if (big > 1) line([[ex - 10 * big, ey - 14 * big], [ex - 9 * big, ey - 19 * big]], col, 1.3 * big);
      }
      if (f.extra === 'horns') line([[ex, ey], [ex - 4, ey - 6], [ex - 9, ey - 6], [ex - 10, ey - 2]], '#8a7a62', 2);
      if (f.beard) line([[hx + hl * 0.55, hy + hh * 0.4], [hx + hl * 0.5, hy + hh * 0.4 + 4]], '#ece0c8', 1.6);
      if (f.extra === 'tusks') line([[hx + hl * 0.7, hy + hh * 0.3], [hx + hl * 0.82, hy - hh * 0.1]], '#f8f0e0', 1.6);
    } else if (D.form === 'frog') {
      const hopY = pose === 'run' || pose === 'walk' ? -Math.abs(Math.sin(ph)) * 6 : 0;
      ell(-4, -4 + hopY, 4, 3, -0.4, shade(body, -0.2)); ell(0, -6 + hopY, 9, 6, 0, body); ell(1, -3 + hopY, 7, 3, 0, belly);
      ell(5, -11 + hopY, 2.6, 2.6, 0, body); ell(5.6, -11.4 + hopY, 1.3, 1.3, 0, '#111');
      ell(6, -5 + hopY, 2.6, 1.6, 0.4, shade(body, -0.2));
    } else if (D.form === 'snake') {
      g.strokeStyle = body; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath();
      for (let k = 0; k <= 24; k++) { const x = -22 + k * 1.8, y = -3 + Math.sin(k * 0.55 + ph) * 3.2; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke(); g.strokeStyle = dark; g.lineWidth = 1.2; g.setLineDash([2, 3]); g.stroke(); g.setLineDash([]);
      ell(22, -3 + Math.sin(24 * 0.55 + ph) * 3.2, 4, 3, 0, body); ell(23.5, -4 + Math.sin(24 * 0.55 + ph) * 3.2, 0.9, 0.9, 0, '#111');
    } else {
      // birds: pheasant, crane, thunder bird
      const fly = pose === 'fly' || D.form === 'raptor', flap = Math.sin(ph * 2);
      const tall = D.form === 'crane' ? 1 : 0;
      const legH = fly ? 0 : tall ? 22 : 8, by = fly ? -20 : -legH - 6;
      if (!fly) { line([[-1, by + 4], [-2, by + 4 + legH]], '#3a2a1a', 1.2); line([[2, by + 4], [3, by + 4 + legH]], '#3a2a1a', 1.2); }
      const ws = D.form === 'raptor' ? 26 : tall ? 18 : 12;
      if (fly) { g.fillStyle = shade(body, -0.15); g.beginPath(); g.moveTo(-3, by); g.quadraticCurveTo(-ws * 0.4, by - ws * 0.9 * flap - 4, -ws * 0.2, by - ws * flap); g.lineTo(4, by); g.fill(); }
      if (D.form === 'pheasant' || D.key === 'pheasant') line([[-6, by], [-20, by - 3], [-26, by - 2]], dark, 2.4);
      else line([[-6, by], [-12, by + 1]], tall ? '#2a2a2a' : dark, 3.2);
      ell(0, by, 9 + tall * 3, 5 + tall, 0, body); ell(1, by + 2, 7, 2.6, 0, belly);
      const nk = tall ? 16 : 6, hx = 8 + (tall ? 4 : 0), hy = by - nk;
      line([[6, by - 2], [hx, hy]], body, tall ? 2.6 : 4);
      ell(hx + 1, hy, 3.2, 2.8, 0, D.key === 'pheasant' ? '#2a6a5a' : body);
      if (D.key === 'pheasant') ell(hx + 1.5, hy, 1.4, 1.6, 0, '#d02a2a');
      if (tall) ell(hx, hy - 2.4, 1.6, 1, 0, '#d02a2a');
      line([[hx + 3, hy], [hx + (tall ? 11 : 6), hy + 1]], D.form === 'raptor' ? '#f0d040' : '#8a7a40', tall ? 1.4 : 1.8);
      ell(hx + 1.4, hy - 0.6, 0.8, 0.8, 0, '#111');
      if (fly) { g.fillStyle = body; g.beginPath(); g.moveTo(-3, by); g.quadraticCurveTo(-ws * 0.3, by - ws * 0.7 * flap + 4, -ws * 0.05, by - ws * 0.85 * flap + 6); g.lineTo(5, by + 1); g.fill(); }
      if (D.form === 'raptor') { g.strokeStyle = '#f8f080'; g.lineWidth = 1; g.beginPath(); g.moveTo(-6, by - 6); g.lineTo(-2, by - 2); g.lineTo(-5, by + 2); g.lineTo(0, by + 6); g.stroke(); }
    }
    return { c, w: W * S, h: H * S, ax: ox * S, ay: oy * S, s: S };
  }
  const get = (D, pose, fr) => { const k = `${D.key}|${pose}|${fr}`; let sp = cache.get(k); if (!sp) { sp = paint(D, pose, fr); cache.set(k, sp); } return sp; };
  return {
    get,
    unit(ctx, u, w) {
      const D = u.wd; if (!D) return;
      const dead = !u.alive;
      let pose = dead ? 'dead' : u.alt > 0.4 || D.form === 'raptor' ? 'fly' : u.anim === 'run' ? 'run' : u.anim === 'walk' ? 'walk' : 'idle';
      if (pose === 'fly' && !['bird', 'crane', 'raptor'].includes(D.form)) pose = 'run';
      const fr = pose === 'idle' ? (Math.floor(now() * 0.7 + u.id) % 4) : pose === 'dead' ? 0 : Math.floor(u.runPh * 8) % 8;
      const sp = get(D, pose, fr), s = sp.s;
      // face the way it moves on screen
      const left = Math.cos(u.ang) - Math.sin(u.ang) < 0;
      const lift = (u.alt || 0) * 16;
      let alpha = dead && u.state === 'corpse' ? clamp(u.timer / 3, 0, 1) : 1;
      if (u.lurk && !dead) alpha = 0.28;
      if (lift > 2) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(u.sx, u.sy, 10 * D.size, 4 * D.size, 0, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = alpha;
      ctx.save(); ctx.translate(u.sx, u.sy - lift); if (left) ctx.scale(-1, 1);
      if (u.flash > 0) ctx.filter = 'brightness(2)';
      ctx.drawImage(sp.c, -sp.ax / s, -sp.ay / s, sp.w / s, sp.h / s);
      ctx.restore();
      if (D.key === 'stag' && !dead) { const g = ctx.createRadialGradient(u.sx, u.sy - 20, 0, u.sx, u.sy - 20, 40); g.addColorStop(0, 'rgba(170,230,255,.35)'); g.addColorStop(1, 'rgba(170,230,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(u.sx, u.sy - 20, 40, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
      if (!dead && u.hp < u.maxHp) {
        const bw = 26 * Math.max(0.7, D.size), y = u.sy - lift - 30 * D.size - 18;
        ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(u.sx - bw / 2, y, bw, 4);
        ctx.fillStyle = u.hostile ? '#e0402a' : '#e0c040'; ctx.fillRect(u.sx - bw / 2 + 0.5, y + 0.5, (bw - 1) * clamp(u.hp / u.maxHp, 0, 1), 3);
      }
      if (dead && !u.butchered && Survival.on(w)) {
        const k = (now() * 0.8 + u.id * 0.3) % 1;
        if (k < 0.15) { ctx.strokeStyle = `rgba(255,240,220,${(1 - k / 0.15).toFixed(2)})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(u.sx, u.sy, 16 * D.size + 6, 7 * D.size + 3, 0, 0, TAU); ctx.stroke(); }
      }
    },
    /** Drops of blood on the ground, fading. */
    blood(ctx, w) {
      const B = w.blood; if (!B || !B.length) return;
      for (const b of B) {
        const p = isoProject(b.x, b.y, w.map.heightAt(b.x, b.y)), a = clamp(b.t / 120, 0, 1);
        ctx.fillStyle = `rgba(120,10,10,${(0.75 * a).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(p[0], p[1], 2.6 * b.r + 1, 1.3 * b.r + 0.6, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(p[0] + 3 * b.r, p[1] + 1, 1.1, 0.6, 0, 0, TAU); ctx.fill();
      }
    },
  };
})();
{
  const ground = NinjaDraw.ground;
  NinjaDraw.ground = function (ctx, w, alpha) { if (w.quest && w.blood) AnimalDraw.blood(ctx, w); return ground.call(this, ctx, w, alpha); };
}
