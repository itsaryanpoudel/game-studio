/* ============================== FOG OF WAR ============================== */
/* Every player has a grid of what they can see right now (redone a few times a
   second from the sight of their people and buildings) and of what they have
   ever explored. Enemy buildings are remembered as they were last seen: one that
   falls out of sight still shows until you look at that ground again. The same
   rules hold for every player. */
const Fog = {
  on: false, w: null, N: 0, vis: [], exp: [], tileA: null, ver: 0,
  /** Gives a new world its sight grids; everything its players stand on is explored at once. */
  attach(world) {
    const N = (this.N = world.map.N), P = world.players.length;
    this.w = world;
    this.vis = []; this.exp = [];
    for (let p = 0; p < P; p++) { this.vis.push(new Uint8Array(N * N)); this.exp.push(new Uint8Array(N * N)); }
    // how much of the map everyone knows from the start: the same for every player, rivals too
    this.mode = (world.setup && world.setup.reveal) || 'hidden';
    if (this.mode !== 'hidden') for (const e of this.exp) e.fill(1);
    this.tileA = new Uint8Array(N * N).fill(255);
    for (const b of world.buildings) b.seen = 1 << b.owner;
    this.update(world);
  },
  sees(p, x, y) {
    const v = this.vis[p];
    if (!v) return true;
    const i = Math.floor(x), j = Math.floor(y);
    return i >= 0 && j >= 0 && i < this.N && j < this.N && v[j * this.N + i] > 0;
  },
  seesTile(p, k) { const v = this.vis[p]; return !v || v[k] > 0; },
  explored(p, k) { const e = this.exp[p]; return !e || e[k] > 0; },
  /** Has player p seen this building (their own always)? */
  seen(p, b) { return b.owner === p || ((b.seen >> p) & 1) === 1; },
  stamp(v, x, y, r) {
    const N = this.N, r2 = r * r;
    const j0 = Math.max(0, Math.floor(y - r)), j1 = Math.min(N - 1, Math.floor(y + r)), i0 = Math.max(0, Math.floor(x - r)), i1 = Math.min(N - 1, Math.floor(x + r));
    for (let j = j0; j <= j1; j++) {
      const dy = j + 0.5 - y, row = j * N;
      for (let i = i0; i <= i1; i++) { const dx = i + 0.5 - x; if (dx * dx + dy * dy <= r2) v[row + i] = 1; }
    }
  },
  stampRect(v, b, r) {
    const N = this.N;
    const j0 = Math.max(0, Math.floor(b.j - r)), j1 = Math.min(N - 1, Math.floor(b.j + b.h + r)), i0 = Math.max(0, Math.floor(b.i - r)), i1 = Math.min(N - 1, Math.floor(b.i + b.w + r));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (rectDist(i + 0.5, j + 0.5, b.i, b.j, b.w, b.h) <= r) v[j * N + i] = 1;
  },
  anyVisible(v, b) {
    const N = this.N;
    for (let j = b.j; j < b.j + b.h; j++) for (let i = b.i; i < b.i + b.w; i++) if (v[j * N + i]) return true;
    return false;
  },
  update(world) {
    if (world !== this.w) return;
    const N = this.N, P = this.vis.length;
    const all = this.mode === 'visible';
    // with everything in view nothing changes after the first time, which matters on the big quest world
    if (all && this.allDone === world) { for (const b of world.buildings) if (!b.dead) b.seen = (1 << P) - 1; return; }
    if (all) this.allDone = world;
    for (let p = 0; p < P; p++) this.vis[p].fill(all ? 1 : 0);
    if (!all) for (const u of world.units) {
      if (u.gone || u.dead || u.owner < 0 || u.inside >= 0 || u.state === 'dying' || u.carcass) continue;
      if (u.animal && u.type !== 'sheep') continue;
      this.stamp(this.vis[u.owner], u.x, u.y, u.animal ? 2 : Combat.sight(u));
    }
    if (!all) for (const b of world.buildings) if (!b.dead && b.owner >= 0) this.stampRect(this.vis[b.owner], b, Combat.sight(b));
    for (let p = 0; p < P; p++) { const v = this.vis[p], e = this.exp[p]; for (let k = 0; k < N * N; k++) e[k] |= v[k]; }
    // what each player knows of everyone else's buildings
    for (const b of world.buildings) {
      if (b.dead) continue;
      for (let p = 0; p < P; p++) if (p !== b.owner && !((b.seen >> p) & 1) && this.anyVisible(this.vis[p], b)) b.seen |= 1 << p;
    }
    for (let q = world.ghosts.length - 1; q >= 0; q--) {
      const g = world.ghosts[q];
      for (let p = 0; p < P; p++) if ((g.seen >> p) & 1 && this.anyVisible(this.vis[p], g)) g.seen &= ~(1 << p);
      if (!g.seen) world.ghosts.splice(q, 1);
    }
    // the shade over each tile for you: black where unexplored, dimmed where not seen now
    const v0 = this.vis[0], e0 = this.exp[0], A = this.tileA, dim = Math.round(255 * CONFIG.fog.exploredAlpha);
    for (let k = 0; k < N * N; k++) A[k] = v0[k] ? 0 : e0[k] ? dim : 255;
    this.ver++;
    if (this.on && world.selection.length) {
      for (const id of world.selection.slice()) {
        const e = world.entities[id];
        if (e && e.kind === KIND.UNIT && e.owner !== 0 && !this.sees(0, e.x, e.y)) Game.dropFromSelection(id);
      }
    }
  },
  /** A building is gone: players who knew it but cannot see it now keep a picture of it. */
  remember(world, b) {
    if (b.type === 'farm') return;
    let bits = 0;
    for (let p = 0; p < this.vis.length; p++) if (p !== b.owner && (b.seen >> p) & 1 && !this.anyVisible(this.vis[p], b)) bits |= 1 << p;
    if (!bits) return;
    world.ghosts.push({
      ghost: true, kind: KIND.BUILDING, id: -1, type: b.type, owner: b.owner, i: b.i, j: b.j, w: b.w, h: b.h, x: b.x, y: b.y,
      sx: b.sx, sy: b.sy, baseH: b.baseH, depth: b.depth, progress: b.progress, hp: b.hp, maxHp: b.maxHp, dead: false, seen: bits,
      amount: b.amount, maxAmount: b.maxAmount, grow: b.grow, batch: b.batch, dry: b.dry,
    });
  },
  /** Should player 0 be shown this map object on tile k? */
  shows(e, k) {
    if (!this.on) return true;
    if (e.kind === KIND.BUILDING) return e.ghost ? ((e.seen & 1) === 1) : this.seen(0, e);
    return this.exp[0][k] > 0;
  },
  /** Run-length packing of an explored grid for the save file. */
  pack(a) {
    const out = [];
    let cur = 0, n = 0;
    for (let k = 0; k < a.length; k++) { const v = a[k] ? 1 : 0; if (v === cur) n++; else { out.push(n); cur = v; n = 1; } }
    out.push(n);
    return out;
  },
  unpack(runs, a) {
    let k = 0, v = 0;
    for (const n of runs) { if (v) a.fill(1, k, Math.min(a.length, k + n)); k += n; v ^= 1; }
  },
};
