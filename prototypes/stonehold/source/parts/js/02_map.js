/* ================================ MAP ================================ */
const T = { DEEP: 0, SHALLOW: 1, SAND: 2, DIRT: 3, GRASS: 4, MEADOW: 5, DRYGRASS: 6, FOREST: 7, FARM: 8,
  // the far lands of Ninja Quest
  BOG: 9, MUD: 10, REDSAND: 11, REDROCK: 12, SNOW: 13, ICE: 14, ASH: 15, DUSK: 16 };
const T_COUNT = 17;
const TERRAIN = [
  { name: 'Deep water', water: true, walk: false },
  { name: 'Shallow water', water: true, walk: true },
  { name: 'Sand', water: false, walk: true },
  { name: 'Dirt', water: false, walk: true },
  { name: 'Grass', water: false, walk: true },
  { name: 'Meadow', water: false, walk: true },
  { name: 'Dry grass', water: false, walk: true },
  { name: 'Forest floor', water: false, walk: true },
  { name: 'Farmland', water: false, walk: true },
];
const DECOR = { FLOWER_Y: 0, FLOWER_W: 1, FLOWER_P: 2, TUFT: 3, ROCK: 4, MUSHROOM: 5, FERN: 6, REEDS: 7, LILY: 8, PEBBLES: 9, LOG: 10 };
const DECOR_COUNT = 11;
const SPECIES = { OAK: 0, PINE: 1, BIRCH: 2, SNOWPINE: 3, DEAD: 4, WILLOW: 5, ASHEN: 6 };

class GameMap {
  constructor(N) {
    this.N = N;
    const NN = N * N, V = N + 1;
    this.terrain = new Uint8Array(NN);
    this.hv = new Uint8Array(V * V);          // vertex (tile corner) heights 0..3
    this.light = new Float32Array(V * V);     // sun shading per vertex
    this.uniform = new Uint8Array(NN);        // 1 = tile and all neighbours share terrain
    this.blocker = new Int32Array(NN).fill(-1); // entity that blocks the tile
    this.anchor = new Int32Array(NN).fill(-1);  // entity drawn from this tile
    this.waterId = new Int16Array(NN).fill(-1);
    this.flowX = new Float32Array(NN);
    this.flowY = new Float32Array(NN);
    this.ford = new Uint8Array(NN);
    this.decorStart = new Int32Array(NN + 1);
    this.decorX = new Float32Array(0); this.decorY = new Float32Array(0);
    this.decorKind = new Uint8Array(0); this.decorVar = new Uint8Array(0);
    this.starts = [];
    this.bodies = [];
    this.stats = {};
  }
  idx(i, j) { return j * this.N + i; }
  inside(i, j) { return i >= 0 && j >= 0 && i < this.N && j < this.N; }
  /** Ground height (in elevation levels) at a continuous tile position. */
  heightAt(x, y) {
    const N = this.N;
    if (x < 0) x = 0; else if (x > N) x = N;
    if (y < 0) y = 0; else if (y > N) y = N;
    let i = Math.floor(x), j = Math.floor(y);
    if (i >= N) i = N - 1;
    if (j >= N) j = N - 1;
    const fx = x - i, fy = y - j, V = N + 1, k = j * V + i;
    const hN = this.hv[k], hE = this.hv[k + 1], hW = this.hv[k + V], hS = this.hv[k + V + 1];
    if (fx + fy <= 1) return hN + (hE - hN) * fx + (hW - hN) * fy;
    return hS + (hW - hS) * (1 - fx) + (hE - hS) * (1 - fy);
  }
  /** Whole-number elevation of a tile, used for the high-ground bonus. */
  tileElevation(i, j) {
    const V = this.N + 1, k = j * V + i;
    return Math.round((this.hv[k] + this.hv[k + 1] + this.hv[k + V] + this.hv[k + V + 1]) / 4);
  }
  isWater(i, j) { return this.terrain[j * this.N + i] <= T.SHALLOW; }
  isLandWalkable(i, j) {
    if (!this.inside(i, j)) return false;
    const k = j * this.N + i;
    return this.terrain[k] !== T.DEEP && this.blocker[k] < 0;
  }
}

function placeStarts(N, P, rng) {
  const c = N / 2, R = N * CONFIG.map.startRadius, a0 = rng.next() * TAU, out = [];
  for (let p = 0; p < P; p++) {
    const a = a0 + (p * TAU) / P + (P > 2 ? rng.range(-0.12, 0.12) : 0);
    const r = R * rng.range(0.95, 1.03);
    out.push({ x: Math.round(c + Math.cos(a) * r), y: Math.round(c + Math.sin(a) * r), angle: a });
  }
  return out;
}

function smoothPolyline(pts, radius) {
  const out = pts.map((p) => [p[0], p[1]]);
  for (let s = 1; s < pts.length - 1; s++) {
    let sx = 0, sy = 0, n = 0;
    for (let q = Math.max(0, s - radius); q <= Math.min(pts.length - 1, s + radius); q++) { sx += pts[q][0]; sy += pts[q][1]; n++; }
    out[s][0] = sx / n; out[s][1] = sy / n;
  }
  return out;
}

function carveRiver(map, wat, rng, noise, starts, r) {
  const N = map.N, cfg = CONFIG.map.river;
  let phi = starts.length === 2 ? starts[0].angle + Math.PI / 2 : rng.next() * Math.PI;
  phi += rng.range(-0.3, 0.3) + r * 1.25;
  const dx = Math.cos(phi), dy = Math.sin(phi), px = -dy, py = dx;
  const shift = r ? rng.range(-0.16, 0.16) * N : rng.range(-0.05, 0.05) * N;
  const cx = N / 2 + px * shift, cy = N / 2 + py * shift;
  const L = N * 0.8, step = 0.5, n = Math.ceil((2 * L) / step);
  const off = rng.next() * 1000, amp = N * cfg.meander;
  let pts = [];
  for (let s = 0; s <= n; s++) {
    const t = s / n, along = -L + 2 * L * t;
    const m = (fbm(noise, t * 3.2 + off, r * 7.7 + 0.5, 3) - 0.5) * 3.2 * amp;
    pts.push([cx + dx * along + px * m, cy + dy * along + py * m]);
  }
  const push = () => {
    for (const p of pts) for (const s of starts) {
      const ex = p[0] - s.x, ey = p[1] - s.y, d = Math.hypot(ex, ey);
      if (d < cfg.avoidStart) { const k = cfg.avoidStart / (d || 0.01); p[0] = s.x + ex * k; p[1] = s.y + ey * k; }
    }
  };
  for (let it = 0; it < 6; it++) { push(); pts = smoothPolyline(pts, 3); }
  push();
  const widths = pts.map((p, s) => lerp(cfg.minWidth, cfg.maxWidth, clamp((fbm(noise, s * 0.025 + off * 2, 3.3 + r, 2) - 0.32) / 0.36, 0, 1)));

  const id = map.bodies.length;
  map.bodies.push({ id, kind: 'river', fords: 0 });
  const NN = N * N, rd = new Float32Array(NN).fill(1e9), near = new Int32Array(NN).fill(-1);
  for (let s = 0; s < pts.length; s++) {
    const x = pts[s][0], y = pts[s][1], hw = widths[s] / 2;
    const i0 = Math.max(0, Math.floor(x - hw - 1)), i1 = Math.min(N - 1, Math.ceil(x + hw + 1));
    const j0 = Math.max(0, Math.floor(y - hw - 1)), j1 = Math.min(N - 1, Math.ceil(y + hw + 1));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(i + 0.5 - x, j + 0.5 - y) - hw, k = j * N + i;
      if (d < rd[k]) { rd[k] = d; near[k] = s; }
    }
  }
  // Fords: whole-width shallow crossings spread along the part of the river inside the map.
  let sIn0 = -1, sIn1 = -1;
  for (let s = 0; s < pts.length; s++) {
    const x = pts[s][0], y = pts[s][1];
    if (x > 8 && y > 8 && x < N - 8 && y < N - 8) { if (sIn0 < 0) sIn0 = s; sIn1 = s; }
  }
  const crossings = Math.max(cfg.minCrossings, N >= 150 ? 3 : 2);
  const fordS = [];
  for (let c = 0; c < crossings; c++) fordS.push(Math.round(lerp(sIn0, sIn1, (c + 1) / (crossings + 1) + rng.range(-0.05, 0.05))));
  const fordHalf = Math.round(cfg.fordHalfLength / step);
  map.bodies[id].fords = crossings;
  for (let k = 0; k < NN; k++) {
    if (rd[k] > 0) continue;
    const s = near[k];
    const isFord = sIn0 >= 0 && fordS.some((f) => Math.abs(s - f) <= fordHalf);
    if (isFord) { wat[k] = 1; map.ford[k] = 1; }
    else if (!map.ford[k]) { const v = rd[k] <= -0.7 ? 2 : 1; if (v > wat[k]) wat[k] = v; }
    map.waterId[k] = id;
    const a = pts[Math.max(0, s - 2)], b = pts[Math.min(pts.length - 1, s + 2)];
    const fx = b[0] - a[0], fy = b[1] - a[1], fl = Math.hypot(fx, fy) || 1;
    map.flowX[k] = fx / fl; map.flowY[k] = fy / fl;
  }
}

function stampLake(map, wat, rng, noise, cx, cy, R) {
  const N = map.N, id = map.bodies.length, off = rng.next() * 100;
  map.bodies.push({ id, kind: 'lake', x: cx, y: cy, r: R });
  const ext = R * 1.4 + 2;
  for (let j = Math.max(0, Math.floor(cy - ext)); j <= Math.min(N - 1, Math.ceil(cy + ext)); j++) {
    for (let i = Math.max(0, Math.floor(cx - ext)); i <= Math.min(N - 1, Math.ceil(cx + ext)); i++) {
      const ex = i + 0.5 - cx, ey = j + 0.5 - cy, d = Math.hypot(ex, ey), a = Math.atan2(ey, ex);
      const rr = R * (0.7 + 0.6 * fbm(noise, Math.cos(a) * 1.4 + off, Math.sin(a) * 1.4 + off, 3));
      if (d < rr) {
        const k = j * N + i, v = d < rr - 2.2 ? 2 : 1;
        if (!map.ford[k] && v > wat[k]) wat[k] = v;
        if (map.waterId[k] < 0 || map.bodies[map.waterId[k]].kind === 'lake') map.waterId[k] = id;
      }
    }
  }
}

function waterDistance(N, wat) {
  const d = new Uint8Array(N * N).fill(255), q = new Int32Array(N * N);
  let h = 0, t = 0;
  for (let k = 0; k < N * N; k++) if (wat[k]) { d[k] = 0; q[t++] = k; }
  while (h < t) {
    const k = q[h++], i = k % N, j = (k / N) | 0, nd = d[k] + 1;
    if (nd > 40) continue;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
      const nk = nj * N + ni;
      if (d[nk] > nd) { d[nk] = nd; q[t++] = nk; }
    }
  }
  return d;
}

/** Lower vertices until no neighbouring corners differ by more than one level. */
function enforceSlopes(hv, V) {
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
      const k = j * V + i; let m = hv[k];
      if (i > 0) m = Math.min(m, hv[k - 1] + 1);
      if (j > 0) {
        m = Math.min(m, hv[k - V] + 1);
        if (i > 0) m = Math.min(m, hv[k - V - 1] + 1);
        if (i < V - 1) m = Math.min(m, hv[k - V + 1] + 1);
      }
      if (m < hv[k]) { hv[k] = m; changed = true; }
    }
    for (let j = V - 1; j >= 0; j--) for (let i = V - 1; i >= 0; i--) {
      const k = j * V + i; let m = hv[k];
      if (i < V - 1) m = Math.min(m, hv[k + 1] + 1);
      if (j < V - 1) {
        m = Math.min(m, hv[k + V] + 1);
        if (i < V - 1) m = Math.min(m, hv[k + V + 1] + 1);
        if (i > 0) m = Math.min(m, hv[k + V - 1] + 1);
      }
      if (m < hv[k]) { hv[k] = m; changed = true; }
    }
    if (!changed) break;
  }
}

function computeLighting(map) {
  const N = map.N, V = N + 1, hv = map.hv;
  const L = [-1, 0.3, 1.2], Ln = Math.hypot(L[0], L[1], L[2]), flat = L[2] / Ln, kz = 0.6;
  const h = (i, j) => hv[clamp(j, 0, N) * V + clamp(i, 0, N)];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const gx = (h(i + 1, j) - h(i - 1, j)) * 0.5 * kz, gy = (h(i, j + 1) - h(i, j - 1)) * 0.5 * kz;
    const nl = Math.hypot(gx, gy, 1);
    const dot = (-gx * L[0] - gy * L[1] + L[2]) / (nl * Ln);
    map.light[j * V + i] = clamp(dot / flat, 0.55, 1.35) * (0.955 + 0.03 * h(i, j));
  }
}

/** Builds a complete map from the setup. Returns { map, objects }. */
async function generateMap(setup, progress = () => {}) {
  const N = CONFIG.map.sizes[setup.size] || CONFIG.map.sizes.small;
  const type = setup.mapType in CONFIG.map.typeNames ? setup.mapType : 'river';
  const P = 1 + clamp(setup.opponents | 0, 1, 3);
  const rng = new RNG(setup.seed >>> 0);
  const map = new GameMap(N);
  const NN = N * N, V = N + 1;
  const sd = Array.from({ length: 8 }, () => rng.int(1, 2147483646));
  const nHeight = makeNoise(sd[0]), nMoist = makeNoise(sd[1]), nForest = makeNoise(sd[2]), nDirt = makeNoise(sd[3]);
  const nWobble = makeNoise(sd[4]), nSand = makeNoise(sd[5]), nSpecies = makeNoise(sd[6]);
  const inMap = (i, j) => i >= 0 && j >= 0 && i < N && j < N;

  /* --- 1. start positions --- */
  const starts = placeStarts(N, P, rng);
  map.starts = starts;
  const toCentre = starts.map((s) => Math.atan2(N / 2 - s.y, N / 2 - s.x));
  const startDist = new Float32Array(NN).fill(1e9);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    for (const s of starts) startDist[j * N + i] = Math.min(startDist[j * N + i], Math.hypot(i + 0.5 - s.x, j + 0.5 - s.y));
  }
  progress(0.1); await nextFrame();

  /* --- 2. water: rivers, home ponds, lakes --- */
  const wat = new Uint8Array(NN);
  if (type === 'river') {
    const rivers = N >= 150 ? 2 : N >= 110 && rng.chance(0.5) ? 2 : 1;
    for (let r = 0; r < rivers; r++) carveRiver(map, wat, rng, nWobble, starts, r);
  }
  const lakeSpots = [];
  for (const e of CONFIG.map.startLayout) {
    if (e.res !== 'pond' || e.mapType !== type) continue;
    starts.forEach((s, p) => {
      const a = toCentre[p] + (e.angle * Math.PI) / 180;
      const x = s.x + Math.cos(a) * e.dist, y = s.y + Math.sin(a) * e.dist;
      stampLake(map, wat, rng, nWobble, x, y, e.radius);
      lakeSpots.push({ x, y, r: e.radius });
    });
  }
  let lakeCount = CONFIG.map.lakes[type] || Math.round(NN / CONFIG.map.lakeTilesPerLake);
  if (type === 'river') lakeCount = rng.chance(0.6) ? 1 : 0;
  for (let n = 0, tries = 0; n < lakeCount && tries < 500; tries++) {
    const R = type === 'lakes' ? rng.range(3.5, N >= 150 ? 9 : 7.5) : type === 'river' ? rng.range(3.8, 5.8) : rng.range(2.6, 4.2);
    const x = rng.range(R + 5, N - R - 5), y = rng.range(R + 5, N - R - 5);
    if (starts.some((s) => Math.hypot(s.x - x, s.y - y) < R + 17)) continue;
    if (lakeSpots.some((l) => Math.hypot(l.x - x, l.y - y) < l.r + R + 5)) continue;
    stampLake(map, wat, rng, nWobble, x, y, R);
    lakeSpots.push({ x, y, r: R }); n++;
  }
  const distW = waterDistance(N, wat);
  progress(0.25); await nextFrame();

  /* --- 3. hills --- */
  const hf = new Float32Array(V * V);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) hf[j * V + i] = fbm(nHeight, i / 17, j / 17, 4);
  const q55 = quantile(hf, 0.55), q97 = quantile(hf, 0.97), amt = CONFIG.map.hills[type];
  const lift = (v) => 3.3 * amt * clamp((v - q55) / (q97 - q55), 0, 1);
  const startH = starts.map((s) => clamp(Math.round(lift(fbm(nHeight, s.x / 17, s.y / 17, 4))), 0, 2));
  const flatR = CONFIG.map.startFlatRadius;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    let h = lift(hf[j * V + i]);
    let dw = 255;
    for (let tj = j - 1; tj <= j; tj++) for (let ti = i - 1; ti <= i; ti++) if (inMap(ti, tj)) dw = Math.min(dw, distW[tj * N + ti]);
    h = Math.min(h, Math.max(0, (dw - 1) * 0.85));
    h = Math.min(h, Math.min(i, j, N - i, N - j) * 0.6);
    starts.forEach((s, p) => {
      const ds = Math.hypot(i - s.x, j - s.y);
      if (ds < flatR) h = startH[p];
      else if (ds < flatR + 5) h = lerp(startH[p], h, (ds - flatR) / 5);
    });
    map.hv[j * V + i] = clamp(Math.round(h), 0, CONFIG.map.maxElevation);
  }
  for (let k = 0; k < NN; k++) {
    if (!wat[k]) continue;
    const i = k % N, j = (k / N) | 0;
    map.hv[j * V + i] = map.hv[j * V + i + 1] = map.hv[(j + 1) * V + i] = map.hv[(j + 1) * V + i + 1] = 0;
  }
  enforceSlopes(map.hv, V);
  for (const s of starts) {      // the Town Hall footprint and its yard must be perfectly flat
    let m = 9;
    for (let j = s.y - 5; j <= s.y + 5; j++) for (let i = s.x - 5; i <= s.x + 5; i++) if (inMap(i, j)) m = Math.min(m, map.hv[j * V + i]);
    for (let j = s.y - 5; j <= s.y + 5; j++) for (let i = s.x - 5; i <= s.x + 5; i++) if (inMap(i, j)) map.hv[j * V + i] = m;
  }
  enforceSlopes(map.hv, V);
  computeLighting(map);
  progress(0.4); await nextFrame();

  /* --- 4. ground cover --- */
  const ter = map.terrain;
  const moist = new Float32Array(NN), dirtN = new Float32Array(NN), forestN = new Float32Array(NN);
  const landM = [], landD = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    moist[k] = fbm(nMoist, i / 24, j / 24, 3);
    dirtN[k] = fbm(nDirt, i / 7, j / 7, 3);
    forestN[k] = fbm(nForest, i / 11, j / 11, 4) * 0.85 + nForest(i * 0.45 + 50, j * 0.45) * 0.15;
    if (!wat[k]) { landM.push(moist[k]); landD.push(dirtN[k]); }
  }
  const qDry = quantile(landM, 0.28), qWet = quantile(landM, 0.74), qDirt = quantile(landD, 0.94);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    if (wat[k] === 2) ter[k] = T.DEEP;
    else if (wat[k] === 1) ter[k] = T.SHALLOW;
    else if (distW[k] <= 1 || (distW[k] === 2 && nSand(i * 0.4, j * 0.4) > 0.55)) ter[k] = T.SAND;
    else {
      ter[k] = moist[k] < qDry ? T.DRYGRASS : moist[k] > qWet ? T.MEADOW : T.GRASS;
      if (dirtN[k] > qDirt) ter[k] = T.DIRT;
    }
  }
  for (const s of starts) {      // trampled yard around each Town Hall
    for (let j = s.y - 6; j <= s.y + 6; j++) for (let i = s.x - 6; i <= s.x + 6; i++) {
      if (!inMap(i, j)) continue;
      const k = j * N + i;
      if (ter[k] <= T.SAND) continue;
      const d = Math.hypot(i + 0.5 - s.x, j + 0.5 - s.y);
      if (d < 3.4 + nDirt(i * 0.6, j * 0.6) * 2.2) ter[k] = T.DIRT;
    }
  }
  progress(0.5); await nextFrame();

  /* --- 5. resources: same layout for every player, then neutral ones --- */
  const objects = [];
  const occ = new Uint8Array(NN);   // 0 free · 1 object · 2 Town Hall yard · 3 keep clear
  const free = (i, j) => i >= 2 && j >= 2 && i < N - 2 && j < N - 2 && !wat[j * N + i] && occ[j * N + i] === 0 && distW[j * N + i] >= 2;
  const speciesAt = (i, j) => {
    const s = nSpecies(i / 9, j / 9), h = map.hv[j * V + i];
    if (s > 0.64 || (h >= 2 && s > 0.45)) return SPECIES.PINE;
    if (s < 0.3 && hash2(i, j, 77) < 0.6) return SPECIES.BIRCH;
    return SPECIES.OAK;
  };
  const addTree = (i, j) => {
    const k = j * N + i;
    occ[k] = 1;
    objects.push({ type: 'tree', i, j, v: speciesAt(i, j) * 8 + Math.floor(hash2(i, j, 5) * 8) });
  };
  const markRing = (tiles, r) => {
    for (const [ti, tj] of tiles) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const ni = ti + di, nj = tj + dj;
      if (inMap(ni, nj) && occ[nj * N + ni] === 0) occ[nj * N + ni] = 3;
    }
  };
  const growCluster = (ci, cj, count) => {
    if (!free(ci, cj)) return null;
    const tiles = [[ci, cj]], set = new Set([cj * N + ci]);
    for (let guard = 0; tiles.length < count && guard < 300; guard++) {
      const b = tiles[rng.int(0, tiles.length - 1)], d = rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      const ni = b[0] + d[0], nj = b[1] + d[1], nk = nj * N + ni;
      if (set.has(nk) || !free(ni, nj)) continue;
      tiles.push([ni, nj]); set.add(nk);
    }
    return tiles.length === count ? tiles : null;
  };
  const commitCluster = (tiles, type2, ring) => {
    for (const [i, j] of tiles) { occ[j * N + i] = 1; objects.push({ type: type2, i, j, v: Math.floor(hash2(i, j, 9) * 8) }); }
    markRing(tiles, ring);
  };
  starts.forEach((s) => {
    for (let j = s.y - 3; j < s.y + 3; j++) for (let i = s.x - 3; i < s.x + 3; i++) if (inMap(i, j)) occ[j * N + i] = 2;
  });
  starts.forEach((s, p) => objects.push({ type: 'townHall', i: s.x - 2, j: s.y - 2, owner: p }));
  const offsets = [0, 15, -15, 30, -30, 45, -45, 60, -60, 80, -80, 100, -100, 125, -125, 150, -150, 180];
  starts.forEach((s, p) => {
    for (const e of CONFIG.map.startLayout) {
      if (e.mapType && e.mapType !== type) continue;
      if (e.res === 'pond') continue;
      if (e.res === 'straggler') {
        for (let q = 0; q < e.trees; q++) {
          for (let tries = 0; tries < 24; tries++) {
            const a = toCentre[p] + 0.6 + (q * TAU) / e.trees + tries * 0.26;
            const i = Math.round(s.x + Math.cos(a) * (e.dist + (tries % 3) * 0.7)), j = Math.round(s.y + Math.sin(a) * (e.dist + (tries % 3) * 0.7));
            if (free(i, j)) { addTree(i, j); markRing([[i, j]], 1); break; }
          }
        }
        continue;
      }
      let done = false;
      for (const off of offsets) {
        for (const dd of [0, 1, -1]) {
          const a = toCentre[p] + ((e.angle + off) * Math.PI) / 180;
          const cx = s.x + Math.cos(a) * (e.dist + dd), cy = s.y + Math.sin(a) * (e.dist + dd);
          if (e.res === 'woodline') {
            const cand = [];
            for (let j = Math.floor(cy - 5); j <= Math.ceil(cy + 5); j++) for (let i = Math.floor(cx - 5); i <= Math.ceil(cx + 5); i++) {
              const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy);
              if (d < 4.6 && free(i, j)) cand.push([i, j, d + hash2(i, j, 31) * 0.9]);
            }
            if (cand.length < e.trees + 4) continue;
            cand.sort((a1, b1) => a1[2] - b1[2]);
            const picked = cand.slice(0, e.trees);
            for (const [i, j] of picked) { addTree(i, j); ter[j * N + i] = T.FOREST; }
            for (const [i, j] of picked) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
              const ni = i + di, nj = j + dj;
              if (inMap(ni, nj) && ter[nj * N + ni] > T.SAND && ter[nj * N + ni] !== T.DIRT && hash2(ni, nj, 4) < 0.6) ter[nj * N + ni] = T.FOREST;
            }
            done = true;
          } else {
            const tiles = growCluster(Math.round(cx), Math.round(cy), e.tiles);
            if (tiles) { commitCluster(tiles, e.res, 1); done = true; }
          }
          if (done) break;
        }
        if (done) break;
      }
    }
  });
  const neutral = CONFIG.map.neutral, centres = [];
  const placeNeutral = (res, count, smin, smax) => {
    for (let n = 0, tries = 0; n < count && tries < 600; tries++) {
      const i = rng.int(4, N - 5), j = rng.int(4, N - 5);
      if (startDist[j * N + i] < neutral.minStartDist) continue;
      if (centres.some((c) => Math.hypot(c[0] - i, c[1] - j) < 8)) continue;
      const tiles = growCluster(i, j, rng.int(smin, smax));
      if (!tiles) continue;
      commitCluster(tiles, res, 2); centres.push([i, j]); n++;
    }
  };
  placeNeutral('gold', Math.max(2, Math.round(NN / neutral.goldTilesPer)), 4, 5);
  placeNeutral('stone', Math.max(2, Math.round(NN / neutral.stoneTilesPer)), 3, 4);
  placeNeutral('berry', Math.max(1, Math.round(NN / neutral.berryTilesPer)), 4, 5);
  progress(0.6); await nextFrame();

  /* --- 6. forests --- */
  const clearR = CONFIG.map.startClearRadius + 5;
  const fvals = [];
  for (let k = 0; k < NN; k++) if (ter[k] > T.SAND && startDist[k] > clearR) fvals.push(forestN[k]);
  const qF = quantile(fvals, 1 - CONFIG.map.forestCover[type]);
  const treeChance = type === 'forest' ? 0.93 : 0.88;
  const isForest = new Uint8Array(NN);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    if (ter[k] <= T.SAND || occ[k] !== 0 || startDist[k] <= clearR || distW[k] < 2 || forestN[k] <= qF) continue;
    isForest[k] = 1; ter[k] = T.FOREST;
    if (i > 0 && j > 0 && i < N - 1 && j < N - 1 && rng.chance(treeChance)) addTree(i, j);
  }
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const k = j * N + i;
    if (isForest[k] || ter[k] <= T.SAND || ter[k] === T.FOREST || startDist[k] <= CONFIG.map.startClearRadius) continue;
    let near = false;
    for (let dj = -1; dj <= 1 && !near; dj++) for (let di = -1; di <= 1; di++) if (isForest[k + dj * N + di]) { near = true; break; }
    if (near && hash2(i, j, 12) < 0.55) ter[k] = T.FOREST;
  }
  for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) {
    const k = j * N + i;
    if (occ[k] === 0 && ter[k] >= T.DIRT && ter[k] !== T.FOREST && startDist[k] > 9 && distW[k] >= 2 && rng.chance(0.006)) addTree(i, j);
  }
  progress(0.7); await nextFrame();

  /* --- 7. a land route between every pair of players --- */
  const objAt = new Int32Array(NN).fill(-1);
  objects.forEach((o, n) => {
    if (o.type === 'townHall') { for (let j = o.j; j < o.j + 4; j++) for (let i = o.i; i < o.i + 4; i++) objAt[j * N + i] = n; }
    else objAt[o.j * N + o.i] = n;
  });
  const routes = ensureLandRoutes(map, wat, ter, objects, objAt, starts);
  map.stats.routeCarves = routes.carves;
  map.stats.connected = routes.connected;
  progress(0.78); await nextFrame();

  /* --- 8. fish --- */
  const fishAt = new Uint8Array(NN);
  for (const body of map.bodies) {
    const shore = [], inner = [];
    for (let k = 0; k < NN; k++) {
      if (map.waterId[k] !== body.id || !wat[k] || map.ford[k]) continue;
      const i = k % N, j = (k / N) | 0;
      if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) continue;
      let coast = false;
      for (let dj = -1; dj <= 1 && !coast; dj++) for (let di = -1; di <= 1; di++) if (!wat[k + dj * N + di]) { coast = true; break; }
      (coast ? shore : inner).push(k);
    }
    const total = shore.length + inner.length;
    const want = body.kind === 'lake' ? clamp(Math.round(total / 12), 1, 9) : Math.round(total / 70);
    rng.shuffle(shore); rng.shuffle(inner);
    const pool = [];
    for (let q = 0; q < Math.max(shore.length, inner.length); q++) { if (q < shore.length) pool.push(shore[q]); if (q < inner.length) pool.push(inner[q]); }
    let placed = 0;
    for (const k of pool) {
      if (placed >= want) break;
      const i = k % N, j = (k / N) | 0;
      let crowded = false;
      for (let dj = -2; dj <= 2 && !crowded; dj++) for (let di = -2; di <= 2; di++) if (inMap(i + di, j + dj) && fishAt[(j + dj) * N + i + di]) { crowded = true; break; }
      if (crowded) continue;
      fishAt[k] = 1; objects.push({ type: 'fish', i, j, v: Math.floor(hash2(i, j, 3) * 8) }); placed++;
    }
  }

  /* --- 8b. animals: the same herds near every start, then a few wild ones elsewhere --- */
  {
    const arng = new RNG(((setup.seed >>> 0) ^ 0x5bd1e995) >>> 0);
    const used = new Uint8Array(NN);
    const okTile = (i, j) => {
      if (i < 2 || j < 2 || i >= N - 2 || j >= N - 2) return false;
      const k = j * N + i;
      if (wat[k] || used[k] || ter[k] === T.FOREST) return false;
      const o = objAt[k];
      return o < 0 || objects[o].removed;
    };
    const herd = (animal, count, cx, cy) => {
      const tiles = [];
      for (let r = 0; r <= 3 && tiles.length < count; r++) {
        for (let dj = -r; dj <= r && tiles.length < count; dj++) for (let di = -r; di <= r && tiles.length < count; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const i = Math.round(cx) + di, j = Math.round(cy) + dj;
          if (okTile(i, j)) tiles.push([i, j]);
        }
      }
      if (tiles.length < count) return false;
      for (const [i, j] of tiles) {
        used[j * N + i] = 1;
        objects.push({ type: animal, i, j, x: i + 0.3 + arng.next() * 0.4, y: j + 0.3 + arng.next() * 0.4, v: arng.int(0, 7) });
      }
      return true;
    };
    starts.forEach((s, p) => {
      for (const e of CONFIG.map.animalLayout) {
        for (const off of offsets) {
          const a = toCentre[p] + ((e.angle + off) * Math.PI) / 180;
          if (herd(e.animal, e.count, s.x + Math.cos(a) * e.dist, s.y + Math.sin(a) * e.dist)) break;
        }
      }
    });
    const NA = CONFIG.map.neutralAnimals, area = N * N;
    const wild = [['deer', Math.round(area / NA.deerHerdTilesPer), 3], ['sheep', Math.round(area / NA.sheepPairTilesPer), 2]];
    for (const [animal, herds, size] of wild) {
      let placed = 0;
      for (let tries = 0; placed < herds && tries < herds * 40; tries++) {
        const i = arng.int(4, N - 5), j = arng.int(4, N - 5);
        if (startDist[j * N + i] < NA.minStartDist) continue;
        if (herd(animal, size, i, j)) placed++;
      }
    }
  }
  progress(0.84); await nextFrame();

  /* --- 9. small decorations painted into the ground --- */
  const deco = [];
  const near = (i, j, pred) => {
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ni = i + di, nj = j + dj;
      if ((di || dj) && inMap(ni, nj) && pred(ni, nj)) return true;
    }
    return false;
  };
  const objTile = new Uint8Array(NN);
  for (const o of objects) {
    if (o.removed || o.x !== undefined) continue;
    if (o.type === 'townHall') { for (let j = o.j - 1; j < o.j + 5; j++) for (let i = o.i - 1; i < o.i + 5; i++) if (inMap(i, j)) objTile[j * N + i] = 1; }
    else objTile[o.j * N + o.i] = 1;
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, t = ter[k], r = rng.next();
    if (objTile[k] && t !== T.SHALLOW) continue;
    let kind = -1;
    if (t === T.GRASS || t === T.MEADOW) {
      const fl = t === T.MEADOW ? 0.08 : 0.045;
      if (r < fl) kind = rng.pick([DECOR.FLOWER_Y, DECOR.FLOWER_W, DECOR.FLOWER_P]);
      else if (r < fl + 0.08) kind = DECOR.TUFT;
      else if (r < fl + 0.095) kind = DECOR.ROCK;
    } else if (t === T.DRYGRASS) {
      if (r < 0.12) kind = DECOR.TUFT; else if (r < 0.14) kind = DECOR.ROCK; else if (r < 0.155) kind = DECOR.FLOWER_Y;
    } else if (t === T.DIRT) {
      if (r < 0.07) kind = DECOR.PEBBLES; else if (r < 0.09) kind = DECOR.ROCK;
    } else if (t === T.FOREST) {
      if (r < 0.12) kind = DECOR.FERN; else if (r < 0.16) kind = DECOR.MUSHROOM; else if (r < 0.17) kind = DECOR.LOG;
    } else if (t === T.SAND) {
      if (near(i, j, (a, b) => wat[b * N + a] > 0) && r < 0.14) kind = DECOR.REEDS;
      else if (r < 0.05) kind = DECOR.PEBBLES; else if (r < 0.058) kind = DECOR.LOG;
    } else if (t === T.SHALLOW) {
      const lake = map.waterId[k] >= 0 && map.bodies[map.waterId[k]].kind === 'lake';
      if (!map.ford[k] && near(i, j, (a, b) => !wat[b * N + a]) && r < 0.36) kind = DECOR.REEDS;
      else if (lake && r < 0.42) kind = DECOR.LILY;
    } else if (t === T.DEEP) {
      const lake = map.waterId[k] >= 0 && map.bodies[map.waterId[k]].kind === 'lake';
      if (lake && r < 0.035) kind = DECOR.LILY;
    }
    if (kind < 0) continue;
    deco.push([k, i + 0.2 + rng.next() * 0.6, j + 0.2 + rng.next() * 0.6, kind, rng.int(0, 2)]);
    if (kind === DECOR.REEDS && rng.chance(0.5)) deco.push([k, i + 0.2 + rng.next() * 0.6, j + 0.2 + rng.next() * 0.6, kind, rng.int(0, 2)]);
  }
  deco.sort((a, b) => a[0] - b[0] || a[1] + a[2] - b[1] - b[2]);
  map.decorX = new Float32Array(deco.length); map.decorY = new Float32Array(deco.length);
  map.decorKind = new Uint8Array(deco.length); map.decorVar = new Uint8Array(deco.length);
  let di = 0;
  for (let k = 0; k <= NN; k++) {
    map.decorStart[k] = di;
    while (di < deco.length && deco[di][0] === k) {
      map.decorX[di] = deco[di][1]; map.decorY[di] = deco[di][2]; map.decorKind[di] = deco[di][3]; map.decorVar[di] = deco[di][4]; di++;
    }
  }

  /* --- 10. final bookkeeping --- */
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, t = ter[k];
    let u = 1;
    for (let dj = -1; dj <= 1 && u; dj++) for (let dx = -1; dx <= 1; dx++) {
      const ni = clamp(i + dx, 0, N - 1), nj = clamp(j + dj, 0, N - 1);
      if (ter[nj * N + ni] !== t) { u = 0; break; }
    }
    map.uniform[k] = u;
  }
  const kept = objects.filter((o) => !o.removed);
  const count = (t) => kept.filter((o) => o.type === t).length;
  Object.assign(map.stats, {
    size: N, type, players: P, trees: count('tree'), gold: count('gold'), stone: count('stone'), berry: count('berry'), fish: count('fish'),
    rivers: map.bodies.filter((b) => b.kind === 'river').length, lakes: map.bodies.filter((b) => b.kind === 'lake').length,
    fordsPerRiver: map.bodies.filter((b) => b.kind === 'river').map((b) => countFords(map, b.id)), decor: deco.length,
  });
  progress(0.9);
  return { map, objects: kept };
}

/** Number of separate shallow crossings on a river. */
function countFords(map, id) {
  const N = map.N, seen = new Uint8Array(N * N), q = [];
  let groups = 0;
  for (let k = 0; k < N * N; k++) {
    if (!map.ford[k] || seen[k] || map.waterId[k] !== id) continue;
    groups++; seen[k] = 1; q.length = 0; q.push(k);
    while (q.length) {
      const c = q.pop(), i = c % N, j = (c / N) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
        const nk = nj * N + ni;
        if (!seen[nk] && map.ford[nk] && map.waterId[nk] === id) { seen[nk] = 1; q.push(nk); }
      }
    }
  }
  return groups;
}

/** Makes sure land units can walk from every Town Hall to every other one.
    Where they can't, clears trees and turns deep water into a ford along the cheapest route. */
function ensureLandRoutes(map, wat, ter, objects, objAt, starts) {
  const N = map.N, NN = N * N;
  const blockedHard = (k) => { const o = objAt[k]; return o >= 0 && !objects[o].removed && objects[o].type !== 'tree' && objects[o].type !== 'fish'; };
  const isTree = (k) => { const o = objAt[k]; return o >= 0 && !objects[o].removed && objects[o].type === 'tree'; };
  const walk = (k) => wat[k] !== 2 && !blockedHard(k) && !isTree(k);
  const perimeter = (s) => {
    const out = [];
    for (let j = s.y - 3; j <= s.y + 2; j++) for (let i = s.x - 3; i <= s.x + 2; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      if (i >= s.x - 2 && i < s.x + 2 && j >= s.y - 2 && j < s.y + 2) continue;
      out.push(j * N + i);
    }
    return out;
  };
  let carves = 0;
  for (let attempt = 0; attempt < 8; attempt++) {
    const reach = new Uint8Array(NN), q = [];
    for (const k of perimeter(starts[0])) if (walk(k)) { reach[k] = 1; q.push(k); }
    while (q.length) {
      const k = q.pop(), i = k % N, j = (k / N) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
        const nk = nj * N + ni;
        if (reach[nk] || !walk(nk)) continue;
        if (di && dj && (!walk(j * N + ni) || !walk(nj * N + i))) continue;
        reach[nk] = 1; q.push(nk);
      }
    }
    const missing = starts.findIndex((s, p) => p > 0 && !perimeter(s).some((k) => reach[k]));
    if (missing < 0) return { connected: true, carves };
    const from = perimeter(starts[0]).find((k) => walk(k)) ?? perimeter(starts[0])[0];
    const to = perimeter(starts[missing]).find((k) => walk(k)) ?? perimeter(starts[missing])[0];
    const cost = (k) => (blockedHard(k) ? Infinity : isTree(k) ? 6 : wat[k] === 2 ? 10 : 1);
    const path = Pathfinding.search(N, from, to, cost);
    if (!path) break;
    carves++;
    for (const k of path) {
      const i = k % N, j = (k / N) | 0;
      for (const [di, dj] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
        const nk = nj * N + ni;
        if (isTree(nk)) { objects[objAt[nk]].removed = true; objAt[nk] = -1; if (ter[nk] === T.FOREST) ter[nk] = T.DIRT; }
        if (wat[nk] === 2) { wat[nk] = 1; ter[nk] = T.SHALLOW; map.ford[nk] = 1; }
      }
    }
  }
  return { connected: false, carves };
}
