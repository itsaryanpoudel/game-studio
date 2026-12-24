/* ============================== SIM · RIVAL HOUSES ============================== */
/* Every rival is run by a steward that keeps to your rules: it pays the same costs,
   builds and trains in the same buildings, gathers at the same speed and only knows
   what its own people can see now or have seen before (it never looks through the
   fog). Easy, Normal and Hard differ in how quickly it decides, how many villagers
   and soldiers it keeps, how far through the ages it goes and when it first marches. */

// research a rival takes up when it has resources to spare, in this order
const AI_ECO = ['wheelbarrow', 'wood1', 'farm1', 'gold1', 'handcart', 'wood2', 'farm2', 'gold2', 'stone1', 'wood3', 'farm3', 'gold3', 'stone2', 'stone3'];
const AI_MIL = ['melee1', 'armor1', 'ranged1', 'promoteMilitia', 'promoteSpear', 'promoteArcher', 'promoteSkirm', 'promoteScout', 'melee2', 'armor2', 'ranged2',
  'masonry', 'towerRange', 'siegeAcc', 'strongWalls', 'promoteKnight', 'melee3', 'armor3', 'ranged3'];
// how much better each soldier is against each kind of enemy soldier (added to a base of 1)
const AI_COUNTER = {
  militia: { infantry: 0.8, siege: 1.2, archer: 0.4 }, swordsman: { infantry: 1, siege: 1.2, archer: 0.4 },
  spearman: { cavalry: 2.2 }, pikeman: { cavalry: 2.4 },
  claymore: { infantry: 1.3, siege: 1.2, archer: 0.4 }, riverguard: { cavalry: 2, archer: 1.2 },
  lancer: { archer: 1.6, siege: 1.6 }, arbalester: { infantry: 1.5, cavalry: 0.8 },
  archer: { infantry: 1.4 }, longbowman: { infantry: 1.5 },
  skirmisher: { archer: 2 }, eliteSkirmisher: { archer: 2.2 },
  scout: { archer: 0.8, siege: 1.5 }, lightRider: { archer: 1, siege: 1.5 },
  knight: { archer: 1.4, siege: 1.5, infantry: 0.5 }, paladin: { archer: 1.5, siege: 1.5, infantry: 0.7 },
  horseArcher: { infantry: 1 },
};
const AI_PRODUCTION = ['barracks', 'archeryRange', 'stable', 'siegeWorkshop', 'castle', 'monastery'];
// buildings of each age that count towards the next one, in the order a rival puts them up
const AI_AGE_BUILDINGS = [['mill', 'lumberCamp', 'barracks', 'miningCamp'], ['blacksmith', 'archeryRange', 'stable'], ['siegeWorkshop', 'university', 'castle']];
const AI_CREW = { dock: 2, house: 1, farm: 1, mill: 1, lumberCamp: 1, miningCamp: 1, watchTower: 2, barracks: 2, archeryRange: 2, stable: 2, blacksmith: 2,
  siegeWorkshop: 3, university: 3, townHall: 4, castle: 5, wonder: 7, market: 2, monastery: 2 };

const AI = {
  level(world) { return CONFIG.ai.levels[world.setup.difficulty] || CONFIG.ai.levels.normal; },
  /** Soldiers it gathers before an attack in the given age. */
  waveSize(L, age) { return L.wave + (L.waveGrow ?? 2) * (age - 1); },
  tier(world) { return ['easy', 'normal', 'hard'].indexOf(world.setup.difficulty in CONFIG.ai.levels ? world.setup.difficulty : 'normal'); },
  /** A steward for every rival (player 0 is you). */
  init(world) { world.ai = world.players.map((pl, p) => (p === 0 ? null : this.fresh(world, p))); world.aiWps = this.waypoints(world); },
  fresh(world, p) {
    const L = this.level(world);
    return {
      p, next: p * 7, scout: -1, wpDone: [], wpCur: -1, scouted: false, rescoutAt: 0, visit: [],
      seen: { infantry: 0, archer: 0, cavalry: 0, siege: 0 },
      army: { state: 'home', group: [], target: -1, foe: -1, size: 0, next: Math.round(L.firstAttack * TPS), until: 0, lastX: 0, lastY: 0, stuckT: 0, wp: -1 },
      threatAt: -1e9, raidAt: -1e9, tx: 0, ty: 0, hiding: false, defending: false,
      needFarms: 0, camp: { wood: null, gold: null, stone: null }, fail: {}, rebalanceAt: 0,
      wantAge: false, wantStone: false, wonder: false, hx: undefined, hy: undefined,
    };
  },
  step(world) {
    if (!world.ai || !world.aiOn) return;
    const gap = Math.max(1, Math.round(this.level(world).think * TPS));
    for (const st of world.ai) {
      if (!st || world.tick < st.next) continue;
      st.next = world.tick + gap;
      const pl = world.players[st.p];
      if (!pl || pl.defeated) continue;
      this.think(world, st);
    }
  },
  think(world, st) {
    const c = this.survey(world, st);
    this.watch(world, st, c);
    this.defend(world, st, c);
    if (c.king) this.guardKing(world, st, c);
    this.research(world, st, c);
    this.economy(world, st, c);
    this.construct(world, st, c);
    this.military(world, st, c);
    this.navy(world, st, c);
    this.scouting(world, st, c);
    this.campaign(world, st, c);
    this.monks(world, st, c);
    this.trade(world, st, c);
    this.repair(world, st, c);
  },

  /* ---------- what the house has ---------- */
  survey(world, st) {
    const p = st.p, pl = world.players[p];
    const c = {
      pl, p, vills: [], idle: [], soldiers: [], ships: {}, b: {}, all: [], found: [], th: null, queued: 0,
      task: { food: 0, wood: 0, gold: 0, stone: 0 }, by: { food: [], wood: [], gold: [], stone: [] }, on: new Map(), builders: new Map(), ageCost: null,
    };
    for (const b of world.buildings) {
      if (b.dead || b.owner !== p) continue;
      (c.b[b.type] || (c.b[b.type] = [])).push(b);
      if (!CONFIG.buildings[b.type].wall) c.all.push(b);
      if (b.progress < 1) c.found.push(b);
      for (const t of b.queue) if (CONFIG.units[t] && t !== 'villager' && !CONFIG.units[t].naval) c.queued++;
    }
    const th = pl.townHall >= 0 ? world.entities[pl.townHall] : null;
    c.th = th && !th.dead && th.progress >= 1 ? th : null;
    for (const u of world.units) {
      if (u.owner !== p || u.animal || !u.alive) continue;
      if (u.type === 'king') { c.king = u; continue; }
      if (u.type === 'monk') { (c.monks || (c.monks = [])).push(u); continue; }
      if (u.naval) { (c.ships[u.type] || (c.ships[u.type] = [])).push(u); continue; }
      if (u.type !== 'villager') { if (isMilitaryType(u.type)) c.soldiers.push(u); continue; }
      c.vills.push(u);
      const t = this.taskOf(world, u);
      if (t === 'idle') c.idle.push(u);
      else if (t in c.task) { c.task[t]++; c.by[t].push(u); }
      let o = u.order;
      if (o && o.type === 'drop') o = o.resume;
      if (o && (o.type === 'gather' || o.type === 'hunt')) this.count(c, o.target);
      if (o && (o.type === 'build' || o.type === 'repair')) c.builders.set(o.target, (c.builders.get(o.target) || 0) + 1);
    }
    if (c.th) { st.hx = c.th.x; st.hy = c.th.y; }
    if (st.hx === undefined) { st.hx = pl.start.x; st.hy = pl.start.y; }
    c.home = { x: st.hx, y: st.hy };
    c.gp = this.gatherPoint(world, c.home);
    return c;
  },
  count(c, id) { c.on.set(id, (c.on.get(id) || 0) + 1); },
  /** What a villager is busy with: a resource, building, sheltering, or nothing. */
  taskOf(world, u) {
    if (u.inside >= 0) return 'inside';
    let o = u.order;
    if (!o) return 'idle';
    if (o.type === 'build' || o.type === 'repair') return 'build';
    if (o.type === 'garrison') return 'hide';
    if (o.type === 'attack') return 'fight';
    if (o.type === 'drop') { o = o.resume; if (!o) return u.carryRes || 'idle'; }
    if (o.type === 'farm') return 'food';
    if (o.type === 'gather' || o.type === 'hunt') {
      const t = world.entities[o.target];
      if (!t) return 'idle';
      return t.kind === KIND.UNIT ? 'food' : RES_OF[t.type] || 'idle';
    }
    return 'other';
  },
  /** Where soldiers wait: a little way from the Town Hall, towards the middle of the map. */
  gatherPoint(world, h) {
    const N = world.map.N;
    let dx = N / 2 - h.x, dy = N / 2 - h.y;
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    let x = h.x + dx * CONFIG.ai.gatherPoint, y = h.y + dy * CONFIG.ai.gatherPoint;
    if (!Nav.okAt(x, y)) { const n = Nav.nearest(x, y, -1, 8); if (n) { x = n.x; y = n.y; } }
    return { x, y, dx, dy };
  },
  centroid(units) {
    let x = 0, y = 0;
    for (const u of units) { x += u.x; y += u.y; }
    const n = units.length || 1;
    return { x: x / n, y: y / n };
  },
  /** Fighting strength of a group: grows with both its health and its damage. */
  strength(world, units) {
    let hp = 0, dps = 0;
    for (const u of units) {
      const d = CONFIG.units[u.type];
      if (!d) continue;
      hp += u.hp;
      if (!d.buildingsOnly) dps += Stats.attack(world, u) / (d.reload || 2);
    }
    return { hp, dps };
  },
  affords(st, c, cost, essential, margin = 0, hold = null) {
    const keep = !essential && st.wantAge ? c.ageCost : null;
    for (const r in cost) if (c.pl.res[r] - (keep && keep[r] ? keep[r] : 0) - (hold && hold[r] ? hold[r] : 0) - margin < cost[r]) return false;
    return true;
  },

  /* ---------- the enemy soldiers it has seen ---------- */
  watch(world, st) {
    const p = st.p, now = { infantry: 0, archer: 0, cavalry: 0, siege: 0 };
    for (const u of world.units) {
      if (u.animal || !u.alive || u.owner < 0 || u.owner === p || u.inside >= 0 || !isMilitaryType(u.type)) continue;
      if (!Fog.sees(p, u.x, u.y)) continue;
      for (const k of CONFIG.units[u.type].cls || []) if (k in now) now[k]++;
    }
    // the biggest force seen is remembered, and forgotten slowly
    const fade = Math.pow(0.996, this.level(world).think);
    for (const k in now) st.seen[k] = Math.max(st.seen[k] * fade, now[k]);
  },

  /* ---------- defending the base ---------- */
  nearBase(c, x, y) {
    const R = CONFIG.ai.baseRadius;
    if (Math.hypot(x - c.home.x, y - c.home.y) <= R) return true;
    for (const b of c.all) if (Math.abs(b.x - x) < 9 && Math.abs(b.y - y) < 9 && rectDist(x, y, b.i, b.j, b.w, b.h) <= 6) return true;
    return false;
  },
  defend(world, st, c) {
    const p = st.p, L = this.level(world), t = world.tick, A = st.army;
    const foes = [];
    for (const u of world.units) {
      if (u.animal || !u.alive || u.owner < 0 || u.owner === p || u.inside >= 0 || !Combat.enemies(p, u.owner)) continue;
      // enemy soldiers, and enemy villagers who are building something on its land
      if (!isMilitaryType(u.type) && !(u.order && u.order.type === 'build')) continue;
      if (!Fog.sees(p, u.x, u.y) || !this.nearBase(c, u.x, u.y)) continue;
      foes.push(u);
    }
    // an enemy tower or castle going up on its doorstep (not a neighbour's own Town Hall)
    let fort = null;
    for (const b of world.buildings) {
      const def = CONFIG.buildings[b.type];
      if (b.dead || b.owner < 0 || b.owner === p || def.wall || !def.attack || b.type === 'townHall' || !Combat.enemies(p, b.owner) || !Fog.seen(p, b)) continue;
      if (Math.hypot(b.x - c.home.x, b.y - c.home.y) <= CONFIG.ai.baseRadius) { fort = b; break; }
    }
    // villagers come out once no enemy soldiers have been near for a little while
    if (foes.some((u) => isMilitaryType(u.type))) st.raidAt = t;
    if (st.hiding && t - (st.raidAt || 0) > 8 * TPS) {
      for (const b of c.all) if (b.garrison && b.garrison.length) Combat.ungarrison(world, b);
      st.hiding = false;
    }
    if (!foes.length && !fort) {
      if (st.defending && t - st.threatAt > 8 * TPS) {
        // all clear: soldiers back to their place
        const back = c.soldiers.filter((u) => u.inside < 0 && u.id !== st.scout && !A.group.includes(u.id) && !(u.order && u.order.type === 'attack'));
        if (back.length) Orders.move(world, back, c.gp.x, c.gp.y);
        st.defending = false;
      }
      return;
    }
    st.threatAt = t;
    const raid = foes.filter((u) => isMilitaryType(u.type));
    const g = foes.length ? this.centroid(foes) : { x: fort.x, y: fort.y };
    st.tx = g.x; st.ty = g.y;
    const them = this.strength(world, raid);
    let defenders = c.soldiers.filter((u) => u.inside < 0 && u.id !== st.scout && !A.group.includes(u.id));
    const mine = this.strength(world, defenders);
    // the army comes home if it is close, or if the base cannot hold without it
    if (A.group.length && A.state !== 'home') {
      const army = A.group.map((id) => world.entities[id]).filter((u) => u && u.alive);
      const ag = this.centroid(army);
      const far = Math.hypot(ag.x - c.home.x, ag.y - c.home.y);
      if (far < CONFIG.ai.baseRadius * 1.6 || (L.hide && Math.sqrt(mine.hp * mine.dps) < 0.8 * Math.sqrt(them.hp * them.dps))) {
        defenders = defenders.concat(army);
        A.state = 'home'; A.group = []; A.target = -1;
        A.next = Math.max(A.next, t + 60 * TPS);
      }
    }
    for (const u of defenders) {
      const o = u.order;
      if (o && o.type === 'attack' && Combat.valid(world, u, world.entities[o.target])) continue;
      let best = null, bestD = Infinity;
      if (!Combat.onlyBuildings(u)) for (const e of foes) { if (e.naval && !Combat.canHitShips(u)) continue; const d = Math.hypot(e.x - u.x, e.y - u.y); if (d < bestD) { bestD = d; best = e; } }
      if (!best && fort) best = fort;
      if (best) { u.stance = 'aggressive'; Orders.attack(world, [u], best); }
    }
    if (defenders.length) st.defending = true;
    // villagers: shelter from a raid too strong to fight, or chase off a lone rider together
    const ours = Math.sqrt(mine.hp * mine.dps), theirs = Math.sqrt(them.hp * them.dps);
    // only a raid that its soldiers cannot easily handle is worth spending the savings for the next age on
    st.threatStrong = theirs > ours * 0.75;
    if (L.hide && raid.length >= 2 && theirs > ours * 1.2) {
      for (const v of c.vills) {
        if (v.inside >= 0 || (v.order && v.order.type === 'garrison')) continue;
        if (!raid.some((e) => Math.hypot(e.x - v.x, e.y - v.y) < 7)) continue;
        const s = Combat.shelterFor(world, p, v.x, v.y);
        if (s && rectDist(v.x, v.y, s.i, s.j, s.w, s.h) < 16) { Orders.garrison(world, [v], s); st.hiding = true; }
      }
    } else if (raid.length === 1 && !defenders.length && !Combat.isRanged(raid[0])) {
      const e = raid[0], near = c.vills.filter((v) => v.inside < 0 && Math.hypot(e.x - v.x, e.y - v.y) < 6 && !(v.order && v.order.type === 'attack'));
      if (near.length >= 3) Orders.attack(world, near.slice(0, 5), e);
    }
  },

  /** Kill the King: the King keeps to a quiet spot behind the Town Hall, and goes
      inside the nearest strong building when enemy soldiers come near him. */
  guardKing(world, st, c) {
    const k = c.king, p = st.p, t = world.tick;
    if (k.inside >= 0) return;    // he comes out with the villagers, once the raid is over
    let danger = null, dD = 11;
    for (const u of world.units) {
      if (u.animal || !u.alive || u.inside >= 0 || !Combat.enemies(p, u.owner) || !isMilitaryType(u.type) || !Fog.sees(p, u.x, u.y)) continue;
      const d = Math.hypot(u.x - k.x, u.y - k.y);
      if (d < dD) { dD = d; danger = u; }
    }
    if (danger) {
      st.raidAt = t;
      if (k.order && k.order.type === 'garrison') return;
      // the nearest building that shoots back (a Town Hall, tower or castle), or failing that any with room
      let best = null, bestD = Infinity;
      for (const b of world.buildings) {
        const def = CONFIG.buildings[b.type];
        if (b.dead || b.owner !== p || Combat.room(b) <= 0) continue;
        const d = rectDist(k.x, k.y, b.i, b.j, b.w, b.h) - (def.attack ? 6 : 0);
        if (d < bestD) { bestD = d; best = b; }
      }
      if (best && bestD < 24) { Orders.garrison(world, [k], best); st.hiding = true; return; }
      // nowhere to hide: run away from the danger
      const dx = k.x - danger.x, dy = k.y - danger.y, L = Math.hypot(dx, dy) || 1;
      const C = Nav.components(), N = world.map.N, kc = C[Math.floor(k.y) * N + Math.floor(k.x)];
      const n = Nav.nearest(k.x + (dx / L) * 8, k.y + (dy / L) * 8, kc, 6);
      if (n && !(k.order && k.order.type === 'move')) Orders.move(world, [k], n.x, n.y);
      return;
    }
    // all quiet: back to his place behind the Town Hall, on the side away from the middle of the map
    if (k.order || t - st.raidAt < 6 * TPS) return;
    if (st.kx === undefined || t > (st.kAt || 0)) {
      const N = world.map.N, h = c.home;
      let dx = h.x - N / 2, dy = h.y - N / 2;
      const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      const n = Nav.nearest(h.x + dx * 4.2, h.y + dy * 4.2, -1, 6);
      if (n) { st.kx = n.x; st.ky = n.y; }
      st.kAt = t + 60 * TPS;
    }
    if (st.kx !== undefined && Math.hypot(k.x - st.kx, k.y - st.ky) > 3) Orders.move(world, [k], st.kx, st.ky);
  },

  /* ---------- ages and research ---------- */
  research(world, st, c) {
    const p = st.p, L = this.level(world), pl = c.pl, next = pl.age + 1, id = `age${next}`;
    st.wantAge = false;
    const ageing = Object.keys(pl.researching).some((k) => CONFIG.research[k] && CONFIG.research[k].ageUp);
    if (next <= Math.min(CONFIG.ages.length, L.maxAge) && !ageing && c.th && c.vills.length >= Math.floor(L.villagers[pl.age - 1] * 0.85)) {
      st.wantAge = true;
      c.ageCost = CONFIG.research[id].cost;
      if (!Research.why(world, p, id) && !Build.missing(pl, c.ageCost) && c.th.queue.length < 3) {
        if (!Production.enqueue(world, c.th, id)) { st.wantAge = false; c.ageCost = null; }
      }
    }
    // one more piece of research at a time, from what is spare
    const margin = Math.round((1 - L.research) * 500);
    const list = pl.age >= 3 && c.soldiers.length >= 10 ? AI_MIL.concat(AI_ECO) : AI_ECO.concat(AI_MIL);
    for (const rid of list) {
      const r = CONFIG.research[rid];
      if (!r || pl.done[rid] || pl.researching[rid] !== undefined || r.age > pl.age) continue;
      const at = (c.b[r.at] || []).find((b) => b.progress >= 1 && (b.queue.length === 0 || (b.type === 'townHall' && c.vills.length >= L.villagers[pl.age - 1] && b.queue.length < 2)));
      if (!at || Research.why(world, p, rid) || !this.useful(world, st, c, r)) continue;
      if (!this.affords(st, c, r.cost, false, margin)) continue;
      if (!Production.enqueue(world, at, rid)) return;
    }
  },
  useful(world, st, c, r) {
    const n = (f) => c.soldiers.filter((u) => f(CONFIG.units[u.type], u)).length;
    if (r.gather) {
      const k = Object.keys(r.gather)[0];
      return k === 'farm' ? (c.b.farm || []).length >= 4 : c.task[k] >= 3;
    }
    if (r.vSpeed) return c.vills.length >= 15;
    if (r.melee) return n((d) => !Stats.isRanged(d) && !d.siege) >= 4;
    if (r.ranged) return n((d) => Stats.isRanged(d)) >= 3;
    if (r.armor) return c.soldiers.length >= 6;
    if (r.promote) { const from = Object.keys(r.promote)[0]; return n((d, u) => u.type === from) >= 3; }
    if (r.siegeAcc) return n((d, u) => d.siege && u.type !== 'batteringRam') >= 1;
    if (r.towerRange) return (c.b.watchTower || []).length + (c.b.castle || []).length >= 1;
    if (r.bHp || r.wallHp) return this.tier(world) >= 1 && c.pl.age >= 3;
    return true;
  },

  /* ---------- villagers: training and work ---------- */
  economy(world, st, c) {
    const p = st.p, L = this.level(world), pl = c.pl, th = c.th;
    st.needFarms = 0;
    if (th) {
      const queued = th.queue.filter((t) => t === 'villager').length;
      const ageReady = st.wantAge && c.ageCost && !Build.missing(pl, c.ageCost) && !Research.why(world, p, `age${pl.age + 1}`);
      // just before the first attack, food goes to soldiers rather than more villagers
      const arming = this.arming(world, st, c) && c.vills.length >= L.villagers[0] * 0.5;
      if (!ageReady && !arming && c.vills.length + queued < L.villagers[pl.age - 1] && queued < 2 && th.queue.length < 3 && pl.pop + queued < world.popCap(p)) Production.enqueue(world, th, 'villager');
    }
    const want = this.split(world, st, c);
    const pool = c.idle.length + c.task.food + c.task.wood + c.task.gold + c.task.stone;
    const need = {};
    for (const r in want) need[r] = want[r] * pool - c.task[r];
    const order = () => Object.keys(need).filter((r) => want[r] > 0).sort((a, b) => need[b] - need[a]);
    for (const u of c.idle) {
      for (const r of order()) if (this.assign(world, st, c, u, r)) { need[r]--; c.task[r]++; break; }
    }
    // now and then, move a worker or two from what has too many to what has too few
    if (world.tick >= st.rebalanceAt) {
      st.rebalanceAt = world.tick + 9 * TPS;
      const list = order();
      const lo = list[0], hi = list[list.length - 1];
      for (let n = 0; n < (this.tier(world) >= 2 ? 2 : 1); n++) {
        if (!lo || !hi || lo === hi || need[lo] < 1.5 || need[hi] > -1.5) break;
        const u = c.by[hi].filter((v) => v.carry <= 3 && v.inside < 0).sort((a, b) => Math.hypot(a.x - c.home.x, a.y - c.home.y) - Math.hypot(b.x - c.home.x, b.y - c.home.y))[0];
        if (!u || !this.assign(world, st, c, u, lo)) break;
        c.by[hi].splice(c.by[hi].indexOf(u), 1);
        need[lo]--; need[hi]++;
      }
    }
  },
  /** The share of workers each resource should have now. */
  split(world, st, c) {
    const pl = c.pl, age = pl.age, w = { food: 0.6, wood: 0.4, gold: 0, stone: 0 };
    if (age === 1) {
      if (c.vills.length >= 10 || (c.b.barracks || []).length) Object.assign(w, { food: 0.57, wood: 0.37, gold: 0.06 });
      // a hard rival cuts more wood early on, and leaves gold for later, for a barracks and spearmen in time for its first attack
      const L = this.level(world);
      if (L.earlyWood && !st.army.waves && !st.wantAge) { w.wood = L.earlyWood; w.food = 1 - L.earlyWood; w.gold = 0; }
    }
    else if (age === 2) Object.assign(w, { food: 0.44, wood: 0.36, gold: 0.15, stone: 0.05 });
    else if (age === 3) Object.assign(w, { food: 0.4, wood: 0.32, gold: 0.22, stone: 0.06 });
    else Object.assign(w, { food: 0.36, wood: 0.3, gold: 0.26, stone: 0.08 });
    if (st.wantAge && c.ageCost) { w.food += age === 1 ? 0.15 : 0.08; if (c.ageCost.gold) w.gold += 0.1; }
    if (st.wantStone) w.stone += 0.12;
    if (st.wonder) { w.gold += 0.1; w.stone += 0.16; w.wood += 0.05; }
    // fewer on what piles up beyond what it will spend soon, more on what is short
    const enough = { food: 1100, wood: 900, gold: st.wonder ? 1200 : 650, stone: st.wonder ? 1200 : st.wantStone ? 800 : 350 };
    if (st.wantAge && c.ageCost) for (const r in c.ageCost) enough[r] = Math.max(enough[r], c.ageCost[r] + 150);
    for (const r in w) {
      const v = pl.res[r], e = enough[r];
      if (v > e) w[r] *= 0.12; else if (v > e * 0.6) w[r] *= 0.55; else if (v < 100 && w[r] > 0) w[r] *= 1.35;
    }
    let sum = 0;
    for (const r in w) sum += w[r];
    for (const r in w) w[r] /= sum || 1;
    return w;
  },
  assign(world, st, c, u, r) {
    if (r === 'food') return this.assignFood(world, st, c, u);
    const t = this.findRes(world, st, c, r === 'wood' ? 'tree' : r, u);
    if (!t) return false;
    Orders.gather(world, [u], t);
    this.count(c, t.id);
    return true;
  },
  /** Food in the order that wastes least: meat on the ground, sheep by the Town Hall, bushes, fields, deer. */
  assignFood(world, st, c, u) {
    const animal = (deer) => {
      // only animals a short walk from somewhere to drop the meat: a long carry starves the town
      let best = null, bestD = deer ? 7 : 8;
      for (const a of world.units) {
        if (!a.animal || a.gone) continue;
        let ok = false, cap = 3;
        if (!deer && a.carcass) ok = a.amount > 0 && Fog.sees(st.p, a.x, a.y);
        else if (!deer && a.type === 'sheep') ok = a.alive && (a.owner === st.p || (a.owner < 0 && Fog.sees(st.p, a.x, a.y)));
        else if (deer && a.type === 'deer') { ok = a.alive && Fog.sees(st.p, a.x, a.y); cap = 2; }
        if (!ok || (c.on.get(a.id) || 0) >= cap) continue;
        const drop = world.dropoffFor(st.p, 'food', a.x, a.y);
        if (!drop) continue;
        const d = rectDist(a.x, a.y, drop.i, drop.j, drop.w, drop.h) - (a.carcass ? 2 : 0);
        if (d < bestD) { bestD = d; best = a; }
      }
      return best;
    };
    const go = (t) => { Orders.gather(world, [u], t); this.count(c, t.id); return true; };
    const meat = animal(false);
    if (meat) return go(meat);
    const bush = this.findRes(world, st, c, 'berry', u);
    if (bush) return go(bush);
    const f = Build.freeFarm(world, st.p, u.x, u.y, 30);
    if (f) { Orders.farm(world, [u], f); return true; }
    const deer = animal(true);
    if (deer) return go(deer);
    st.needFarms++;
    return false;
  },
  /** The best explored resource of this kind by one of its drop-offs; failing that, the nearest one
      seen (and a camp is wanted beside it). */
  findRes(world, st, c, type, u) {
    const p = st.p, map = world.map, N = map.N, res = RES_OF[type], cap = type === 'tree' ? 2 : 3;
    let best = null, bestS = Infinity;
    const look = (x, y, R) => {
      const i0 = Math.max(0, Math.floor(x - R)), i1 = Math.min(N - 1, Math.floor(x + R)), j0 = Math.max(0, Math.floor(y - R)), j1 = Math.min(N - 1, Math.floor(y + R));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * N + i, id = map.blocker[k];
        if (id < 0) continue;
        const e = world.entities[id];
        if (e.type !== type || e.dead || e.amount <= 0 || e.kind === KIND.BUILDING || !Fog.explored(p, k)) continue;
        const on = c.on.get(id) || 0;
        if (on >= cap) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d > R) continue;
        const s = d + on * 1.5 + Math.hypot(e.x - u.x, e.y - u.y) * 0.1;
        if (s < bestS) { bestS = s; best = e; }
      }
    };
    for (const b of c.all) if (world.accepts(b, res)) look(b.x, b.y, b.type === 'townHall' ? (type === 'tree' ? 7 : 9) : 6.5);
    if (best) return best;
    look(c.home.x, c.home.y, 30);
    if (best && type !== 'berry') {
      const camp = type === 'tree' ? 'lumberCamp' : 'miningCamp';
      if (!(c.b[camp] || []).some((b) => b.progress < 1)) st.camp[res] = { x: best.x, y: best.y };
    }
    return best;
  },

  /* ---------- buildings ---------- */
  construct(world, st, c) {
    const p = st.p, pl = c.pl;
    // foundations that nobody is working on get builders
    for (const b of c.found) if (!(c.builders.get(b.id) || 0)) this.sendBuilders(world, c, b, AI_CREW[b.type] || 2);
    const big = c.found.filter((b) => b.type !== 'house' && b.type !== 'farm').length;
    // what an important building still waits for is set aside, so lesser ones cannot keep spending it
    const hold = {};
    for (const it of this.plan(world, st, c)) {
      const going = c.found.filter((b) => b.type === it.type).length;
      if (going >= (it.limit || 1) || (!it.essential && big >= 2)) continue;
      if ((st.fail[it.type] || 0) > world.tick || Build.locked(world, p, it.type)) continue;
      const def = CONFIG.buildings[it.type];
      const cost = Build.cost(c.pl, it.type);
      if (!this.affords(st, c, cost, it.essential, 0, hold)) {
        if (!it.essential) break;
        for (const r in cost) hold[r] = (hold[r] || 0) + cost[r];
        continue;
      }
      const at = this.spot(world, st, c, it);
      const b = at ? Build.place(world, it.type, at[0], at[1], p) : null;
      if (!b) { st.fail[it.type] = world.tick + 20 * TPS; continue; }
      if (it.res) st.camp[it.res] = null;
      if (def.trains && it.type !== 'townHall') b.rally = { x: c.gp.x, y: c.gp.y, target: -1 };
      this.sendBuilders(world, c, b, AI_CREW[it.type] || 2);
      return;
    }
  },
  /** What it wants to build next, most important first. */
  plan(world, st, c) {
    const p = st.p, L = this.level(world), tier = this.tier(world), pl = c.pl, h = c.home, gp = c.gp, out = [];
    const has = (t) => (c.b[t] || []).length;
    const front = (k) => ({ x: h.x + gp.dx * k, y: h.y + gp.dy * k });
    const back = (k) => ({ x: h.x - gp.dx * k, y: h.y - gp.dy * k });
    const side = (k, s) => ({ x: h.x - gp.dy * k * s, y: h.y + gp.dx * k * s });
    if (!has('townHall')) out.push({ type: 'townHall', at: h, min: 0, max: 16, essential: true });
    const cap = world.popCap(p), trainers = c.all.filter((b) => b.progress >= 1 && b.queue.length && CONFIG.units[b.queue[0]]).length;
    if (pl.housing < world.setup.popLimit && cap - pl.pop <= 2 + 2 * trainers) out.push({ type: 'house', at: back(6), min: 0, max: 13, essential: true, limit: pl.age >= 2 ? 2 : 1 });
    if (!has('mill')) {
      const bush = this.nearestSeen(world, st, c, 'berry', 16);
      if (bush) out.push({ type: 'mill', at: bush, min: 1, max: 4, essential: true, drop: true });
      else if (c.vills.length >= 7) out.push({ type: 'mill', at: side(7, 1), min: 0, max: 9, essential: true });
    }
    for (const r of ['wood', 'gold', 'stone']) if (st.camp[r]) out.push({ type: r === 'wood' ? 'lumberCamp' : 'miningCamp', at: st.camp[r], min: 1, max: 4, essential: true, drop: true, res: r });
    // the first camps go up as soon as a few workers are walking to the woods or a gold seam
    if (!has('lumberCamp') && !st.camp.wood && c.task.wood >= 3) {
      const tree = this.nearestSeen(world, st, c, 'tree', 18);
      if (tree && Math.hypot(tree.x - h.x, tree.y - h.y) > 4) out.push({ type: 'lumberCamp', at: tree, min: 1, max: 4, essential: true, drop: true });
    }
    if (!has('miningCamp') && !st.camp.gold && c.task.gold >= 2) {
      const gold = this.nearestSeen(world, st, c, 'gold', 20);
      if (gold && Math.hypot(gold.x - h.x, gold.y - h.y) > 5) out.push({ type: 'miningCamp', at: gold, min: 1, max: 4, essential: true, drop: true });
    }
    const mill = (c.b.mill || []).find((b) => b.progress >= 1);
    if (st.needFarms > 0 && (mill || c.th)) out.push({ type: 'farm', at: c.th || mill || h, min: 0, max: 10, essential: true, farm: true, limit: 2 });
    if (!has('barracks') && (c.vills.length >= L.barracksAt || world.tick > (L.firstAttack - 230) * TPS)) {
      // with nowhere at all to train soldiers, a new Barracks comes before anything else
      const none = !has('archeryRange') && !has('stable') && !has('castle');
      out.push({ type: 'barracks', at: front(9), min: 0, max: 11, essential: none && (world.tick > (L.firstAttack - 230) * TPS || c.vills.length >= L.barracksAt + 3) });
    }
    // fields before the bushes and flocks run out: as many as the food workers that wild food cannot keep busy
    if (mill && !st.needFarms) {
      if (world.tick >= (st.wildAt || 0)) { st.wildAt = world.tick + 10 * TPS; st.wild = this.wildFood(world, st, c); }
      const share = this.split(world, st, c).food * (c.idle.length + c.task.food + c.task.wood + c.task.gold + c.task.stone);
      const fields = (c.b.farm || []).length + c.found.filter((b) => b.type === 'farm').length;
      const want = Math.min([6, 12, 18, 20][pl.age - 1], Math.ceil(share - (st.wild || 0) / 220));
      if (fields < want) out.push({ type: 'farm', at: c.th || mill, min: 0, max: 10, farm: true, limit: 2 });
    }
    // what the next age needs
    const going = new Set(c.found.filter((b) => CONFIG.buildings[b.type].age === pl.age && CONFIG.buildings[b.type].ageCounts !== false).map((b) => b.type));
    if (st.wantAge && Research.ageBuildings(world, p).length + going.size < CONFIG.ageAdvanceNeedsBuildings) {
      const spots = { mill: side(7, 1), lumberCamp: side(8, -1), barracks: front(9), miningCamp: side(8, 1), blacksmith: side(8, 1), archeryRange: front(9), stable: front(9), siegeWorkshop: front(10), university: side(9, -1), castle: front(7) };
      for (const t of AI_AGE_BUILDINGS[pl.age - 1] || []) if (!has(t) && !Build.locked(world, p, t)) { out.push({ type: t, at: spots[t], min: 0, max: 12 }); break; }
    }
    st.wantStone = false;
    if (pl.age >= 2) {
      if (!has('blacksmith')) out.push({ type: 'blacksmith', at: side(8, 1), min: 0, max: 11 });
      if (!has('archeryRange')) out.push({ type: 'archeryRange', at: front(9), min: 0, max: 12 });
      if (tier >= 1 && !has('stable')) out.push({ type: 'stable', at: front(9), min: 0, max: 12 });
      if (has('watchTower') < L.towers) { out.push({ type: 'watchTower', at: front(12), min: 0, max: 6 }); st.wantStone = pl.res.stone < 125; }
    }
    if (pl.age >= 3) {
      if (!has('siegeWorkshop')) out.push({ type: 'siegeWorkshop', at: front(10), min: 0, max: 12 });
      if (tier >= 1 && !has('university')) out.push({ type: 'university', at: side(9, -1), min: 0, max: 12 });
      if (tier >= 2 && !has('castle')) { out.push({ type: 'castle', at: front(7), min: 0, max: 11 }); st.wantStone = st.wantStone || pl.res.stone < 650; }
      if (tier >= 1 && has('university') && !has('monastery')) out.push({ type: 'monastery', at: side(9, 1), min: 0, max: 12 });
    }
    if (pl.age >= 2 && tier >= 1 && has('blacksmith') && !has('market') && c.vills.length >= 20) out.push({ type: 'market', at: back(10), min: 0, max: 13 });
    // a Dock, when there is water with fish close to home
    if (!has('dock') && mill && c.vills.length >= [16, 14, 12][tier]) {
      const at = this.dockAt(world, st, c);
      if (at) out.push({ type: 'dock', at, min: 0, max: 2 });
    }
    st.wonder = L.wonder && world.setup.victory !== 'conquest' && pl.age >= 4 && !has('wonder') && world.tick > CONFIG.ai.wonderAfter * TPS;
    if (st.wonder) out.push({ type: 'wonder', at: back(9), min: 0, max: 13 });
    // more places to train soldiers when resources pile up
    const R = pl.res;
    if (R.food > 900 && R.wood > 600 && R.gold > 350 && c.soldiers.length < L.army) {
      for (const t of ['barracks', 'archeryRange', 'stable']) if (has(t) === 1 && !Build.locked(world, p, t)) { out.push({ type: t, at: front(10), min: 0, max: 14 }); break; }
    }
    return out;
  },
  /** Where a Dock could go: by water with fish in it, near home. Looked for again now and then. */
  dockAt(world, st, c) {
    if (st.dockLook !== undefined && world.tick < st.dockLook) return st.dock;
    st.dockLook = world.tick + 60 * TPS; st.dock = null;
    const h = c.home, R = CONFIG.ai.dockRadius;
    const fish = world.entities.filter((e) => e.kind === KIND.FISH && !e.dead && e.amount > 0 && Math.hypot(e.x - h.x, e.y - h.y) < R)
      .sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y));
    for (const f of fish.slice(0, 4)) {
      const fc = Ships.patch(Nav.sea, f.x, f.y);
      if (fc < 0 || Nav.patchSize(Nav.sea, fc) < CONFIG.naval.minWater) continue;
      // from the fish towards home, the first spot that passes the Dock rules on the same water
      const sp = Ships.dockSpot(world, st.p, f.x + (h.x - f.x) * 0.3, f.y + (h.y - f.y) * 0.3, 12);
      if (!sp) continue;
      const fake = { naval: true, x: f.x, y: f.y };
      if (!Ships.dockReach(world, fake, { i: sp.i, j: sp.j, w: 3, h: 3 })) continue;
      if (Math.hypot(sp.i + 1.5 - h.x, sp.j + 1.5 - h.y) > R + 4) continue;
      st.dock = { x: sp.i + 1.5, y: sp.j + 1.5 };
      break;
    }
    return st.dock;
  },
  /** Food still to be had from bushes, sheep and meat a short walk from a mill or the Town Hall. */
  wildFood(world, st, c) {
    const p = st.p, map = world.map, N = map.N, drops = c.all.filter((b) => b.progress >= 1 && (b.type === 'mill' || b.type === 'townHall'));
    let sum = 0;
    const seen = new Set();
    for (const d of drops) {
      for (let j = Math.max(0, d.j - 6); j < Math.min(N, d.j + d.h + 6); j++) for (let i = Math.max(0, d.i - 6); i < Math.min(N, d.i + d.w + 6); i++) {
        const k = j * N + i, id = map.blocker[k];
        if (id < 0 || seen.has(id) || !Fog.explored(p, k)) continue;
        const e = world.entities[id];
        if (e.type === 'berry' && !e.dead && e.amount > 0) { seen.add(id); sum += e.amount; }
      }
    }
    for (const a of world.units) {
      if (!a.animal || a.gone || a.type === 'deer' || !(a.owner === p || a.carcass)) continue;
      const near = drops.some((d) => rectDist(a.x, a.y, d.i, d.j, d.w, d.h) < 8);
      if (near) sum += a.carcass ? a.amount : CONFIG.animals[a.type].food;
    }
    return sum;
  },
  nearestSeen(world, st, c, type, R) {
    const p = st.p, map = world.map, N = map.N, h = c.home;
    let best = null, bestD = R;
    for (let j = Math.max(0, Math.floor(h.y - R)); j <= Math.min(N - 1, Math.floor(h.y + R)); j++) {
      for (let i = Math.max(0, Math.floor(h.x - R)); i <= Math.min(N - 1, Math.floor(h.x + R)); i++) {
        const k = j * N + i, id = map.blocker[k];
        if (id < 0 || !Fog.explored(p, k)) continue;
        const e = world.entities[id];
        if (e.type !== type || e.dead || e.amount <= 0) continue;
        const d = Math.hypot(e.x - h.x, e.y - h.y);
        if (d < bestD) { bestD = d; best = e; }
      }
    }
    return best;
  },
  /** A free place for a building, searched in rings outwards from where it should go. */
  spot(world, st, c, it) {
    const [w, h] = CONFIG.buildings[it.type].size;
    const ci = Math.round(it.at.x - w / 2), cj = Math.round(it.at.y - h / 2);
    for (let r = it.min; r <= it.max; r++) {
      const ring = r === 0 ? [[0, 0]] : [];
      for (let d = -r; d < r && r > 0; d++) ring.push([d, -r], [r, d], [-d, r], [-r, -d]);
      for (const [di, dj] of ring) if (this.fits(world, st, c, it, ci + di, cj + dj, w, h)) return [ci + di, cj + dj];
    }
    return null;
  },
  /** Gap in tiles between a footprint and a building (0 when they touch). */
  gap(i, j, w, h, b) {
    return Math.max(b.i - (i + w), i - (b.i + b.w), b.j - (j + h), j - (b.j + b.h), 0);
  },
  fits(world, st, c, it, i, j, w, h) {
    if (Build.check(world, it.type, i, j, null, st.p)) return false;
    const th = c.th;
    // fields lie against the Town Hall, a Mill or another field
    if (it.farm) return c.all.some((b) => (b.type === 'townHall' || b.type === 'mill' || b.type === 'farm') && this.gap(i, j, w, h, b) === 0);
    // the ground right round the Town Hall is kept for fields
    if (th && it.type !== 'townHall' && it.type !== 'watchTower' && this.gap(i, j, w, h, th) < 3) return false;
    // a free path all round, and room to work at mines and bushes
    const map = world.map, N = map.N;
    for (let y = j - 1; y <= j + h; y++) for (let x = i - 1; x <= i + w; x++) {
      if (x >= i && x < i + w && y >= j && y < j + h) continue;
      if (x < 0 || y < 0 || x >= N || y >= N) return false;
      const k = y * N + x, id = map.blocker[k];
      if (world.farmAt[k] >= 0 && it.type !== 'mill') return false;
      if (id < 0) continue;
      const e = world.entities[id];
      if (e.kind === KIND.BUILDING) return false;
      if (!it.drop && (e.type === 'gold' || e.type === 'stone' || e.type === 'berry')) return false;
    }
    return true;
  },
  sendBuilders(world, c, b, n) {
    const free = c.vills.filter((u) => u.inside < 0 && !(u.order && ['build', 'repair', 'garrison', 'attack'].includes(u.order.type)));
    const score = (u) => Math.hypot(u.x - b.x, u.y - b.y) + (!u.order ? -30 : u.order.type === 'farm' ? 12 : 0) + (u.carry > 5 ? 4 : 0);
    free.sort((a, q) => score(a) - score(q));
    const crew = free.slice(0, n);
    if (!crew.length) return;
    Orders.build(world, crew, b);
    c.builders.set(b.id, (c.builders.get(b.id) || 0) + crew.length);
    for (const u of crew) { const k = c.idle.indexOf(u); if (k >= 0) c.idle.splice(k, 1); }
  },
  /** Damaged buildings are mended once the danger has passed. */
  repair(world, st, c) {
    if (!this.level(world).repair || world.tick - st.threatAt < 15 * TPS) return;
    for (const b of c.all) {
      if (b.progress < 1 || b.type === 'farm' || b.hp >= b.maxHp * 0.7 || (c.builders.get(b.id) || 0) > 0) continue;
      const crew = c.vills.filter((u) => u.inside < 0 && u.order && !['build', 'repair', 'farm', 'garrison', 'attack'].includes(u.order.type))
        .sort((a, q) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y)).slice(0, 2);
      if (crew.length) Orders.repair(world, crew, b);
      return;
    }
  },

  /* ---------- soldiers ---------- */
  /** True while the first wave is being raised and is still short. */
  arming(world, st, c) {
    const L = this.level(world), t = world.tick, A = st.army;
    if (A.waves || t < (L.firstAttack - 150) * TPS || t > (L.firstAttack + 240) * TPS) return false;
    if (!(c.b.barracks || []).some((b) => b.progress >= 1)) return false;
    return c.soldiers.length + c.queued < Math.ceil(L.wave * 0.8);
  },
  military(world, st, c) {
    const L = this.level(world), pl = c.pl, t = world.tick;
    let cap = Math.round(L.army * [0.4, 0.65, 0.85, 1][pl.age - 1]);
    const threatened = t - st.threatAt < 30 * TPS, soon = t > (L.firstAttack - 240) * TPS;
    if (!soon && !threatened) cap = Math.min(cap, 2);       // a guard or two to start with
    let have = c.soldiers.length + c.queued;
    if (have >= cap) return;
    // while it saves for the next age, only a first army or a real threat is paid for out of those savings
    const danger = threatened && (st.threatStrong || !st.wantAge);
    const urgent = danger || this.arming(world, st, c) || (soon && have < this.waveSize(L, pl.age) && t < (L.firstAttack + 120) * TPS);
    // otherwise villagers come first: a bigger economy makes a bigger army later
    if (!urgent && c.vills.length < L.villagers[pl.age - 1] * 0.7) return;
    for (const type of AI_PRODUCTION) for (const b of c.b[type] || []) {
      if (b.progress < 1 || b.queue.length >= L.queue) continue;
      if (!b.rally) b.rally = { x: c.gp.x, y: c.gp.y, target: -1 };
      const u = this.pickUnit(world, st, c, b);
      if (!u || !this.affords(st, c, CONFIG.units[u].cost, urgent)) continue;
      if (!Production.enqueue(world, b, u)) { have++; if (have >= cap) return; }
    }
  },
  /** Ships: fishing boats for food, and once in the Fortress Age a few War Galleys that guard the Dock's water
      and go after enemy ships and docks they have seen there. Rivals do not use Transport Ships. */
  navy(world, st, c) {
    const docks = (c.b.dock || []).filter((b) => b.progress >= 1);
    if (!docks.length) return;
    const tier = this.tier(world), pl = c.pl, boats = c.ships.fishingBoat || [], galleys = c.ships.warGalley || [];
    const queued = (t) => docks.reduce((n, b) => n + b.queue.filter((q) => q === t).length, 0);
    const wantBoats = [3, 4, 6][tier] + (pl.age >= 3 ? 1 : 0), wantGalleys = pl.age >= 2 ? [1, 2, 4][tier] + (pl.age >= 3 ? 1 : 0) : 0;
    for (const d of docks) {
      if (d.queue.length >= 2) continue;
      if (!d.rally) d.rally = { x: d.x, y: d.y, target: -1 };
      const fishLeft = world.entities.some((e) => e.kind === KIND.FISH && !e.dead && e.amount > 0 && Math.hypot(e.x - d.x, e.y - d.y) < 20);
      let t = null;
      if (fishLeft && boats.length + queued('fishingBoat') < wantBoats) t = 'fishingBoat';
      else if (galleys.length + queued('warGalley') < wantGalleys && c.vills.length >= 15) t = 'warGalley';
      if (t && this.affords(st, c, CONFIG.units[t].cost, false, 60)) Production.enqueue(world, d, t);
    }
    // idle fishing boats go to the nearest fish they can sail to
    for (const b of boats) {
      if (b.order) continue;
      const sc = Ships.patch(Nav.sea, b.x, b.y);
      let best = null, bestD = Infinity;
      for (const e of world.entities) {
        if (e.kind !== KIND.FISH || e.dead || e.amount <= 0) continue;
        const dd = Math.hypot(e.x - b.x, e.y - b.y);
        if (dd < bestD && dd < 30 && Ships.patch(Nav.sea, e.x, e.y) === sc) { bestD = dd; best = e; }
      }
      if (best) Orders.gather(world, [b], best);
    }
    // galleys: after enemy ships and docks seen on their water, otherwise back by their Dock
    if (!galleys.length) return;
    const home = docks[0], sc = Ships.patch(Nav.sea, galleys[0].x, galleys[0].y);
    let foe = null, foeD = Infinity;
    for (const u of world.units) {
      if (!u.naval || !u.alive || !Combat.enemies(st.p, u.owner) || !Fog.sees(st.p, u.x, u.y)) continue;
      const dd = Math.hypot(u.x - home.x, u.y - home.y);
      if (dd < foeD && dd < 40 && Ships.patch(Nav.sea, u.x, u.y) === sc) { foeD = dd; foe = u; }
    }
    if (!foe) for (const b of world.buildings) {
      if (b.dead || b.type !== 'dock' || !Combat.enemies(st.p, b.owner) || !Fog.seen(st.p, b) || !Ships.dockReach(world, galleys[0], b)) continue;
      const dd = Math.hypot(b.x - home.x, b.y - home.y);
      if (dd < foeD && dd < 50) { foeD = dd; foe = b; }
    }
    for (const g of galleys) {
      if (g.order && g.order.type === 'attack') continue;
      if (foe && galleys.length >= Math.min(2, wantGalleys)) Orders.attack(world, [g], foe);
      else if (!g.order && Math.hypot(g.x - home.x, g.y - home.y) > 7) Orders.move(world, [g], home.x, home.y);
    }
  },
  /** Monks go along with an army on the march (they heal and win enemies over by themselves),
      and otherwise wait near home. */
  monks(world, st, c) {
    if (!c.monks) return;
    const A = st.army, group = (A.state === 'attack' || A.state === 'explore') ? A.group.map((id) => world.entities[id]).filter((u) => u && u.alive) : [];
    const g = group.length >= 3 ? this.centroid(group) : null;
    for (const m of c.monks) {
      if (m.order) continue;
      if (g) { if (Math.hypot(m.x - g.x, m.y - g.y) > 4) Orders.move(world, [m], g.x - Math.sign(g.x - c.home.x) * 2, g.y - Math.sign(g.y - c.home.y) * 2); }
      else if (!m.order && Math.hypot(m.x - c.gp.x, m.y - c.gp.y) > 7) Orders.move(world, [m], c.gp.x, c.gp.y);
    }
  },
  /** At the Market: sell a big pile for gold when gold is short, or buy stone it is saving for. */
  trade(world, st, c) {
    if (!(c.b.market || []).some((b) => b.progress >= 1)) return;
    const R = c.pl.res;
    if (st.wantStone && R.stone < 650 && R.gold > Market.buyCost(c.pl, 'stone') + 250) { Market.buy(world, st.p, 'stone'); return; }
    if (R.gold < 200) {
      const r = ['food', 'wood', 'stone'].filter((k) => R[k] > (k === 'stone' ? 900 : 800)).sort((a, b) => R[b] - R[a])[0];
      if (r) Market.sell(world, st.p, r);
    }
  },
  /** The soldier this building should train next: what beats the enemies seen, with a mix. */
  /** Does this house's military bonus make this soldier better (Highland foot soldiers, Steppe riders, Mountain archers)? */
  houseFavours(world, p, type) {
    const f = Stats.fac(world, p);
    if (!f) return false;
    const groups = Stats.groupsOf(type);
    return ['hp', 'speed', 'range', 'attack'].some((k) => f[k] && groups.some((g) => f[k][g] !== undefined));
  },
  pickUnit(world, st, c, b) {
    const tier = this.tier(world), pl = c.pl, opts = Research.trains(world, b);
    if (!opts.length) return null;
    const own = {};
    for (const u of c.soldiers) own[u.type] = (own[u.type] || 0) + 1;
    for (const q of c.all) for (const k of q.queue) if (CONFIG.units[k]) own[k] = (own[k] || 0) + 1;
    if (b.type === 'siegeWorkshop') {
      const rams = own.batteringRam || 0, cats = own.catapult || 0;
      if (rams + cats >= [1, 2, 4][tier]) return null;
      return tier >= 2 && rams >= 2 && opts.includes('catapult') ? 'catapult' : 'batteringRam';
    }
    if (b.type === 'monastery') return opts.includes('monk') && (own.monk || (c.monks || []).length) < [1, 2, 4][tier] ? 'monk' : null;
    if (b.type === 'castle') {
      if (opts.includes('trebuchet') && tier >= 1 && (own.trebuchet || 0) < tier) return 'trebuchet';
      // the house's own elite soldier, when it can pay for it with a little to spare
      const elite = opts.find((t) => CONFIG.units[t] && CONFIG.units[t].elite);
      if (!elite) return null;
      const d = CONFIG.units[elite];
      for (const r in d.cost) if (pl.res[r] < d.cost[r] + 50) return null;
      return elite;
    }
    const seen = st.seen, total = seen.infantry + seen.archer + seen.cavalry + seen.siege;
    let best = null, bestS = -1;
    for (const t of opts) {
      const d = CONFIG.units[t];
      if (!d || t === 'villager') continue;
      let s = 1;
      const k = AI_COUNTER[t] || {};
      if (total > 0) for (const cl in k) s += (seen[cl] / total) * k[cl] * 2;
      s *= 1 + d.hp / 300;                    // tougher soldiers are worth a little more
      if (this.houseFavours(world, st.p, t)) s *= 1.3;   // and those its house is good at more still
      s /= 1 + (own[t] || 0) / 5;             // and a mix is better than many of one
      if (d.cost.gold && pl.res.gold < d.cost.gold + 60) s *= 0.25;
      // what it can pay for now beats a better soldier it would wait a long time for
      for (const r in d.cost) if (pl.res[r] < d.cost[r]) { s *= 0.3; break; }
      if (s > bestS) { bestS = s; best = t; }
    }
    return best;
  },

  /* ---------- scouting ---------- */
  waypoints(world) {
    const N = world.map.N, g = CONFIG.ai.waypointGap, out = [];
    for (let y = 5; y < N - 4; y += g) for (let x = 5; x < N - 4; x += g) out.push([x + 0.5, y + 0.5]);
    return out;
  },
  /** The nearest place on the map it has not explored yet (-1 when it has seen everywhere).
      When the map starts explored, a place only counts once its people have really been in sight of it. */
  nextWaypoint(world, st, x, y) {
    const p = st.p, N = world.map.N, wps = world.aiWps || (world.aiWps = this.waypoints(world));
    const shown = Fog.mode && Fog.mode !== 'hidden';
    let best = -1, bestD = Infinity;
    wps.forEach(([wx, wy], n) => {
      if (st.wpDone[n]) return;
      if (shown ? Fog.sees(p, wx, wy) : Fog.explored(p, Math.floor(wy) * N + Math.floor(wx))) { st.wpDone[n] = 1; return; }
      const d = Math.hypot(wx - x, wy - y);
      if (d < bestD) { bestD = d; best = n; }
    });
    return best;
  },
  knowsAll(world, st) {
    for (const pl of world.players) {
      if (pl.id === st.p || pl.defeated) continue;
      if (!world.buildings.some((b) => !b.dead && b.owner === pl.id && Fog.seen(st.p, b))) return false;
    }
    return true;
  },
  scouting(world, st, c) {
    const p = st.p, L = this.level(world);
    let s = st.scout >= 0 ? world.entities[st.scout] : null;
    if (s && (s.kind !== KIND.UNIT || !s.alive || s.owner !== p)) { s = null; st.scout = -1; }
    if (!s) {
      if (st.scouted && !(L.rescout && world.tick >= st.rescoutAt)) return;
      const busy = new Set(st.army.group);
      s = c.soldiers.filter((u) => u.inside < 0 && !busy.has(u.id) && CONFIG.units[u.type].cavalry && !u.order && !Combat.isRanged(u))
        .sort((a, q) => CONFIG.units[q.type].speed - CONFIG.units[a.type].speed)[0];
      if (!s) return;
      st.scout = s.id; st.wpCur = -1;
      if (!st.scouted && !st.guessed) {
        // houses always start spread evenly around the middle of the land, as every player knows,
        // so the first look goes to those places (nearest first) before the slow sweep of the map
        st.guessed = true;
        const N = world.map.N, cx = N / 2, cy = N / 2, P = world.players.length, h = c.home;
        const a0 = Math.atan2(h.y - cy, h.x - cx), R = Math.hypot(h.x - cx, h.y - cy);
        const spots = [];
        for (let k = 1; k < P; k++) {
          const a = a0 + (k * TAU) / P;
          spots.push([clamp(cx + Math.cos(a) * R, 4, N - 5), clamp(cy + Math.sin(a) * R, 4, N - 5), 1]);
        }
        spots.sort((q, r) => Math.hypot(q[0] - h.x, q[1] - h.y) - Math.hypot(r[0] - h.x, r[1] - h.y));
        st.visit = spots;
      }
      if (st.scouted) {
        // a second look at the enemy bases it knows
        st.visit = [];
        for (const pl of world.players) {
          if (pl.id === p || pl.defeated) continue;
          const b = world.buildings.find((q) => !q.dead && q.owner === pl.id && Fog.seen(p, q) && q.type === 'townHall') || world.buildings.find((q) => !q.dead && q.owner === pl.id && Fog.seen(p, q));
          if (b) st.visit.push([b.x + 5, b.y + 5]);
        }
        st.scouted = false;
      }
    }
    const done = (later) => {
      s.stance = 'aggressive';
      Orders.move(world, [s], c.gp.x, c.gp.y);
      st.scout = -1; st.scouted = true; st.wpCur = -1; st.visit = [];
      st.rescoutAt = world.tick + later * TPS;
    };
    if (s.hp < s.maxHp * 0.45) { done(180); return; }
    s.stance = 'passive';
    // on the way to a guessed town: once a building there comes into view, turn back before its arrows reach
    const g = st.guessAt;
    if (g && s.order && s.order.type === 'move' && world.buildings.some((b) => !b.dead && b.owner >= 0 && b.owner !== p && Math.hypot(b.x - g[0], b.y - g[1]) < 16 && Fog.seen(p, b))) {
      st.guessAt = null;
      Orders.move(world, [s], s.x + (c.home.x - s.x) * 0.12, s.y + (c.home.y - s.y) * 0.12);
      return;
    }
    if (s.order && s.order.type === 'move') return;
    st.guessAt = null;
    if (st.wpCur >= 0) st.wpDone[st.wpCur] = 1;
    if (st.visit.length) { const v = st.visit.shift(); st.wpCur = -1; st.guessAt = v[2] ? v : null; Orders.move(world, [s], v[0], v[1]); return; }
    const n = this.knowsAll(world, st) && st.wpDone.filter(Boolean).length > (world.aiWps ? world.aiWps.length * 0.6 : 0) ? -1 : this.nextWaypoint(world, st, s.x, s.y);
    if (n < 0) { done(240); return; }
    st.wpCur = n;
    Orders.move(world, [s], world.aiWps[n][0], world.aiWps[n][1]);
  },

  /* ---------- attacks ---------- */
  campaign(world, st, c) {
    const L = this.level(world), A = st.army, p = st.p, t = world.tick, pl = c.pl;
    A.group = A.group.filter((id) => { const u = world.entities[id]; return u && u.kind === KIND.UNIT && u.alive && u.owner === p && u.inside < 0; });
    const busy = new Set(A.group);
    const home = c.soldiers.filter((u) => u.inside < 0 && u.id !== st.scout && !busy.has(u.id));
    if (A.state === 'home') {
      // soldiers with nothing to do wait at the gathering place
      if (t - st.threatAt > 10 * TPS) {
        const stray = home.filter((u) => !u.order && Math.hypot(u.x - c.gp.x, u.y - c.gp.y) > 6);
        if (stray.length) Orders.move(world, stray, c.gp.x, c.gp.y);
      }
      if (t < A.next || t - st.threatAt < 20 * TPS) return;
      const need = Math.min(this.waveSize(L, pl.age), Math.round(L.army * 0.7));
      // the first attack goes close to its time even if a little short; later ones wait longer for a full wave
      const late = t > A.next + (A.waves ? 150 : 45) * TPS;
      if (home.length < need && !(late && home.length >= Math.ceil(need * (A.waves ? 0.6 : L.firstWave || 0.6)))) return;
      const g = this.centroid(home), tgt = this.target(world, st, g);
      if (!tgt && st.scout >= 0) return;     // the scout is still looking for the enemy
      A.group = home.map((u) => u.id); A.size = home.length; A.foe = tgt ? tgt.owner : -1; A.waves = (A.waves || 0) + 1;
      A.lastX = g.x; A.lastY = g.y; A.stuckT = t;
      for (const u of home) u.stance = 'aggressive';
      if (tgt) { this.march(world, A, home, tgt); if (tgt.owner === 0 && L.warn) Game.rivalArmy(world, p, home); }
      else if (!this.explore(world, st, A, home, g)) { A.group = []; A.next = t + 60 * TPS; }
      return;
    }
    const units = A.group.map((id) => world.entities[id]);
    if (!units.length) { A.state = 'home'; A.target = -1; A.foe = -1; A.next = t + L.waveGap * TPS; return; }
    const g = this.centroid(units);
    if (A.state === 'retreat') {
      if (units.every((u) => !u.order || Math.hypot(u.x - c.gp.x, u.y - c.gp.y) < 7) || t > A.until) {
        A.state = 'home'; A.group = []; A.target = -1; A.foe = -1;
        A.next = t + Math.round(L.waveGap * 0.6 * TPS);
      }
      return;
    }
    // weigh up the fight around the army, and pull back from one it is losing
    const f = this.weigh(world, st, units, g);
    if (f.them > 0 && f.us < L.retreat * f.them && (units.length < A.size * 0.8 || f.us < 0.35 * f.them)) { this.retreat(world, A, units, c); return; }
    if (units.length < Math.max(2, A.size * 0.25)) { this.retreat(world, A, units, c); return; }
    // Kill the King: an enemy King in sight is worth more than any building
    if (Victory.kingOn(world)) {
      const k = this.enemyKing(world, st, g, 22);
      if (k) {
        for (const u of units) {
          if (Combat.onlyBuildings(u)) continue;
          const o = u.order;
          if (o && o.type === 'attack' && o.target === k.id) continue;
          if (o && o.type === 'attack' && Math.hypot(u.x - k.x, u.y - k.y) > 6 && Combat.valid(world, u, world.entities[o.target]) && world.entities[o.target].kind === KIND.UNIT) continue;
          Orders.attack(world, [u], k);
        }
        return;
      }
    }
    let tgt = A.target >= 0 ? world.entities[A.target] : null;
    if (!tgt || tgt.dead || tgt.kind !== KIND.BUILDING || !Fog.seen(p, tgt)) {
      const was = A.foe;
      tgt = this.target(world, st, g);
      if (tgt) { this.march(world, A, units, tgt); if (tgt.owner === 0 && was !== 0 && L.warn) Game.rivalArmy(world, p, units); return; }
      if (A.state === 'explore' && units.some((u) => u.order)) return;
      if (A.state === 'explore' && A.wp >= 0) st.wpDone[A.wp] = 1;
      if (!this.explore(world, st, A, units, g)) this.retreat(world, A, units, c);
      return;
    }
    // those with nothing to do go on with the attack
    for (const u of units) {
      if (u.order) continue;
      if (Combat.onlyBuildings(u) || Math.hypot(u.x - tgt.x, u.y - tgt.y) < 9) Orders.attack(world, [u], tgt);
      else Orders.amove(world, [u], tgt.x, tgt.y);
    }
    // held up (a wall in the way): break through what is nearest
    if (Math.hypot(g.x - A.lastX, g.y - A.lastY) > 3) { A.lastX = g.x; A.lastY = g.y; A.stuckT = t; }
    else if (t - A.stuckT > 25 * TPS && !f.fighting) {
      let wall = null, bestD = 12;
      for (const b of world.buildings) {
        if (b.dead || !Combat.enemies(p, b.owner) || !Fog.seen(p, b)) continue;
        const d = rectDist(g.x, g.y, b.i, b.j, b.w, b.h);
        if (d < bestD) { bestD = d; wall = b; }
      }
      if (wall) Orders.attack(world, units, wall);
      A.stuckT = t;
    }
  },
  /** The enemy building to go for: production first, a Wonder above all, one enemy at a time,
      and you a little before the other rivals. */
  target(world, st, from) {
    const p = st.p, foe = st.army.state !== 'home' ? st.army.foe : -1, king = Victory.kingOn(world), near = this.level(world).focusYou ?? 0.75;
    let best = null, bestS = Infinity;
    for (const b of world.buildings) {
      if (b.dead || b.owner < 0 || b.owner === p || !Fog.seen(p, b)) continue;
      const def = CONFIG.buildings[b.type], o = world.players[b.owner];
      if (def.wall || !o || o.defeated) continue;
      let s = Math.hypot(b.x - from.x, b.y - from.y) * (b.owner === 0 ? near : 1);
      if (b.type === 'wonder') s -= 40;
      else if (king && (b.type === 'townHall' || b.type === 'castle')) s -= 18;
      else if (def.trains) s -= 8;
      else if (def.attack) s += 6;
      else if (b.type === 'farm') s += 10;
      if (foe >= 0 && b.owner !== foe) s += 25;
      if (s < bestS) { bestS = s; best = b; }
    }
    return best;
  },
  /** The nearest enemy King it can see, within reach of the army. */
  enemyKing(world, st, g, R) {
    let best = null, bestD = R;
    for (const u of world.units) {
      if (u.type !== 'king' || !u.alive || u.inside >= 0 || !Combat.enemies(st.p, u.owner) || !Fog.sees(st.p, u.x, u.y)) continue;
      const d = Math.hypot(u.x - g.x, u.y - g.y);
      if (d < bestD) { bestD = d; best = u; }
    }
    return best;
  },
  march(world, A, units, tgt) {
    A.state = 'attack'; A.target = tgt.id; A.foe = tgt.owner; A.wp = -1;
    const siege = units.filter((u) => Combat.onlyBuildings(u)), rest = units.filter((u) => !Combat.onlyBuildings(u));
    if (siege.length) Orders.attack(world, siege, tgt);
    if (rest.length) Orders.amove(world, rest, tgt.x, tgt.y);
  },
  /** No enemy known: the army marches to places it has not seen yet. */
  explore(world, st, A, units, g) {
    const n = this.nextWaypoint(world, st, g.x, g.y);
    if (n < 0) return false;
    A.state = 'explore'; A.wp = n; A.target = -1;
    const fighters = units.filter((u) => !Combat.onlyBuildings(u)), siege = units.filter((u) => Combat.onlyBuildings(u));
    const [x, y] = world.aiWps[n];
    if (fighters.length) Orders.amove(world, fighters, x, y);
    if (siege.length) Orders.move(world, siege, x, y);
    return true;
  },
  retreat(world, A, units, c) {
    A.state = 'retreat'; A.until = world.tick + 45 * TPS; A.target = -1;
    Orders.move(world, units, c.gp.x, c.gp.y);
  },
  /** Strength of its army near the front against the enemy soldiers and shooting buildings it can see there. */
  weigh(world, st, units, g) {
    const p = st.p, R = CONFIG.ai.fightRadius;
    const ours = units.filter((u) => Math.hypot(u.x - g.x, u.y - g.y) < R + 3), theirs = [];
    Sim.near(world, g.x, g.y, R, (v) => {
      if (!v.animal && v.alive && v.inside < 0 && Combat.enemies(p, v.owner) && isMilitaryType(v.type) && Fog.sees(p, v.x, v.y)) theirs.push(v);
    });
    const a = this.strength(world, ours), b = this.strength(world, theirs);
    if (theirs.length) {
      for (const q of world.buildings) {
        const d = CONFIG.buildings[q.type];
        if (q.dead || !d.attack || q.progress < 1 || !Combat.enemies(p, q.owner) || !Fog.seen(p, q)) continue;
        if (rectDist(g.x, g.y, q.i, q.j, q.w, q.h) > Stats.range(world, q) + 2) continue;
        b.hp += 150; b.dps += Stats.attack(world, q) / d.reload;
      }
    }
    return { us: Math.sqrt(a.hp * a.dps), them: theirs.length ? Math.sqrt(b.hp * b.dps) : 0, fighting: theirs.length > 0 };
  },

  /* ---------- saving ---------- */
  pack(world, ref) {
    if (!world.ai) return null;
    return world.ai.map((st) => {
      if (!st) return null;
      const A = st.army;
      return {
        sc: ref(st.scout), wd: st.wpDone.map((v, n) => (v ? n : -1)).filter((n) => n >= 0), wc: st.wpCur, sd: st.scouted ? 1 : 0, ra: st.rescoutAt, vi: st.visit,
        se: st.seen, ta: st.threatAt, rd: st.raidAt, hd: st.hiding ? 1 : 0, df: st.defending ? 1 : 0, hx: st.hx, hy: st.hy,
        a: { s: A.state, g: A.group.map(ref).filter(Boolean), t: ref(A.target), f: A.foe, z: A.size, n: A.next, u: A.until, w: A.wp, v: A.waves | 0 },
      };
    });
  },
  unpack(world, data, resolve) {
    this.init(world);
    if (!Array.isArray(data)) return;
    data.forEach((d, p) => {
      const st = world.ai[p];
      if (!st || !d) return;
      const id = (r) => { const e = resolve(r); return e ? e.id : -1; };
      st.scout = id(d.sc);
      for (const n of d.wd || []) st.wpDone[n] = 1;
      st.wpCur = d.wc | 0; if (st.scout < 0) st.wpCur = -1;
      st.scouted = !!d.sd; st.rescoutAt = d.ra | 0; st.visit = Array.isArray(d.vi) ? d.vi : [];
      if (d.se) for (const k in st.seen) st.seen[k] = +d.se[k] || 0;
      st.threatAt = typeof d.ta === 'number' ? d.ta : -1e9; st.raidAt = typeof d.rd === 'number' ? d.rd : st.threatAt; st.hiding = !!d.hd; st.defending = !!d.df;
      if (typeof d.hx === 'number') { st.hx = d.hx; st.hy = d.hy; }
      const A = st.army, a = d.a || {};
      if (['home', 'attack', 'explore', 'retreat'].includes(a.s)) A.state = a.s;
      A.group = (a.g || []).map(id).filter((n) => n >= 0);
      A.target = id(a.t); A.foe = typeof a.f === 'number' ? a.f : -1; A.size = a.z | 0;
      if (typeof a.n === 'number') A.next = a.n;
      A.until = a.u | 0; A.wp = typeof a.w === 'number' ? a.w : -1; A.waves = a.v | 0;
      if (A.state !== 'home' && !A.group.length) A.state = 'home';
    });
  },
};
