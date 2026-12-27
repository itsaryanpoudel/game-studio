/* ============================== NINJA SURVIVAL · ARTS ============================== */
/* The 26 ninja arts. Five are on the skill buttons at a time (picked at random when the
   game starts); a long press on a button opens the full list to swap one. Each costs Ki and
   then needs a little time before it can be used again. Monsters can be stunned, frozen,
   slowed, held, burned, knocked back, sent wandering in a daze, or made to chase a decoy;
   the stone giants shrug most of that off quickly. */

Object.assign(CONFIG.units, {
  shade: { name: 'Shadow twin', hp: 160, attack: 16, range: 0, speed: 6.0, armor: { melee: 1, pierce: 1 }, radius: 0.22, reload: 0.5, sight: 7, cls: ['infantry'], noPop: true, d3: 'ninja' },
  kitsune: { name: 'Spirit Fox', hp: 1300, attack: 0, range: 0, speed: 7, armor: { melee: 3, pierce: 4 }, radius: 0.55, reload: 1, sight: 8, cls: [], noPop: true, d3: 'kitsune' },
  decoy: { name: 'Scarecrow', hp: 450, attack: 0, range: 0, speed: 0, armor: { melee: 2, pierce: 4 }, radius: 0.3, reload: 1, sight: 4, cls: [], noPop: true, d3: 'decoy' },
});
Object.assign(UNIT_HIT, { kitsune: [-40, -84, 40, 6], shade: [-12, -50, 12, 4], decoy: [-14, -48, 14, 4] });

const NinjaSkills = (() => {
  const S = {};
  const N_ = (w) => w.ninja;
  const hero = (w) => Ninja.hero(w);
  /** Every monster within r tiles of (x, y). */
  function foes(w, x, y, r, fn) {
    Sim.near(w, x, y, r + 0.8, (v) => {
      if (v.owner !== 1 || v.animal || !v.alive) return;
      if (Math.hypot(v.x - x, v.y - y) - v.radius <= r) fn(v);
    });
  }
  const isBoss = (v) => !!CONFIG.units[v.type].boss || !!v.warden;
  function hit(w, v, dmg, kind = 'magic') { const h = hero(w); if (h) Ninja.hurt(w, h, v, dmg * Ninja.heroMul(h), kind); }
  function give(v, key, t) { v.st = v.st || {}; if (isBoss(v)) t *= key === 'daze' ? 0 : 0.35; if (t > 0) v.st[key] = Math.max(v.st[key] || 0, t); }
  function push(v, dx, dy, d) { if (isBoss(v)) return; v.st = v.st || {}; v.st.kbx = dx * d; v.st.kby = dy * d; v.st.kb = 0.18; }
  /** Where an art aims: the nearest monster in range, or a spot ahead of Ren. */
  function aim(w, u, range) {
    const f = Ninja.nearestFoe(w, u, range);
    if (f) return { x: f.x, y: f.y, foe: f };
    return { x: u.x + Math.cos(u.ang) * range * 0.6, y: u.y + Math.sin(u.ang) * range * 0.6, foe: null };
  }
  /** The spot (on a monster) with the most monsters within r of it. */
  function cluster(w, u, range, r) {
    let best = null, bn = 0;
    const list = [];
    foes(w, u.x, u.y, range, (v) => list.push(v));
    for (const a of list) {
      let n = 0;
      for (const b of list) if (Math.hypot(a.x - b.x, a.y - b.y) <= r) n += isBoss(b) ? 3 : 1;
      if (n > bn) { bn = n; best = a; }
    }
    return best ? { x: best.x, y: best.y, foe: best } : aim(w, u, range);
  }
  function face(u, p) { if (Math.hypot(p.x - u.x, p.y - u.y) > 0.05) u.ang = Math.atan2(p.y - u.y, p.x - u.x); }
  function fx(w, o) { N_(w).fx.push(Object.assign({ t: 0 }, o)); }
  function add(w, o) { N_(w).sk.push(Object.assign({ t: 0, tick: 0 }, o)); return o; }
  function shake(w, k) { if (w === Fog.w) N_(w).shake = Math.max(N_(w).shake, k); }
  function sfx(name) { Sound.play(name); }
  /** Moves Ren along, as far as the ground lets him. */
  function slide(u, dx, dy) {
    const nx = u.x + dx, ny = u.y + dy;
    if (Nav.okAt(nx, ny)) { u.vx += dx; u.vy += dy; return true; }
    return false;
  }
  function nearWater(w, x, y, r) {
    const N = w.map.N;
    for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      if (w.map.terrain[j * N + i] <= T.SHALLOW) return true;
    }
    return false;
  }

  /* ---------------------------------------------------------------- the arts */
  // ki: cost; cd: seconds before it can be used again; dur: how long Ren is busy; at: when it takes effect
  const L = [
    { id: 'blazingSun', name: 'Blazing Sun', group: 'Fire', ki: 25, cd: 6, dur: 0.46, at: 0.3, color: '#ff7a1a',
      desc: 'A great fireball. It bursts on the first monster it meets and leaves the ground burning.',
      fire(w, u) { const p = aim(w, u, 9); face(u, p); add(w, { kind: 'fireball', x: u.x + Math.cos(u.ang) * 0.5, y: u.y + Math.sin(u.ang) * 0.5, dx: Math.cos(u.ang), dy: Math.sin(u.ang), life: 1.1, sp: 9.5 }); sfx('fireball'); } },
    { id: 'shadowTwins', name: 'Shadow Twins', group: 'Shadow', ki: 35, cd: 18, dur: 0.5, at: 0.34, color: '#8a6cff',
      desc: 'Three shadow copies of you step out and fight beside you for 12 seconds.',
      fire(w, u) {
        for (let k = 0; k < 3; k++) {
          const a = u.ang + Math.PI + (k - 1) * 1.2, x = u.x + Math.cos(a) * 1.1, y = u.y + Math.sin(a) * 1.1;
          const p = Nav.okAt(x, y) ? { x, y } : { x: u.x, y: u.y };
          const s = w.addUnit('shade', 0, p.x, p.y, { d3: 'ninja', variant: Ninja.variant(w, 'shade'), ang: u.ang, act: null, combo: k, comboT: 0, runPh: k / 3, life: 12, stance: 'passive' });
          fx(w, { kind: 'smoke', x: p.x, y: p.y, life: 0.5, r: 0.8 });
          s.dir = u.dir;
        }
        sfx('poof');
      } },
    { id: 'dreamMist', name: 'Dream Mist', group: 'Illusion', ki: 40, cd: 22, dur: 0.6, at: 0.38, color: '#ff8fd8',
      desc: 'A sweet pink mist. Monsters caught in it wander in a daze and fight each other.',
      fire(w, u) { const p = cluster(w, u, 6, 2.5); add(w, { kind: 'mist', x: p.x, y: p.y, r: 3.2, life: 6 }); sfx('mist'); } },
    { id: 'spiritColossus', name: 'Spirit Colossus', group: 'Ultimate', ki: 100, cd: 60, dur: 0.8, at: 0.5, color: '#7fb4ff', ult: true,
      desc: 'A giant spirit warrior forms round you for 12 seconds. It takes most blows for you, and its huge sword sweeps wide.',
      fire(w, u) { u.colossus = 12; fx(w, { kind: 'flare', x: u.x, y: u.y, life: 0.8, r: 3, color: '#9fd0ff' }); shake(w, 4); sfx('colossus'); } },
    { id: 'thousandArm', name: 'Thousand-Arm Grove', group: 'Ultimate', ki: 100, cd: 60, dur: 0.8, at: 0.5, color: '#c98a3a', ult: true,
      desc: 'A wooden giant with a ring of carved arms rises from the earth and pounds everything around it for 7 seconds.',
      fire(w, u) { const p = cluster(w, u, 8, 4); add(w, { kind: 'grove', x: p.x, y: p.y, r: 4.6, life: 7.6, next: 0.9, n: 0 }); shake(w, 6); sfx('rumble'); } },
    { id: 'shadowStep', name: 'Shadow Step', group: 'Blade', ki: 15, cd: 4, dur: 0.24, at: 0, color: '#c0d8ff', anim: 'dash', lock: true,
      desc: 'You dash forward in a blur, cutting every monster you pass. Nothing can hit you mid-dash.',
      start(w, u, a) {
        const I = Ninja.input, f = Ninja.nearestFoe(w, u, 6);
        if (f) face(u, f);
        else if (Math.hypot(I.mx, I.my) > 0.12) u.ang = Math.atan2((I.my / 16 - I.mx / 32) / 2, (I.mx / 32 + I.my / 16) / 2);
        a.dist = f ? Math.min(5, Math.hypot(f.x - u.x, f.y - u.y) + 1.2) : 4.5; a.hit = new Set(); a.x0 = u.x; a.y0 = u.y;
        u.safe = Math.max(u.safe, 0.3); sfx('dash');
      },
      step(w, u, a) {
        const s = (a.dist * DT) / a.dur, dx = Math.cos(u.ang) * s, dy = Math.sin(u.ang) * s;
        if (!slide(u, dx, dy)) a.t = a.dur;
        foes(w, u.x, u.y, 0.9, (v) => { if (!a.hit.has(v.id)) { a.hit.add(v.id); hit(w, v, 48, 'melee'); } });
        if (w.tick % 2 === 0) fx(w, { kind: 'after', x: u.x, y: u.y, ang: u.ang, dir: u.dir, life: 0.3 });
      } },
    { id: 'shurikenFan', name: 'Shuriken Fan', group: 'Blade', ki: 15, cd: 3, dur: 0.34, at: 0.2, color: '#d8e0ea', anim: 'throw',
      desc: 'Five throwing stars in a fan. Each one hits the first monster in its way.',
      fire(w, u) { const p = aim(w, u, 7); face(u, p); for (let k = -2; k <= 2; k++) { const a = u.ang + k * 0.2; add(w, { kind: 'star', x: u.x, y: u.y, dx: Math.cos(a), dy: Math.sin(a), life: 0.75, sp: 10, spin: 0 }); } sfx('throw'); } },
    { id: 'bladeStorm', name: 'Blade Storm', group: 'Blade', ki: 30, cd: 10, dur: 2.2, at: 0, color: '#e8f0ff', anim: 'spin', lock: false, move: 0.7,
      desc: 'You spin like a whirlwind of steel for 2 seconds, cutting all round you. You can still move.',
      start(w, u, a) { a.next = 0; sfx('whirl'); },
      step(w, u, a) { if ((a.next -= DT) <= 0) { a.next = 0.22; foes(w, u.x, u.y, 1.9, (v) => { hit(w, v, 20, 'melee'); const d = Math.hypot(v.x - u.x, v.y - u.y) || 1; push(v, (v.x - u.x) / d, (v.y - u.y) / d, 0.15); }); fx(w, { kind: 'ring', x: u.x, y: u.y, life: 0.25, r: 1.9, color: '#e8f4ff' }); } } },
    { id: 'thunderPalm', name: 'Thunder Palm', group: 'Lightning', ki: 25, cd: 7, need: 3.8, dur: 0.42, at: 0.22, color: '#ffe95a', anim: 'cast',
      desc: 'You leap at the nearest monster and strike with a palm full of lightning. It is stunned, and those beside it are hurt too.',
      start(w, u, a) { const f = Ninja.nearestFoe(w, u, 3.8); a.foe = f ? f.id : -1; if (f) face(u, f); },
      step(w, u, a) { const f = w.entities[a.foe]; if (f && f.alive && a.t < a.at) { const d = Math.hypot(f.x - u.x, f.y - u.y) - f.radius - u.radius - 0.3; if (d > 0) { const s = Math.min(d, (4 * DT) / a.at); slide(u, Math.cos(u.ang) * s, Math.sin(u.ang) * s); } } },
      fire(w, u, a) {
        const f = w.entities[a.foe], x = f && f.alive ? f.x : u.x + Math.cos(u.ang) * 0.9, y = f && f.alive ? f.y : u.y + Math.sin(u.ang) * 0.9;
        if (f && f.alive) { hit(w, f, 140); give(f, 'stun', 1.6); }
        foes(w, x, y, 1.3, (v) => { if (v !== f) { hit(w, v, 45); give(v, 'stun', 0.6); } });
        fx(w, { kind: 'bolt', x, y, life: 0.35, r: 1.3 }); shake(w, 3); sfx('thunder');
      } },
    { id: 'chainLightning', name: 'Chain Lightning', group: 'Lightning', ki: 30, cd: 8, need: 7, dur: 0.4, at: 0.24, color: '#9fe8ff',
      desc: 'A bolt leaps from you to the nearest monster, then on to six more, one after another.',
      fire(w, u) {
        let from = { x: u.x, y: u.y }, cur = Ninja.nearestFoe(w, u, 7);
        const done = new Set(), pts = [{ x: u.x, y: u.y }];
        let dmg = 75;
        for (let k = 0; k < 7 && cur; k++) {
          done.add(cur.id); pts.push({ x: cur.x, y: cur.y });
          hit(w, cur, dmg); give(cur, 'stun', 0.35); dmg *= 0.88; from = cur;
          let nx = null, nd = 3.6;
          foes(w, from.x, from.y, 3.6, (v) => { if (done.has(v.id)) return; const d = Math.hypot(v.x - from.x, v.y - from.y); if (d < nd) { nd = d; nx = v; } });
          cur = nx;
        }
        if (pts.length < 2) { const p = aim(w, u, 4); pts.push({ x: p.x, y: p.y }); }
        fx(w, { kind: 'chain', pts, life: 0.4 }); sfx('thunder');
      } },
    { id: 'galeSphere', name: 'Gale Sphere', group: 'Wind', ki: 30, cd: 9, dur: 0.5, at: 0.32, color: '#bdf5e0',
      desc: 'A ball of howling wind rolls forward, dragging monsters along and grinding them, then bursts.',
      fire(w, u) { const p = aim(w, u, 7); face(u, p); add(w, { kind: 'gale', x: u.x + Math.cos(u.ang) * 0.8, y: u.y + Math.sin(u.ang) * 0.8, dx: Math.cos(u.ang), dy: Math.sin(u.ang), sp: 3, life: 2.2, next: 0 }); sfx('wind'); } },
    { id: 'windBlades', name: 'Wind Blades', group: 'Wind', ki: 20, cd: 5, dur: 0.36, at: 0.2, color: '#d5fff2', anim: 'throw',
      desc: 'Three blades of wind fly straight ahead and cut through every monster in a line.',
      fire(w, u) { const p = aim(w, u, 8); face(u, p); for (let k = -1; k <= 1; k++) { const a = u.ang + k * 0.12; add(w, { kind: 'blade', x: u.x, y: u.y, dx: Math.cos(a), dy: Math.sin(a), life: 0.7, sp: 12, hit: new Set(), delay: Math.abs(k) * 0.06 }); } sfx('wind'); } },
    { id: 'waterDragon', name: 'Water Dragon', group: 'Water', ki: 40, cd: 14, dur: 0.62, at: 0.4, color: '#4fb6ff',
      desc: 'A dragon of water surges out in a long line, knocking monsters back and slowing them. Much stronger near a river or lake.',
      fire(w, u) {
        const p = aim(w, u, 9); face(u, p);
        const wet = nearWater(w, u.x, u.y, 4), len = wet ? 10 : 8.5, wid = wet ? 1.9 : 1.3, dmg = wet ? 180 : 110;
        add(w, { kind: 'dragon', x: u.x, y: u.y, dx: Math.cos(u.ang), dy: Math.sin(u.ang), len, wid, dmg, life: 1.1, hit: new Set(), wet });
        sfx('water');
      } },
    { id: 'fallingStar', name: 'Falling Star', group: 'Fire', ki: 45, cd: 16, dur: 0.6, at: 0.4, color: '#ff5a2a',
      desc: 'You call a burning stone down from the sky onto the thickest crowd of monsters.',
      fire(w, u) { const p = cluster(w, u, 9, 2.4); add(w, { kind: 'meteor', x: p.x, y: p.y, life: 1.1, r: 2.5 }); sfx('meteorCall'); } },
    { id: 'explodingTags', name: 'Exploding Tags', group: 'Tools', ki: 20, cd: 8, dur: 0.36, at: 0.2, color: '#ffde6a', anim: 'throw',
      desc: 'Three paper tags land on the ground ahead. Each blows up when a monster steps near it.',
      fire(w, u) {
        for (let k = -1; k <= 1; k++) {
          const a = u.ang + k * 0.7, d = 1.6 + (k === 0 ? 0.8 : 0), x = u.x + Math.cos(a) * d, y = u.y + Math.sin(a) * d;
          if (Nav.okAt(x, y)) add(w, { kind: 'tag', x, y, life: 25, arm: 0.5 });
        }
        sfx('throw');
      } },
    { id: 'icePrison', name: 'Ice Prison', group: 'Ice', ki: 30, cd: 12, need: 7, dur: 0.5, at: 0.3, color: '#bfefff',
      desc: 'Monsters near the target are frozen solid for 3 seconds and take more damage while frozen.',
      fire(w, u) { const p = cluster(w, u, 7, 2.6); foes(w, p.x, p.y, 2.6, (v) => give(v, 'freeze', 3.5)); fx(w, { kind: 'ice', x: p.x, y: p.y, life: 0.9, r: 2.6 }); sfx('ice'); } },
    { id: 'swampPit', name: 'Swamp Pit', group: 'Earth', ki: 25, cd: 12, dur: 0.5, at: 0.3, color: '#7c8a3a',
      desc: 'The ground turns to deep mud for 8 seconds. Monsters wade through it very slowly and get hurt.',
      fire(w, u) { const p = cluster(w, u, 7, 2.6); add(w, { kind: 'swamp', x: p.x, y: p.y, r: 2.8, life: 8, next: 0 }); sfx('mud'); } },
    { id: 'shadowBind', name: 'Shadow Bind', group: 'Shadow', ki: 25, cd: 10, need: 5, dur: 0.5, at: 0.3, color: '#6a4aa8',
      desc: 'Your shadow stretches out and holds up to six nearby monsters in place for 4 seconds.',
      fire(w, u) {
        const list = [];
        foes(w, u.x, u.y, 5, (v) => list.push(v));
        list.sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y));
        const got = list.slice(0, 6);
        for (const v of got) { give(v, 'root', 4); v.st.bind = 4; }
        add(w, { kind: 'bind', x: u.x, y: u.y, ids: got.map((v) => v.id), life: 4 });
        sfx('shadow');
      } },
    { id: 'smokeBomb', name: 'Smoke Bomb', group: 'Tools', ki: 20, cd: 14, dur: 0.3, at: 0.1, color: '#b8b8b8', anim: 'throw',
      desc: 'A burst of smoke. Monsters lose sight of you for 5 seconds, and your next blow from the smoke does double damage.',
      fire(w, u) {
        add(w, { kind: 'smoke', x: u.x, y: u.y, r: 2.6, life: 5 });
        u.hidden = 5; u.ambush = true;
        foes(w, u.x, u.y, 2.8, (v) => { give(v, 'blind', 2); });
        sfx('poof');
      } },
    { id: 'substitution', name: 'Substitution Log', group: 'Tools', ki: 15, cd: 15, dur: 0.3, at: 0.15,
      color: '#a8743a', desc: 'For 8 seconds, the next blow that would hit you hits a log instead, and you reappear a few steps away.',
      fire(w, u) { u.sub = 8; fx(w, { kind: 'flare', x: u.x, y: u.y, life: 0.4, r: 1, color: '#e9c48a' }); sfx('seal'); } },
    { id: 'stoneWall', name: 'Stone Wall', group: 'Earth', ki: 30, cd: 18, dur: 0.55, at: 0.36, color: '#a89c88',
      desc: 'A curved wall of stone bursts up in front of you for 10 seconds. Monsters cannot get through it.',
      fire(w, u) {
        const p = aim(w, u, 6); face(u, p);
        const d = clamp(Math.hypot(p.x - u.x, p.y - u.y) * 0.5, 1.6, 2.6), cx = u.x + Math.cos(u.ang) * d, cy = u.y + Math.sin(u.ang) * d, segs = [];
        for (let k = -3; k <= 3; k++) { const a = u.ang + k * 0.24, x = u.x + Math.cos(a) * (d + Math.abs(k) * 0.05), y = u.y + Math.sin(a) * (d + Math.abs(k) * 0.05); segs.push({ x, y }); }
        foes(w, cx, cy, 1.4, (v) => { hit(w, v, 30); const dd = Math.hypot(v.x - u.x, v.y - u.y) || 1; push(v, (v.x - u.x) / dd, (v.y - u.y) / dd, 0.6); });
        add(w, { kind: 'wall', x: cx, y: cy, segs, life: 10, ang: u.ang }); shake(w, 3); sfx('stone');
      } },
    { id: 'guardianDome', name: 'Guardian Dome', group: 'Light', ki: 40, cd: 25, dur: 0.6, at: 0.38, color: '#ffe08a',
      desc: 'A golden dome for 7 seconds. You and the villagers inside take far less damage, and monsters are pushed out.',
      fire(w, u) { add(w, { kind: 'dome', x: u.x, y: u.y, r: 2.9, life: 7 }); sfx('dome'); } },
    { id: 'healingLotus', name: 'Healing Lotus', group: 'Light', ki: 30, cd: 16, dur: 0.6, at: 0.38, color: '#ff9fc8',
      desc: 'A lotus blooms at your feet: it heals you at once, then heals you and nearby villagers for 6 seconds.',
      fire(w, u) { u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.35); add(w, { kind: 'lotus', x: u.x, y: u.y, r: 3.2, life: 6, next: 0 }); sfx('heal'); } },
    { id: 'scarecrow', name: 'Scarecrow Decoy', group: 'Tools', ki: 20, cd: 16, dur: 0.36, at: 0.2, color: '#d8b060', anim: 'throw',
      desc: 'A straw decoy that every monster nearby wants to tear apart. When its time is up it bursts.',
      fire(w, u) {
        const x0 = u.x + Math.cos(u.ang) * 2, y0 = u.y + Math.sin(u.ang) * 2, p = Nav.okAt(x0, y0) ? { x: x0, y: y0 } : Ninja.spotNear(x0, y0, 3) || { x: u.x, y: u.y };
        const d = w.addUnit('decoy', 0, p.x, p.y, { d3: 'decoy', life: 10, stance: 'passive', dir: 1 });
        d.hp = d.maxHp = 450;
        foes(w, p.x, p.y, 6.5, (v) => { give(v, 'taunt', 10); v.st.tauntId = d.id; v.retT = 0; });
        fx(w, { kind: 'smoke', x: p.x, y: p.y, life: 0.5, r: 0.9 }); sfx('poof');
      } },
    { id: 'summonHawk', name: 'Summon Hawk', group: 'Beast', ki: 25, cd: 18, dur: 0.5, at: 0.32, color: '#c8a070',
      desc: 'A hunting hawk circles you for 15 seconds and dives at monsters, going first for those near villagers.',
      fire(w, u) { add(w, { kind: 'hawk', x: u.x, y: u.y, z: 3, life: 15, next: 1, mode: 'circle', ang: 0, target: -1 }); sfx('hawk'); } },
    { id: 'mindLift', name: 'Mind Lift', group: 'Mind', ki: 35, cd: 14, dur: 0.95, at: 0.16, color: '#2fd4c4', need: 5.5,
      desc: 'With the power of your mind, you lift up to six nearby monsters into the air, hold them there, then hurl them far away. They crash down hard, lie stunned and hurt whatever they land on. Stone giants are only lifted a little.',
      fire(w, u) {
        const list = [];
        foes(w, u.x, u.y, 5.5, (v) => list.push(v));
        list.sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y));
        const items = list.slice(0, 6).map((v) => {
          const boss = isBoss(v);
          v.st = v.st || {};
          v.st.stun = Math.max(v.st.stun || 0, LIFT.hold + LIFT.fly + (boss ? 0 : 0.2));
          v.st.lifted = true; v.order = null; v.vx = v.vy = 0; Paths.cancel(v);
          return { id: v.id, boss };
        });
        add(w, { kind: 'lift', x: u.x, y: u.y, items, life: LIFT.hold + LIFT.fly + 0.15, landed: 0 });
        fx(w, { kind: 'ring', x: u.x, y: u.y, life: 0.45, r: 2.2, color: '#7ff5e8' });
        sfx('mind');
      } },
    { id: 'foxSummon', name: 'Spirit Fox Summoning', group: 'Beast', ki: 45, cd: 20, dur: 0.6, at: 0.36, color: '#ffb84a',
      desc: 'Calls the great nine-tailed spirit fox out of a ring of foxfire. It fights beside you for 90 seconds: it bites, sweeps monsters away with its tails and draws them away from the villagers. Tap Ride to climb on its back: it runs fast, Strike becomes its bite, and this art throws the Fox Orb, a great blast of foxfire. Off its back, use the art again to send it away.',
      cost(w, u) { return u.ride === 'kitsune' ? { ki: 30, cd: 5 } : S.fox(w) ? { ki: 0, cd: 0 } : this; },
      fire(w, u) {
        if (u.ride === 'kitsune') { S.foxOrb(w, u); return; }
        const f = S.fox(w);
        if (f) { S.foxGone(w, f, true); return; }
        let p = null;
        for (const turn of [0, 0.7, -0.7, 1.5, -1.5, Math.PI]) { const x = u.x + Math.cos(u.ang + turn) * 2.2, y = u.y + Math.sin(u.ang + turn) * 2.2; if (Nav.okAt(x, y)) { p = { x, y }; break; } }
        p = p || { x: u.x, y: u.y };
        add(w, { kind: 'foxCircle', x: p.x, y: p.y, life: 1.7, made: false, ang: u.ang });
        sfx('mind');
      } },
  ];
  const LIFT = { hold: 0.85, fly: 0.5, height: 2.3, far: 5.5, dmg: 70, splash: 30 };
  S.list = L;
  S.byId = Object.fromEntries(L.map((s) => [s.id, s]));
  S.push = push;
  /** The art toolkit, for the combo arts (03z) to build on. */
  S.kit = { foes, hit, give, push, fx, add, shake, cluster, aim, face, isBoss, slide };

  /* ---------------------------------------------------------------- using an art */
  /** Tries the art on skill button `slot`. */
  S.cast = function (w, u, slot) {
    const N = N_(w), id = N.slots[slot], def = S.byId[id];
    const no = (why) => { if (typeof NinjaUI !== 'undefined') NinjaUI.deny(slot, why); sfx('denied'); return false; };
    if (!def || u.down > 0) return false;
    if (u.act && u.act.kind !== 'strike') return 'busy';      // still finishing another art or a dash: the tap waits a moment
    const c = def.cost ? def.cost(w, u) : def;
    if ((N.cd[id] || 0) > 0 && c.cd !== 0) return no('cool');
    if (N.ki < c.ki) return no('ki');
    // arts that only work on a monster: nothing happens and no Ki is spent when none is in reach
    if (def.need && !Ninja.nearestFoe(w, u, def.need)) return no('far');
    N.ki -= c.ki; N.cd[id] = c.cd; N.used = (N.used || 0) + 1;
    const a = { kind: 'cast', id, t: 0, dur: def.dur, at: def.at, fired: false, lock: def.lock !== false, move: def.move ?? 0, anim: def.anim || 'cast' };
    u.act = a;
    Sim.setAnim(u, a.anim); u.at = 0;
    if (def.start) def.start(w, u, a);
    if (def.at === 0 && def.fire) { a.fired = true; def.fire(w, u, a); }
    if (typeof NinjaUI !== 'undefined') NinjaUI.cast(slot, def);
    return true;
  };
  S.actStep = function (w, u, a) {
    const def = S.byId[a.id];
    if (!def) { u.act = null; return; }
    if (def.step) def.step(w, u, a);
    if (!a.fired && a.t >= a.at && def.fire) { a.fired = true; def.fire(w, u, a); }
    if (a.t >= a.dur) u.act = null;
  };

  /* ---------------------------------------------------------------- what monsters suffer */
  /** True when the monster cannot do anything of its own this tick. */
  S.status = function (w, u) {
    const s = u.st, def = CONFIG.units[u.type];
    let busy = false, slow = 1;
    for (const k of ['stun', 'freeze', 'root', 'daze', 'blind', 'taunt', 'burn', 'kb', 'bind']) if (s[k] > 0) { s[k] -= DT; if (s[k] <= 0) s[k] = 0; }
    if (s.kb > 0) { u.ox += s.kbx * (DT / 0.18); u.oy += s.kby * (DT / 0.18); }
    if (s.burn > 0 && (s.burnT = (s.burnT || 0) - DT) <= 0) { s.burnT = 0.5; hit(w, u, (s.burnDps || 12) * 0.5); }
    if (s.slowT > 0) { s.slowT -= DT; slow = Math.min(slow, s.slowK || 0.5); }
    if (s.mud > 0) { s.mud -= DT; slow = Math.min(slow, 0.35); }
    u.speed = Stats.unitSpeed(w, 1, u.type) * slow;
    if (s.freeze > 0 || s.stun > 0) {
      busy = true; u.vx = u.vy = 0;
      if (s.freeze > 0) u.at -= DT;      // frozen mid-move
      else if (u.anim !== 'idle') Sim.setAnim(u, 'idle');
      u.striking = -1;
    } else if (s.daze > 0) busy = this.dazed(w, u);
    else if (s.root > 0) {
      const o = u.order, t = o && o.type === 'attack' ? w.entities[o.target] : null;
      if (!t || Combat.dist(u, t) > Combat.reach(u, t, w) + 0.2) { busy = true; u.vx = u.vy = 0; if (u.anim === 'walk') Sim.setAnim(u, 'idle'); }
    }
    if (!busy && s.blind > 0 && u.order && u.order.type === 'attack' && u.order.target === Ninja.hero(w)?.id) { u.order = null; Sim.idle(u); }
    return busy;
  };
  /** In a daze: wanders, and strikes at any other monster close by. */
  S.dazed = function (w, u) {
    const s = u.st, def = CONFIG.units[u.type];
    u.order = null;
    let t = w.entities[s.dazeT];
    if (!t || !t.alive || t.owner !== 1 || Math.hypot(t.x - u.x, t.y - u.y) > 4) {
      t = null; let bd = 4;
      foes(w, u.x, u.y, 4, (v) => { if (v === u) return; const d = Math.hypot(v.x - u.x, v.y - u.y); if (d < bd) { bd = d; t = v; } });
      s.dazeT = t ? t.id : -1;
    }
    if (!t) {
      if ((s.wanderT = (s.wanderT || 0) - DT) <= 0) { s.wanderT = 1.2; s.wa = hash2(u.id, w.tick, 8) * TAU; }
      Sim.steer(u, u.x + Math.cos(s.wa), u.y + Math.sin(s.wa), u.speed * 0.5, true);
      Sim.setAnim(u, 'walk');
      return true;
    }
    const reach = u.radius + t.radius + 0.35, d = Math.hypot(t.x - u.x, t.y - u.y);
    if (d > reach) { Sim.steer(u, t.x, t.y, u.speed * 0.8, false); Sim.setAnim(u, 'walk'); return true; }
    Sim.face(u, t.x, t.y);
    if (u.cool <= 0) { Sim.setAnim(u, 'attack'); u.at = 0; u.cool = def.reload; u.striking = t.id; }
    if (u.striking === t.id && u.at >= 0.32) { u.striking = -1; Sim.damage(w, u, t, Stats.attack(w, u) * 1.5, 'melee'); }
    if (u.anim === 'attack' && u.at > 0.62) Sim.setAnim(u, 'idle');
    return true;
  };
  /** A decoy or a shadow twin can draw a monster away from the villagers. */
  S.forcedTarget = function (w, u) {
    const s = u.st;
    if (s && s.taunt > 0) { const d = w.entities[s.tauntId]; if (d && d.alive) return d; s.taunt = 0; }
    // a shadow twin close by is as tempting as Ren himself
    const def = CONFIG.units[u.type];
    let best = null, bd = def.aggro * 0.8;
    for (const v of w.ninja.shades) { const d = Math.hypot(v.x - u.x, v.y - u.y); if (d < bd) { bd = d; best = v; } }
    return best;
  };
  /** How much of a blow reaches someone of yours (and how much more a frozen monster takes). */
  S.dmgMod = function (w, from, t, amount) {
    if (t.owner === 1 && t.st && t.st.freeze > 0) amount *= 1.3;
    if (t.owner === 1 && from && from.type === 'ninja' && from.ambush) { from.ambush = false; from.hidden = 0; amount *= 2; }
    if (t.owner === 0) for (const o of w.ninja.sk) if (o.kind === 'dome' && Math.hypot(t.x - o.x, t.y - o.y) <= o.r) { amount *= 0.3; break; }
    // claws and slime are slow work on timber and stone: buildings hold out until a ninja comes
    if (t.owner === 0 && CONFIG.buildings[t.type] && from && from.owner === 1) amount *= CONFIG.ninja.buildingDamage;
    return amount;
  };
  /** What is left of a blow aimed at Ren once his arts have done their part. */
  S.shield = function (w, u, from, amount) {
    if (u.sub > 0) {
      u.sub = 0;
      const a = u.ang + Math.PI;
      let p = null;
      for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) { const x = u.x + Math.cos(a + turn) * 3, y = u.y + Math.sin(a + turn) * 3; if (Nav.okAt(x, y)) { p = { x, y }; break; } }
      fx(w, { kind: 'log', x: u.x, y: u.y, life: 2.2 });
      fx(w, { kind: 'smoke', x: u.x, y: u.y, life: 0.6, r: 1 });
      foes(w, u.x, u.y, 1.8, (v) => give(v, 'stun', 1.2));
      if (p) { u.x = u.px = p.x; u.y = u.py = p.y; fx(w, { kind: 'smoke', x: p.x, y: p.y, life: 0.5, r: 0.8 }); }
      u.safe = Math.max(u.safe, 0.5);
      sfx('poof');
      return 0;
    }
    if (u.colossus > 0) amount *= 0.2;
    for (const o of w.ninja.sk) if (o.kind === 'dome' && Math.hypot(u.x - o.x, u.y - o.y) <= o.r) { amount *= 0.3; break; }
    return amount;
  };
  S.heroDown = function (w, u) {
    if (u.ride === 'kitsune') S.dismount(w, u); u.colossus = 0; u.sub = 0; u.hidden = 0; u.ambush = false; };

  /* ---------------------------------------------------------------- every tick */
  S.step = function (w) {
    const N = N_(w);
    if (!N.sk) N.sk = [];
    if (!N.shades) N.shades = [];
    N.shades.length = 0;
    const h = hero(w);
    if (h) {
      for (const k of ['colossus', 'sub', 'hidden']) if (h[k] > 0) h[k] = Math.max(0, h[k] - DT);
      if (!h.hidden) h.ambush = false;
    }
    for (const u of w.units) {
      if (u.owner !== 0 || !u.alive) continue;
      if (u.type === 'kitsune') { if (!u.carried) N.shades.push(u); if ((u.life -= DT) <= 0) S.foxGone(w, u, false); continue; }
      if (u.type === 'shade' || u.type === 'decoy') {
        if (u.type === 'shade') N.shades.push(u);
        if ((u.life -= DT) <= 0) S.expire(w, u);
      }
    }
    for (let q = N.sk.length - 1; q >= 0; q--) {
      const o = N.sk[q];
      o.t += DT; o.px = o.x; o.py = o.y;
      const f = UPD[o.kind];
      if (f) f(w, o, h);
      if (o.t >= o.life || o.done) { if (END[o.kind] && !o.ended) { o.ended = true; END[o.kind](w, o, h); } N.sk.splice(q, 1); }
    }
  };
  /** A shadow twin or a decoy's time is up. */
  S.expire = function (w, u) {
    if (u.type === 'decoy') {
      foes(w, u.x, u.y, 1.6, (v) => hit(w, v, 50));
      fx(w, { kind: 'straw', x: u.x, y: u.y, life: 0.9 });
    }
    fx(w, { kind: 'smoke', x: u.x, y: u.y, life: 0.5, r: 0.8 });
    u.dead = true; u.state = 'corpse'; u.timer = 0; u.gone = true;
    Game.dropFromSelection(u.id);
  };
  /** The spirit fox, if it is out. */
  S.fox = function (w) { const f = w.entities[w.ninja.foxId]; return f && f.type === 'kitsune' && f.alive && !f.gone ? f : null; };
  /** The fox goes back where it came from: smoke, foxfire and falling leaves. */
  S.foxGone = function (w, f, chosen) {
    const h = hero(w);
    if (h && h.ride === 'kitsune') S.dismount(w, h);
    fx(w, { kind: 'smoke', x: f.x, y: f.y, life: 0.9, r: 1.8 });
    fx(w, { kind: 'ring', x: f.x, y: f.y, life: 0.6, r: 2.4, color: '#ffd27a' });
    fx(w, { kind: 'foxVanish', x: f.x, y: f.y, life: 1.2 });
    f.dead = true; f.state = 'corpse'; f.timer = 0; f.gone = true;
    Game.dropFromSelection(f.id);
    w.ninja.foxId = -1;
    w.ninja.cd.foxSummon = chosen ? 3 : 15;
    sfx('poof');
  };
  /** The spirit fox: bites the monsters nearest Ren, sweeps crowds away with its tails, and follows him. */
  /** Ren climbs onto the fox's back, or gets down beside it. */
  S.toggleRide = function (w, h) {
    if (h.ride === 'kitsune') { S.dismount(w, h); return; }
    const f = S.fox(w);
    // a sword swing does not stop Ren climbing on (the tap is never lost); an art being cast does
    if (!f || f.rise > 0 || h.down > 0 || (h.act && h.act.kind !== 'strike') || Math.hypot(f.x - h.x, f.y - h.y) > 4) return;
    h.act = null;
    h.ride = 'kitsune'; f.carried = true; f.act = null; f.vx = f.vy = 0;
    h.x = h.px = f.x; h.y = h.py = f.y; h.ang = f.ang;
    fx(w, { kind: 'ring', x: f.x, y: f.y, life: 0.4, r: 1.6, color: '#ffe0a0' }); sfx('poof');
  };
  S.dismount = function (w, h) {
    const f = w.entities[w.ninja.foxId];
    h.ride = null;
    if (!f || f.type !== 'kitsune') return;
    f.carried = false;
    f.x = f.px = h.x; f.y = f.py = h.y; f.ang = h.ang;
    for (const turn of [Math.PI / 2, -Math.PI / 2, Math.PI]) { const x = h.x + Math.cos(h.ang + turn) * 1.4, y = h.y + Math.sin(h.ang + turn) * 1.4; if (Nav.okAt(x, y)) { h.x = h.px = x; h.y = h.py = y; break; } }
  };
  /** A blow at Ren while he rides: the fox takes it. True when dealt with. */
  S.rideHit = function (w, h, from, amount) {
    const f = S.fox(w);
    if (!f) { h.ride = null; return false; }
    const dmg = Math.max(1, amount - 3);
    f.hp -= dmg; f.hurtAt = w.tick; h.hurtAt = w.tick;
    if (w === Fog.w) w.ninja.nums.push({ x: h.x, y: h.y, v: Math.round(dmg), t: 0, hero: true, seed: Math.random() });
    if (f.hp <= 0) { f.hp = 1; S.foxGone(w, f, false); UI.msg('The spirit fox is spent and fades away.', 2600); }
    return true;
  };
  /** The Fox Orb: the fox gathers foxfire in its jaws and hurls it at the thickest crowd. */
  S.foxOrb = function (w, u) {
    const p = cluster(w, u, 11, 3);
    face(u, p);
    const d = Math.max(0.5, Math.hypot(p.x - u.x, p.y - u.y));
    add(w, { kind: 'foxOrb', x: u.x + Math.cos(u.ang) * 1.2, y: u.y + Math.sin(u.ang) * 1.2, dx: Math.cos(u.ang), dy: Math.sin(u.ang), tx: p.x, ty: p.y, left: d, life: 3, sp: 9, boom: -1 });
    shake(w, 4); sfx('orbCharge');
  };
  S.foxThink = function (w, u) {
    const h = hero(w);
    if (u.carried) {
      if (!h || h.ride !== 'kitsune') { u.carried = false; return true; }
      u.x = u.px = h.x; u.y = u.py = h.y; u.ang = h.ang; u.vx = u.vy = 0;
      if (u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.004 * DT);
      return true;
    }
    if (u.rise > 0) { u.rise -= DT; u.vx = u.vy = 0; return true; }
    if (u.sweepT > 0) u.sweepT -= DT;
    const a = u.act;
    if (a) {
      a.t += DT;
      if (!a.hit && a.t >= 0.26) {
        a.hit = true;
        const ca = Math.cos(u.ang), sa = Math.sin(u.ang);
        foes(w, u.x + ca * 0.9, u.y + sa * 0.9, 1.2, (v) => { hit(w, v, 60, 'melee'); const d = Math.hypot(v.x - u.x, v.y - u.y) || 1; push(v, (v.x - u.x) / d, (v.y - u.y) / d, 0.45); });
        shake(w, 2); Game.sfx('sword', u);
      }
      if (a.t >= 0.55) u.act = null;
      return true;
    }
    const cx = h && h.alive ? h.x : u.x, cy = h && h.alive ? h.y : u.y;
    let t = null, bd = 1e9, near = 0;
    foes(w, cx, cy, 8, (v) => { const d = Math.hypot(v.x - u.x, v.y - u.y); if (d < 2.4) near++; if (d < bd) { bd = d; t = v; } });
    if (near >= 3 && !(u.sweepT > 0)) {
      u.sweepT = 7;
      foes(w, u.x, u.y, 2.6, (v) => { hit(w, v, 45); const d = Math.hypot(v.x - u.x, v.y - u.y) || 1; push(v, (v.x - u.x) / d, (v.y - u.y) / d, 1.1); give(v, 'stun', 0.8); });
      fx(w, { kind: 'ring', x: u.x, y: u.y, life: 0.45, r: 2.6, color: '#ffe0a0' }); shake(w, 4); sfx('rumble');
    }
    const run = (x, y, sp) => { Sim.steer(u, x, y, sp, false); u.ang = Math.atan2(y - u.y, x - u.x); u.runPh = (u.runPh + (sp * DT) / 3.2) % 1; Sim.setAnim(u, 'run'); };
    if (t) {
      if (bd <= u.radius + t.radius + 0.9) { u.ang = Math.atan2(t.y - u.y, t.x - u.x); u.act = { kind: 'bite', t: 0, hit: false }; Sim.setAnim(u, 'attack'); }
      else run(t.x, t.y, 5);
    } else if (h && h.alive && Math.hypot(h.x - u.x, h.y - u.y) > 2.6) run(h.x, h.y, Math.hypot(h.x - u.x, h.y - u.y) > 6 ? 7.5 : 4.5);
    else Sim.setAnim(u, 'idle');
    u.dir = ((Math.round(u.ang / (Math.PI / 4)) % 8) + 8) % 8;
    return true;
  };
  /** A shadow twin: runs to the nearest monster near Ren and cuts at it. */
  S.shadeThink = function (w, u) {
    const C = CONFIG.ninja, h = hero(w);
    if (u.comboT > 0) u.comboT -= DT;
    const a = u.act;
    if (a) {
      a.t += DT;
      if (!a.hit && a.t >= a.dur * 0.45) {
        a.hit = true;
        const ca = Math.cos(u.ang), sa = Math.sin(u.ang);
        foes(w, u.x, u.y, 1.4, (v) => { const dx = v.x - u.x, dy = v.y - u.y, d = Math.hypot(dx, dy) || 1; if ((dx * ca + dy * sa) / d > -0.1) Ninja.hurt(w, u, v, 18, 'melee'); });
        w.ninja.fx.push({ kind: 'slash', x: u.x, y: u.y, ang: u.ang, n: a.anim, t: 0, life: 0.2, r: 1.3, shade: true });
      }
      if (a.t >= a.dur) { u.act = null; u.comboT = 0.4; }
      return true;
    }
    const cx = h && h.alive ? h.x : u.x, cy = h && h.alive ? h.y : u.y;
    let t = null, bd = 1e9;
    foes(w, cx, cy, 7, (v) => { const d = Math.hypot(v.x - u.x, v.y - u.y); if (d < bd) { bd = d; t = v; } });
    if (t) {
      const reach = u.radius + t.radius + 0.6;
      if (bd <= reach) {
        u.ang = Math.atan2(t.y - u.y, t.x - u.x);
        const n = u.comboT > 0 ? (u.combo + 1) % 3 : 0;
        u.combo = n; u.act = { kind: 'strike', n, t: 0, dur: C.combo[n].dur * 1.15, hit: false, anim: C.combo[n].anim };
        Sim.setAnim(u, u.act.anim);
      } else {
        Sim.steer(u, t.x, t.y, 3.0, false);
        u.ang = Math.atan2(t.y - u.y, t.x - u.x); u.runPh = (u.runPh + (3 * DT) / 1.3) % 1; Sim.setAnim(u, 'run');
      }
    } else if (h && h.alive && Math.hypot(h.x - u.x, h.y - u.y) > 1.6) {
      Sim.steer(u, h.x, h.y, 3.0, false);
      u.ang = Math.atan2(h.y - u.y, h.x - u.x); u.runPh = (u.runPh + (3 * DT) / 1.3) % 1; Sim.setAnim(u, 'run');
    } else Sim.setAnim(u, 'idle');
    u.dir = ((Math.round(u.ang / (Math.PI / 4)) % 8) + 8) % 8;
    return true;
  };

  /* ---------------------------------------------------------------- arts that last a while */
  const UPD = {
    foxOrb(w, o) {
      if (o.boom >= 0) { o.boom += DT; if (o.boom > 0.7) o.done = true; o.x = o.bx; o.y = o.by; return; }
      const s = o.sp * DT; o.x += o.dx * s; o.y += o.dy * s; o.left -= s;
      shake(w, 2 + Math.min(3, o.t * 5));      // the ground trembles as the orb flies
      let hitOne = o.left <= 0 || (!Nav.okAt(o.x, o.y) && w.map.heightAt(o.x, o.y) > 3);
      if (!hitOne) foes(w, o.x, o.y, 0.5, () => { hitOne = true; });
      if (!hitOne && o.t < 2.5) return;
      o.boom = 0; o.bx = o.x; o.by = o.y; o.life = o.t + 0.75;
      foes(w, o.x, o.y, 3.2, (v) => {
        const d = Math.hypot(v.x - o.x, v.y - o.y) || 1;
        hit(w, v, 170 * (1 - Math.min(0.5, d / 6.4)));
        push(v, (v.x - o.x) / d, (v.y - o.y) / d, 1.4); give(v, 'stun', 1.2);
      });
      fx(w, { kind: 'quake', x: o.x, y: o.y, life: 0.8, r: 3.2 });
      fx(w, { kind: 'ring', x: o.x, y: o.y, life: 0.6, r: 3.4, color: '#ffcf6a' });
      fx(w, { kind: 'smoke', x: o.x, y: o.y, life: 1.0, r: 2.2 });
      shake(w, 12); if (w === Fog.w) w.ninja.quake = { t: 2.2, max: 2.2, k: 9 }; sfx('orbBoom');
    },
    foxCircle(w, o) {
      if (o.made || o.t < 0.8) return;
      o.made = true;
      const f = w.addUnit('kitsune', 0, o.x, o.y, { d3: 'kitsune', variant: 'white', ang: o.ang, act: null, runPh: 0, life: 90, rise: 0.9, stance: 'passive' });
      f.dir = ((Math.round(o.ang / (Math.PI / 4)) % 8) + 8) % 8;
      w.ninja.foxId = f.id;
      fx(w, { kind: 'smoke', x: o.x, y: o.y, life: 0.8, r: 1.9 });
      fx(w, { kind: 'ring', x: o.x, y: o.y, life: 0.5, r: 2.8, color: '#ffcf6a' });
      shake(w, 6); sfx('rumble'); sfx('poof');
    },
    fireball(w, o) {
      const s = o.sp * DT; o.x += o.dx * s; o.y += o.dy * s;
      let boom = !Nav.okAt(o.x, o.y) && w.map.heightAt(o.x, o.y) > 3;
      if (!boom) foes(w, o.x, o.y, 0.35, () => { boom = true; });
      if (boom) o.done = true;
    },
    star(w, o) {
      const s = o.sp * DT; o.x += o.dx * s; o.y += o.dy * s; o.spin += DT * 30;
      let got = null;
      foes(w, o.x, o.y, 0.3, (v) => { if (!got) got = v; });
      if (got) { hit(w, got, 30, 'pierce'); o.done = true; o.quiet = true; }
    },
    blade(w, o) {
      if (o.delay > 0) { o.delay -= DT; o.t -= DT; return; }
      const s = o.sp * DT; o.x += o.dx * s; o.y += o.dy * s;
      foes(w, o.x, o.y, 0.55, (v) => { if (o.hit.has(v.id)) return; o.hit.add(v.id); hit(w, v, 42); push(v, o.dx, o.dy, 0.35); });
    },
    gale(w, o) {
      const s = o.sp * DT; o.x += o.dx * s; o.y += o.dy * s;
      foes(w, o.x, o.y, 1.6, (v) => { if (!isBoss(v)) { v.ox += (o.x - v.x) * 0.12 + o.dx * s; v.oy += (o.y - v.y) * 0.12 + o.dy * s; } });
      if ((o.next -= DT) <= 0) { o.next = 0.2; foes(w, o.x, o.y, 1.1, (v) => hit(w, v, 14)); }
      if (!Nav.okAt(o.x, o.y) && w.map.heightAt(o.x, o.y) > 3) o.done = true;
    },
    dragon(w, o) {
      const head = Math.min(1, o.t / 0.55) * o.len;
      foes(w, o.x + o.dx * head * 0.5, o.y + o.dy * head * 0.5, head * 0.5 + o.wid, (v) => {
        if (o.hit.has(v.id)) return;
        const rx = v.x - o.x, ry = v.y - o.y, along = rx * o.dx + ry * o.dy, across = Math.abs(rx * -o.dy + ry * o.dx);
        if (along < 0 || along > head || across > o.wid * 0.5 + v.radius) return;
        o.hit.add(v.id); hit(w, v, o.dmg); push(v, o.dx, o.dy, 1.0); give(v, 'slowT', 3); v.st.slowK = 0.5;
      });
    },
    meteor(w, o) {
      if (o.t >= 0.95 && !o.hit) {
        o.hit = true;
        foes(w, o.x, o.y, o.r, (v) => { hit(w, v, 220); give(v, 'stun', 1); const d = Math.hypot(v.x - o.x, v.y - o.y) || 1; push(v, (v.x - o.x) / d, (v.y - o.y) / d, 0.6); });
        add(w, { kind: 'burn', x: o.x, y: o.y, r: 1.9, life: 3.5 });
        fx(w, { kind: 'boom', x: o.x, y: o.y, life: 0.7, r: o.r }); shake(w, 8); sfx('explode');
      }
    },
    burn(w, o) { if (w.tick % 4 === 0) foes(w, o.x, o.y, o.r, (v) => { give(v, 'burn', 1.2); v.st.burnDps = 14; }); },
    tag(w, o) {
      if (o.arm > 0) { o.arm -= DT; return; }
      let near = false;
      foes(w, o.x, o.y, 0.9, () => { near = true; });
      if (near) o.done = true;
    },
    swamp(w, o) {
      foes(w, o.x, o.y, o.r, (v) => { v.st = v.st || {}; v.st.mud = 0.3; });
      if ((o.next -= DT) <= 0) { o.next = 0.5; foes(w, o.x, o.y, o.r, (v) => hit(w, v, 4)); }
    },
    mist(w, o) {
      if (o.t < 0.5 || w.tick % 5) return;
      foes(w, o.x, o.y, o.r, (v) => give(v, 'daze', 7));
    },
    bind(w, o) {
      if (w.tick % 10 === 0) for (const id of o.ids) { const v = w.entities[id]; if (v && v.alive && v.st && v.st.root > 0) hit(w, v, 5); }
    },
    smoke(w, o, h) {
      if (w.tick % 5 === 0) foes(w, o.x, o.y, o.r, (v) => { give(v, 'blind', 0.6); });
      if (h && h.alive && Math.hypot(h.x - o.x, h.y - o.y) < o.r) h.hidden = Math.max(h.hidden || 0, 0.3);
    },
    wall(w, o) {
      if (o.t > o.life - 0.4) return;
      // nothing gets through the stones
      foes(w, o.x, o.y, 4, (v) => {
        for (const s of o.segs) {
          const dx = v.x - s.x, dy = v.y - s.y, d = Math.hypot(dx, dy), R = 0.42 + v.radius;
          if (d < R && d > 1e-4) { const k = (R - d) / d; v.ox += dx * k; v.oy += dy * k; }
        }
      });
    },
    dome(w, o) {
      foes(w, o.x, o.y, o.r + 0.4, (v) => {
        if (isBoss(v)) return;
        const dx = v.x - o.x, dy = v.y - o.y, d = Math.hypot(dx, dy) || 1, R = o.r + v.radius;
        if (d < R) { v.ox += (dx / d) * Math.min(0.12, R - d); v.oy += (dy / d) * Math.min(0.12, R - d); }
      });
    },
    lotus(w, o, h) {
      if ((o.next -= DT) > 0) return;
      o.next = 0.5;
      if (h && h.alive && Math.hypot(h.x - o.x, h.y - o.y) <= o.r) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.02);
      for (const v of w.ninja.vills) if (Math.hypot(v.x - o.x, v.y - o.y) <= o.r) v.hp = Math.min(v.maxHp, v.hp + 5);
      for (const id of w.ninja.party || []) { const p = w.entities[id]; if (p && p.alive && p.down <= 0 && Math.hypot(p.x - o.x, p.y - o.y) <= o.r) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.02); }
    },
    grove(w, o) {
      if (o.t < 0.8 || o.t > o.life - 0.6) return;
      if ((o.next -= DT) > 0) return;
      o.next = 0.14;
      // a hand comes down where a monster is, or anywhere in the ring
      const list = [];
      foes(w, o.x, o.y, o.r, (v) => list.push(v));
      const k = o.n++, r = hash2(k, w.tick, 3), pick = list.length && r < 0.75 ? list[Math.floor(hash2(k, w.tick, 4) * list.length)] : null;
      const a = hash2(k, 9, w.tick) * TAU, d = Math.sqrt(hash2(k, 10, w.tick)) * o.r;
      const x = pick ? pick.x + (hash2(k, 11, 1) - 0.5) * 0.6 : o.x + Math.cos(a) * d, y = pick ? pick.y + (hash2(k, 12, 1) - 0.5) * 0.6 : o.y + Math.sin(a) * d;
      add(w, { kind: 'palm', x, y, life: 0.62, at: 0.34, rot: hash2(k, 13, 2) * TAU, gx: o.x, gy: o.y });
    },
    palm(w, o) {
      if (o.t >= o.at && !o.hit) {
        o.hit = true;
        foes(w, o.x, o.y, 1.05, (v) => { hit(w, v, 70); give(v, 'stun', 0.8); });
        fx(w, { kind: 'dust', x: o.x, y: o.y, life: 0.5, r: 1.1 });
        if (w.tick % 3 === 0) shake(w, 2.5);
        if (w.tick % 2 === 0) sfx('pound');
      }
    },
    /** Mind Lift: the monsters rise and hang in the air, then fly away in an arc and crash down. */
    lift(w, o, h) {
      for (const it of o.items) {
        const v = w.entities[it.id];
        if (!v) continue;
        v.st = v.st || {};
        if (!v.alive) { v.st.lh = Math.max(0, (v.st.lh || 0) - DT * 6); continue; }
        if (it.landed) continue;
        if (o.t < LIFT.hold) {
          const k = Math.min(1, o.t / 0.45);
          v.st.lh = (it.boss ? 0.45 : LIFT.height) * (1 - (1 - k) * (1 - k)) + Math.sin(o.t * 9 + it.id) * 0.05;
          v.vx = v.vy = 0;
          continue;
        }
        if (!it.fly) {
          // straight away from Ren, as far as open ground goes
          let dx = v.x - o.x, dy = v.y - o.y;
          const l = Math.hypot(dx, dy);
          if (l < 0.2) { dx = Math.cos(h ? h.ang : 0); dy = Math.sin(h ? h.ang : 0); } else { dx /= l; dy /= l; }
          let ex = v.x, ey = v.y;
          for (let d = 0.5; d <= (it.boss ? 1.5 : LIFT.far); d += 0.5) { const x = v.x + dx * d, y = v.y + dy * d; if (!Nav.okAt(x, y)) break; ex = x; ey = y; }
          it.fly = { x0: v.x, y0: v.y, x1: ex, y1: ey, h0: v.st.lh || 0 };
          if (o.landed === 0 && it === o.items[0]) sfx('wind');
        }
        const F = it.fly, f = Math.min(1, (o.t - LIFT.hold) / LIFT.fly);
        v.x = F.x0 + (F.x1 - F.x0) * f; v.y = F.y0 + (F.y1 - F.y0) * f; v.vx = v.vy = 0;
        v.st.lh = F.h0 * (1 - f) * (1 - f) + Math.sin(f * Math.PI) * (it.boss ? 0.5 : 1.4);
        if (f >= 1) {
          it.landed = true; v.st.lh = 0; v.st.lifted = false; o.landed++;
          hit(w, v, it.boss ? LIFT.dmg * 0.6 : LIFT.dmg, 'melee');
          if (!it.boss) v.st.stun = Math.max(v.st.stun || 0, 1.3);
          foes(w, v.x, v.y, 1.1, (z) => { if (z === v) return; hit(w, z, LIFT.splash, 'melee'); const d = Math.hypot(z.x - v.x, z.y - v.y) || 1; push(z, (z.x - v.x) / d, (z.y - v.y) / d, 0.35); });
          fx(w, { kind: 'dust', x: v.x, y: v.y, life: 0.6, r: it.boss ? 1.6 : 1.1 });
          if (o.landed === 1) { shake(w, 3); sfx('pound'); }
        }
      }
    },
    hawk(w, o, h) {
      if (!h) { o.done = true; return; }
      const cx = h.alive ? h.x : o.x, cy = h.alive ? h.y : o.y;
      if (o.mode === 'circle') {
        o.ang += DT * 2.2;
        o.x += (cx + Math.cos(o.ang) * 1.6 - o.x) * 0.18; o.y += (cy + Math.sin(o.ang) * 1.6 - o.y) * 0.18; o.z += (3 - o.z) * 0.2;
        if ((o.next -= DT) <= 0) {
          // first those threatening villagers, then anything near Ren
          let t = null, bd = 1e9;
          foes(w, cx, cy, 7, (v) => {
            let d = Math.hypot(v.x - cx, v.y - cy);
            for (const p of w.ninja.vills) if (Math.hypot(p.x - v.x, p.y - v.y) < 2.5) { d -= 4; break; }
            if (d < bd) { bd = d; t = v; }
          });
          if (t) { o.mode = 'dive'; o.target = t.id; o.next = 1.1; sfx('hawk'); } else o.next = 0.4;
        }
      } else {
        const t = w.entities[o.target];
        if (!t || !t.alive) { o.mode = 'circle'; return; }
        const dx = t.x - o.x, dy = t.y - o.y, d = Math.hypot(dx, dy), s = 11 * DT;
        o.z = Math.max(0.3, o.z - DT * 9);
        o.ang = Math.atan2(dy, dx);
        if (d <= s + 0.2) { hit(w, t, 48, 'pierce'); fx(w, { kind: 'feathers', x: t.x, y: t.y, life: 0.6 }); o.mode = 'circle'; o.ang = Math.atan2(o.y - cy, o.x - cx); }
        else { o.x += (dx / d) * s; o.y += (dy / d) * s; }
      }
    },
  };
  const END = {
    lift(w, o) { for (const it of o.items) { const v = w.entities[it.id]; if (v && v.st) { v.st.lh = 0; v.st.lifted = false; } } },
    fireball(w, o) {
      foes(w, o.x, o.y, 1.6, (v) => { hit(w, v, 90); give(v, 'burn', 2); v.st.burnDps = 12; });
      add(w, { kind: 'burn', x: o.x, y: o.y, r: 1.3, life: 4 });
      fx(w, { kind: 'boom', x: o.x, y: o.y, life: 0.55, r: 1.6 }); shake(w, 3); sfx('explode');
    },
    tag(w, o) { foes(w, o.x, o.y, 1.6, (v) => { hit(w, v, 90); const d = Math.hypot(v.x - o.x, v.y - o.y) || 1; push(v, (v.x - o.x) / d, (v.y - o.y) / d, 0.5); }); fx(w, { kind: 'boom', x: o.x, y: o.y, life: 0.5, r: 1.6 }); shake(w, 2); sfx('explode'); },
    gale(w, o) { foes(w, o.x, o.y, 1.9, (v) => { hit(w, v, 60); const d = Math.hypot(v.x - o.x, v.y - o.y) || 1; push(v, (v.x - o.x) / d, (v.y - o.y) / d, 0.7); }); fx(w, { kind: 'ring', x: o.x, y: o.y, life: 0.4, r: 1.9, color: '#d8fff0' }); sfx('wind'); },
  };
  return S;
})();
