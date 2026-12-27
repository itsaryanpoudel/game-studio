/* ============================== NINJA QUEST · SURVIVAL: WATER AND FORAGING ============================== */
/* Phase 2. Fifty plants grow in patches across the five lands. Names and looks never change, but what
   the medicine plants do, and which plant of each look-alike pair is the poisonous one, is reshuffled
   for every journey (from the world's seed). Plants are gathered by hand or with one-thumb timing
   games (climb, dig, wade, thorns, bees, crack), eaten raw or tasted to learn about them, and they rot.
   The five nutrients, the water gourd, bad water and poison also live here. */

const PROPS = ['Binding', 'Cooling', 'Warming', 'Cleansing', 'Numbing', 'Soothing', 'Strengthening', 'Toxic'];
const NUTS = ['protein', 'fat', 'energy', 'vitamins', 'minerals'];
const FCFG = {
  patches: { food: 14, med: 9, useful: 12 },
  regrow: { food: 2, med: 3, poison: 2, useful: 2 },     // days before a picked plant bears again
  shelf: { fruit: 2, mush: 1, med: 3 },                   // days before gathered plants rot (useful plants keep)
  nutFall: 50,                                             // each nutrient store falls this much a day
  lackAfter: 360,                                          // seconds below 20 before a nutrient counts as lacking
  rawWater: 0.3, gut: 150, poison: 120, poisonHp: 0.0045,
  gourd: 3, gourdCost: 18,
};
// name, kind, lands, how it is gathered, form, leaf colour, fruit/flower colour, where it grows, food [hunger, protein, fat, energy, vitamins, minerals, thirst], rot, when
const PLANTS = [
  // ----- food (15)
  ['Moonpear', 'food', [0], 'climb', 'tree', '#4f7d34', '#f1ecc4', 'Tall trees in Green Valley woods.', [14, 0, 0, 10, 12, 0, 4], 'fruit'],
  ['Sunfig', 'food', [0], 'climb', 'tree', '#5d8a2a', '#e8902a', 'High branches in Green Valley. Birds strip them by noon.', [12, 0, 0, 12, 8, 3, 0], 'fruit', 'noon'],
  ['Valley Cress', 'food', [0], 'pick', 'herb', '#5aa63a', '#ffffff', 'Stream banks in Green Valley.', [6, 0, 0, 0, 14, 6, 2], 'fruit', '', 'water'],
  ['Bitter Yam', 'food', [0], 'dig', 'vine', '#3f7a2a', '#9a6a3a', 'Underground in Green Valley; heart-shaped leaves show where. Raw, it can upset your stomach.', [22, 0, 0, 22, 0, 4, 0], 'fruit'],
  ['Rain Morel', 'food', [0, 1], 'pick', 'morel', '#6a4a2a', '#a07a4a', 'Forest floor in the early morning only.', [8, 6, 0, 0, 4, 8, 0], 'mush', 'morning', 'forest'],
  ['Bog Lotus Root', 'food', [1], 'wade', 'lotus', '#3f8a5a', '#f4a6c8', 'In the water of the Misty Swamp. Leeches bite while you dig.', [18, 0, 0, 18, 0, 6, 0], 'fruit', '', 'water'],
  ['Honeyreed', 'food', [1, 0], 'bees', 'reed', '#7a9a3a', '#f0c040', 'Reed beds. Bees nest in it.', [8, 0, 0, 16, 0, 0, 0], 'fruit', '', 'water'],
  ['Wild Rice Grass', 'food', [1], 'wade', 'grass', '#8aa04a', '#e8dc9a', 'Swamp shallows. Slow to harvest: little each time.', [10, 3, 0, 14, 0, 0, 0], 'fruit', '', 'water'],
  ['Ember Plum', 'food', [2], 'thorn', 'bush', '#5a6a2a', '#e0502a', 'Thorn shrubs in Red Canyon. The thorns cut.', [12, 0, 0, 10, 10, 0, 6], 'fruit'],
  ['Stonenut', 'food', [2], 'crack', 'tree', '#6a7a3a', '#8a5a2a', 'Cliff trees in Red Canyon. The shell must be cracked.', [14, 10, 14, 0, 0, 0, 0], 'none'],
  ['Pine Kernel', 'food', [3], 'climb', 'pine', '#2f5a3a', '#7a5030', 'Tall pines of the Snowy Peaks.', [12, 8, 16, 0, 0, 0, 0], 'none', '', 'snow'],
  ['Snowberry', 'food', [3], 'dig', 'bush', '#3a5a4a', '#f4f8ff', 'Under the snow of the Snowy Peaks.', [8, 0, 0, 0, 14, 0, 4], 'fruit', '', 'snow'],
  ['Frostcap', 'food', [3], 'pick', 'mush', '#6a8a9a', '#b8d8f0', 'Snowy Peaks, on every other day only.', [10, 6, 0, 0, 0, 10, 0], 'mush', 'alt', 'snow'],
  ['Duskmelon', 'food', [4], 'pick', 'vine', '#3a5a3a', '#7a4a9a', 'Vines in the Shadow Lands. Ripe only around dusk.', [20, 0, 0, 14, 8, 0, 15], 'fruit', 'dusk'],
  ['Glowgrape', 'food', [4], 'pick', 'vine', '#2a4a4a', '#6af0ff', 'Shadow Lands vines. They glow, and can only be found at night.', [10, 0, 0, 10, 10, 0, 5], 'fruit', 'night'],
  // ----- medicine (15): what they do is reshuffled every journey
  ['Silverleaf', 'med', [0, 3], 'pick', 'herb', '#a8b8b0', '#e8f0f0', 'Open meadows of Green Valley and the Snowy Peaks.'],
  ['Redvein Moss', 'med', [1], 'pick', 'moss', '#4a7a3a', '#c03a2a', 'On stones in the Misty Swamp.'],
  ['Ghostbell', 'med', [1, 4], 'pick', 'bell', '#5a7a6a', '#f0f4f8', 'Damp shade in the swamp and the Shadow Lands.'],
  ['Cloudroot', 'med', [3], 'dig', 'tuft', '#7a9a8a', '#ffffff', 'Snowy Peaks; the root is dug up.', null, '', '', 'snow'],
  ['Ironbark', 'med', [0, 2], 'pick', 'sapling', '#4a5a2a', '#3a3a3a', 'Young trees in the valley and the canyon.'],
  ['Bearpaw Fern', 'med', [0, 1], 'pick', 'fern', '#3a7a2a', '#5a9a3a', 'Forest shade in the valley and the swamp.', null, '', '', 'forest'],
  ['Stillwater Reed', 'med', [1], 'wade', 'reed', '#4a8a8a', '#a0d8d0', 'Still water in the Misty Swamp.', null, '', '', 'water'],
  ['Spiritmint', 'med', [0], 'pick', 'herb', '#4ad06a', '#a07ae0', 'Green Valley meadows.'],
  ['Ashflower', 'med', [4, 2], 'pick', 'flower', '#6a6a6a', '#f08a2a', 'Burnt ground in the Shadow Lands and Red Canyon.'],
  ['Dragonscale Lichen', 'med', [2, 3], 'pick', 'moss', '#8a6a3a', '#e0782a', 'Rocks in the canyon and the peaks.'],
  ['Tigerclaw Vine', 'med', [2], 'thorn', 'vine', '#6a5a2a', '#f0902a', 'Red Canyon. Hooked thorns.'],
  ['Dreamcup', 'med', [4], 'pick', 'flower', '#3a4a5a', '#9a5ad0', 'The Shadow Lands.'],
  ['Kingsalt Weed', 'med', [2], 'pick', 'herb', '#8aa07a', '#f4f4ec', 'Salt flats of Red Canyon.'],
  ['Featherwort', 'med', [3, 0], 'pick', 'herb', '#c0d0b0', '#f0f0e0', 'High slopes of the peaks and the valley.'],
  ['Cranecrest', 'med', [1, 3], 'pick', 'flower', '#4a7a4a', '#e02a3a', 'Swamp edges and mountain lakes.', null, '', '', 'water'],
  // ----- poison look-alikes (10): one plant of each pair is poisonous, which one changes every journey
  ['False Moonpear', 'twin', [0], 'climb', 'tree', '#4f7d34', '#f1ecc4', 'Grows among Moonpear trees.', [14, 0, 0, 10, 12, 0, 4], 'fruit', '', '', 'blush'],
  ['Gravecap', 'twin', [0, 1], 'pick', 'morel', '#5a3a1a', '#8a6a3a', 'Grows among Rain Morels, early in the morning.', [8, 6, 0, 0, 4, 8, 0], 'mush', 'morning', '', 'dark'],
  ['Bloodplum', 'twin', [2], 'thorn', 'bush', '#5a6a2a', '#b02a2a', 'Grows among Ember Plums.', [12, 0, 0, 10, 10, 0, 6], 'fruit', '', '', 'spiky'],
  ['Wolfcress', 'twin', [0], 'pick', 'herb', '#5aa63a', '#ffffff', 'Grows among Valley Cress.', [6, 0, 0, 0, 14, 6, 2], 'fruit', '', '', 'jagged'],
  ['Mire Lotus', 'twin', [1], 'wade', 'lotus', '#3f8a5a', '#f4f0f4', 'Grows among Bog Lotus.', [18, 0, 0, 18, 0, 6, 0], 'fruit', '', '', 'purple'],
  ['Snakefig', 'twin', [0], 'climb', 'tree', '#5d8a2a', '#e8902a', 'Grows among Sunfig trees.', [12, 0, 0, 12, 8, 3, 0], 'fruit', 'noon', '', 'stripe'],
  ['Shadeberry', 'twin', [3], 'dig', 'bush', '#3a5a4a', '#dce8ff', 'Grows among Snowberries.', [8, 0, 0, 0, 14, 0, 4], 'fruit', '', '', 'blue'],
  ['Hollowroot', 'twin', [3], 'dig', 'tuft', '#7a9a8a', '#ffffff', 'Grows among Cloudroot.', null, '', '', '', 'purple'],
  ['Mourningbell', 'twin', [1, 4], 'pick', 'bell', '#5a7a6a', '#f0f4f8', 'Grows among Ghostbells.', null, '', '', '', 'rim'],
  ['Witchgrape', 'twin', [4], 'pick', 'vine', '#2a4a4a', '#c06aff', 'Grows among Glowgrapes, at night.', [10, 0, 0, 10, 10, 0, 5], 'fruit', 'night', '', 'blue'],
  // ----- useful (10): for tools, rope, fire and building (used from the camp phase on)
  ['Hempvine', 'useful', [0, 1], 'pick', 'vine', '#4a8a3a', '#7aa04a', 'Valley and swamp. Fibre for rope, bandages and snares.'],
  ['Pitch Pine', 'useful', [3, 0], 'pick', 'pine', '#2f5a3a', '#e0a040', 'Peaks and valley. Resin for torches, glue and waterproofing.'],
  ['Lathergrass', 'useful', [0, 1], 'pick', 'grass', '#7ab05a', '#ffffff', 'Wet meadows. Soap that cleans wounds.', null, '', '', 'water'],
  ['Bluedye Shrub', 'useful', [0], 'pick', 'bush', '#3a6a5a', '#3a5ad0', 'Green Valley. Dye, good for trading.'],
  ['Flintgrass', 'useful', [2, 0], 'pick', 'grass', '#c0a04a', '#e0c870', 'Dry ground. Tinder that lights a fire.'],
  ['Paper Reed', 'useful', [1], 'wade', 'reed', '#6a9a4a', '#d8e0a0', 'Swamp water. Journal pages and bandage wraps.', null, '', '', 'water'],
  ['Waxberry', 'useful', [4, 1], 'pick', 'bush', '#4a5a4a', '#c8c8b8', 'Shadow Lands and swamp. Wax for candles and salves.'],
  ['Iron Thorn', 'useful', [2, 4], 'thorn', 'bush', '#3a3a3a', '#8a8a9a', 'Canyon and Shadow Lands. Hooks and needles.'],
  ['Bamboo', 'useful', [1, 0], 'pick', 'bamboo', '#6aa03a', '#a0c860', 'Swamp and valley. Water flasks, arrows and building.', null, '', '', 'water'],
  ['Cotton Puff', 'useful', [0, 2], 'pick', 'puff', '#5a7a3a', '#ffffff', 'Valley and canyon. Warm lining and soft bandages.'],
].map((a, id) => ({ id, name: a[0], kind: a[1], lands: a[2], get: a[3], form: a[4], leaf: a[5], acc: a[6], where: a[7], food: a[8] || null, rot: a[9] || (a[1] === 'med' || a[1] === 'twin' ? 'med' : a[1] === 'useful' ? 'none' : 'fruit'), when: a[10] || '', place: a[11] || '', mark: a[12] || '' }));
const PIDX = Object.fromEntries(PLANTS.map((p) => [p.name, p.id]));
// each look-alike and the plant it copies
const TWINS = [['False Moonpear', 'Moonpear'], ['Gravecap', 'Rain Morel'], ['Bloodplum', 'Ember Plum'], ['Wolfcress', 'Valley Cress'], ['Mire Lotus', 'Bog Lotus Root'], ['Snakefig', 'Sunfig'], ['Shadeberry', 'Snowberry'], ['Hollowroot', 'Cloudroot'], ['Mourningbell', 'Ghostbell'], ['Witchgrape', 'Glowgrape']].map(([a, b]) => [PIDX[a], PIDX[b]]);
for (const [a, b] of TWINS) { PLANTS[a].twin = b; PLANTS[b].twin = a; }
KIND.PLANT = 31;
// what the shop food gives
Object.assign(SCFG.food.riceBall, { nut: { energy: 25, minerals: 3 } });
Object.assign(SCFG.food.driedFish, { nut: { protein: 25, fat: 10, minerals: 12 } });
Object.assign(SCFG.food.plum, { nut: { vitamins: 12, minerals: 8 } });

const Forage = {
  /* ---------------------------------------------------------------- this journey's secrets */
  secrets(seed) {
    const rng = new RNG(((seed >>> 0) ^ 0x2f6b9e37) >>> 0);
    const props = PLANTS.map(() => []), poison = new Set();
    // medicine: every helpful property on at least two plants, a few with two, two of them also Toxic
    const meds = rng.shuffle(PLANTS.filter((p) => p.kind === 'med').map((p) => p.id));
    const bag = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 0, 1, 2, 3, 4, 5, 6, ...[0, 1, 2, 3, 4, 5, 6].filter(() => rng.chance(0.4))]);
    meds.forEach((id, k) => props[id].push(bag[k % bag.length]));
    for (let k = meds.length; k < bag.length; k++) { const id = meds[k % meds.length]; if (props[id].length < 2 && !props[id].includes(bag[k])) props[id].push(bag[k]); }
    for (const id of meds.slice(0, 2)) if (props[id].length < 2) props[id].push(7);
    // which plant of each pair is poisonous; the safe one carries the medicine or the food
    for (const [twin, real] of TWINS) {
      const bad = rng.chance(0.5) ? twin : real, good = bad === twin ? real : twin;
      poison.add(bad);
      props[bad] = [7];
      if (PLANTS[real].kind === 'med') { props[good] = props[real].filter((p) => p !== 7); if (!props[good].length) props[good] = [rng.int(0, 6)]; }
    }
    return { props, poison };
  },
  isPoison(world, id) { return world.forage.poison.has(id); },
  /** What a plant really is in this journey: food, medicine, poison or useful. */
  real(world, id) { const p = PLANTS[id]; return this.isPoison(world, id) ? 'poison' : p.kind === 'twin' ? PLANTS[p.twin].kind : p.kind; },

  /* ---------------------------------------------------------------- where the plants grow */
  build(world) {
    if (world.forage) return world.forage;
    const map = world.map, N = map.N, Q = map.quest, seed = world.setup.seed >>> 0;
    const rng = new RNG((seed ^ 0x51a7e5ed) >>> 0);
    const plantAt = new Int32Array(N * N).fill(-1), spots = [], patches = PLANTS.map(() => []);
    const land = Q.land, ter = map.terrain;
    const wet = (i, j, r) => { for (let b = j - r; b <= j + r; b++) for (let a = i - r; a <= i + r; a++) if (a >= 0 && b >= 0 && a < N && b < N && ter[b * N + a] <= T.SHALLOW) return true; return false; };
    const free = (i, j) => { if (i < 3 || j < 3 || i >= N - 3 || j >= N - 3) return false; const k = j * N + i; return ter[k] > T.SHALLOW && ter[k] !== T.ICE && map.anchor[k] < 0 && map.blocker[k] < 0 && plantAt[k] < 0 && !Q.road[k]; };
    const nearVillage = (i, j) => Q.villages.some((v) => Math.abs(v.x - i) < 9 && Math.abs(v.y - j) < 9);
    const suits = (p, i, j) => {
      const t = ter[j * N + i];
      if (p.place === 'water') return wet(i, j, 2);
      if (p.place === 'forest') return t === T.FOREST || map.anchor[j * N + i - 1] >= 0;
      if (p.place === 'snow') return t === T.SNOW;
      return true;
    };
    const add = (p, i, j) => {
      const k = j * N + i, id = spots.length, x = i + 0.5 + (hash2(i, j, 71) - 0.5) * 0.3, y = j + 0.5 + (hash2(i, j, 72) - 0.5) * 0.3;
      const pr = isoProject(x, y, map.heightAt(x, y));
      spots.push({ id, kind: KIND.PLANT, p: p.id, i, j, x, y, sx: pr[0], sy: pr[1], depth: x + y, h: hash2(i, j, 73), land: land[k] });
      plantAt[k] = id;
    };
    const patch = (p, ci, cj, n) => {
      let made = 0;
      for (let t = 0; t < n * 6 && made < n; t++) {
        const i = ci + rng.int(-3, 3), j = cj + rng.int(-3, 3);
        if (free(i, j) && (p.place !== 'water' || wet(i, j, 2))) { add(p, i, j); made++; }
      }
      if (made) patches[p.id].push([ci, cj]);
    };
    const find = (p, L, near) => {
      for (let t = 0; t < 500; t++) {
        const i = near ? near.x + rng.int(-near.r, near.r) : rng.int(8, N - 8), j = near ? near.y + rng.int(-near.r, near.r) : rng.int(8, N - 8);
        if (i < 4 || j < 4 || i >= N - 4 || j >= N - 4 || land[j * N + i] !== L || !free(i, j) || nearVillage(i, j)) continue;
        if (t < 380 && !suits(p, i, j)) continue;
        return [i, j];
      }
      return null;
    };
    // a little to eat close to home: yams, honeyreed and moonpears near the first village
    const st = Q.start, home = { x: Math.round(st.x), y: Math.round(st.y), r: 34 };
    for (const [name, n] of [['Bitter Yam', 2], ['Honeyreed', 1], ['Moonpear', 2], ['Spiritmint', 1], ['Flintgrass', 1], ['Hempvine', 1]]) {
      const p = PLANTS[PIDX[name]];
      for (let q = 0; q < n; q++) { const at = find(p, 0, home); if (at) patch(p, at[0], at[1], rng.int(3, 5)); }
    }
    for (const p of PLANTS) {
      if (p.kind === 'twin') continue;
      const per = FCFG.patches[p.kind] * (p.lands.length > 1 ? 0.7 : 1);
      p.lands.forEach((L, q) => {
        const n = Math.round(per * (q ? 0.8 : 1));
        for (let c = 0; c < n; c++) { const at = find(p, L); if (at) patch(p, at[0], at[1], rng.int(2, 5)); }
      });
    }
    // look-alikes grow among the plants they copy
    for (const [twin, real] of TWINS) {
      const p = PLANTS[twin];
      for (const [ci, cj] of patches[real]) if (rng.chance(0.5)) patch(p, ci, cj, rng.int(1, 3));
    }
    const sec = this.secrets(seed);
    world.forage = { spots, plantAt, props: sec.props, poison: sec.poison };
    world.plants = spots; world.plantAt = plantAt;
    return world.forage;
  },

  /* ---------------------------------------------------------------- state saved with the journey */
  fresh() {
    return { nut: { protein: 70, fat: 70, energy: 70, vitamins: 70, minerals: 70 }, lack: { protein: 0, fat: 0, energy: 0, vitamins: 0, minerals: 0 }, picked: {}, jr: {}, fresh: {}, gourd: { has: true, n: 3, raw: false }, sick: { gut: 0, pois: 0 }, rotT: 0 };
  },
  F(world) { const S = Survival.S(world); return S && (S.fg || (S.fg = this.fresh())); },
  init(world) { const S = Survival.S(world); if (S) S.fg = this.fresh(); if (Survival.on(world)) this.build(world); },
  save(world, d) { const S = Survival.S(world); if (S && S.on && S.fg) d.forage = S.fg; },
  apply(world, d) {
    const S = Survival.S(world);
    if (!S) return;
    S.fg = Object.assign(this.fresh(), d.forage || {});
    if (S.on) this.build(world);
  },

  /* ---------------------------------------------------------------- ripe or not */
  ripe(world, s) {
    const F = this.F(world), W = world.quest, p = PLANTS[s.p], dl = QCFG.dayLen;
    const at = F.picked[s.id];
    if (at !== undefined && W.time - at < FCFG.regrow[p.kind === 'twin' ? 'poison' : p.kind] * dl) return false;
    const t = W.time % dl, day = Math.floor(W.time / dl);
    switch (p.when) {
      case 'night': return t >= QCFG.night || t < QCFG.dawn;
      case 'dusk': return t >= QCFG.dusk - 90 && t < QCFG.night + 60;
      case 'morning': return t >= QCFG.dawn && t < QCFG.dawn + 240;
      case 'noon': return t < dl / 2;
      case 'alt': return (day + Math.floor(s.h * 2)) % 2 === 0;
      default: return true;
    }
  },
  /** The nearest ripe plant within reach, if any. */
  near(world, h) {
    const fg = world.forage;
    if (!fg || !h) return null;
    const N = world.map.N, ci = Math.floor(h.x), cj = Math.floor(h.y);
    let best = null, bd = 1.5;
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const id = fg.plantAt[j * N + i]; if (id < 0) continue;
      const s = fg.spots[id], d = Math.hypot(s.x - h.x, s.y - h.y);
      if (d < bd && this.ripe(world, s)) { bd = d; best = s; }
    }
    return best;
  },

  /* ---------------------------------------------------------------- gathering */
  /** Starts gathering a plant: by hand, or with a timing game. */
  gather(world, s) {
    const h = Ninja.hero(world), p = PLANTS[s.p];
    if (!h || h.down > 0 || !this.ripe(world, s)) return 'Nothing to gather here.';
    if (Quest.foesNear(world, h, 6)) return 'Monsters are too close.';
    this.see(world, s.p, s.land);
    if (p.get === 'pick') { this.take(world, s, p.name === 'Wild Rice Grass' ? 1 : 2); Sound.play('forage'); return true; }
    if (typeof SurvivalUI !== 'undefined' && SurvivalUI.mini) SurvivalUI.mini(p.get, p.name, (grade, misses) => this.done(world, s, grade, misses));
    return true;
  },
  /** A timing game ended: 0 failed, 1 poor, 2 good, 3 perfect. Each miss may hurt. */
  done(world, s, grade, misses) {
    const h = Ninja.hero(world), p = PLANTS[s.p];
    const hurt = { climb: 0.06, thorn: 0.03, bees: 0.04, wade: 0.035, dig: 0, crack: 0 }[p.get] || 0;
    if (h && misses && hurt) {
      h.hp = Math.max(1, h.hp - h.maxHp * hurt * (p.get === 'climb' ? (grade ? 0 : 1) : misses)); h.hurtAt = world.tick; h.flinch = 0.3;
      const why = { climb: 'You slipped and fell from the tree.', thorn: 'The thorns cut your hands.', bees: 'Bees stung you!', wade: 'A leech bit you.' }[p.get];
      if (why && (p.get !== 'climb' || !grade)) NinjaUI.tip(why, 2200);
    }
    if (!grade) { Sound.play('denied'); if (p.get === 'crack') this.markPicked(world, s); return; }
    const n = p.name === 'Wild Rice Grass' ? 1 : grade;
    this.take(world, s, n);
    Sound.play(grade === 3 ? 'chime' : 'forage');
    if (grade === 3) NinjaUI.tip(`Perfect! ${n} ${p.name}.`, 1800);
  },
  markPicked(world, s) { this.F(world).picked[s.id] = world.quest.time; },
  take(world, s, n) {
    const S = Survival.S(world), F = this.F(world), p = PLANTS[s.p], key = 'p' + s.p;
    this.markPicked(world, s);
    S.bag[key] = (S.bag[key] || 0) + n;
    if (p.rot !== 'none') { const a = F.fresh[key] || (F.fresh[key] = []); for (let k = 0; k < n; k++) a.push(Math.round(world.quest.time)); }
    world.ninja.fx.push({ kind: 'ring', x: s.x, y: s.y, t: 0, life: 0.4, r: 0.7, color: '#a8f07a' });
    UI.msg(`+${n} ${p.name}`, 1400);
  },
  see(world, id, land) { const j = this.jr(world, id); if (!j.seen) { j.seen = 1; j.land = land; } },
  jr(world, id) { const F = this.F(world); return F.jr[id] || (F.jr[id] = { seen: 0, props: [], safe: 0, from: [] }); },
  /** Learns something about a plant, and says where it was learned. */
  learn(world, id, what, from) {
    const j = this.jr(world, id);
    if (what === 'safe' || what === 'poison') { if (j.safe) return false; j.safe = what === 'safe' ? 1 : -1; }
    else { if (j.props.includes(what)) return false; j.props.push(what); }
    if (from && !j.from.includes(from)) j.from.push(from);
    return true;
  },

  /* ---------------------------------------------------------------- eating and tasting */
  take1(world, key) {
    const S = Survival.S(world), F = this.F(world);
    if (!(S.bag[key] > 0)) return false;
    S.bag[key]--; if (F.fresh[key] && F.fresh[key].length) F.fresh[key].shift();
    return true;
  },
  feed(world, food, nut) {
    const S = Survival.S(world), F = this.F(world);
    S.hunger = clamp(S.hunger + (food[0] || 0), 0, 100);
    S.thirst = clamp(S.thirst + (food[6] || 0), 0, 100);
    const n = nut || { protein: food[1], fat: food[2], energy: food[3], vitamins: food[4], minerals: food[5] };
    for (const k of NUTS) F.nut[k] = clamp(F.nut[k] + (n[k] || 0), 0, 100);
  },
  eat(world, id) {
    const p = PLANTS[id], key = 'p' + id, h = Ninja.hero(world), S = Survival.S(world), F = this.F(world);
    if (!(S.bag[key] > 0)) return `You have no ${p.name} left.`;
    const kind = this.real(world, id);
    if (kind === 'useful') return `${p.name} is not food. ${p.where.split('. ').slice(1).join('. ')}`;
    this.take1(world, key);
    if (kind === 'poison') { this.poison(world, FCFG.poison, `${p.name} was poisonous!`); this.learn(world, id, 'poison', 'eaten'); return true; }
    if (kind === 'food') {
      const food = p.food || PLANTS[p.twin].food;
      this.feed(world, food);
      S.morale = clamp(S.morale + 2, 0, 100);
      this.learn(world, id, 'safe', 'eaten');
      if (p.name === 'Bitter Yam' && Math.random() < 0.5) { F.sick.gut = Math.max(F.sick.gut, 90); NinjaUI.tip('Raw yam: your stomach turns. (Cooking will fix this, once you have a fire.)', 3200); }
      Sound.play('heal');
      return true;
    }
    // medicine eaten raw: some effects are felt at once, and those properties are learned
    const props = world.forage.props[id], felt = [];
    S.hunger = clamp(S.hunger + 2, 0, 100);
    for (const k of props) {
      const name = PROPS[k];
      if (name === 'Warming') { S.warmth = clamp(S.warmth + 15, 0, 100); felt.push(name); }
      else if (name === 'Cooling') { S.warmth = clamp(S.warmth - 8, 0, 100); felt.push(name); }
      else if (name === 'Soothing') { S.morale = clamp(S.morale + 10, 0, 100); felt.push(name); }
      else if (name === 'Strengthening') { S.stamina = 100; felt.push(name); }
      else if (name === 'Cleansing') { if (F.sick.gut > 0 || F.sick.pois > 0) felt.push(name); F.sick.gut = Math.max(0, F.sick.gut - 60); F.sick.pois = Math.max(0, F.sick.pois - 40); }
      else if (name === 'Toxic') { this.poison(world, 40, `${p.name} makes you sick.`); felt.push(name); }
    }
    for (const f of felt) this.learn(world, id, PROPS.indexOf(f), 'eaten');
    NinjaUI.tip(felt.length ? `You eat the ${p.name}: ${felt.map((f) => FEEL[f]).join(' ')}` : `You eat the ${p.name}. Nothing you can feel.`, 3200);
    Sound.play('heal');
    return true;
  },
  /** A tiny bite: reveals one thing about the plant. */
  taste(world, id) {
    const p = PLANTS[id], key = 'p' + id, S = Survival.S(world), j = this.jr(world, id);
    if (!(S.bag[key] > 0)) return `You have no ${p.name} left.`;
    const kind = this.real(world, id), props = world.forage.props[id];
    if (kind === 'useful') return `${p.name} is not food. ${p.where.split('. ').slice(1).join('. ')}`;
    if (kind === 'food' || kind === 'poison' || p.kind === 'twin' || p.twin !== undefined) {
      if (j.safe) { if (kind !== 'med' || props.every((k) => j.props.includes(k))) return 'You already know what this plant is.'; }
      else {
        this.take1(world, key);
        if (kind === 'poison') { this.learn(world, id, 'poison', 'tasted'); this.poison(world, 20, `Bitter and burning: ${p.name} is POISONOUS this journey.`); }
        else { this.learn(world, id, 'safe', 'tasted'); NinjaUI.tip(`It tastes fine: ${p.name} is safe to eat.`, 3000); }
        Sound.play('tap');
        return true;
      }
    }
    const unknown = props.filter((k) => !j.props.includes(k));
    if (!unknown.length) return 'You have learned all a taste can tell.';
    this.take1(world, key);
    const k = unknown[Math.floor(Math.random() * unknown.length)];
    this.learn(world, id, k, 'tasted');
    if (kind === 'med' && !j.safe) j.safe = 1;
    if (k === 7) this.poison(world, 20, `${p.name}: Toxic! You spit it out, but feel sick.`);
    else NinjaUI.tip(`${p.name}: ${PROPS[k]}. ${TASTE[PROPS[k]]}`, 3400);
    Sound.play('tap');
    return true;
  },
  poison(world, secs, text) {
    const F = this.F(world), S = Survival.S(world);
    F.sick.pois = Math.max(F.sick.pois, secs);
    S.thirst = clamp(S.thirst - 12, 0, 100); S.hunger = clamp(S.hunger - 8, 0, 100); S.morale = clamp(S.morale - 12, 0, 100);
    if (text) NinjaUI.tip(text, 3400);
    Sound.play('hit');
  },

  /* ---------------------------------------------------------------- water */
  fill(world) {
    const F = this.F(world), h = Ninja.hero(world);
    if (!F.gourd.has) return 'You have no gourd. Villages sell them.';
    if (!Survival.canDrink(world, h)) return 'No water here.';
    if (F.gourd.n >= FCFG.gourd && !(F.gourd.raw && world.quest.village >= 0)) return 'Your gourd is full.';
    const well = world.quest.village >= 0;
    F.gourd.raw = !well;          // a village well is clean; any river water makes the whole gourd unsafe
    F.gourd.n = FCFG.gourd;
    Sound.play('water');
    NinjaUI.tip(well ? 'Gourd filled with clean well water.' : 'Gourd filled with river water. It may make you sick unless boiled.', 2600);
    return true;
  },
  sip(world) {
    const F = this.F(world), S = Survival.S(world);
    if (!F.gourd.has || F.gourd.n <= 0) return 'Your gourd is empty.';
    if (S.thirst >= 99) return 'You are not thirsty.';
    F.gourd.n--; S.thirst = Math.min(100, S.thirst + SCFG.drink);
    if (F.gourd.raw) this.badWater(world);
    if (!F.gourd.n) F.gourd.raw = false;
    Sound.play('heal');
    return true;
  },
  badWater(world) {
    const F = this.F(world);
    if (Math.random() < FCFG.rawWater) { F.sick.gut = Math.max(F.sick.gut, FCFG.gut); NinjaUI.tip('Bad water: your stomach is upset. You will tire, hunger and thirst faster for a while.', 3600); }
  },
  buyGourd(world) {
    const W = world.quest, F = this.F(world);
    if (F.gourd.has) return 'You already have a gourd.';
    if (W.village < 0) return 'Gourds are sold in villages.';
    if (W.coins < FCFG.gourdCost) return `You need ${FCFG.gourdCost - W.coins} more coins.`;
    W.coins -= FCFG.gourdCost; Object.assign(F.gourd, { has: true, n: FCFG.gourd, raw: false });
    Sound.play('select');
    return true;
  },
  /** A torn note in a chest: one plant's secret for this journey. */
  note(world, from) {
    const fg = world.forage, opts = [];
    for (const p of PLANTS) {
      const j = this.jr(world, p.id), kind = this.real(world, p.id);
      if ((p.twin !== undefined) && !j.safe) opts.push([p.id, kind === 'poison' ? 'poison' : 'safe']);
      for (const k of fg.props[p.id]) if (kind !== 'poison' && !j.props.includes(k)) opts.push([p.id, k]);
    }
    if (!opts.length) return null;
    const [id, what] = opts[Math.floor(Math.random() * opts.length)];
    this.learn(world, id, what, from || 'note');
    const name = PLANTS[id].name;
    return what === 'poison' ? `${name} is poisonous.` : what === 'safe' ? `${name} is safe to eat.` : `${name} is ${PROPS[what]}.`;
  },

  /** The name of a Bag item and how many days it keeps fresh. */
  item(key) {
    if (key[0] === 'p') { const p = PLANTS[+key.slice(1)]; return { name: p.name, days: FCFG.shelf[p.rot] || 99 }; }
    if (key.startsWith('a_') && typeof PARTS !== 'undefined') { const P = PARTS[key.slice(2)]; return { name: P[0], days: P[2] || 99 }; }
    if (key.startsWith('m_') && typeof MATS !== 'undefined' && MATS[key.slice(2)]) return { name: MATS[key.slice(2)][0], days: 99 };
    return { name: key, days: 99 };
  },
  /* ---------------------------------------------------------------- every tick */
  step(world, h) {
    if (!Survival.on(world) || !h) return;
    const S = Survival.S(world), F = this.F(world), W = world.quest, N = world.ninja;
    if (!world.forage) this.build(world);
    if (S.over || h.down > 0) return;
    // the five nutrients
    const fall = (FCFG.nutFall / QCFG.dayLen) * DT * (S.sleeping ? 0.6 : 1);
    let lacking = 0, well = true;
    for (const k of NUTS) {
      F.nut[k] = Math.max(0, F.nut[k] - fall);
      F.lack[k] = F.nut[k] < 20 ? F.lack[k] + DT : 0;
      if (F.lack[k] > FCFG.lackAfter) lacking++;
      if (F.nut[k] < 50) well = false;
    }
    const lack = (k) => F.lack[k] > FCFG.lackAfter;
    h.wellFed = well;
    if (lack('protein')) { h.moraleK *= 0.85; h.regenK *= 0.5; }
    if (lack('vitamins')) { h.regenK *= 0.5; S.morale = Math.max(0, S.morale - 0.02 * DT); }
    if (lack('fat') && W.village < 0 && W.shrine < 0) S.warmth = Math.max(0, S.warmth - 0.07 * DT);
    if (lack('energy') && h.sprinting) S.stamina = Math.max(0, S.stamina - 6 * DT);
    if (lack('minerals')) N.ki = Math.max(0, N.ki - CONFIG.ninja.kiRegen * DT * 0.5);
    if (well) { h.regenK *= 1.5; N.ki = Math.min(CONFIG.ninja.kiMax, N.ki + CONFIG.ninja.kiRegen * DT * 0.25); }
    // sickness
    if (F.sick.gut > 0) {
      F.sick.gut -= DT;
      S.hunger = Math.max(0, S.hunger - (50 / SCFG.empty.hunger) * DT); S.thirst = Math.max(0, S.thirst - (50 / SCFG.empty.thirst) * DT);
      S.stamina = Math.max(0, S.stamina - 3 * DT); S.morale = Math.max(0, S.morale - 0.05 * DT);
    }
    if (F.sick.pois > 0) {
      F.sick.pois -= DT;
      S.morale = Math.max(0, S.morale - 0.08 * DT); h.regenK = 0;
      for (const u of [h, ...Party.partners(world)].slice(0, 1)) {
        u.hp -= u.maxHp * FCFG.poisonHp * DT; u.hurtAt = world.tick;
        if (u.hp <= 0) { u.hp = 0; Ninja.heroDown(world, u); }
      }
    }
    // rotting
    if ((F.rotT -= DT) <= 0) {
      F.rotT = 2;
      for (const key in F.fresh) {
        const info = this.item(key), life = info.days * QCFG.dayLen, a = F.fresh[key], p = info;
        let gone = 0;
        while (a.length && W.time - a[0] > life) { a.shift(); gone++; }
        if (gone) {
          S.bag[key] = Math.max(0, (S.bag[key] || 0) - gone);
          if (!S.tips.rot) { S.tips.rot = 1; NinjaUI.tip(`Your ${p.name} rotted. Fresh food lasts about ${info.days} day${info.days > 1 ? 's' : ''}. Drying and smoking will keep it (camp).`, 4200); }
          else UI.msg(`${gone} ${p.name} rotted.`, 1800);
        }
      }
    }
  },
};
const FEEL = { Warming: 'Warmth spreads through you (Warming).', Cooling: 'A cool feeling (Cooling).', Soothing: 'You feel calmer (Soothing).', Strengthening: 'New strength in your legs (Strengthening).', Cleansing: 'Your stomach settles (Cleansing).', Toxic: 'It burns: Toxic!' };
const TASTE = { Binding: 'It dries the mouth: good for stopping bleeding.', Cooling: 'A cool, minty bite: good against fever and burns.', Warming: 'A hot, peppery bite: good against cold.', Cleansing: 'Sharp and clean: good for bad stomachs and dirty wounds.', Numbing: 'Your tongue goes numb: good against pain.', Soothing: 'Mild and calming: good for nerves, coughs and sleep.', Strengthening: 'Rich and earthy: builds strength.', Toxic: 'Poison.' };

/* ---------------------------------------------------------------- hooks */
{
  Quest.ext.push({ init: (w) => Forage.init(w), step: (w, h) => Forage.step(w, h), save: (w, d) => Forage.save(w, d), apply: (w, d) => Forage.apply(w, d) });
  // river and lake water can make you sick; village wells are safe
  const drink = Survival.drink, eat = Survival.eat, adopt = Survival.adopt;
  Survival.drink = function (world) {
    const r = drink.call(this, world);
    if (r === true && world.quest.village < 0) Forage.badWater(world);
    return r;
  };
  Survival.eat = function (world, id) {
    if (id[0] === 'p') return Forage.eat(world, +id.slice(1));
    const F = SCFG.food[id], r = eat.call(this, world, id);
    if (r === true && F && F.nut) Forage.feed(world, [0, 0, 0, 0, 0, 0, 0], F.nut);
    return r;
  };
  Survival.adopt = function (world) { const S = Survival.S(world); adopt.call(this, world); S.fg = Forage.fresh(); Forage.build(world); };
  // a chest may hold a torn note with one plant's secret
  const open = Story.openChest;
  Story.openChest = function (world, c) {
    open.call(this, world, c);
    if (!Survival.on(world) || hash2(c.id, world.setup.seed >>> 0, 77) > 0.45) return;
    const say = Forage.note(world, 'note');
    if (say) setTimeout(() => { if (Game.world === world) NinjaUI.tip(`A torn note in the chest: \u201c${say}\u201d It is in your journal.`, 4600); }, 1600);
  };
}
