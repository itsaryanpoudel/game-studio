/* =============================== CAMERA ============================== */
/** World pixels: sx = (x - y) * 32, sy = (x + y) * 16 - elevation * 16. */
function isoProject(x, y, h) { return [(x - y) * 32, (x + y) * 16 - h * 16]; }

const View = { w: 1, h: 1, dpr: 1, dprCap: CONFIG.render.dprMax };

const Camera = {
  x: 0, y: 0, zoom: CONFIG.camera.zoomStart, vx: 0, vy: 0, N: 80,
  setMap(N) { this.N = N; this.vx = this.vy = 0; },
  toWorld(sx, sy) { return [(sx - View.w / 2) / this.zoom + this.x, (sy - View.h / 2) / this.zoom + this.y]; },
  toScreen(wx, wy) { return [(wx - this.x) * this.zoom + View.w / 2, (wy - this.y) * this.zoom + View.h / 2]; },
  /** Keeps the middle of the screen over the map. Returns true when it had to move the camera. */
  clamp() {
    const N = this.N;
    const tx = (this.y / 16 + this.x / 32) / 2, ty = (this.y / 16 - this.x / 32) / 2;
    const cx = clamp(tx, 0, N), cy = clamp(ty, 0, N);
    if (cx === tx && cy === ty) return false;
    this.x = (cx - cy) * 32; this.y = (cx + cy) * 16;
    return true;
  },
  centerOn(x, y, h = 0) { const p = isoProject(x, y, h); this.x = p[0]; this.y = p[1]; this.vx = this.vy = 0; this.clamp(); },
  zoomAround(sx, sy, z) {
    const w = this.toWorld(sx, sy);
    this.zoom = clamp(z, CONFIG.camera.zoomMin, CONFIG.camera.zoomMax);
    this.x = w[0] - (sx - View.w / 2) / this.zoom;
    this.y = w[1] - (sy - View.h / 2) / this.zoom;
    this.clamp();
  },
  /** Glide after a flick. dt in ms. */
  update(dt) {
    if (!this.vx && !this.vy) return;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const f = Math.pow(CONFIG.camera.friction, dt / 16.67);
    this.vx *= f; this.vy *= f;
    if (this.clamp() || Math.hypot(this.vx, this.vy) * this.zoom < CONFIG.camera.minSpeed) this.vx = this.vy = 0;
  },
};

/** Exact inverse of the projection including hills: the ground point under a world pixel.
    Walks along the screen column from the highest possible ground down, then refines. */
function pickGround(map, wx, wy) {
  const d = wx / 32, base = wy / 16, maxE = CONFIG.map.maxElevation;
  const f = (s) => s - map.heightAt((s + d) / 2, (s - d) / 2) - base;
  let hi = base + maxE + 0.01, prev = f(hi);
  for (let s = hi - 0.1; s >= base - 0.11; s -= 0.1) {
    const v = f(s);
    if (v <= 0 && prev >= 0) {
      let a = s, b = s + 0.1;
      for (let it = 0; it < 14; it++) { const m = (a + b) / 2; if (f(m) > 0) b = m; else a = m; }
      const sm = (a + b) / 2;
      return { x: (sm + d) / 2, y: (sm - d) / 2 };
    }
    prev = v;
  }
  return { x: (base + d) / 2, y: (base - d) / 2 };
}

/* ============================== ENTITIES ============================= */
const KIND = { TREE: 1, GOLD: 2, STONE: 3, BERRY: 4, FISH: 5, BUILDING: 10, UNIT: 20, QUEST: 30 };
const RES_KIND = { tree: KIND.TREE, gold: KIND.GOLD, stone: KIND.STONE, berry: KIND.BERRY, fish: KIND.FISH };

class Entity {
  constructor(props) {
    Object.assign(this, {
      id: -1, kind: 0, type: '', i: 0, j: 0, w: 1, h: 1, x: 0, y: 0, owner: -1,
      variant: 0, amount: 0, maxAmount: 0, hp: 0, maxHp: 0, dead: false,
      sx: 0, sy: 0, depth: 0, blocks: true,
    }, props);
  }
}

class World {
  constructor(setup, map, objects) {
    this.setup = setup;
    this.map = map;
    this.entities = [];
    this.tick = 0;
    this.selection = [];
    this.players = [];
    this.emitters = [];
    this.particles = new ParticlePool(640);
    this.units = []; this.buildings = []; this.stumps = []; this.rubble = []; this.ghosts = [];
    this.farmAt = new Int32Array(map.N * map.N).fill(-1);   // the farm on each tile (farms can be walked on, so they don't block)
    this.shots = new ShotPool(160);
    const N = map.N;
    const chosen = CONFIG.players.colors.find((c) => c.id === setup.colorId) || CONFIG.players.colors[0];
    const others = CONFIG.players.colors.filter((c) => c !== chosen);
    const res = CONFIG.startResources[setup.startRes] || CONFIG.startResources.standard;
    const facs = factionsFor(setup, map.starts.length);
    map.starts.forEach((s, p) => {
      this.players.push({
        id: p, human: p === 0, name: p === 0 ? 'You' : CONFIG.players.rivalNames[(p - 1 + (setup.seed % 3)) % CONFIG.players.rivalNames.length],
        color: p === 0 ? chosen : others[(p - 1) % others.length], faction: facs[p],
        res: { food: res.food, wood: res.wood, gold: res.gold, stone: res.stone },
        age: 1, start: { x: s.x, y: s.y }, townHall: -1, pop: 0, housing: 0, autoReseed: true,
        kills: 0, losses: 0, lostBuildings: 0, armies: Array.from({ length: CONFIG.armies }, () => []), defeated: false, defeatedAt: -1,
        // for the end of the game: what was gathered, trained, built and razed
        stats: { gathered: { food: 0, wood: 0, gold: 0, stone: 0 }, villagers: 0, trained: 0, built: 0, razed: 0, peakPop: 0, converted: 0 },
        prices: { food: 100, wood: 100, stone: 100 },
        done: {}, researching: {}, promoted: {}, ageT: 0,
        mods: { vSpeed: 1, carry: 0, gather: { wood: 1, gold: 1, stone: 1, farm: 1 }, farmFood: 0, melee: 0, ranged: 0, armor: [0, 0], bHp: 1, bArmor: 0, wallHp: 1, towerRange: 0, siegeAcc: 1, siegeRange: 0 },
      });
      // what its buildings look like: the team colour with the house's roofs and banners
      const pl = this.players[p];
      pl.style = Object.assign({}, pl.color, { id: `${pl.color.id}|${pl.faction}`, colorId: pl.color.id, fac: pl.faction });
    });
    const animals = [], ninja = setup.mode === 'ninja';
    for (const o of objects) {
      // in Ninja Survival only your own village stands; the other start yards are left empty
      if (o.type === 'townHall') { if (!ninja || o.owner === 0) this.addBuilding('townHall', o.i, o.j, o.owner); }
      else if (o.type === 'building') this.addBuilding(o.b, o.i, o.j, 0);           // the villages of Ninja Quest
      else if (o.type === 'shrine') this.register(new Entity({ kind: KIND.QUEST, type: 'shrine', i: o.i, j: o.j, x: o.i + 0.5, y: o.j + 0.5, shrine: o.id }));
      else if (o.type === 'qobj') this.register(new Entity({ kind: KIND.QUEST, type: o.t, i: o.i, j: o.j, w: 1, h: 1, x: o.i + 0.5, y: o.j + 0.5, qid: o.id, q: o.q, blocks: o.blocks }));
      else if (CONFIG.animals[o.type]) animals.push(o);
      else this.addResource(o.type, o.i, o.j, o.v);
    }
    this.N = N;
    this.staticCount = this.entities.length;
    Nav.init(map);
    for (const a of animals) this.addUnit(a.type, -1, a.x, a.y, { variant: a.v, dir: a.v });
    this.spawnStartUnits();
    if (ninja && setup.quest) Quest.setup(this);
    else if (ninja) Ninja.setup(this);
    Fog.attach(this);
    // rival stewards run only in a game being played (not behind the main menu)
    this.aiOn = false;
    AI.init(this);
    Victory.init(this);
  }
  register(e) {
    e.id = this.entities.length;
    this.entities.push(e);
    const map = this.map, N = map.N;
    if (e.blocks) for (let j = e.j; j < e.j + e.h; j++) for (let i = e.i; i < e.i + e.w; i++) map.blocker[j * N + i] = e.id;
    const ai = clamp(Math.floor(e.x), 0, N - 1), aj = clamp(Math.floor(e.y), 0, N - 1);
    map.anchor[aj * N + ai] = e.id;
    const p = isoProject(e.x, e.y, map.heightAt(e.x, e.y));
    e.sx = p[0]; e.sy = p[1]; e.depth = e.x + e.y;
    return e;
  }
  addResource(type, i, j, v) {
    const amount = CONFIG.resources[type][type === 'tree' ? 'wood' : type === 'gold' ? 'gold' : type === 'stone' ? 'stone' : 'food'];
    const jx = type === 'tree' ? (hash2(i, j, 21) - 0.5) * 0.3 : 0, jy = type === 'tree' ? (hash2(i, j, 22) - 0.5) * 0.3 : 0;
    return this.register(new Entity({
      kind: RES_KIND[type], type, i, j, x: i + 0.5 + jx, y: j + 0.5 + jy, variant: v | 0,
      amount, maxAmount: amount, blocks: type !== 'fish',
    }));
  }
  /** A building or a foundation (progress 0). Foundations block the ground at once; farms never do. */
  addBuilding(type, i, j, owner, opts = {}) {
    const def = CONFIG.buildings[type];
    const [w, h] = def.size;
    const progress = opts.progress === undefined ? 1 : opts.progress;
    const hp = this.players[owner] ? Stats.buildingHp(this, owner, type) : def.hp;
    const e = new Entity({
      kind: KIND.BUILDING, type, i, j, w, h, x: i + w / 2, y: j + h / 2, owner, maxHp: hp,
      hp: progress >= 1 ? hp : Math.max(1, Math.round(hp * progress)), blocks: !def.walkable,
      progress, workers: 0, queue: [], trainT: 0, rally: null, blockedMsg: 0,
      garrison: [], cool: 0, repairers: 0, seen: 0, hurtAt: -1e9, debt: null, locked: false, wallLook: 0,
    });
    if (type === 'farm') { const food = this.players[owner] ? Stats.farmFood(this, owner) : def.food; Object.assign(e, { amount: food, maxAmount: food, grow: 0, batch: 0, dry: false, farmer: -1, tended: false }); }
    this.register(e);
    // stand on the lowest corner of the footprint, so the base never floats on a slope
    e.baseH = this.footprintLow(i, j, w, h);
    const p = isoProject(e.x, e.y, e.baseH);
    e.sx = p[0]; e.sy = p[1];
    this.buildings.push(e);
    if (type === 'farm') { const N = this.map.N; for (let b = j; b < j + h; b++) for (let a = i; a < i + w; a++) this.farmAt[b * N + a] = e.id; }
    if (progress >= 1) this.finishBuilding(e);
    return e;
  }
  footprintLow(i, j, w, h) {
    const map = this.map, V = map.N + 1;
    let lo = 99;
    for (let b = j; b <= j + h; b++) for (let a = i; a <= i + w; a++) lo = Math.min(lo, map.hv[b * V + a]);
    return lo;
  }
  /** A building is ready: it gives housing, takes drop-offs, and smokes from its chimney. */
  finishBuilding(e) {
    const def = CONFIG.buildings[e.type], pl = this.players[e.owner];
    e.progress = 1;
    if (e.type === 'townHall' && pl.townHall < 0) pl.townHall = e.id;
    pl.housing += def.housing || 0;
    const ch = e.type === 'townHall' ? Art.townHallInfo.chimney : e.type === 'house' || e.type === 'blacksmith' ? BuildArt.get(e.type, pl.style).chimney : null;
    if (ch) this.emitters.push({ x: e.sx + ch[0], y: e.sy + ch[1], acc: hash2(e.i, e.j, 1), rate: e.type === 'townHall' ? 6 : e.type === 'blacksmith' ? 4 : 2.2, owner: e.owner, bid: e.id });
  }
  popCap(p) { return Math.min(this.players[p].housing, this.setup.popLimit); }
}

/** Reused smoke particles, so nothing is allocated while playing. */
class ParticlePool {
  constructor(n) {
    this.n = n; this.x = new Float32Array(n); this.y = new Float32Array(n); this.vx = new Float32Array(n); this.vy = new Float32Array(n);
    this.life = new Float32Array(n); this.max = new Float32Array(n); this.size = new Float32Array(n); this.dark = new Uint8Array(n); this.next = 0;
  }
  /** dark: 1 = black smoke from a fire, 2 = a spark from a blow on armour, 3 = a fleck of dust. */
  spawn(x, y, vx, vy, life, size, dark = 0) {
    const k = this.next; this.next = (this.next + 1) % this.n;
    this.x[k] = x; this.y[k] = y; this.vx[k] = vx; this.vy[k] = vy; this.life[k] = life; this.max[k] = life; this.size[k] = size; this.dark[k] = dark;
  }
  update(dt) {
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) continue;
      this.life[k] -= dt;
      this.x[k] += this.vx[k] * dt; this.y[k] += this.vy[k] * dt;
      if (this.dark[k] >= 2) { this.vy[k] += 150 * dt; continue; }   // sparks and flecks fall
      this.vx[k] += 3.5 * dt;          // a light breeze to the east
      this.vy[k] *= 1 - 0.25 * dt;
    }
  }
}

/* ============================ PATHFINDING ============================ */
class MinHeap {
  constructor(cap = 1024) { this.k = new Float64Array(cap); this.v = new Int32Array(cap); this.n = 0; }
  clear() { this.n = 0; }
  push(key, val) {
    if (this.n === this.k.length) {
      const k2 = new Float64Array(this.n * 2), v2 = new Int32Array(this.n * 2);
      k2.set(this.k); v2.set(this.v); this.k = k2; this.v = v2;
    }
    let i = this.n++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.k[p] <= key) break;
      this.k[i] = this.k[p]; this.v[i] = this.v[p]; i = p;
    }
    this.k[i] = key; this.v[i] = val;
  }
  pop() {
    const top = this.v[0], n = --this.n;
    if (n > 0) {
      const key = this.k[n], val = this.v[n];
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && this.k[c + 1] < this.k[c]) c++;
        if (this.k[c] >= key) break;
        this.k[i] = this.k[c]; this.v[i] = this.v[c]; i = c;
      }
      this.k[i] = key; this.v[i] = val;
    }
    return top;
  }
}

const Pathfinding = {
  N: 0, g: null, from: null, stamp: null, closed: null, gen: 0, heap: new MinHeap(4096),
  ensure(N) {
    if (this.N === N) return;
    this.N = N;
    this.g = new Float32Array(N * N); this.from = new Int32Array(N * N);
    this.stamp = new Uint32Array(N * N); this.closed = new Uint32Array(N * N); this.gen = 0;
  },
  /** A* on the tile grid with 8 directions and no corner cutting.
      cost(k) is the price of entering tile k (Infinity = blocked).
      Returns the tile path from start to goal; if the goal can't be reached it returns
      the path to the closest reachable tile. maxNodes caps the work done per call. */
  search(N, start, goal, cost, maxNodes = Infinity, isGoal = null) {
    this.ensure(N);
    const gen = ++this.gen, heap = this.heap, g = this.g, from = this.from, stamp = this.stamp, closed = this.closed;
    const gi = goal % N, gj = (goal / N) | 0, SQ2 = Math.SQRT2;
    const hfn = (k) => { const dx = Math.abs(k % N - gi), dy = Math.abs(((k / N) | 0) - gj); return dx + dy + (SQ2 - 2) * Math.min(dx, dy); };
    heap.clear();
    g[start] = 0; from[start] = -1; stamp[start] = gen;
    heap.push(hfn(start), start);
    let best = start, bestH = hfn(start), expanded = 0;
    this.found = false;
    while (heap.n > 0) {
      const k = heap.pop();
      if (closed[k] === gen) continue;
      closed[k] = gen;
      if (k === goal || (isGoal && isGoal(k))) { best = k; this.found = true; break; }
      const hk = hfn(k);
      if (hk < bestH) { bestH = hk; best = k; }
      if (++expanded > maxNodes) break;
      const i = k % N, j = (k / N) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
        const nk = nj * N + ni;
        if (closed[nk] === gen) continue;
        const c = cost(nk);
        if (c === Infinity) continue;
        if (di && dj && (cost(j * N + ni) === Infinity || cost(nj * N + i) === Infinity)) continue;
        const ng = g[k] + c * (di && dj ? SQ2 : 1);
        if (stamp[nk] === gen && ng >= g[nk]) continue;
        stamp[nk] = gen; g[nk] = ng; from[nk] = k;
        heap.push(ng + hfn(nk), nk);
      }
    }
    this.expanded = expanded;
    const path = [];
    for (let k = best; k !== -1; k = from[k]) { path.push(k); if (path.length > N * N) break; }
    path.reverse();
    return path.length ? path : null;
  },
};
