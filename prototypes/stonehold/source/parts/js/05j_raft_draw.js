/* ============================== NINJA QUEST · RAFT PICTURE ============================== */
/* Five lashed logs with rope bindings and a pole, rings spreading on the water, and a wake behind
   while you paddle. Drawn under the ninja while you ride it. */
const RaftDraw = {
  draw(ctx, x, y, t, wake) {
    const line = (a, b, c, d) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
    ctx.save(); ctx.translate(x, y); ctx.scale(1.25, 1.25); x = 0; y = 0;   // roomy enough for three
    const bob = Math.sin(t * 2.2) * 1.2; y += bob;
    // rings on the water
    const ph = (t * 0.6) % 1;
    ctx.strokeStyle = `rgba(225,242,255,${(0.4 * (1 - ph)).toFixed(2)})`; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(x, y + 3 - bob, 30 + ph * 14, 15 + ph * 7, 0, 0, TAU); ctx.stroke();
    if (wake) {
      const [dx, dy] = wake, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, px = -uy, py = ux;
      ctx.strokeStyle = 'rgba(235,248,255,.5)'; ctx.lineWidth = 1.6;
      for (const s of [-1, 1]) line(x - ux * 22 + px * s * 14, y - uy * 22 + py * s * 8, x - ux * 46 + px * s * 30, y - uy * 46 + py * s * 18);
    }
    ctx.fillStyle = 'rgba(8,26,44,.35)'; ctx.beginPath(); ctx.ellipse(x, y + 4, 28, 13, 0, 0, TAU); ctx.fill();
    // the logs run along one side of the tile
    const ax = [19, 9.5], ay = [-6.6, 3.3];
    ctx.lineCap = 'round';
    for (let k = 0; k < 5; k++) {
      const o = k - 2, cx = x + ay[0] * o, cy = y + ay[1] * o - 3;
      ctx.strokeStyle = '#3e2610'; ctx.lineWidth = 8.5; line(cx - ax[0], cy - ax[1], cx + ax[0], cy + ax[1]);
      ctx.strokeStyle = k % 2 ? '#9c6c3a' : '#86582a'; ctx.lineWidth = 6.4; line(cx - ax[0], cy - ax[1], cx + ax[0], cy + ax[1]);
      ctx.strokeStyle = 'rgba(255,224,170,.35)'; ctx.lineWidth = 1.4; line(cx - ax[0] + 1, cy - ax[1] - 2, cx + ax[0] - 1, cy + ax[1] - 2);
      ctx.fillStyle = '#c89a5a'; ctx.beginPath(); ctx.ellipse(cx + ax[0], cy + ax[1], 2.6, 3, 0, 0, TAU); ctx.fill();
    }
    // rope bindings across the logs
    ctx.strokeStyle = '#e0c890'; ctx.lineWidth = 2;
    for (const s of [-0.62, 0.62]) { const bx = x + ax[0] * s, by = y + ax[1] * s - 4; line(bx + ay[0] * 2.4, by + ay[1] * 2.4, bx - ay[0] * 2.4, by - ay[1] * 2.4); }
    // the pole
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 2.2; line(x + ay[0] * 1.6 - ax[0] * 1.1, y + ay[1] * 1.6 - ax[1] * 1.1 - 5, x + ay[0] * 1.6 + ax[0] * 0.9, y + ay[1] * 1.6 + ax[1] * 0.9 - 5);
    ctx.lineCap = 'butt';
    ctx.restore();
  },
};
{
  const draw = CampDraw.draw;
  CampDraw.draw = function (ctx, e, world, t) {
    if (e.c && e.c.type === 'raft') { if (!e.c.on) RaftDraw.draw(ctx, e.sx, e.sy, performance.now() / 1000 + e.c.id, null); return; }
    return draw.call(this, ctx, e, world, t);
  };
  const ground = NinjaDraw.ground;
  NinjaDraw.ground = function (ctx, w, alpha) {
    const r = ground.call(this, ctx, w, alpha);
    const h = w.quest && Ninja.hero(w);
    if (h && h.raft && h.sx !== undefined) {
      const mx = h.x - h.px, my = h.y - h.py, mv = Math.hypot(mx, my) > 0.004;
      RaftDraw.draw(ctx, h.sx, h.sy, performance.now() / 1000, mv ? [(mx - my) * 32, (mx + my) * 16] : null);
    }
    return r;
  };
}
