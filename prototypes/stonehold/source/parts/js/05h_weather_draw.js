/* ============================== NINJA QUEST · WEATHER ON SCREEN ============================== */
/* Rain streaks, drifting snow, banks of fog and storm flashes, faded in and out smoothly,
   drawn over the world after the land's own mist and dust. */
const WeatherDraw = (() => {
  const amt = { rain: 0, fog: 0, snow: 0, storm: 0 };
  let lastT = 0;
  function draw(ctx, world) {
    const t = Game.visTime, dt = Math.min(0.1, Math.max(0, t - (lastT || t))); lastT = t;
    const k = typeof Weather !== 'undefined' ? Weather.now(world) : 'clear';
    for (const q in amt) amt[q] += ((k === q ? 1 : 0) - amt[q]) * Math.min(1, dt * 0.6);
    const cv = ctx.canvas, cw = cv.width, ch = cv.height, s = View.dpr;
    const rainA = Math.max(amt.rain, amt.storm);
    if (rainA < 0.02 && amt.fog < 0.02 && amt.snow < 0.02) return;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (rainA > 0.02) {
      // a grey wash and slanted streaks; storms are heavier and windier
      const heavy = amt.storm / Math.max(0.001, rainA), n = Math.round(((260 + 260 * heavy) * (cw * ch) / (1200 * 800 * s * s) + 40) * rainA);
      ctx.fillStyle = `rgba(40,50,70,${(0.14 * rainA + 0.14 * amt.storm).toFixed(3)})`; ctx.fillRect(0, 0, cw, ch);
      const slant = (0.25 + 0.35 * heavy), len = (18 + 10 * heavy) * s;
      ctx.strokeStyle = `rgba(215,228,245,${(0.6 * rainA).toFixed(3)})`; ctx.lineWidth = 1.4 * s; ctx.beginPath();
      for (let q = 0; q < n; q++) {
        const sp = 0.9 + hash2(q, 1, 7) * 0.5, x = ((hash2(q, 2, 7) + t * 0.12 * slant * sp) % 1) * (cw + 200 * s) - 100 * s, y = ((hash2(q, 3, 7) + t * 1.1 * sp) % 1) * (ch + len) - len;
        ctx.moveTo(x, y); ctx.lineTo(x - len * slant, y + len);
      }
      ctx.stroke();
      // storm flash
      const X = Weather.X(world), fl = X && X.flash ? t - X.flash : 9;
      if (fl < 0.35) { ctx.fillStyle = `rgba(230,235,255,${(0.45 * (1 - fl / 0.35)).toFixed(3)})`; ctx.fillRect(0, 0, cw, ch); }
    }
    if (amt.snow > 0.02) {
      ctx.fillStyle = `rgba(220,230,245,${(0.1 * amt.snow).toFixed(3)})`; ctx.fillRect(0, 0, cw, ch);
      const n = Math.round(140 * amt.snow * (cw * ch) / (1200 * 800 * s * s) + 20);
      ctx.fillStyle = `rgba(255,255,255,${(0.85 * amt.snow).toFixed(3)})`;
      for (let q = 0; q < n; q++) {
        const sp = 0.6 + hash2(q, 4, 9) * 0.6, r = (1.2 + hash2(q, 5, 9) * 2) * s;
        const x = ((hash2(q, 6, 9) + Math.sin(t * 0.6 + q) * 0.01 + t * 0.01 * sp) % 1) * cw, y = ((hash2(q, 7, 9) + t * 0.08 * sp) % 1) * ch;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
    }
    if (amt.fog > 0.02) {
      ctx.fillStyle = `rgba(210,215,220,${(0.22 * amt.fog).toFixed(3)})`; ctx.fillRect(0, 0, cw, ch);
      for (let q = 0; q < 6; q++) {
        const x = ((q * 0.29 + t * 0.008 * (1 + q * 0.2)) % 1.4 - 0.2) * cw, y = (0.1 + 0.8 * hash2(q, 8, 3)) * ch, r = (0.25 + 0.15 * hash2(q, 9, 3)) * Math.max(cw, ch);
        const gr = ctx.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(225,228,232,${(0.32 * amt.fog).toFixed(3)})`); gr.addColorStop(1, 'rgba(225,228,232,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }
  return { draw, amt };
})();
{
  const over = QuestDraw.over;
  QuestDraw.over = function (ctx, world, ...rest) { over.call(this, ctx, world, ...rest); if (Survival.on(world)) WeatherDraw.draw(ctx, world); };
}
