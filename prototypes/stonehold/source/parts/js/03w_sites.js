/* ============================== NINJA QUEST · SHOPS AND INNS ============================== */
/* Shops and inns stand along the roads of every land, and each village has an inn. Shops: the
   general store (food, rope, wood, torches, salt, seeds, a gourd), the herbalist (ready-made
   remedies), the blacksmith (iron tools, arrows, needles, repairs) and the animal trader (dog,
   hawk, warm cloak; pays best for meat and furs). Every shop buys what you hunt. Inns: a safe
   night's sleep in a warm bed (wake rested, warm and healed), a hot meal and a bath. Prices rise
   the further the land. Monsters leave you alone near them. Survival journeys only. */

const SITE_KINDS = {
  inn: ['Inn', '\ud83c\udfe8', 'A warm bed for the night, a hot meal and a bath.'],
  general: ['General store', '\ud83c\udfea', 'Food, rope, wood, torches, salt, seeds and gourds.'],
  herbal: ['Herbalist', '\ud83c\udf3f', 'Ready-made remedies for wounds, fevers, poison and more.'],
  smith: ['Blacksmith', '\u2692\ufe0f', 'Iron tools, arrows, needles, and tool repairs.'],
  trader: ['Animal trader', '\ud83d\udc3e', 'Hunting dogs, hawks and warm cloaks. Pays best for meat and furs.'],
};
const SITE_NAMES = {
  inn: ['The Sleeping Fox', 'Lantern Rest', 'The Stone Bridge Inn', 'Willow House', 'The Copper Kettle', 'Reedwater Lodge', 'The Red Dune Rest', 'Ember Hall', 'Frostpeak Lodge', 'The Warm Hearth', 'Last Light Inn', 'The Quiet Moon', 'Pinecone Lodge', 'The Wanderer\u2019s Bed', 'Cedar Lantern Inn', 'The Owl\u2019s Nest'],
  general: ['Crossroads Store', 'The Full Basket', 'Wayside Goods', 'Barrow & Sack', 'The Traveller\u2019s Pack', 'Road\u2019s End Store'],
  herbal: ['Green Mortar', 'The Healing Leaf', 'Root & Remedy', 'The Bitter Cup', 'Moss and Thistle', 'Dewdrop Herbs'],
  smith: ['Anvil Rock', 'The Red Forge', 'Hammer & Tongs', 'Sparkstone Smithy', 'Iron Hollow', 'Bellows Forge'],
  trader: ['Paw & Feather', 'The Hound Yard', 'Wild Wings', 'Fur and Fang', 'The Tame Den', 'Hawk Hill Trader'],
};
const KEEPERS = ['Old Bramm', 'Widow Tessa', 'Marlo', 'Isra', 'Tavi', 'Big Odo', 'Brin', 'Selka', 'Poll', 'Yaro', 'Grandma Fennel', 'Hobb', 'Lune', 'Dorra', 'Quill', 'Mother Ash', 'Pell', 'Garrow', 'Nim', 'Rusk', 'Ottilie', 'Fenn', 'Sabble', 'Corin', 'Wenna', 'Tobble', 'Mags', 'Ulric', 'Pip', 'Hester'];
// ready-made cures: name, coins, which problems they cure, what the shop says
const REMEDIES = {
  bandage: ['Clean bandage', 12, ['cut', 'deep'], 'Binds cuts and deep wounds: the bleeding stops.'],
  antidote: ['Antidote', 25, ['venom', 'spider', 'foodPois'], 'Cures snake venom, spider bites and food poisoning.'],
  feverTea: ['Willow-bark tea', 18, ['fever', 'cough', 'chill', 'heat', 'headHurt'], 'Cures fever, cough, chills, heatstroke and a sore head.'],
  salve: ['Soothing salve', 16, ['burn', 'frost', 'rash'], 'Cures burns, frostbite and rashes.'],
  tonic: ['Bitter tonic', 18, ['worms', 'infected', 'ache'], 'Cures worms, infected wounds and stomach ache.'],
  eyeDrops: ['Eye drops', 10, ['eye'], 'Clears a hurt eye.'],
  splintKit: ['Splint kit', 14, ['armBreak', 'legBreak', 'sprain'], 'Sets a broken bone in a splint and heals sprains.'],
};
const SITECFG = { gap: 42, villageGap: 32, siteGap: 28, perLand: 7, landPrice: [1, 1.1, 1.2, 1.35, 1.5], night: 12, meal: 7, bath: 4, safeR: 6, nearR: 2.6, buyBack: 0.8, traderBack: 1.3 };
const SITE_ORDER = ['inn', 'general', 'herbal', 'smith', 'trader', 'general', 'inn'];

const Sites = {
  /** Every shop and inn of this world, worked out once from the world's seed. */
  list(world) {
    if (world.sites) return world.sites;
    const Q = world.map.quest, N = world.map.N, out = [], seed = (world.setup.seed >>> 0) % 9973;
    if (!Q) return (world.sites = out);
    const free = (x, y) => { const i = Math.floor(x), j = Math.floor(y); if (i < 2 || j < 2 || i >= N - 2 || j >= N - 2) return false; const k = j * N + i; return Nav.okAt(x, y) && world.map.terrain[k] !== T.SHALLOW && world.map.anchor[k] < 0 && !(Q.road && Q.road[k]); };
    const roomy = (x, y) => free(x, y) && free(x + 1, y) && free(x, y + 1) && free(x - 1, y) && free(x, y - 1);
    const name = (kind, n) => SITE_NAMES[kind][n % SITE_NAMES[kind].length];
    const keeper = (n) => KEEPERS[(n * 7 + seed) % KEEPERS.length];
    let innN = 0; const kindN = { general: 0, herbal: 0, smith: 0, trader: 0 };
    // an inn in every village
    Q.villages.forEach((v, n) => {
      for (let t = 0; t < 40; t++) {
        const a = hash2(n, t, seed) * TAU, r = 5 + hash2(t, n, seed + 1) * 4, x = Math.floor(v.x + Math.cos(a) * r) + 0.5, y = Math.floor(v.y + Math.sin(a) * r) + 0.5;
        if (!roomy(x, y)) continue;
        out.push({ id: out.length, kind: 'inn', x, y, land: v.land, village: n, name: name('inn', innN++), keeper: keeper(out.length) });
        return;
      }
    });
    // shops and inns along the roads, away from villages and from each other
    const perLand = [0, 0, 0, 0, 0];
    Q.roads.forEach((road, rn) => {
      let acc = SITECFG.gap * (0.4 + hash2(rn, 1, seed) * 0.5);
      for (let q = 1; q < road.length; q++) {
        const [x0, y0] = road[q - 1], [x1, y1] = road[q];
        acc += Math.hypot(x1 - x0, y1 - y0);
        if (acc < SITECFG.gap) continue;
        const L = Q.land[Math.floor(y1) * N + Math.floor(x1)];
        if (L === undefined || perLand[L] >= SITECFG.perLand) continue;
        if (Q.villages.some((v) => Math.hypot(v.x - x1, v.y - y1) < SITECFG.villageGap)) continue;
        if (out.some((s) => Math.hypot(s.x - x1, s.y - y1) < SITECFG.siteGap)) continue;
        const a = Math.atan2(y1 - y0, x1 - x0);
        let spot = null;
        for (const d of [3, 4, 5, 6]) { for (const sd of [1, -1]) { const x = Math.floor(x1 + Math.cos(a + sd * Math.PI / 2) * d) + 0.5, y = Math.floor(y1 + Math.sin(a + sd * Math.PI / 2) * d) + 0.5; if (roomy(x, y)) { spot = { x, y }; break; } } if (spot) break; }
        if (!spot) continue;
        const kind = SITE_ORDER[perLand[L] % SITE_ORDER.length];
        out.push({ id: out.length, kind, x: spot.x, y: spot.y, land: L, village: -1, name: kind === 'inn' ? name('inn', innN++) : name(kind, kindN[kind]++), keeper: keeper(out.length) });
        perLand[L]++; acc = 0;
      }
    });
    return (world.sites = out);
  },
  on(world) { return !!(world && world.quest && Survival.on(world)); },
  near(world, h, r = SITECFG.nearR) { if (!this.on(world) || !h) return null; let best = null, bd = r; for (const s of this.list(world)) { const d = Math.hypot(s.x - h.x, s.y - h.y); if (d < bd) { bd = d; best = s; } } return best; },
  safe(world, h) { return this.on(world) && !!h && this.list(world).some((s) => Math.hypot(s.x - h.x, s.y - h.y) < SITECFG.safeR); },
  /** What something costs at this site: further lands are dearer. */
  price(s, base) { return Math.max(1, Math.round(base * (SITECFG.landPrice[s.land] || 1))); },
  seen(world) { const S = Survival.S(world); return S && (S.sites || (S.sites = {})); },
  pay(world, n) { const W = world.quest; if ((W.coins || 0) < n) return `You need ${n - (W.coins || 0)} more coins.`; W.coins -= n; return true; },

  /* ---------------------------------------------------------------- shops */
  /** What a shop sells: id, name, price, what it does. */
  stock(world, s) {
    const S = Survival.S(world), X = WorldS.X(world), g = Forage.F(world).gourd, out = [];
    const add = (id, name, base, say, ok = true) => out.push({ id, name, cost: this.price(s, base), say, ok });
    switch (s.kind) {
      case 'general':
        for (const id of ['riceBall', 'driedFish', 'plum']) add('food:' + id, SCFG.food[id].name, SCFG.food[id].cost, SCFG.food[id].say);
        add('rope', 'Rope', 6, 'For shelters, snares, tools and splints.');
        add('wood', 'Bundle of wood (3)', 5, 'Dry firewood, ready to burn or build with.');
        add('torch', 'Torch', 6, 'Lights a night around you and keeps you warmer.');
        add('buy:salt', 'Salt', BUY.salt[1], BUY.salt[2]);
        add('buy:seeds', 'Seeds', BUY.seeds[1], BUY.seeds[2]);
        if (!g.has) add('gourd', 'Gourd', FCFG.gourdCost, `Carries ${FCFG.gourd} drinks of water.`);
        break;
      case 'herbal':
        for (const id in REMEDIES) add('rem:' + id, REMEDIES[id][0], REMEDIES[id][1], REMEDIES[id][3]);
        break;
      case 'smith':
        add('buy:ironKnife', BUY.ironKnife[0], BUY.ironKnife[1], BUY.ironKnife[2], !X.iron.knife);
        add('buy:ironAxe', BUY.ironAxe[0], BUY.ironAxe[1], BUY.ironAxe[2], !X.iron.axe);
        add('buy:arrows', BUY.arrows[0], BUY.arrows[1], BUY.arrows[2]);
        add('buy:needle', BUY.needle[0], BUY.needle[1], BUY.needle[2]);
        { const c = this.repairCost(world); add('repair', 'Repair all your tools', c || 1, c ? 'Every worn tool made as good as new.' : 'Your tools are all in good shape.', c > 0); }
        break;
      case 'trader':
        if (!X.pet) { add('buy:dog', BUY.dog[0], BUY.dog[1], BUY.dog[2]); add('buy:hawk', BUY.hawk[0], BUY.hawk[1], BUY.hawk[2]); }
        if (!X.cloak) add('buy:cloak', BUY.cloak[0], BUY.cloak[1], BUY.cloak[2]);
        add('part:smokedMeat', PARTS.smokedMeat[0], 10, 'Never rots. Ready to eat.');
        add('part:smokedFish', PARTS.smokedFish[0], 9, 'Never rots. Ready to eat.');
        break;
    }
    void S;
    return out;
  },
  repairCost(world) {
    const C = Camp.C(world), X = WorldS.X(world); let n = 0;
    for (const id in C.tools) { const T = TOOLS[id]; if (!T || !T[1] || id === 'arrows' || id === 'torch' || !(C.tools[id] > 0)) continue; const max = T[1] * (X.iron[id] ? 3 : 1); n += Math.max(0, max - C.tools[id]); }
    return Math.ceil(n * 0.25);
  },
  buy(world, s, it) {
    if (!it.ok) return 'Not for sale to you.';
    const W = world.quest, S = Survival.S(world), C = Camp.C(world), [k, id] = it.id.includes(':') ? it.id.split(':') : [it.id, ''];
    if ((W.coins || 0) < it.cost) return `You need ${it.cost - (W.coins || 0)} more coins.`;
    if (k === 'buy') {
      // the village market's goods, at this shop's price
      const B = BUY[id], wasV = W.village, extra = it.cost - B[1];
      W.village = Math.max(0, W.village); W.coins -= extra;
      const r = WorldS.buy(world, id);
      W.village = wasV; if (r !== true) W.coins += extra;
      if (r === true) Sound.play('trade');
      return r;
    }
    W.coins -= it.cost;
    switch (k) {
      case 'food': S.bag[id] = (S.bag[id] || 0) + 1; break;
      case 'rope': Camp.give(world, 'm_rope', 1); break;
      case 'wood': Camp.give(world, 'm_wood', 3); break;
      case 'torch': C.tools.torch = (C.tools.torch || 0) + 1; break;
      case 'gourd': { const g = Forage.F(world).gourd; g.has = true; g.n = 0; break; }
      case 'rem': S.bag['r_' + id] = (S.bag['r_' + id] || 0) + 1; break;
      case 'part': Hunt.give(world, id, 1); break;
      case 'repair': { const X = WorldS.X(world); for (const t in C.tools) { const T = TOOLS[t]; if (T && T[1] && t !== 'arrows' && t !== 'torch' && C.tools[t] > 0) C.tools[t] = T[1] * (X.iron[t] ? 3 : 1); } break; }
    }
    Sound.play('trade'); UI.msg(`${it.name} \u00b7 \u2212${it.cost} coins`, 1400);
    return true;
  },
  /** What a shop pays for one of a part. */
  sellPrice(s, id) { return Math.max(1, Math.round((SELL[id] || 0) * (s.kind === 'trader' ? SITECFG.traderBack : SITECFG.buyBack) * (SITECFG.landPrice[s.land] || 1))); },
  sell(world, s, key, n) {
    const S = Survival.S(world), W = world.quest, id = key.slice(2), p = this.sellPrice(s, id);
    if (!SELL[id] || !(S.bag[key] > 0)) return 'Nothing to sell.';
    n = Math.min(n, S.bag[key]);
    for (let q = 0; q < n; q++) Forage.take1(world, key);
    W.coins = (W.coins || 0) + p * n;
    Sound.play('trade'); UI.msg(`+${p * n} coins`, 1400);
    return true;
  },
  /** Uses a remedy from the Bag on every problem it cures. */
  useRemedy(world, id) {
    const S = Survival.S(world), R = REMEDIES[id], M = Medicine.M(world);
    if (!(S.bag['r_' + id] > 0)) return 'You have none.';
    const hit = M.list.filter((p) => R[2].includes(p.k));
    if (!hit.length) return `${R[0]} cures: ${R[2].map((k) => ILLS[k][0].toLowerCase()).join(', ')}. You have none of those.`;
    S.bag['r_' + id]--;
    for (const p of hit) {
      if (id === 'splintKit' && (p.k === 'armBreak' || p.k === 'legBreak')) { p.set = true; p.setT = world.quest.time; continue; }
      Medicine.cure(world, p);
    }
    Sound.play('heal');
    NinjaUI.tip(id === 'splintKit' && hit.some((p) => p.set) ? 'The bone is set in a splint: it mends in a day.' : `${R[0]}: ${hit.map((p) => ILLS[p.k][0].toLowerCase()).join(', ')} cured.`, 3000);
    return true;
  },

  /* ---------------------------------------------------------------- inns */
  night(world, s) {
    const S = Survival.S(world), h = Ninja.hero(world), cost = this.price(s, SITECFG.night);
    if (S.sleep >= 90 && !Quest.sky(world).night) return 'You are not tired yet. Come back in the evening.';
    if ((world.quest.coins || 0) < cost) return `A room costs ${cost} coins.`;
    h.x = h.px = s.x + 0.6; h.y = h.py = s.y + 0.6;
    S.sleep = Math.min(S.sleep, 89);
    const r = Survival.sleep(world);
    if (r !== true) return r;
    world.quest.coins -= cost;
    S.sleeping.safe = true; S.sleeping.inn = s.id;
    Sound.play('chime'); NinjaUI.tip(`${s.keeper} shows you to a warm room at ${s.name}. Sleep well.`, 3000);
    return true;
  },
  meal(world, s) {
    const S = Survival.S(world), cost = this.price(s, SITECFG.meal);
    if (S.hunger >= 95) return 'You are full.';
    const r = this.pay(world, cost); if (r !== true) return r;
    Forage.feed(world, [45, 18, 12, 14, 14, 10, 20]);
    S.warmth = clamp(S.warmth + 15, 0, 100); S.morale = clamp(S.morale + 8, 0, 100);
    Sound.play('heal'); NinjaUI.tip('A hot bowl of stew, bread and tea. You feel much better.', 2600);
    return true;
  },
  bath(world, s) {
    const S = Survival.S(world), cost = this.price(s, SITECFG.bath), M = Medicine.M(world);
    const r = this.pay(world, cost); if (r !== true) return r;
    S.morale = clamp(S.morale + 20, 0, 100); S.warmth = clamp(S.warmth + 20, 0, 100);
    const rash = M.list.find((p) => p.k === 'rash'); if (rash) Medicine.cure(world, rash);
    Sound.play('water'); NinjaUI.tip(`A hot bath. Your spirits lift${rash ? ' and the rash is gone' : ''}.`, 2600);
    return true;
  },
  step(world, h) {
    if (!this.on(world) || !h) return;
    const S = Survival.S(world), seen = this.seen(world);
    // the first visit to each place
    const s = this.near(world, h, 7);
    if (s && !seen[s.id]) { seen[s.id] = 1; if (!S.tips.sites) { S.tips.sites = 1; NinjaUI.tip(`${SITE_KINDS[s.kind][1]} ${s.name} (${SITE_KINDS[s.kind][0].toLowerCase()}). Walk up to it and tap the button. Monsters keep away from shops and inns.`, 4600); } else UI.msg(`${SITE_KINDS[s.kind][1]} ${s.name}`, 1800); }
    // a night at the inn: a warm bed, and you wake healed
    if (S.sleeping && S.sleeping.inn !== undefined) {
      S.sleep = Math.min(100, S.sleep + (60 / SCFG.sleepFill) * DT);
      S.warmth = Math.min(100, S.warmth + 2 * DT);
      S.innNight = S.sleeping.inn;
    } else if (S.innNight !== undefined && !S.sleeping) {
      const inn = this.list(world)[S.innNight]; S.innNight = undefined;
      for (const u of [h, ...Party.partners(world)]) if (u.alive && u.down <= 0) u.hp = u.maxHp;
      S.morale = clamp(S.morale + 20, 0, 100); S.warmth = 100;
      NinjaUI.tip(`Good morning! You wake rested, warm and healed at ${inn ? inn.name : 'the inn'}.`, 3200);
      Quest.save(world);
    }
  },
};

/* ---------------------------------------------------------------- hooks */
{
  Quest.ext.push({ step: (w, h) => Sites.step(w, h) });
  // which places you have found is kept with the journey
  const sv = Survival.save;
  Survival.save = function (world, d) { sv.call(this, world, d); const S = this.S(world); if (d.surv && S && S.sites) d.surv.sites = S.sites; };
  // monsters leave you alone near a shop or an inn, and sleeping there is safe
  const safe = Camp.safe;
  Camp.safe = function (world, h) { return safe.call(this, world, h) || Sites.safe(world, h); };
  // shop and inn lanterns light the night
  const lights = Camp.lights;
  Camp.lights = function (world) { const out = lights.call(this, world); if (Sites.on(world)) for (const s of Sites.list(world)) out.push({ x: s.x, y: s.y, r: 200 }); return out; };
  // shops and inns are drawn with the camp
  const refresh = Camp.refresh;
  Camp.refresh = function (world) {
    refresh.call(this, world);
    if (!Sites.on(world)) return;
    for (const s of Sites.list(world)) { const pr = isoProject(s.x, s.y, world.map.heightAt(s.x, s.y)); world.campObjs.push({ kind: KIND.CAMP, c: { type: 'site', site: s }, x: s.x, y: s.y, sx: pr[0], sy: pr[1], depth: s.x + s.y + 0.5, id: 'site' + s.id }); }
  };
  // remedies are things in the Bag
  const item = Forage.item;
  Forage.item = function (key) { if (key && key.startsWith('r_') && REMEDIES[key.slice(2)]) return { name: REMEDIES[key.slice(2)][0], days: 99 }; return item.call(this, key); };
}
