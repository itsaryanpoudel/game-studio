/* ============================== NINJA · COMBO ARTS, DRAWN ============================== */
const ComboDraw = (() => {
  const D = {};
  const scr = (w, x, y, h = 0) => [(x - y) * 32, (x + y) * 16 - (w.map.heightAt(x, y) + h) * 16];
  const lerp = (a, b, t) => a + (b - a) * t;
  function glow(ctx, x, y, r, c, a = 1) {
    if (r <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = clamp(a, 0, 1); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  function ell(ctx, x, y, rx, fill, stroke, lw = 1) {
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, rx * 0.5), 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }
  function zig(ctx, x0, y0, x1, y1, n, amp, seed) {
    ctx.beginPath(); ctx.moveTo(x0, y0);
    const L = Math.hypot(x1 - x0, y1 - y0) || 1;
    for (let k = 1; k < n; k++) { const t = k / n, off = (hash2(seed, k, 3) - 0.5) * amp; ctx.lineTo(lerp(x0, x1, t) - ((y1 - y0) / L) * off, lerp(y0, y1, t) + ((x1 - x0) / L) * off); }
    ctx.lineTo(x1, y1);
  }
  const fadeOf = (o) => Math.max(0, Math.min(1, o.t / 0.3, (o.life - o.t) / 0.5));

  /* ---------------------------------------------------------------- on the ground, under the figures */
  D.ground = function (ctx, w, alpha) {
    const N = w.ninja; if (!N || !N.csk) return;
    const t = Game.visTime;
    for (const o of N.csk) {
      const x = lerp(o.px ?? o.x, o.x, alpha), y = lerp(o.py ?? o.y, o.y, alpha), [X, Y] = scr(w, x, y), fade = fadeOf(o);
      switch (o.kind) {
        case 'whirl': glow(ctx, X, Y, 70, 'rgba(255,120,30,0.55)', fade); ell(ctx, X, Y, o.r * 34, 'rgba(60,20,0,0.25)', `rgba(255,160,60,${0.6 * fade})`, 2); break;
        case 'tide': {
          ctx.globalAlpha = fade;
          ell(ctx, X, Y, o.r * 40, 'rgba(40,120,220,0.35)', 'rgba(150,230,255,0.9)', 2);
          for (let q = 0; q < 3; q++) { const k = ((t * 0.9 + q / 3) % 1); ell(ctx, X, Y, o.r * 40 * k, null, `rgba(200,245,255,${0.6 * (1 - k)})`, 1.5); }
          // crackling lightning across the water
          ctx.lineCap = 'round';
          for (let q = 0; q < 5; q++) {
            const a0 = hash2(o.seed, q, Math.floor(t * 12)) * TAU, a1 = a0 + 1.2 + hash2(q, o.seed, Math.floor(t * 12)) * 2;
            const r0 = o.r * 40 * 0.85, x0 = X + Math.cos(a0) * r0, y0 = Y + Math.sin(a0) * r0 * 0.5, x1 = X + Math.cos(a1) * r0 * 0.6, y1 = Y + Math.sin(a1) * r0 * 0.3;
            ctx.strokeStyle = 'rgba(255,255,190,0.9)'; ctx.lineWidth = 2; zig(ctx, x0, y0, x1, y1, 6, 16, q + Math.floor(t * 12)); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 0.8; ctx.stroke();
          }
          ctx.globalAlpha = 1; break;
        }
        case 'tar': {
          ctx.globalAlpha = fade;
          ell(ctx, X, Y, o.r * 40, 'rgba(30,18,8,0.75)', 'rgba(255,120,30,0.85)', 2.5);
          glow(ctx, X, Y, o.r * 36, 'rgba(255,110,20,0.5)', fade * (0.7 + 0.3 * Math.sin(t * 9)));
          ctx.globalAlpha = 1; break;
        }
        case 'sanct': {
          ctx.globalAlpha = fade;
          ell(ctx, X, Y, o.r * 40, 'rgba(255,225,120,0.16)', 'rgba(255,214,90,0.95)', 3);
          ell(ctx, X, Y, o.r * 34, null, 'rgba(255,240,180,0.7)', 1.2);
          // a slowly turning ring of runes
          ctx.fillStyle = 'rgba(255,236,150,0.95)';
          for (let q = 0; q < 12; q++) { const a = t * 0.6 + (q / 12) * TAU, rx = o.r * 37; ctx.save(); ctx.translate(X + Math.cos(a) * rx, Y + Math.sin(a) * rx * 0.5); ctx.rotate(a); ctx.fillRect(-4, -1.5, 8, 3); ctx.fillRect(-1.5, -4, 3, 8); ctx.restore(); }
          ctx.globalAlpha = 1; break;
        }
        case 'glacier': {
          ctx.globalAlpha = fade;
          ell(ctx, X, Y, o.r * 40, 'rgba(210,245,255,0.55)', 'rgba(255,255,255,0.95)', 2);
          ctx.strokeStyle = 'rgba(120,190,230,0.8)'; ctx.lineWidth = 1.2;
          for (let q = 0; q < 9; q++) { const a = hash2(o.seed, q, 1) * TAU, r = o.r * 38 * (0.4 + hash2(q, o.seed, 2) * 0.6); ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + Math.cos(a) * r * 0.5, Y + Math.sin(a) * r * 0.25 + 3); ctx.lineTo(X + Math.cos(a + 0.2) * r, Y + Math.sin(a + 0.2) * r * 0.5); ctx.stroke(); }
          ctx.globalAlpha = 1; break;
        }
        case 'cyclone': ell(ctx, X, Y, 2 * 40, null, `rgba(255,220,90,${0.7 * fade})`, 2); ell(ctx, X, Y, 2 * 40 * (0.5 + 0.5 * Math.sin(t * 8)), null, `rgba(220,255,240,${0.4 * fade})`, 1.5); break;
        case 'razor': for (let q = 0; q < 3; q++) { const k = ((t * 2.2 + q / 3) % 1); ell(ctx, X, Y, 20 + k * 70, null, `rgba(190,255,225,${0.7 * (1 - k) * fade})`, 2); } break;
        case 'drum': ell(ctx, X, Y, 3.5 * 32, null, `rgba(255,236,110,${0.45 * fade})`, 2); break;
      }
    }
  };

  /* ---------------------------------------------------------------- above the figures */
  D.over = function (ctx, w, alpha) {
    const N = w.ninja; if (!N) return;
    const t = Game.visTime;
    if (N.csk) for (const o of N.csk) {
      const x = lerp(o.px ?? o.x, o.x, alpha), y = lerp(o.py ?? o.y, o.y, alpha), [X, Y] = scr(w, x, y), fade = fadeOf(o);
      switch (o.kind) {
        case 'whirl': D.whirl(ctx, X, Y, t, fade); break;
        case 'tar':
          for (let q = 0; q < 14; q++) {
            const a = hash2(q, 7, 3) * TAU, r = Math.sqrt(hash2(q, 9, 3)) * o.r * 34, fx = X + Math.cos(a) * r, fy = Y + Math.sin(a) * r * 0.5;
            const hgt = 14 + 10 * Math.sin(t * 11 + q * 1.7);
            D.flame(ctx, fx, fy, 6, hgt, fade);
          }
          break;
        case 'needles': {
          const k = o.t / o.life;
          ctx.strokeStyle = `rgba(230,236,255,${1 - k * 0.6})`; ctx.lineWidth = 1.6;
          for (let q = 0; q < 9; q++) {
            const ph = (o.t * 3 + q / 9) % 1, a = hash2(o.seed, q, 4) * TAU, ox = Math.cos(a) * 16, oy = Math.sin(a) * 6;
            const sx = X + ox + 40 * (1 - ph), sy = Y - 20 + oy - 120 * (1 - ph);
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 10, sy + 24); ctx.stroke();
          }
          glow(ctx, X, Y - 20, 18, 'rgba(210,220,255,0.8)', 0.6 * (1 - k));
          break;
        }
        case 'boulder': {
          const R = 15;
          ctx.save(); ctx.translate(X, Y - R + 2);
          ell(ctx, 0, R - 2, R * 0.95, 'rgba(0,0,0,0.25)');
          ctx.rotate(o.spin);
          const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, R); g.addColorStop(0, '#d8ccb4'); g.addColorStop(0.6, '#9a8c74'); g.addColorStop(1, '#5e5242');
          ctx.fillStyle = g; ctx.beginPath();
          for (let q = 0; q < 9; q++) { const a = (q / 9) * TAU, r = R * (0.85 + hash2(q, 5, 1) * 0.2); q ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
          ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#3e3428'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(2, 1); ctx.lineTo(5, 8); ctx.stroke();
          ctx.restore();
          break;
        }
        case 'hammer': D.hammer(ctx, X, Y, o, t); break;
        case 'feathers':
          ctx.lineWidth = 2;
          for (let q = 0; q < 16; q++) {
            const a = t * 3 + (q / 16) * TAU, r = 30 + 60 * hash2(q, 2, 8) + 10 * Math.sin(t * 4 + q), fx = X + Math.cos(a) * r, fy = Y - 30 + Math.sin(a) * r * 0.5 + ((o.t * 60 + q * 9) % 50);
            ctx.globalAlpha = fade * 0.9; ctx.strokeStyle = q % 3 ? '#e4cfa4' : '#8a6a44';
            ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + 5, fy - 4, fx + 11 * Math.cos(a + 1.2), fy + 5 * Math.sin(a + 1.2)); ctx.stroke();
          }
          ctx.globalAlpha = 1; break;
        case 'drum': D.drums(ctx, X, Y, t, fade); break;
        case 'cyclone':
          for (let q = o.n; q < 8; q++) {
            const a = o.a0 + (q / 8) * TAU + o.t * 2.5, tx = X + Math.cos(a) * 64, ty = Y - 18 + Math.sin(a) * 32;
            ctx.save(); ctx.translate(tx, ty); ctx.rotate(a * 2);
            ctx.fillStyle = '#f4e2b0'; ctx.fillRect(-5, -8, 10, 16); ctx.strokeStyle = '#a01e10'; ctx.lineWidth = 1.2; ctx.strokeRect(-5, -8, 10, 16);
            ctx.fillStyle = '#c0281e'; ctx.fillRect(-1.5, -5, 3, 10);
            ctx.restore(); glow(ctx, tx, ty, 10, 'rgba(255,220,90,0.8)', 0.6);
          }
          break;
      }
    }
    if (N.cfx) for (const f of N.cfx) {
      const [X, Y] = scr(w, f.x, f.y), k = f.t / f.life;
      switch (f.kind) {
        case 'shards':
          for (let q = 0; q < 12; q++) {
            const a = hash2(f.seed, q, 2) * TAU, sp = 40 + hash2(q, f.seed, 3) * 50, sx = X + Math.cos(a) * sp * k, sy = Y - 26 + Math.sin(a) * sp * 0.5 * k - 40 * k + 70 * k * k;
            ctx.save(); ctx.translate(sx, sy); ctx.rotate(a + k * 6); ctx.globalAlpha = 1 - k;
            ctx.fillStyle = q % 2 ? '#e8fbff' : '#9fdcff'; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(3.5, 0); ctx.lineTo(0, 7); ctx.lineTo(-3.5, 0); ctx.closePath(); ctx.fill();
            ctx.restore();
          }
          ctx.globalAlpha = 1; glow(ctx, X, Y - 24, 44, 'rgba(220,250,255,0.9)', 1 - k);
          break;
        case 'cuts': {
          ctx.lineCap = 'round';
          f.pts.forEach((p, i) => {
            const [px, py] = scr(w, p.x, p.y), a = hash2(f.seed, i, 6) * Math.PI - Math.PI / 2, L = 46, kk = clamp(k * 3 - i * 0.12, 0, 1);
            if (kk <= 0) return;
            const dx = Math.cos(a) * L, dy = Math.sin(a) * L * 0.6;
            ctx.globalAlpha = 1 - k;
            ctx.strokeStyle = 'rgba(170,200,255,0.7)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(px - dx, py - 22 - dy); ctx.lineTo(px - dx + 2 * dx * kk, py - 22 - dy + 2 * dy * kk); ctx.stroke();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.stroke();
          });
          ctx.globalAlpha = 1; break;
        }
        case 'mirror':
          for (let q = 0; q < 6; q++) { const a = (q / 6) * TAU + k * 2; ctx.globalAlpha = (1 - k) * 0.8; ctx.strokeStyle = q % 2 ? '#ffb8ec' : '#c8a8ff'; ctx.lineWidth = 2; ctx.strokeRect(X + Math.cos(a) * 40 * (0.4 + k) - 7, Y - 40 + Math.sin(a) * 20 * (0.4 + k) - 12, 14, 24); }
          ctx.globalAlpha = 1; break;
      }
    }
  };

  /* ---------------------------------------------------------------- the bigger pictures */
  D.flame = function (ctx, x, y, r, h, a) {
    const g = ctx.createLinearGradient(x, y, x, y - h);
    g.addColorStop(0, 'rgba(255,90,10,0.95)'); g.addColorStop(0.55, 'rgba(255,190,40,0.85)'); g.addColorStop(1, 'rgba(255,250,200,0)');
    ctx.globalAlpha = a; ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - r, y); ctx.quadraticCurveTo(x - r * 0.8, y - h * 0.5, x, y - h); ctx.quadraticCurveTo(x + r * 0.8, y - h * 0.5, x + r, y); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  };
  /** A spinning column of fire, wider at the top. */
  D.whirl = function (ctx, X, Y, t, fade) {
    const H = 150;
    for (let k = 0; k <= 14; k++) {
      const f = k / 14, y = Y - f * H, rx = 14 + f * 46 + Math.sin(t * 6 + k) * 3, sway = Math.sin(t * 2.5 + f * 3) * 10 * f;
      ctx.globalAlpha = fade * (0.85 - f * 0.4);
      ctx.strokeStyle = k % 2 ? 'rgba(255,140,30,0.9)' : 'rgba(255,210,90,0.9)'; ctx.lineWidth = 4 - f * 2;
      ctx.beginPath(); ctx.ellipse(X + sway, y, rx, rx * 0.32, 0, t * 9 + k, t * 9 + k + Math.PI * 1.3); ctx.stroke();
    }
    for (let q = 0; q < 10; q++) {
      const a = t * 7 + q * 0.63, f = ((t * 0.8 + q / 10) % 1), y = Y - f * H, rx = 14 + f * 46;
      const fx = X + Math.cos(a) * rx + Math.sin(t * 2.5 + f * 3) * 10 * f, fy = y + Math.sin(a) * rx * 0.32;
      glow(ctx, fx, fy, 10, 'rgba(255,230,120,0.95)', fade * (1 - f));
    }
    glow(ctx, X, Y - 50, 60, 'rgba(255,150,40,0.5)', fade * 0.8);
    ctx.globalAlpha = 1;
  };
  /** The spirit hammer falls from the sky. */
  D.hammer = function (ctx, X, Y, o, t) {
    const drop = clamp(o.t / 0.55, 0, 1), after = Math.max(0, o.t - 0.55) / 0.55;
    const hy = Y - 30 - (1 - drop * drop) * 420, a = after > 0 ? 1 - after : 0.35 + 0.65 * drop;
    ctx.save(); ctx.globalAlpha = clamp(a, 0, 1);
    // handle and head, translucent teal light
    ctx.fillStyle = 'rgba(120,245,230,0.55)'; ctx.strokeStyle = 'rgba(220,255,250,0.95)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.rect(X - 6, hy - 150, 12, 120); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.rect(X - 52, hy - 36, 104, 50); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.rect(X - 58, hy - 40, 10, 58); ctx.rect(X + 48, hy - 40, 10, 58); ctx.fill(); ctx.stroke();
    ctx.restore();
    glow(ctx, X, hy - 10, 80, 'rgba(120,255,235,0.6)', a * 0.7);
    if (drop < 1) ell(ctx, X, Y, 30 + drop * 70, `rgba(0,40,40,${0.25 * drop})`, `rgba(140,255,240,${0.7 * drop})`, 2);
    if (after > 0) for (let q = 0; q < 3; q++) ell(ctx, X, Y, (o.r * 40) * Math.min(1, after * 1.6 + q * 0.15), null, `rgba(180,255,245,${(1 - after) * (1 - q * 0.25)})`, 3 - q);
  };
  /** The thunder spirit's ring of drums, turning round the hero. */
  D.drums = function (ctx, X, Y, t, fade) {
    const R = 56;
    for (let q = 0; q < 8; q++) {
      const a = t * 1.6 + (q / 8) * TAU, dx = X + Math.cos(a) * R, dy = Y - 70 + Math.sin(a) * R * 0.45;
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#7a2a12'; ctx.beginPath(); ctx.ellipse(dx, dy, 10, 7, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f2e2b8'; ctx.beginPath(); ctx.ellipse(dx, dy - 2, 8, 5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2a1206'; ctx.lineWidth = 1; ctx.stroke();
      // the three-comma mark on the drum skin
      ctx.fillStyle = '#c0281e';
      for (let m = 0; m < 3; m++) { const b = (m / 3) * TAU + t * 4; ctx.beginPath(); ctx.arc(dx + Math.cos(b) * 3, dy - 2 + Math.sin(b) * 2, 1.6, 0, TAU); ctx.fill(); }
      glow(ctx, dx, dy, 14, 'rgba(255,240,120,0.7)', fade * 0.5);
    }
    ctx.globalAlpha = 1;
  };

  const ground = NinjaDraw.ground, over = NinjaDraw.over;
  NinjaDraw.ground = function (ctx, w, alpha) { const r = ground.call(this, ctx, w, alpha); if (w.ninja) D.ground(ctx, w, alpha); return r; };
  NinjaDraw.over = function (ctx, w, alpha) { if (w.ninja) D.over(ctx, w, alpha); return over.call(this, ctx, w, alpha); };
  return D;
})();
