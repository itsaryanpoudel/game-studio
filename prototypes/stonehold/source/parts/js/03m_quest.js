/* ============================== NINJA QUEST · THE RULES ============================== */
/* The ninja roams the big world. Lairs wake when he comes near and their monsters
   sleep again when he leaves; villages heal him and keep his journey; shrines refill
   his Ki, teach him an art the first time and let him travel back to them. Day turns
   to night, nights bring hunters, and every fourth night the Blood Moon rises. */
const QCFG = {
  dayLen: 360,                       // seconds for a whole day: dawn, day, dusk and night
  dawn: 30, dusk: 270, night: 300,   // when each part of the day begins (seconds into the day)
  startAt: 45,                       // a journey begins on a bright morning
  bloodEvery: 4,                     // every fourth night is a Blood Moon
  wake: 16, sleep: 48,               // a lair wakes when you come this close, and sleeps when you are this far
  zzFar: 66,                         // people and animals further away than this doze
  refillDays: 3,                     // a cleared lair fills up again after this many days
  heroHp: { easy: 900, normal: 760, hard: 620 },
  startArts: ['blazingSun', 'shurikenFan', 'shadowStep', 'healingLotus', 'thunderPalm'],
  rareArts: ['shadowTwins', 'dreamMist', 'spiritColossus', 'thousandArm', 'waterDragon', 'fallingStar', 'guardianDome', 'mindLift', 'foxSummon'],
  autosave: 60,                      // seconds between saves while playing
  villageR: 11, shrineR: 2.4,
  exploreCell: 4, exploreR: 30,
};

const Quest = {
  on(world) { return !!world && !!world.quest; },

  /* ---------------------------------------------------------------- a new journey */
  setup(world) {
    const map = world.map, Q = map.quest, pl = world.players[0];
    Object.assign(pl.res, { food: 99999, wood: 99999, gold: 0, stone: 0 });
    const th = world.entities[pl.townHall];
    const look = N3.LOOKS[world.setup.hero] ? world.setup.hero : 0, base = look ? `L${look}` : '';
    const at = Ninja.spotNear(th.x + 2.6, th.y + 2.6, 6) || { x: th.x + 2.6, y: th.y + 2.6 };
    const hero = world.addUnit('ninja', 0, at.x, at.y, { d3: 'ninja', variant: base, dir: 1, ang: Math.PI / 4, act: null, combo: 0, comboT: 0, runPh: 0, down: 0, safe: 0 });
    hero.hp = hero.maxHp = QCFG.heroHp[world.setup.difficulty] || QCFG.heroHp.normal;
    hero.stance = 'passive';
    world.ninja = {
      quest: true, wave: 0, phase: 'quest', t: 0, queue: [], spawnT: 0, spawnN: 0, alive: 0, boss: -1, over: false,
      look, name: N3.LOOKS[look].name, base, kills: 0, lost: 0, downs: 0, startTick: 0, hero: hero.id, ki: CONFIG.ninja.kiStart, cd: {}, fx: [], nums: [], sk: [], shades: [], used: 0, shake: 0,
      lairs: [], vills: [], bosses: [], alertAt: -1e9, alert: null, slots: QCFG.startArts.slice(), known: QCFG.startArts.slice(), people: 0,
    };
    const ex = Math.ceil(map.N / QCFG.exploreCell);
    world.quest = {
      time: QCFG.startAt, day: 1, played: 0, saveT: 0,
      lairs: Q.lairs.map(() => ({ awake: false, left: -1, cleared: 0, ids: [] })),
      shrines: Q.shrines.map(() => false), villages: Q.villages.map((v) => !!v.start),
      rest: { kind: 'village', id: 0 }, landsSeen: [true, false, false, false, false], land: 0, village: 0, shrine: -1,
      explored: new Uint8Array(ex * ex), exN: ex, scrolls: 0, cleared: 0, blood: { on: false, night: 0, kills: 0, fell: false, nextT: 0 },
      huntT: 20, msgs: {},
    };
    // a few people in every village: they potter about their yard
    Q.villages.forEach((v, n) => {
      const count = v.start ? 3 : 3 + Math.floor(hash2(n, 9, 2) * 2);
      for (let q = 0; q < count; q++) {
        const a = hash2(n, q, 31) * TAU, r = 2.5 + hash2(n, q, 32) * 3;
        const p = Ninja.spotNear(v.x + Math.cos(a) * r, v.y + Math.sin(a) * r, 6);
        if (!p) continue;
        const h = hash2(n, q, 33);
        const u = world.addUnit('villager', 0, p.x, p.y, { sex: h < 0.5 ? 0 : 1, look: Math.floor(h * 97) % 4, dir: Math.floor(h * 8) });
        u.home = { x: v.x, y: v.y }; u.village = n; u.potterT = hash2(n, q, 34) * 6;
      }
    });
    this.explore(world, hero.x, hero.y);
    Party.init(world);
    for (const f of this.ext) if (f.init) f.init(world);
  },

  /* ---------------------------------------------------------------- the time of day */
  /** 0 = noon light … 1 = darkest night, the colour of the light, and whether the Blood Moon is up. */
  sky(world) {
    const W = world.quest, t = W.time % QCFG.dayLen, C = QCFG;
    let dark, tint;
    if (t < C.dawn) { const f = t / C.dawn; dark = 1 - f; tint = 'dawn'; }
    else if (t < C.dusk) { dark = 0; tint = 'day'; }
    else if (t < C.night) { dark = (t - C.dusk) / (C.night - C.dusk); tint = 'dusk'; }
    else { dark = 1; tint = 'night'; }
    return { t, dark, tint, blood: W.blood.on, night: t >= C.night || t < C.dawn };
  },
  /** The name of the time of day for the clock. */
  dayPart(world) {
    const t = world.quest.time % QCFG.dayLen, C = QCFG;
    if (t < C.dawn) return 'Dawn';
    if (t < 120) return 'Morning';
    if (t < 200) return 'Midday';
    if (t < C.dusk) return 'Afternoon';
    if (t < C.night) return 'Dusk';
    return 'Night';
  },
  nightNo(world) { return Math.floor((world.quest.time - QCFG.night) / QCFG.dayLen) + 1; },   // the night that began most recently

  /* ---------------------------------------------------------------- every tick */
  step(world) {
    const W = world.quest, N = world.ninja, Q = world.map.quest, hero = Ninja.hero(world);
    if (!hero) return;
    const before = W.time % QCFG.dayLen;
    W.time += DT; W.played += DT;
    const now = W.time % QCFG.dayLen;
    if (now < before) this.newDay(world);
    if (before < QCFG.dusk && now >= QCFG.dusk) this.dusk(world);
    if (before < QCFG.night && now >= QCFG.night) this.nightFalls(world);
    if (before < QCFG.dawn && now >= QCFG.dawn) this.dawnBreaks(world);
    const live = hero.down <= 0;
    if (world.tick % 10 === 1) {
      this.doze(world, hero);
      if (live) { this.places(world, hero); this.explore(world, hero.x, hero.y); }
    }
    if (world.tick % 5 === 2) this.lairStep(world, hero);
    if (live) this.night(world, hero);
    // resting in a village: wounds close and Ki flows
    if (live && W.village >= 0 && !this.foesNear(world, hero, 9)) {
      hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.08 * DT * (hero.regenK === 0 ? 0 : 1));      // no healing on an empty stomach (survival)
      N.ki = Math.min(CONFIG.ninja.kiMax, N.ki + CONFIG.ninja.kiRegen * DT);
    }
    // the village people potter about their yards
    if (world.tick % 20 === 7) for (const v of N.vills) {
      if (v.zz || !v.home || v.order) continue;
      if ((v.potterT -= 1) > 0) continue;
      v.potterT = 4 + hash2(v.id, world.tick, 3) * 8;
      const a = hash2(v.id, world.tick, 4) * TAU, r = 2 + hash2(v.id, world.tick, 5) * 5;
      const p = Ninja.spotNear(v.home.x + Math.cos(a) * r, v.home.y + Math.sin(a) * r, 3);
      if (p) Orders.move(world, [v], p.x, p.y);
    }
    Party.step(world);
    for (const f of this.ext) if (f.step) f.step(world, hero);
    if ((W.saveT += DT) >= QCFG.autosave) { W.saveT = 0; this.save(world); }
    void Q;
  },
  /** Far from the ninja, people and animals stop thinking (it keeps the big world quick). */
  doze(world, hero) {
    const far = QCFG.zzFar * QCFG.zzFar;
    for (const u of world.units) {
      const dx = u.x - hero.x, dy = u.y - hero.y, d2 = dx * dx + dy * dy;
      if (u.d3) { u.zz = false; if (u.hunt && u.alive && d2 > 58 * 58) this.vanish(world, u); continue; }
      u.zz = d2 > far;
    }
  },
  foesNear(world, at, r) {
    let found = false;
    Sim.near(world, at.x, at.y, r, (v) => { if (!found && v.owner === 1 && v.alive && CONFIG.units[v.type] && CONFIG.units[v.type].monster) found = true; });
    return found;
  },

  /* ---------------------------------------------------------------- villages, shrines and lands */
  places(world, hero) {
    const W = world.quest, Q = world.map.quest, N = world.ninja;
    // which land you are in
    const L = Q.land[clamp(Math.floor(hero.y), 0, world.map.N - 1) * world.map.N + clamp(Math.floor(hero.x), 0, world.map.N - 1)];
    if (L !== W.land) {
      W.land = L;
      const first = !W.landsSeen[L];
      W.landsSeen[L] = true;
      if (typeof QuestUI !== 'undefined') QuestUI.landCard(L, first);
    }
    // a village
    let vin = -1;
    Q.villages.forEach((v, n) => { if (Math.hypot(v.x - hero.x, v.y - hero.y) < QCFG.villageR) vin = n; });
    if (vin !== W.village) {
      W.village = vin;
      if (vin >= 0) {
        const v = Q.villages[vin], first = !W.villages[vin];
        W.villages[vin] = true;
        W.rest = { kind: 'village', id: vin };
        if (typeof QuestUI !== 'undefined') QuestUI.placeCard(v.name, first ? 'A safe place. Rest here to heal. Your journey is saved.' : 'Safe again. Your journey is saved.');
        Sound.play(first ? 'fanfare' : 'open');
        this.save(world);
      }
    }
    // a shrine
    let sin = -1;
    Q.shrines.forEach((s, n) => { if (Math.abs(s.x - hero.x) < 3 && Math.abs(s.y - hero.y) < 3 && Math.hypot(s.x - hero.x, s.y - hero.y) < QCFG.shrineR) sin = n; });
    if (sin !== W.shrine) {
      W.shrine = sin;
      if (sin >= 0) this.touchShrine(world, sin);
    }
    void N;
  },
  touchShrine(world, n) {
    const W = world.quest, Q = world.map.quest, N = world.ninja, s = Q.shrines[n];
    const first = !W.shrines[n];
    W.shrines[n] = true;
    W.rest = { kind: 'shrine', id: n };
    N.ki = CONFIG.ninja.kiMax;
    N.fx.push({ kind: 'smoke', x: s.x, y: s.y, t: 0, life: 0.8, r: 1.6 });
    if (first) {
      Sound.play('fanfare');
      if (typeof QuestUI !== 'undefined') QuestUI.placeCard(s.name, 'You lit the shrine. Your Ki is full, and you can travel back here from the map.');
      const id = this.pickScroll(world, false);
      if (id) setTimeout(() => { if (Game.world === world) this.learn(world, id, 'The shrine keeps an old scroll.'); }, 1400);
    } else {
      Sound.play('chime');
      if (typeof NinjaUI !== 'undefined') NinjaUI.tip(`${s.name}: Ki full.`, 2200);
    }
    this.save(world);
  },

  /* ---------------------------------------------------------------- scrolls */
  /** An art the ninja does not know yet: an ordinary one, or one of the great arts. */
  pickScroll(world, rare) {
    const N = world.ninja, all = NinjaSkills.list.map((s) => s.id).filter((id) => !N.known.includes(id));
    if (!all.length) return null;
    const great = all.filter((id) => QCFG.rareArts.includes(id)), plain = all.filter((id) => !QCFG.rareArts.includes(id));
    const pool = rare ? (great.length ? great : plain) : plain.length ? plain : great;
    return pool[Math.floor(hash2(world.tick, N.known.length, 7) * pool.length)];
  },
  learn(world, id, why) {
    const N = world.ninja, def = NinjaSkills.byId[id];
    if (!def || N.known.includes(id)) return;
    N.known.push(id);
    world.quest.scrolls++;
    Sound.play('scroll');
    if (typeof QuestUI !== 'undefined') QuestUI.scroll(id, why);
    this.save(world);
  },

  /* ---------------------------------------------------------------- lairs */
  lairStep(world, hero) {
    const W = world.quest, Q = world.map.quest, N = world.ninja;
    const near = [];
    const hx = hero.x, hy = hero.y, live = hero.down <= 0;
    for (let n = 0; n < Q.lairs.length; n++) {
      const L = Q.lairs[n], S = W.lairs[n];
      const dx = L.x - hx, dy = L.y - hy;
      if (Math.abs(dx) > 70 || Math.abs(dy) > 70) { if (S.awake) this.sleepLair(world, n); continue; }
      const d = Math.hypot(dx, dy);
      if (!S.cleared) { L.n = n; near.push(L); }
      if (S.awake) {
        // count who is left of the pack
        S.ids = S.ids.filter((id) => { const u = world.entities[id]; return u && u.alive; });
        if (!S.ids.length && S.left <= 0 && !S.queue) this.clearLair(world, n);
        else if (d > QCFG.sleep) this.sleepLair(world, n);
        else if (S.queue && S.queue.length && world.tick >= S.nextAt) {
          this.spawn(world, S.queue.shift(), L, { lair: n });
          S.nextAt = world.tick + Math.round(0.35 * TPS);
          if (!S.queue.length) S.queue = null;
        }
      } else if (!S.cleared && live && d < QCFG.wake) this.wakeLair(world, n);
    }
    N.lairs = near;
  },
  packFor(world, n) {
    const L = world.map.quest.lairs[n], land = QUEST.lands[L.land], lvl = L.lvl;
    const count = Math.round(3 + (lvl - 1) * 0.9 + L.seed * 2), out = [];
    for (let q = 0; q < count; q++) out.push(land.mons[Math.floor(hash2(n, q, 51) * land.mons.length)]);
    // a stronger beast leads the bigger packs; the deep lairs of the far lands may hold a golem
    if (lvl >= 1.6) out[0] = land.big[0];
    if (lvl >= 2.6 && L.seed > 0.55) out[1] = land.big[1];
    if (lvl >= 3.3 && L.seed > 0.8) out.push('golem');
    return out;
  },
  wakeLair(world, n) {
    const S = world.quest.lairs[n], L = world.map.quest.lairs[n];
    const pack = this.packFor(world, n);
    if (S.left < 0) S.left = pack.length;
    S.queue = pack.slice(0, S.left); S.awake = true; S.ids = []; S.nextAt = world.tick;
    S.left = 0;
    world.ninja.fx.push({ kind: 'rise', x: L.x, y: L.y, t: 0, life: 0.7, big: 1.4 });
    if (world === Fog.w) Sound.play('rumble');
  },
  sleepLair(world, n) {
    const S = world.quest.lairs[n];
    let left = (S.queue ? S.queue.length : 0);
    for (const id of S.ids) { const u = world.entities[id]; if (u && u.alive) { left++; this.vanish(world, u); } }
    S.left = left; S.awake = false; S.ids = []; S.queue = null;
  },
  vanish(world, u) { u.gone = true; u.dead = true; u.state = 'corpse'; Paths.cancel(u); },
  clearLair(world, n) {
    const W = world.quest, S = W.lairs[n], L = world.map.quest.lairs[n], N = world.ninja;
    S.awake = false; S.cleared = W.day; S.left = -1; S.ids = []; S.queue = null; W.cleared++;
    N.ki = Math.min(CONFIG.ninja.kiMax, N.ki + 30);
    N.fx.push({ kind: 'bossDown', x: L.x, y: L.y, t: 0, life: 1.2 });
    Sound.play('fanfare');
    if (typeof NinjaUI !== 'undefined') NinjaUI.banner('Lair cleared', `${QUEST.lands[L.land].name} · +30 Ki`);
    if (hash2(n, W.day, 9) < 0.3) { const id = this.pickScroll(world, false); if (id) setTimeout(() => { if (Game.world === world) this.learn(world, id, 'A scroll lay at the bottom of the lair.'); }, 1500); }
  },
  /** Strength of a monster from a lair of this level, on top of the difficulty. */
  mul(world, lvl) {
    const d = Ninja.diff(world);
    return { hp: d.hp * 0.55 * Math.pow(1.36, lvl - 1), dmg: d.dmg * 0.5 * Math.pow(1.27, lvl - 1) };
  },
  spawn(world, type, at, props) {
    const def = CONFIG.units[type], N = world.ninja, Q = world.map.quest;
    const L = at.land !== undefined ? at : { x: at.x, y: at.y, land: Q.land[clamp(Math.floor(at.y), 0, world.map.N - 1) * world.map.N + clamp(Math.floor(at.x), 0, world.map.N - 1)], lvl: at.lvl || 1 };
    const key = QUEST.lands[L.land].key, base = def.variant || '';
    let p = null;
    for (let k = 0; k < 6 && !p; k++) {
      const a = hash2(N.spawnN, k, 11) * TAU, r = 0.6 + hash2(N.spawnN, k, 12) * 1.8;
      const x = L.x + Math.cos(a) * r, y = L.y + Math.sin(a) * r;
      if (Nav.okAt(x, y)) p = { x, y };
    }
    if (!p) p = Nav.nearest(L.x, L.y, -1, 6);
    if (!p) return null;
    N.spawnN++;
    const m = this.mul(world, at.lvl || L.lvl || 1);
    const u = world.addUnit(type, 1, p.x, p.y, Object.assign({ d3: def.d3, variant: key ? (base ? `${base}.${key}` : key) : base, scale: def.scale || 1, retT: 0, dir: Math.floor(hash2(N.spawnN, 1, 4) * 8),
      atkMul: m.dmg, stance: 'aggressive', st: null, home: { x: L.x, y: L.y }, qlvl: at.lvl || L.lvl || 1 }, props || {}));
    u.hp = u.maxHp = Math.round(def.hp * m.hp);
    N.fx.push({ kind: 'rise', x: p.x, y: p.y, t: 0, life: 0.7, big: def.boss ? 2.4 : def.scale || 1 });
    if (props && props.lair !== undefined && world.quest.lairs[props.lair]) world.quest.lairs[props.lair].ids.push(u.id);
    return u;
  },
  /** Who a monster goes for: the ninja when he is close (or near its lair, or it is a night hunter); otherwise it goes home. */
  pickTarget(world, u) {
    const def = CONFIG.units[u.type];
    let best = null, bd = 1e9;
    for (const m of Party.members(world)) {
      if (m.hidden) continue;
      const d = Math.hypot(m.x - u.x, m.y - u.y);
      const want = u.hunt ? d < 60
        : d < def.aggro + 3 || (u.angry > world.tick && d < 10) || (u.home && Math.hypot(m.x - u.home.x, m.y - u.home.y) < 14 && d < 18)
          || (u.order && u.order.type === 'attack' && u.order.target === m.id && d < 12) || (u.warden && d < 22);
      if (want && d < bd) { bd = d; best = m; }
    }
    return best;
  },
  /** With no one to fight, a monster drifts back to its lair. */
  goHome(world, u) {
    if (!u.home || u.order) return;
    if (Math.hypot(u.x - u.home.x, u.y - u.home.y) > 4) Orders.move(world, [u], u.home.x + (hash2(u.id, 1, 1) - 0.5) * 3, u.home.y + (hash2(u.id, 2, 1) - 0.5) * 3);
  },

  /* ---------------------------------------------------------------- night, hunters and the Blood Moon */
  newDay(world) {
    const W = world.quest;
    W.day++;
    // lairs cleared long enough ago are full of monsters again
    W.lairs.forEach((S) => { if (S.cleared && W.day - S.cleared >= QCFG.refillDays) { S.cleared = 0; S.left = -1; } });
  },
  dusk(world) {
    const W = world.quest, night = this.nightNo(world) + 1;
    if (night % QCFG.bloodEvery === 0) {
      if (typeof QuestUI !== 'undefined') QuestUI.placeCard('The moon is turning red…', 'A Blood Moon rises tonight. Stay standing until dawn to win a great art scroll.', true);
      Sound.play('horn');
    } else if (typeof NinjaUI !== 'undefined') NinjaUI.tip('Dusk. Monsters hunt at night: stay near a village to be safe.', 3200);
  },
  nightFalls(world) {
    const W = world.quest, n = this.nightNo(world);
    W.huntT = 12;
    if (n % QCFG.bloodEvery === 0) {
      Object.assign(W.blood, { on: true, night: n, kills: 0, fell: false, nextT: 3 });
      if (typeof NinjaUI !== 'undefined') NinjaUI.banner('Blood Moon', 'Survive until dawn');
      Sound.play('alarm'); Music.fight();
    }
  },
  dawnBreaks(world) {
    const W = world.quest, N = world.ninja, hero = Ninja.hero(world);
    // the night's hunters melt away in the light
    for (const u of world.units) if (u.hunt && u.alive) { N.fx.push({ kind: 'smoke', x: u.x, y: u.y, t: 0, life: 0.6, r: 1 }); this.vanish(world, u); }
    if (W.blood.on) {
      W.blood.on = false;
      Music.want('peace');
      if (!W.blood.fell && hero && hero.down <= 0) {
        const id = this.pickScroll(world, true);
        if (typeof NinjaUI !== 'undefined') NinjaUI.banner('Dawn', `You outlasted the Blood Moon · ${W.blood.kills} monsters`);
        if (id) setTimeout(() => { if (Game.world === world) this.learn(world, id, 'The Blood Moon is beaten. A great art scroll glows in the morning light.'); }, 1800);
      } else if (typeof NinjaUI !== 'undefined') NinjaUI.banner('Dawn', 'The Blood Moon has set. You will have another chance.');
    }
    this.save(world);
  },
  night(world, hero) {
    const W = world.quest, sky = this.sky(world);
    if (!sky.night) return;
    const Q = world.map.quest;
    const L = W.land, lvl = QUEST.lands[L].lvl;
    if (W.blood.on) {
      // the Blood Moon: rings of monsters close in wherever you are
      if ((W.blood.nextT -= DT) <= 0) {
        W.blood.nextT = 9;
        const land = QUEST.lands[L], n = 3 + Math.min(4, Math.floor(W.blood.kills / 12));
        for (let q = 0; q < n; q++) {
          const a = (q / n) * TAU + hash2(world.tick, q, 3), r = 11 + hash2(world.tick, q, 4) * 4;
          const type = q === 0 && hash2(world.tick, 9, 5) < 0.5 ? land.big[0] : land.mons[Math.floor(hash2(world.tick, q, 6) * land.mons.length)];
          this.spawn(world, type, { x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r, lvl: lvl + 0.3 }, { hunt: true, blood: true });
        }
      }
      return;
    }
    // ordinary nights: now and then a few hunters find you, but never inside a village
    if (W.village >= 0) return;
    if ((W.huntT -= DT) > 0) return;
    W.huntT = 26 + hash2(world.tick, 1, 8) * 14;
    const land = QUEST.lands[L], n = 2 + Math.floor(hash2(world.tick, 2, 8) * 2);
    const a0 = hash2(world.tick, 3, 8) * TAU;
    for (let q = 0; q < n; q++) {
      const a = a0 + q * 0.4, r = 13 + q;
      this.spawn(world, land.mons[Math.floor(hash2(world.tick, q, 9) * land.mons.length)], { x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r, lvl }, { hunt: true });
    }
    void Q;
  },
  killed(world, u) {
    const W = world.quest;
    if (u.blood) W.blood.kills++;
  },

  /* ---------------------------------------------------------------- falling and getting up again */
  restSpot(world) {
    const W = world.quest, Q = world.map.quest;
    if (W.rest.kind === 'shrine' && Q.shrines[W.rest.id]) { const s = Q.shrines[W.rest.id]; return { x: s.x + 1.6, y: s.y + 1.6, name: s.name }; }
    const v = Q.villages[W.rest.id] || Q.start;
    return { x: v.x + 1.5, y: v.y + 3, name: v.name };
  },
  heroDown(world, u) {
    const W = world.quest, N = world.ninja;
    if (W.blood.on) W.blood.fell = true;
    UI.msg(`${N.name} is down! Back at ${this.restSpot(world).name} in ${CONFIG.ninja.respawnSeconds} seconds.`, 3600);
  },
  respawn(world, u) {
    const r = this.restSpot(world), p = Ninja.spotNear(r.x, r.y, 8) || { x: r.x, y: r.y };
    Object.assign(u, { x: p.x, y: p.y, px: p.x, py: p.y, dead: false, state: 'idle', hp: u.maxHp, down: 0, safe: CONFIG.ninja.safeSeconds, act: null, anim: 'idle', at: 0, ang: Math.PI / 4 });
    world.ninja.fx.push({ kind: 'smoke', x: p.x, y: p.y, t: 0, life: 0.6, r: 1.2 });
    // monsters that were chasing lose interest
    for (const m of world.units) if (m.owner === 1 && m.alive && m.order && m.order.type === 'attack') { m.order = null; Paths.cancel(m); }
    for (const p of Party.partners(world)) Party.rise(world, p, r, true);   // the whole team gets up together
    if (typeof NinjaUI !== 'undefined') NinjaUI.snap(world);
    Sound.play('poof');
  },
  /** Travel to a lit shrine or a village you have been to. False and a reason when you can't. */
  travel(world, kind, id) {
    const W = world.quest, Q = world.map.quest, hero = Ninja.hero(world);
    if (!hero || hero.down > 0) return 'You can\u2019t travel while you are down.';
    if (this.foesNear(world, hero, 10)) return 'Monsters are too close. Get away from them first.';
    const P = kind === 'shrine' ? Q.shrines[id] : Q.villages[id];
    if (!P || !(kind === 'shrine' ? W.shrines[id] : W.villages[id])) return 'You have not been there yet.';
    const p = Ninja.spotNear(P.x + 1.6, P.y + (kind === 'shrine' ? 1.6 : 3), 8);
    if (!p) return 'There is no room to arrive there.';
    world.ninja.fx.push({ kind: 'smoke', x: hero.x, y: hero.y, t: 0, life: 0.6, r: 1.2 });
    Object.assign(hero, { x: p.x, y: p.y, px: p.x, py: p.y, act: null, vx: 0, vy: 0 });
    for (const u of world.units) if (u.owner === 1 && u.alive && u.order && u.order.target === hero.id) { u.order = null; Paths.cancel(u); }
    world.ninja.fx.push({ kind: 'smoke', x: p.x, y: p.y, t: 0, life: 0.6, r: 1.2 });
    for (const m of Party.partners(world)) if (m.alive && m.down <= 0) { const hp = m.hp; Party.rise(world, m, p, false); m.hp = hp; }   // partners come along
    this.doze(world, hero); this.lairStep(world, hero); this.places(world, hero); this.explore(world, hero.x, hero.y);
    if (typeof NinjaUI !== 'undefined') NinjaUI.snap(world);
    Sound.play('poof');
    return true;
  },

  /* ---------------------------------------------------------------- the map you have walked */
  explore(world, x, y) {
    const W = world.quest, C = QCFG.exploreCell, R = QCFG.exploreR, n = W.exN, E = W.explored;
    const c0 = Math.max(0, Math.floor((x - R) / C)), c1 = Math.min(n - 1, Math.floor((x + R) / C));
    const r0 = Math.max(0, Math.floor((y - R) / C)), r1 = Math.min(n - 1, Math.floor((y + R) / C));
    let changed = false;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const k = r * n + c;
      if (E[k]) continue;
      if (Math.hypot((c + 0.5) * C - x, (r + 0.5) * C - y) <= R) { E[k] = 1; changed = true; }
    }
    if (changed) W.exVer = (W.exVer || 0) + 1;
  },
  explored(world, x, y) {
    const W = world.quest, C = QCFG.exploreCell, n = W.exN, c = Math.floor(x / C), r = Math.floor(y / C);
    return c >= 0 && r >= 0 && c < n && r < n && W.explored[r * n + c] === 1;
  },

  /* ---------------------------------------------------------------- saving */
  key: 'quest',
  ext: [],          // the later parts of the quest (team, story, treasure) add their own bits to the journey's save
  pack(E) {   // run lengths of the explored cells, as text
    const out = [];
    let cur = 0, run = 0;
    for (let k = 0; k < E.length; k++) { if (E[k] === cur) run++; else { out.push(run); cur = E[k]; run = 1; } }
    out.push(run);
    return out.join('.');
  },
  unpack(s, n) {
    const E = new Uint8Array(n);
    let k = 0, cur = 0;
    for (const part of String(s || '').split('.')) { const r = parseInt(part, 10) || 0; if (cur) E.fill(1, k, Math.min(n, k + r)); k += r; cur ^= 1; }
    return E;
  },
  save(world) {
    if (!world || !world.quest || Game.world !== world || !Game.inGame) return false;
    const W = world.quest, N = world.ninja, hero = Ninja.hero(world);
    if (!hero) return false;
    const r = this.restSpot(world);
    const atRest = hero.down > 0;
    const data = {
      v: 2, seed: world.setup.seed, hero: world.setup.hero, difficulty: world.setup.difficulty, name: N.name,
      x: +(atRest ? r.x : hero.x).toFixed(2), y: +(atRest ? r.y : hero.y).toFixed(2), hp: Math.round(atRest ? hero.maxHp : hero.hp), ki: Math.round(N.ki),
      known: N.known, slots: N.slots, time: +W.time.toFixed(1), day: W.day, played: Math.round(W.played),
      lairs: W.lairs.map((S, n) => (S.cleared ? [n, S.cleared] : null)).filter(Boolean),
      shrines: W.shrines.map((b, n) => (b ? n : -1)).filter((n) => n >= 0), villages: W.villages.map((b, n) => (b ? n : -1)).filter((n) => n >= 0),
      rest: W.rest, landsSeen: W.landsSeen, explored: this.pack(W.explored), kills: N.kills, downs: N.downs, scrolls: W.scrolls, cleared: W.cleared,
      blood: W.blood.on ? { kills: W.blood.kills, fell: W.blood.fell } : null, marker: W.marker || null, savedAt: Date.now(),
    };
    for (const f of this.ext) if (f.save) f.save(world, data);
    const ok = Store.set(this.key, data) === 'ok';
    if (!ok && !this.warned) { this.warned = true; UI.msg('Your journey could not be saved: this browser is not keeping data for the game (private browsing?).', 6000); }
    return ok;
  },
  info() { const d = Store.get(this.key, null); return d && (d.v === 1 || d.v === 2) && d.seed !== undefined ? d : null; },
  /** Puts a saved journey back into a freshly built world (built from the same seed). */
  apply(world, d) {
    const W = world.quest, N = world.ninja, hero = Ninja.hero(world), Q = world.map.quest;
    const p = Ninja.spotNear(d.x, d.y, 8) || { x: d.x, y: d.y };
    Object.assign(hero, { x: p.x, y: p.y, px: p.x, py: p.y });
    hero.hp = clamp(d.hp | 0, 1, hero.maxHp);
    N.ki = clamp(d.ki | 0, 0, CONFIG.ninja.kiMax);
    const ids = new Set(NinjaSkills.list.map((s) => s.id));
    N.known = (d.known || []).filter((id) => ids.has(id));
    for (const id of QCFG.startArts) if (!N.known.includes(id)) N.known.push(id);
    N.slots = (d.slots || []).filter((id) => N.known.includes(id)).slice(0, 5);
    for (const id of N.known) if (N.slots.length < 5 && !N.slots.includes(id)) N.slots.push(id);
    N.kills = d.kills | 0; N.downs = d.downs | 0;
    W.time = +d.time || QCFG.startAt; W.day = d.day | 0 || 1; W.played = d.played | 0;
    for (const [n, day] of d.lairs || []) if (W.lairs[n]) W.lairs[n].cleared = day;
    for (const n of d.shrines || []) if (n in W.shrines) W.shrines[n] = true;
    for (const n of d.villages || []) if (n in W.villages) W.villages[n] = true;
    if (d.rest && (d.rest.kind === 'shrine' ? Q.shrines[d.rest.id] : Q.villages[d.rest.id])) W.rest = d.rest;
    if (Array.isArray(d.landsSeen)) W.landsSeen = W.landsSeen.map((b, n) => b || !!d.landsSeen[n]);
    W.explored = this.unpack(d.explored, W.exN * W.exN);
    W.scrolls = d.scrolls | 0; W.cleared = d.cleared | 0; W.marker = d.marker || null;
    if (d.blood && this.sky(world).night && this.nightNo(world) % QCFG.bloodEvery === 0) Object.assign(W.blood, { on: true, night: this.nightNo(world), kills: d.blood.kills | 0, fell: !!d.blood.fell, nextT: 3 });
    W.land = Q.land[clamp(Math.floor(hero.y), 0, world.map.N - 1) * world.map.N + clamp(Math.floor(hero.x), 0, world.map.N - 1)];
    W.landsSeen[W.land] = true;
    W.village = -2; W.shrine = -2;   // worked out again on the first tick, without a welcome card for where you already are
    for (const f of this.ext) if (f.apply) f.apply(world, d);
    this.explore(world, hero.x, hero.y);
    this.doze(world, hero);
  },
};

/* ---------------------------------------------------------------- hooks into Ninja Survival's rules */
{
  const pick = Ninja.pickTarget, think = Ninja.monsterThink, down = Ninja.heroDown, back = Ninja.respawn, killed = Ninja.killed;
  Ninja.pickTarget = function (world, u) { return world.quest ? Quest.pickTarget(world, u) : pick.call(this, world, u); };
  Ninja.monsterThink = function (world, u) {
    if (!world.quest) return think.call(this, world, u);
    if (u.st && NinjaSkills.status(world, u)) return true;
    if ((u.retT -= DT) > 0) return false;
    u.retT = 0.55 + hash2(u.id, world.tick, 7) * 0.5;
    const t = NinjaSkills.forcedTarget(world, u) || Quest.pickTarget(world, u);
    if (t) { const o = u.order; if (!o || o.type !== 'attack' || o.target !== t.id) this.attack(u, t); return false; }
    // nobody to fight: stop chasing and drift back home
    if (u.order && u.order.type === 'attack') { u.order = null; Paths.cancel(u); if (u.state !== 'strike') u.state = 'idle'; }
    Quest.goHome(world, u);
    return false;
  };
  Ninja.heroDown = function (world, u) {
    if (world.quest && u.id !== world.ninja.hero) { Party.down(world, u); return; }      // a partner falls
    down.call(this, world, u);
    u.downMax = CONFIG.ninja.respawnSeconds;
    if (world.quest && !Party.takeOver(world, u)) Quest.heroDown(world, u);              // nobody left standing: back at the rest spot
  };
  Ninja.respawn = function (world, u) { if (world.quest) Quest.respawn(world, u); else back.call(this, world, u); };
  Ninja.killed = function (world, u) { killed.call(this, world, u); if (world.quest) Quest.killed(world, u); };
  const aiInit = AI.init, aiThink = AI.think;
  AI.init = function (world) { if (world.setup && world.setup.quest) { world.ai = world.players.map(() => null); world.aiWps = []; return; } aiInit.call(this, world); };
  AI.think = function (world, st) { if (world.quest) return; aiThink.call(this, world, st); };
}
