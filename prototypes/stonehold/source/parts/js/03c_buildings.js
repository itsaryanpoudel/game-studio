/* ===================== ECONOMY · BUILDINGS AND PRODUCTION ===================== */
/* A foundation is paid for and blocks its ground at once. Villagers raise it (more
   builders are faster, with diminishing returns); a finished building gives housing,
   takes drop-offs, trains people or grows crops. Farms are fields: walkable, one
   farmer each, crops in batches of 50 food until the 250 food runs out. */

const Build = {
  /** What a building costs this player: the faction's discounts, rounded to whole numbers. */
  cost(pl, type) {
    const d = CONFIG.buildings[type], f = pl && pl.faction ? CONFIG.factions[pl.faction] : null;
    if (!f || (!f.cost && !f.costRes)) return d.cost;
    const k = (f.cost && f.cost[type]) || 1, out = {};
    for (const r in d.cost) out[r] = Math.max(1, Math.round(d.cost[r] * k * ((f.costRes && f.costRes[r]) || 1)));
    return out;
  },
  /** The amounts still missing to pay a cost, or null when it can be paid. */
  missing(pl, cost) {
    let out = null;
    for (const r in cost) if (pl.res[r] < cost[r]) { out = out || {}; out[r] = Math.ceil(cost[r] - pl.res[r]); }
    return out;
  },
  pay(pl, cost) { for (const r in cost) pl.res[r] -= cost[r]; },
  refund(pl, cost, f = 1) { for (const r in cost) pl.res[r] += Math.floor(cost[r] * f); },
  costText(cost) { return Object.entries(cost).map(([r, v]) => `${v} ${r}`).join(', '); },
  /** Why a building type cannot be built yet ('' when it can). */
  locked(world, owner, type) {
    const def = CONFIG.buildings[type], pl = world.players[owner];
    if (def.victorySeconds && !Victory.wonderOn(world)) return Victory.kingOn(world) ? 'Wonders do not win the game in a Kill the King game.' : 'Wonders do not win the game in a Conquest only game.';
    if (def.age > pl.age) return `Needs the ${CONFIG.ages[def.age - 1].name}.`;
    if (def.needs && !world.buildings.some((b) => !b.dead && b.owner === owner && b.type === def.needs && b.progress >= 1)) return `Needs a finished ${CONFIG.buildings[def.needs].name}.`;
    if (def.extraNeedsAge && pl.age < def.extraNeedsAge && world.buildings.some((b) => !b.dead && b.owner === owner && b.type === type))
      return `A second ${def.name} needs the ${CONFIG.ages[def.extraNeedsAge - 1].name}.`;
    return '';
  },
  /** Your own wall piece on this tile, which a gate may replace. */
  ownWall(world, k, owner) {
    const id = world.map.blocker[k], b = id >= 0 ? world.entities[id] : null;
    return b && b.kind === KIND.BUILDING && !b.dead && b.owner === owner && CONFIG.buildings[b.type].wall ? b : null;
  },
  /** The tiles of a straight wall from one tile to another (no gaps, at most walls.maxLength long). */
  lineTiles(i0, j0, i1, j1) {
    const out = [], di = Math.abs(i1 - i0), dj = Math.abs(j1 - j0), si = i1 > i0 ? 1 : -1, sj = j1 > j0 ? 1 : -1;
    let i = i0, j = j0, err = di - dj;
    for (let n = 0; n <= CONFIG.walls.maxLength * 2; n++) {
      out.push([i, j]);
      if ((i === i1 && j === j1) || out.length >= CONFIG.walls.maxLength) break;
      const e2 = 2 * err;
      if (e2 > -dj) { err -= dj; i += si; }
      if (e2 < di) { err += di; j += sj; }
    }
    return out;
  },
  /** Lays a whole wall line: every tile that can take a piece and can be paid for. Returns the new pieces. */
  placeLine(world, type, tiles, owner) {
    const out = [];
    for (const [i, j] of tiles) { const b = this.place(world, type, i, j, owner); if (b) out.push(b); }
    return out;
  },
  /** Can this building go with its top corner on tile (i, j)? '' if so, else the reason.
      bad[] (optional) gets 1 for every tile that is in the way, row by row. */
  check(world, type, i, j, bad, owner = 0) {
    if (CONFIG.buildings[type].onWater) return this.checkWater(world, type, i, j, bad, owner);
    const [w, h] = CONFIG.buildings[type].size, map = world.map, N = map.N, V = N + 1;
    let why = '';
    const flag = (q, r) => { if (bad) bad[q] = 1; if (!why) why = r; };
    if (bad) for (let q = 0; q < w * h; q++) bad[q] = 0;
    let lo = 99;
    for (let b = Math.max(0, j); b <= Math.min(N, j + h); b++) for (let a = Math.max(0, i); a <= Math.min(N, i + w); a++) lo = Math.min(lo, map.hv[b * V + a]);
    for (let b = j, q = 0; b < j + h; b++) for (let a = i; a < i + w; a++, q++) {
      if (a < 1 || b < 1 || a > N - 2 || b > N - 2) { flag(q, 'Too close to the edge of the map.'); continue; }
      const k = b * N + a;
      if (Fog.on && !Fog.explored(owner, k)) { flag(q, 'You have not explored this ground yet.'); continue; }
      if (map.terrain[k] <= T.SHALLOW) { flag(q, 'Buildings cannot stand in water.'); continue; }
      if ((map.blocker[k] >= 0 && !(CONFIG.buildings[type].gate && this.ownWall(world, k, owner))) || world.farmAt[k] >= 0) { flag(q, 'Something is in the way.'); continue; }
      const top = Math.max(map.hv[b * V + a], map.hv[b * V + a + 1], map.hv[(b + 1) * V + a], map.hv[(b + 1) * V + a + 1]);
      if (top - lo > CONFIG.construction.maxSlope) flag(q, 'The ground is too steep here.');
    }
    // a carcass can't step aside
    for (const u of world.units) {
      if (!u.carcass || u.gone) continue;
      const a = Math.floor(u.x), b = Math.floor(u.y);
      if (a >= i && a < i + w && b >= j && b < j + h) flag((b - j) * w + (a - i), 'Something is in the way.');
    }
    return why;
  },
  /** A Dock: every tile in the water (not on a river crossing), with the shore beside it for its builders
      and open water beside it, big enough for boats to sail. */
  checkWater(world, type, i, j, bad, owner = 0) {
    const [w, h] = CONFIG.buildings[type].size, map = world.map, N = map.N, M = CONFIG.naval;
    let why = '';
    const flag = (q, r) => { if (bad) bad[q] = 1; if (!why) why = r; };
    if (bad) for (let q = 0; q < w * h; q++) bad[q] = 0;
    for (let b = j, q = 0; b < j + h; b++) for (let a = i; a < i + w; a++, q++) {
      if (a < 1 || b < 1 || a > N - 2 || b > N - 2) { flag(q, 'Too close to the edge of the map.'); continue; }
      const k = b * N + a;
      if (Fog.on && !Fog.explored(owner, k)) { flag(q, 'You have not explored this ground yet.'); continue; }
      if (map.terrain[k] > T.SHALLOW) { flag(q, 'A Dock must stand in the water, right next to the shore.'); continue; }
      if (map.ford[k]) { flag(q, 'A Dock cannot block a river crossing.'); continue; }
      if (map.blocker[k] >= 0) { flag(q, 'Something is in the way.'); continue; }
      const f = map.anchor[k] >= 0 ? world.entities[map.anchor[k]] : null;
      if (f && f.kind === KIND.FISH && !f.dead && f.amount > 0) { flag(q, 'A Dock cannot be built over fish.'); continue; }
    }
    if (why) return why;
    let shore = false, open = false;
    for (let b = j - 1; b <= j + h; b++) for (let a = i - 1; a <= i + w; a++) {
      if ((b >= j && b < j + h && a >= i && a < i + w) || !map.inside(a, b)) continue;
      const k = b * N + a, corner = (a === i - 1 || a === i + w) && (b === j - 1 || b === j + h);
      if (map.terrain[k] > T.SHALLOW) { if (!corner && Nav.land.walk[k]) shore = true; continue; }
      if (map.blocker[k] < 0 && Nav.patchSize(Nav.sea, Nav.patchOf(Nav.sea, k)) >= M.minWater) open = true;
    }
    if (!shore) return 'A Dock must touch the shore, so villagers can reach it to build.';
    if (!open) return 'A Dock needs open water beside it, wide enough for boats to sail.';
    return '';
  },
  /** Pays for and lays a foundation. Returns the new building, or null if it can't go there. */
  place(world, type, i, j, owner) {
    const def = CONFIG.buildings[type], pl = world.players[owner], [w, h] = def.size;
    const cost = this.cost(pl, type);
    if (this.locked(world, owner, type) || this.missing(pl, cost) || this.check(world, type, i, j, null, owner)) return null;
    this.pay(pl, cost);
    if (def.gate) {
      // a gate takes the place of the wall pieces it is put on
      const N = world.map.N;
      for (let y = j; y < j + h; y++) for (let x = i; x < i + w; x++) { const wb = this.ownWall(world, y * N + x, owner); if (wb) world.removeBuilding(wb, false, true); }
    }
    for (let q = world.stumps.length - 1; q >= 0; q--) {
      const s = world.stumps[q];
      if (s.i >= i && s.i < i + w && s.j >= j && s.j < j + h) { s.dead = true; world.stumps.splice(q, 1); }
    }
    world.rubble = world.rubble.filter((r) => r.i >= i + w || r.i + r.w <= i || r.j >= j + h || r.j + r.h <= j);
    const b = world.addBuilding(type, i, j, owner, { progress: 0 });
    const N = world.map.N;
    for (let y = j; y < j + h; y++) for (let x = i; x < i + w; x++) Nav.refresh(y * N + x);
    world.setGround(b, T.DIRT);
    return b;
  },
  /** Builders' work, crops, training and rubble for this tick (after every unit has acted). */
  step(world) {
    const C = CONFIG.construction;
    for (const b of world.buildings) {
      if (b.dead) continue;
      if (b.progress < 1) {
        if (b.workers > 0) {
          const dp = ((DT / CONFIG.buildings[b.type].buildSeconds) * (b.workers + C.teamwork - 1)) / C.teamwork;
          b.progress = Math.min(1, b.progress + dp);
          b.hp = Math.min(b.maxHp, b.hp + b.maxHp * dp);
          if (b.progress >= 1) this.complete(world, b);
        }
        b.workers = 0;
        continue;
      }
      if (b.type === 'farm') this.farmStep(world, b);
      if (b.queue.length) Production.step(world, b);
      if (b.repairers) Combat.repairStep(world, b);
      if (CONFIG.buildings[b.type].attack) Combat.buildingStep(world, b);
      if (b.garrison.length) for (const id of b.garrison) { const u = world.entities[id]; if (u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + CONFIG.combat.garrisonHeal * DT); }
    }
    for (let q = world.rubble.length - 1; q >= 0; q--) if ((world.rubble[q].t -= DT) <= 0) world.rubble.splice(q, 1);
  },
  complete(world, b) {
    b.hp = b.maxHp;
    world.finishBuilding(b);
    if (!CONFIG.buildings[b.type].wall) world.players[b.owner].stats.built++;
    if (CONFIG.buildings[b.type].gate) Nav.setGate(b);
    if (b.type === 'farm') { world.setGround(b, T.FARM); b.grow = 0; b.batch = 0; }
    const def0 = CONFIG.buildings[b.type];
    if (b.owner === 0 && def0.wall) {
      // one quiet knock per piece; the message only when the last piece of the line is done
      Game.sfx('wallPiece', b);
      if (!world.buildings.some((o) => !o.dead && o.owner === 0 && o.type === b.type && o.progress < 1)) UI.msg(`${def0.name} finished.`, 2200);
      if (world.selection.includes(b.id)) UI.showInfo(true);
    } else if (b.owner === 0) {
      Game.sfx('built', b);
      if (!world.ninja) UI.msg(`${CONFIG.buildings[b.type].name} finished.`, 2200);   // in Ninja Survival the village builds quietly
      Tutorial.event('built');
      if (world.selection.includes(b.id)) UI.showInfo(true);
    }
    for (const u of world.units) if (u.alive && u.order && u.order.type === 'build' && u.order.target === b.id) this.afterBuild(world, u, b);
  },
  /** A builder whose building is done: help with another one nearby, else work next to what they built,
      else go back to what they were doing before. */
  afterBuild(world, u, b) {
    const resume = u.order ? u.order.resume : null;
    Orders.reset(u);
    const next = this.nearestFoundation(world, u.owner, u.x, u.y, CONFIG.construction.helpRadius, b.id);
    if (next) { u.order = { type: 'build', target: next.id, resume }; return; }
    if (b.type === 'farm' && !this.farmerOk(world, b)) { this.claimFarm(u, b); return; }
    const def = CONFIG.buildings[b.type];
    if (def.dropoff) {
      const t = this.resourceNear(world, b, def.dropoff, CONFIG.construction.afterRadius);
      if (t) { Orders.gather(world, [u], t); return; }
      if (b.type === 'mill') { const f = this.freeFarm(world, u.owner, b.x, b.y, 8); if (f) { this.claimFarm(u, f); return; } }
    }
    if (resume && this.resume(world, u, resume)) return;
    Sim.idle(u);
  },
  /** Picks up an earlier job again, if it still makes sense. */
  resume(world, u, o) {
    const t = world.entities[o.target];
    if (o.type === 'farm') {
      if (t && !t.dead && t.type === 'farm' && (!this.farmerOk(world, t) || t.farmer === u.id)) { this.claimFarm(u, t); return true; }
      return false;
    }
    if (o.type === 'gather') {
      const ok = t && !t.gone && (t.kind === KIND.UNIT ? (t.carcass ? t.amount > 0 : t.alive) : !t.dead && t.amount > 0);
      if (ok) { Orders.gather(world, [u], t); return true; }
      return Sim.findNext(world, u);
    }
    return false;
  },
  nearestFoundation(world, owner, x, y, R, skip) {
    let best = null, bestD = R;
    for (const b of world.buildings) {
      if (b.dead || b.owner !== owner || b.progress >= 1 || b.id === skip) continue;
      const d = rectDist(x, y, b.i, b.j, b.w, b.h);
      if (d <= bestD) { bestD = d; best = b; }
    }
    return best;
  },
  /** The nearest resource a new drop-off serves, within R tiles of it. */
  resourceNear(world, b, res, R) {
    const want = { wood: ['tree'], gold: ['gold'], stone: ['stone'], food: ['berry'] }, types = new Set();
    for (const r of res) for (const t of want[r] || []) types.add(t);
    const map = world.map, N = map.N, ents = world.entities;
    let best = null, bestS = Infinity;
    for (let j = Math.max(0, Math.floor(b.y - R)); j <= Math.min(N - 1, Math.floor(b.y + R)); j++) {
      for (let i = Math.max(0, Math.floor(b.x - R)); i <= Math.min(N - 1, Math.floor(b.x + R)); i++) {
        const id = map.blocker[j * N + i];
        if (id < 0) continue;
        const e = ents[id];
        if (!types.has(e.type) || e.amount <= 0 || e.dead) continue;
        const d = Math.hypot(e.x - b.x, e.y - b.y);
        if (d > R || d >= bestS) continue;
        const sc = d + Sim.gatherers(world, id) * 1.5;
        if (sc < bestS) { bestS = sc; best = e; }
      }
    }
    return best;
  },
  /* ---------- farms ---------- */
  farmerOk(world, f) {
    const u = f.farmer >= 0 ? world.entities[f.farmer] : null;
    return !!(u && u.alive && u.order && u.order.type === 'farm' && u.order.target === f.id);
  },
  claimFarm(u, f) { f.farmer = u.id; u.order = { type: 'farm', target: f.id }; u.job = 'farm'; u.state = 'idle'; u.path = null; },
  /** The nearest farm of ours that has nobody working it. */
  freeFarm(world, owner, x, y, R, skip = -1) {
    let best = null, bestD = R;
    for (const f of world.buildings) {
      if (f.dead || f.type !== 'farm' || f.owner !== owner || f.id === skip || this.farmerOk(world, f)) continue;
      const d = Math.hypot(f.x - x, f.y - y);
      if (d <= bestD) { bestD = d; best = f; }
    }
    return best;
  },
  /** Nine places along the rows where the farmer works, walked in turn (there and back along each row). */
  farmSpot(f, n) {
    const k = ((n % 9) + 9) % 9, row = Math.floor(k / 3), col = row % 2 ? 2 - (k % 3) : k % 3;
    return [f.i + 0.5 + col, f.j + 0.5 + row];
  },
  farmStep(world, f) {
    const F = CONFIG.farm;
    if (f.tended && !f.dry && f.grow < 1) {
      f.grow = Math.min(1, f.grow + DT / F.growSeconds);
      if (f.grow >= 1) f.batch = Math.min(F.batchFood, f.amount);
    }
    f.tended = false;
    if (f.farmer >= 0 && !this.farmerOk(world, f)) f.farmer = -1;
    if (f.dry && world.players[f.owner].autoReseed) this.reseed(world, f, true);
  },
  /** The ripe crop is all cut: plant the next one, or the field is spent. */
  cropDone(world, f) {
    f.grow = 0; f.batch = 0;
    if (f.amount > 0) return;
    f.amount = 0; f.dry = true;
    if (this.reseed(world, f, true) || f.owner !== 0) return;
    const pl = world.players[0];
    Game.notify(pl.autoReseed ? `A farm ran dry. It is replanted as soon as you have ${CONFIG.farm.reseedCost.wood} wood.` : `A farm ran dry. Select it and tap Reseed (${CONFIG.farm.reseedCost.wood} wood).`);
  },
  /** Replants a spent field. auto: from the auto-reseed setting (quiet when wood is short). */
  reseed(world, f, auto) {
    if (!f.dry || f.dead) return false;
    const pl = world.players[f.owner], cost = CONFIG.farm.reseedCost;
    if (auto && !pl.autoReseed) return false;
    const miss = this.missing(pl, cost);
    if (miss) {
      if (!auto && f.owner === 0) { UI.msg(`Not enough wood to reseed: ${miss.wood} more needed.`); Sound.play('denied'); }
      return false;
    }
    this.pay(pl, cost);
    f.dry = false; f.amount = f.maxAmount; f.grow = 0; f.batch = 0;
    if (f.owner === 0) Game.sfx('reseed', f);
    return true;
  },
  /** Deleting: a foundation nobody has worked on is paid back in full. */
  demolish(world, b) {
    if (b.dead) return;
    Fog.remember(world, b);
    if (b.progress <= 0) this.refund(world.players[b.owner], this.cost(world.players[b.owner], b.type));
    world.removeBuilding(b);
  },
};

/* ---------- villagers at work on buildings and fields ---------- */
Object.assign(Sim, {
  doBuild(world, u) {
    const b = world.entities[u.order.target];
    if (!b || b.dead || b.kind !== KIND.BUILDING || b.owner !== u.owner) {
      const r = u.order.resume;
      Orders.reset(u);
      if (!(r && Build.resume(world, u, r))) this.idle(u);
      return;
    }
    if (b.progress >= 1) { Build.afterBuild(world, u, b); return; }
    const C = CONFIG.construction, reach = C.reach + u.radius + (u.state === 'work' ? 0.5 : 0);
    const goal = () => ({ kind: 'rect', i0: b.i, j0: b.j, w: b.w, h: b.h });
    if (rectDist(u.x, u.y, b.i, b.j, b.w, b.h) <= reach) {
      if (u.state !== 'work') { u.state = 'work'; Paths.cancel(u); u.repaths = 0; }
      const anim = b.type === 'farm' ? 'till' : 'build';
      const before = u.anim === anim ? u.at - DT : -1;
      this.setAnim(u, anim);
      if (b.type === 'farm') this.face(u, b.x, b.y); else this.face(u, clamp(u.x, b.i, b.i + b.w), clamp(u.y, b.j, b.j + b.h));
      this.workSound(u, anim, before);
      b.workers++;
      return;
    }
    if (u.state !== 'toBuild' || (!u.path && !u.waiting)) { u.state = 'toBuild'; Paths.request(u, goal()); return; }
    const r = this.follow(world, u);
    if (r === 'done' || r === 'stuck') {
      if (rectDist(u.x, u.y, b.i, b.j, b.w, b.h) <= reach + 0.5) { u.state = 'work'; u.path = null; u.repaths = 0; return; }
      if (u.repaths < CONFIG.path.repathLimit && !u.unreachable) { u.repaths++; Paths.request(u, goal()); return; }
      if (u.owner === 0) Game.notify('A villager cannot reach that building site.');
      Orders.reset(u); this.idle(u);
    }
  },
  doFarm(world, u) {
    const f = world.entities[u.order.target], F = CONFIG.farm, cap = Stats.carry(world, u.owner);
    if (!f || f.dead || f.type !== 'farm' || f.owner !== u.owner) {
      if (u.carry > 0 && u.state !== 'toDrop') this.startDrop(world, u);
      if (u.order && u.state === 'toDrop') { this.doDrop(world, u, false); return; }
      if (u.order) { Orders.reset(u); this.idle(u); }
      return;
    }
    if (f.progress < 1) { u.order = { type: 'build', target: f.id, resume: null }; u.state = 'idle'; return; }
    if (f.farmer !== u.id) {
      if (Build.farmerOk(world, f)) {
        const alt = Build.freeFarm(world, u.owner, f.x, f.y, 10);
        if (alt) { Build.claimFarm(u, alt); return; }
        if (u.owner === 0) Game.notify('Each farm takes one farmer, and this one has one already.');
        Orders.reset(u); this.idle(u);
        return;
      }
      f.farmer = u.id;
    }
    u.job = 'farm';
    if (u.state === 'toDrop') { this.doDrop(world, u, false); return; }
    if (u.carry > 0 && u.carryRes !== 'food') { u.carry = 0; u.carryRes = ''; }
    if (u.carry >= cap || (f.dry && u.carry > 0)) { this.startDrop(world, u); return; }
    const inside = u.x > f.i + 0.1 && u.x < f.i + f.w - 0.1 && u.y > f.j + 0.1 && u.y < f.j + f.h - 0.1;
    if (u.state === 'farmStep') {
      const r = this.follow(world, u);
      if (r === 'go' || r === 'wait') return;
      u.state = 'work'; u.path = null; u.spotT = F.spotSeconds;
    } else if (!inside || u.state === 'toRes') {
      const s = Build.farmSpot(f, u.spot | 0), goal = { kind: 'pt', x: s[0], y: s[1] };
      if (u.state !== 'toRes' || (!u.path && !u.waiting)) { u.state = 'toRes'; Paths.request(u, goal); return; }
      const r = this.follow(world, u);
      if (r === 'go' || r === 'wait') return;
      if (!(u.x > f.i && u.x < f.i + f.w && u.y > f.j && u.y < f.j + f.h)) {
        if (u.repaths < CONFIG.path.repathLimit && !u.unreachable) { u.repaths++; Paths.request(u, goal); return; }
        if (u.owner === 0) Game.notify('A farmer cannot reach that farm.');
        Orders.reset(u); this.idle(u);
        return;
      }
      u.state = 'work'; u.path = null; u.repaths = 0; u.spotT = F.spotSeconds; u.workAcc = 0;
    }
    if (f.dry) { this.setAnim(u, 'idle'); u.state = 'work'; return; }   // waits in the field to replant
    if (u.state !== 'work') { u.state = 'work'; u.spotT = F.spotSeconds; u.workAcc = 0; }
    u.spotT -= DT;
    if (u.spotT <= 0) {
      // on along the row to the next patch
      u.spot = ((u.spot | 0) + 1) % 9;
      const s = Build.farmSpot(f, u.spot);
      u.goal = { kind: 'pt', x: s[0], y: s[1] };
      u.path = [[u.x, u.y], s]; u.pi = 1; u.waiting = false; u.partial = false; u.navVer = Nav.ver; u.stuck = 0; u.bestD = 1e9; u.repaths = 0;
      u.state = 'farmStep';
      return;
    }
    const ripe = f.grow >= 1 && f.batch > 0, anim = ripe ? 'harvest' : 'till';
    const before = u.anim === anim ? u.at - DT : -1;
    this.setAnim(u, anim);
    const ns = Build.farmSpot(f, (u.spot | 0) + 1);
    if (Math.hypot(ns[0] - u.x, ns[1] - u.y) > 0.2) this.face(u, ns[0], ns[1]);
    this.workSound(u, anim, before);
    if (!ripe) { f.tended = true; return; }
    u.workAcc += Stats.rate(world, u.owner, 'farm') * DT;
    if (u.workAcc >= 1) {
      const take = Math.max(0, Math.min(Math.floor(u.workAcc), f.batch, f.amount, cap - u.carry));
      u.workAcc -= Math.floor(u.workAcc);
      f.batch -= take; f.amount -= take; u.carry += take; u.carryRes = 'food';
      if (f.batch <= 0 || f.amount <= 0) Build.cropDone(world, f);
      if (u.carry >= cap || (f.dry && u.carry > 0)) this.startDrop(world, u);
    }
  },
});

Object.assign(Orders, {
  /** Villagers go and build (or help build) a foundation, and remember what they were doing. */
  build(world, units, b) {
    const vills = units.filter((u) => u.type === 'villager' && u.alive);
    for (const u of vills) {
      const o = u.order, prev = o && (o.type === 'gather' || o.type === 'farm') ? o : o && o.type === 'build' ? o.resume : null;
      this.reset(u);
      u.order = { type: 'build', target: b.id, resume: prev };
    }
    return vills.length;
  },
  /** One farmer per farm: the first villager takes this farm, the others look for empty farms close by. */
  farm(world, units, f) {
    const vills = units.filter((u) => u.type === 'villager' && u.alive);
    if (f.progress < 1) return this.build(world, vills, f);
    let n = 0, spare = 0;
    for (const u of vills) {
      this.reset(u);
      const t = f.farmer === u.id || !Build.farmerOk(world, f) ? f : Build.freeFarm(world, u.owner, f.x, f.y, 10);
      if (!t) { Sim.idle(u); spare++; continue; }
      Build.claimFarm(u, t); n++;
    }
    if (spare && vills[0].owner === 0) UI.msg(spare === 1 ? 'Each farm takes one farmer. One villager had no empty farm to go to.' : `Each farm takes one farmer. ${spare} villagers had no empty farm to go to.`, 2600);
    return n;
  },
});

/* ---------- training people and rally points ---------- */
const Production = {
  /** Pays for a unit and adds it to the building's queue. Returns '' or why not. */
  enqueue(world, b, type) {
    if (CONFIG.research[type]) return Research.enqueue(world, b, type);
    const pl = world.players[b.owner], def = CONFIG.units[type], max = CONFIG.production.queueMax;
    if (b.dead || b.progress < 1) return 'The building is not finished yet.';
    if (!Research.trains(world, b).includes(type)) {
      const base = Object.keys(pl.promoted).find((k) => pl.promoted[k] === type) || type, d0 = CONFIG.units[base];
      if ((CONFIG.buildings[b.type].trains || []).includes(base) && d0 && def.age > pl.age) return `${def.name}: needs the ${CONFIG.ages[def.age - 1].name}.`;
      return `A ${CONFIG.buildings[b.type].name} cannot train that.`;
    }
    if (b.queue.length >= max) return `The queue is full: ${max} at most.`;
    const miss = Build.missing(pl, def.cost);
    if (miss) return `Not enough ${Object.entries(miss).map(([r, v]) => `${r} (${v} more needed)`).join(' or ')}.`;
    Build.pay(pl, def.cost);
    b.queue.push(type);
    return '';
  },
  /** Takes a unit out of the queue and pays it back. */
  cancel(world, b, q) {
    if (q < 0 || q >= b.queue.length) return false;
    const type = b.queue.splice(q, 1)[0];
    if (CONFIG.research[type]) Research.cancel(world, b, type);
    else Build.refund(world.players[b.owner], CONFIG.units[type].cost);
    if (q === 0) { b.trainT = 0; b.housed = false; }
    return true;
  },
  step(world, b) {
    const pl = world.players[b.owner], type = b.queue[0], def = CONFIG.units[type];
    const R = CONFIG.research[type];
    if (R) {
      b.housed = false;
      b.trainT += DT;
      if (b.trainT >= R.seconds) { b.trainT = 0; b.queue.shift(); Research.complete(world, b.owner, type); }
      return;
    }
    if (pl.pop >= world.popCap(b.owner)) {
      if (!b.housed && b.owner === 0) Game.housed(b);
      b.housed = true;
      return;
    }
    b.housed = false;
    b.trainT += DT;
    if (b.trainT >= def.trainSeconds) {
      b.trainT = 0;
      b.queue.shift();
      this.spawn(world, b, type);
    }
  },
  /** A new unit steps out on the side that faces the rally point (or the front), then heads there. */
  spawn(world, b, type) {
    const was = Nav.use(CONFIG.units[type].naval ? Nav.sea : Nav.land);
    try { return this.spawnOn(world, b, type); } finally { Nav.use(was); }
  },
  spawnOn(world, b, type) {
    const r = b.rally, tx = r ? r.x : b.x + 1, ty = r ? r.y : b.y + 1;
    let dx = tx - b.x, dy = ty - b.y;
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const t = (b.w / 2 + 0.55) / Math.max(Math.abs(dx), Math.abs(dy), 0.3);
    let x = b.x + dx * t, y = b.y + dy * t;
    if (!Nav.okAt(x, y)) { const n = Nav.nearest(x, y, -1, 8); if (n) { x = n.x; y = n.y; } }
    const h = hash2(world.entities.length, b.id, 77);
    const dir = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
    const u = world.addUnit(type, b.owner, x, y, { sex: type === 'villager' && h >= 0.5 ? 1 : 0, look: Math.floor(h * 97) % 4, dir });
    const ps = world.players[b.owner].stats;
    if (type === 'villager') ps.villagers++; else ps.trained++;
    if (b.owner === 0) { Game.sfx(type === 'villager' ? 'ready' : CONFIG.units[type].naval ? 'readyShip' : 'readySoldier', b); Tutorial.event('trained'); }
    if (r) this.sendToRally(world, u, r);
    return u;
  },
  sendToRally(world, u, r) {
    const t = r.target >= 0 ? world.entities[r.target] : null;
    if (t && Combat.canAttack(u) && u.type !== 'villager' && Combat.valid(world, u, t) && !t.animal) { Orders.attack(world, [u], t); return; }
    if (t && u.type === 'fishingBoat' && t.kind === KIND.FISH && !t.dead && t.amount > 0) { Orders.gather(world, [u], t); return; }
    if (t && u.type === 'villager') {
      if (t.kind === KIND.BUILDING) {
        if (!t.dead && t.owner === u.owner) {
          if (t.progress < 1) { Orders.build(world, [u], t); return; }
          if (t.type === 'farm') { Orders.farm(world, [u], t); return; }
        }
      } else if (t.kind === KIND.UNIT) {
        if (t.animal && !t.gone && (t.carcass ? t.amount > 0 : t.alive && (t.type !== 'sheep' || t.owner === u.owner || t.owner < 0))) { Orders.gather(world, [u], t); return; }
      } else if (RES_TYPES[t.type] && !t.dead && t.amount > 0) { Orders.gather(world, [u], t); return; }
    }
    Orders.move(world, [u], r.x, r.y);
  },
  /** Seconds left for the unit being trained. */
  left(b) { return b.queue.length ? Math.max(0, this.seconds(b.queue[0]) - b.trainT) : 0; },
  /** How long one thing in a queue takes: a unit's training or a research. */
  seconds(type) { return CONFIG.research[type] ? CONFIG.research[type].seconds : CONFIG.units[type].trainSeconds; },
};

/* ---------- the world's side of buildings ---------- */
Object.assign(World.prototype, {
  /** Turns the land under a building into earth or a field, and repaints it. */
  setGround(b, t) {
    const map = this.map, N = map.N;
    for (let y = b.j; y < b.j + b.h; y++) for (let x = b.i; x < b.i + b.w; x++) {
      const k = y * N + x;
      if (map.terrain[k] > T.SHALLOW && !(t === T.DIRT && map.terrain[k] === T.SAND)) map.terrain[k] = t;
    }
    for (let y = Math.max(0, b.j - 1); y <= Math.min(N - 1, b.j + b.h); y++) for (let x = Math.max(0, b.i - 1); x <= Math.min(N - 1, b.i + b.w); x++) {
      const k = y * N + x, t0 = map.terrain[k];
      let u = 1;
      for (let dj = -1; dj <= 1 && u; dj++) for (let di = -1; di <= 1; di++) {
        if (map.terrain[clamp(y + dj, 0, N - 1) * N + clamp(x + di, 0, N - 1)] !== t0) { u = 0; break; }
      }
      map.uniform[k] = u;
    }
    Game.terrainChanged(b);
  },
  /** Tears a building down: frees its ground, pays back its queue, leaves rubble that fades. */
  removeBuilding(b, collapse = false, quiet = false) {
    if (b.dead) return;
    Combat.ungarrison(this, b);
    const N = this.map.N, def = CONFIG.buildings[b.type], pl = this.players[b.owner];
    for (let j = b.j; j < b.j + b.h; j++) for (let i = b.i; i < b.i + b.w; i++) {
      const k = j * N + i;
      if (this.map.blocker[k] === b.id) { this.map.blocker[k] = -1; Nav.refresh(k); }
      if (this.farmAt[k] === b.id) this.farmAt[k] = -1;
    }
    b.dead = true; b.blocks = false;
    if (b.progress >= 1) pl.housing -= def.housing || 0;
    for (const t of b.queue) { if (CONFIG.research[t]) Research.cancel(this, b, t); else Build.refund(pl, CONFIG.units[t].cost); }
    b.queue.length = 0;
    if (CONFIG.buildings[b.type].gate) Nav.setGate(b);
    this.emitters = this.emitters.filter((em) => em.bid !== b.id);
    if (pl.townHall === b.id) { const next = this.buildings.find((o) => !o.dead && o.owner === b.owner && o.type === 'townHall' && o.progress >= 1); pl.townHall = next ? next.id : -1; }
    if (b.type === 'farm') this.setGround(b, T.DIRT);
    else if (quiet) { Game.dropFromSelection(b.id); return; }
    else if (b.progress > 0) this.rubble.push({ i: b.i, j: b.j, w: b.w, h: b.h, sx: b.sx, sy: b.sy, t: CONFIG.construction.rubbleSeconds });
    if (b.progress > 0 && b.type !== 'farm') {
      const big = (b.w + b.h) / 4;
      for (let q = 0; q < (collapse ? 40 : 26); q++) {
        const a = q * 2.4, r = (20 + (q % 5) * 14) * big;
        this.particles.spawn(b.sx + Math.cos(a) * r, b.sy - 20 * big + Math.sin(a) * r * 0.5, Math.cos(a) * 8, -6 - (q % 3) * 4, 1.6 + (q % 4) * 0.4, (18 + (q % 3) * 6) * big);
      }
    }
    Game.dropFromSelection(b.id);
  },
});
