/* ============================== NINJA QUEST · DRAWING ============================== */
/* Shrines, the dark of night with lights in it, the red of the Blood Moon, and the
   weather of each land: mist in the swamp, snow on the peaks, embers in the shadow lands. */
const QuestDraw = (() => {
  const D = {};
  let sprites = null, dark = null, flakes = null, motes = null;
  const amb = [0, 0, 0, 0, 0];      // how strongly each land's weather shows now (fades in and out)

  /* ---------------------------------------------------------------- shrines */
  /** A stone lantern on a two-step plinth: dark until you light it, then a blue spirit flame burns in its window. */
  function makeShrine(lit) {
    const W = 64, H = 92, S = SS, c = mkCanvas(W * S, H * S), g = c.getContext('2d'), bx = (W / 2) * S, by = (H - 10) * S;
    const stone = (x, y, w, h, top) => {
      const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      gr.addColorStop(0, '#b9b2a4'); gr.addColorStop(0.55, '#8a8376'); gr.addColorStop(1, '#5a554c');
      g.fillStyle = gr; g.fillRect(x - w / 2, y - h, w, h);
      if (top) { g.fillStyle = '#cfc8ba'; g.beginPath(); g.ellipse(x, y - h, w / 2, w / 5, 0, 0, TAU); g.fill(); }
    };
    // plinth
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(bx + 3 * S, by + 2 * S, 26 * S, 10 * S, 0, 0, TAU); g.fill();
    g.fillStyle = '#7d776b'; g.beginPath(); g.ellipse(bx, by, 24 * S, 9 * S, 0, 0, TAU); g.fill();
    g.fillStyle = '#a49d90'; g.beginPath(); g.ellipse(bx, by - 3 * S, 22 * S, 8 * S, 0, 0, TAU); g.fill();
    g.fillStyle = '#8e887b'; g.beginPath(); g.ellipse(bx, by - 6 * S, 15 * S, 5.5 * S, 0, 0, TAU); g.fill();
    g.fillStyle = '#b3ac9f'; g.beginPath(); g.ellipse(bx, by - 8 * S, 13 * S, 4.6 * S, 0, 0, TAU); g.fill();
    // post, fire box, roof and the knob on top
    stone(bx, by - 8 * S, 7 * S, 22 * S, false);
    stone(bx, by - 30 * S, 18 * S, 4 * S, true);
    stone(bx, by - 34 * S, 15 * S, 15 * S, false);
    // the window of the fire box
    g.fillStyle = lit ? '#2a6f9a' : '#1d1a17'; g.fillRect(bx - 4.5 * S, by - 46 * S, 9 * S, 9 * S);
    if (lit) {
      const fg = g.createRadialGradient(bx, by - 41 * S, 0, bx, by - 41 * S, 7 * S);
      fg.addColorStop(0, '#f4ffff'); fg.addColorStop(0.45, '#7fe6ff'); fg.addColorStop(1, 'rgba(60,170,255,0)');
      g.fillStyle = fg; g.fillRect(bx - 4.5 * S, by - 46 * S, 9 * S, 9 * S);
    }
    g.fillStyle = '#4a453d'; g.beginPath(); g.moveTo(bx - 17 * S, by - 49 * S); g.lineTo(bx, by - 60 * S); g.lineTo(bx + 17 * S, by - 49 * S); g.lineTo(bx + 13 * S, by - 47 * S); g.lineTo(bx - 13 * S, by - 47 * S); g.closePath(); g.fill();
    g.fillStyle = '#6e685c'; g.beginPath(); g.moveTo(bx - 17 * S, by - 49 * S); g.lineTo(bx, by - 60 * S); g.lineTo(bx, by - 48 * S); g.closePath(); g.fill();
    g.fillStyle = '#8e887b'; g.beginPath(); g.arc(bx, by - 62 * S, 3 * S, 0, TAU); g.fill();
    // moss
    g.fillStyle = 'rgba(80,110,40,0.55)';
    for (let k = 0; k < 14; k++) { const a = hash2(k, 1, 7) * TAU; g.beginPath(); g.arc(bx + Math.cos(a) * 20 * S, by - 2 * S + Math.sin(a) * 7 * S, (1 + hash2(k, 2, 7) * 1.6) * S, 0, TAU); g.fill(); }
    return sprite(c, bx, by, S, { hit: [-18, -64, 18, 6] });
  }
  D.shrineSprite = function (e) {
    if (!sprites) sprites = { lit: makeShrine(true), dark: makeShrine(false) };
    const W = Game.world && Game.world.quest;
    return W && W.shrines[e.shrine] ? sprites.lit : sprites.dark;
  };
  /* ---------------------------------------------------------------- treasure */
  let tSprites = null;
  /** A wooden chest with iron bands (open: lid thrown back, empty inside); golden chests shine. */
  function makeChest(gold, open) {
    const W = 56, H = 56, S = SS, c = mkCanvas(W * S, H * S), g = c.getContext('2d'), bx = (W / 2) * S, by = (H - 8) * S;
    const wood = gold ? ['#e8c25a', '#b8862a', '#7a5414'] : ['#a86a3a', '#7c4a24', '#4e2c14'], band = gold ? '#fff0b0' : '#3a3a40';
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(bx + 2 * S, by + 1 * S, 21 * S, 8 * S, 0, 0, TAU); g.fill();
    // iso box: left face, right face, top
    const L = [bx - 18 * S, by - 4 * S], R = [bx + 18 * S, by - 4 * S], F = [bx, by + 5 * S], hgt = 14 * S;
    const face = (a, b, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0], b[1] - hgt); g.lineTo(a[0], a[1] - hgt); g.closePath(); g.fill(); };
    face(L, F, wood[1]); face(F, R, wood[2]);
    // bands
    g.strokeStyle = band; g.lineWidth = 2 * S;
    for (const t of [0.22, 0.78]) {
      g.beginPath(); g.moveTo(L[0] + (F[0] - L[0]) * t, L[1] + (F[1] - L[1]) * t); g.lineTo(L[0] + (F[0] - L[0]) * t, L[1] + (F[1] - L[1]) * t - hgt); g.stroke();
      g.beginPath(); g.moveTo(F[0] + (R[0] - F[0]) * t, F[1] + (R[1] - F[1]) * t); g.lineTo(F[0] + (R[0] - F[0]) * t, F[1] + (R[1] - F[1]) * t - hgt); g.stroke();
    }
    const B = [bx, by - 13 * S];
    if (!open) {
      // the lid: a raised top with its own lip
      const lh = 6 * S, up = (p) => [p[0], p[1] - hgt - lh];
      const lip = (a2, b2, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(a2[0], a2[1] - hgt); g.lineTo(b2[0], b2[1] - hgt); g.lineTo(b2[0], b2[1] - hgt - lh); g.lineTo(a2[0], a2[1] - hgt - lh); g.closePath(); g.fill(); };
      lip(L, F, wood[0]); lip(F, R, wood[1]);
      const tl = up(L), tf = up(F), tr = up(R), tb = up(B);
      g.fillStyle = wood[0]; g.beginPath(); g.moveTo(tl[0], tl[1]); g.lineTo(tf[0], tf[1]); g.lineTo(tr[0], tr[1]); g.lineTo(tb[0], tb[1]); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(tl[0], tl[1]); g.lineTo(tf[0], tf[1]); g.lineTo(tb[0], tb[1]); g.closePath(); g.fill();
      g.strokeStyle = band; g.lineWidth = 2 * S;
      for (const t of [0.22, 0.78]) { const p1 = [tl[0] + (tf[0] - tl[0]) * t, tl[1] + (tf[1] - tl[1]) * t], p2 = [tb[0] + (tr[0] - tb[0]) * t, tb[1] + (tr[1] - tb[1]) * t]; g.beginPath(); g.moveTo(p1[0], p1[1] + lh); g.lineTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke(); }
      // lock
      g.fillStyle = gold ? '#fffbe0' : '#c9b26a'; g.fillRect(F[0] - 2.5 * S, F[1] - hgt - 2 * S, 5 * S, 6 * S);
      g.fillStyle = '#2a2018'; g.fillRect(F[0] - 0.8 * S, F[1] - hgt + 0.5 * S, 1.6 * S, 2.4 * S);
    } else {
      // dark inside and a lid tipped back
      g.fillStyle = '#1e140c';
      g.beginPath(); g.moveTo(L[0], L[1] - hgt); g.lineTo(F[0], F[1] - hgt); g.lineTo(R[0], R[1] - hgt); g.lineTo(B[0], B[1] - hgt); g.closePath(); g.fill();
      g.fillStyle = wood[1];
      g.beginPath(); g.moveTo(L[0], L[1] - hgt); g.lineTo(B[0], B[1] - hgt); g.lineTo(B[0] + 2 * S, B[1] - hgt - 16 * S); g.lineTo(L[0] + 2 * S, L[1] - hgt - 16 * S); g.closePath(); g.fill();
      g.fillStyle = wood[0];
      g.beginPath(); g.moveTo(B[0], B[1] - hgt); g.lineTo(R[0], R[1] - hgt); g.lineTo(R[0] + 2 * S, R[1] - hgt - 16 * S); g.lineTo(B[0] + 2 * S, B[1] - hgt - 16 * S); g.closePath(); g.fill();
    }
    return sprite(c, bx, by, S, { hit: [-20, -36, 20, 6] });
  }
  /** A squat stone brazier: cold and grey, or burning with a tall flame (drawn live). */
  function makeTorch() {
    const W = 40, H = 60, S = SS, c = mkCanvas(W * S, H * S), g = c.getContext('2d'), bx = (W / 2) * S, by = (H - 6) * S;
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(bx + 2 * S, by, 13 * S, 5 * S, 0, 0, TAU); g.fill();
    const gr = g.createLinearGradient(bx - 7 * S, 0, bx + 7 * S, 0); gr.addColorStop(0, '#a9a294'); gr.addColorStop(1, '#5a554c');
    g.fillStyle = gr; g.fillRect(bx - 5 * S, by - 24 * S, 10 * S, 24 * S);
    g.fillStyle = '#7d776b'; g.beginPath(); g.ellipse(bx, by, 9 * S, 3.5 * S, 0, 0, TAU); g.fill();
    g.fillStyle = gr; g.beginPath(); g.moveTo(bx - 12 * S, by - 30 * S); g.lineTo(bx + 12 * S, by - 30 * S); g.lineTo(bx + 7 * S, by - 23 * S); g.lineTo(bx - 7 * S, by - 23 * S); g.closePath(); g.fill();
    g.fillStyle = '#cfc8ba'; g.beginPath(); g.ellipse(bx, by - 30 * S, 12 * S, 4 * S, 0, 0, TAU); g.fill();
    g.fillStyle = '#2a2622'; g.beginPath(); g.ellipse(bx, by - 30 * S, 9 * S, 2.8 * S, 0, 0, TAU); g.fill();
    return sprite(c, bx, by, S, { hit: [-13, -40, 13, 5], top: 30 });
  }
  /** Fallen stones and a broken arch: the old ruins where lost things lie. */
  function makeRuin() {
    const W = 110, H = 80, S = SS, c = mkCanvas(W * S, H * S), g = c.getContext('2d'), bx = (W / 2) * S, by = (H - 14) * S;
    const block = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(bx + x * S, by + y * S, w * S, h * S); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(bx + x * S, by + y * S, w * S, 1.5 * S); };
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(bx, by + 4 * S, 46 * S, 14 * S, 0, 0, TAU); g.fill();
    block(-34, -40, 10, 40, '#8d8676'); block(-34, -46, 30, 8, '#9d9686'); block(-10, -24, 9, 24, '#7d776b');
    block(14, -8, 16, 8, '#8d8676'); block(24, -14, 12, 8, '#7d776b'); block(-44, -6, 12, 6, '#7d776b'); block(0, 2, 10, 5, '#9d9686');
    g.fillStyle = 'rgba(70,100,40,0.6)';
    for (let k = 0; k < 18; k++) { const a = hash2(k, 4, 9); g.beginPath(); g.arc(bx + (a * 80 - 40) * S, by + (hash2(k, 5, 9) * 10 - 4) * S, (1.2 + hash2(k, 6, 9) * 2) * S, 0, TAU); g.fill(); }
    return sprite(c, bx, by, S, { hit: [-44, -50, 40, 8] });
  }
  D.sprite = function (e) {
    if (e.type === 'shrine') return D.shrineSprite(e);
    if (!tSprites) tSprites = { chest: makeChest(false, false), chestOpen: makeChest(false, true), gold: makeChest(true, false), goldOpen: makeChest(true, true), torch: makeTorch(), ruin: makeRuin() };
    const W = Game.world && Game.world.quest;
    if (e.type === 'chest') return W && W.opened && W.opened[e.qid] ? tSprites.chestOpen : tSprites.chest;
    if (e.type === 'gold') return W && W.goldOpen && W.goldOpen[e.qid] ? tSprites.goldOpen : tSprites.gold;
    if (e.type === 'torch') return tSprites.torch;
    if (e.type === 'dig') return tSprites.chest;
    return tSprites.ruin;
  };
  const flame = (ctx, x, y, s, t, seed, hot) => {
    const f = 1 + 0.12 * Math.sin(t * 13 + seed) + 0.08 * Math.sin(t * 7.3 + seed * 2);
    const g = ctx.createRadialGradient(x, y - 6 * s, 0, x, y - 6 * s, 22 * s);
    g.addColorStop(0, hot ? 'rgba(255,200,90,0.55)' : 'rgba(255,170,60,0.4)'); g.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 6 * s, 22 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff7a1e'; ctx.beginPath(); ctx.moveTo(x - 7 * s, y); ctx.quadraticCurveTo(x - 6 * s, y - 10 * s * f, x, y - 20 * s * f); ctx.quadraticCurveTo(x + 6 * s, y - 10 * s * f, x + 7 * s, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe07a'; ctx.beginPath(); ctx.moveTo(x - 3.5 * s, y); ctx.quadraticCurveTo(x - 3 * s, y - 6 * s * f, x, y - 12 * s * f); ctx.quadraticCurveTo(x + 3 * s, y - 6 * s * f, x + 3.5 * s, y); ctx.closePath(); ctx.fill();
  };
  D.entity = function (ctx, e, world, time) {
    if (e.type !== 'shrine') { D.treasure(ctx, e, world, time || 0); return; }
    const sp = D.shrineSprite(e), s = sp.s, lit = world.quest.shrines[e.shrine];
    ctx.drawImage(sp.c, e.sx - sp.ax / s, e.sy - sp.ay / s, sp.w / s, sp.h / s);
    const t = time || 0;
    if (lit) {
      const g = ctx.createRadialGradient(e.sx, e.sy - 41, 0, e.sx, e.sy - 41, 26);
      g.addColorStop(0, `rgba(140,230,255,${0.5 + 0.15 * Math.sin(t * 3 + e.shrine)})`); g.addColorStop(1, 'rgba(60,170,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.sx, e.sy - 41, 26, 0, TAU); ctx.fill();
    } else {
      // a faint shimmer so an unlit shrine catches the eye
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 2 + e.shrine);
      ctx.strokeStyle = '#bfefff'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(e.sx, e.sy, 26, 11, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  };

  D.treasure = function (ctx, e, world, t) {
    const W = world.quest, sp = D.sprite(e), s = sp.s;
    if (e.type === 'dig' && !(W.digOpen && W.digOpen[e.qid])) return;   // a dug-up chest only shows once it is found
    ctx.drawImage(sp.c, e.sx - sp.ax / s, e.sy - sp.ay / s, sp.w / s, sp.h / s);
    if (e.type === 'torch') {
      const lit = W.torches && W.torches[e.qid] && W.torches[e.qid][e.q] > world.tick;
      if (lit) flame(ctx, e.sx, e.sy - 31, 1, t, e.id, true);
      else if (!(W.goldOpen && W.goldOpen[e.qid])) {
        ctx.globalAlpha = 0.3 + 0.2 * Math.sin(t * 2 + e.q);
        ctx.strokeStyle = '#ffc070'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(e.sx, e.sy, 16, 7, 0, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    } else if ((e.type === 'gold' && !(W.goldOpen && W.goldOpen[e.qid])) || (e.type === 'chest' && !(W.opened && W.opened[e.qid]))) {
      // closed chests glint now and then
      const k = (t * 0.5 + e.id * 0.37) % 1;
      if (k < 0.12 || e.type === 'gold') {
        const a = e.type === 'gold' ? 0.35 + 0.25 * Math.sin(t * 3 + e.id) : 1 - k / 0.12;
        const g = ctx.createRadialGradient(e.sx, e.sy - 20, 0, e.sx, e.sy - 20, 24);
        g.addColorStop(0, `rgba(255,236,150,${(a * 0.7).toFixed(3)})`); g.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.sx, e.sy - 20, 24, 0, TAU); ctx.fill();
      }
    }
  };
  /* ---------------------------------------------------------------- night */
  const toScreen = (x, y) => [(x - Camera.x) * Camera.zoom + View.w / 2, (y - Camera.y) * Camera.zoom + View.h / 2];
  /** Darkness over the land with holes of light: the ninja, the village windows, lit shrines and burning arts. */
  D.night = function (ctx, world, alpha) {
    const sky = Quest.sky(world), W = world.quest;
    const cv = ctx.canvas, f = 4, w = Math.ceil(cv.width / f), h = Math.ceil(cv.height / f), k = View.dpr / f;
    let tint = null, ta = 0;
    if (sky.tint === 'dusk') { tint = '255,120,40'; ta = 0.16 * (1 - Math.abs(sky.dark - 0.5) * 1.2); }
    else if (sky.tint === 'dawn') { tint = '255,170,140'; ta = 0.14 * (1 - Math.abs(sky.dark - 0.5) * 1.2); }
    if (sky.blood) { tint = '200,20,20'; ta = 0.12; }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (tint && ta > 0.01) { ctx.fillStyle = `rgba(${tint},${ta.toFixed(3)})`; ctx.fillRect(0, 0, cv.width, cv.height); }
    const d = sky.dark;
    if (d > 0.01) {
      if (!dark || dark.width !== w || dark.height !== h) dark = mkCanvas(w, h);
      const g = dark.getContext('2d');
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
      g.fillStyle = sky.blood ? `rgba(40,4,10,${(0.66 * d).toFixed(3)})` : `rgba(8,14,38,${(0.64 * d).toFixed(3)})`;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, a) => {
        const [sx, sy] = toScreen(x, y), X = sx * k, Y = sy * k, R = r * Camera.zoom * k;
        if (X < -R || Y < -R || X > w + R || Y > h + R) return;
        const gr = g.createRadialGradient(X, Y, 0, X, Y, R);
        gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.55, `rgba(0,0,0,${a * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fill();
      };
      const hero = Ninja.hero(world);
      if (hero) hole(hero.sx, hero.sy - 20, 190, 0.92);
      for (const p of Party.partners(world)) if (p.alive && p.down <= 0 && p.sx !== undefined) hole(p.sx, p.sy - 20, 120, 0.8);
      if (W.torches) for (const id in W.torches) {
        const c = world.map.quest.golds[id];
        if (c) W.torches[id].forEach((until, q) => { if (until > world.tick) { const t = c.torches[q]; hole((t.x - t.y) * 32, (t.x + t.y) * 16 - world.map.heightAt(t.x, t.y) * 16 - 30, 110, 0.85); } });
      }
      const x0 = Camera.x - View.w / Camera.zoom, x1 = Camera.x + View.w / Camera.zoom, y0 = Camera.y - View.h / Camera.zoom, y1 = Camera.y + View.h / Camera.zoom;
      for (const b of world.buildings) {
        if (b.dead || b.sx < x0 || b.sx > x1 || b.sy < y0 || b.sy > y1 || b.type === 'farm') continue;
        hole(b.sx, b.sy - 20, b.type === 'townHall' ? 170 : 110, 0.75);
      }
      for (const s of world.map.quest.shrines) if (W.shrines[s.id]) { const sx = (s.x - s.y) * 32, sy = (s.x + s.y) * 16 - world.map.heightAt(s.x, s.y) * 16; if (sx > x0 && sx < x1 && sy > y0 && sy < y1) hole(sx, sy - 40, 120, 0.8); }
      for (const o of world.ninja.sk) {
        if (o.kind !== 'fireball' && o.kind !== 'burn' && o.kind !== 'bolt' && o.kind !== 'chain') continue;
        const sx = (o.x - o.y) * 32, sy = (o.x + o.y) * 16; hole(sx, sy - 10, 120, 0.7);
      }
      for (const L of world.ninja.lairs) { const sx = (L.x - L.y) * 32, sy = (L.x + L.y) * 16 - world.map.heightAt(L.x, L.y) * 16; hole(sx, sy, 70, 0.45); }
      if (typeof Camp !== 'undefined' && Survival.on(world)) for (const c of Camp.lights(world)) { const sx = (c.x - c.y) * 32, sy = (c.x + c.y) * 16 - world.map.heightAt(c.x, c.y) * 16; hole(sx, sy - 14, c.r, 0.92); }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(dark, 0, 0, w * f, h * f);
      if (sky.blood) {
        // the red moon itself, low over the top of the screen
        const mx = cv.width * 0.71, my = cv.height * 0.2, mr = Math.min(cv.width, cv.height) * 0.06;
        const gl = ctx.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 3.4);
        gl.addColorStop(0, `rgba(255,70,40,${0.42 * d})`); gl.addColorStop(0.4, `rgba(200,30,20,${0.16 * d})`); gl.addColorStop(1, 'rgba(160,20,10,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(mx, my, mr * 3.4, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.95 * d;
        ctx.drawImage(D.moon || (D.moon = D.makeMoon()), mx - mr, my - mr, mr * 2, mr * 2);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  };

  /** The Blood Moon: a red disc lit from the upper left, with seas and craters. */
  D.makeMoon = function () {
    const S = 256, c = mkCanvas(S, S), g = c.getContext('2d'), r = S / 2 - 2, rng = mulberry32(77);
    g.save(); g.beginPath(); g.arc(S / 2, S / 2, r, 0, TAU); g.clip();
    let gr = g.createRadialGradient(S * 0.38, S * 0.34, 4, S / 2, S / 2, r);
    gr.addColorStop(0, '#ff9a70'); gr.addColorStop(0.45, '#e0402a'); gr.addColorStop(0.85, '#9a1410'); gr.addColorStop(1, '#4a0404');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    // dark seas
    for (const [x, y, rr] of [[0.36, 0.42, 0.2], [0.6, 0.3, 0.14], [0.58, 0.62, 0.17], [0.3, 0.7, 0.1]]) {
      const sg = g.createRadialGradient(S * x, S * y, 0, S * x, S * y, S * rr);
      sg.addColorStop(0, 'rgba(70,0,0,0.42)'); sg.addColorStop(1, 'rgba(70,0,0,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(S * x, S * y, S * rr, 0, TAU); g.fill();
    }
    // craters: a dark bowl with a bright rim on the far side
    for (let k = 0; k < 26; k++) {
      const a = rng() * TAU, dd = Math.sqrt(rng()) * r * 0.86, x = S / 2 + Math.cos(a) * dd, y = S / 2 + Math.sin(a) * dd, cr = 3 + rng() * rng() * 16;
      g.fillStyle = 'rgba(60,0,0,0.35)'; g.beginPath(); g.arc(x, y, cr, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,170,130,0.35)'; g.lineWidth = Math.max(1, cr * 0.18); g.beginPath(); g.arc(x, y, cr, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
    }
    // the edge falls into shadow
    gr = g.createRadialGradient(S / 2, S / 2, r * 0.7, S / 2, S / 2, r);
    gr.addColorStop(0, 'rgba(30,0,0,0)'); gr.addColorStop(1, 'rgba(30,0,0,0.55)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.restore();
    return c;
  };

  /* ---------------------------------------------------------------- the weather of the lands */
  D.over = function (ctx, world) {
    const W = world.quest, sky = Quest.sky(world), t = Game.visTime, dt = Math.min(0.1, t - (D.lastT || t));
    D.lastT = t;
    for (let L = 0; L < 5; L++) {
      const want = W.land === L ? 1 : 0;
      amb[L] += (want - amb[L]) * Math.min(1, dt * 0.8);
    }
    const cv = ctx.canvas, cw = cv.width, ch = cv.height, s = View.dpr;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    // the swamp: banks of mist drifting by
    if (amb[1] > 0.02) {
      for (let q = 0; q < 7; q++) {
        const x = ((q * 0.37 + t * 0.012 * (1 + q * 0.13)) % 1.4 - 0.2) * cw, y = (0.15 + 0.75 * hash2(q, 3, 5)) * ch, r = (0.22 + 0.12 * hash2(q, 4, 5)) * Math.max(cw, ch);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(214,226,206,${0.22 * amb[1]})`); g.addColorStop(1, 'rgba(214,226,206,0)');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    // the peaks: snow falling
    if (amb[3] > 0.02) {
      if (!flakes) flakes = Array.from({ length: 90 }, (_, q) => ({ x: hash2(q, 1, 9), y: hash2(q, 2, 9), z: 0.4 + hash2(q, 3, 9) * 0.8, ph: hash2(q, 4, 9) * TAU }));
      ctx.fillStyle = '#ffffff';
      for (const f of flakes) {
        f.y += dt * 0.07 * f.z; f.x += dt * 0.01 * Math.sin(t + f.ph);
        if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
        ctx.globalAlpha = (0.5 + 0.5 * f.z) * 0.8 * amb[3];
        ctx.beginPath(); ctx.arc(((f.x % 1) + 1) % 1 * cw, f.y * ch, (1.2 + f.z * 1.8) * s, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // the canyon: dust drifting in the heat; the shadow lands: embers rising; the valley at night: fireflies
    const emb = amb[4], dust = amb[2], fly = amb[0] * (sky.night ? 1 : 0);
    if (emb > 0.02 || dust > 0.02 || fly > 0.02) {
      if (!motes) motes = Array.from({ length: 40 }, (_, q) => ({ x: hash2(q, 5, 9), y: hash2(q, 6, 9), z: 0.5 + hash2(q, 7, 9), ph: hash2(q, 8, 9) * TAU }));
      for (const m of motes) {
        m.y -= dt * 0.03 * m.z * (emb > dust ? 1 : -0.3); m.x += dt * 0.02 * (dust > emb ? 1 : Math.sin(t * 0.7 + m.ph) * 0.4);
        if (m.y < -0.02) m.y = 1.02; if (m.y > 1.02) m.y = -0.02; m.x = ((m.x % 1) + 1) % 1;
        const X = m.x * cw, Y = m.y * ch, r = (1.4 + m.z) * s;
        if (emb > 0.02) { ctx.globalAlpha = emb * (0.5 + 0.5 * Math.sin(t * 3 + m.ph)); ctx.fillStyle = m.z > 1.1 ? '#ff8a3a' : '#c46cff'; ctx.beginPath(); ctx.arc(X, Y, r, 0, TAU); ctx.fill(); }
        if (dust > 0.02) { ctx.globalAlpha = dust * 0.35; ctx.fillStyle = '#f0c49a'; ctx.beginPath(); ctx.arc(X, Y, r * 1.3, 0, TAU); ctx.fill(); }
        if (fly > 0.02 && m.z > 0.9) { ctx.globalAlpha = fly * Math.max(0, Math.sin(t * 2.2 + m.ph * 3)); ctx.fillStyle = '#e8ff8a'; ctx.beginPath(); ctx.arc(X, Y, r * 0.9, 0, TAU); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
    // the shadow lands are always a little dim at the edges
    if (emb > 0.02) {
      const g = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
      g.addColorStop(0, 'rgba(30,10,50,0)'); g.addColorStop(1, `rgba(30,10,50,${0.45 * emb})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
    }
    ctx.restore();
  };
  D.reset = function () { amb.fill(0); D.lastT = 0; };
  return D;
})();
