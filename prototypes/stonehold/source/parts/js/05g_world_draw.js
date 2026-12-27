/* ============================== NINJA QUEST · TRACKS AND COMPANIONS ============================== */
/* Footprints on the ground (hooves, paws, bird feet, snake trails; predators' marks darker), the
   tame dog at your heels, the hawk circling overhead and the glowing marks of what it spots. */
const WorldDraw = (() => {
  const PET = {};
  const petD = (kind) => PET[kind] || (PET[kind] = kind === 'dog' ? Object.assign({}, WILD_BY.dog, { key: 'petDog', size: (WILD_BY.dog.size || 0.6) * 0.95 }) : Object.assign({}, WILD_BY.thunderbird, { key: 'petHawk', size: 0.5 }));
  const iso = (w, x, y) => [(x - y) * 32, (x + y) * 16 - w.map.heightAt(x, y) * 16];
  function tracks(ctx, w) {
    const T = w.tracks; if (!T || !T.length) return;
    const h = Ninja.hero(w); if (!h) return;
    for (const t of T) {
      if (Math.abs(t.x - h.x) > 16 || Math.abs(t.y - h.y) > 16) continue;
      const [sx, sy] = iso(w, t.x, t.y), a = Math.min(1, t.t / 30) * (t.bad ? 0.55 : 0.4), s = 0.7 + 0.5 * (t.big || 0.6);
      const ang = Math.atan2((Math.sin(t.a) + Math.cos(t.a)) * 16, (Math.cos(t.a) - Math.sin(t.a)) * 32);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); ctx.scale(1, 0.6);
      ctx.fillStyle = t.bad ? `rgba(90,20,10,${a})` : `rgba(50,32,16,${a})`; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.4;
      if (t.f === 'snake' || t.f === 'lizard') { ctx.beginPath(); ctx.moveTo(-8 * s, 0); ctx.bezierCurveTo(-3 * s, -4 * s, 3 * s, 4 * s, 8 * s, 0); ctx.stroke(); }
      else if (['bird', 'crane', 'raptor', 'frog'].includes(t.f)) { for (const dy of [-3, 3]) { ctx.beginPath(); ctx.moveTo(-3 * s, dy * s); ctx.lineTo(3 * s, dy * s); ctx.moveTo(1 * s, dy * s); ctx.lineTo(3 * s, (dy - 2) * s); ctx.moveTo(1 * s, dy * s); ctx.lineTo(3 * s, (dy + 2) * s); ctx.stroke(); } }
      else if (['deer', 'goat', 'elk', 'boar', 'stag'].some((k) => (t.f || '').includes(k)) || t.big > 0.9) { for (const dy of [-3.5, 3.5]) { ctx.beginPath(); ctx.ellipse(0, dy * s, 2.6 * s, 1.3 * s, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, (dy + (dy < 0 ? 1.8 : -1.8)) * s, 2.6 * s, 1.1 * s, 0, 0, TAU); ctx.fill(); } }
      else { for (const dy of [-3.5, 3.5]) { ctx.beginPath(); ctx.arc(-1 * s, dy * s, 1.8 * s, 0, TAU); ctx.fill(); for (const k of [-1, 0, 1]) { ctx.beginPath(); ctx.arc(2.2 * s, (dy + k * 1.5) * s, 0.8 * s, 0, TAU); ctx.fill(); } } }
      ctx.restore();
    }
  }
  function pet(ctx, w, over) {
    const S = Survival.S(w), X = S && S.world, p = X && X.pet; if (!p) return;
    const D = petD(p.kind), t = performance.now() / 1000;
    if (p.kind === 'dog' && !over) {
      const [sx, sy] = iso(w, p.x, p.y);
      AnimalDraw.unit(ctx, { id: -7, wd: D, x: p.x, y: p.y, sx, sy, ang: p.ang || 0, alive: true, hp: 1, maxHp: 1, anim: p.mv ? 'run' : 'idle', runPh: p.ph || 0, alt: 0 }, w);
      ctx.fillStyle = '#c0281c'; ctx.fillRect(sx - 3, sy - 22 * D.size - 6, 6, 2.5);
    }
    if (p.kind === 'hawk' && over) {
      const h = Ninja.hero(w); if (!h) return;
      const a = t * 0.9, cx = h.x + Math.cos(a) * 2.2, cy = h.y + Math.sin(a) * 2.2, [sx, sy] = iso(w, cx, cy);
      AnimalDraw.unit(ctx, { id: -8, wd: D, x: cx, y: cy, sx, sy: sy - 70, ang: a + Math.PI / 2, alive: true, hp: 1, maxHp: 1, anim: 'run', runPh: t * 1.4, alt: 1 }, w);
      for (const m of p.marks || []) { const [mx, my] = iso(w, m.x, m.y), r = 10 + 3 * Math.sin(t * 4); ctx.strokeStyle = 'rgba(255,230,120,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(mx, my, r, r * 0.5, 0, 0, TAU); ctx.stroke(); }
      if (p.prey) { const [mx, my] = iso(w, p.prey.x, p.prey.y); ctx.fillStyle = 'rgba(255,230,120,.9)'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', mx, my - 34); }
    }
  }
  function wall(ctx, w) {
    const X = Survival.S(w) && Survival.S(w).world; if (!X || !(X.wallT > 0)) return;
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, [sx, sy] = iso(w, X.wallX + Math.cos(a) * 2.4, X.wallY + Math.sin(a) * 2.4); ctx.fillStyle = '#8a8274'; ctx.fillRect(sx - 7, sy - 18, 14, 18); ctx.fillStyle = '#a8a090'; ctx.fillRect(sx - 7, sy - 18, 14, 4); }
  }
  return { tracks, pet, wall };
})();
{
  const ground = NinjaDraw.ground, over = NinjaDraw.over;
  NinjaDraw.ground = function (ctx, w, alpha) { const r = ground.call(this, ctx, w, alpha); if (w.quest && Survival.on(w)) { WorldDraw.tracks(ctx, w); WorldDraw.wall(ctx, w); WorldDraw.pet(ctx, w, false); } return r; };
  NinjaDraw.over = function (ctx, w, alpha) { const r = over.call(this, ctx, w, alpha); if (w.quest && Survival.on(w)) WorldDraw.pet(ctx, w, true); return r; };
}
