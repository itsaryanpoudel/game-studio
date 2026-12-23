/* ================================ SHIPS ================================ */
/* Ships sail on the water layer (see Nav), so routes, movement and fighting are the same code
   as for people. Fishing boats use the villagers' gathering code. This part has what only ships do:
   finding a Dock they can sail to, the shore spots where a transport takes people on board or lands
   them, and what happens to those on board when a transport sinks. */
const Ships = {
  isTransport(u) { const d = u && u.kind === KIND.UNIT ? CONFIG.units[u.type] : null; return !!(d && d.carries); },
  room(s) { return CONFIG.units[s.type].carries - s.cargo.length; },
  /** The tile a unit stands on. */
  tileOf(u) { const N = Nav.N; return clamp(Math.floor(u.y), 0, N - 1) * N + clamp(Math.floor(u.x), 0, N - 1); },
  /** The connected stretch of water (or land) a unit is in: -1 if none is close. */
  patch(L, x, y) {
    const was = Nav.use(L);
    try {
      const C = Nav.components(), N = Nav.N, k = clamp(Math.floor(y), 0, N - 1) * N + clamp(Math.floor(x), 0, N - 1);
      if (C[k] >= 0) return C[k];
      const n = Nav.nearest(x, y, -1, 3);
      return n ? C[n.k] : -1;
    } finally { Nav.use(was); }
  },
  /** Can boat u sail up beside building b (a Dock)? */
  dockReach(world, u, b) {
    const c0 = this.patch(Nav.sea, u.x, u.y);
    if (c0 < 0) return false;
    const was = Nav.use(Nav.sea), C = Nav.components(), N = Nav.N;
    Nav.use(was);
    for (let j = b.j - 1; j <= b.j + b.h; j++) for (let i = b.i - 1; i <= b.i + b.w; i++) {
      if (world.map.inside(i, j) && C[j * N + i] === c0) return true;
    }
    return false;
  },
  /** A water tile of stretch sc right beside dry ground (of land patch lc, or any), nearest to (x, y).
      Returns { x, y, lx, ly }: where the ship stops and the ground its people step onto. */
  shoreSpot(world, x, y, sc, lc = -1, maxR = CONFIG.naval.shoreSearch) {
    const map = world.map, N = map.N, ter = map.terrain;
    let was = Nav.use(Nav.sea); const S = Nav.components(); Nav.use(Nav.land); const L = Nav.components(); Nav.use(was);
    const sw = Nav.sea.walk, lw = Nav.land.walk, ci = Math.floor(x), cj = Math.floor(y);
    let best = null, bestD = Infinity;
    for (let r = 0; r <= maxR; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = ci + di, j = cj + dj;
        if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) continue;
        const k = j * N + i;
        if (!sw[k] || (sc >= 0 && S[k] !== sc)) continue;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
          const nk = (j + b) * N + i + a;
          if ((!a && !b) || ter[nk] <= T.SHALLOW || !lw[nk] || (lc >= 0 && L[nk] !== lc)) continue;
          const d = (i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2;
          if (d < bestD) { bestD = d; best = { x: i + 0.5, y: j + 0.5, lx: i + a + 0.5, ly: j + b + 0.5 }; }
        }
      }
      if (best && (r - 1) * (r - 1) > bestD) break;
    }
    return best;
  },
  /** The best place for a Dock near (x, y): the closest spot that passes the Dock rules, or null. */
  dockSpot(world, owner, x, y, maxR = 24) {
    const ci = Math.floor(x), cj = Math.floor(y), N = world.map.N, ter = world.map.terrain;
    for (let r = 2; r <= maxR; r++) {
      let best = null, bestD = Infinity;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = ci + di - 1, j = cj + dj - 1;
        if (i < 1 || j < 1 || i > N - 4 || j > N - 4 || ter[(j + 1) * N + i + 1] > T.SHALLOW) continue;
        if (Build.check(world, 'dock', i, j, null, owner)) continue;
        const d = Math.hypot(di, dj);
        if (d < bestD) { bestD = d; best = { i, j }; }
      }
      if (best) return best;
    }
    return null;
  },
  /** People were told to board: the ship comes to the shore nearest to them. */
  callToShore(world, s, people) {
    let cx = 0, cy = 0;
    for (const u of people) { cx += u.x; cy += u.y; }
    cx /= people.length; cy /= people.length;
    const sc = this.patch(Nav.sea, s.x, s.y), lc = this.patch(Nav.land, people[0].x, people[0].y);
    const spot = this.shoreSpot(world, cx, cy, sc, lc);
    if (!spot) { if (s.owner === 0) Game.notify('The ship cannot reach the shore near them.'); return false; }
    // already lying close to where they are: stay put and let them walk over
    if (Math.hypot(s.x - spot.x, s.y - spot.y) < 1.2) return true;
    Orders.move(world, [s], spot.x, spot.y);
    if (s.order) s.order.pickup = true;
    return true;
  },
  enter(world, u, s) {
    Paths.cancel(u);
    u.inside = s.id; u.order = null; u.state = 'inside'; u.vx = u.vy = 0; u.striking = -1; u.x = u.px = s.x; u.y = u.py = s.y;
    s.cargo.push(u.id);
    Game.dropFromSelection(u.id);
    if (u.owner === 0) Game.sfx('board', s);
  },
  /** Everyone aboard steps onto the dry ground beside the ship, then walks on to (tx, ty) if given.
      Returns how many came ashore (0: no ground close enough). */
  land(world, s, tx, ty) {
    const was = Nav.use(Nav.land);
    try {
      const map = world.map, N = map.N, R = CONFIG.naval.landReach + s.radius;
      let spot = null, bestD = Infinity;
      for (let j = Math.floor(s.y - R); j <= Math.floor(s.y + R); j++) for (let i = Math.floor(s.x - R); i <= Math.floor(s.x + R); i++) {
        if (!map.inside(i, j)) continue;
        const k = j * N + i;
        if (!Nav.walk[k] || map.terrain[k] <= T.SHALLOW) continue;
        const d = (i + 0.5 - s.x) ** 2 + (j + 0.5 - s.y) ** 2;
        if (d <= R * R && d < bestD) { bestD = d; spot = { k, x: i + 0.5, y: j + 0.5 }; }
      }
      if (!spot) return 0;
      const C = Nav.components(), comp = C[spot.k], out = [];
      s.cargo.forEach((id, q) => {
        const u = world.entities[id];
        if (!u || u.gone || u.inside !== s.id) return;
        const a = q * 2.4, rr = q ? 0.3 + 0.2 * Math.sqrt(q) : 0;
        let x = spot.x + Math.cos(a) * rr, y = spot.y + Math.sin(a) * rr;
        const k = clamp(Math.floor(y), 0, N - 1) * N + clamp(Math.floor(x), 0, N - 1);
        if (!Nav.okAt(x, y) || C[k] !== comp) { x = spot.x; y = spot.y; }
        u.inside = -1; u.state = 'idle'; u.order = null; u.x = u.px = x; u.y = u.py = y; u.anim = 'idle'; u.at = 0;
        u.dir = ((Math.round(Math.atan2(y - s.y, x - s.x) / (Math.PI / 4)) % 8) + 8) % 8;
        out.push(u);
      });
      s.cargo.length = 0;
      if (out.length && tx != null && Math.hypot(tx - spot.x, ty - spot.y) > 1.5) Orders.move(world, out, tx, ty);
      if (s.owner === 0 && out.length) Game.sfx('unload', s);
      return out.length;
    } finally { Nav.use(was); }
  },
  /** A transport went down: those on board go down with it. */
  drown(world, s) {
    const n = s.cargo.length;
    for (const id of s.cargo) {
      const u = world.entities[id];
      if (!u || u.gone) continue;
      u.inside = -1; u.x = s.x; u.y = s.y;
      Sim.kill(world, u);
      u.gone = true;
    }
    s.cargo.length = 0;
    if (s.owner === 0 && n) Game.notify(`A Transport Ship sank with ${n} ${n === 1 ? 'person' : 'people'} on board.`);
  },
  /** Each tick: those on board ride along (their place matters when they land or are saved). */
  step(world) {
    for (const s of world.units) {
      if (!s.cargo || !s.cargo.length || s.gone) continue;
      for (const id of s.cargo) { const u = world.entities[id]; if (u && u.inside === s.id) { u.x = u.px = s.x; u.y = u.py = s.y; } }
    }
  },
};

Object.assign(Sim, {
  /** Walking to the water's edge beside a transport, then stepping aboard. */
  doBoard(world, u) {
    const o = u.order, s = world.entities[o.target];
    if (!s || s.gone || !s.alive || s.owner !== u.owner || !Ships.isTransport(s)) { u.order = null; this.idle(u); return; }
    if (Ships.room(s) <= 0) { if (u.owner === 0) Game.notify(`The ${CONFIG.units[s.type].name} is full.`); u.order = null; this.idle(u); return; }
    const reach = CONFIG.naval.boardReach + s.radius;
    if (Math.hypot(s.x - u.x, s.y - u.y) <= reach) { Ships.enter(world, u, s); return; }
    const g = u.goal, moved = g && Math.hypot(g.x - s.x, g.y - s.y) > 1.2;
    if (u.state === 'toShip' && (u.path || u.waiting) && !moved) {
      const r = this.follow(world, u);
      if (r === 'done' || r === 'stuck') { u.path = null; u.waitT = 1; this.setAnim(u, 'idle'); }
      return;
    }
    // waiting on the shore for the ship: look again now and then, or as soon as it has moved
    if (u.state === 'toShip' && !moved && (u.waitT -= DT) > 0) { this.setAnim(u, 'idle'); return; }
    u.state = 'toShip'; u.waitT = 1;
    Paths.request(u, { kind: 'near', x: s.x, y: s.y, r: reach - 0.3 });
  },
  /** A transport sailing to the shore to land its people. */
  doUnload(world, s) {
    const o = s.order;
    if (!s.cargo.length) { s.order = null; this.idle(s); return; }
    if (Math.hypot(s.x - o.x, s.y - o.y) > 0.8) {
      const r = this.follow(world, s);
      if (r !== 'done' && r !== 'stuck') return;
    }
    const n = Ships.land(world, s, o.tx, o.ty);
    if (!n && s.owner === 0) Game.notify('The ship could not get close enough to the shore to land.');
    s.order = null; s.path = null; this.idle(s);
  },
});

Object.assign(Orders, {
  /** These people go aboard the transport; it comes to the shore near them. Returns how many. */
  board(world, units, s) {
    const people = units.filter((u) => !u.naval && !u.animal && u.alive && u.inside < 0 && u.owner === s.owner);
    if (!people.length) return 0;
    for (const u of people) { this.reset(u); u.order = { type: 'board', target: s.id }; u.state = 'idle'; }
    Ships.callToShore(world, s, people);
    return people.length;
  },
  /** Transports sail to the shore nearest (x, y) and land everyone there (x == null: the shore nearest the ship). */
  unload(world, ships, x = null, y = null) {
    let n = 0;
    for (const s of ships) {
      if (!Ships.isTransport(s) || !s.alive || !s.cargo.length) continue;
      const sc = Ships.patch(Nav.sea, s.x, s.y), spot = Ships.shoreSpot(world, x == null ? s.x : x, y == null ? s.y : y, sc, -1);
      if (!spot) { if (s.owner === 0) Game.notify('There is no shore this ship can sail to there.'); continue; }
      this.reset(s);
      s.order = { type: 'unload', x: spot.x, y: spot.y, tx: x, ty: y };
      s.state = 'move';
      Paths.request(s, { kind: 'pt', x: spot.x, y: spot.y });
      n++;
    }
    return n;
  },
});
