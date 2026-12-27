/* ============================== NINJA QUEST · SURVIVAL: THE WIDER WORLD ============================== */
/* Phase 6. Skills that grow with practice, carry weight, four seasons, trading in villages, animal
   tracks, partners who eat, ninja arts that help you survive, the first-night lessons with the old
   teacher, and a tame hunting dog or hawk. */

const SKILLS = { hunt: 'Hunting', herb: 'Herbalism', cook: 'Cooking', med: 'Medicine', craft: 'Crafting' };
const SKILL_XP = [0, 12, 35, 70, 120];
const SEASONS = [['Spring', '\ud83c\udf38', 'Plants grow back fast; animals are many.'], ['Summer', '\u2600\ufe0f', 'Warm days; the canyon is scorching and you thirst faster.'], ['Autumn', '\ud83c\udf42', 'Harvest time: plants give one more.'], ['Winter', '\u2744\ufe0f', 'Little food grows, animals are few, and the cold bites hard.']];
const WCFG = { seasonDays: 3, cap: 30, partnerDay: 1.3, partnerEatAt: 35, trackGap: 0.9, trackLife: 120, petDog: 60, petHawk: 90, wallLife: 0.5 };
// what things sell for in a village (coins each)
const SELL = { meat: 3, fatMeat: 4, fish: 3, liver: 3, eggs: 2, cookedMeat: 4, cookedFish: 4, driedMeat: 5, smokedMeat: 7, smokedFish: 6, honey: 6, fur: 10, warmFur: 16, hide: 8, pelt: 14, feathers: 2, stormFeather: 30, antler: 12, spiritAntler: 50, sinew: 3, tusk: 15, horn: 12, fang: 6, claw: 6, scales: 10, venom: 12, snakeskin: 8, frogskin: 3, slime: 5, bile: 6, bearFat: 10, bones: 2 };
// what villages sell: name, coins, what it does
const BUY = {
  salt: ['Salt', 8, 'Salt raw meat or fish from the Bag: it keeps for ever.'],
  seeds: ['Seeds', 6, 'A safe food plant to grow in your garden.'],
  cloak: ['Warm cloak', 40, 'Worn for good: nights and winter bite you much less.'],
  ironKnife: ['Iron knife', 40, 'A knife that lasts three times as long.'],
  ironAxe: ['Iron axe', 55, 'An axe that lasts three times as long and cuts one more wood.'],
  arrows: ['Arrows (5)', 12, 'Five arrows for your bow.'],
  needle: ['Thorn needle', 8, 'For stitching deep wounds.'],
  dog: ['Hunting dog', WCFG.petDog, 'Follows you, points to prey, warns of danger and helps bring animals down.'],
  hawk: ['Hawk', WCFG.petHawk, 'Circles above you and shows ripe plants and animals near you.'],
};
Object.assign(PARTS, { saltMeat: ['Salted meat', [20, 18, 6, 0, 0, 6, -8], 0, 'Keeps for ever. Very salty: drink after.'], saltFish: ['Salted fish', [18, 16, 4, 0, 2, 8, -8], 0, 'Keeps for ever. Very salty.'] });
// the first-night lessons of the old teacher
const LESSONS = [
  ['Gather a plant', 'Walk to a plant and tap Gather. Plants that glow are ripe.', (w, S) => Object.keys(Forage.F(w).picked).length > 0],
  ['Chop a tree', 'Stand next to a tree and tap Chop tree: tap in rhythm.', (w, S) => (S.bag.m_wood || 0) > 0 || Object.keys(Camp.C(w).chopped).length > 0],
  ['Gather stones', 'On sandy, muddy or rocky ground, tap Gather stones.', (w, S) => (S.bag.m_stone || 0) > 0],
  ['Build a fire pit', 'Open Camp (top) and build a fire pit: 4 stones, 2 wood. Out in the wild, not in a village.', (w) => Camp.C(w).list.some((c) => c.type === 'fire')],
  ['Light the fire', 'Walk to your fire pit and tap it. Add wood, then light it with Flintgrass.', (w) => Camp.C(w).list.some((c) => c.type === 'fire' && c.lit)],
  ['Cook something', 'At the lit fire, cook raw meat or fish, or a stew. Hunt, fish, or buy meat.', (w, S) => !!S.world.cooked],
  ['Sleep safely', 'When you are tired, sleep by your lit fire or in a shelter (Bag, Rest).', (w, S) => !!(S.sleeping && Camp.safe(w, Ninja.hero(w)))],
];

const WorldS = {
  X(world) { const S = Survival.S(world); return S && (S.world || (S.world = { xp: { hunt: 0, herb: 0, cook: 0, med: 0, craft: 0 }, ph: {}, lesson: 0, pet: null, cloak: false, iron: {}, season: -1, autoFeed: true })); },
  /* ---------------------------------------------------------------- skills */
  level(world, k) { const xp = this.X(world).xp[k] || 0; let l = 1; for (let i = 1; i < SKILL_XP.length; i++) if (xp >= SKILL_XP[i]) l = i + 1; return l; },
  gain(world, k, n) {
    if (!Survival.on(world)) return;
    const X = this.X(world), before = this.level(world, k);
    X.xp[k] = (X.xp[k] || 0) + n;
    const after = this.level(world, k);
    if (after > before) { NinjaUI.tip(`${SKILLS[k]} is now level ${after}! ${this.perk(k, after)}`, 3600); Sound.play('fanfare'); }
  },
  perk(k, l) {
    return { hunt: `Shooting and fishing are easier${l >= 3 ? '; butchering gives one more meat' : ''}.`, herb: `Gathering games are easier${l >= 4 ? '; perfect picks give one more' : ''}.`, cook: 'Cooking is easier and stews fill more.', med: 'Your cures are stronger.', craft: 'Chopping is easier and your tools last longer.' }[k];
  },
  /** How much easier a timing game is with practice. */
  ease(world, kind) {
    const k = { climb: 'herb', dig: 'herb', wade: 'herb', thorn: 'herb', bees: 'herb', crack: 'herb', chop: 'craft', chopAxe: 'craft', cook: 'cook', fish: 'hunt', throw: 'hunt', stitch: 'med' }[kind];
    return k ? 1 + 0.07 * (this.level(world, k) - 1) : 1;
  },
  /* ---------------------------------------------------------------- weight */
  weightOf(key) {
    if (key === 'm_wood') return 1; if (key === 'm_stone') return 1.5; if (key.startsWith('m_')) return 0.2;
    if (key[0] === 'p') return PLANTS[+key.slice(1)].kind === 'useful' ? 0.3 : 0.2;
    if (key.startsWith('a_')) { const id = key.slice(2); return ['hide', 'fur', 'pelt', 'antler', 'spiritAntler'].includes(id) ? 1 : id === 'warmFur' ? 1.2 : ['meat', 'fatMeat', 'fish', 'stew'].includes(id) ? 0.6 : ['bones', 'tusk', 'horn', 'bearFat'].includes(id) ? 0.5 : 0.3; }
    return 0.3;
  },
  load(world) { const S = Survival.S(world); let n = 0; for (const k in S.bag) if (S.bag[k] > 0) n += S.bag[k] * this.weightOf(k); return Math.round(n * 10) / 10; },
  cap() { return WCFG.cap; },
  /* ---------------------------------------------------------------- seasons */
  season(world) { return Math.floor(Math.floor(world.quest.time / QCFG.dayLen) / WCFG.seasonDays) % 4; },
  /* ---------------------------------------------------------------- partners eat */
  partnerFood(world) {
    const S = Survival.S(world);
    const order = ['a_cookedMeat', 'a_cookedFish', 'a_saltMeat', 'a_driedMeat', 'a_smokedMeat', 'a_smokedFish', 'a_saltFish', 'a_roastYam', 'riceBall', 'driedFish', 'plum'];
    const k = order.find((x) => S.bag[x] > 0); if (k) return k;
    return Object.keys(S.bag).find((x) => x[0] === 'p' && S.bag[x] > 0 && Forage.real(world, +x.slice(1)) === 'food' && Forage.jr(world, +x.slice(1)).safe === 1) || null;
  },
  feedPartner(world, look) {
    const X = this.X(world), k = this.partnerFood(world);
    if (!k) return 'Nothing safe to give: cooked or preserved food, shop food, or plants you know are safe.';
    Forage.take1(world, k);
    const fill = k[0] === 'p' ? 25 : k.startsWith('a_') ? (PARTS[k.slice(2)][1] || [30])[0] + 10 : (SCFG.food[k] ? SCFG.food[k][0] || 30 : 30);
    X.ph[look] = Math.min(100, (X.ph[look] ?? 100) + Math.max(25, fill));
    return true;
  },
  /* ---------------------------------------------------------------- trading */
  sell(world, key, n) {
    const S = Survival.S(world), W = world.quest, id = key.slice(2), price = SELL[id];
    if (W.village < 0) return 'Trade in a village.';
    if (!price || !(S.bag[key] > 0)) return 'Nothing to sell.';
    n = Math.min(n, S.bag[key]);
    for (let q = 0; q < n; q++) Forage.take1(world, key);
    W.coins = (W.coins || 0) + price * n;
    Sound.play('trade'); UI.msg(`+${price * n} coins`, 1400);
    return true;
  },
  buy(world, id) {
    const W = world.quest, B = BUY[id], X = this.X(world), C = Camp.C(world), S = Survival.S(world);
    if (W.village < 0) return 'Trade in a village.';
    if ((W.coins || 0) < B[1]) return `You need ${B[1]} coins.`;
    if (id === 'cloak' && X.cloak) return 'You already wear one.';
    if ((id === 'dog' || id === 'hawk') && X.pet) return `You already have a ${X.pet.kind}.`;
    W.coins -= B[1];
    switch (id) {
      case 'salt': S.bag.salt = (S.bag.salt || 0) + 1; break;
      case 'seeds': { const ok = PLANTS.filter((p) => p.kind === 'food' && !TWINS.some((t) => t.includes(p.id))); const p = ok[Math.floor(Math.random() * ok.length)]; S.bag['p' + p.id] = (S.bag['p' + p.id] || 0) + 1; Forage.learn(world, p.id, 'safe', 'village'); const F = Forage.F(world); (F.fresh['p' + p.id] || (F.fresh['p' + p.id] = [])).push(Math.round(W.time)); UI.msg(`Seeds: ${p.name}`, 1600); break; }
      case 'cloak': X.cloak = true; break;
      case 'ironKnife': C.tools.knife = TOOLS.knife[1] * 3; X.iron.knife = 1; break;
      case 'ironAxe': C.tools.axe = TOOLS.axe[1] * 3; X.iron.axe = 1; break;
      case 'arrows': C.tools.arrows = (C.tools.arrows || 0) + 5; break;
      case 'needle': C.tools.needle = TOOLS.needle[1]; break;
      case 'dog': case 'hawk': { const h = Ninja.hero(world); X.pet = { kind: id, x: h.x - 1, y: h.y + 0.5, name: id === 'dog' ? 'Kuro' : 'Hayabusa' }; NinjaUI.tip(id === 'dog' ? 'Kuro the hunting dog joins you! The paw chip points to prey.' : 'Hayabusa the hawk joins you! Glowing marks show what it spots.', 3600); break; }
    }
    Sound.play('trade');
    return true;
  },
  salt(world) {
    const S = Survival.S(world);
    if (!(S.bag.salt > 0)) return 'You have no salt (villages sell it).';
    const meat = ['meat', 'fatMeat'].reduce((n, k) => n + (S.bag['a_' + k] || 0), 0), fish = S.bag.a_fish || 0;
    if (!meat && !fish) return 'No raw meat or fish to salt.';
    S.bag.salt--;
    for (const k of ['meat', 'fatMeat']) while (S.bag['a_' + k] > 0) { Forage.take1(world, 'a_' + k); Hunt.give(world, 'saltMeat', 1); }
    while (S.bag.a_fish > 0) { Forage.take1(world, 'a_fish'); Hunt.give(world, 'saltFish', 1); }
    Sound.play('tap'); UI.msg(`Salted ${meat + fish} pieces`, 1600);
    return true;
  },
  /** Tame a wild dog with raw meat (it must not be angry). */
  tameNear(world, h) { for (const u of world.units) if (u.wild && u.alive && u.wd.key === 'dog' && !u.hostile && Math.hypot(u.x - h.x, u.y - h.y) < 3) return u; return null; },
  tame(world, u) {
    const X = this.X(world), S = Survival.S(world);
    if (X.pet) return `You already have a ${X.pet.kind}.`;
    if (!(S.bag.a_meat > 0)) return 'Wild dogs come to raw meat.';
    Forage.take1(world, 'a_meat');
    if (Math.random() < 0.4 + 0.1 * this.level(world, 'hunt')) { X.pet = { kind: 'dog', x: u.x, y: u.y, name: 'Kuro' }; Quest.vanish(world, u); NinjaUI.tip('The wild dog eats from your hand and stays with you. You have a hunting dog: Kuro!', 3600); Sound.play('fanfare'); this.gain(world, 'hunt', 6); }
    else NinjaUI.tip('The dog snatches the meat and backs away. Try again.', 2400);
    return true;
  },

  /* ---------------------------------------------------------------- every tick */
  step(world, h) {
    if (!Survival.on(world) || !h) return;
    const S = Survival.S(world), X = this.X(world), W = world.quest, sky = Quest.sky(world), dl = QCFG.dayLen;
    if (S.over) return;
    const home = W.village >= 0 || W.shrine >= 0;
    // seasons
    const se = this.season(world);
    if (se !== X.season) { if (X.season >= 0) NinjaUI.tip(`${SEASONS[se][1]} ${SEASONS[se][0]} has come. ${SEASONS[se][2]}`, 4200); X.season = se; }
    HCFG.cap = se === 3 ? 6 : se === 0 ? 11 : 9;
    if (!home) {
      if (se === 3) S.warmth = Math.max(0, S.warmth - (X.cloak ? 0.05 : 0.12) * DT * Survival.D(world).cold);
      if (se === 1 && !sky.night) S.warmth = Math.min(100, S.warmth + 0.08 * DT);
      if (se === 1 && W.land === 2 && !sky.night) S.thirst = Math.max(0, S.thirst - 0.05 * DT);
      if (X.cloak && sky.night) S.warmth = Math.min(100, S.warmth + 0.1 * DT);
    }
    // weight slows you
    const load = this.load(world), over = load - this.cap();
    h.heavy = over > 0;
    if (over > 0) h.survSpd = (h.survSpd ?? 1) * Math.max(0.45, 1 - (over / this.cap()) * 0.8);
    // partners get hungry and eat from the bag
    for (const p of Party.partners(world)) {
      const look = p.look; if (look === undefined) continue;
      let v = X.ph[look] ?? 100;
      v = Math.max(0, v - (100 / (dl * WCFG.partnerDay)) * DT * (S.sleeping ? 0.5 : 1) * Survival.D(world).drain);
      X.ph[look] = v;
      if (v < WCFG.partnerEatAt && X.autoFeed && (world.tick + look) % 40 === 0) { if (this.feedPartner(world, look) === true) UI.msg(`${N3.LOOKS[look].name} eats`, 1200); }
      p.feedK = X.ph[look] < 15 ? 0.6 : 1;
      if (X.ph[look] < 15 && !X.hungryTip) { X.hungryTip = 1; NinjaUI.tip(`${N3.LOOKS[look].name} is starving and fights badly. Carry cooked or preserved food: partners eat from your bag.`, 4200); }
    }
    // a stone wall shelters you for a while
    if (X.wallT > 0) X.wallT -= DT;
    // the companion
    if (X.pet) this.petStep(world, h, X.pet);
    // the first-night lessons
    if (X.lesson < LESSONS.length && world.tick % 10 === 0) {
      const L = LESSONS[X.lesson];
      if (L[2](world, S)) {
        X.lesson++; W.coins = (W.coins || 0) + 5; Sound.play('chime');
        const nx = LESSONS[X.lesson];
        NinjaUI.tip(nx ? `Teacher Oren: "Well done! (+5 coins) Next: ${nx[0].toLowerCase()}. ${nx[1]}"` : 'Teacher Oren: "You have learned the ways of the wild. Now survive!" (+5 coins)', 4600);
      }
    }
  },
  petStep(world, h, pet) {
    const W = world.quest, d = Math.hypot(pet.x - h.x, pet.y - h.y);
    if (d > 14) { pet.x = h.x - 1; pet.y = h.y + 0.6; }
    const want = pet.kind === 'hawk' ? 0.4 : 1.4;
    if (d > want) { const sp = Math.min(d - want, (pet.kind === 'hawk' ? 7 : 5.6) * DT * (d > 4 ? 1.6 : 1)); pet.x += (h.x - pet.x) / d * sp; pet.y += (h.y - pet.y) / d * sp; pet.mv = 1; pet.ang = Math.atan2(h.y - pet.y, h.x - pet.x); } else pet.mv = 0;
    pet.ph = (pet.ph || 0) + DT * (pet.mv ? 1.6 : 0.3);
    if ((world.tick + 3) % 20) return;
    // look around once a second
    let prey = null, pd = pet.kind === 'dog' ? 45 : 30, danger = null;
    for (const u of world.units) {
      if (!u.wild || !u.alive || u.lurk) continue;
      const dd = Math.hypot(u.x - h.x, u.y - h.y);
      if (PREDATOR.has(u.wd.key)) { if (dd < 14) danger = u; }
      else if (!u.hostile && dd < pd) { pd = dd; prey = u; }
    }
    pet.prey = prey ? { a: Math.atan2(prey.y - h.y, prey.x - h.x), d: Math.round(pd), name: prey.wd.name, x: prey.x, y: prey.y } : null;
    if (danger && pet.kind === 'dog' && (pet.barkT || 0) < W.time) { pet.barkT = W.time + 25; NinjaUI.tip(`Kuro growls: a ${danger.wd.name.toLowerCase()} is close!`, 2400); Sound.play('grunt'); }
    // the dog helps bring down what you hunt
    if (pet.kind === 'dog') for (const u of world.units) if (u.wild && u.alive && u.hurtBy === h.id && Math.hypot(u.x - pet.x, u.y - pet.y) < 6) { pet.x += (u.x - pet.x) * 0.5; pet.y += (u.y - pet.y) * 0.5; Sim.damage(world, h, u, 6, 'melee'); break; }
    // the hawk marks ripe plants
    if (pet.kind === 'hawk') {
      const N = world.map.N, marks = [];
      for (let j = Math.floor(h.y) - 14; j <= Math.floor(h.y) + 14 && marks.length < 6; j += 1) for (let i = Math.floor(h.x) - 14; i <= Math.floor(h.x) + 14 && marks.length < 6; i += 1) {
        if (i < 0 || j < 0 || i >= N || j >= N) continue; const k = world.plantAt[j * N + i]; if (k < 0) continue;
        const s = world.plants[k]; if (PLANTS[s.p].kind === 'useful' || !Forage.ripe(world, s)) continue; if (Math.hypot(s.x - h.x, s.y - h.y) < 3) continue; marks.push({ x: s.x, y: s.y });
      }
      pet.marks = marks;
    }
  },
};

/* ---------------------------------------------------------------- hooks */
{
  Quest.ext.push({ step: (w, h) => WorldS.step(w, h) });
  // practice
  const done = Forage.done;
  Forage.done = function (world, s, grade, misses) { const r = done.call(this, world, s, grade, misses); if (grade && Survival.on(world)) { WorldS.gain(world, 'herb', 2); if (grade === 3 && WorldS.level(world, 'herb') >= 4) Forage.take(world, s, 1); } return r; };
  const take = Forage.take;
  Forage.take = function (world, s, n) { if (Survival.on(world) && WorldS.season(world) === 2 && PLANTS[s.p].kind !== 'useful') n += 1; return take.call(this, world, s, n); };
  const ripe = Forage.ripe;
  Forage.ripe = function (world, s) {
    if (Survival.on(world) && WorldS.season(world) === 3 && PLANTS[s.p].kind === 'food' && !['pine', 'moss', 'mush', 'morel'].includes(PLANTS[s.p].form) && hash2(s.id, Math.floor(world.quest.time / QCFG.dayLen), 77) < 0.6) return false;
    return ripe.call(this, world, s);
  };
  const butcher = Hunt.butcher;
  Hunt.butcher = function (world, u) { const r = butcher.call(this, world, u); if (r === true && Survival.on(world)) { WorldS.gain(world, 'hunt', 4); if (WorldS.level(world, 'hunt') >= 3) Hunt.give(world, 'meat', 1); } return r; };
  const cook = Camp.cook;
  Camp.cook = function (world, f) { const r = cook.call(this, world, f); if (r === true) { WorldS.gain(world, 'cook', 3); WorldS.X(world).cooked = 1; } return r; };
  const stew = Medicine.stew;
  Medicine.stew = function (world) { const r = stew.call(this, world); if (r === true) { WorldS.gain(world, 'cook', 3); WorldS.X(world).cooked = 1; const S = Survival.S(world), n = S.stews && S.stews[S.stews.length - 1]; if (n && WorldS.level(world, 'cook') >= 2) n.energy += 6 * (WorldS.level(world, 'cook') - 1); } return r; };
  const treat = Medicine.treat;
  Medicine.treat = function (world, p, keys, m) { const r = treat.call(this, world, p, keys, m); if (r === true) WorldS.gain(world, 'med', 5); return r; };
  const evaluate = Medicine.evaluate;
  Medicine.evaluate = function (world, k, keys, m) {
    const r = evaluate.call(this, world, k, keys, m);
    if (world.quest && Survival.on(world) && WorldS.level(world, 'med') > 1) {
      const f = 1 + 0.06 * (WorldS.level(world, 'med') - 1), I = ILLS[k];
      for (const n in r.got) if (n !== 'Toxic') r.got[n] *= f;
      r.ok = !r.tox && !r.bad && Object.entries(I[3]).every(([n, v]) => (r.got[n] || 0) + 1e-6 >= v * MCFG.need * Survival.D(world).cure);
    }
    return r;
  };
  const craft = Camp.craft;
  Camp.craft = function (world, id) { const r = craft.call(this, world, id); if (r === true) { WorldS.gain(world, 'craft', 3); const C = Camp.C(world), l = WorldS.level(world, 'craft'); if (TOOLS[id][1] > 1 && id !== 'arrows' && l > 1) C.tools[id] = Math.round(TOOLS[id][1] * (1 + 0.1 * (l - 1))); } return r; };
  const build = Camp.build;
  Camp.build = function (world, type) { const r = build.call(this, world, type); if (r === true) WorldS.gain(world, 'craft', 3); return r; };
  const give = Camp.give;
  Camp.give = function (world, key, n) { if (key === 'm_wood' && WorldS.X(world).iron.axe && Camp.tool(world, 'axe') && n > 0) n += 1; return give.call(this, world, key, n); };
  // a hungry partner fights badly
  const mul = Ninja.heroMul;
  Ninja.heroMul = function (u) { return mul.call(this, u) * (u.feedK || 1); };
  // tracks: animals leave footprints as they go
  const think = Hunt.think;
  Hunt.think = function (world, u) {
    const r = think.call(this, world, u);
    if (u.alive && !(u.alt > 0.5) && world.quest && Survival.on(world)) {
      const dx = u.x - (u.tx ?? -99), dy = u.y - (u.ty ?? -99);
      if (dx * dx + dy * dy > WCFG.trackGap * WCFG.trackGap) {
        u.tx = u.x; u.ty = u.y;
        const T = world.tracks || (world.tracks = []);
        T.push({ x: u.x, y: u.y, a: Math.atan2(dy, dx), t: WCFG.trackLife, f: u.wd.form, big: u.wd.size, bad: PREDATOR.has(u.wd.key) });
        if (T.length > 500) T.splice(0, T.length - 500);
      }
    }
    return r;
  };
  const hstep = Hunt.step;
  Hunt.step = function (world, h) { const r = hstep.call(this, world, h); const T = world.tracks; if (T && world.tick % 10 === 0) { for (const t of T) t.t -= 0.5; while (T.length && T[0].t <= 0) T.shift(); } return r; };
  // the dog knows who you are hunting
  const hurt = Ninja.hurt;
  Ninja.hurt = function (world, from, t, amount, kind) { if (t && t.wild && from && from === Ninja.hero(world)) t.hurtBy = from.id; return hurt.call(this, world, from, t, amount, kind); };
  // ninja arts that help you survive
  const cast = NinjaSkills.cast;
  NinjaSkills.cast = function (w, u, slot) {
    const r = cast.call(this, w, u, slot);
    if (r === true && w.quest && Survival.on(w) && u === Ninja.hero(w)) {
      const def = NinjaSkills.byId[w.ninja.slots[slot]], X = WorldS.X(w), C = Camp.C(w), S = Survival.S(w);
      const g = def.group, id = def.id;
      if (g === 'Fire') { const f = C.list.find((c) => c.type === 'fire' && !c.lit && Math.hypot(c.x - u.x, c.y - u.y) < 6); if (f) { if (f.wood <= 0 && Camp.has(w, 'm_wood', 1)) { Forage.take1(w, 'm_wood'); f.wood = 1; } if (f.wood > 0) { f.lit = true; NinjaUI.tip('Your fire art lights the fire pit: no tinder needed.', 2600); } } }
      if (g === 'Water') { const F = Forage.F(w); if (F.gourd.has) { F.gourd.n = Camp.gourdCap(w); F.gourd.raw = false; S.thirst = Math.min(100, S.thirst + 15); NinjaUI.tip('Your water art fills your gourd with clean water.', 2600); } }
      if (g === 'Wind') { let n = 0; for (const c of C.list) if ((c.type === 'dryrack' || c.type === 'smokerack') && Math.hypot(c.x - u.x, c.y - u.y) < 6) for (const x of c.hang) if (!x.done) { x.done = true; x.out = x.id === 'fish' ? 'smokedFish' : 'driedMeat'; n++; } if (n) NinjaUI.tip(`Your wind art dries ${n} pieces on the rack at once.`, 2600); }
      if (id === 'stoneWall' && w.quest.village < 0) { X.wallT = WCFG.wallLife * QCFG.dayLen; X.wallX = u.x; X.wallY = u.y; NinjaUI.tip('Stone walls rise around you: a safe shelter here for half a day.', 3000); }
      if (id === 'healingLotus') { const M = Medicine.M(w), p = M.list.find((q) => ['cut', 'sprain', 'burn', 'rash', 'ache'].includes(q.k)); if (p) Medicine.cure(w, p, `The healing light mends your ${ILLS[p.k][0].toLowerCase()}.`); }
      if (id === 'foxSummon') setTimeout(() => {
        const h = Ninja.hero(w); if (!h) return;
        let best = null, bd = 18; for (const a of w.units) if (a.wild && a.alive && !PREDATOR.has(a.wd.key) && a.wd.key !== 'stag') { const d = Math.hypot(a.x - h.x, a.y - h.y); if (d < bd) { bd = d; best = a; } }
        if (best) { Sim.damage(w, h, best, 9999, 'melee'); NinjaUI.tip(`The spirit fox brings down a ${best.wd.name.toLowerCase()} for you.`, 2600); }
      }, 1200);
    }
    return r;
  };
  // a stone wall shelter counts as safe
  const safe = Camp.safe;
  Camp.safe = function (world, h) { const X = WorldS.X(world); if (X && X.wallT > 0 && Math.hypot(h.x - X.wallX, h.y - X.wallY) < 3) return true; return safe.call(this, world, h); };
}
