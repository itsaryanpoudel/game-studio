/* ============================== NINJA SURVIVAL ============================== */
/* A second way to play. You are Ren, a ninja, and the village works on its own: villagers
   gather, farm and build, and the Town Hall trains new ones when there is food. Monsters
   come in waves from three lairs round the village and go for the villagers. Ren runs with
   the thumb stick, cuts with Strike and uses ninja arts (the skill buttons), which cost Ki.
   Survive 20 waves to win; the game is lost when no villager is left. */

CONFIG.ninja = {
  heroHp: { easy: 900, normal: 720, hard: 580 },
  heroSpeed: 6.2,          // tiles a second at full stick (doubled at the owner's request)
  kiMax: 100, kiStart: 60, kiRegen: 5, kiPerKill: 2.5,
  respawnSeconds: 8, safeSeconds: 2.5,
  prepSeconds: 35, gapSeconds: 22, waves: 20, maxAlive: 60,
  heroes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],   // the ninjas to choose from: ten boys, then ten girls
  spawnGap: [0.7, 1.25],     // seconds between monsters climbing out of the lairs
  buildingDamage: 0.4,       // monsters do this share of their damage to buildings
  shelterNear: 4,            // a monster this close (in tiles) sends a villager running inside
  villagers: 8, villagerTarget: { easy: 20, normal: 18, hard: 16 },
  startRes: { food: 500, wood: 450, gold: 150, stone: 150 },
  diff: { easy: { hp: 0.7, dmg: 0.55, count: 0.75 }, normal: { hp: 1, dmg: 1, count: 1 }, hard: { hp: 1.3, dmg: 1.3, count: 1.25 } },
  // the three blows of Ren's sword: how long each takes, when it lands, how hard, how far and how wide
  combo: [
    { anim: 's1', dur: 0.32, hitAt: 0.42, dmg: 30, reach: 1.45, arc: 150 },
    { anim: 's2', dur: 0.32, hitAt: 0.42, dmg: 34, reach: 1.45, arc: 150 },
    { anim: 's3', dur: 0.5, hitAt: 0.52, dmg: 66, reach: 1.75, arc: 230, shake: 3 },
  ],
  lairRing: [19, 26],
};
Object.assign(CONFIG.units, {
  ninja: { name: 'Ren', hp: 720, attack: 30, range: 0, speed: 6.2, armor: { melee: 2, pierce: 2 }, radius: 0.24, reload: 0.3, sight: 8, cls: ['infantry'], noPop: true, d3: 'ninja' },
  slime: { name: 'Slime', hp: 70, attack: 6, range: 0, speed: 0.9, armor: { melee: 0, pierce: 1 }, radius: 0.26, reload: 1.4, sight: 6, cls: ['monster'], noPop: true, monster: true, d3: 'slime', fps: 6, aggro: 2.6 },
  bigSlime: { name: 'Bog Slime', hp: 260, attack: 12, range: 0, speed: 0.75, armor: { melee: 1, pierce: 2 }, radius: 0.38, reload: 1.6, sight: 6, cls: ['monster'], noPop: true, monster: true, d3: 'slime', variant: 'big', scale: 1.45, fps: 5, splits: 2, aggro: 2.8 },
  wolf: { name: 'Thorn Wolf', hp: 110, attack: 9, range: 0, speed: 1.9, armor: { melee: 0, pierce: 0 }, radius: 0.28, reload: 1.0, sight: 7, cls: ['monster'], noPop: true, monster: true, d3: 'wolf', fps: 11, aggro: 3.6 },
  alphaWolf: { name: 'Briar Alpha', hp: 300, attack: 18, range: 0, speed: 2.0, armor: { melee: 1, pierce: 1 }, radius: 0.34, reload: 1.0, sight: 7, cls: ['monster'], noPop: true, monster: true, d3: 'wolf', variant: 'alpha', fps: 10, aggro: 4.2 },
  golem: { name: 'Stone Golem', hp: 2200, attack: 55, range: 0, speed: 0.75, armor: { melee: 3, pierce: 6 }, radius: 0.62, reload: 2.6, sight: 7, cls: ['monster'], noPop: true, monster: true, d3: 'golem', fps: 4, splash: 1.6, boss: true, aggro: 3.4, strikeAt: 0.55 },
  ancientGolem: { name: 'Old Cairn', hp: 5200, attack: 80, range: 0, speed: 0.7, armor: { melee: 4, pierce: 8 }, radius: 0.72, reload: 2.4, sight: 7, cls: ['monster'], noPop: true, monster: true, d3: 'golem', variant: 'ancient', scale: 1.28, fps: 4, splash: 2.0, boss: true, aggro: 3.8, strikeAt: 0.55 },
});
Object.assign(UNIT_HIT, {
  ninja: [-12, -50, 12, 4], slime: [-14, -26, 14, 4], bigSlime: [-20, -38, 20, 5], wolf: [-18, -30, 18, 4], alphaWolf: [-22, -40, 22, 5],
  golem: [-34, -92, 34, 6], ancientGolem: [-42, -116, 42, 7],
});
const NINJA_BUILD = new Set(['house', 'mill', 'lumberCamp', 'miningCamp', 'farm', 'townHall']);

const Ninja = {
  input: { mx: 0, my: 0, strike: false, taps: 0, cast: -1 },
  on(world) { return !!world && !!world.setup && world.setup.mode === 'ninja'; },
  /** The game being played right now is a Ninja Survival one. */
  active() { const w = Game.world; return !!w && !!w.ninja && Game.state === 'play'; },
  diff(world) { return CONFIG.ninja.diff[world.setup.difficulty] || CONFIG.ninja.diff.normal; },
  hero(world) { const N = world.ninja; return N ? world.entities[N.hero] : null; },
  /** The chosen ninja's picture set, or its shadow twin ('shade') or Spirit Colossus ('spirit'). */
  variant(world, kind) { const b = (world.ninja && world.ninja.base) || ''; return kind ? (b ? `${b}.${kind}` : kind) : b; },

  /* ---------------------------------------------------------------- a new game */
  /** Called at the end of making the world: the lairs, more villagers, resources and Ren. */
  setup(world) {
    const C = CONFIG.ninja, pl = world.players[0], th = world.entities[pl.townHall];
    Object.assign(pl.res, C.startRes);
    const seed = (world.setup.seed >>> 0) % 9973;
    // villagers in a loose crowd in front of the Town Hall
    let have = world.units.filter((u) => u.owner === 0 && u.type === 'villager').length;
    for (let q = 0; have < C.villagers && q < 40; q++) {
      const a = Math.PI / 4 + (q % 2 ? 1 : -1) * (0.7 + 0.32 * Math.floor(q / 2)), r = 3.6 + (q % 3) * 0.5;
      let x = th.x + Math.cos(a) * r, y = th.y + Math.sin(a) * r;
      if (!Nav.okAt(x, y)) { const n = Nav.nearest(x, y, -1, 6); if (!n) continue; x = n.x; y = n.y; }
      const h = hash2(seed, q, 77);
      world.addUnit('villager', 0, x, y, { sex: h < 0.5 ? 0 : 1, look: Math.floor(h * 97) % 4, dir: 1 });
      have++;
    }
    const at = this.spotNear(th.x + 2.6, th.y + 2.6, 6) || { x: th.x + 2.6, y: th.y + 2.6 };
    const look = N3.LOOKS[world.setup.hero] ? world.setup.hero : 0, base = look ? `L${look}` : '';
    const hero = world.addUnit('ninja', 0, at.x, at.y, { d3: 'ninja', variant: base, dir: 1, ang: Math.PI / 4, act: null, combo: 0, comboT: 0, runPh: 0, down: 0, safe: 0 });
    hero.hp = hero.maxHp = C.heroHp[world.setup.difficulty] || C.heroHp.normal;
    hero.stance = 'passive';
    world.ninja = {
      wave: 0, phase: 'prep', t: C.prepSeconds, queue: [], spawnT: 0, spawnN: 0, alive: 0, boss: -1, over: false,
      look, name: N3.LOOKS[look].name, base, kills: 0, lost: 0, downs: 0, startTick: 0, hero: hero.id, ki: C.kiStart, cd: {}, fx: [], nums: [], sk: [], shades: [], used: 0, shake: 0,
      lairs: this.lairs(world, th), vills: [], bosses: [], alertAt: -1e9, alert: null, slots: this.randomSlots(world),
    };
  },
  spotNear(x, y, r) { if (Nav.okAt(x, y)) return { x, y }; return Nav.nearest(x, y, -1, r); },
  /** Three lairs on a ring a good walk from the Town Hall, spread round it, each reachable on foot. */
  lairs(world, th) {
    const N = world.map.N, dist = new Int16Array(N * N).fill(-1), q = new Int32Array(N * N);
    let h = 0, t = 0;
    for (let j = th.j - 2; j <= th.j + th.h + 1; j++) for (let i = th.i - 2; i <= th.i + th.w + 1; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N || !Nav.ok(i, j)) continue;
      const k = j * N + i; if (dist[k] >= 0) continue; dist[k] = 0; q[t++] = k;
    }
    while (h < t) {
      const k = q[h++], i = k % N, j = (k / N) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj;
        if (a < 1 || b < 1 || a >= N - 1 || b >= N - 1) continue;
        const kk = b * N + a;
        if (dist[kk] >= 0 || !Nav.ok(a, b)) continue;
        dist[kk] = dist[k] + 1; q[t++] = kk;
      }
    }
    const [r0, r1] = CONFIG.ninja.lairRing, cand = [];
    for (let k = 0; k < N * N; k++) {
      const d = dist[k]; if (d < r0 || d > r1) continue;
      const i = k % N, j = (k / N) | 0;
      let open = true;
      // on dry, open ground, two tiles clear of any water (a lair in a ford looks wrong)
      for (let b = -2; b <= 2 && open; b++) for (let a = -2; a <= 2; a++) {
        const ii = i + a, jj = j + b;
        if (ii < 0 || jj < 0 || ii >= N || jj >= N || world.map.isWater(ii, jj) || (Math.abs(a) < 2 && Math.abs(b) < 2 && !Nav.ok(ii, jj))) { open = false; break; }
      }
      if (open && i > 2 && j > 2 && i < N - 3 && j < N - 3) cand.push({ x: i + 0.5, y: j + 0.5, a: Math.atan2(j + 0.5 - th.y, i + 0.5 - th.x), d });
    }
    if (!cand.length) {
      // a cramped map: just somewhere far off on foot
      let best = -1; for (let k = 0; k < N * N; k++) if (dist[k] > (best >= 0 ? dist[best] : -1)) best = k;
      return [{ x: (best % N) + 0.5, y: ((best / N) | 0) + 0.5 }];
    }
    const seed = (world.setup.seed >>> 0) % 9973, out = [cand[Math.floor(hash2(seed, 5, 61) * cand.length)]];
    const gap = (a, b) => { const d = Math.abs(a - b) % TAU; return d > Math.PI ? TAU - d : d; };
    while (out.length < 3) {
      let best = null, bs = -1;
      for (const c of cand) { const s = Math.min(...out.map((o) => gap(o.a, c.a))) + c.d * 0.01; if (s > bs) { bs = s; best = c; } }
      if (!best || bs < 0.6) break;
      out.push(best);
    }
    return out.map((c, n) => ({ x: c.x, y: c.y, n, seed: hash2(seed, n, 3) }));
  },
  randomSlots(world) {
    const ids = NinjaSkills.list.map((s) => s.id), out = [];
    let s = ((world.setup.seed >>> 0) % 9973) + 1;
    while (out.length < 5 && ids.length) { s = (s * 16807) % 2147483647; out.push(ids.splice(s % ids.length, 1)[0]); }
    return out;
  },

  /* ---------------------------------------------------------------- every tick */
  /** Before anyone thinks: who is where, the waves, and whether the game is won or lost. */
  step(world) {
    const N = world.ninja, C = CONFIG.ninja;
    N.vills.length = 0; N.bosses.length = 0;
    let alive = 0, people = 0;
    for (const u of world.units) {
      if (!u.alive) continue;
      if (u.owner === 1 && CONFIG.units[u.type] && CONFIG.units[u.type].monster) { alive++; if (CONFIG.units[u.type].boss || u.warden) N.bosses.push(u); }
      else if (u.owner === 0 && u.type === 'villager') { people++; if (u.inside < 0) N.vills.push(u); }
    }
    N.alive = alive; N.people = people;
    for (let q = N.fx.length - 1; q >= 0; q--) { const f = N.fx[q]; f.t += DT; if (f.t >= f.life) N.fx.splice(q, 1); }
    for (let q = N.nums.length - 1; q >= 0; q--) { const f = N.nums[q]; f.t += DT; if (f.t >= 0.9) N.nums.splice(q, 1); }
    // a long quake (the Fox Orb's blast) keeps the screen shaking as it fades
    if (N.quake && (N.quake.t -= DT) > 0) N.shake = Math.max(N.shake, N.quake.k * (N.quake.t / N.quake.max));
    if (N.shake > 0) N.shake = Math.max(0, N.shake - DT * 14);
    NinjaSkills.step(world);
    if (N.over || Game.state !== 'play' || world !== Game.world) return;
    if (N.quest) { Quest.step(world); return; }        // Ninja Quest: the big world has its own rules
    if (N.phase === 'prep' || N.phase === 'gap') {
      N.t -= DT;
      if (N.t <= 0) this.startWave(world);
    } else if (N.phase === 'fight') {
      if (N.queue.length && alive < C.maxAlive && (N.spawnT -= DT) <= 0) {
        N.spawnT = C.spawnGap[0] + hash2(world.tick, N.spawnN, 5) * (C.spawnGap[1] - C.spawnGap[0]);
        this.spawn(world, N.queue.shift());
      }
      if (!N.queue.length && alive === 0) this.waveCleared(world);
    }
    if (world.tick % 10 === 3) this.shelter(world);
    if (world.tick % TPS === 0) this.checkLost(world);
  },
  waveList(world, n) {
    const d = this.diff(world), seed = (world.setup.seed >>> 0) % 9973, out = [];
    const count = Math.round((4 + n * 1.5) * d.count);
    for (let i = 0; i < count; i++) {
      const r = hash2(seed, n * 97 + i, 33);
      let t = 'slime';
      if (n >= 2 && r < 0.16 + Math.min(0.24, n * 0.016)) t = 'wolf';
      else if (n >= 4 && r > 0.9 - Math.min(0.14, n * 0.007)) t = 'bigSlime';
      if (n >= 7 && t === 'wolf' && hash2(seed, n * 31 + i, 9) < 0.12 + n * 0.012) t = 'alphaWolf';
      out.push(t);
    }
    const boss = n === 20 ? 'ancientGolem' : n % 5 === 0 ? 'golem' : null;
    if (boss) out.splice(Math.min(3, out.length), 0, boss);
    if (n === 20) out.splice(Math.min(10, out.length), 0, 'golem');
    return out;
  },
  startWave(world) {
    const N = world.ninja;
    N.wave++; N.phase = 'fight'; N.t = 0;
    N.queue = this.waveList(world, N.wave); N.spawnT = 0.6; N.total = N.queue.length;
    if (N.wave === 1) N.startTick = world.tick;
    const boss = N.queue.find((t) => CONFIG.units[t].boss);
    if (typeof NinjaTalk !== 'undefined') NinjaTalk.onWave(world, N.wave);
    if (boss) UI.msg(`Wave ${N.wave}: the ground shakes. ${CONFIG.units[boss].name === 'Old Cairn' ? 'The Old Cairn, oldest of the stone giants, is coming!' : 'A Stone Golem is coming!'}`, 4200);
    Sound.play(boss ? 'alarm' : 'horn');
    Music.fight();
    if (typeof NinjaUI !== 'undefined') NinjaUI.banner(`Wave ${N.wave}`, boss ? 'Boss wave' : `${N.total} monsters`);
  },
  startNow(world) { const N = world.ninja; if (N && !N.over && (N.phase === 'prep' || N.phase === 'gap')) N.t = 0; },
  waveCleared(world) {
    const N = world.ninja, C = CONFIG.ninja;
    if (N.wave >= C.waves) { this.end(world, true); return; }
    N.phase = 'gap'; N.t = C.gapSeconds;
    N.ki = Math.min(C.kiMax, N.ki + 25);
    { const r = world.players[0].res; r.gold += 40 + N.wave * 5; r.food += 60 + N.wave * 8; r.wood += 30 + N.wave * 4; }   // the grateful village brings what it can spare
    Sound.play('fanfare');
    if (typeof NinjaUI !== 'undefined') NinjaUI.banner(`Wave ${N.wave} beaten`, `${C.waves - N.wave} to go`);
  },
  /** Villagers run inside when a monster comes close, and go back to work once it has been quiet for a few seconds.
      The Town Hall shoots more arrows with people inside. */
  shelter(world) {
    const N = world.ninja, mons = [];
    for (const u of world.units) {
      if (u.owner !== 1 || !u.alive || u.animal || !CONFIG.units[u.type].monster) continue;
      const st = u.st;
      if (st && (st.stun > 0 || st.freeze > 0 || st.bind > 0 || st.daze > 0)) continue;   // held or dazed: no danger now
      mons.push(u);
    }
    for (const v of N.vills) {
      if (v.order && v.order.type === 'garrison') continue;
      let threat = null;
      for (const m of mons) {
        const d = Math.hypot(m.x - v.x, m.y - v.y);
        if (d < CONFIG.ninja.shelterNear || (d < CONFIG.ninja.shelterNear * 1.7 && m.order && m.order.target === v.id)) { threat = m; break; }
      }
      if (!threat) continue;
      const s = Combat.shelterFor(world, 0, v.x, v.y);
      if (s && rectDist(v.x, v.y, s.i, s.j, s.w, s.h) < 18) { Orders.garrison(world, [v], s); continue; }
      // nowhere to hide: run away from it, towards the Town Hall if possible
      const th = world.entities[world.players[0].townHall];
      let dx = v.x - threat.x, dy = v.y - threat.y;
      if (th && !th.dead) { dx += (th.x - v.x) * 0.15; dy += (th.y - v.y) * 0.15; }
      const l = Math.hypot(dx, dy) || 1, p = this.spotNear(v.x + (dx / l) * 4, v.y + (dy / l) * 4, 4);
      if (p) Orders.move(world, [v], p.x, p.y);
    }
    for (const b of world.buildings) {
      if (b.dead || b.owner !== 0 || !b.garrison || !b.garrison.length) continue;
      if (mons.some((m) => rectDist(m.x, m.y, b.i, b.j, b.w, b.h) < 8)) b.quietT = 0;
      else if ((b.quietT = (b.quietT || 0) + 0.5) >= 3) { b.quietT = 0; Combat.ungarrison(world, b); }
    }
  },
  checkLost(world) {
    const N = world.ninja, pl = world.players[0];
    if (N.people > 0) { N.lostT = undefined; return; }
    const th = pl.townHall >= 0 ? world.entities[pl.townHall] : null;
    const training = th && !th.dead && th.queue.length && th.queue[0] === 'villager';
    if (training && N.lostT === undefined) { N.lostT = world.tick; return; }
    if (training && world.tick - N.lostT < 40 * TPS) return;
    this.end(world, false);
  },
  end(world, win) {
    const N = world.ninja;
    if (N.over) return;
    N.over = true; N.phase = win ? 'won' : 'lost'; N.endTick = world.tick;
    for (const u of world.units) if (u.owner === 1 && u.alive && win) Sim.kill(world, u);
    Sound.play(win ? 'victory' : 'defeat');
    Music.want(win ? 'win' : 'lose');
    if (typeof NinjaUI !== 'undefined') setTimeout(() => { if (Game.world === world) NinjaUI.showEnd(win); }, win ? 1600 : 1200);
  },

  /** A monster climbs out of a lair. */
  spawn(world, type, at, props) {
    const N = world.ninja, def = CONFIG.units[type], d = this.diff(world);
    let L = at;
    if (!L) {
      L = def.boss ? N.lairs[Math.floor(hash2(N.wave, 7, 2) * N.lairs.length)] : N.lairs[N.spawnN % N.lairs.length];
      N.spawnN++;
    }
    let p = null;
    for (let k = 0; k < 6 && !p; k++) {
      const a = hash2(N.spawnN, k, 11) * TAU, r = (at ? 0.4 : 0.6) + hash2(N.spawnN, k, 12) * (at ? 0.6 : 1.8);
      const x = L.x + Math.cos(a) * r, y = L.y + Math.sin(a) * r;
      if (Nav.okAt(x, y)) p = { x, y };
    }
    if (!p) p = Nav.nearest(L.x, L.y, -1, 5) || { x: L.x, y: L.y };
    const grow = 1 + (def.boss ? 0.02 : 0.025) * Math.max(0, N.wave - 1), hp = Math.round(def.hp * d.hp * grow);
    const u = world.addUnit(type, 1, p.x, p.y, Object.assign({ d3: def.d3, variant: def.variant || '', scale: def.scale || 1, retT: 0, dir: Math.floor(hash2(N.spawnN, 1, 4) * 8),
      atkMul: d.dmg * (1 + 0.015 * Math.max(0, N.wave - 1)), stance: 'aggressive', st: null }, props || {}));
    u.hp = u.maxHp = hp;
    if (!at) N.fx.push({ kind: 'rise', x: p.x, y: p.y, t: 0, life: 0.7, big: def.boss ? 2.4 : def.scale || 1 });
    if (def.boss) {
      N.boss = u.id;
      if (world === Fog.w) { N.shake = Math.max(N.shake, 6); Sound.play('rumble'); }
    }
    return u;
  },

  /* ---------------------------------------------------------------- thinking */
  /** For Ren and the monsters, in place of the usual soldier's thinking. True: nothing more to do this tick. */
  think(world, u) {
    if (!world.ninja) return false;
    if (u.type === 'ninja') return world.ninja.hero === u.id ? this.heroThink(world, u) : Party.think(world, u);   // partners (Ninja Quest) think for themselves
    if (u.type === 'shade') return NinjaSkills.shadeThink(world, u);
    if (u.type === 'kitsune') return NinjaSkills.foxThink(world, u);
    if (u.type === 'decoy') { u.vx = u.vy = 0; return true; }
    return this.monsterThink(world, u);
  },
  monsterThink(world, u) {
    if (u.st && NinjaSkills.status(world, u)) return true;
    if ((u.retT -= DT) > 0) return false;
    u.retT = 0.55 + hash2(u.id, world.tick, 7) * 0.5;
    const t = NinjaSkills.forcedTarget(world, u) || this.pickTarget(world, u);
    if (!t) return false;
    const o = u.order;
    if (!o || o.type !== 'attack' || o.target !== t.id) this.attack(u, t);
    return false;
  },
  attack(u, t) {
    Paths.cancel(u);
    u.order = { type: 'attack', target: t.id, auto: false };
    if (u.state !== 'strike') u.state = 'idle';
    u.repaths = 0;
  },
  pickTarget(world, u) {
    const N = world.ninja, hero = this.hero(world), def = CONFIG.units[u.type];
    let dh = 1e9;
    if (hero && hero.alive && !hero.hidden) {
      dh = Math.hypot(hero.x - u.x, hero.y - u.y);
      if (dh < def.aggro || (u.angry > world.tick && dh < 7)) return hero;
      // a boss that has seen the ninja wants him above all: boss waves are a duel
      if (def.boss && (dh < 8 || (u.order && u.order.target === hero.id && dh < 13))) return hero;
    }
    const cur = u.order && u.order.type === 'attack' ? world.entities[u.order.target] : null;
    if (cur && cur.kind === KIND.UNIT && cur.alive && cur.type === 'villager' && cur.inside < 0 && Math.hypot(cur.x - u.x, cur.y - u.y) < 3) return cur;
    let best = null, bd = 1e9;
    for (const v of N.vills) { const d = Math.hypot(v.x - u.x, v.y - u.y); if (d < bd) { bd = d; best = v; } }
    if (best) return best;
    // everyone is inside: a monster at the walls turns on the ninja when he comes to drive it off
    if (dh < 6) return hero;
    for (const b of world.buildings) {
      if (b.dead || b.owner !== 0 || b.type === 'farm') continue;
      const d = rectDist(u.x, u.y, b.i, b.j, b.w, b.h);
      if (d < bd) { bd = d; best = b; }
    }
    return best || (hero && hero.alive ? hero : null);
  },
  /** Someone hurt a monster: if it was Ren and he is close, it turns on him for a while. */
  provoked(world, t, from) {
    if (!from || from.type !== 'ninja' || !t.alive) return;
    if (Math.hypot(from.x - t.x, from.y - t.y) < 4 && hash2(t.id, world.tick, 3) < 0.6) { t.angry = world.tick + 4 * TPS; t.retT = 0; }
  },
  /** A big blow (the golem's fists) hurts everyone of yours around where it lands. */
  splash(world, u, t, atk) {
    const def = CONFIG.units[u.type], R = def.splash, x = t.x, y = t.y;
    Sim.near(world, x, y, R + 0.4, (v) => {
      if (v === t || v.owner !== 0 || !v.alive) return;
      if (Math.hypot(v.x - x, v.y - y) > R + v.radius) return;
      Sim.damage(world, u, v, atk * 0.6, 'melee');
    });
    world.ninja.fx.push({ kind: 'quake', x, y, t: 0, life: 0.6, r: R });
    if (world === Fog.w) { world.ninja.shake = Math.max(world.ninja.shake, 5); Sound.play('rumble'); }
  },
  /** Someone died: count it, give Ren some Ki, split big slimes. */
  killed(world, u) {
    const N = world.ninja; if (!N) return;
    const def = CONFIG.units[u.type];
    if (u.owner === 1 && !u.animal && def && def.monster) {
      N.kills++;
      N.ki = Math.min(CONFIG.ninja.kiMax, N.ki + CONFIG.ninja.kiPerKill * (def.boss ? 10 : 1));
      if (def.splits && !N.over) for (let k = 0; k < def.splits; k++) {
        const at = { x: u.x + (k ? 0.3 : -0.3), y: u.y + (k ? -0.2 : 0.2) };
        const c = world.quest ? Quest.spawn(world, 'slime', Object.assign(at, { lvl: u.qlvl || 1 }), { hunt: u.hunt, blood: u.blood, lair: u.lair }) : this.spawn(world, 'slime', at);
        if (c) c.hp = c.maxHp = Math.round(c.maxHp * 0.7);
      }
      if (def.boss) {
        N.fx.push({ kind: 'bossDown', x: u.x, y: u.y, t: 0, life: 1.4 });
        UI.msg(`The ${def.name} crumbles!`, 3000);
        if (world === Fog.w) N.shake = Math.max(N.shake, 8);
      }
    } else if (u.owner === 0 && u.type === 'villager') N.lost++;
  },
  /** Your people are being attacked: a ping on the minimap and an arrow at the edge of the screen. */
  alert(world, e) {
    const N = world.ninja, now = world.tick;
    N.alert = { x: e.x, y: e.y, t: now };
    if (now - N.alertAt < 7 * TPS) return;
    N.alertAt = now;
    Sound.play('alarm');
    if (Game.mini) Game.mini.ping(e.x, e.y);
  },

  /* ---------------------------------------------------------------- Ren */
  heroThink(world, u) {
    const N = world.ninja, C = CONFIG.ninja, I = this.input;
    for (const k in N.cd) if (N.cd[k] > 0) N.cd[k] = Math.max(0, N.cd[k] - DT);
    if (u.down > 0) {
      I.cast = -1;
      u.down -= DT;
      if (u.down <= 0 && !N.over) this.respawn(world, u);
      return true;
    }
    if (u.safe > 0) u.safe -= DT;
    if (u.sleepy) { I.cast = -1; I.taps = 0; I.strike = false; u.act = null; return true; }      // asleep (Ninja Quest's survival rules)
    if (u.comboT > 0) u.comboT -= DT;
    if (u.flinch > 0) u.flinch -= DT;
    N.ki = Math.min(C.kiMax, N.ki + C.kiRegen * DT * (u.kiBoost > 0 ? 2 : 1));
    // out of the fight for a while: wounds close
    if (world.tick - (u.hurtAt ?? -1e9) > 5 * TPS && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.03 * DT * (u.regenK ?? 1));
    if (I.cast >= 0) {
      if (I.castTick === undefined) I.castTick = world.tick;
      const r = NinjaSkills.cast(world, u, I.cast);
      if (r !== 'busy' || world.tick - I.castTick > 0.8 * TPS) { I.cast = -1; I.castTick = undefined; }
    }
    if (I.ride) { I.ride = false; NinjaSkills.toggleRide(world, u); }
    if ((I.taps > 0 || I.strike) && this.canStrike(u)) this.startStrike(world, u);
    if (u.act) this.actStep(world, u);
    const a = u.act, m = Math.min(1, Math.hypot(I.mx, I.my));
    if (!(a && a.lock)) {
      if (m > 0.12) {
        let tx = (I.mx / 32 + I.my / 16) / 2, ty = (I.my / 16 - I.mx / 32) / 2;
        const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        const k = m * C.heroSpeed * (u.spd || 1) * (a ? a.move ?? 0.25 : 1) * (u.haste > 0 ? 1.35 : 1) * (u.ride === 'kitsune' ? 1.7 : 1) * (u.survSpd ?? 1) * DT;
        u.vx += tx * k; u.vy += ty * k;
        if (!a) { u.ang = Math.atan2(ty, tx); Sim.setAnim(u, 'run'); }
        u.runPh = (u.runPh + k / 2.2) % 1;   // one running cycle per 2.2 tiles: long strides at speed
      } else if (!a) Sim.setAnim(u, 'idle');
    }
    u.dir = ((Math.round(u.ang / (Math.PI / 4)) % 8) + 8) % 8;
    return true;
  },
  canStrike(u) { const a = u.act; return !a || (a.kind === 'strike' && a.t >= a.dur * 0.72); },
  /** The nearest monster Ren could reach with a blow or a short lunge. */
  nearestFoe(world, u, r) {
    let best = null, bd = r;
    Sim.near(world, u.x, u.y, r, (v) => {
      if (v.owner !== 1 || v.animal || !v.alive || v.hidden) return;
      const d = Math.hypot(v.x - u.x, v.y - u.y) - v.radius;
      if (d < bd) { bd = d; best = v; }
    });
    return best;
  },
  startStrike(world, u) {
    const I = this.input, C = CONFIG.ninja;
    if (I.taps > 0) I.taps--;
    const n = u.comboT > 0 || (u.act && u.act.kind === 'strike') ? (u.combo + 1) % 3 : 0, def = C.combo[n];
    const foe = this.nearestFoe(world, u, 2.8);
    let lunge = 0;
    if (foe) {
      u.ang = Math.atan2(foe.y - u.y, foe.x - u.x);
      const d = Math.hypot(foe.x - u.x, foe.y - u.y) - foe.radius - u.radius;
      if (d > def.reach * 0.55) lunge = Math.min(1.1, d - def.reach * 0.45);
    } else if (Math.hypot(I.mx, I.my) > 0.12) {
      const tx = (I.mx / 32 + I.my / 16) / 2, ty = (I.my / 16 - I.mx / 32) / 2;
      u.ang = Math.atan2(ty, tx);
    }
    u.act = { kind: 'strike', n, t: 0, dur: def.dur, hit: false, lunge: lunge + (n === 2 ? 0.35 : 0.1), move: 0.2, anim: def.anim };
    u.combo = n;
    Sim.setAnim(u, def.anim); u.at = 0;
    Game.sfx('swish', u);
  },
  /** The action Ren is in the middle of: a blow, a dash, an art being cast. */
  actStep(world, u) {
    const a = u.act;
    a.t += DT;
    if (a.kind === 'strike') {
      const def = CONFIG.ninja.combo[a.n];
      if (a.lunge > 0 && a.t <= a.dur * 0.45) {
        const s = (a.lunge * DT) / (a.dur * 0.45);
        u.vx += Math.cos(u.ang) * s; u.vy += Math.sin(u.ang) * s;
      }
      if (!a.hit && a.t >= a.dur * def.hitAt) { a.hit = true; this.cleave(world, u, def); }
      if (a.t >= a.dur) { u.act = null; u.comboT = 0.42; }
      return;
    }
    NinjaSkills.actStep(world, u, a);
  },
  /** A sword blow: everything in front of Ren within reach. */
  cleave(world, u, def) {
    // inside the Spirit Colossus, the giant's sword sweeps far wider and harder
    if (u.colossus > 0) def = Object.assign({}, def, { reach: def.reach * 2.1, dmg: def.dmg * 2.4, arc: 260, shake: 4 });
    // on the spirit fox, Strike is its bite: longer reach, far harder
    else if (u.ride === 'kitsune') def = Object.assign({}, def, { reach: def.reach * 1.9, dmg: def.dmg * 2.2, arc: 160, shake: 3 });
    const N = world.ninja, ca = Math.cos(u.ang), sa = Math.sin(u.ang), half = (def.arc * Math.PI) / 360;
    let hits = 0;
    Sim.near(world, u.x, u.y, def.reach + 0.8, (v) => {
      if (v.owner !== 1 || v.animal || !v.alive) return;
      const dx = v.x - u.x, dy = v.y - u.y, d = Math.hypot(dx, dy);
      if (d - v.radius > def.reach) return;
      if (d > 0.3 && Math.acos(clamp((dx * ca + dy * sa) / d, -1, 1)) > half) return;
      this.hurt(world, u, v, def.dmg * this.heroMul(u), 'melee');
      if (!CONFIG.units[v.type].boss && d > 0.05) NinjaSkills.push(v, dx / d, dy / d, def.anim === 's3' ? 0.5 : 0.18);
      hits++;
    });
    N.fx.push({ kind: 'slash', x: u.x, y: u.y, ang: u.ang, n: def.anim, t: 0, life: 0.22, r: def.reach, big: u.colossus > 0 });
    if (hits) { Game.sfx('sword', u); if (def.shake && world === Fog.w) N.shake = Math.max(N.shake, def.shake); }
  },
  heroMul(u) { return u.power > 0 ? 1.5 : 1; },
  /** Ren's (or one of his arts') damage, with a number that floats up. */
  hurt(world, from, t, amount, kind) {
    if (!t.alive) return;
    const before = t.hp;
    Sim.damage(world, from, t, amount, kind);
    this.provoked(world, t, from);
    const dealt = Math.max(0, before - Math.max(0, t.hp));
    if (dealt > 0 && world === Fog.w) {
      const N = world.ninja;
      if (N.nums.length > 40) N.nums.shift();
      N.nums.push({ x: t.x, y: t.y, v: Math.round(dealt), t: 0, big: dealt >= 60, seed: Math.random() });
    }
  },
  /** Something hits Ren. Returns true when it has been dealt with here (in place of the usual damage). */
  heroHit(world, from, t, amount, kind) {
    if (t.down > 0 || t.npc) return true;
    if (t.safe > 0) return true;
    if (t.ride === 'kitsune' && NinjaSkills.rideHit(world, t, from, amount)) return true;
    const shielded = NinjaSkills.shield(world, t, from, amount);
    if (shielded <= 0) return true;
    let dmg = Math.max(1, (shielded - Stats.armor(world, t, kind)) * (t.dmgTaken || 1));
    t.hp -= dmg; t.hurtAt = world.tick;
    if (world === Fog.w) Game.hitFx(world, t, from, kind);
    if (world === Fog.w) { const N = world.ninja; N.nums.push({ x: t.x, y: t.y, v: Math.round(dmg), t: 0, hero: true, seed: Math.random() }); }
    if (!t.act && dmg >= 12) { t.flinch = 0.18; }
    if (t.hp <= 0) this.heroDown(world, t);
    return true;
  },
  heroDown(world, u) {
    const N = world.ninja, C = CONFIG.ninja;
    u.hp = 0; u.down = C.respawnSeconds; u.dead = true; u.state = 'down'; u.act = null;
    u.order = null; u.path = null; u.anim = 'death'; u.at = 0; u.vx = u.vy = 0;
    N.downs++;
    NinjaSkills.heroDown(world, u);
    Sound.play('dieSoldier');
    if (!N.quest) UI.msg(`${N.name} is down! Back at the Town Hall in ${C.respawnSeconds} seconds.`, 3600);
  },
  respawn(world, u) {
    const pl = world.players[0], th = pl.townHall >= 0 ? world.entities[pl.townHall] : null;
    let x = pl.start.x, y = pl.start.y;
    if (th && !th.dead) { x = th.x + 2.6; y = th.y + 2.6; }
    else { const b = world.buildings.find((o) => !o.dead && o.owner === 0); if (b) { x = b.x + 2; y = b.y + 2; } }
    const p = this.spotNear(x, y, 8) || { x, y };
    Object.assign(u, { x: p.x, y: p.y, px: p.x, py: p.y, dead: false, state: 'idle', hp: u.maxHp, down: 0, safe: CONFIG.ninja.safeSeconds, act: null, anim: 'idle', at: 0, ang: Math.PI / 4 });
    world.ninja.fx.push({ kind: 'smoke', x: p.x, y: p.y, t: 0, life: 0.6, r: 1.2 });
    Sound.play('poof');
  },
};

/* ---------------------------------------------------------------- the village runs itself */
// the village's own steward (the same one the rival houses use) does only the peaceful work
{
  const init = AI.init, think = AI.think, plan = AI.plan, level = AI.level;
  AI.init = function (world) {
    if (!Ninja.on(world)) { init.call(this, world); return; }
    world.ai = world.players.map((pl, p) => (p === 0 ? this.fresh(world, 0) : null));
    world.aiWps = [];
  };
  AI.think = function (world, st) {
    if (!Ninja.on(world)) { think.call(this, world, st); return; }
    const c = this.survey(world, st);
    this.economy(world, st, c);
    this.construct(world, st, c);
    this.repair(world, st, c);
  };
  AI.plan = function (world, st, c) {
    const out = plan.call(this, world, st, c);
    return Ninja.on(world) ? out.filter((it) => NINJA_BUILD.has(it.type)) : out;
  };
  AI.level = function (world) {
    const L = level.call(this, world);
    if (!Ninja.on(world)) return L;
    if (!world.ninjaL || world.ninjaL.base !== L) {
      const V = CONFIG.ninja.villagerTarget[world.setup.difficulty] || CONFIG.ninja.villagerTarget.normal;
      world.ninjaL = Object.assign({}, L, { base: L, villagers: [V, V, V, V], firstAttack: 1e9, barracksAt: 999, think: 1.5 });
    }
    return world.ninjaL;
  };
  const vstep = Victory.step;
  Victory.step = function (world) { if (Ninja.on(world)) return; vstep.call(this, world); };
  const attack = Stats.attack;
  Stats.attack = function (world, e) { const a = attack.call(this, world, e); return e.atkMul ? a * e.atkMul : a; };
}
