/* =============================== UNITS =============================== */
/* People and animals move freely between tile centres. The tile grid says where
   they may walk (Nav); A* finds routes (Paths, with a work budget per tick); a
   small spatial grid keeps them from standing inside each other. */
const TPS = CONFIG.sim.ticksPerSecond, DT = 1 / TPS;
const RES_TYPES = { tree: 1, gold: 1, stone: 1, berry: 1, fish: 1 };
const JOB_OF = { tree: 'chop', gold: 'mine', stone: 'mine', berry: 'forage', fish: 'fish' };
const RATE_OF = { tree: 'chop', gold: 'gold', stone: 'stone', berry: 'forage', fish: 'fish' };
const UNIT_HIT = { fishingBoat: [-30, -50, 30, 11], warGalley: [-46, -84, 46, 15], transportShip: [-46, -80, 46, 15], king: [-10, -37, 10, 3], claymore: [-10, -36, 10, 3], riverguard: [-11, -35, 11, 3], arbalester: [-10, -35, 10, 3], lancer: [-17, -47, 17, 4], monk: [-10, -35, 10, 3], swordsman: [-11, -35, 11, 3], pikeman: [-10, -38, 10, 3], longbowman: [-10, -36, 10, 3], eliteSkirmisher: [-10, -35, 10, 3],
  lightRider: [-16, -42, 16, 4], knight: [-16, -45, 16, 4], paladin: [-17, -48, 17, 4], horseArcher: [-15, -40, 15, 4],
  batteringRam: [-26, -30, 26, 7], catapult: [-25, -34, 25, 7], trebuchet: [-36, -58, 36, 8], villager: [-9, -33, 9, 3], militia: [-10, -35, 10, 3], spearman: [-10, -36, 10, 3], archer: [-10, -35, 10, 3], skirmisher: [-10, -35, 10, 3], scout: [-15, -40, 15, 4], sheep: [-10, -15, 10, 3], deer: [-10, -22, 10, 3], boar: [-11, -15, 11, 3] };

class Unit {
  constructor(p) {
    Object.assign(this, {
      id: -1, kind: KIND.UNIT, type: '', owner: -1, animal: false, x: 0, y: 0, px: 0, py: 0, sx: 0, sy: 0, depth: 0,
      i: 0, j: 0, w: 1, h: 1, blocks: false, dir: 2, anim: 'idle', at: 0, hp: 1, maxHp: 1, dead: false, gone: false,
      state: 'idle', timer: 0, carcass: false, amount: 0, maxAmount: 0, sex: 0, look: 0, variant: 0, radius: 0.2, speed: 1, speedNow: 0,
      order: null, target: -1, job: '', carry: 0, carryRes: '', workAcc: 0, last: null,
      path: null, pi: 0, goal: null, waiting: false, queued: false, stuck: 0, bestD: 1e9, repaths: 0, navVer: 0, partial: false, group: null,
      vx: 0, vy: 0, ox: 0, oy: 0, cool: 0, home: null, wanderT: 0, angry: -1, calmT: 0, attackers: null, retarget: 0,
      inside: -1, stance: 'aggressive', formation: 'line', hurtAt: -1e9, scanT: 0, lastAttacker: -1, striking: -1, guard: null, naval: false,
    }, p);
  }
  get alive() { return !this.dead && !this.carcass && this.state !== 'dying'; }
  /** Out in the world (not sheltering inside a building). */
  get out() { return this.inside < 0; }
  /** The tool a villager holds while walking to, or standing at, their work. */
  toolLook() {
    if (this.type !== 'villager' || !this.order) return '';
    if (this.order.type === 'build') return 'hammer';
    if (this.order.type === 'farm') return 'hoe';
    if (this.order.type !== 'gather') return '';
    return { chop: 'axe', mine: 'pick', forage: 'basket', hunt: 'spear', fish: 'rod', butcher: '' }[this.job] || '';
  }
  carryLook() {
    if (this.type !== 'villager' || this.carry <= 0) return '';
    const r = this.carryRes;
    if (r === 'wood') return 'logs';
    if (r === 'gold' || r === 'stone') return r;
    if (this.job === 'farm') return 'wheat';
    return this.job === 'forage' ? 'berries' : this.job === 'fish' ? 'fish' : 'meat';
  }
}

/* ------------------------------ walkable grid ------------------------------ */
/* Two layers: the land, where people walk (shallow water too, slowly), and the water, where ships sail.
   Nav.L is the layer in use; ships switch to the water layer while they think, move and plan routes,
   so the same route and movement code serves both.
   Gates: an open gate's tiles are walkable, but only for its owner. Nav.who says whose person is
   moving or looking for a route right now (-1: nobody in particular, so gates count as open). */
const Nav = {
  N: 0, map: null, stack: null, who: -1, land: null, sea: null, L: null,
  get walk() { return this.L.walk; },
  get comp() { return this.L.comp; },
  get gate() { return this.L.gate; },
  get dirty() { return this.L.dirty; },
  set dirty(v) { this.L.dirty = v; },
  get ver() { return this.L.ver; },
  set ver(v) { this.L.ver = v; },
  layer(N) { return { walk: new Uint8Array(N * N), comp: new Int32Array(N * N), gate: new Int8Array(N * N), size: [], dirty: true, ver: 0 }; },
  init(map) {
    this.map = map; const N = (this.N = map.N);
    this.land = this.layer(N); this.sea = this.layer(N); this.L = this.land;
    this.stack = new Int32Array(N * N);
    for (let k = 0; k < N * N; k++) this.refresh(k);
    for (const L of [this.land, this.sea]) { L.dirty = true; L.ver = 0; }
  },
  /** The layer a unit moves on: ships on the water, everyone else on the land. */
  of(u) { return u && u.naval ? this.sea : this.land; },
  /** Switches layer; returns the one in use before, to switch back to. */
  use(L) { const was = this.L; this.L = L; return was; },
  /** Re-reads one tile after a tree, mine or building appears or goes. */
  refresh(k) {
    const t = this.map.terrain[k], b = this.map.blocker[k], L = this.land, S = this.sea;
    const w = t === T.DEEP || (b >= 0 && !L.gate[k]) ? 0 : t === T.SHALLOW ? 2 : 1;
    if (L.walk[k] !== w) { L.walk[k] = w; L.dirty = true; if (!w) L.ver++; }
    const s = t <= T.SHALLOW && b < 0 ? 1 : 0;
    if (S.walk[k] !== s) { S.walk[k] = s; S.dirty = true; if (!s) S.ver++; }
  },
  /** How many tiles a connected patch of a layer has. */
  patchSize(L, c) { const was = this.use(L); this.components(); this.use(was); return c >= 0 ? L.size[c] || 0 : 0; },
  /** The patch a tile belongs to in a layer (-1: blocked there). */
  patchOf(L, k) { const was = this.use(L); const c = this.components()[k]; this.use(was); return c; },
  ok(i, j) {
    if (i < 0 || j < 0 || i >= this.N || j >= this.N) return false;
    const k = j * this.N + i, g = this.gate[k];
    return this.walk[k] > 0 && (!g || this.who === -1 || g - 1 === this.who);
  },
  okAt(x, y) { return this.ok(Math.floor(x), Math.floor(y)); },
  cost(k) {
    const w = Nav.walk[k], g = Nav.gate[k];
    if (w === 0 || (g && Nav.who !== -1 && g - 1 !== Nav.who)) return Infinity;
    return w === 2 ? CONFIG.path.shallowCost : 1;
  },
  /** A finished, unlocked gate lets its owner's people through; a locked or unfinished one is a wall. */
  setGate(b) {
    const N = this.N, open = !b.dead && b.progress >= 1 && !b.locked;
    for (let j = b.j; j < b.j + b.h; j++) for (let i = b.i; i < b.i + b.w; i++) {
      const k = j * N + i;
      this.land.gate[k] = open ? b.owner + 1 : 0;
      this.refresh(k);
    }
    this.land.dirty = true;
  },
  /** Which connected patch of walkable ground each tile belongs to (flood fill, same moves as A*). */
  components() {
    const L = this.L;
    if (!L.dirty) return L.comp;
    const N = this.N, walk = L.walk, comp = L.comp, st = this.stack, size = (L.size = []);
    comp.fill(-1);
    let id = 0;
    for (let s = 0; s < N * N; s++) {
      if (!walk[s] || comp[s] >= 0) continue;
      let top = 0; st[top++] = s; comp[s] = id; size[id] = 0;
      while (top) {
        const k = st[--top], i = k % N, j = (k / N) | 0;
        size[id]++;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = i + di, nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
          const nk = nj * N + ni;
          if (!walk[nk] || comp[nk] >= 0) continue;
          if (di && dj && (!walk[j * N + ni] || !walk[nj * N + i])) continue;
          comp[nk] = id; st[top++] = nk;
        }
      }
      id++;
    }
    L.dirty = false;
    return comp;
  },
  /** The walkable tile nearest a point, optionally only in one patch. */
  nearest(x, y, comp = -1, maxR = 16) {
    const N = this.N, ci = Math.floor(x), cj = Math.floor(y), C = comp >= 0 ? this.components() : null;
    let best = null, bestD = Infinity;
    for (let r = 0; r <= maxR; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const k = j * N + i;
        if (!this.walk[k] || (C && C[k] !== comp)) continue;
        const d = (i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2;
        if (d < bestD) { bestD = d; best = { k, x: i + 0.5, y: j + 0.5 }; }
      }
      if (best && r * r > bestD) break;
    }
    return best;
  },
  /** Can a unit of this radius walk straight from a to b? */
  los(ax, ay, bx, by, r) {
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
    if (d < 1e-6) return this.okAt(ax, ay);
    const nx = (-dy / d) * r, ny = (dx / d) * r, steps = Math.ceil(d / 0.2);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps, x = ax + dx * t, y = ay + dy * t;
      if (!this.okAt(x, y) || !this.okAt(x + nx, y + ny) || !this.okAt(x - nx, y - ny)) return false;
    }
    return true;
  },
};

/** Distance from a point to a tile rectangle. */
function rectDist(x, y, i0, j0, w, h) {
  const dx = Math.max(i0 - x, 0, x - (i0 + w)), dy = Math.max(j0 - y, 0, y - (j0 + h));
  return Math.hypot(dx, dy);
}

/* ------------------------------ route finding ------------------------------ */
const Paths = {
  q: [],
  reset() { this.q.length = 0; },
  request(u, goal, group) {
    if (goal !== u.goal) u.pieces = 0;
    u.goal = goal; u.path = null; u.pi = 0; u.waiting = true; u.partial = false; u.group = group || null;
    u.stuck = 0; u.bestD = 1e9;
    if (!u.queued) { u.queued = true; this.q.push(u); }
  },
  cancel(u) { u.waiting = false; u.path = null; u.goal = null; u.group = null; },
  /** Solves queued requests until this tick's budget of searched tiles is spent. */
  run() {
    let budget = CONFIG.path.nodesPerTick, done = 0;
    while (this.q.length && (budget > 0 || done === 0)) {
      const u = this.q.shift();
      u.queued = false;
      if (!u.waiting || u.gone || u.dead) continue;
      budget -= this.solve(u); done++;
    }
  },
  solve(u) {
    Nav.who = u.owner >= 0 ? u.owner : -2;
    const was = Nav.use(Nav.of(u));
    try { return this.solveFor(u); } finally { Nav.who = -1; Nav.use(was); }
  },
  solveFor(u) {
    const N = Nav.N, comp = Nav.components(), goal = u.goal, R = u.radius;
    let sk = Math.floor(u.y) * N + Math.floor(u.x);
    if (!Nav.walk[sk]) { const n = Nav.nearest(u.x, u.y, -1, 3); if (n) sk = n.k; }
    const c0 = comp[sk];
    let gk, isGoal = null, end = null;
    const gx = goal.kind === 'rect' ? goal.i0 + goal.w / 2 : goal.x, gy = goal.kind === 'rect' ? goal.j0 + goal.h / 2 : goal.y;
    if (goal.kind === 'pt') {
      gk = Math.floor(gy) * N + Math.floor(gx);
      if (!Nav.walk[gk] || comp[gk] !== c0) {
        const n = Nav.nearest(gx, gy, c0, 40);
        if (n) { gk = n.k; end = [n.x, n.y]; } else end = null;
      } else end = [gx, gy];
    } else {
      // reach a footprint (rect) or come within range of a point (near)
      const test = goal.kind === 'rect'
        ? (k) => { const i = k % N, j = (k / N) | 0; return i >= goal.i0 - 1 && i <= goal.i0 + goal.w && j >= goal.j0 - 1 && j <= goal.j0 + goal.h; }
        : (k) => { const i = k % N, j = (k / N) | 0; return (i + 0.5 - gx) ** 2 + (j + 0.5 - gy) ** 2 <= goal.r * goal.r; };
      isGoal = (k) => Nav.walk[k] > 0 && test(k);
      let any = false;
      const r = goal.kind === 'rect' ? 1 : Math.ceil(goal.r);
      const i0 = goal.kind === 'rect' ? goal.i0 - 1 : Math.floor(gx) - r, i1 = goal.kind === 'rect' ? goal.i0 + goal.w : Math.floor(gx) + r;
      const j0 = goal.kind === 'rect' ? goal.j0 - 1 : Math.floor(gy) - r, j1 = goal.kind === 'rect' ? goal.j0 + goal.h : Math.floor(gy) + r;
      for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1) && !any; j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) {
        const k = j * N + i;
        if (isGoal(k) && comp[k] === c0) { any = true; break; }
      }
      if (!any) {
        // nothing reachable is close enough: walk to the nearest reachable ground instead
        u.unreachable = true;
        const n = Nav.nearest(gx, gy, c0, 40);
        isGoal = null;
        if (n) { gk = n.k; end = [n.x, n.y]; } else gk = sk;
      } else {
        u.unreachable = false;
        gk = clamp(Math.floor(gy), 0, N - 1) * N + clamp(Math.floor(gx), 0, N - 1);
      }
    }
    if (isGoal && isGoal(sk)) {
      u.path = [[u.x, u.y]]; u.pi = 1; u.waiting = false;
      this.finishGroup(u);
      return 1;
    }
    const tiles = Pathfinding.search(N, sk, gk, Nav.cost, CONFIG.path.maxNodes, isGoal);
    const work = Pathfinding.expanded || 1;
    u.waiting = false;
    if (!tiles) { u.path = null; return work; }
    u.partial = !Pathfinding.found;
    const pts = [[u.x, u.y]];
    for (let q = 1; q < tiles.length; q++) { const k = tiles[q]; pts.push([k % N + 0.5, ((k / N) | 0) + 0.5]); }
    if (isGoal && Pathfinding.found) {
      // stand on the side of the last tile that faces the target
      const lk = tiles[tiles.length - 1], li = lk % N + 0.5, lj = ((lk / N) | 0) + 0.5;
      let tx = gx, ty = gy;
      if (goal.kind === 'rect') { tx = clamp(li, goal.i0, goal.i0 + goal.w); ty = clamp(lj, goal.j0, goal.j0 + goal.h); }
      const dx = tx - li, dy = ty - lj, d = Math.hypot(dx, dy) || 1, m = Math.min(0.28, Math.max(0, d - 0.3));
      const ex = li + (dx / d) * m, ey = lj + (dy / d) * m;
      if (pts.length > 1) pts[pts.length - 1] = [ex, ey]; else pts.push([ex, ey]);
    } else if (end && Pathfinding.found) {
      if (pts.length > 1 && Nav.okAt(end[0], end[1])) pts[pts.length - 1] = end; else if (pts.length === 1) pts.push(end);
    }
    u.path = this.smooth(pts, R + 0.02);
    u.pi = 1; u.navVer = Nav.ver; u.stuck = 0; u.bestD = 1e9;
    this.finishGroup(u);
    return work;
  },
  /** Gives followers in the same group a copy of the leader's route, joined where they can see it. */
  finishGroup(u) {
    const G = u.group;
    if (!G || G.leader !== u) return;
    const lp = u.path;
    for (const f of G.members) {
      if (f === u || !f.waiting || f.group !== G || f.gone || f.dead) continue;
      const slot = f.goal;
      let join = -1;
      if (lp && lp.length > 1 && Math.hypot(f.x - u.x, f.y - u.y) < 7) {
        for (let m = Math.min(lp.length - 1, 6); m >= 1; m--) if (Nav.los(f.x, f.y, lp[m][0], lp[m][1], f.radius)) { join = m; break; }
      }
      if (join < 0) { f.group = null; if (!f.queued) { f.queued = true; this.q.push(f); } continue; }
      const p = [[f.x, f.y]];
      for (let m = join; m < lp.length - 1; m++) p.push(lp[m]);
      const last = p[p.length - 1];
      if (!Nav.los(last[0], last[1], slot.x, slot.y, f.radius)) p.push(lp[lp.length - 1]);
      p.push([slot.x, slot.y]);
      f.path = p; f.pi = 1; f.waiting = false; f.partial = u.partial; f.navVer = Nav.ver; f.stuck = 0; f.bestD = 1e9;
    }
  },
  smooth(pts, r) {
    if (pts.length <= 2) return pts;
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = Math.min(pts.length - 1, i + 28);
      while (j > i + 1 && !Nav.los(pts[i][0], pts[i][1], pts[j][0], pts[j][1], r)) j--;
      out.push(pts[j]); i = j;
    }
    return out;
  },
};

/* ------------------------- spears, arrows and javelins ------------------------- */
/* A fixed pool, reused, so a battle allocates nothing. Hunting spears follow the animal;
   arrows and javelins fly at the spot the target stood on and miss if it has moved off it.
   A missed arrow stays stuck in the ground for a few seconds. */
class ShotPool {
  constructor(n) {
    this.n = n; this.next = 0;
    this.list = Array.from({ length: n }, () => ({
      on: false, kind: 'spear', x0: 0, y0: 0, z0: 14, x: 0, y: 0, z1: 12, t: 0, dur: 0, target: -1, dmg: 0, arc: 0, stuck: 0,
      src: { id: -1, owner: -1, type: '', kind: 0, x: 0, y: 0 }, homing: false, ang: 0,
    }));
  }
  /** from: the shooter (unit or building); opt.z0 = launch height in pixels, opt.x/y = launch point. */
  fire(from, target, dmg, kind = 'spear', opt = {}) {
    let s = null;
    for (let q = 0; q < this.n; q++) {
      const c = this.list[(this.next + q) % this.n];
      if (!c.on && c.stuck <= 0) { s = c; this.next = (this.next + q + 1) % this.n; break; }
    }
    if (!s) { s = this.list[this.next]; this.next = (this.next + 1) % this.n; }
    const x0 = opt.x !== undefined ? opt.x : from.x, y0 = opt.y !== undefined ? opt.y : from.y;
    let tx = target.x, ty = target.y;
    if (target.kind === KIND.BUILDING) {
      // aim at the near side of the building, a little way in
      tx = clamp(x0, target.i + 0.3, target.i + target.w - 0.3); ty = clamp(y0, target.j + 0.3, target.j + target.h - 0.3);
    }
    if (opt.spread) {
      // siege stones land near the aim point, not on it
      const a = hash2(from.id, opt.seed || 0, 71) * TAU, r = Math.sqrt(hash2(from.id, opt.seed || 0, 72)) * opt.spread;
      tx += Math.cos(a) * r; ty += Math.sin(a) * r;
    }
    const P = CONFIG.projectiles[kind], d = Math.hypot(tx - x0, ty - y0);
    Object.assign(s, {
      on: true, kind, x0, y0, z0: opt.z0 || 14, x: tx, y: ty, z1: target.kind === KIND.BUILDING ? 22 : 11, t: 0, dur: Math.max(0.2, d / P.speed),
      target: target.id, dmg, arc: 6 + d * 16 * P.arc, stuck: 0, homing: kind === 'spear', ang: 0,
    });
    Object.assign(s.src, { id: from.id, owner: from.owner, type: from.type, kind: from.kind, x: x0, y: y0 });
    return s;
  }
  clear() { for (const s of this.list) { s.on = false; s.stuck = 0; } }
}

/* ------------------------------ the simulation ------------------------------ */
const Sim = {
  head: null, nextU: null, N: 0,
  ensureGrid(N, n) {
    if (this.N !== N) { this.N = N; this.head = new Int32Array(N * N); }
    if (!this.nextU || this.nextU.length < n) this.nextU = new Int32Array(Math.max(256, n * 2));
  },
  /** One simulation step for the whole world. */
  step(world) {
    Paths.run();
    const units = world.units;
    for (let q = 0; q < units.length; q++) { const u = units[q]; u.px = u.x; u.py = u.y; u.vx = u.vy = 0; u.ox = u.oy = 0; }
    this.buildGrid(world);
    if (world.ninja) Ninja.step(world);
    // on the big quest world, people and animals far from the ninja doze until he comes near
    for (let q = 0; q < units.length; q++) { const u = units[q]; if (u.zz) continue; Nav.who = u.owner >= 0 ? u.owner : -2; Nav.L = u.naval ? Nav.sea : Nav.land; this.think(world, u); }
    Nav.who = -1; Nav.L = Nav.land;
    Build.step(world);
    AI.step(world);
    this.separate(world);
    for (let q = 0; q < units.length; q++) { const u = units[q]; if (u.zz) continue; Nav.who = u.owner >= 0 ? u.owner : -2; Nav.L = u.naval ? Nav.sea : Nav.land; this.integrate(world, u); }
    Nav.who = -1; Nav.L = Nav.land;
    Ships.step(world);
    this.updateShots(world);
    if (world.tick % 10 === 0) this.claimSheep(world);
    if (world.tick % CONFIG.fog.updateTicks === 0) Fog.update(world);
    Victory.step(world);
    Market.step(world);
    for (let q = world.stumps.length - 1; q >= 0; q--) {
      const e = world.stumps[q];
      if (--e.stumpT <= 0) { e.dead = true; world.stumps.splice(q, 1); }
    }
    let gone = false;
    for (const u of units) if (u.gone) { gone = true; break; }
    if (gone) world.units = units.filter((u) => !u.gone);
  },
  buildGrid(world) {
    const N = world.map.N, units = world.units;
    this.ensureGrid(N, units.length);
    this.head.fill(-1);
    for (let q = 0; q < units.length; q++) {
      const u = units[q];
      if (u.gone || u.dead || u.carcass || u.inside >= 0) continue;
      const k = clamp(Math.floor(u.y), 0, N - 1) * N + clamp(Math.floor(u.x), 0, N - 1);
      this.nextU[q] = this.head[k]; this.head[k] = q;
    }
  },
  /** Calls fn(v) for every standing unit within r tiles of (x, y). */
  near(world, x, y, r, fn) {
    const N = world.map.N, units = world.units, R = Math.ceil(r);
    const ci = Math.floor(x), cj = Math.floor(y), r2 = r * r;
    for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(N - 1, ci + R); i++) {
      for (let q = this.head[j * N + i]; q >= 0; q = this.nextU[q]) {
        const v = units[q];
        if ((v.x - x) ** 2 + (v.y - y) ** 2 <= r2) fn(v);
      }
    }
  },
  /** Gives a unit its current move-type order again, so it plans a fresh route. */
  reissue(world, u, o) {
    if (o.type === 'move') Orders.move(world, [u], o.x, o.y);
    else if (o.type === 'amove') Orders.amove(world, [u], o.x, o.y);
    else if (o.type === 'patrol') {
      const keep = { ax: o.ax, ay: o.ay, bx: o.bx, by: o.by, leg: o.leg };
      if (Orders.patrol(world, [u], o.leg === 1 ? o.bx : o.ax, o.leg === 1 ? o.by : o.ay) && u.order) Object.assign(u.order, keep);
    } else if (o.type === 'garrison') { const t = world.entities[o.target]; if (t && !t.dead) Orders.garrison(world, [u], t); else Orders.reset(u); }
  },
  /* ---------- decisions ---------- */
  think(world, u) {
    if (u.gone || u.inside >= 0) return;
    u.at += DT;
    if (u.cool > 0) u.cool -= DT;
    switch (u.state) {
      case 'dying':
        u.timer -= DT;
        if (u.timer <= 0) {
          if (u.naval) { u.gone = true; return; }      // a sunk ship leaves nothing behind
          if (u.animal) { u.carcass = true; u.state = 'carcass'; u.anim = 'dead'; u.amount = u.maxAmount = CONFIG.animals[u.type].food; u.owner = -1; }
          else { u.state = 'corpse'; u.timer = u.d3 ? 3 : CONFIG.timing.corpseSeconds; }
        }
        return;
      case 'corpse':
        u.timer -= DT;
        if (u.timer <= 0) u.gone = true;
        return;
      case 'carcass':
        return;
      default: break;
    }
    if (u.animal && !u.order) { this.animalThink(world, u); return; }
    // Ninja Survival: Ren, his shadow twins and the monsters think for themselves
    if (u.d3 && Ninja.think(world, u)) return;
    if (!u.animal && u.owner >= 0 && !u.d3) { if (u.type === 'monk') Monks.think(world, u); else Combat.think(world, u); }
    const o = u.order;
    if (!o) { if (u.packT > 0 && !u.packed) u.packT = 0; this.idle(u); return; }
    // a set-up trebuchet has to pack up before it can go anywhere
    if (u.packed === false && o.type !== 'attack') {
      if (this.packStep(world, u, false)) return;
      // packed now: plan the way again (packing up dropped the route)
      if (u.packed) { this.reissue(world, u, o); if (!u.order) return; }
    }
    switch (o.type) {
      case 'move': this.doMove(world, u); break;
      case 'attack': this.doAttack(world, u); break;
      case 'amove': case 'patrol': this.doMarch(world, u); break;
      case 'garrison': this.doGarrison(world, u); break;
      case 'repair': this.doRepair(world, u); break;
      case 'gather': this.doGather(world, u); break;
      case 'hunt': this.doHunt(world, u); break;
      case 'drop': this.doDrop(world, u, true); break;
      case 'build': this.doBuild(world, u); break;
      case 'farm': this.doFarm(world, u); break;
      case 'heal': this.doHeal(world, u); break;
      case 'convert': this.doConvert(world, u); break;
      case 'board': this.doBoard(world, u); break;
      case 'unload': this.doUnload(world, u); break;
      default: this.idle(u);
    }
  },
  idle(u) {
    if (u.anim !== 'idle') { u.anim = 'idle'; u.at = 0; }
    if (u.state !== 'idle') u.guard = { x: u.x, y: u.y };
    u.state = 'idle';
  },
  setAnim(u, a) { if (u.anim !== a) { u.anim = a; u.at = 0; } },
  face(u, x, y) {
    const a = Math.atan2(y - u.y, x - u.x);
    u.dir = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  },
  /** Moves along the current route. Returns 'wait', 'go' or 'done'. */
  follow(world, u, speedMul = 1) {
    if (u.waiting) { this.setAnim(u, 'idle'); return 'wait'; }
    const p = u.path;
    if (!p) return 'done';
    if (u.pi >= p.length) {
      // a long route is planned in pieces: ask for the next piece
      if (u.partial && u.goal && (u.pieces = (u.pieces || 0) + 1) < 30) { Paths.request(u, u.goal, null); return 'wait'; }
      return 'done';
    }
    if (u.navVer !== Nav.ver) {
      // something new blocks the ground: check the rest of the route still works
      u.navVer = Nav.ver;
      let bad = false;
      let ax = u.x, ay = u.y;
      for (let q = u.pi; q < p.length; q++) { if (!Nav.los(ax, ay, p[q][0], p[q][1], u.radius)) { bad = true; break; } ax = p[q][0]; ay = p[q][1]; }
      if (bad) { Paths.request(u, u.goal); return 'wait'; }
    }
    const wp = p[u.pi], dx = wp[0] - u.x, dy = wp[1] - u.y, d = Math.hypot(dx, dy);
    const shallow = Nav.walk[Math.floor(u.y) * Nav.N + Math.floor(u.x)] === 2;
    const step = u.speed * speedMul * (shallow ? CONFIG.path.shallowSpeed : 1) * DT;
    if (d <= Math.max(0.06, step)) {
      u.vx = dx; u.vy = dy; u.pi++; u.bestD = 1e9; u.stuck = 0;
      if (u.pi >= p.length) return 'done';
    } else {
      u.vx = (dx / d) * step; u.vy = (dy / d) * step;
      if (d < u.bestD - 0.04) { u.bestD = d; u.stuck = 0; } else u.stuck += DT;
    }
    if (u.vx || u.vy) this.face(u, u.x + u.vx, u.y + u.vy);
    u.speedNow = step * TPS;
    this.setAnim(u, 'walk');
    if (u.stuck > CONFIG.path.stuckSeconds) {
      u.stuck = 0;
      if (u.repaths < CONFIG.path.repathLimit) { u.repaths++; Paths.request(u, u.goal); return 'wait'; }
      return 'stuck';
    }
    return 'go';
  },
  doMove(world, u) {
    const o = u.order;
    const r = this.follow(world, u, o.speed ? Math.min(1, o.speed / u.speed) : 1);
    if (r === 'done' || r === 'stuck') {
      if (u.partial && r === 'done' && u.repaths < CONFIG.path.repathLimit) { u.repaths++; Paths.request(u, u.goal); return; }
      u.order = null; u.path = null; u.repaths = 0;
      this.idle(u);
    }
  },
  /* ---------- gathering ---------- */
  doGather(world, u) {
    const o = u.order;
    const t = world.entities[o.target], tUnit = t && t.kind === KIND.UNIT;
    if (tUnit && t.animal && t.state === 'dying') { this.setAnim(u, 'idle'); return; }
    const valid = t && !t.gone && (tUnit ? (t.carcass ? t.amount > 0 : t.alive) : !t.dead && t.amount > 0);
    if (!valid) {
      if (u.carry > 0 && u.state !== 'toDrop') { this.startDrop(world, u); }
      if (u.state === 'toDrop') { this.doDrop(world, u, false); return; }
      if (!this.findNext(world, u)) { u.order = null; this.idle(u); }
      return;
    }
    if (t.kind === KIND.UNIT && !t.carcass) { this.doHunt(world, u, true); return; }
    if (u.state === 'toDrop') { this.doDrop(world, u, false); return; }
    const res = RES_OF[t.carcass ? 'carcass' : t.type];
    if (u.carry > 0 && u.carryRes !== res) { u.carry = 0; u.carryRes = ''; }
    if (u.carry >= this.carryCap(world, u)) { this.startDrop(world, u); return; }
    if (this.inReach(u, t, u.state === 'work' ? 0.6 : 0)) {
      if (u.state !== 'work') { u.state = 'work'; u.workAcc = 0; u.path = null; u.waiting = false; u.repaths = 0; }
      this.work(world, u, t, res);
      return;
    }
    if (u.state !== 'toRes' || (!u.path && !u.waiting)) {
      u.state = 'toRes';
      Paths.request(u, this.goalFor(t, u));
      return;
    }
    const r = this.follow(world, u);
    if (r === 'done' || r === 'stuck') {
      if (this.inReach(u, t, 0.5)) { u.state = 'work'; u.workAcc = 0; u.path = null; u.repaths = 0; return; }
      // all the places next to it are taken: try a less crowded one of the same kind first
      if (r === 'stuck' || u.repaths >= 1) { const alt = this.lessCrowded(world, u, t); if (alt) { u.order = { type: 'gather', target: alt.id }; u.state = 'idle'; u.path = null; u.repaths = 0; return; } }
      if (u.repaths < CONFIG.path.repathLimit && !u.unreachable) { u.repaths++; Paths.request(u, this.goalFor(t, u)); return; }
      // cannot get there: try another of the same kind, else stop
      u.repaths = 0;
      if (!this.findNext(world, u, t)) { u.order = null; this.idle(u); }
    }
  },
  goalFor(t, u) {
    if (t.kind === KIND.FISH) return { kind: 'near', x: t.x, y: t.y, r: u && u.naval ? CONFIG.gather.boatReach : CONFIG.gather.fishReach };
    if (t.kind === KIND.UNIT) return { kind: 'near', x: t.x, y: t.y, r: 0.6 };
    return { kind: 'rect', i0: t.i, j0: t.j, w: t.w, h: t.h };
  },
  inReach(u, t, extra = 0) {
    if (t.kind === KIND.FISH) return Math.hypot(u.x - t.x, u.y - t.y) <= (u.naval ? CONFIG.gather.boatReach : CONFIG.gather.fishReach) + 0.25 + extra;
    if (t.kind === KIND.UNIT) return Math.hypot(u.x - t.x, u.y - t.y) <= 0.75 + extra;
    return rectDist(u.x, u.y, t.i, t.j, t.w, t.h) <= CONFIG.gather.reach + u.radius + extra;
  },
  work(world, u, t, res) {
    const jobAnim = t.carcass ? 'butcher' : t.type === 'tree' ? 'chop' : t.type === 'berry' ? 'forage' : t.type === 'fish' ? 'fish' : 'mine';
    u.job = t.carcass ? 'butcher' : JOB_OF[t.type];
    this.face(u, t.kind === KIND.UNIT || t.kind === KIND.FISH ? t.x : clamp(u.x, t.i, t.i + t.w), t.kind === KIND.UNIT || t.kind === KIND.FISH ? t.y : clamp(u.y, t.j, t.j + t.h));
    const before = u.anim === jobAnim ? u.at - DT : -1;
    this.setAnim(u, jobAnim);
    if (t.type === 'tree' && !t.felled) world.fellTree(t);
    this.workSound(u, jobAnim, before);
    const rate = Stats.rate(world, u.owner, u.naval ? 'boatFish' : t.carcass ? 'butcher' : RATE_OF[t.type]);
    u.workAcc += rate * DT;
    if (u.workAcc >= 1) {
      const cap = this.carryCap(world, u);
      const take = Math.min(Math.floor(u.workAcc), t.amount, cap - u.carry);
      u.workAcc -= Math.floor(u.workAcc);
      t.amount -= take; u.carry += take; u.carryRes = res;
      u.last = { type: t.carcass ? 'carcass' : t.type, x: t.x, y: t.y };
      if (t.amount <= 0) world.depleted(t);
      if (u.carry >= cap || t.amount <= 0) {
        if (u.carry > 0) this.startDrop(world, u);
      }
    }
  },
  workSound(u, anim, before) {
    if (before < 0) return;
    const hitAt = { chop: 0.5, mine: 0.5, butcher: 0.25, forage: 0.9, fish: -1, build: 0.5, till: 0.5, harvest: 0.25 }[anim];
    if (hitAt === undefined || hitAt < 0) return;
    const period = anim === 'forage' || anim === 'harvest' ? 8 / 6 : anim === 'till' ? 8 / 7 : 1;
    if (anim === 'build' || anim === 'till' || anim === 'harvest') {
      const a = (before % period) / period, b = (u.at % period) / period;
      if ((a < hitAt && b >= hitAt) || (b < a && (a < hitAt || b >= hitAt))) Game.sfx(anim === 'build' ? 'hammer' : anim === 'till' ? 'hoe' : 'harvest', u);
      return;
    }
    const a = (before % period) / period, b = (u.at % period) / period;
    if ((a < hitAt && b >= hitAt) || (b < a && (a < hitAt || b >= hitAt))) Game.sfx(anim === 'chop' ? 'chop' : anim === 'mine' ? (u.carryRes === 'gold' || (u.last && u.last.type === 'gold') ? 'mineGold' : 'mine') : anim === 'forage' ? 'forage' : 'butcher', u);
  },
  /** How much a gatherer can hold: villagers (with upgrades) or a fishing boat's hold. */
  carryCap(world, u) { return u.naval ? CONFIG.units[u.type].carry : Stats.carry(world, u.owner); },
  startDrop(world, u) {
    const want = u.order && u.order.type === 'drop' && u.order.at >= 0 ? world.entities[u.order.at] : null;
    const d = want && !want.dead && world.accepts(want, u.carryRes) && (!u.naval || Ships.dockReach(world, u, want)) ? want : world.dropoffFor(u.owner, u.carryRes, u.x, u.y, u);
    if (!d) {
      if (u.owner === 0) Game.notify(u.naval ? 'A fishing boat has no Dock it can sail to with its fish.' : 'A villager has nowhere to drop off what they carry.');
      u.order = null; this.idle(u);
      return;
    }
    u.state = 'toDrop'; u.dropAt = d.id; u.repaths = 0;
    Paths.request(u, { kind: 'rect', i0: d.i, j0: d.j, w: d.w, h: d.h });
  },
  doDrop(world, u, explicit) {
    if (u.carry <= 0) { if (explicit) { u.order = u.order && u.order.resume ? u.order.resume : null; u.state = 'idle'; } return; }
    if (u.state !== 'toDrop') { this.startDrop(world, u); return; }
    const d = world.entities[u.dropAt];
    if (!d || d.dead) { this.startDrop(world, u); return; }
    if (rectDist(u.x, u.y, d.i, d.j, d.w, d.h) <= CONFIG.gather.dropReach + u.radius + 0.1) {
      world.earn(u.owner, u.carryRes, u.carry);
      if (u.owner === 0) { Game.sfx('drop', u); Tutorial.event('gather'); }
      u.carry = 0; u.state = 'idle'; u.path = null;
      if (explicit) u.order = u.order.resume || null;
      return;
    }
    const r = this.follow(world, u);
    if (r === 'done' || r === 'stuck') {
      if (rectDist(u.x, u.y, d.i, d.j, d.w, d.h) <= CONFIG.gather.dropReach + u.radius + 0.6) return this.forceDrop(world, u, d, explicit);
      if (u.repaths < CONFIG.path.repathLimit) { u.repaths++; Paths.request(u, { kind: 'rect', i0: d.i, j0: d.j, w: d.w, h: d.h }); }
      else { u.order = null; this.idle(u); }
    }
  },
  forceDrop(world, u, d, explicit) {
    world.earn(u.owner, u.carryRes, u.carry);
    if (u.owner === 0) { Game.sfx('drop', u); Tutorial.event('gather'); }
    u.carry = 0; u.state = 'idle'; u.path = null;
    if (explicit) u.order = u.order.resume || null;
  },
  /** How many villagers are already working on (or heading to) each target. */
  gatherers(world, id) {
    let n = 0;
    for (const v of world.units) if (v.order && v.order.type === 'gather' && v.order.target === id && v.alive) n++;
    return n;
  },
  lessCrowdedFor(world, u, t, per) {
    const N = world.map.N;
    let best = null, bestS = Infinity;
    for (let j = Math.max(0, t.j - 4); j <= Math.min(N - 1, t.j + 4); j++) for (let i = Math.max(0, t.i - 4); i <= Math.min(N - 1, t.i + 4); i++) {
      const k = j * N + i, id = t.kind === KIND.FISH ? world.map.anchor[k] : world.map.blocker[k];
      if (id < 0) continue;
      const e = world.entities[id];
      if (e.type !== t.type || e.amount <= 0 || e.dead) continue;
      const g = this.gatherers(world, id);
      if (g >= per) continue;
      const sc = g * 2 + Math.hypot(e.x - t.x, e.y - t.y);
      if (sc < bestS) { bestS = sc; best = e; }
    }
    return best;
  },
  /** Another resource of the same kind close by that fewer villagers are using. */
  lessCrowded(world, u, t) {
    if (t.kind === KIND.UNIT) return null;
    const N = world.map.N, here = this.gatherers(world, t.id) - 1;
    let best = null, bestS = Infinity;
    for (let j = Math.max(0, t.j - 3); j <= Math.min(N - 1, t.j + 3); j++) for (let i = Math.max(0, t.i - 3); i <= Math.min(N - 1, t.i + 3); i++) {
      const k = j * N + i, id = t.kind === KIND.FISH ? world.map.anchor[k] : world.map.blocker[k];
      if (id < 0 || id === t.id) continue;
      const e = world.entities[id];
      if (e.type !== t.type || e.amount <= 0 || e.dead) continue;
      const g = this.gatherers(world, id);
      if (g >= here) continue;
      const sc = g * 3 + Math.hypot(e.x - u.x, e.y - u.y);
      if (sc < bestS) { bestS = sc; best = e; }
    }
    return best;
  },
  /** When a resource runs out, look for the same kind within 10 tiles. */
  findNext(world, u, skip) {
    const last = u.last;
    if (!last) return false;
    const R = CONFIG.gather.searchRadius, N = world.map.N;
    let best = null, bestD = Infinity;
    const consider = (e) => {
      if (!e || e === skip || e.dead) return;
      const d = Math.hypot(e.x - u.x, e.y - u.y) + Math.hypot(e.x - last.x, e.y - last.y) * 0.5 + this.gatherers(world, e.id) * 1.5;
      if (Math.hypot(e.x - last.x, e.y - last.y) <= R && d < bestD) { best = e; bestD = d; }
    };
    if (last.type === 'carcass' || CONFIG.animals[last.type]) {
      for (const v of world.units) {
        if (v.gone || !v.animal) continue;
        if (v.carcass && v.amount > 0) consider(v);
        else if (v.alive && last.type !== 'boar' && (v.type === last.type || (last.type === 'carcass' && v.type !== 'boar')) && (v.owner === -1 || v.owner === u.owner)) consider(v);
      }
    } else {
      const ci = Math.floor(last.x), cj = Math.floor(last.y), ents = world.entities;
      for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(N - 1, ci + R); i++) {
        const k = j * N + i, id = last.type === 'fish' ? world.map.anchor[k] : world.map.blocker[k];
        if (id < 0) continue;
        const e = ents[id];
        if (e.type === last.type && e.amount > 0) consider(e);
      }
    }
    if (!best) return false;
    u.order = { type: 'gather', target: best.id };
    u.state = 'idle'; u.path = null; u.repaths = 0;
    return true;
  },
  /* ---------- hunting and fighting animals ---------- */
  doHunt(world, u, gathering) {
    const o = u.order, t = world.entities[o.target];
    if (!t || t.gone || t.dead || !t.alive) {
      if (gathering && t && t.carcass && t.amount > 0) { u.state = 'idle'; return; }
      u.order = null; this.idle(u); return;
    }
    const vill = u.type === 'villager', def = CONFIG.units[u.type];
    const melee = !vill || t.type === 'sheep';
    const range = melee ? u.radius + t.radius + 0.35 : def.huntRange;
    if (vill) u.job = 'hunt';
    const d = Math.hypot(t.x - u.x, t.y - u.y);
    if (d <= range) {
      u.path = null; u.waiting = false; u.repaths = 0; u.state = 'strike';
      this.face(u, t.x, t.y);
      const anim = vill ? (melee ? 'butcher' : 'throw') : 'attack';
      if (u.cool <= 0) {
        this.setAnim(u, anim); u.at = 0;
        u.cool = vill ? def.huntReload : def.reload;
        u.strikeAt = vill && !melee ? 0.28 : 0.3;
        u.striking = t.id;
      } else if (u.anim !== anim) this.setAnim(u, anim);
      if (u.striking === t.id && u.at >= u.strikeAt) {
        u.striking = -1;
        if (vill && !melee) { world.shots.fire(u, t, def.huntDamage); Game.sfx('throw', u); }
        else { this.damage(world, u, t, vill ? def.attack : def.attack, 'melee'); Game.sfx('hit', u); }
      }
      if (vill && !melee && u.at > 0.6) this.setAnim(u, 'idle');
      return;
    }
    // close in; re-plan when the animal has moved away from where we were heading
    const g = u.goal;
    if (u.state !== 'chase' || (!u.path && !u.waiting) || (g && Math.hypot(g.x - t.x, g.y - t.y) > 1.2 && (u.retarget -= DT) <= 0)) {
      u.state = 'chase'; u.retarget = 0.6;
      Paths.request(u, { kind: 'near', x: t.x, y: t.y, r: Math.max(0.5, range - 0.3) });
      return;
    }
    const r = this.follow(world, u);
    if (r === 'done' || r === 'stuck') { if (u.unreachable) { u.order = null; this.idle(u); } else Paths.request(u, { kind: 'near', x: t.x, y: t.y, r: Math.max(0.5, range - 0.3) }); }
  },
  /** Damage = max(1, attack - armour) + bonus damage, then +25% from higher ground.
      from: the attacker (a unit, a building, or what an arrow remembers of its shooter). */
  damage(world, from, t, amount, kind) {
    if (t.kind === KIND.BUILDING) { Combat.hitBuilding(world, from, t, amount, kind); return; }
    if (!t.alive || t.inside >= 0) return;
    if (world.ninja) {
      if (t.type === 'ninja') { Ninja.heroHit(world, from, t, amount, kind); return; }
      amount = NinjaSkills.dmgMod(world, from, t, amount);
    }
    const def = t.animal ? CONFIG.animals[t.type] : CONFIG.units[t.type];
    let dmg = Math.max(CONFIG.combat.minDamage, amount - Stats.armor(world, t, kind)) + Combat.bonus(from, t);
    if (world.map.heightAt(from.x, from.y) > world.map.heightAt(t.x, t.y) + 0.5) dmg *= 1 + CONFIG.combat.highGroundBonus;
    if (kind === 'pierce' && def.arrowResist) dmg *= 1 - def.arrowResist;
    t.hp -= dmg; t.hurtAt = world.tick;
    if (world === Fog.w) Game.hitFx(world, t, from, kind);
    if (t.animal) this.animalHit(world, t, from);
    else Combat.attacked(world, t, from);
    if (t.hp <= 0) { this.kill(world, t); Combat.credit(world, from, t); }
  },
  kill(world, u) {
    if (!u.alive) return;
    u.hp = 0; u.order = null; u.path = null; u.waiting = false;
    u.state = 'dying'; u.timer = u.naval ? CONFIG.naval.sinkSeconds : CONFIG.timing.dyingSeconds; u.anim = 'death'; u.at = 0; u.striking = -1;
    if (!u.animal) {
      u.dead = true;
      if (u.owner >= 0) { if (!CONFIG.units[u.type].noPop) world.players[u.owner].pop--; world.players[u.owner].losses++; }
      if (u.owner >= 0) Game.sfx(u.naval ? 'sink' : isMilitaryType(u.type) ? 'dieSoldier' : 'die', u);
      if (u.cargo && u.cargo.length) Ships.drown(world, u);
      if (u.owner === 0) Game.unitLost(u);
    } else Game.sfx(u.type === 'boar' ? 'grunt' : 'thud', u);
    const s = world.selection.indexOf(u.id);
    if (s >= 0 && !u.animal) Game.dropFromSelection(u.id);
    if (world.ninja) Ninja.killed(world, u);
  },
  /* ---------- animals ---------- */
  animalThink(world, u) {
    const A = CONFIG.animals[u.type];
    if (u.type === 'deer' && u.state === 'flee') {
      u.timer -= DT;
      if (u.timer <= 0) { u.state = 'idle'; u.home = { x: u.x, y: u.y }; this.idle(u); return; }
      this.steer(u, u.fleeX, u.fleeY, A.fleeSpeed, true);
      return;
    }
    if (u.type === 'boar' && u.angry >= 0) {
      const t = world.entities[u.angry];
      u.calmT -= DT;
      const far = !u.home || Math.hypot(u.x - u.home.x, u.y - u.home.y) > A.leash;
      if (!t || !t.alive || far || u.calmT <= 0) {
        u.angry = this.nextAttacker(world, u);
        if (u.angry < 0) { u.state = 'home'; this.idle(u); }
        return;
      }
      const d = Math.hypot(t.x - u.x, t.y - u.y), reach = u.radius + t.radius + 0.35;
      if (d <= reach) {
        this.face(u, t.x, t.y);
        if (u.cool <= 0) { this.setAnim(u, 'attack'); u.at = 0; u.cool = A.reload; u.striking = t.id; }
        if (u.striking === t.id && u.at >= 0.3) { u.striking = -1; this.damage(world, u, t, A.attack, 'melee'); Game.sfx('gore', u); }
        if (u.at > 1.0) this.setAnim(u, 'idle');
        return;
      }
      this.steer(u, t.x, t.y, A.chargeSpeed, false);
      return;
    }
    if (u.state === 'home' && u.home) {
      if (Math.hypot(u.x - u.home.x, u.y - u.home.y) < 0.6) { u.state = 'idle'; this.idle(u); return; }
      this.steer(u, u.home.x, u.home.y, A.speed, false);
      return;
    }
    if (u.type === 'sheep' && u.owner >= 0) { this.idle(u); return; }
    // graze, and now and then amble a little way from home
    if (!u.home) u.home = { x: u.x, y: u.y };
    if (u.state === 'amble') {
      if (Math.hypot(u.x - u.wx, u.y - u.wy) < 0.15 || (u.timer -= DT) <= 0) { u.state = 'idle'; this.idle(u); u.wanderT = 3 + hash2(u.id, world.tick, 3) * 6; return; }
      this.steer(u, u.wx, u.wy, A.speed * 0.6, false);
      return;
    }
    this.idle(u);
    u.wanderT -= DT;
    if (u.wanderT <= 0) {
      const a = hash2(u.id, world.tick, 7) * TAU, r = A.wander * Math.sqrt(hash2(u.id, world.tick, 8));
      const wx = u.home.x + Math.cos(a) * r, wy = u.home.y + Math.sin(a) * r;
      if (Nav.okAt(wx, wy) && Nav.los(u.x, u.y, wx, wy, u.radius)) { u.state = 'amble'; u.wx = wx; u.wy = wy; u.timer = 6; }
      else u.wanderT = 1.5;
    }
  },
  /** Straight-line movement for animals; slides along obstacles, turns away from walls when fleeing. */
  steer(u, tx, ty, speed, flee) {
    let dx = tx - u.x, dy = ty - u.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-4) return;
    dx /= d; dy /= d;
    const step = Math.min(d, speed * DT);
    if (flee) {
      for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) {
        const c = Math.cos(turn), s = Math.sin(turn), ex = dx * c - dy * s, ey = dx * s + dy * c;
        if (Nav.okAt(u.x + ex * 0.6, u.y + ey * 0.6)) { dx = ex; dy = ey; break; }
      }
    }
    u.vx = dx * step; u.vy = dy * step; u.speedNow = speed;
    this.face(u, u.x + dx, u.y + dy);
    this.setAnim(u, 'walk');
  },
  animalHit(world, t, from) {
    if (t.type === 'deer') {
      const dx = t.x - from.x, dy = t.y - from.y, d = Math.hypot(dx, dy) || 1;
      t.state = 'flee'; t.timer = CONFIG.animals.deer.fleeSeconds;
      t.fleeX = t.x + (dx / d) * 30; t.fleeY = t.y + (dy / d) * 30;
    } else if (t.type === 'boar') {
      if (!t.attackers) t.attackers = [];
      if (!t.attackers.includes(from.id)) t.attackers.push(from.id);
      if (t.angry < 0) { t.angry = from.id; Game.sfx('grunt', t); }
      t.calmT = CONFIG.animals.boar.calmSeconds;
      if (!t.home) t.home = { x: t.x, y: t.y };
    }
  },
  nextAttacker(world, b) {
    if (!b.attackers) return -1;
    let best = -1, bestD = 8;
    for (const id of b.attackers) {
      const v = world.entities[id];
      if (!v || !v.alive) continue;
      const d = Math.hypot(v.x - b.x, v.y - b.y);
      if (d < bestD) { bestD = d; best = id; }
    }
    if (best >= 0) b.calmT = CONFIG.animals.boar.calmSeconds;
    return best;
  },
  /** A sheep belongs to whoever has a person close by; if only another player is near, it changes sides. */
  claimSheep(world) {
    const R = CONFIG.animals.sheep.claimRadius;
    for (const s of world.units) {
      if (s.type !== 'sheep' || !s.alive) continue;
      let mine = false, other = -1, otherD = Infinity;
      this.near(world, s.x, s.y, R, (v) => {
        if (v.animal || !v.alive || v.owner < 0 || v.d3) return;     // monsters and the ninja do not herd sheep
        if (v.owner === s.owner) mine = true;
        else { const d = Math.hypot(v.x - s.x, v.y - s.y); if (d < otherD) { otherD = d; other = v.owner; } }
      });
      if (mine || other < 0) continue;
      const was = s.owner;
      s.owner = other; s.order = null; s.state = 'idle'; s.path = null; s.home = { x: s.x, y: s.y };
      if (other === 0) { Game.sfx('bleat', s); if (was >= 0) Game.notify('You took a sheep from another player.'); }
      if (was === 0) { Game.dropFromSelection(s.id); Game.notify('A sheep of yours was taken.'); }
    }
  },
  /* ---------- keeping units apart ---------- */
  separate(world) {
    const units = world.units, N = world.map.N, sp = CONFIG.timing.spacing;
    for (let q = 0; q < units.length; q++) {
      const u = units[q];
      if (u.gone || u.dead || u.carcass || u.inside >= 0 || u.carried) continue;
      const mu = this.mobility(u);
      if (mu <= 0) continue;
      const ci = Math.floor(u.x), cj = Math.floor(u.y);
      for (let j = Math.max(0, cj - 1); j <= Math.min(N - 1, cj + 1); j++) for (let i = Math.max(0, ci - 1); i <= Math.min(N - 1, ci + 1); i++) {
        for (let r = this.head[j * N + i]; r >= 0; r = this.nextU[r]) {
          if (r === q) continue;
          const v = units[r];
          if (u.naval !== v.naval || v.carried) continue;
          let dx = u.x - v.x, dy = u.y - v.y;
          const minD = (u.radius + v.radius) * (u.animal || v.animal ? 1 : sp / 0.4);
          const d2 = dx * dx + dy * dy;
          if (d2 >= minD * minD) continue;
          let d = Math.sqrt(d2);
          if (d < 1e-4) { const a = hash2(u.id, v.id, 5) * TAU; dx = Math.cos(a); dy = Math.sin(a); d = 1; if (u.id < v.id) { dx = -dx; dy = -dy; } }
          const mv = this.mobility(v), share = mu / (mu + (mv || 0.05));
          const push = Math.min(0.045, (minD - Math.min(d, minD)) * 0.35 * share);
          u.ox += (dx / d) * push; u.oy += (dy / d) * push;
        }
      }
    }
  },
  /** How readily a unit steps aside: walkers a little, idlers more, workers hardly at all. */
  mobility(u) {
    if (u.state === 'work') return 0.15;
    if (u.state === 'strike') return 0.35;
    if (u.vx || u.vy) return 1;
    return u.animal ? 1.2 : 1.6;
  },
  integrate(world, u) {
    if (u.gone || u.dead || u.carcass || u.inside >= 0) return;
    let nx = u.x + u.vx + u.ox, ny = u.y + u.vy + u.oy;
    if (!Nav.okAt(nx, ny)) {
      if (Nav.okAt(nx, u.y)) ny = u.y;
      else if (Nav.okAt(u.x, ny)) nx = u.x;
      else { nx = u.x; ny = u.y; }
    }
    // keep clear of blocked tile edges
    const r = u.radius, N = Nav.N, ci = Math.floor(nx), cj = Math.floor(ny);
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      if ((i === ci && j === cj) || Nav.ok(i, j)) continue;
      const cx = clamp(nx, i, i + 1), cy = clamp(ny, j, j + 1), dx = nx - cx, dy = ny - cy, d = Math.hypot(dx, dy);
      if (d < r && d > 1e-5) { const k = (r - d) / d; const tx = nx + dx * k, ty = ny + dy * k; if (Nav.okAt(tx, ty)) { nx = tx; ny = ty; } }
    }
    if (!Nav.okAt(nx, ny)) { nx = u.x; ny = u.y; }
    if (!Nav.okAt(u.x, u.y)) {
      // pushed into something that just appeared: step out to the nearest open ground
      const n = Nav.nearest(u.x, u.y, -1, 4);
      if (n) { nx = n.x; ny = n.y; }
    }
    u.x = clamp(nx, 0.05, N - 0.05); u.y = clamp(ny, 0.05, N - 0.05);
  },
  /** A catapult stone or trebuchet boulder comes down: it hurts what is where it lands. */
  siegeLand(world, s, t) {
    const R = CONFIG.projectiles[s.kind].hitRadius, src = CONFIG.units[s.src.type], splash = src && src.splash ? src.splash : 0;
    let hitB = null;
    if (t && t.kind === KIND.BUILDING && !t.dead && rectDist(s.x, s.y, t.i, t.j, t.w, t.h) <= R * 0.7) hitB = t;
    if (!hitB) {
      // whatever building it lands on (an enemy's) takes the blow
      const N = world.map.N, k = clamp(Math.floor(s.y), 0, N - 1) * N + clamp(Math.floor(s.x), 0, N - 1), bi = world.map.blocker[k];
      const b = bi >= 0 ? world.entities[bi] : null;
      if (b && b.kind === KIND.BUILDING && !b.dead && Combat.enemies(s.src.owner, b.owner)) hitB = b;
    }
    if (hitB) this.damage(world, s.src, hitB, s.dmg, 'melee');
    if (s.kind === 'stone') {
      Sim.near(world, s.x, s.y, splash + 0.4, (v) => {
        if (!v.alive || v.inside >= 0 || !Combat.enemies(s.src.owner, v.owner)) return;
        const d = Math.hypot(v.x - s.x, v.y - s.y);
        this.damage(world, s.src, v, d <= 0.45 ? s.dmg : s.dmg * 0.5, 'melee');
      });
    }
    // dust where it landed
    const P = world.particles, h = world.map.heightAt(s.x, s.y), gx = (s.x - s.y) * 32, gy = (s.x + s.y) * 16 - h * 16;
    for (let q = 0; q < (s.kind === 'boulder' ? 9 : 6); q++) {
      const a = hash2(s.src.id, world.tick, q) * TAU, sp = 10 + 18 * hash2(world.tick, q, 5);
      P.spawn(gx + Math.cos(a) * 6, gy + Math.sin(a) * 3 - 4, Math.cos(a) * sp, Math.sin(a) * sp * 0.5 - 14, 1.2 + hash2(q, world.tick, 9), 14 + q * 1.5, 0);
    }
    Game.sfx(hitB ? 'siegeHit' : 'siegeThud', s);
  },
  updateShots(world) {
    for (const s of world.shots.list) {
      if (!s.on) { if (s.stuck > 0) s.stuck -= DT; continue; }
      const t = world.entities[s.target];
      if (s.homing && t && t.alive) { s.x = t.x; s.y = t.y; }
      s.t += DT;
      if (s.t < s.dur) continue;
      s.on = false;
      const R = CONFIG.projectiles[s.kind].hitRadius;
      if (s.kind === 'stone' || s.kind === 'boulder') { this.siegeLand(world, s, t); continue; }
      let hit = false;
      if (t && t.kind === KIND.BUILDING) hit = !t.dead && rectDist(s.x, s.y, t.i, t.j, t.w, t.h) <= 0.6;
      else if (t && t.alive) hit = s.homing || Math.hypot(t.x - s.x, t.y - s.y) <= R + t.radius;
      if (hit) { this.damage(world, s.src, t, s.dmg, 'pierce'); if (s.kind !== 'spear') Game.sfx('arrowHit', t); }
      else if (s.kind !== 'spear') {
        // a miss: it sticks in the ground where it came down
        s.stuck = CONFIG.projectiles.stuckSeconds;
        s.ang = Math.atan2(s.y - s.y0, s.x - s.x0);
        if (t && !t.animal) Game.sfx('arrowMiss', s);
      }
    }
  },
};

/* ------------------------------ orders ------------------------------ */
const Orders = {
  /** Sends a group to a point: one shared route, then a loose block of places around the point. */
  move(world, units, x, y) {
    if (!units.length) return;
    // ships go by water and walkers by land: a mixed group is sent as two groups
    const ships = units.filter((u) => u.naval);
    if (ships.length && ships.length < units.length) { this.move(world, units.filter((u) => !u.naval), x, y); this.move(world, ships, x, y); return; }
    const was = Nav.use(ships.length ? Nav.sea : Nav.land);
    try { this.moveOn(world, units, x, y); } finally { Nav.use(was); }
  },
  moveOn(world, units, x, y) {
    const comp = Nav.components(), N = Nav.N;
    let cx = 0, cy = 0;
    for (const u of units) { cx += u.x; cy += u.y; }
    cx /= units.length; cy /= units.length;
    let leader = units[0], ld = Infinity;
    for (const u of units) { const d = Math.hypot(u.x - cx, u.y - cy); if (d < ld) { ld = d; leader = u; } }
    const sk = Math.floor(leader.y) * N + Math.floor(leader.x), c0 = comp[sk] >= 0 ? comp[sk] : -1;
    let tx = x, ty = y;
    const tk = Math.floor(ty) * N + Math.floor(tx);
    if (!Nav.walk[tk] || (c0 >= 0 && comp[tk] !== c0)) { const n = Nav.nearest(tx, ty, c0, 40); if (n) { tx = n.x; ty = n.y; } }
    // soldiers march in formation (fighters in front, archers behind) at the pace of the slowest
    const soldiers = units.length > 1 && units.every((u) => isMilitaryType(u.type));
    const slots = soldiers ? this.formation(units, tx, ty, cx, cy, c0, units[0].formation || 'line')
      : this.slots(units.length, tx, ty, cx, cy, c0, units.reduce((m, u) => Math.max(m, u.radius), 0));
    const pace = soldiers ? units.reduce((m, u) => Math.min(m, u.speed), Infinity) : 0;
    const nMelee = soldiers ? units.filter((u) => !Combat.isRanged(u)).length : 0;
    // nearest free place for each unit, closest units first
    const order = units.slice().sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty));
    const taken = new Uint8Array(slots.length);
    const G = { leader, members: units };
    for (const u of order) {
      let best = -1, bd = Infinity;
      const rx = u.x - cx, ry = u.y - cy;
      const s0 = soldiers ? (Combat.isRanged(u) ? nMelee : 0) : 0, s1 = soldiers ? (Combat.isRanged(u) ? slots.length : nMelee) : slots.length;
      for (let s = s0; s < s1; s++) {
        if (taken[s]) continue;
        const d = Math.hypot(slots[s][0] - (tx + rx * 0.35), slots[s][1] - (ty + ry * 0.35));
        if (d < bd) { bd = d; best = s; }
      }
      if (best < 0) for (let s = 0; s < slots.length; s++) if (!taken[s]) { best = s; break; }
      if (best < 0) best = 0;
      taken[best] = 1;
      this.reset(u);
      u.order = { type: 'move', x: slots[best][0], y: slots[best][1] };
      if (soldiers && pace < u.speed) u.order.speed = pace;
      u.state = 'move';
      const goal = { kind: 'pt', x: slots[best][0], y: slots[best][1] };
      const sameComp = comp[Math.floor(u.y) * N + Math.floor(u.x)] === c0;
      Paths.request(u, goal, units.length > 1 && sameComp ? G : null);
    }
    // the leader is solved first so followers can share its route
    const qi = Paths.q.indexOf(leader);
    if (qi > 0) { Paths.q.splice(qi, 1); Paths.q.unshift(leader); }
  },
  slots(n, tx, ty, cx, cy, comp, rad) {
    const out = [[tx, ty]];
    if (n === 1) return out;
    const sp = Math.max(CONFIG.timing.spacing, rad * 2.4), C = Nav.components();
    let fx = tx - cx, fy = ty - cy;
    const fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;
    const rx = -fy, ry = fx;
    const cols = Math.ceil(Math.sqrt(n * 1.6));
    for (let ring = 0; out.length < n && ring < 30; ring++) {
      for (let row = 0; row <= ring && out.length < n; row++) for (let col = -ring; col <= ring && out.length < n; col++) {
        if (Math.max(row, Math.abs(col)) !== ring) continue;
        if (Math.abs(col) > cols) continue;
        const x = tx + rx * col * sp - fx * row * sp, y = ty + ry * col * sp - fy * row * sp;
        if (row === 0 && col === 0) continue;
        const k = Math.floor(y) * Nav.N + Math.floor(x);
        if (!Nav.okAt(x, y) || (comp >= 0 && C[k] !== comp)) continue;
        out.push([x, y]);
      }
    }
    while (out.length < n) out.push([tx, ty]);
    return out;
  },
  reset(u) {
    Paths.cancel(u);
    u.order = null; u.state = 'idle'; u.repaths = 0; u.striking = -1; u.unreachable = false;
  },
  gather(world, units, target) {
    const per = { tree: 2, gold: 3, stone: 3, berry: 2, fish: 2 }[target.type] || 99;
    const vills = units.filter((u) => u.type === 'villager' || (u.type === 'fishingBoat' && target.type === 'fish'));
    let k = 0;
    for (const u of vills) {
      this.reset(u);
      let t = target;
      if (target.kind !== KIND.UNIT && k++ >= per) {
        // a big group shares out the neighbouring trees or rocks of the same kind
        const alt = Sim.lessCrowdedFor(world, u, target, per);
        if (alt) t = alt;
      }
      u.order = { type: 'gather', target: t.id };
      u.last = { type: t.carcass ? 'carcass' : t.type, x: t.x, y: t.y };
      if (t.kind === KIND.UNIT && !t.carcass) u.job = 'hunt';
      else u.job = t.carcass ? 'butcher' : JOB_OF[t.type];
    }
  },
  hunt(world, units, target) {
    for (const u of units) { this.reset(u); u.order = { type: 'hunt', target: target.id }; }
  },
  drop(world, units, at = -1) {
    let n = 0;
    for (const u of units) {
      if ((u.type !== 'villager' && u.type !== 'fishingBoat') || u.carry <= 0) continue;
      const resume = u.order && u.order.type === 'gather' ? u.order : u.order && u.order.type === 'drop' ? u.order.resume : null;
      this.reset(u);
      u.order = { type: 'drop', resume, at };
      n++;
    }
    return n;
  },
  stop(world, units) { for (const u of units) { this.reset(u); Sim.idle(u); } },
};

/* ------------------------------ world helpers ------------------------------ */
Object.assign(World.prototype, {
  addUnit(type, owner, x, y, props = {}) {
    const A = CONFIG.animals[type], def = A || CONFIG.units[type];
    const speed = A ? def.speed : Stats.unitSpeed(this, owner, type), hp = A ? def.hp : Stats.unitHp(this, owner, type);
    const u = new Unit(Object.assign({ type, owner, animal: !!A, x, y, px: x, py: y, hp, maxHp: hp, speed, radius: def.radius || 0.25, naval: !A && !!def.naval }, props));
    if (def.carries) u.cargo = [];
    if (def.packSeconds) { u.packed = true; u.packT = 0; }
    u.id = this.entities.length;
    this.entities.push(u); this.units.push(u);
    if (!A && owner >= 0 && !def.noPop) this.players[owner].pop++;
    if (A) { u.home = { x, y }; u.wanderT = hash2(u.id, 3, 9) * 6; }
    if (!('at' in props)) u.at = hash2(u.id, 1, 2) * 3;
    return u;
  },
  /** Three villagers and a scout in front of every Town Hall. */
  spawnStartUnits() {
    const S = CONFIG.startUnits;
    this.players.forEach((pl, p) => {
      const th = this.entities[pl.townHall];
      if (!th || (p > 0 && this.setup.mode === 'ninja')) return;   // the monsters' side starts with no one
      const a = Math.PI / 4;      // in front of the Town Hall as seen on screen
      const spots = [[a - 0.42, 3.3], [a, 3.45], [a + 0.42, 3.3], [a + 1.1, 3.8], [a - 1.1, 3.8]];
      const scouts = this.setup.mode === 'ninja' ? 0 : S.scouts;
      for (let q = 0; q < S.villagers + scouts; q++) {
        const type = q < S.villagers ? 'villager' : 'scout', [ang, r] = spots[q % spots.length];
        let x = th.x + Math.cos(ang) * r, y = th.y + Math.sin(ang) * r;
        if (!Nav.okAt(x, y)) { const n = Nav.nearest(x, y, -1, 6); if (n) { x = n.x; y = n.y; } }
        const h = hash2((this.setup.seed >>> 0) % 9973, p * 7 + q, 41);
        const dir = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
        this.addUnit(type, p, x, y, { sex: q === 0 ? 0 : q === 1 ? 1 : h < 0.5 ? 0 : 1, look: Math.floor(h * 97) % 4, dir });
      }
      // in a Kill the King game, the King waits at the right-hand side of his Town Hall, where he can be seen
      if (this.setup.victory === 'king') {
        const ang = a - Math.PI / 2;
        let x = th.x + Math.cos(ang) * 3.7, y = th.y + Math.sin(ang) * 3.7;
        if (!Nav.okAt(x, y)) { const n = Nav.nearest(x, y, -1, 8); if (n) { x = n.x; y = n.y; } }
        const k = this.addUnit('king', p, x, y, { sex: 0, look: 2, dir: 1 });
        k.stance = 'defensive';
      }
    });
  },
  fellTree(t) {
    t.felled = true;
    Game.terrainChanged(t);
  },
  /** A resource ran out: trees leave a stump for a while, the rest vanish. */
  depleted(t) {
    t.amount = 0;
    if (t.kind === KIND.UNIT) { t.gone = true; Game.dropFromSelection(t.id); return; }
    const N = this.map.N;
    if (t.blocks) {
      for (let j = t.j; j < t.j + t.h; j++) for (let i = t.i; i < t.i + t.w; i++) {
        const k = j * N + i;
        if (this.map.blocker[k] === t.id) { this.map.blocker[k] = -1; Nav.refresh(k); }
      }
      t.blocks = false;
    }
    if (t.type === 'tree') { t.stumpT = CONFIG.timing.stumpSeconds * TPS; this.stumps.push(t); }
    else t.dead = true;
    Game.dropFromSelection(t.id);
    Game.terrainChanged(t);
  },
  /** Resources handed in at a drop-off: kept, and counted for the end of the game. */
  earn(owner, res, n) {
    const pl = this.players[owner];
    if (!pl || !(res in pl.res)) return;
    pl.res[res] += n;
    pl.stats.gathered[res] += n;
  },
  accepts(b, res) { const def = CONFIG.buildings[b.type]; return b.progress >= 1 && (b.type === 'townHall' || !!(def.dropoff && def.dropoff.includes(res))); },
  /** The nearest building that takes res; for a boat (who), only a Dock it can sail to. */
  dropoffFor(owner, res, x, y, who = null) {
    let best = null, bestD = Infinity;
    for (const b of this.buildings) {
      if (b.dead || b.owner !== owner || !this.accepts(b, res)) continue;
      if (who && who.naval && !Ships.dockReach(this, who, b)) continue;
      const d = rectDist(x, y, b.i, b.j, b.w, b.h);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  },
});
