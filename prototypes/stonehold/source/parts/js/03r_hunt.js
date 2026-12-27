/* ============================== NINJA QUEST · SURVIVAL: HUNTING ============================== */
/* Phase 3. Wild animals live in each land around the ninja. They sense him by sight, by sound (tilt
   the stick only a little to sneak; sprinting is loud) and by scent (the wind carries it: come at
   them with the wind in your face). Prey runs; a wounded animal slows and leaves a blood trail;
   boars charge, badgers fight when cornered, bears guard, tigers lie in ambush, and wolves and wild
   dogs hunt in packs. A kill is butchered for meat and parts. Fish are caught with a timing game. */

// part id: name, food when raw [hunger, protein, fat, energy, vitamins, minerals, thirst], days before it rots (0 keeps), what it is for
const PARTS = {
  meat: ['Raw meat', [12, 22, 6, 0, 0, 4, 0], 2, 'Eat it cooked: raw meat can make you sick. Village kitchens cook for 2 coins.'],
  fatMeat: ['Fatty meat', [14, 14, 22, 0, 0, 2, 0], 2, 'Rich in fat for cold days. Cook it first.'],
  fish: ['Raw fish', [10, 18, 6, 0, 2, 6, 0], 1, 'Cook it first: raw fish can make you sick.'],
  liver: ['Liver', [6, 10, 4, 0, 18, 18, 0], 1, 'Full of vitamins and minerals.'],
  eggs: ['Eggs', [10, 12, 8, 2, 4, 2, 0], 3, 'Safe raw, better cooked.'],
  cookedMeat: ['Cooked meat', [28, 22, 8, 4, 0, 4, 0], 2, 'Safe and filling.'],
  cookedFat: ['Cooked fatty meat', [30, 14, 22, 6, 0, 2, 0], 2, 'Safe, rich and warming.'],
  cookedFish: ['Cooked fish', [22, 18, 6, 2, 2, 6, 0], 2, 'Safe and good for you.'],
  spiritMeat: ['Spirit meat', [24, 20, 10, 14, 14, 14, 0], 3, 'Glowing meat of the Spirit Stag. Fills your Ki.'],
  fur: ['Fur', null, 0, 'Warm clothing and bedding (camp).'],
  warmFur: ['Warm wolf fur', null, 0, 'The warmest clothing (camp).'],
  hide: ['Hide', null, 0, 'Leather for bags, shelter and clothes (camp).'],
  pelt: ['Tiger pelt', null, 0, 'A prized pelt: warm, and worth a fortune in trade.'],
  feathers: ['Feathers', null, 0, 'Fletching for arrows (camp).'],
  stormFeather: ['Storm feather', null, 0, 'Crackles with lightning: arrows that strike harder.'],
  antler: ['Antler', null, 0, 'Tool handles and medicine.'],
  spiritAntler: ['Spirit antler', null, 0, 'A rare treasure full of Ki.'],
  sinew: ['Sinew', null, 0, 'Bowstrings and stitching (camp).'],
  tusk: ['Tusk', null, 0, 'Tools and trade.'],
  horn: ['Horn', null, 0, 'Cups, tools and trade.'],
  fang: ['Fang', null, 0, 'Arrowheads and charms.'],
  claw: ['Claw', null, 0, 'Hooks, charms and trade.'],
  scales: ['Scales', null, 0, 'Light armour pieces (camp).'],
  venom: ['Venom sac', null, 0, 'Dried and mixed, it makes antivenom (medicine).'],
  snakeskin: ['Snakeskin', null, 0, 'Bindings and trade.'],
  frogskin: ['Frog skin', null, 0, 'Medicine.'],
  slime: ['Salamander slime', null, 0, 'Medicine for burns.'],
  bile: ['Bear bile', null, 0, 'Strongly Cleansing, but Toxic (medicine).'],
  bearFat: ['Bear fat', null, 0, 'Warming; the base for salves (medicine).'],
  bones: ['Bones', null, 0, 'Broth that strengthens (kitchen), needles and hooks.'],
};
const COOK = { meat: 'cookedMeat', fatMeat: 'cookedFat', fish: 'cookedFish' };
// key, name, lands, form, size, colours [body, belly, dark], health, walk, run, senses [sight, hearing, smell], behaviour, bite, pack, when, weight, parts
const WILD = [
  ['rabbit', 'Rabbit', [0], 'hare', 0.45, ['#9a8268', '#e8dcc8', '#5a4838'], 30, 0.9, 4.2, [6, 8, 5], 'zigzag', 0, [1, 2], '', 10, [['meat', 1], ['fur', 1]]],
  ['pheasant', 'Pheasant', [0], 'bird', 0.5, ['#8a4a2a', '#c08a4a', '#2a5a4a'], 25, 0.8, 5, [7, 7, 3], 'fly', 0, [1, 2], 'day', 7, [['meat', 1], ['feathers', 2], ['eggs', 1]]],
  ['squirrel', 'Squirrel', [0, 3], 'squirrel', 0.32, ['#a0582a', '#e8c8a0', '#5a2a10'], 15, 1, 4.5, [6, 7, 4], 'climb', 0, [1, 1], 'day', 6, [['meat', 1], ['fur', 1]]],
  ['frog', 'Frog', [1], 'frog', 0.3, ['#4a8a3a', '#c8d890', '#2a4a1a'], 10, 0.6, 3, [5, 5, 2], 'hide', 0, [1, 3], '', 7, [['meat', 1], ['frogskin', 1]]],
  ['snake', 'Marsh Snake', [1], 'snake', 0.7, ['#5a6a2a', '#c8c070', '#2a2a10'], 40, 0.6, 2.4, [3, 4, 3], 'bite', 8, [1, 1], '', 5, [['meat', 1], ['venom', 1], ['snakeskin', 1]]],
  ['deer', 'Deer', [0], 'deer', 1.0, ['#a8743a', '#f0e0c8', '#5a3a1a'], 90, 1.0, 4.6, [10, 10, 13], 'herd', 0, [3, 5], 'day', 8, [['meat', 3], ['liver', 1], ['hide', 1], ['antler', 1], ['sinew', 1]]],
  ['crane', 'Crane', [1], 'crane', 0.8, ['#eef0f0', '#ffffff', '#2a2a2a'], 40, 0.7, 5, [11, 8, 3], 'fly', 0, [1, 2], 'day', 6, [['meat', 2], ['feathers', 3]]],
  ['boar', 'Wild Boar', [0, 1], 'boar', 0.95, ['#4a3a2e', '#6a5444', '#22180f'], 170, 0.8, 3.6, [6, 9, 12], 'charge', 18, [1, 3], '', 6, [['fatMeat', 3], ['hide', 1], ['tusk', 2]]],
  ['badger', 'Badger', [0], 'badger', 0.6, ['#5a5a5a', '#2a2a2a', '#f0f0f0'], 75, 0.7, 2.6, [5, 8, 9], 'corner', 10, [1, 1], '', 5, [['fatMeat', 1], ['fur', 1]]],
  ['goat', 'Wild Goat', [2, 3], 'goat', 0.8, ['#c8b89a', '#ece0c8', '#5a4a3a'], 80, 0.9, 4.2, [11, 8, 8], 'kick', 8, [2, 4], '', 7, [['meat', 2], ['hide', 1], ['horn', 2]]],
  ['dog', 'Wild Dog', [2], 'dog', 0.75, ['#b07a3a', '#e0c08a', '#4a2a10'], 70, 1.2, 4.6, [10, 10, 12], 'pack', 7, [3, 3], '', 5, [['meat', 2], ['hide', 1], ['fang', 1]]],
  ['wolf', 'Wolf', [3], 'dog', 0.9, ['#8a8a8e', '#d8d8dc', '#3a3a40'], 110, 1.2, 4.8, [11, 12, 14], 'pack', 10, [3, 4], 'night', 6, [['meat', 2], ['warmFur', 1], ['fang', 2]]],
  ['bear', 'Mountain Bear', [3], 'bear', 1.45, ['#4a3222', '#6a4a32', '#1a120a'], 620, 0.7, 3.8, [7, 8, 12], 'guard', 30, [1, 1], '', 3, [['fatMeat', 6], ['bearFat', 2], ['bile', 1], ['fur', 2], ['claw', 2]]],
  ['elk', 'Giant Elk', [3], 'elk', 1.6, ['#6a4a2a', '#c8a880', '#2a1a0a'], 420, 0.9, 4.2, [9, 9, 12], 'gore', 22, [1, 1], 'day', 1.5, [['meat', 8], ['liver', 2], ['hide', 2], ['antler', 2], ['sinew', 2]]],
  ['tiger', 'Mountain Tiger', [2, 3], 'tiger', 1.25, ['#e0862a', '#f8ecd8', '#1a1008'], 320, 0.9, 5.2, [9, 9, 10], 'ambush', 26, [1, 1], '', 2, [['meat', 4], ['pelt', 1], ['claw', 2]]],
  ['lizard', 'Cave Lizard', [2], 'lizard', 0.5, ['#8a5a3a', '#d8b080', '#3a2010'], 30, 0.8, 4.4, [6, 6, 4], 'tail', 0, [1, 2], 'day', 7, [['meat', 1], ['scales', 2]]],
  ['salamander', 'Giant Salamander', [1], 'lizard', 1.0, ['#3a3a2a', '#6a6a4a', '#1a1a10'], 140, 0.5, 1.8, [4, 5, 6], 'slip', 8, [1, 1], '', 3, [['meat', 4], ['slime', 2]]],
  ['stag', 'Spirit Stag', [4], 'deer', 1.2, ['#d8f0ff', '#ffffff', '#6aa8d8'], 220, 1.1, 6, [14, 12, 14], 'spirit', 0, [1, 1], '', 0.8, [['spiritMeat', 2], ['spiritAntler', 1], ['hide', 1]]],
  ['thunderbird', 'Thunder Bird', [4, 2], 'raptor', 1.1, ['#3a3a5a', '#8a8ab0', '#f0e060'], 160, 1.5, 6, [12, 8, 4], 'dive', 14, [1, 1], 'dusk', 1.2, [['meat', 2], ['stormFeather', 2]]],
].map((a) => ({ key: a[0], name: a[1], lands: a[2], form: a[3], size: a[4], col: a[5], hp: a[6], walk: a[7], run: a[8], sense: a[9], way: a[10], bite: a[11], pack: a[12], when: a[13], weight: a[14], parts: a[15] }));
const WILD_BY = Object.fromEntries(WILD.map((d) => [d.key, d]));
const FISH = [['Silverfin', [0, 3]], ['Mudcarp', [1]], ['Stonebass', [2, 4]]];
const HCFG = { cap: 9, near: 24, far: 44, gone: 62, bleedAt: 0.6, bleed: 0.012, fishWait: 14, senseK: 0.85 };
const PREDATOR = new Set(['pack', 'guard', 'ambush', 'dive']);
for (const d of WILD) {
  CONFIG.units['w_' + d.key] = { name: d.name, hp: d.hp, attack: d.bite, range: 0, speed: d.walk, armor: { melee: d.way === 'slip' ? 4 : d.key === 'bear' ? 2 : 0, pierce: 0 }, radius: Math.max(0.16, d.size * 0.32), reload: 1.7, sight: d.sense[0], cls: ['wild'], noPop: true, monster: false, d3: 'wild', fps: 8, aggro: 0 };
  if (typeof UNIT_HIT !== 'undefined') UNIT_HIT['w_' + d.key] = [-24 * d.size - 6, -34 * d.size - 6, 24 * d.size + 6, 6];
}

const Hunt = {
  H(world) { const S = Survival.S(world); return S && (S.hunt || (S.hunt = { seen: {}, kills: {}, fishT: 0 })); },
  /** The wind turns slowly through the day; it carries your scent the way it blows. */
  wind(world) { const t = world.quest.time / QCFG.dayLen; const a = Math.sin(t * 2.1 + 1.3) * 2.2 + Math.sin(t * 5.3) * 0.6 + hash2(Math.floor(t), 3, 41) * 6.283; return a; },
  /** How loud the ninja is: still, sneaking (stick tilted a little), walking, sprinting. */
  noise(h) { const I = Ninja.input, m = Math.min(1, Math.hypot(I.mx, I.my)); return h.sprinting ? 1.8 : m < 0.12 ? 0.15 : m < 0.6 ? 0.4 : 1; },
  sneaking(h) { const I = Ninja.input, m = Math.min(1, Math.hypot(I.mx, I.my)); return m >= 0.12 && m < 0.6 && !h.sprinting; },
  /** Does this animal notice the ninja (or a partner)? */
  senses(world, u, d, h) {
    const D = u.wd, sky = Quest.sky(world), dist = Math.hypot(h.x - u.x, h.y - u.y);
    if (dist > 16) return false;
    const sight = D.sense[0] * (sky.night ? 0.55 : 1) * (this.noise(h) < 0.3 ? 0.6 : 1);
    const sound = D.sense[1] * this.noise(h);
    const wa = this.wind(world), wx = Math.cos(wa), wy = Math.sin(wa);
    const down = ((u.x - h.x) * wx + (u.y - h.y) * wy) / (dist || 1);       // 1 when the animal is straight downwind of the ninja
    const smell = down > 0.4 ? D.sense[2] * down : 0;
    return dist < Math.max(Math.max(sight, sound, smell) * HCFG.senseK * Survival.D(world).sense * Weather.senseK(world), 1.4);   // animals notice a little less than their senses say
  },

  /* ---------------------------------------------------------------- spawning near the ninja */
  step(world, h) {
    if (!Survival.on(world) || !h || Survival.S(world).over) return;
    const H = this.H(world), N = world.ninja, W = world.quest;
    world.huntT = (world.huntT || 0) - DT;
    if (H.fishT > 0) H.fishT -= DT;
    // blood fades
    const B = world.blood || (world.blood = []);
    for (let k = B.length - 1; k >= 0; k--) if ((B[k].t -= DT) <= 0) B.splice(k, 1);
    if (world.huntT > 0) return;
    world.huntT = 1;
    let n = 0;
    for (const u of world.units) {
      if (!u.wild || u.gone) continue;
      const d = Math.hypot(u.x - h.x, u.y - h.y);
      if (u.alive && d > HCFG.gone) { Quest.vanish(world, u); continue; }
      if (u.alive) n++;
      if (!u.alive && u.state === 'corpse' && !u.long) { u.long = true; u.timer = 150; }
    }
    if (n >= HCFG.cap || W.village >= 0) return;
    const sky = Quest.sky(world), dusk = (W.time % QCFG.dayLen) >= QCFG.dusk - 60;
    const pool = WILD.filter((d) => d.lands.includes(W.land) && (d.when !== 'night' || sky.night) && (d.when !== 'day' || !sky.night) && (d.when !== 'dusk' || dusk));
    if (!pool.length) return;
    let tot = 0; for (const d of pool) tot += d.weight * (d.when === 'night' && sky.night ? 2 : 1);
    let r = Math.random() * tot, D = pool[0];
    for (const d of pool) { r -= d.weight * (d.when === 'night' && sky.night ? 2 : 1); if (r <= 0) { D = d; break; } }
    const a = Math.random() * TAU, dist = HCFG.near + Math.random() * (HCFG.far - HCFG.near);
    const cx = h.x + Math.cos(a) * dist, cy = h.y + Math.sin(a) * dist;
    if (!Nav.okAt(cx, cy) || world.map.quest.villages.some((v) => Math.hypot(v.x - cx, v.y - cy) < 12)) return;
    const count = D.pack[0] + Math.floor(Math.random() * (D.pack[1] - D.pack[0] + 1)), pack = Math.random();
    for (let k = 0; k < count; k++) this.spawn(world, D, cx + (Math.random() - 0.5) * 3, cy + (Math.random() - 0.5) * 3, pack);
  },
  spawn(world, D, x, y, pack) {
    const p = Nav.okAt(x, y) ? { x, y } : Nav.nearest(x, y, -1, 4);
    if (!p) return null;
    const u = world.addUnit('w_' + D.key, 1, p.x, p.y, { d3: 'wild', wild: true, wd: D, ws: 'graze', wt: Math.random() * 3, home: { x: p.x, y: p.y }, pack, retT: 0, st: null, runPh: 0, ang: Math.random() * TAU, stance: 'aggressive', alt: 0, lurk: D.way === 'ambush' });
    u.hp = u.maxHp = D.hp;
    return u;
  },

  /* ---------------------------------------------------------------- how an animal behaves */
  think(world, u) {
    if (u.st && NinjaSkills.status(world, u)) return true;
    const D = u.wd, h = Ninja.hero(world), N = world.ninja;
    if (!h) return true;
    u.wt -= DT; u.cool = Math.max(0, (u.cool || 0) - DT);
    const dh = Math.hypot(h.x - u.x, h.y - u.y), hurt = u.hp < u.maxHp;
    const hpK = u.hp / u.maxHp;
    // a badly wounded animal bleeds, slows and leaves a trail
    if (hpK < HCFG.bleedAt) {
      u.hp -= u.maxHp * HCFG.bleed * DT * (D.size < 0.6 ? 0.5 : 1);
      if (u.hp <= 0) { u.hp = 0; Sim.kill(world, u); return true; }
    }
    if (hurt && (Math.hypot(u.x - (u.bx ?? 1e9), u.y - (u.by ?? 1e9)) > 0.55 || (hpK < HCFG.bleedAt && (world.tick + u.id) % 30 === 0))) { u.bx = u.x; u.by = u.y; (world.blood || (world.blood = [])).push({ x: u.x + (Math.random() - 0.5) * 0.2, y: u.y + (Math.random() - 0.5) * 0.2, t: 120, r: 0.6 + Math.random() * 0.6 }); }
    const H = this.H(world);
    if (dh < 9 && !H.seen[D.key]) { H.seen[D.key] = 1; NinjaUI.tip(`A ${D.name.toLowerCase()}! ${WILD_TIP[D.way] || ''}`, 4200); }
    // who it notices: the leader or a partner
    const noticed = u.ws !== 'flee' && (this.senses(world, u, dh, h) || Party.partners(world).some((p) => Math.hypot(p.x - u.x, p.y - u.y) < D.sense[0] * 0.6));
    const target = h.down > 0 ? null : h;
    let mx = 0, my = 0, spd = 0;
    const run = D.run * (0.45 + 0.55 * hpK);
    switch (D.way) {
      case 'pack': case 'guard': case 'ambush': case 'dive': case 'charge': case 'corner': case 'kick': case 'gore': case 'bite': case 'slip':
        if (this.hostileNow(world, u, dh, hurt, noticed)) {
          u.hostile = true;
          if (u.lurk) { u.lurk = false; NinjaUI.tip(`A ${D.name.toLowerCase()} leaps from hiding!`, 2200); Sound.play('grunt'); }
          // a pack spreads round its prey
          const off = u.wd.way === 'pack' ? ((u.id % 5) - 2) * 0.55 : 0;
          const tx = target ? target.x : u.x, ty = target ? target.y : u.y;
          const ang = Math.atan2(ty - u.y, tx - u.x) + (dh > 2.5 ? off : 0);
          const reach = u.radius + (target ? target.radius : 0.3) + 0.35;
          if (D.way === 'dive') u.alt = dh < 2.5 ? Math.max(0, u.alt - DT * 3) : Math.min(2.2, u.alt + DT * 2);
          if (target && dh <= reach + (D.way === 'dive' ? 0.3 : 0)) {
            if (u.cool <= 0) {
              u.cool = D.way === 'dive' ? 3.5 : CONFIG.units[u.type].reload;
              u.bitT = 0.3;
              Sim.damage(world, u, target, D.bite, 'melee');
              if (D.way === 'bite') { const F = Forage.F(world); F.sick.pois = Math.max(F.sick.pois, 30); NinjaUI.tip('A snake bite: venom! You are poisoned.', 2600); u.hostile = false; u.ws = 'flee'; u.wt = 3; }
              if (D.way === 'charge' || D.way === 'gore') NinjaSkills.push(target, Math.cos(ang), Math.sin(ang), 0.5);
              Sound.play(D.size > 1 ? 'gore' : 'hit');
            }
          } else { mx = Math.cos(ang); my = Math.sin(ang); spd = D.way === 'charge' ? run * 1.15 : D.way === 'guard' || D.way === 'pack' || D.way === 'ambush' || D.way === 'dive' ? run : run * 0.8; }
          // a beaten pack animal or a hurt cornered one gives up and runs
          if (hpK < 0.25 && D.way !== 'guard' && D.way !== 'slip') { u.hostile = false; u.ws = 'flee'; u.wt = 6; }
          break;
        }
        u.hostile = false;
        if (D.way === 'ambush' || D.way === 'bite' || D.way === 'guard' || D.way === 'slip') { [mx, my, spd] = this.wander(world, u, D.walk * 0.5, D.way === 'guard' ? 4 : 2); break; }
        // otherwise they behave like prey until provoked
      // falls through
      default:
        if (u.ws === 'flee') {
          if (u.wt <= 0 && dh > 14) { u.ws = 'graze'; u.wt = 2; break; }
          let ax = u.x - h.x, ay = u.y - h.y; const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l;
          if (D.way === 'zigzag') { const z = Math.sin(world.tick * 0.35 + u.id) * 0.9; [ax, ay] = [ax - ay * z, ay + ax * z]; }
          if (D.way === 'climb' || D.way === 'hide' || D.way === 'tail' || D.way === 'fly' || D.way === 'spirit') {
            if (D.way === 'fly') u.alt = Math.min(3, u.alt + DT * 2.4);
            if (u.wt <= 0) { N.fx.push({ kind: 'smoke', x: u.x, y: u.y, t: 0, life: 0.5, r: 0.5 }); Quest.vanish(world, u); if (dh < 10) UI.msg(`The ${D.name.toLowerCase()} got away${D.way === 'climb' ? ' up a tree' : D.way === 'hide' ? ' into the water' : D.way === 'fly' ? ' into the sky' : ''}.`, 1800); return true; }
          }
          mx = ax; my = ay; spd = run * (D.way === 'fly' ? 1.4 : 1);
        } else if (noticed || (hurt && u.ws !== 'flee')) {
          if (u.ws !== 'alert' && !hurt && D.way !== 'spirit') { u.ws = 'alert'; u.wt = D.way === 'herd' ? 0.9 : 0.4; }
          if (u.ws === 'alert' && u.wt > 0 && !hurt) { u.ang = Math.atan2(h.y - u.y, h.x - u.x); break; }
          u.ws = 'flee'; u.wt = D.way === 'fly' ? 2.2 : D.way === 'climb' || D.way === 'hide' || D.way === 'tail' ? 2.6 : D.way === 'spirit' ? 3 : 7;
          Sound.play(D.way === 'fly' ? 'swish' : 'step');
          // the herd runs together
          if (D.way === 'herd') for (const v of world.units) if (v.wild && v.alive && v.wd === D && v.pack === u.pack && v !== u && Math.hypot(v.x - u.x, v.y - u.y) < 8) { v.ws = 'flee'; v.wt = 7; }
        } else { u.ws = 'graze'; [mx, my, spd] = this.wander(world, u, D.walk, 5); }
    }
    this.move(world, u, mx, my, spd);
    return true;
  },
  hostileNow(world, u, dh, hurt, noticed) {
    const D = u.wd, h = Ninja.hero(world);
    if (h.down > 0) return false;
    switch (D.way) {
      case 'pack': return u.hostile ? dh < 18 : noticed && dh < D.sense[0];
      case 'guard': return u.hostile ? dh < 13 && Math.hypot(h.x - u.home.x, h.y - u.home.y) < 16 : hurt || dh < 6;
      case 'ambush': return u.hostile ? dh < 16 : hurt || dh < (this.sneaking(h) ? 2.5 : 4.5);
      case 'dive': return u.hostile ? dh < 16 : noticed;
      case 'charge': return hurt && dh < 12 && (u.hostile || u.ws !== 'flee');
      case 'gore': return hurt && dh < 10 && u.hp > u.maxHp * 0.3;
      case 'corner': return hurt || dh < 2.2;
      case 'kick': return dh < 1.3;
      case 'bite': return dh < (this.sneaking(h) ? 0.9 : 1.7) && u.ws !== 'flee';
      case 'slip': return hurt && dh < 5;
    }
    return false;
  },
  wander(world, u, speed, r) {
    if (u.wt <= 0) {
      u.wt = 2 + Math.random() * 4;
      if (Math.random() < 0.45) u.wgo = null;
      else { const a = Math.random() * TAU, d = Math.random() * r; u.wgo = { x: u.home.x + Math.cos(a) * d, y: u.home.y + Math.sin(a) * d }; }
    }
    if (!u.wgo) return [0, 0, 0];
    const dx = u.wgo.x - u.x, dy = u.wgo.y - u.y, d = Math.hypot(dx, dy);
    if (d < 0.2) { u.wgo = null; return [0, 0, 0]; }
    return [dx / d, dy / d, speed];
  },
  move(world, u, mx, my, spd) {
    if (!spd) { Sim.setAnim(u, 'idle'); return; }
    const step = spd * DT;
    let ok = false;
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 2]) {
      const c = Math.cos(turn), s = Math.sin(turn), dx = mx * c - my * s, dy = mx * s + my * c;
      if (u.alt > 0.5 || Nav.okAt(u.x + dx * (step + 0.25), u.y + dy * (step + 0.25))) { u.vx = dx * step; u.vy = dy * step; u.ang = Math.atan2(dy, dx); ok = true; break; }
    }
    if (!ok) { u.wgo = null; Sim.setAnim(u, 'idle'); return; }
    u.runPh = (u.runPh + step / Math.max(0.3, u.wd.size * 0.9)) % 1;
    Sim.setAnim(u, spd > u.wd.walk * 1.5 ? 'run' : 'walk');
  },

  /* ---------------------------------------------------------------- after the kill */
  killed(world, u) {
    const H = this.H(world), D = u.wd;
    H.kills[D.key] = (H.kills[D.key] || 0) + 1;
    u.hostile = false;
  },
  /** A dead animal close enough to butcher. */
  carcass(world, h) {
    let best = null, bd = 1.6;
    for (const u of world.units) {
      if (!u.wild || u.alive || u.gone || u.butchered) continue;
      const d = Math.hypot(u.x - h.x, u.y - h.y);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  },
  butcher(world, u) {
    const S = Survival.S(world), F = Forage.F(world);
    if (!u || u.butchered) return 'Nothing to butcher.';
    u.butchered = true; u.timer = Math.min(u.timer, 20);
    const got = [];
    for (const [id, n0] of u.wd.parts) {
      const n = id === 'eggs' ? (Math.random() < 0.4 ? 1 : 0) : n0;
      if (!n) continue;
      this.give(world, id, n);
      got.push(`${n} ${PARTS[id][0].toLowerCase()}`);
    }
    Sound.play('butcher');
    world.ninja.fx.push({ kind: 'ring', x: u.x, y: u.y, t: 0, life: 0.5, r: 0.9, color: '#e04a3a' });
    NinjaUI.tip(`You butcher the ${u.wd.name.toLowerCase()}: ${got.join(', ')}.`, 3200);
    if (!S.tips.butcher) { S.tips.butcher = 1; setTimeout(() => NinjaUI.tip('Raw meat can make you sick: cook it. A village kitchen cooks for 2 coins (open the Bag in a village). Meat rots in about 2 days.', 5200), 3400); }
    void F;
    return true;
  },
  give(world, id, n) {
    const S = Survival.S(world), F = Forage.F(world), key = 'a_' + id;
    S.bag[key] = (S.bag[key] || 0) + n;
    if (PARTS[id][2]) { const a = F.fresh[key] || (F.fresh[key] = []); for (let k = 0; k < n; k++) a.push(Math.round(world.quest.time)); }
  },
  eat(world, id) {
    const S = Survival.S(world), F = Forage.F(world), P = PARTS[id], key = 'a_' + id;
    if (!(S.bag[key] > 0)) return `You have no ${P[0].toLowerCase()} left.`;
    if (!P[1]) return `${P[0]} is not food. ${P[3]}`;
    Forage.take1(world, key);
    Forage.feed(world, P[1]);
    if (id === 'spiritMeat') world.ninja.ki = CONFIG.ninja.kiMax;
    if ((id === 'meat' || id === 'fatMeat') && Math.random() < 0.35 || id === 'fish' && Math.random() < 0.25) { F.sick.gut = Math.max(F.sick.gut, FCFG.gut); NinjaUI.tip('Raw meat: your stomach is upset. Cook meat before you eat it.', 3200); }
    S.morale = clamp(S.morale + (id.startsWith('cooked') || id === 'spiritMeat' ? 6 : 1), 0, 100);
    Sound.play('heal');
    return true;
  },
  /** A village kitchen cooks your raw meat and fish, 2 coins a piece. */
  cookAll(world) {
    const S = Survival.S(world), F = Forage.F(world), W = world.quest;
    if (W.village < 0) return 'Only a village kitchen can cook for you (until you build a fire).';
    let n = 0; for (const id in COOK) n += S.bag['a_' + id] || 0;
    if (!n) return 'You have no raw meat or fish.';
    const can = Math.min(n, Math.floor(W.coins / 2));
    if (!can) return 'Cooking costs 2 coins a piece.';
    let left = can;
    for (const id in COOK) {
      const key = 'a_' + id, c = Math.min(left, S.bag[key] || 0);
      if (!c) continue;
      for (let k = 0; k < c; k++) Forage.take1(world, key);
      this.give(world, COOK[id], c);
      left -= c;
    }
    W.coins -= can * 2;
    Sound.play('fireball', 0.4);
    NinjaUI.tip(`The kitchen cooks ${can} piece${can > 1 ? 's' : ''} for ${can * 2} coins.`, 2400);
    return true;
  },

  /* ---------------------------------------------------------------- fishing */
  canFish(world, h) { return h && world.quest.village < 0 && Survival.canDrink(world, h); },
  fish(world) {
    const H = this.H(world), h = Ninja.hero(world);
    if (!this.canFish(world, h)) return 'Stand at a river or lake (outside villages) to fish.';
    if (H.fishT > 0) return `The fish are scared. Wait ${Math.ceil(H.fishT)} s.`;
    if (Quest.foesNear(world, h, 6)) return 'Monsters are too close.';
    const L = world.quest.land, kind = FISH.find((f) => f[1].includes(L)) || FISH[0];
    SurvivalUI.mini('fish', kind[0], (grade) => {
      H.fishT = HCFG.fishWait;
      if (!grade) { NinjaUI.tip('It slipped away.', 1600); return; }
      const n = grade === 3 ? 2 : 1;
      this.give(world, 'fish', n);
      if (grade >= 2) this.give(world, 'bones', 1);
      Sound.play('water');
      UI.msg(`+${n} ${kind[0]}`, 1600);
    });
    return true;
  },
};
const WILD_TIP = {
  zigzag: 'Rabbits bolt and zig-zag. Sneak close (tilt the stick only a little).',
  fly: 'It will fly off if it notices you. Sneak, and come with the wind in your face.',
  climb: 'Squirrels escape up trees. Be quick or be quiet.',
  hide: 'Frogs dive into water when they see you.',
  bite: 'Snakes bite if you walk right up to them. Their venom poisons.',
  herd: 'Deer have keen noses: approach against the wind. A wounded deer leaves a blood trail.',
  charge: 'A wounded boar charges! Strike hard or keep away.',
  corner: 'Badgers fight fiercely when cornered.',
  kick: 'Goats kick if you get too close.',
  pack: 'A pack hunter! They will surround you. Fight back to back with your partners.',
  guard: 'Bears guard their ground. Keep well away, or fight with everything you have.',
  ambush: 'Tigers lie hidden and pounce. Move carefully in the canyon and the peaks.',
  gore: 'Giant elk gore when hurt. A huge prize if you can bring one down.',
  tail: 'Cave lizards shed their tails and run.',
  slip: 'Salamanders are slippery: blows glance off.',
  spirit: 'The Spirit Stag senses everything. Only the quietest hunter gets near.',
  dive: 'Thunder Birds dive from the sky. Strike when they swoop.',
};

/* ---------------------------------------------------------------- hooks */
{
  Quest.ext.push({ step: (w, h) => Hunt.step(w, h) });
  const think = Ninja.think, killed = Ninja.killed, nearest = Ninja.nearestFoe, hurt = Ninja.hurt;
  Ninja.think = function (world, u) { if (u.wild) return Hunt.think(world, u); return think.call(this, world, u); };
  Ninja.killed = function (world, u) { killed.call(this, world, u); if (u.wild) Hunt.killed(world, u); };
  // partners leave harmless animals alone; the ninja's own blows find them
  Ninja.nearestFoe = function (world, u, r) {
    if (world.ninja && u.id !== world.ninja.hero) {
      let best = null, bd = r;
      Sim.near(world, u.x, u.y, r, (v) => {
        if (v.owner !== 1 || v.animal || !v.alive || v.hidden || (v.wild && !v.hostile)) return;
        const d = Math.hypot(v.x - u.x, v.y - u.y) - v.radius;
        if (d < bd) { bd = d; best = v; }
      });
      return best;
    }
    return nearest.call(this, world, u, r);
  };
  // a cave lizard's tail breaks off at the first blow
  Ninja.hurt = function (world, from, t, amount, kind) {
    if (t.wild && t.wd.way === 'tail' && !t.tailGone && t.alive) {
      t.tailGone = true; t.ws = 'flee'; t.wt = 2.6;
      if (Survival.on(world)) { Hunt.give(world, 'meat', 1); UI.msg('The lizard\u2019s tail broke off: +1 meat', 1800); }
      return;
    }
    return hurt.call(this, world, from, t, amount, kind);
  };
  // eating parts goes through the Bag like everything else
  const eat = Survival.eat;
  Survival.eat = function (world, id) { if (id.startsWith('a_')) return Hunt.eat(world, id.slice(2)); return eat.call(this, world, id); };
  // monsters near a carcass do not stop you butchering, but hostile animals count as danger for sleep
  const near = Quest.foesNear;
  Quest.foesNear = function (world, at, r) {
    if (near.call(this, world, at, r)) return true;
    let f = false; Sim.near(world, at.x, at.y, r, (v) => { if (!f && v.wild && v.alive && (v.hostile || PREDATOR.has(v.wd.way) && v.wd.way !== 'guard')) f = true; });
    return f;
  };
}
