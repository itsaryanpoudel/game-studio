/* ============================== NINJA · COMBO ARTS ============================== */
/* Two arts used one after the other, in the right order and within a few seconds, make a
   secret third art: a fire whirl, a storm tide, a shattering of ice... Fifteen of them wait
   to be found. Each one found is kept in the Combo Book for good (in every mode), and its
   second art's button glows while the first one is still fresh. */

const COMBO_WINDOW = 3.5;      // seconds from the first art to the second
const COMBOS = [
  { id: 'fireWhirl', a: 'blazingSun', b: 'galeSphere', name: 'Fire Whirl', call: ['炎旋風', 'えんせんぷう', 'Ensenpū'], color: '#ff8a2a',
    hint: 'Blazing Sun, then something that sets the flames spinning.',
    desc: 'The flames catch in the wind and become a roaring fire whirl. It wanders after monsters for five seconds, sucking them in and setting them alight.' },
  { id: 'stormTide', a: 'waterDragon', b: 'chainLightning', name: 'Storm Tide', call: ['雷潮', 'らいちょう', 'Raichō'], color: '#6ad8ff',
    hint: 'Water Dragon, then send lightning through the water.',
    desc: 'Lightning runs through the water the dragon left behind. Every monster standing in it is shocked and stunned again and again.' },
  { id: 'iceShatter', a: 'icePrison', b: 'thunderPalm', name: 'Ice Shatter', call: ['氷砕', 'ひょうさい', 'Hyōsai'], color: '#cff4ff',
    hint: 'Ice Prison, then strike what is frozen, hard.',
    desc: 'Every frozen monster near you bursts apart with its ice: a huge blow to each one, and sharp shards fly into the monsters around them.' },
  { id: 'tarBlaze', a: 'swampPit', b: 'blazingSun', name: 'Tar Blaze', call: ['泥炎', 'でいえん', 'Deien'], color: '#ff6a1a',
    hint: 'Swamp Pit, then set the mud alight.',
    desc: 'The swamp catches fire. Monsters stuck in the burning mud keep burning for six seconds.' },
  { id: 'thousandNeedles', a: 'shadowBind', b: 'shurikenFan', name: 'Thousand Needles', call: ['影縫千本', 'かげぬいせんぼん', 'Kagenui Senbon'], color: '#d8dcff',
    hint: 'Shadow Bind, then throw at those your shadow holds.',
    desc: 'A rain of steel needles falls on every monster your shadow is holding, and pins them down a little longer.' },
  { id: 'phantomCut', a: 'smokeBomb', b: 'shadowStep', name: 'Phantom Cut', call: ['霞斬り', 'かすみぎり', 'Kasumigiri'], color: '#e8f0ff',
    hint: 'Smoke Bomb, then dash out of your own smoke.',
    desc: 'You come out of the smoke as a blur: a cut through every monster around you, and each one is stunned.' },
  { id: 'razorGale', a: 'windBlades', b: 'bladeStorm', name: 'Razor Gale', call: ['烈風刃', 'れっぷうじん', 'Reppūjin'], color: '#b8ffe4',
    hint: 'Wind Blades, then spin with your sword.',
    desc: 'Your spinning sword throws out rings of wind blades in every direction, four times.' },
  { id: 'tagCyclone', a: 'galeSphere', b: 'explodingTags', name: 'Tag Cyclone', call: ['爆旋', 'ばくせん', 'Bakusen'], color: '#ffd84a',
    hint: 'Gale Sphere, then feed the wind something that explodes.',
    desc: 'The wind whirls a ring of exploding tags around itself. They go off one after another all the way round.' },
  { id: 'rockslide', a: 'stoneWall', b: 'fallingStar', name: 'Rockslide', call: ['岩雪崩', 'いわなだれ', 'Iwanadare'], color: '#c8b48a',
    hint: 'Stone Wall, then bring the sky down on it.',
    desc: 'The star breaks your wall into boulders that roll forward, knocking down every monster in their way.' },
  { id: 'sanctuary', a: 'healingLotus', b: 'guardianDome', name: 'Sanctuary', call: ['聖域', 'せいいき', 'Seiiki'], color: '#ffe38a',
    hint: 'Healing Lotus, then raise a shield of light.',
    desc: 'The dome grows wide and golden for nine seconds. Everyone of yours inside keeps healing, and monsters inside are slowed and burned by the light.' },
  { id: 'skyHammer', a: 'mindLift', b: 'fallingStar', name: 'Sky Hammer', call: ['天槌', 'てんつい', 'Tentsui'], color: '#7ff5e8',
    hint: 'Mind Lift, then call down the sky.',
    desc: 'A giant spirit hammer drops from the clouds onto the crowd. A huge blow, a quake and a long stun.' },
  { id: 'mirrorMaze', a: 'dreamMist', b: 'shadowTwins', name: 'Mirror Maze', call: ['幻鏡', 'げんきょう', 'Genkyō'], color: '#ff9fe0',
    hint: 'Dream Mist, then shadows that hide in the dream.',
    desc: 'Twice as many shadow twins come out of the mist and stay longer, and the monsters in the mist stay dazed for longer.' },
  { id: 'featherStorm', a: 'summonHawk', b: 'windBlades', name: 'Feather Storm', call: ['羽嵐', 'はねあらし', 'Hane Arashi'], color: '#e0c89a',
    hint: 'Summon Hawk, then give your hawk the wind.',
    desc: 'Your hawk beats its wings and razor feathers rain down on the monsters below it.' },
  { id: 'thunderDrum', a: 'thunderPalm', b: 'chainLightning', name: 'Thunder Drums', call: ['雷神太鼓', 'らいじんだいこ', 'Raijin Daiko'], color: '#ffe95a',
    hint: 'Thunder Palm, then more thunder.',
    desc: 'The drums of the thunder spirit circle you. For three seconds, lightning falls on the monsters around you.' },
  { id: 'glacier', a: 'waterDragon', b: 'icePrison', name: 'Glacier', call: ['氷河', 'ひょうが', 'Hyōga'], color: '#aee8ff',
    hint: 'Water Dragon, then freeze its water.',
    desc: 'The dragon\u2019s water freezes into a glacier. Every monster in it is frozen solid, and the ice stays slippery and slow for six seconds.' },
];

const Combos = (() => {
  const C = {};
  const K = () => NinjaSkills.kit;
  C.list = COMBOS;
  C.byId = Object.fromEntries(COMBOS.map((c) => [c.id, c]));
  const PAIR = Object.fromEntries(COMBOS.map((c) => [`${c.a}>${c.b}`, c]));
  C.pair = (a, b) => PAIR[`${a}>${b}`] || null;

  /* ---------------------------------------------------------------- the book (kept in every mode) */
  C.found = function () { const f = Store.get('ninjaCombos', []); return Array.isArray(f) ? f : []; };
  C.has = (id) => C.found().includes(id);
  function remember(id) { const f = C.found(); if (f.includes(id)) return false; f.push(id); Store.set('ninjaCombos', f); return true; }

  /* ---------------------------------------------------------------- helpers */
  function add(w, o) { const N = w.ninja; (N.csk || (N.csk = [])).push(Object.assign({ t: 0, px: o.x, py: o.y }, o)); return o; }
  function cfx(w, o) { const N = w.ninja; (N.cfx || (N.cfx = [])).push(Object.assign({ t: 0 }, o)); }
  /** The newest object an art left in the world (a gale, a dome, a swamp...) near the hero. */
  function newest(w, h, kind, far = 12) {
    const sk = w.ninja.sk || [];
    for (let i = sk.length - 1; i >= 0; i--) { const o = sk[i]; if (o.kind === kind && !o.done && Math.hypot(o.x - h.x, o.y - h.y) < far) return o; }
    return null;
  }
  const list = (w, x, y, r, test) => { const a = []; K().foes(w, x, y, r, (v) => { if (!test || test(v)) a.push(v); }); return a; };
  const away = (v, x, y) => { const d = Math.hypot(v.x - x, v.y - y) || 1; return [(v.x - x) / d, (v.y - y) / d]; };
  const sfx = (n, v) => Sound.play(n, v);
  const st = (v) => v.st || (v.st = {});

  /* ---------------------------------------------------------------- using arts */
  /** An art has just been used by the hero: is it the second half of a combo? */
  C.used = function (w, h, id) {
    const N = w.ninja, L = N.cmb || (N.cmb = { last: null, at: -1e9 });
    const c = L.last ? C.pair(L.last, id) : null;
    const fresh = w.tick - L.at <= COMBO_WINDOW * TPS;
    L.last = id; L.at = w.tick;
    if (c && fresh) C.start(w, h, c);
  };
  /** The combo is made: a shout, a close-up, and (once the second art lands) the combo itself. */
  C.start = function (w, h, c) {
    const N = w.ninja, def = NinjaSkills.byId[c.b];
    const wait = c.id === 'phantomCut' ? 0.28 : (def.at || 0) + 0.06;
    add(w, { kind: 'wait', id: c.id, x: h.x, y: h.y, life: wait });
    N.combos = (N.combos || 0) + 1;
    const isNew = remember(c.id);
    if (typeof ComboUI !== 'undefined') ComboUI.made(w, c, isNew);
    if (isNew && w.quest && typeof Party !== 'undefined' && Party.gainXp) Party.gainXp(w, 80, h);
  };

  /* ---------------------------------------------------------------- what each combo does when it lands */
  const FIRE = {
    fireWhirl(w, h) {
      const g = newest(w, h, 'gale');
      let x = h.x + Math.cos(h.ang) * 1.2, y = h.y + Math.sin(h.ang) * 1.2, dx = Math.cos(h.ang), dy = Math.sin(h.ang);
      if (g) { x = g.x; y = g.y; dx = g.dx; dy = g.dy; g.ended = true; g.done = true; }
      add(w, { kind: 'whirl', x, y, dx, dy, sp: 1.6, r: 1.9, life: 5.5, next: 0 });
      K().fx(w, { kind: 'flare', x, y, life: 0.6, r: 2.2, color: '#ffb050' });
      sfx('fireball'); sfx('wind');
    },
    stormTide(w, h) {
      const d = newest(w, h, 'dragon', 14);
      const p = d ? { x: d.x + d.dx * d.len * 0.5, y: d.y + d.dy * d.len * 0.5 } : K().cluster(w, h, 8, 3);
      const r = 3.4;
      for (const v of list(w, p.x, p.y, r)) { K().hit(w, v, 70); K().give(v, 'stun', 1.4); }
      add(w, { kind: 'tide', x: p.x, y: p.y, r, life: 3.2, next: 0.3, seed: (Math.random() * 999) | 0 });
      K().shake(w, 4); sfx('thunder'); sfx('water');
    },
    iceShatter(w, h) {
      let frozen = list(w, h.x, h.y, 9, (v) => v.st && v.st.freeze > 0);
      if (!frozen.length) { const f = Ninja.nearestFoe(w, h, 5); if (f) frozen = [f]; }
      for (const v of frozen) {
        if (v.st) v.st.freeze = 0;
        K().hit(w, v, K().isBoss(v) ? 120 : 170);
        for (const o of list(w, v.x, v.y, 1.7, (o) => o !== v)) { K().hit(w, o, 45); const [ax, ay] = away(o, v.x, v.y); K().push(o, ax, ay, 0.4); }
        cfx(w, { kind: 'shards', x: v.x, y: v.y, life: 0.8, seed: v.id });
      }
      K().shake(w, 5); sfx('ice'); sfx('stone');
    },
    tarBlaze(w, h) {
      const s = newest(w, h, 'swamp');
      const p = s ? { x: s.x, y: s.y } : K().cluster(w, h, 7, 2.6), r = s ? s.r : 2.6;
      for (const v of list(w, p.x, p.y, r)) K().hit(w, v, 40);
      add(w, { kind: 'tar', x: p.x, y: p.y, r, life: 6, next: 0 });
      sfx('fireball'); sfx('mud');
    },
    thousandNeedles(w, h) {
      let held = list(w, h.x, h.y, 9, (v) => v.st && v.st.bind > 0);
      if (!held.length) held = list(w, h.x, h.y, 6).slice(0, 5);
      for (const v of held) add(w, { kind: 'needles', id: v.id, x: v.x, y: v.y, life: 0.9, next: 0, seed: v.id });
      sfx('whirl');
    },
    phantomCut(w, h) {
      const got = list(w, h.x, h.y, 3.8).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y)).slice(0, 8);
      for (const v of got) { K().hit(w, v, 75, 'melee'); K().give(v, 'stun', 0.9); }
      h.safe = Math.max(h.safe || 0, 0.5);
      cfx(w, { kind: 'cuts', x: h.x, y: h.y, pts: got.map((v) => ({ x: v.x, y: v.y })), life: 0.6, seed: w.tick });
      sfx('dash'); sfx('whirl');
    },
    razorGale(w, h) { add(w, { kind: 'razor', x: h.x, y: h.y, life: 2.05, next: 0, n: 0 }); },
    tagCyclone(w, h) {
      const g = newest(w, h, 'gale');
      const p = g ? { x: g.x, y: g.y } : K().cluster(w, h, 7, 2.5);
      add(w, { kind: 'cyclone', x: p.x, y: p.y, life: 1.5, next: 0.2, n: 0, a0: Math.random() * TAU });
      sfx('wind');
    },
    rockslide(w, h) {
      const wl = newest(w, h, 'wall');
      let segs, ang;
      if (wl) { segs = wl.segs; ang = wl.ang; wl.done = true; }
      else { ang = h.ang; segs = []; for (let k = -2; k <= 2; k++) { const a = ang + k * 0.3; segs.push({ x: h.x + Math.cos(a) * 1.8, y: h.y + Math.sin(a) * 1.8 }); } }
      for (const s of segs) add(w, { kind: 'boulder', x: s.x, y: s.y, dx: Math.cos(ang), dy: Math.sin(ang), sp: 6, life: 1.05, hit: new Set(), spin: Math.random() * TAU });
      K().shake(w, 6); sfx('stone'); sfx('rumble');
    },
    sanctuary(w, h) {
      const dm = newest(w, h, 'dome', 6);
      if (dm) { dm.r = 4.2; dm.life = Math.max(dm.life, dm.t + 9); }
      add(w, { kind: 'sanct', x: dm ? dm.x : h.x, y: dm ? dm.y : h.y, r: 4.2, life: 9, next: 0 });
      h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.15);
      sfx('heal'); sfx('dome');
    },
    skyHammer(w, h) {
      const lf = newest(w, h, 'lift', 9);
      let p = null;
      if (lf && lf.items && lf.items.length) {
        let sx = 0, sy = 0, n = 0;
        for (const it of lf.items) { const v = w.entities[it.id]; if (v && v.alive) { sx += v.x; sy += v.y; n++; } }
        if (n) p = { x: sx / n, y: sy / n };
      }
      if (!p) p = K().cluster(w, h, 9, 3);
      add(w, { kind: 'hammer', x: p.x, y: p.y, life: 1.1, fell: false, r: 3 });
    },
    mirrorMaze(w, h) {
      const m = newest(w, h, 'mist', 14);
      for (const s of w.ninja.shades || []) if (s.type === 'shade') s.life += 6;
      for (let k = 0; k < 3; k++) {
        const a = h.ang + (k - 1) * 1.2, x = h.x + Math.cos(a) * 1.3, y = h.y + Math.sin(a) * 1.3;
        const p = Nav.okAt(x, y) ? { x, y } : { x: h.x, y: h.y };
        const s = w.addUnit('shade', 0, p.x, p.y, { d3: 'ninja', variant: Ninja.variant(w, 'shade'), ang: h.ang, act: null, combo: k, comboT: 0, runPh: (k + 0.5) / 3, life: 16, stance: 'passive' });
        s.dir = h.dir;
        K().fx(w, { kind: 'smoke', x: p.x, y: p.y, life: 0.5, r: 0.8 });
      }
      if (m) { m.life += 4; for (const v of list(w, m.x, m.y, m.r)) K().give(v, 'daze', 3); }
      cfx(w, { kind: 'mirror', x: h.x, y: h.y, life: 0.9 });
      sfx('poof'); sfx('mist');
    },
    featherStorm(w, h) {
      const hk = newest(w, h, 'hawk', 20);
      add(w, { kind: 'feathers', x: hk ? hk.x : h.x, y: hk ? hk.y : h.y, src: hk || null, life: 1.8, next: 0, n: 0 });
      sfx('hawk'); sfx('wind');
    },
    thunderDrum(w, h) { add(w, { kind: 'drum', x: h.x, y: h.y, life: 3.2, next: 0.15, n: 0 }); sfx('thunder'); },
    glacier(w, h) {
      const d = newest(w, h, 'dragon', 14);
      const p = d ? { x: d.x + d.dx * d.len * 0.5, y: d.y + d.dy * d.len * 0.5 } : K().cluster(w, h, 8, 3);
      const r = 4.2;
      for (const v of list(w, p.x, p.y, r)) { K().hit(w, v, 60); K().give(v, 'freeze', 4.5); }
      add(w, { kind: 'glacier', x: p.x, y: p.y, r, life: 6, next: 0, seed: (Math.random() * 999) | 0 });
      K().fx(w, { kind: 'ice', x: p.x, y: p.y, life: 0.9, r });
      K().shake(w, 3); sfx('ice'); sfx('water');
    },
  };
  C.FIRE = FIRE;

  /* ---------------------------------------------------------------- the combos that last a while */
  const UPD = {
    wait(w, o, h) { if (o.t >= o.life && h && h.alive) { o.done = true; const f = FIRE[o.id]; if (f) f(w, h); } },
    whirl(w, o) {
      // drifts after the nearest monster, pulling the crowd in
      const f = Ninja.nearestFoe(w, o, 5);
      if (f) { const a = Math.atan2(o.dy, o.dx), b = Math.atan2(f.y - o.y, f.x - o.x); let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; const na = a + clamp(d, -1.8 * DT, 1.8 * DT); o.dx = Math.cos(na); o.dy = Math.sin(na); }
      const nx = o.x + o.dx * o.sp * DT, ny = o.y + o.dy * o.sp * DT;
      if (Nav.okAt(nx, ny) || w.map.heightAt(nx, ny) <= 3) { o.x = nx; o.y = ny; }
      if ((o.next -= DT) > 0) return;
      o.next = 0.25;
      K().foes(w, o.x, o.y, 3.4, (v) => {
        const d = Math.hypot(v.x - o.x, v.y - o.y);
        if (d > 0.5) K().push(v, (o.x - v.x) / d, (o.y - v.y) / d, 0.22);
        if (d <= o.r) { K().hit(w, v, 22); K().give(v, 'burn', 2); v.st.burnDps = 18; }
      });
    },
    tide(w, o) {
      if ((o.next -= DT) > 0) return;
      o.next = 0.3;
      const got = list(w, o.x, o.y, o.r);
      for (const v of got) { K().hit(w, v, 20); K().give(v, 'stun', 0.45); }
      if (got.length && w.tick % 2 === 0) { const v = got[(w.tick >> 1) % got.length]; K().fx(w, { kind: 'bolt', x: v.x, y: v.y, life: 0.3, r: 0.8 }); }
    },
    tar(w, o) {
      if ((o.next -= DT) > 0) return;
      o.next = 0.3;
      for (const v of list(w, o.x, o.y, o.r)) { K().give(v, 'burn', 2.2); v.st.burnDps = 24; v.st.mud = Math.max(v.st.mud || 0, 0.4); K().hit(w, v, 6); }
    },
    needles(w, o) {
      const v = w.entities[o.id];
      if (!v || !v.alive) { o.done = true; return; }
      o.x = v.x; o.y = v.y;
      if ((o.next -= DT) > 0) return;
      o.next = 0.1;
      K().hit(w, v, 16);
      if (o.t > 0.75) K().give(v, 'root', 1.5);
    },
    razor(w, o, h) {
      if (!h) return;
      o.x = h.x; o.y = h.y;
      if ((o.next -= DT) > 0 || o.n >= 4) return;
      o.next = 0.5; o.n++;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + o.n * 0.39;
        K().add(w, { kind: 'blade', x: h.x, y: h.y, dx: Math.cos(a), dy: Math.sin(a), life: 0.6, sp: 11, hit: new Set(), delay: 0 });
      }
      sfx('wind', 0.7);
    },
    cyclone(w, o) {
      if ((o.next -= DT) > 0 || o.n >= 8) return;
      o.next = 0.12;
      const a = o.a0 + (o.n / 8) * TAU, bx = o.x + Math.cos(a) * 2, by = o.y + Math.sin(a) * 2;
      o.n++;
      for (const v of list(w, bx, by, 1.5)) { K().hit(w, v, 70); const [ax, ay] = away(v, o.x, o.y); K().push(v, ax, ay, 0.35); }
      K().fx(w, { kind: 'boom', x: bx, y: by, life: 0.5, r: 1.2 });
      K().shake(w, 2); sfx('explode', 0.6);
    },
    boulder(w, o) {
      const s = o.sp * DT, nx = o.x + o.dx * s, ny = o.y + o.dy * s;
      if (!Nav.okAt(nx, ny) && w.map.heightAt(nx, ny) > 3) { o.done = true; K().fx(w, { kind: 'dust', x: o.x, y: o.y, life: 0.5, r: 1 }); return; }
      o.x = nx; o.y = ny; o.spin += s * 2.2;
      K().foes(w, o.x, o.y, 0.85, (v) => { if (o.hit.has(v.id)) return; o.hit.add(v.id); K().hit(w, v, 95); K().give(v, 'stun', 0.9); K().push(v, o.dx, o.dy, 0.5); });
      if (w.tick % 3 === 0) K().fx(w, { kind: 'dust', x: o.x, y: o.y, life: 0.4, r: 0.5 });
    },
    sanct(w, o, h) {
      if ((o.next -= DT) > 0) return;
      o.next = 0.5;
      const N = w.ninja, inR = (u) => Math.hypot(u.x - o.x, u.y - o.y) <= o.r;
      if (h && h.alive && inR(h)) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.03);
      for (const id of N.party || []) { const p = w.entities[id]; if (p && p.alive && !(p.down > 0) && inR(p)) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.03); }
      for (const v of N.vills || []) if (inR(v)) v.hp = Math.min(v.maxHp, v.hp + 8);
      for (const v of list(w, o.x, o.y, o.r)) { st(v).slowT = 0.6; v.st.slowK = 0.5; K().hit(w, v, 10); }
    },
    hammer(w, o) {
      if (o.fell || o.t < 0.55) return;
      o.fell = true;
      for (const v of list(w, o.x, o.y, o.r)) { K().hit(w, v, 170); K().give(v, 'stun', 1.6); const [ax, ay] = away(v, o.x, o.y); K().push(v, ax, ay, 0.45); }
      K().fx(w, { kind: 'quake', x: o.x, y: o.y, life: 0.9, r: o.r });
      K().fx(w, { kind: 'dust', x: o.x, y: o.y, life: 0.7, r: 2 });
      K().shake(w, 9); sfx('pound'); sfx('stone');
    },
    feathers(w, o) {
      if (o.src && !o.src.done) { o.x = o.src.x; o.y = o.src.y; }
      if ((o.next -= DT) > 0) return;
      o.next = 0.12;
      const got = list(w, o.x, o.y, 4.2);
      if (!got.length) return;
      const v = got[o.n++ % got.length];
      K().hit(w, v, 34); const [ax, ay] = away(v, o.x, o.y); K().push(v, ax, ay, 0.2);
      K().fx(w, { kind: 'feathers', x: v.x, y: v.y, life: 0.5 });
    },
    drum(w, o, h) {
      if (h) { o.x = h.x; o.y = h.y; }
      if ((o.next -= DT) > 0) return;
      o.next = 0.28; o.n++;
      const got = list(w, o.x, o.y, 6.5);
      let x, y;
      if (got.length) {
        const v = got[Math.floor(hash2(o.n, w.tick, 5) * got.length) % got.length];
        x = v.x; y = v.y;
        K().hit(w, v, 65); K().give(v, 'stun', 0.8);
        for (const q of list(w, x, y, 1.2, (q) => q !== v)) K().hit(w, q, 25);
      } else { const a = hash2(o.n, 3, 9) * TAU, r = 1.5 + hash2(o.n, 4, 9) * 3; x = o.x + Math.cos(a) * r; y = o.y + Math.sin(a) * r; }
      K().fx(w, { kind: 'bolt', x, y, life: 0.35, r: 1.1 });
      K().shake(w, 2); if (o.n % 2) sfx('thunder', 0.7);
    },
    glacier(w, o) {
      if ((o.next -= DT) > 0) return;
      o.next = 0.4;
      for (const v of list(w, o.x, o.y, o.r, (v) => !(v.st && v.st.freeze > 0))) { st(v).slowT = 0.5; v.st.slowK = 0.4; }
    },
  };
  C.UPD = UPD;

  C.step = function (w) {
    const N = w.ninja;
    if (!N) return;
    const h = Ninja.hero(w);
    if (N.csk) for (let q = N.csk.length - 1; q >= 0; q--) {
      const o = N.csk[q];
      o.t += DT; o.px = o.x; o.py = o.y;
      const f = UPD[o.kind];
      if (f) f(w, o, h);
      if (o.t >= o.life || o.done) N.csk.splice(q, 1);
    }
    if (N.cfx) for (let q = N.cfx.length - 1; q >= 0; q--) { const f = N.cfx[q]; f.t += DT; if (f.t >= f.life) N.cfx.splice(q, 1); }
  };

  /* ---------------------------------------------------------------- hooks */
  const cast = NinjaSkills.cast;
  NinjaSkills.cast = function (w, u, slot) {
    const id = w.ninja && w.ninja.slots[slot];
    const r = cast.call(this, w, u, slot);
    if (r === true && w.ninja && u === Ninja.hero(w) && !(id === 'foxSummon' && u.ride === 'kitsune')) C.used(w, u, id);
    return r;
  };
  const step = NinjaSkills.step;
  NinjaSkills.step = function (w) { const r = step.call(this, w); C.step(w); return r; };

  /** The second art of a found combo whose first art is still fresh (for the glowing button). */
  C.ready = function (w) {
    const N = w.ninja, L = N && N.cmb;
    if (!L || !L.last || w.tick - L.at > COMBO_WINDOW * TPS) return null;
    const found = C.found(), out = [];
    for (const c of COMBOS) if (c.a === L.last && found.includes(c.id)) out.push(c);
    return out.length ? out : null;
  };
  return C;
})();
