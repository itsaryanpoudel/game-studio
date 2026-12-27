/* ============================== NINJA QUEST · UNDER THE WATER ============================== */
/* The dive: a side view under the surface with light rays, sand, rocks and swaying reeds in the
   colours of the land. Tap where to throw the spear: it flies there on its cord (aim ahead of moving
   fish), skewers what it meets and comes back. A breath bar runs down; come up any time. */
const DIVE_WATER = [
  { top: '#4fb0cc', bot: '#0e4566', sand: '#c9b07c', rock: '#7a7468', reed: '#4a8a3a', spec: 'rgba(255,255,255,.25)' },
  { top: '#62804c', bot: '#16241a', sand: '#6a5a38', rock: '#4a4a3a', reed: '#5a6a2a', spec: 'rgba(200,220,150,.3)' },
  { top: '#5aa2ae', bot: '#33303e', sand: '#b4724a', rock: '#8a4a32', reed: '#5a7a3a', spec: 'rgba(255,220,200,.25)' },
  { top: '#aee0f2', bot: '#24547a', sand: '#d8dce2', rock: '#8a96a4', reed: '#5a8a7a', spec: 'rgba(255,255,255,.45)' },
  { top: '#3c3c5e', bot: '#08081a', sand: '#3a3448', rock: '#2e2a3a', reed: '#3a4a4a', spec: 'rgba(170,140,255,.35)' },
];
const DiveUI = {
  G: null,
  init() {
    if (this.ready) return; this.ready = true;
    onTap($('sDiveBtn'), () => { const w = Game.world, r = Dive.can(w, Ninja.hero(w)); if (r !== true) { NinjaUI.tip(r, 2400); Sound.play('denied'); return; } this.open(w); });
    onTap($('sDiveUp'), () => { if (this.G && !this.G.done) this.end('You kick up to the surface.'); });
    onTap($('sDiveOk'), () => this.close());
    const cv = $('sDiveCv');
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(); this.throwAt(e.clientX - r.left, e.clientY - r.top); });
  },
  open(w) {
    const h = Ninja.hero(w), plan = Dive.plan(w, h), el = $('sDive'), cv = $('sDiveCv');
    el.hidden = false; $('sDiveEnd').hidden = true; $('sDiveUp').hidden = false; Game.pause('dive');
    const W = el.clientWidth || innerWidth, H = el.clientHeight || innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const k = Math.max(0.6, Math.min(W / 1194, H / 834) * 1.05), C = DIVE_WATER[plan.land] || DIVE_WATER[0];
    const bottom = H * 0.86, rocks = [], reeds = [];
    for (let q = 0; q < 3; q++) { const r = (56 + Math.random() * 36) * k; rocks.push({ x: W * (0.38 + q * 0.22 + Math.random() * 0.08), y: bottom + r * 0.25, r, sh: Array.from({ length: 9 }, () => 0.78 + Math.random() * 0.3) }); }
    for (let q = 0; q < 14; q++) reeds.push({ x: W * (0.04 + Math.random() * 0.94), h: (60 + Math.random() * 120) * k, ph: Math.random() * 6 });
    this.G = { w, plan, C, W, H, k, dpr, bottom, rocks, reeds, t: 0, air: plan.air, fish: [], caught: [], bitten: false, done: false, spawnT: 0, sunT: 3 + Math.random() * 9, snapped: false,
      spear: { st: 'ready', x: 0, y: 0, vx: 0, vy: 0, left: 0, carry: null, aim: 0 }, bubbles: [], pops: [], rings: [], shake: 0, hint: plan.book && Object.keys(plan.book).length ? 0 : 5, last: performance.now() };
    const D = this.G.diver = { x: W * 0.13, y: H * 0.48 };
    for (let q = 0; q < 4 && this.G.fish.length < 6; q++) this.spawn(true);
    $('sDiveT').textContent = plan.deep ? 'Deep water' : 'Diving';
    Sound.play('water');
    void D;
    requestAnimationFrame((t) => this.frame(t));
  },
  close() {
    $('sDive').hidden = true; this.G = null; Game.resume('dive');
  },
  pick(mix) { let s = 0; for (const k in mix) s += mix[k]; let r = Math.random() * s; for (const k in mix) { r -= mix[k]; if (r <= 0) return k; } return Object.keys(mix)[0]; },
  /** A fish (or a school) swims into view. */
  spawn(first) {
    const G = this.G, { W, H, k, bottom } = G, mix = { ...G.plan.mix };
    if (G.snapped || G.fish.some((f) => f.k === 'snapjaw')) delete mix.snapjaw;
    if (G.fish.filter((f) => f.k === 'stonebass').length >= G.rocks.length) delete mix.stonebass;
    const kind = this.pick(mix); if (!kind) return;
    const D = FISHES[kind], dir = Math.random() < 0.5 ? 1 : -1, x0 = first ? W * (0.35 + Math.random() * 0.55) : dir > 0 ? -60 * k : W + 60 * k;
    const mk = (x, y) => ({ k: kind, x, y, dir, t: 0, ph: Math.random() * 6, vx: dir * D.spd * k * (0.85 + Math.random() * 0.3), vy: 0, w: D.w * k * 1.2, h: D.h * k * 1.2, st: 'swim', flee: 0 });
    if (kind === 'snapjaw') G.snapped = true;
    if (D.way === 'school') {
      const y = H * (0.25 + Math.random() * 0.4), n = 3 + Math.floor(Math.random() * 3);
      for (let q = 0; q < n; q++) { const f = mk(x0 - dir * q * 38 * k + Math.random() * 10, y + (Math.random() - 0.5) * 50 * k); f.vx = dir * D.spd * k; f.base = f.y; G.fish.push(f); }
      return;
    }
    if (D.way === 'rock') {
      const rk = G.rocks.find((r) => !G.fish.some((f) => f.rock === r)); if (!rk) return;
      const f = mk(rk.x, rk.y - rk.r * 0.45); f.rock = rk; f.st = 'hide'; f.wait = 1 + Math.random() * 2.5; f.vx = 0; f.dir = Math.random() < 0.5 ? 1 : -1; G.fish.push(f); return;
    }
    const f = mk(x0, D.way === 'bottom' ? bottom - (25 + Math.random() * 60) * k : H * (0.22 + Math.random() * 0.5));
    f.base = f.y;
    if (D.way === 'zigzag') { f.vy = (Math.random() - 0.5) * D.spd * k; f.turn = 0.4; f.life = 7; }
    if (D.way === 'hunt') f.vx = dir * D.spd * k * 0.5;
    G.fish.push(f);
  },
  /** Tap: the spear flies to that spot. */
  throwAt(x, y) {
    const G = this.G; if (!G || G.done || G.spear.st !== 'ready') return false;
    const S = G.spear, hand = this.hand();
    const dx = x - hand.x, dy = y - hand.y, d = Math.hypot(dx, dy); if (d < 10) return false;
    const v = (G.plan.iron ? 1150 : 950) * G.k;
    Object.assign(S, { st: 'out', x: hand.x, y: hand.y, vx: dx / d * v, vy: dy / d * v, left: d, aim: Math.atan2(dy, dx), tx: x, ty: y });
    G.rings.push({ x, y, t: 0 });
    Sound.play('swish');
    if (!Dive.wear(G.w, G.plan)) G.broke = true;
    return true;
  },
  hand() { const G = this.G, D = G.diver; return { x: D.x + 30 * G.k * 1.45, y: D.y - 6 * G.k * 1.45 + Math.sin(G.t * 2) * 5 * G.k }; },
  /** Does the spear tip touch this fish? */
  hits(f, x, y) {
    const G = this.G, tol = (G.plan.iron ? 7 : 3) * G.k;
    if (f.st === 'hide') return false;
    if (f.k === 'eel') {
      for (let q = 0; q <= 8; q++) { const s = q / 8, px = f.x - f.dir * s * f.w, py = f.y + Math.sin(f.t * 6 - s * 5 + f.ph) * 9 * G.k * s; if (Math.hypot(px - x, py - y) < f.h / 2 + tol + 2) return true; }
      return false;
    }
    const a = f.w / 2 + tol, b = f.h / 2 + tol, dx = x - f.x, dy = y - f.y;
    return (dx * dx) / (a * a) + (dy * dy) / (b * b) <= 1;
  },
  step(dt) {
    const G = this.G, { W, H, k, bottom } = G, S = G.spear;
    G.t += dt; if (G.hint > 0) G.hint -= dt;
    if (!G.done) {
      G.air -= dt;
      if (G.air <= 0) { G.air = 0; this.end('Out of breath! You kick up to the surface.'); }
    }
    // fish
    const D = G.diver;
    for (let q = G.fish.length - 1; q >= 0; q--) {
      const f = G.fish[q], def = FISHES[f.k]; f.t += dt;
      if (f.st === 'speared') continue;
      const fl = f.flee > 0 ? (f.flee -= dt, 2) : 1;
      switch (def.way) {
        case 'school': f.x += f.vx * fl * dt; f.y = f.base + Math.sin(f.t * 2.2 + f.ph) * 9 * k; break;
        case 'bottom':
          if (f.pause > 0) f.pause -= dt; else { f.x += f.vx * fl * dt; if (Math.random() < dt * 0.25) f.pause = 0.8 + Math.random(); }
          f.y = f.base + Math.sin(f.t * 1.3 + f.ph) * 4 * k; break;
        case 'rock': {
          const r = f.rock, home = { x: r.x + f.dir * r.r * 0.1, y: r.y - r.r * 0.45 };
          if (f.st === 'hide') { f.x = home.x; f.y = home.y; if ((f.wait -= dt) <= 0) { f.st = 'dart'; f.dir = Math.random() < 0.5 ? 1 : -1; f.to = { x: clamp(r.x + f.dir * (120 + Math.random() * 140) * k, 40, W - 40), y: clamp(r.y - (90 + Math.random() * 160) * k, H * 0.2, bottom - 30 * k) }; } }
          else if (f.st === 'dart' || f.st === 'back') {
            const to = f.st === 'dart' ? f.to : home, dx = to.x - f.x, dy = to.y - f.y, d = Math.hypot(dx, dy), v = def.spd * k * (f.st === 'back' ? 0.8 : 1) * dt;
            if (dx) f.dir = dx > 0 ? 1 : -1;
            if (d <= v) { f.x = to.x; f.y = to.y; if (f.st === 'dart') { f.st = 'out'; f.wait = 0.7 + Math.random() * 0.6; } else { f.st = 'hide'; f.wait = 1.6 + Math.random() * 2.4; } }
            else { f.x += dx / d * v; f.y += dy / d * v; }
          } else if (f.st === 'out') { f.y += Math.sin(f.t * 8) * 0.3; if ((f.wait -= dt) <= 0 || f.flee > 0) f.st = 'back'; }
          break;
        }
        case 'wave': f.x += f.vx * fl * dt; f.y = f.base + Math.sin(f.t * 1.4 + f.ph) * 36 * k; break;
        case 'zigzag':
          f.life -= dt; f.turn -= dt;
          if (f.turn <= 0) { f.turn = 0.45 + Math.random() * 0.45; const a = Math.random() * TAU, v = def.spd * k; f.vx = Math.cos(a) * v; f.vy = Math.sin(a) * v * 0.6; if (f.life <= 0) f.vx = (f.x < W / 2 ? -1 : 1) * v * 1.4; }
          if (f.life > 0) { if (f.x < W * 0.3 && f.vx < 0) f.vx *= -1; if (f.x > W * 0.95 && f.vx > 0) f.vx *= -1; if (f.y < H * 0.18 && f.vy < 0) f.vy *= -1; if (f.y > bottom - 30 * k && f.vy > 0) f.vy *= -1; }
          f.x += f.vx * dt; f.y += f.vy * dt; if (f.vx) f.dir = f.vx > 0 ? 1 : -1; break;
        case 'hunt': {
          const dx = D.x - f.x, dy = D.y - f.y, d = Math.hypot(dx, dy);
          if (f.st === 'swim' && f.t > 2.5 && d < W * 0.5 && !G.done) f.st = 'charge';
          if (f.st === 'charge') {
            const v = def.spd * k * 1.9; f.vx = dx / d * v; f.vy = dy / d * v; f.dir = dx > 0 ? 1 : -1;
            if (d < 34 * k) { f.st = 'flee'; G.bitten = true; G.air = Math.max(0, G.air - G.plan.air * DCFG.biteAir); G.shake = 0.5; Dive.bitten(G.w); Sound.play('butcher'); G.pops.push({ x: D.x, y: D.y - 40 * k, txt: 'Bitten!', col: '#ff8a7a', t: 0 }); }
          } else if (f.st === 'flee') { f.vx = (f.x < D.x ? -1 : 1) * def.spd * k * 1.6; f.vy = -20 * k; f.dir = f.vx > 0 ? 1 : -1; }
          f.x += f.vx * dt; f.y += f.vy * dt; break;
        }
      }
      if (f.x < -160 * k || f.x > W + 160 * k) G.fish.splice(q, 1);
    }
    // more fish come
    if (!G.done && (G.spawnT -= dt) <= 0) { G.spawnT = 0.7; if (G.fish.length < (G.plan.deep ? 7 : 6)) this.spawn(false); }
    if (!G.done && G.plan.sun && G.sunT > 0 && (G.sunT -= dt) <= 0) { const m = G.plan.mix; G.plan.mix = { sunscale: 1 }; this.spawn(false); G.plan.mix = m; }
    // the spear
    if (S.st === 'out') {
      const steps = 3;
      for (let q = 0; q < steps && S.st === 'out'; q++) {
        const mx = S.vx * dt / steps, my = S.vy * dt / steps; S.x += mx; S.y += my; S.left -= Math.hypot(mx, my);
        const f = G.fish.find((f) => f.st !== 'speared' && this.hits(f, S.x, S.y));
        if (f) { f.st = 'speared'; S.carry = f; S.st = 'back'; Sound.play('butcher'); break; }
        if (G.rocks.some((r) => Math.hypot(S.x - r.x, S.y - r.y) < r.r * 0.8) || S.y > bottom + 6 * k) { S.st = 'back'; Sound.play('hitWood'); break; }
        if (S.left <= 0 || S.x < 0 || S.x > W || S.y < H * 0.1) S.st = 'back';
      }
      if (S.st === 'back' && !S.carry) for (const f of G.fish) if (Math.hypot(f.x - S.x, f.y - S.y) < 150 * k) f.flee = 0.8;
    } else if (S.st === 'back') {
      const hd = this.hand(), dx = hd.x - S.x, dy = hd.y - S.y, d = Math.hypot(dx, dy), v = 1300 * k * dt;
      if (d <= v) {
        S.st = 'ready';
        if (S.carry) {
          const f = S.carry, i = G.fish.indexOf(f); if (i >= 0) G.fish.splice(i, 1);
          G.caught.push(f.k); S.carry = null; Sound.play('water');
          const isNew = !G.plan.book[f.k] && G.caught.filter((c) => c === f.k).length === 1;
          G.pops.push({ x: hd.x + 40 * k, y: hd.y - 30 * k, txt: `+${FISHES[f.k].name}${isNew ? ' (new!)' : ''}`, col: f.k === 'sunscale' ? '#ffe070' : '#e8fbff', t: 0 });
          if (!G.done && G.caught.length >= DCFG.max) this.end('Your net bag is full: up you go!');
        }
        if (!G.done && G.broke) this.end('Your spear broke.');
      } else { S.x += dx / d * v; S.y += dy / d * v; S.aim = Math.atan2(-dy, -dx); }
      if (S.carry) { S.carry.x = S.x; S.carry.y = S.y; }
    }
    // bubbles and pops
    if (Math.random() < dt * 1.4) G.bubbles.push({ x: D.x + 14 * k, y: D.y - 16 * k, r: (2 + Math.random() * 3) * k, v: (50 + Math.random() * 40) * k, ph: Math.random() * 6 });
    if (Math.random() < dt * 2) G.bubbles.push({ x: Math.random() * W, y: bottom, r: (1 + Math.random() * 2) * k, v: (30 + Math.random() * 30) * k, ph: Math.random() * 6 });
    for (let q = G.bubbles.length - 1; q >= 0; q--) { const b = G.bubbles[q]; b.y -= b.v * dt; b.x += Math.sin(G.t * 3 + b.ph) * 0.4; if (b.y < H * 0.1) G.bubbles.splice(q, 1); }
    for (let q = G.pops.length - 1; q >= 0; q--) { const p = G.pops[q]; p.t += dt; p.y -= 30 * k * dt; if (p.t > 1.6) G.pops.splice(q, 1); }
    for (let q = G.rings.length - 1; q >= 0; q--) if ((G.rings[q].t += dt) > 0.5) G.rings.splice(q, 1);
    if (G.shake > 0) G.shake -= dt;
  },
  frame(now) {
    const G = this.G; if (!G || $('sDive').hidden) return;
    const dt = Math.min(0.05, (now - G.last) / 1000); G.last = now;
    this.step(dt); this.draw();
    const f = $('sDiveAirFill'), a = G.air / G.plan.air; f.style.width = `${Math.max(0, a * 100).toFixed(1)}%`; f.classList.toggle('low', a < 0.3);
    $('sDiveN').textContent = `\ud83d\udc1f ${G.caught.length} / ${DCFG.max}`;
    requestAnimationFrame((t) => this.frame(t));
  },
  end(why) {
    const G = this.G; if (!G || G.done) return;
    G.done = true; $('sDiveUp').hidden = true;
    const got = Dive.finish(G.w, G.plan, G.caught), counts = {};
    for (const c of G.caught) counts[c] = (counts[c] || 0) + 1;
    $('sDiveEndT').textContent = G.caught.length ? `${G.caught.length} caught!` : 'Nothing this time';
    const L = $('sDiveEndList'); L.textContent = '';
    const line = (t, cls) => { const p = document.createElement('p'); p.textContent = t; if (cls) p.className = cls; L.appendChild(p); };
    line(why, 'why');
    for (const k of FISH_ORDER) if (counts[k]) line(`${FISHES[k].name} \u00d7 ${counts[k]}${G.plan.book[k] ? '' : '  \u2014 new in your fish book!'}`);
    const parts = Object.keys(got).map((p) => `${PARTS[p][0]} \u00d7 ${got[p]}`).join(', ');
    if (parts) line(`Into your Bag: ${parts}.`, 'bag');
    if (G.bitten) line('A Snapjaw bit you.', 'warn');
    if (G.plan.cold) line('The icy water chilled you: warm up by a fire.', 'warn');
    setTimeout(() => { if (this.G === G) $('sDiveEnd').hidden = false; }, 500);
  },
  /* ---------------------------------------------------------------- pictures */
  draw() {
    const G = this.G, cv = $('sDiveCv'), g = cv.getContext('2d'), { W, H, k, C, bottom, t } = G;
    g.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    if (G.shake > 0) g.translate((Math.random() - 0.5) * 10 * G.shake, (Math.random() - 0.5) * 10 * G.shake);
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, C.top); bg.addColorStop(1, C.bot); g.fillStyle = bg; g.fillRect(-20, -20, W + 40, H + 40);
    // the surface far above
    const sy = H * 0.09;
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W; x += 20) g.lineTo(x, sy + Math.sin(x * 0.02 + t * 2) * 4); g.lineTo(W, 0); g.closePath(); g.fill();
    if (G.plan.land === 3) { g.fillStyle = 'rgba(235,248,255,.55)'; g.fillRect(0, 0, W, sy - 6); }
    // light rays
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let q = 0; q < 6; q++) {
      const x = W * (q / 6) + Math.sin(t * 0.3 + q) * 40, w = (40 + q * 7) * k;
      const gr = g.createLinearGradient(0, sy, 0, bottom); gr.addColorStop(0, 'rgba(255,255,230,.12)'); gr.addColorStop(1, 'rgba(255,255,230,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, sy); g.lineTo(x + w, sy); g.lineTo(x + w * 2.4 + 120 * k, bottom); g.lineTo(x + 120 * k, bottom); g.closePath(); g.fill();
    }
    g.restore();
    // floating specks
    g.fillStyle = C.spec;
    for (let q = 0; q < 40; q++) { const x = (q * 137.5 + t * 6 * ((q % 3) + 1)) % W, y = sy + ((q * 97.3 + Math.sin(t + q) * 10) % (bottom - sy)); g.fillRect(x, y, 2, 2); }
    // sand
    g.fillStyle = C.sand; g.beginPath(); g.moveTo(0, H); g.lineTo(0, bottom); for (let x = 0; x <= W; x += 30) g.lineTo(x, bottom + Math.sin(x * 0.013) * 8 * k); g.lineTo(W, H); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2;
    for (let q = 0; q < 6; q++) { g.beginPath(); for (let x = 0; x <= W; x += 30) g.lineTo(x, bottom + 22 * k + q * 14 * k + Math.sin(x * 0.03 + q) * 3 * k); g.stroke(); }
    // reeds
    for (const r of G.reeds) {
      g.strokeStyle = C.reed; g.lineWidth = 4 * k; g.lineCap = 'round';
      for (let b = -1; b <= 1; b++) { const sw = Math.sin(t * 1.2 + r.ph + b) * 18 * k; g.beginPath(); g.moveTo(r.x + b * 6 * k, bottom + 4); g.quadraticCurveTo(r.x + b * 8 * k + sw * 0.4, bottom - r.h * 0.5, r.x + b * 10 * k + sw, bottom - r.h * (0.8 + 0.2 * Math.abs(b - 0.5))); g.stroke(); }
    }
    // fish hiding behind rocks are drawn first
    for (const f of G.fish) if (f.st === 'hide' || f.st === 'back' && f.rock && Math.hypot(f.x - f.rock.x, f.y - f.rock.y) < f.rock.r) this.fishPic(g, f);
    for (const r of G.rocks) {
      g.fillStyle = C.rock; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2;
      g.beginPath(); r.sh.forEach((s, q) => { const a = Math.PI + (q / (r.sh.length - 1)) * Math.PI, x = r.x + Math.cos(a) * r.r * s * 1.25, y = r.y + Math.sin(a) * r.r * s; q ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.ellipse(r.x - r.r * 0.3, r.y - r.r * 0.6, r.r * 0.35, r.r * 0.15, -0.3, 0, TAU); g.fill();
    }
    for (const f of G.fish) if (!(f.st === 'hide' || f.st === 'back' && f.rock && Math.hypot(f.x - f.rock.x, f.y - f.rock.y) < f.rock.r) && f.st !== 'speared') this.fishPic(g, f);
    // the diver and the spear
    this.diverPic(g);
    const S = G.spear, hd = this.hand();
    if (S.st !== 'ready') {
      g.strokeStyle = 'rgba(230,220,190,.75)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(hd.x, hd.y); g.quadraticCurveTo((hd.x + S.x) / 2, (hd.y + S.y) / 2 + 20 * k, S.x, S.y); g.stroke();
      if (S.carry) this.fishPic(g, S.carry);
      this.spearPic(g, S.x, S.y, S.st === 'out' ? Math.atan2(S.vy, S.vx) : S.aim);
    }
    for (const b of G.bubbles) { g.strokeStyle = 'rgba(230,248,255,.7)'; g.lineWidth = 1.2; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.stroke(); }
    for (const r of G.rings) { g.strokeStyle = `rgba(255,255,255,${(0.8 - r.t * 1.6).toFixed(2)})`; g.lineWidth = 2; g.beginPath(); g.arc(r.x, r.y, (10 + r.t * 40) * k, 0, TAU); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const p of G.pops) { g.font = `bold ${Math.round(20 * k)}px Georgia, serif`; g.fillStyle = `rgba(0,0,0,${(0.6 * (1 - p.t / 1.6)).toFixed(2)})`; g.fillText(p.txt, p.x + 2, p.y + 2); g.globalAlpha = 1 - p.t / 1.6; g.fillStyle = p.col; g.fillText(p.txt, p.x, p.y); g.globalAlpha = 1; }
    if (G.hint > 0 && !G.done) {
      g.globalAlpha = Math.min(1, G.hint); g.font = `bold ${Math.round(18 * k)}px system-ui, sans-serif`;
      const txt = 'Tap where to throw. The spear takes a moment: aim ahead of moving fish.', w2 = g.measureText(txt).width + 30;
      g.fillStyle = 'rgba(4,20,36,.7)'; g.fillRect(W / 2 - w2 / 2, H - 70 * k, w2, 38 * k); g.fillStyle = '#e8f6ff'; g.fillText(txt, W / 2, H - 51 * k); g.globalAlpha = 1;
    }
    // the air runs low: the edges darken
    const a = G.air / G.plan.air;
    if (a < 0.3 && !G.done) { const v = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(60,0,0,${((0.3 - a) * 2 * (0.7 + 0.3 * Math.sin(t * 8))).toFixed(2)})`); g.fillStyle = v; g.fillRect(0, 0, W, H); }
  },
  spearPic(g, x, y, a) {
    const k = this.G.k, L = 70 * k;
    g.save(); g.translate(x, y); g.rotate(a);
    g.strokeStyle = '#6a4a22'; g.lineWidth = 3.4 * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(-L, 0); g.lineTo(-6 * k, 0); g.stroke();
    g.fillStyle = this.G.plan.iron ? '#c8ccd4' : '#9a948a'; g.beginPath(); g.moveTo(4 * k, 0); g.lineTo(-10 * k, -4.5 * k); g.lineTo(-7 * k, 0); g.lineTo(-10 * k, 4.5 * k); g.closePath(); g.fill();
    g.restore();
  },
  diverPic(g) {
    const G = this.G, k = G.k, D = G.diver, t = G.t, bob = Math.sin(t * 2) * 5 * k, x = D.x, y = D.y + bob;
    g.save(); g.translate(x, y); g.rotate(-0.12); g.scale(1.45, 1.45);
    const kick = Math.sin(t * 5) * 0.35;
    g.strokeStyle = '#1e1e2a'; g.lineWidth = 9 * k; g.lineCap = 'round';
    for (const s of [1, -1]) { g.beginPath(); g.moveTo(-22 * k, 2 * k); g.lineTo(-48 * k, (4 + s * 10 * kick * 3) * k); g.lineTo(-64 * k, (2 + s * 16 * kick * 3) * k); g.stroke(); }
    g.fillStyle = '#26263a'; g.beginPath(); g.ellipse(0, 0, 28 * k, 12 * k, 0, 0, TAU); g.fill();
    g.fillStyle = '#3a3a52'; g.beginPath(); g.ellipse(4 * k, -3 * k, 20 * k, 6 * k, 0, 0, TAU); g.fill();
    g.fillStyle = '#e2b88c'; g.beginPath(); g.arc(33 * k, -6 * k, 10 * k, 0, TAU); g.fill();
    g.fillStyle = '#1a1a26'; g.beginPath(); g.arc(31 * k, -9 * k, 10 * k, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    g.fillStyle = '#c0302a'; g.fillRect(23 * k, -11 * k, 20 * k, 4 * k);
    g.strokeStyle = '#c0302a'; g.lineWidth = 3 * k; const fl = Math.sin(t * 4) * 4 * k; g.beginPath(); g.moveTo(23 * k, -9 * k); g.quadraticCurveTo(12 * k, -12 * k + fl, 4 * k, -8 * k - fl); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(38 * k, -7 * k, 2.2 * k, 0, TAU); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(38.6 * k, -7 * k, 1.1 * k, 0, TAU); g.fill();
    g.strokeStyle = '#e2b88c'; g.lineWidth = 5 * k; g.beginPath(); g.moveTo(14 * k, -4 * k); g.lineTo(30 * k, 2 * k); g.stroke();
    g.restore();
    if (G.spear.st === 'ready') { const hd = this.hand(); this.spearPic(g, hd.x + 50 * k, hd.y - 4 * k, -0.12); }
  },
  fishPic(g, f) {
    const G = this.G, k = G.k, D = FISHES[f.k], [back, belly, fin] = D.col, w = f.w, h = f.h, t = f.t;
    g.save(); g.translate(f.x, f.y);
    if (f.st === 'speared') g.rotate(0.5);
    if (f.dir < 0) g.scale(-1, 1);
    if (f.k === 'eel') {
      // a ribbon wriggling behind its head
      g.lineCap = 'round';
      for (const [col, wd] of [[back, h], [fin, h * 0.35]]) {
        g.strokeStyle = col; g.lineWidth = wd; g.beginPath();
        for (let q = 0; q <= 16; q++) { const s = q / 16, px = -s * w, py = Math.sin(t * 6 - s * 5 + f.ph) * 9 * k * s; q ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.stroke();
      }
      g.fillStyle = back; g.beginPath(); g.ellipse(2 * k, 0, h * 0.9, h * 0.6, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(5 * k, -1.5 * k, 1.6 * k, 0, TAU); g.fill();
      g.restore(); return;
    }
    if (f.k === 'sunscale') { const gl = g.createRadialGradient(0, 0, 2, 0, 0, w); gl.addColorStop(0, 'rgba(255,230,120,.55)'); gl.addColorStop(1, 'rgba(255,200,60,0)'); g.fillStyle = gl; g.beginPath(); g.arc(0, 0, w, 0, TAU); g.fill(); }
    const wag = Math.sin(t * (f.k === 'mudcarp' ? 4 : 10)) * 0.25;
    // tail
    g.save(); g.translate(-w * 0.42, 0); g.rotate(wag); g.fillStyle = fin;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-w * 0.28, -h * 0.55); g.lineTo(-w * 0.2, 0); g.lineTo(-w * 0.28, h * 0.55); g.closePath(); g.fill(); g.restore();
    // body
    const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, back); gr.addColorStop(0.55, back); gr.addColorStop(1, belly);
    g.fillStyle = gr; g.beginPath();
    if (f.k === 'snapjaw') { g.moveTo(w * 0.55, 0); g.quadraticCurveTo(w * 0.3, -h * 0.6, -w * 0.45, -h * 0.25); g.lineTo(-w * 0.45, h * 0.25); g.quadraticCurveTo(w * 0.3, h * 0.6, w * 0.55, 0); }
    else g.ellipse(0, 0, w / 2, h / 2, 0, 0, TAU);
    g.fill();
    // fins
    g.fillStyle = fin;
    g.beginPath(); g.moveTo(-w * 0.1, -h * 0.42); g.quadraticCurveTo(w * 0.05, -h * (f.k === 'stonebass' ? 1.05 : 0.8), w * 0.18, -h * 0.4); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(w * 0.05, h * 0.3); g.lineTo(-w * 0.08, h * 0.62); g.lineTo(-w * 0.12, h * 0.3); g.closePath(); g.fill();
    if (f.k === 'stonebass') { g.strokeStyle = 'rgba(30,40,30,.7)'; g.lineWidth = 1; for (let q = 0; q < 4; q++) { g.beginPath(); g.moveTo(-w * 0.08 + q * w * 0.07, -h * 0.42); g.lineTo(-w * 0.06 + q * w * 0.07, -h * 0.95); g.stroke(); } g.fillStyle = 'rgba(30,40,25,.45)'; for (let q = 0; q < 6; q++) { g.beginPath(); g.arc(-w * 0.3 + q * w * 0.11, -h * 0.1 + (q % 2) * h * 0.15, h * 0.09, 0, TAU); g.fill(); } }
    if (f.k === 'mudcarp') { g.strokeStyle = 'rgba(60,40,10,.35)'; g.lineWidth = 1; for (let q = 0; q < 5; q++) for (let r = 0; r < 2; r++) { g.beginPath(); g.arc(-w * 0.25 + q * w * 0.12, -h * 0.12 + r * h * 0.22, h * 0.12, -1.2, 1.2); g.stroke(); } g.strokeStyle = belly; g.lineWidth = 1.4; g.beginPath(); g.moveTo(w * 0.46, h * 0.1); g.quadraticCurveTo(w * 0.55, h * 0.35, w * 0.48, h * 0.5); g.stroke(); }
    if (f.k === 'silverfin' || f.k === 'sunscale') { g.strokeStyle = f.k === 'sunscale' ? 'rgba(255,255,220,.9)' : 'rgba(255,255,255,.7)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-w * 0.35, 0); g.lineTo(w * 0.35, -h * 0.05); g.stroke(); }
    if (f.k === 'snapjaw') { g.fillStyle = 'rgba(10,25,10,.45)'; for (let q = 0; q < 5; q++) g.fillRect(-w * 0.35 + q * w * 0.13, -h * 0.35, w * 0.05, h * 0.6); g.fillStyle = '#fff'; for (let q = 0; q < 5; q++) { g.beginPath(); g.moveTo(w * 0.28 + q * w * 0.05, h * 0.02); g.lineTo(w * 0.3 + q * w * 0.05, h * 0.16); g.lineTo(w * 0.32 + q * w * 0.05, h * 0.02); g.fill(); } }
    // gill and eye
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; g.beginPath(); g.arc(w * 0.2, 0, h * 0.35, -1, 1); g.stroke();
    g.fillStyle = f.k === 'snapjaw' ? '#ff4a2a' : '#fff'; g.beginPath(); g.arc(w * 0.32, -h * 0.12, Math.max(1.6, h * 0.12), 0, TAU); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(w * 0.335, -h * 0.12, Math.max(0.9, h * 0.06), 0, TAU); g.fill();
    g.restore();
  },
};
{
  const UIx = SurvivalUI;
  const init = UIx.init;
  UIx.init = function () { const r = init.apply(this, arguments); DiveUI.init(); return r; };
  // the Dive button shows by rivers and lakes, and on a raft
  const up = UIx.update;
  UIx.update = function (w, h) {
    up.call(this, w, h);
    const show = !!(Survival.on(w) && h && h.down <= 0 && w.quest.village < 0 && Hunt.canFish(w, h) && !(Survival.S(w) || {}).sleeping);
    this.set('sDiveBtn', 'hidden', !show);
  };
  // the fish book in the Bag
  (UIx.bagParts || (UIx.bagParts = [])).push(function (w, row, head) {
    const F = Dive.F(w); if (!F || !F.dives) return;
    head(`Fish book (${FISH_ORDER.filter((k) => F.n[k]).length} of ${FISH_ORDER.length} kinds)`);
    for (const k of FISH_ORDER) row(F.n[k] ? `${FISHES[k].name} \u00d7 ${F.n[k]}` : '???', F.n[k] ? FISHES[k].say : 'Not caught yet.', []);
  });
  const enter = NinjaUI.enter;
  NinjaUI.enter = function (w) { const r = enter.apply(this, arguments); $('sDiveBtn').hidden = true; $('sDive').hidden = true; if (SurvivalUI.last) delete SurvivalUI.last.sDiveBtnhidden; return r; };
}
SLIB.push(
  { ch: 'Water', t: 'Diving and spear fishing', p: 'By a river or lake, or on your raft, tap Dive. You need a fishing spear (Camp: 2 wood, 1 rope; a hunting spear works too). Under the water, tap where to throw: the spear flies there on its cord and comes back, so aim ahead of moving fish. Each throw wears the spear a little. Watch the breath bar and come up any time with Surface. You can catch up to five fish a dive, then the fish are scared for a while.', tip: 'Deep water holds more big fish and the rare Sunscale. Icy water (winter, Snowy Peaks) shortens your breath and chills you. The blacksmith sells an iron fishing spear: faster, surer, longer-lasting.' },
  { ch: 'Water', t: 'The fish of the rivers', p: 'Silverfin: small, quick, in schools. Mudcarp: big and slow along the bottom, two raw fish. Stonebass: hides behind rocks and darts out; throw when it shows itself; two raw fish and bones. Ribbon eel: long and wriggling, a thin target; raw fish and rich fat. Sunscale: rare and golden, zig-zags fast; its golden scale sells for 30 coins. Snapjaw: a toothy pike in the Swamp and Shadow Lands that charges divers: spear it first, or it bites and steals your breath. Every kind you catch goes into the fish book in your Bag.', tip: 'The Green Valley has Silverfin, Mudcarp and Stonebass; the Swamp has Mudcarp and eels; the Red Canyon Stonebass and eels; the Snowy Peaks Silverfin and Stonebass; the Shadow Lands eels, Stonebass and Snapjaws.' },
);
