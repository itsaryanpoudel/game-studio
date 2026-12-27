/* ============================== NINJA QUEST · SURVIVAL: CAMP, TOOLS AND FIRE ============================== */
/* Phase 4. Chop trees (a rhythm game) and gather stones; craft tools that wear out and can be
   repaired; build a camp out in the wild: fire pit, lean-to then hut then cabin, bed, storage box,
   drying rack, smoking rack, garden and beehive. A lit fire warms you, cooks (a timing game),
   boils water, and keeps monsters away at night. Sleeping in a hut or cabin is safe. */

Object.assign(PARTS, {
  driedMeat: ['Dried meat', [18, 20, 6, 0, 0, 4, -4], 0, 'Keeps for ever. Salty: drink after.'],
  smokedMeat: ['Smoked meat', [26, 22, 8, 2, 0, 4, 0], 0, 'Keeps for ever and tastes wonderful.'],
  smokedFish: ['Smoked fish', [22, 18, 6, 2, 2, 6, 0], 0, 'Keeps for ever.'],
  roastYam: ['Roast yam', [26, 0, 0, 24, 0, 4, 0], 2, 'Bitter Yam cooked soft: filling and safe.'],
  honey: ['Honey', [8, 0, 0, 20, 2, 2, 0], 0, 'Never spoils. Lifts the spirit; heals wounds (medicine).'],
});
// material id: name, what it is
const MATS = { wood: ['Wood', 'From chopping trees.'], stone: ['Stone', 'From river banks, rocky and red ground.'], rope: ['Rope', 'Twisted from Hempvine.'], resin: ['Resin', 'From Pitch Pine.'] };
// tools: name, uses before it breaks, what it costs [[item, n]], what it does
const TOOLS = {
  knife: ['Stone knife', 40, [['m_wood', 1], ['m_stone', 2]], 'Butcher properly: skins, furs and more meat.'],
  axe: ['Stone axe', 40, [['m_wood', 2], ['m_stone', 2], ['m_rope', 1]], 'Chop faster: easier rhythm game, more wood.'],
  stick: ['Digging stick', 30, [['m_wood', 1]], 'Easier digging for roots.'],
  spear: ['Spear', 50, [['m_wood', 2], ['m_stone', 1], ['m_rope', 1]], 'Your blows hurt animals much more.'],
  bow: ['Bow', 60, [['m_wood', 2], ['a_sinew', 1]], 'Shoot animals from afar (needs arrows).'],
  arrows: ['Arrows (5)', 5, [['m_wood', 1], ['m_stone', 1], ['a_feathers', 1]], 'Five arrows for the bow.'],
  rod: ['Fishing rod', 40, [['m_wood', 2], ['m_rope', 1], ['p' + PIDX['Iron Thorn'], 1]], 'Easier fishing and bigger catches.'],
  flask: ['Bamboo flask', 0, [['p' + PIDX['Bamboo'], 2]], 'Your gourd carries six drinks instead of three.'],
  torch: ['Torch', 1, [['m_wood', 1], ['m_resin', 1]], 'Lights one night around you, and keeps you warmer.'],
};
// tools last a quarter longer than their listed uses (arrows, torch and flask are counts, not wear)
for (const t of Object.values(TOOLS)) if (t[1] >= 10) t[1] = Math.round(t[1] * 1.25);
// buildings: name, cost, what it does, what it needs first
const CAMP = {
  fire: ['Fire pit', [['m_stone', 4], ['m_wood', 2]], 'Light it with tinder (Flintgrass). Feed it wood. Warms, cooks, boils water, keeps monsters away.'],
  leanto: ['Lean-to', [['m_wood', 5], ['m_rope', 1]], 'A simple shelter: warmer nights, safer sleep.'],
  hut: ['Hut', [['m_wood', 10], ['a_hide', 2], ['m_rope', 2]], 'Upgrades the lean-to. Sleep safely, like in a village.', 'leanto'],
  cabin: ['Cabin', [['m_wood', 18], ['m_stone', 8], ['a_fur', 2]], 'Upgrades the hut. Warm, safe, with a storage box inside.', 'hut'],
  bed: ['Bed', [['m_wood', 3], ['p' + PIDX['Cotton Puff'], 2]], 'Sleep restores you half again as fast.'],
  box: ['Storage box', [['m_wood', 6]], 'Keep materials, parts and kept food here.'],
  dryrack: ['Drying rack', [['m_wood', 4], ['m_rope', 1]], 'Hang raw meat or fish; in half a day it is dried and never rots.'],
  smokerack: ['Smoking rack', [['m_wood', 5], ['m_stone', 3]], 'Next to a lit fire: smoked meat and fish in half a day. Never rots.'],
  garden: ['Garden', [['m_wood', 4]], 'Plant a food plant from your Bag; in two days it gives three.'],
  hive: ['Beehive', [['m_wood', 6], ['p' + PIDX['Honeyreed'], 1]], 'Bees move in and make honey every day (mind the stings).'],
};
const CCFG = { fireWood: 4, woodBurn: 0.25, fireR: 3.2, safeR: 6, chopWait: 1, stoneWait: 8, rackTime: 0.5, gardenTime: 2, honeyDay: 1 };
KIND.CAMP = 32;

const Camp = {
  C(world) { const S = Survival.S(world); return S && (S.camp || (S.camp = { list: [], chopped: {}, tools: {}, box: {}, stoneT: 0, nextId: 1 })); },
  /* ---------------------------------------------------------------- items */
  has(world, key, n) { return (Survival.S(world).bag[key] || 0) >= n; },
  canPay(world, cost) { return cost.every(([k, n]) => this.has(world, k, n)); },
  pay(world, cost) { for (const [k, n] of cost) for (let q = 0; q < n; q++) Forage.take1(world, k); },
  give(world, key, n) { const S = Survival.S(world); S.bag[key] = (S.bag[key] || 0) + n; },
  missing(world, cost) { const S = Survival.S(world); return cost.filter(([k, n]) => (S.bag[k] || 0) < n).map(([k, n]) => `${n - (S.bag[k] || 0)} ${Forage.item(k).name.toLowerCase()}`).join(', '); },
  tool(world, id) { const T = this.C(world).tools; return T[id] > 0; },
  /** A tool is used once: it wears, and may break. */
  wear(world, id, n = 1) {
    const T = this.C(world).tools;
    if (!(T[id] > 0) || !TOOLS[id][1]) return;
    T[id] -= n;
    if (T[id] <= 0) { T[id] = 0; NinjaUI.tip(`Your ${TOOLS[id][0].toLowerCase()} broke. Craft a new one or repair it (Camp).`, 3200); Sound.play('hitWood'); }
    else if (T[id] === 5) NinjaUI.tip(`Your ${TOOLS[id][0].toLowerCase()} is nearly worn out.`, 2200);
  },
  craft(world, id) {
    const T = TOOLS[id], C = this.C(world);
    if (!this.canPay(world, T[2])) return `You need ${this.missing(world, T[2])}.`;
    if (id !== 'arrows' && id !== 'torch' && C.tools[id] > 0 && (!T[1] || C.tools[id] >= T[1])) return `You already have a ${T[0].toLowerCase()}.`;
    this.pay(world, T[2]);
    if (id === 'arrows') C.tools.arrows = (C.tools.arrows || 0) + 5;
    else if (id === 'torch') C.tools.torch = (C.tools.torch || 0) + 1;
    else C.tools[id] = T[1] || 1;
    if (id === 'flask') { const F = Forage.F(world); F.gourd.has = true; }
    Sound.play('build');
    return true;
  },
  /** Repairing costs half the materials (at least one of each). */
  repair(world, id) {
    const T = TOOLS[id], C = this.C(world), cost = T[2].map(([k, n]) => [k, Math.max(1, Math.floor(n / 2))]);
    if (!T[1] || id === 'arrows' || id === 'torch') return 'This cannot be repaired.';
    if ((C.tools[id] || 0) >= T[1]) return 'It is as good as new.';
    if (!this.canPay(world, cost)) return `You need ${this.missing(world, cost)}.`;
    this.pay(world, cost); C.tools[id] = T[1];
    Sound.play('build');
    return true;
  },
  gourdCap(world) { return this.tool(world, 'flask') ? 6 : FCFG.gourd; },

  /* ---------------------------------------------------------------- wood and stone */
  treeNear(world, h) {
    const N = world.map.N, C = this.C(world), t = world.quest.time;
    let best = null, bd = 1.7;
    for (let j = Math.floor(h.y) - 2; j <= Math.floor(h.y) + 2; j++) for (let i = Math.floor(h.x) - 2; i <= Math.floor(h.x) + 2; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const id = world.map.anchor[j * N + i]; if (id < 0) continue;
      const e = world.entities[id]; if (!e || e.kind !== KIND.TREE || e.dead) continue;
      if (C.chopped[id] !== undefined && t - C.chopped[id] < CCFG.chopWait * QCFG.dayLen) continue;
      const d = Math.hypot(e.x - h.x, e.y - h.y); if (d < bd) { bd = d; best = e; }
    }
    return best;
  },
  chop(world, e) {
    const h = Ninja.hero(world);
    if (Quest.foesNear(world, h, 6)) return 'Monsters are too close.';
    const axe = this.tool(world, 'axe');
    SurvivalUI.mini(axe ? 'chopAxe' : 'chop', 'tree', (grade) => {
      if (!grade) { NinjaUI.tip('Your blows glance off. Try again.', 1600); return; }
      this.C(world).chopped[e.id] = world.quest.time;
      const n = grade + 1 + (axe ? 1 : 0);
      this.give(world, 'm_wood', n); if (axe) this.wear(world, 'axe');
      Sound.play('chop'); UI.msg(`+${n} wood`, 1400);
    });
    return true;
  },
  stoneGround(world, h) {
    const N = world.map.N, t = world.map.terrain[Math.floor(h.y) * N + Math.floor(h.x)];
    if (t === T.SAND || t === T.REDROCK || t === T.REDSAND || t === T.ASH || t === T.DIRT || t === T.MUD) return true;
    for (let j = Math.floor(h.y) - 1; j <= Math.floor(h.y) + 1; j++) for (let i = Math.floor(h.x) - 1; i <= Math.floor(h.x) + 1; i++) { const id = world.map.anchor[j * N + i]; if (id >= 0 && world.entities[id] && (world.entities[id].kind === KIND.STONE || world.entities[id].kind === KIND.GOLD)) return true; }
    return false;
  },
  stones(world) {
    const C = this.C(world);
    if (C.stoneT > 0) return `You have picked this ground clean. Wait ${Math.ceil(C.stoneT)} s or move on.`;
    const n = 1 + (Math.random() < 0.75 ? 1 : 0);
    this.give(world, 'm_stone', n); C.stoneT = CCFG.stoneWait;
    Sound.play('mine'); UI.msg(`+${n} stone`, 1400);
    return true;
  },
  twist(world) {
    const id = 'p' + PIDX['Hempvine'];
    if (!this.has(world, id, 2)) return 'Rope needs 2 Hempvine.';
    Forage.take1(world, id); Forage.take1(world, id); this.give(world, 'm_rope', 1); Sound.play('tap');
    return true;
  },
  render(world) {
    const id = 'p' + PIDX['Pitch Pine'];
    if (!this.has(world, id, 1)) return 'Resin comes from Pitch Pine.';
    Forage.take1(world, id); this.give(world, 'm_resin', 2); Sound.play('tap');
    return true;
  },

  /* ---------------------------------------------------------------- building */
  at(world, type, h, r) { return this.C(world).list.find((c) => c.type === type && Math.hypot(c.x - h.x, c.y - h.y) < r); },
  nearest(world, h, r) { let best = null, bd = r; for (const c of this.C(world).list) { const d = Math.hypot(c.x - h.x, c.y - h.y); if (d < bd) { bd = d; best = c; } } return best; },
  build(world, type) {
    const B = CAMP[type], C = this.C(world), h = Ninja.hero(world), W = world.quest;
    if (W.village >= 0) return 'Build your camp out in the wild, not in a village.';
    if (Quest.foesNear(world, h, 8)) return 'Monsters are too close.';
    if (B[3]) {
      const base = this.at(world, B[3], h, 3);
      if (!base) return `Stand by your ${CAMP[B[3]][0].toLowerCase()} to upgrade it.`;
      if (!this.canPay(world, B[1])) return `You need ${this.missing(world, B[1])}.`;
      this.pay(world, B[1]); base.type = type; this.refresh(world);
      Sound.play('built'); NinjaUI.tip(`Your ${CAMP[B[3]][0].toLowerCase()} is now a ${B[0].toLowerCase()}.`, 2600);
      Quest.save(world); return true;
    }
    // set it down just in front of the ninja
    const x = h.x + Math.cos(h.ang || 0) * 1.1, y = h.y + Math.sin(h.ang || 0) * 1.1;
    const p = Nav.okAt(x, y) ? { x, y } : { x: h.x, y: h.y };
    if (C.list.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 1.2)) return 'Too close to something you built. Step aside.';
    if (!this.canPay(world, B[1])) return `You need ${this.missing(world, B[1])}.`;
    this.pay(world, B[1]);
    C.list.push({ id: C.nextId++, type, x: +p.x.toFixed(2), y: +p.y.toFixed(2), wood: 0, lit: false, hang: [], plant: -1, at: 0, honey: 0 });
    this.refresh(world);
    Sound.play('built');
    if (!Survival.S(world).tips.camp) { Survival.S(world).tips.camp = 1; NinjaUI.tip('Your camp has begun. Build a fire pit first: a lit fire keeps monsters away at night.', 4200); }
    Quest.save(world);
    return true;
  },
  /** Camp things as drawable objects. */
  refresh(world) {
    world.campObjs = this.C(world).list.map((c) => {
      const pr = isoProject(c.x, c.y, world.map.heightAt(c.x, c.y));
      return { kind: KIND.CAMP, c, x: c.x, y: c.y, sx: pr[0], sy: pr[1], depth: c.x + c.y, id: 'camp' + c.id };
    });
  },

  /* ---------------------------------------------------------------- the fire */
  lit(world, h, r) { return this.C(world).list.find((c) => c.type === 'fire' && c.lit && Math.hypot(c.x - h.x, c.y - h.y) < r); },
  light(world, f) {
    if (f.lit) return 'It is already burning.';
    if (f.wood <= 0 && !this.has(world, 'm_wood', 1)) return 'Put wood on the fire first.';
    if (f.wood <= 0) { Forage.take1(world, 'm_wood'); f.wood = 1; }
    const tinder = 'p' + PIDX['Flintgrass'];
    if (!this.has(world, tinder, 1)) return 'You need dry tinder: Flintgrass.';
    Forage.take1(world, tinder);
    f.lit = true; Sound.play('fireball', 0.5);
    world.ninja.fx.push({ kind: 'flare', x: f.x, y: f.y, t: 0, life: 0.6, r: 1.2, color: '#ffb040' });
    return true;
  },
  feed(world, f) {
    if (f.wood >= CCFG.fireWood) return 'The fire is full of wood.';
    if (!this.has(world, 'm_wood', 1)) return 'You have no wood.';
    Forage.take1(world, 'm_wood'); f.wood = Math.min(CCFG.fireWood, f.wood + 1); Sound.play('hitWood');
    return true;
  },
  /** Cook everything raw at the fire: one timing game for the batch. */
  cook(world, f) {
    const S = Survival.S(world), raw = ['meat', 'fatMeat', 'fish'].filter((id) => S.bag['a_' + id] > 0), yam = 'p' + PIDX['Bitter Yam'];
    if (!f.lit) return 'Light the fire first.';
    if (!raw.length && !(S.bag[yam] > 0)) return 'Nothing raw to cook.';
    SurvivalUI.mini('cook', 'the fire', (grade) => {
      let made = 0, burnt = 0;
      const turn = (key, out) => { const n = S.bag[key] || 0; for (let k = 0; k < n; k++) { Forage.take1(world, key); if (!grade && k % 2) { burnt++; continue; } Hunt.give(world, out, 1); made++; } };
      for (const id of raw) turn('a_' + id, COOK[id]);
      turn(yam, 'roastYam');
      if (grade === 3) S.morale = clamp(S.morale + 8, 0, 100);
      NinjaUI.tip(grade === 3 ? `Perfectly cooked! ${made} pieces.` : grade ? `Cooked ${made} pieces.` : `Burnt! ${burnt} pieces ruined, ${made} saved.`, 2400);
      Sound.play('fireball', 0.4);
    });
    return true;
  },
  boil(world, f) {
    const F = Forage.F(world);
    if (!f.lit) return 'Light the fire first.';
    if (!F.gourd.has || F.gourd.n <= 0) return 'Your gourd is empty.';
    if (!F.gourd.raw) return 'Your water is already clean.';
    F.gourd.raw = false; Sound.play('water');
    NinjaUI.tip('You boil the water. It is safe to drink now.', 2200);
    return true;
  },

  /* ---------------------------------------------------------------- racks, garden, hive, box */
  hang(world, r) {
    const S = Survival.S(world), ids = r.type === 'smokerack' ? ['meat', 'fatMeat', 'fish'] : ['meat', 'fatMeat', 'fish'];
    if (r.type === 'smokerack' && !this.lit(world, r, 3)) return 'The smoking rack needs a lit fire right next to it.';
    let n = 0;
    for (const id of ids) { const key = 'a_' + id, c = S.bag[key] || 0; for (let k = 0; k < c; k++) { Forage.take1(world, key); r.hang.push({ id, t: world.quest.time }); n++; } }
    if (!n) return 'You have no raw meat or fish to hang.';
    Sound.play('tap'); NinjaUI.tip(`${n} pieces hung. Come back in half a day.`, 2200);
    return true;
  },
  takeRack(world, r) {
    const ready = r.hang.filter((x) => x.done);
    if (!ready.length) return r.hang.length ? 'Not ready yet.' : 'The rack is empty.';
    for (const x of ready) Hunt.give(world, x.out, 1);
    r.hang = r.hang.filter((x) => !x.done);
    Sound.play('forage'); UI.msg(`+${ready.length} preserved food`, 1600);
    return true;
  },
  plantSeed(world, g, id) {
    if (g.plant >= 0) return 'Something is already growing here.';
    if (!this.has(world, 'p' + id, 1)) return 'You have none to plant.';
    Forage.take1(world, 'p' + id); g.plant = id; g.at = world.quest.time;
    Sound.play('place'); return true;
  },
  harvest(world, g) {
    if (g.plant < 0) return 'Nothing is planted.';
    if (world.quest.time - g.at < CCFG.gardenTime * QCFG.dayLen) return 'Not ripe yet.';
    const id = g.plant; g.plant = -1;
    const S = Survival.S(world), F = Forage.F(world), key = 'p' + id;
    S.bag[key] = (S.bag[key] || 0) + 3;
    const a = F.fresh[key] || (F.fresh[key] = []); for (let k = 0; k < 3; k++) a.push(Math.round(world.quest.time));
    Sound.play('forage'); UI.msg(`+3 ${PLANTS[id].name}`, 1600);
    return true;
  },
  takeHoney(world, hv) {
    if (hv.honey < 1) return 'No honey yet. Bees make it every day.';
    SurvivalUI.mini('bees', 'honey', (grade, misses) => {
      const h = Ninja.hero(world);
      if (misses && h) { h.hp = Math.max(1, h.hp - h.maxHp * 0.03 * misses); h.hurtAt = world.tick; }
      if (!grade) return NinjaUI.tip('The bees drive you off!', 1800);
      const n = Math.min(hv.honey, grade); hv.honey -= n; Hunt.give(world, 'honey', n); UI.msg(`+${n} honey`, 1600);
    });
    return true;
  },
  store(world) {
    const S = Survival.S(world), C = this.C(world);
    let n = 0;
    for (const key of Object.keys(S.bag)) {
      if (!(S.bag[key] > 0)) continue;
      const keep = key.startsWith('m_') || (key.startsWith('a_') && !PARTS[key.slice(2)][2]) || (key[0] === 'p' && PLANTS[+key.slice(1)].rot === 'none');
      if (!keep) continue;
      C.box[key] = (C.box[key] || 0) + S.bag[key]; n += S.bag[key]; S.bag[key] = 0;
    }
    if (!n) return 'Nothing to store (fresh food cannot be stored).';
    Sound.play('drop'); UI.msg(`Stored ${n} things`, 1400); return true;
  },
  takeAll(world) {
    const S = Survival.S(world), C = this.C(world);
    let n = 0; for (const key in C.box) { if (!C.box[key]) continue; S.bag[key] = (S.bag[key] || 0) + C.box[key]; n += C.box[key]; C.box[key] = 0; }
    if (!n) return 'The box is empty.';
    Sound.play('drop'); UI.msg(`Took ${n} things`, 1400); return true;
  },
  /** Where it is safe: inside a hut or cabin, or by a lit fire. */
  shelter(world, h) { return this.C(world).list.find((c) => (c.type === 'hut' || c.type === 'cabin' || c.type === 'leanto') && Math.hypot(c.x - h.x, c.y - h.y) < 2.2); },
  safe(world, h) { const s = this.shelter(world, h); return !!(s && s.type !== 'leanto') || !!this.lit(world, h, CCFG.safeR); },
  lights(world) {
    const out = [], C = this.C(world);
    for (const c of C.list) if (c.type === 'fire' && c.lit) out.push({ x: c.x, y: c.y, r: 170 });
    const h = Ninja.hero(world);
    if (h && C.torchT > 0) out.push({ x: h.x, y: h.y, r: 260 });
    return out;
  },

  /* ---------------------------------------------------------------- every tick */
  step(world, h) {
    if (!Survival.on(world) || !h) return;
    const S = Survival.S(world), C = this.C(world), W = world.quest, sky = Quest.sky(world);
    if (!world.campObjs) this.refresh(world);
    if (C.stoneT > 0) C.stoneT -= DT;
    if (S.over) return;
    const dl = QCFG.dayLen;
    for (const c of C.list) {
      if (c.type === 'fire' && c.lit) {
        c.wood -= DT / (dl * CCFG.woodBurn);     // one piece of wood burns a quarter of a day
        if (c.wood <= 0) { c.wood = 0; c.lit = false; if (Math.hypot(c.x - h.x, c.y - h.y) < 12) NinjaUI.tip('Your fire has burnt out.', 2200); }
      }
      if (c.type === 'dryrack' || c.type === 'smokerack') for (const x of c.hang) if (!x.done && W.time - x.t > CCFG.rackTime * dl) {
        if (c.type === 'smokerack' && !this.lit(world, c, 3)) continue;
        x.done = true; x.out = c.type === 'dryrack' ? (x.id === 'fish' ? 'smokedFish' : 'driedMeat') : x.id === 'fish' ? 'smokedFish' : 'smokedMeat';
      }
      if (c.type === 'hive') { const day = Math.floor(W.time / dl); if (c.day === undefined) c.day = day; if (day > c.day) { c.honey = Math.min(3, c.honey + (day - c.day)); c.day = day; } }
    }
    // warmth and spirits by the fire and in shelter; a torch lights the night
    const fire = this.lit(world, h, CCFG.fireR), sh = this.shelter(world, h);
    if (fire) { S.warmth = Math.min(100, S.warmth + 3 * DT); S.morale = Math.min(100, S.morale + 0.25 * DT); }
    if (sh) S.warmth = Math.min(100, S.warmth + ({ leanto: 0.5, hut: 1.2, cabin: 2 }[sh.type]) * DT);
    if (S.sleeping && this.at(world, 'bed', h, 2.2)) S.sleep = Math.min(100, S.sleep + (50 / SCFG.sleepFill) * DT);
    if (C.torchT > 0) { C.torchT -= DT; if (!sky.night) C.torchT = 0; S.warmth = Math.min(100, S.warmth + 0.15 * DT); }
    if (sky.night && !(C.torchT > 0) && C.tools.torch > 0 && !this.safe(world, h) && W.village < 0) { C.tools.torch--; C.torchT = (QCFG.dayLen - QCFG.night + QCFG.dawn); NinjaUI.tip('You light a torch for the night.', 2200); }
  },
};

/* ---------------------------------------------------------------- hooks */
{
  Quest.ext.push({ step: (w, h) => Camp.step(w, h), apply: (w) => { if (Survival.on(w)) Camp.refresh(w); } });
  // a lit campfire, a hut or a cabin keeps the monsters off you
  const pick = Ninja.pickTarget;
  Ninja.pickTarget = function (world, u) {
    const t = pick.call(this, world, u);
    if (t && world.quest && Survival.on(world) && t === Ninja.hero(world) && !CONFIG.units[u.type].boss && !u.warden && Camp.safe(world, t)) return null;
    return t;
  };
  // sleeping in shelter is safe, and monsters must be close to wake you
  const sleep = Survival.sleep, sstep = Survival.sleepStep;
  Survival.sleep = function (world, collapse) {
    const r = sleep.call(this, world, collapse);
    if (r === true) { const S = Survival.S(world), h = Ninja.hero(world); if (Camp.safe(world, h)) S.sleeping.safe = true; }
    return r;
  };
  Survival.sleepStep = function (world, h, home) { return sstep.call(this, world, h, home || Camp.safe(world, h)); };
  // the gourd holds more with a bamboo flask
  const fill = Forage.fill;
  Forage.fill = function (world) { const r = fill.call(this, world); if (r === true) Forage.F(world).gourd.n = Camp.gourdCap(world); return r; };
  // a knife gets everything from a carcass; without one only some of the meat
  const butcher = Hunt.butcher;
  Hunt.butcher = function (world, u) {
    if (!u || u.butchered) return 'Nothing to butcher.';
    if (!Camp.tool(world, 'knife')) {
      const parts = u.wd.parts; u.wd = Object.assign({}, u.wd, { parts: parts.filter(([id]) => ['meat', 'fatMeat', 'spiritMeat', 'eggs'].includes(id)).map(([id, n]) => [id, Math.max(1, Math.floor(n / 2))]) });
      const r = butcher.call(this, world, u);
      setTimeout(() => NinjaUI.tip('Without a knife you only tear off some meat. Craft a stone knife (Camp) for skins, furs and more.', 3600), 3300);
      return r;
    }
    const r = butcher.call(this, world, u);
    if (r === true) { Hunt.give(world, u.wd.parts[0][0], 1); Camp.wear(world, 'knife'); }
    return r;
  };
  // a spear hurts animals far more
  const hurt = Ninja.hurt;
  Ninja.hurt = function (world, from, t, amount, kind) {
    if (t && t.wild && world.quest && Survival.on(world) && from === Ninja.hero(world) && Camp.tool(world, 'spear') && kind !== 'pierce') { amount *= 1.6; if (!t.alive || t.hp - amount <= 0) Camp.wear(world, 'spear'); }
    return hurt.call(this, world, from, t, amount, kind);
  };
}
