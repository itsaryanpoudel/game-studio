/* ======================= NINJA QUEST · THE BIG WORLD ======================= */
/* An 800 × 800 world built from one seed: the Green Valley in the middle and the
   four far lands at its corners, with rivers, lakes, hills, roads between the
   villages, shrines and monster lairs. The same seed always builds the same world,
   so a saved journey only has to remember what you changed in it. */
const QUEST = {
  N: 800,
  lands: [
    { key: '', name: 'Green Valley', sub: 'Where your journey begins', lvl: 1, color: '#6f9a3c', mons: ['slime', 'slime', 'wolf'], big: ['bigSlime', 'alphaWolf'] },
    { key: 'bog', name: 'Misty Swamp', sub: 'Mind your step in the fog', lvl: 2, color: '#5d6b3a', mons: ['slime', 'slime', 'bigSlime', 'wolf'], big: ['bigSlime', 'alphaWolf'] },
    { key: 'dust', name: 'Red Canyon', sub: 'Sun, stone and sand', lvl: 3, color: '#c0683c', mons: ['wolf', 'wolf', 'slime', 'alphaWolf'], big: ['alphaWolf', 'golem'] },
    { key: 'frost', name: 'Snowy Peaks', sub: 'The cold bites', lvl: 4, color: '#c8d6e6', mons: ['wolf', 'alphaWolf', 'slime', 'bigSlime'], big: ['alphaWolf', 'golem'] },
    { key: 'ash', name: 'Shadow Lands', sub: 'Where the Hollow Mask waits', lvl: 5, color: '#6a4a86', mons: ['alphaWolf', 'bigSlime', 'wolf', 'slime'], big: ['golem', 'alphaWolf'] },
  ],
  villageNames: [
    ['Hearthvale', 'Millbrook', 'Oakhollow', 'Ferncross', 'Briarwell'],
    ['Reedmere', 'Bogwick', 'Mistfen'],
    ['Redwater', 'Dustgate', 'Emberrock'],
    ['Frosthold', 'Whitepine', 'Highcairn'],
    ['Duskhaven', 'Last Light'],
  ],
  shrineNames: ['Shrine of the Morning Wind', 'Shrine of the Quiet Pool', 'Shrine of the Old Oak', 'Shrine of the Fox Spirit', 'Shrine of the Falling Leaf',
    'Shrine of the Heron', 'Shrine of the Sunken Bell', 'Shrine of the Green Lantern', 'Shrine of the Mist Moth',
    'Shrine of the Red Sun', 'Shrine of the Coyote', 'Shrine of the Stone Eye', 'Shrine of the Dry Wind',
    'Shrine of the White Crane', 'Shrine of the Frozen Bell', 'Shrine of the Snow Hare', 'Shrine of the High Star',
    'Shrine of the Last Ember', 'Shrine of the Pale Moon', 'Shrine of the Silent Raven', 'Shrine of the Hidden Door'],
  shrinesPer: [5, 4, 4, 4, 4],
  lairsPer: [28, 30, 30, 30, 34],
  valleyR: 190,
};

/** Which land a tile is in: 0 the Green Valley in the middle; 1 swamp (left), 2 canyon (bottom), 3 peaks (top), 4 shadow lands (right). */
function questLandAt(i, j, nW, N = QUEST.N) {
  const c = N / 2, s = N / 800;
  const wx = i - c + (fbm(nW, i / (110 * s), j / (110 * s), 3) - 0.5) * 170 * s;
  const wy = j - c + (fbm(nW, i / (110 * s) + 40, j / (110 * s) + 40, 3) - 0.5) * 170 * s;
  if (Math.hypot(wx, wy) < QUEST.valleyR * s) return 0;
  const top = -wx - wy, right = wx - wy, bottom = wx + wy, left = -wx + wy;
  const m = Math.max(top, right, bottom, left);
  return m === left ? 1 : m === bottom ? 2 : m === top ? 3 : 4;
}

/** A river from A to B that winds, keeps clear of the villages and has fords along it. */
function questRiver(map, wat, rng, noise, a, b, avoid, w0, w1) {
  const N = map.N, L = Math.hypot(b.x - a.x, b.y - a.y), dx = (b.x - a.x) / L, dy = (b.y - a.y) / L, px = -dy, py = dx;
  const n = Math.ceil(L / 0.5), off = rng.next() * 1000, amp = 46;
  let pts = [];
  for (let s = 0; s <= n; s++) {
    const t = s / n, m = (fbm(noise, t * 5 + off, 3.3, 3) - 0.5) * 2.4 * amp * Math.sin(Math.PI * t);
    pts.push([a.x + dx * L * t + px * m, a.y + dy * L * t + py * m]);
  }
  const push = () => {
    for (const p of pts) for (const v of avoid) {
      const ex = p[0] - v.x, ey = p[1] - v.y, d = Math.hypot(ex, ey);
      if (d < v.r) { const k = v.r / (d || 0.01); p[0] = v.x + ex * k; p[1] = v.y + ey * k; }
    }
  };
  for (let it = 0; it < 5; it++) { push(); pts = smoothPolyline(pts, 3); }
  push();
  const widths = pts.map((p, s) => lerp(w0, w1, clamp(fbm(noise, s * 0.02 + off, 7.1, 2) * 1.6 - 0.3, 0, 1)));
  const id = map.bodies.length;
  map.bodies.push({ id, kind: 'river', fords: 0 });
  const fordEvery = 150, fordHalf = 4;    // in path steps (half a tile each)
  for (let s = 0; s < pts.length; s++) {
    const x = pts[s][0], y = pts[s][1], hw = widths[s] / 2;
    const ford = s % fordEvery > fordEvery - 2 * fordHalf;
    const a2 = pts[Math.max(0, s - 2)], b2 = pts[Math.min(pts.length - 1, s + 2)], fx = b2[0] - a2[0], fy = b2[1] - a2[1], fl = Math.hypot(fx, fy) || 1;
    for (let j = Math.max(0, Math.floor(y - hw - 1)); j <= Math.min(N - 1, Math.ceil(y + hw + 1)); j++) {
      for (let i = Math.max(0, Math.floor(x - hw - 1)); i <= Math.min(N - 1, Math.ceil(x + hw + 1)); i++) {
        const d = Math.hypot(i + 0.5 - x, j + 0.5 - y) - hw;
        if (d > 0) continue;
        const k = j * N + i;
        if (ford) { wat[k] = 1; map.ford[k] = 1; }
        else if (!map.ford[k]) { const v = d <= -0.7 ? 2 : 1; if (v > wat[k]) wat[k] = v; }
        map.waterId[k] = id; map.flowX[k] = fx / fl; map.flowY[k] = fy / fl;
      }
    }
  }
  map.bodies[id].fords = Math.floor(pts.length / fordEvery);
  return pts;
}

/** Cheapest walk between two spots on a half-size grid: roads bend round lakes and hills, and cross rivers only where they must. */
function questRoadPath(cost, G, a, b, heap) {
  const S = 2, ax = clamp(Math.floor(a.x / S), 0, G - 1), ay = clamp(Math.floor(a.y / S), 0, G - 1), bx = clamp(Math.floor(b.x / S), 0, G - 1), by = clamp(Math.floor(b.y / S), 0, G - 1);
  const g = new Float32Array(G * G).fill(1e9), from = new Int32Array(G * G).fill(-1), done = new Uint8Array(G * G);
  const h = (k) => { const x = k % G, y = (k / G) | 0, ex = Math.abs(x - bx), ey = Math.abs(y - by); return Math.max(ex, ey) + 0.414 * Math.min(ex, ey); };
  const start = ay * G + ax, goal = by * G + bx;
  heap.clear(); g[start] = 0; heap.push(h(start), start);
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  while (heap.n) {
    const k = heap.pop();
    if (done[k]) continue;
    done[k] = 1;
    if (k === goal) break;
    const x = k % G, y = (k / G) | 0;
    for (const [ddx, ddy, w] of D) {
      const nx = x + ddx, ny = y + ddy;
      if (nx < 0 || ny < 0 || nx >= G || ny >= G) continue;
      const nk = ny * G + nx;
      if (done[nk]) continue;
      const c = g[k] + w * (cost[k] + cost[nk]) * 0.5;
      if (c < g[nk]) { g[nk] = c; from[nk] = k; heap.push(c + h(nk), nk); }
    }
  }
  const out = [];
  for (let k = goal; k >= 0; k = from[k]) { out.push([(k % G) * S + 1, ((k / G) | 0) * S + 1]); if (k === start) break; }
  return out.reverse();
}

async function generateQuestMap(setup, progress = () => {}) {
  const N = QUEST.N, NN = N * N, V = N + 1;
  const rng = new RNG(setup.seed >>> 0);
  const map = new GameMap(N);
  const sd = Array.from({ length: 12 }, () => rng.int(1, 2147483646));
  const nW = makeNoise(sd[0]), nH = makeNoise(sd[1]), nMoist = makeNoise(sd[2]), nForest = makeNoise(sd[3]), nDirt = makeNoise(sd[4]);
  const nWob = makeNoise(sd[5]), nMesa = makeNoise(sd[6]), nSnow = makeNoise(sd[7]);
  const inMap = (i, j) => i >= 0 && j >= 0 && i < N && j < N;

  /* --- 1. the five lands --- */
  const land = new Uint8Array(NN), ground = new Uint8Array(NN);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    land[j * N + i] = questLandAt(i, j, nW);
    // the look of the ground mixes over a few tiles where two lands meet
    const ji = i + (hash2(i, j, 81) - 0.5) * 9, jj = j + (hash2(i, j, 82) - 0.5) * 9;
    ground[j * N + i] = questLandAt(ji, jj, nW);
  }
  const landOf = (x, y) => land[clamp(Math.floor(y), 0, N - 1) * N + clamp(Math.floor(x), 0, N - 1)];
  progress(0.08); await nextFrame();

  /* --- 2. villages: where people still live --- */
  const villages = [];
  const startV = { x: 404, y: 412, land: 0, name: QUEST.villageNames[0][0], start: true };
  villages.push(startV);
  QUEST.villageNames.forEach((names, L) => {
    for (let n = L === 0 ? 1 : 0; n < names.length; n++) {
      let best = null, bs = -1;
      for (let t = 0; t < 400; t++) {
        const x = rng.range(50, N - 50), y = rng.range(50, N - 50);
        if (landOf(x, y) !== L) continue;
        // well inside its land, and far from every other village
        let ok = true;
        for (let a = 0; a < 8 && ok; a++) if (landOf(x + Math.cos(a * 0.785) * 22, y + Math.sin(a * 0.785) * 22) !== L) ok = false;
        if (!ok) continue;
        const d = Math.min(...villages.map((v) => Math.hypot(v.x - x, v.y - y)));
        if (d > bs) { bs = d; best = { x, y }; }
      }
      if (best && bs > 60) villages.push({ x: Math.round(best.x), y: Math.round(best.y), land: L, name: names[n] });
    }
  });

  /* --- 3. water: two rivers from the peaks, lakes, swamp pools and frozen lakes --- */
  const wat = new Uint8Array(NN), frozen = new Uint8Array(NN);
  const avoid = villages.map((v) => ({ x: v.x, y: v.y, r: 24 }));
  const rivers = [
    questRiver(map, wat, rng, nWob, { x: rng.range(110, 170), y: -10 }, { x: -10, y: rng.range(620, 700) }, avoid, 3, 6),
    questRiver(map, wat, rng, nWob, { x: -10, y: rng.range(110, 170) }, { x: rng.range(620, 700), y: N + 10 }, avoid, 3, 6.5),
    questRiver(map, wat, rng, nWob, { x: N + 10, y: rng.range(150, 260) }, { x: rng.range(520, 600), y: N + 10 }, avoid, 3, 5),
  ];
  const lakePlan = [[9, 4, 11], [70, 2, 7], [3, 3, 5], [12, 5, 10], [7, 5, 10]];
  const lakes = [];
  lakePlan.forEach(([count, r0, r1], L) => {
    for (let n = 0, tries = 0; n < count && tries < count * 60; tries++) {
      const R = rng.range(r0, r1), x = rng.range(R + 20, N - R - 20), y = rng.range(R + 20, N - R - 20);
      if (landOf(x, y) !== L) continue;
      if (villages.some((v) => Math.hypot(v.x - x, v.y - y) < R + 16)) continue;
      if (lakes.some((l) => Math.hypot(l.x - x, l.y - y) < l.r + R + 4)) continue;
      stampLake(map, wat, rng, nWob, x, y, R);
      lakes.push({ x, y, r: R }); n++;
    }
  });
  // swamp pools are shallow; the lakes and rivers of the peaks are frozen hard enough to walk on
  for (let k = 0; k < NN; k++) {
    if (!wat[k]) continue;
    if (land[k] === 1 && wat[k] === 2 && hash2(k % N, (k / N) | 0, 5) < 0.75) wat[k] = 1;
    if (land[k] === 3) { frozen[k] = 1; wat[k] = 0; map.ford[k] = 0; map.waterId[k] = -1; }
  }
  const distW = waterDistance(N, wat);
  progress(0.2); await nextFrame();

  /* --- 4. hills: gentle in the valley, flat in the swamp, mesas in the canyon, high in the peaks --- */
  const amp = [1.0, 0.28, 1.15, 1.9, 1.15];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const L = landOf(i, j);
    let h = 3.3 * amp[L] * clamp((fbm(nH, i / 21, j / 21, 4) - 0.5) / 0.28, 0, 1);
    if (L === 2 && fbm(nMesa, i / 26, j / 26, 3) > 0.6) h = Math.max(h, 3);
    if (L === 3) h += 0.6;
    let dw = 255;
    for (let tj = j - 1; tj <= j; tj++) for (let ti = i - 1; ti <= i; ti++) if (inMap(ti, tj)) { const k = tj * N + ti; dw = Math.min(dw, frozen[k] ? 0 : distW[k]); }
    h = Math.min(h, Math.max(0, (dw - 1) * 0.85));
    h = Math.min(h, Math.min(i, j, N - i, N - j) * 0.6);
    map.hv[j * V + i] = clamp(Math.round(h), 0, CONFIG.map.maxElevation);
  }
  for (let k = 0; k < NN; k++) {
    if (!wat[k] && !frozen[k]) continue;
    const i = k % N, j = (k / N) | 0;
    map.hv[j * V + i] = map.hv[j * V + i + 1] = map.hv[(j + 1) * V + i] = map.hv[(j + 1) * V + i + 1] = 0;
  }
  const flatten = (cx, cy, r) => {
    let m = 9;
    for (let j = Math.round(cy - r); j <= Math.round(cy + r); j++) for (let i = Math.round(cx - r); i <= Math.round(cx + r); i++) if (inMap(i, j)) m = Math.min(m, map.hv[j * V + i]);
    for (let j = Math.round(cy - r); j <= Math.round(cy + r); j++) for (let i = Math.round(cx - r); i <= Math.round(cx + r); i++) if (inMap(i, j)) map.hv[j * V + i] = m;
  };
  enforceSlopes(map.hv, V);
  for (const v of villages) flatten(v.x, v.y, 10);
  enforceSlopes(map.hv, V);
  progress(0.3); await nextFrame();

  /* --- 5. roads between the villages --- */
  const G = N / 2, cost = new Float32Array(G * G), heap = new MinHeap(1 << 16);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const i = x * 2, j = y * 2, k = j * N + i;
    let c = 1;
    if (wat[k] === 2) c = 26; else if (wat[k] === 1) c = map.ford[k] ? 1.5 : 7;
    const h0 = map.hv[j * V + i], h1 = map.hv[Math.min(N, j + 2) * V + Math.min(N, i + 2)];
    c += Math.abs(h1 - h0) * 3 + h0 * 0.3;
    if (Math.min(i, j, N - i, N - j) < 24) c += 20;
    cost[y * G + x] = c;
  }
  // a tree of roads reaching every village, plus a few extra so there are loops
  const edges = [], inTree = [0];
  while (inTree.length < villages.length) {
    let best = null;
    for (const a of inTree) villages.forEach((v, b) => {
      if (inTree.includes(b)) return;
      const d = Math.hypot(v.x - villages[a].x, v.y - villages[a].y);
      if (!best || d < best.d) best = { a, b, d };
    });
    edges.push(best); inTree.push(best.b);
  }
  for (let extra = 0; extra < 4; extra++) {
    let best = null;
    villages.forEach((va, a) => villages.forEach((vb, b) => {
      if (b <= a || edges.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))) return;
      const d = Math.hypot(va.x - vb.x, va.y - vb.y);
      if (d < 260 && (!best || d < best.d)) best = { a, b, d };
    }));
    if (best) edges.push(best);
  }
  const road = new Uint8Array(NN), roads = [];
  for (const e of edges) {
    const path = questRoadPath(cost, G, villages[e.a], villages[e.b], heap);
    let pts = smoothPolyline(path, 2);
    roads.push(pts.filter((p, q) => q % 3 === 0 || q === pts.length - 1));
    for (let q = 0; q < pts.length - 1; q++) {
      const [x0, y0] = pts[q], [x1, y1] = pts[q + 1], steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let s = 0; s <= steps; s++) {
        const x = lerp(x0, x1, s / steps), y = lerp(y0, y1, s / steps);
        for (let j = Math.floor(y - 1.2); j <= Math.ceil(y + 1.2); j++) for (let i = Math.floor(x - 1.2); i <= Math.ceil(x + 1.2); i++) {
          if (!inMap(i, j) || Math.hypot(i + 0.5 - x, j + 0.5 - y) > 1.15) continue;
          const k = j * N + i;
          road[k] = 1;
          // where the road meets water there is a ford
          if (wat[k]) { wat[k] = 1; map.ford[k] = 1; }
        }
      }
    }
    // keep cost low along existing roads so later ones join them
    for (const [x, y] of path) { const gx = clamp(Math.floor(x / 2), 0, G - 1), gy = clamp(Math.floor(y / 2), 0, G - 1); cost[gy * G + gx] = Math.min(cost[gy * G + gx], 0.6); }
  }
  // a road ends at the edge of the village yard
  for (const v of villages) for (let j = v.y - 6; j <= v.y + 6; j++) for (let i = v.x - 6; i <= v.x + 6; i++) if (inMap(i, j) && Math.hypot(i + 0.5 - v.x, j + 0.5 - v.y) < 5.5) road[j * N + i] = 0;
  progress(0.45); await nextFrame();

  /* --- 6. ground cover --- */
  const ter = map.terrain;
  const tileH = (i, j) => (map.hv[j * V + i] + map.hv[j * V + i + 1] + map.hv[(j + 1) * V + i] + map.hv[(j + 1) * V + i + 1]) / 4;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, L = ground[k], m = fbm(nMoist, i / 24, j / 24, 3), dn = fbm(nDirt, i / 7, j / 7, 3);
    if (wat[k] === 2) { ter[k] = T.DEEP; continue; }
    if (wat[k] === 1) { ter[k] = T.SHALLOW; continue; }
    if (frozen[k]) { ter[k] = T.ICE; continue; }
    const shore = distW[k] <= 1 || (distW[k] === 2 && nWob(i * 0.4, j * 0.4) > 0.55);
    const h = tileH(i, j);
    let t;
    if (L === 0) { t = shore ? T.SAND : m < 0.42 ? T.DRYGRASS : m > 0.6 ? T.MEADOW : T.GRASS; if (dn > 0.74) t = T.DIRT; }
    else if (L === 1) t = shore || m > 0.62 ? T.MUD : T.BOG;
    else if (L === 2) { t = shore ? T.SAND : h >= 2 || dn > 0.7 ? T.REDROCK : T.REDSAND; if (!shore && h < 1 && m > 0.68) t = T.DRYGRASS; }
    else if (L === 3) t = h >= 1 || fbm(nSnow, i / 9, j / 9, 2) > 0.38 ? T.SNOW : m > 0.5 ? T.MEADOW : T.GRASS;
    else t = shore ? T.ASH : m > 0.5 ? T.DUSK : T.ASH;
    ter[k] = t;
    if (road[k]) ter[k] = L === 4 ? T.ASH : T.DIRT;
  }
  // trampled yards in the villages
  for (const v of villages) {
    for (let j = v.y - 9; j <= v.y + 9; j++) for (let i = v.x - 9; i <= v.x + 9; i++) {
      if (!inMap(i, j)) continue;
      const k = j * N + i;
      if (ter[k] <= T.SHALLOW) continue;
      if (Math.hypot(i + 0.5 - v.x, j + 0.5 - v.y) < 4.2 + nDirt(i * 0.6, j * 0.6) * 2.6) ter[k] = T.DIRT;
    }
  }
  progress(0.55); await nextFrame();

  /* --- 7. objects: village buildings, shrines, lairs --- */
  const objects = [], occ = new Uint8Array(NN), keep = new Uint8Array(NN);   // keep: no trees or rocks here
  const mark = (arr, cx, cy, r) => { for (let j = Math.floor(cy - r); j <= Math.ceil(cy + r); j++) for (let i = Math.floor(cx - r); i <= Math.ceil(cx + r); i++) if (inMap(i, j) && Math.hypot(i + 0.5 - cx, j + 0.5 - cy) <= r) arr[j * N + i] = 1; };
  for (let k = 0; k < NN; k++) if (road[k]) keep[k] = 1;
  const free = (i, j, w, h) => {
    for (let b = j - 1; b <= j + h; b++) for (let a = i - 1; a <= i + w; a++) { if (!inMap(a, b)) return false; const k = b * N + a; if (occ[k] || wat[k] || frozen[k] || (road[k] && a >= i && a < i + w && b >= j && b < j + h)) return false; }
    const h0 = map.hv[j * V + i];
    for (let b = j; b <= j + h; b++) for (let a = i; a <= i + w; a++) if (map.hv[b * V + a] !== h0) return false;
    return true;
  };
  const putB = (type, i, j) => {
    const [w, h] = CONFIG.buildings[type].size;
    for (let b = j; b < j + h; b++) for (let a = i; a < i + w; a++) occ[b * N + a] = 1;
    objects.push({ type: 'building', b: type, i, j });
  };
  villages.forEach((v, n) => {
    mark(keep, v.x, v.y, 13);
    const plan = v.start ? ['townHall', 'house', 'house', 'house', 'mill', 'farm', 'farm'] : ['house', 'house', 'house', 'mill', 'farm'];
    if (!v.start && hash2(n, 3, 17) < 0.6) plan.push('house');
    if (!v.start && hash2(n, 4, 17) < 0.5) plan.push(hash2(n, 5, 17) < 0.5 ? 'blacksmith' : 'lumberCamp');
    v.buildings = [];
    plan.forEach((type, q) => {
      const [w, h] = CONFIG.buildings[type].size;
      for (let t = 0; t < 80; t++) {
        const a = (q / plan.length) * TAU + hash2(n, q, 8) * 0.5 + t * 0.37, r = type === 'townHall' ? 0 : (type === 'farm' ? 7.5 : 5) + (t % 5) * 0.8;
        const i = Math.round(v.x + Math.cos(a) * r - w / 2), j = Math.round(v.y + Math.sin(a) * r - h / 2);
        if (type === 'townHall' ? free(i, j, w, h) || t > 70 : free(i, j, w, h)) { putB(type, i, j); v.buildings.push(type); break; }
      }
    });
  });
  // shrines: quiet places a little off the roads
  const shrines = [], lairs = [];
  let sn = 0;
  QUEST.shrinesPer.forEach((count, L) => {
    for (let n = 0, tries = 0; n < count && tries < 3000; tries++) {
      const x = rng.int(40, N - 40), y = rng.int(40, N - 40), k = y * N + x;
      if (land[k] !== L || wat[k] || frozen[k] || road[k] || occ[k]) continue;
      if (villages.some((v) => Math.hypot(v.x - x, v.y - y) < 40)) continue;
      if (shrines.some((s) => Math.hypot(s.x - x, s.y - y) < 70)) continue;
      flatten(x, y, 2);
      shrines.push({ id: shrines.length, x: x + 0.5, y: y + 0.5, i: x, j: y, land: L, name: QUEST.shrineNames[sn++ % QUEST.shrineNames.length] });
      mark(keep, x + 0.5, y + 0.5, 4); occ[k] = 1;
      n++;
    }
  });
  // lairs: where the monsters sleep, more of them the further you go
  QUEST.lairsPer.forEach((count, L) => {
    for (let n = 0, tries = 0; n < count && tries < 6000; tries++) {
      const x = rng.int(30, N - 30), y = rng.int(30, N - 30), k = y * N + x;
      if (land[k] !== L || occ[k]) continue;
      let open = true;
      for (let b = -2; b <= 2 && open; b++) for (let a = -2; a <= 2; a++) { const kk = (y + b) * N + x + a; if (wat[kk] || frozen[kk] || road[kk]) { open = false; break; } }
      if (!open) continue;
      if (villages.some((v) => Math.hypot(v.x - x, v.y - y) < (v.start ? 55 : 38))) continue;
      if (shrines.some((s) => Math.hypot(s.x - x, s.y - y) < 18)) continue;
      if (lairs.some((l) => Math.hypot(l.x - x, l.y - y) < 26)) continue;
      // deeper into a land, and further from the middle of the world, the lairs grow stronger
      const far = clamp((Math.hypot(x - N / 2, y - N / 2) - (L ? QUEST.valleyR : 0)) / 230, 0, 1);
      flatten(x, y, 2);
      lairs.push({ id: lairs.length, x: x + 0.5, y: y + 0.5, land: L, lvl: QUEST.lands[L].lvl + far * 0.9, seed: hash2(x, y, 3) });
      mark(keep, x + 0.5, y + 0.5, 3.5); occ[k] = 1;
      n++;
    }
  });
  enforceSlopes(map.hv, V);
  computeLighting(map);
  progress(0.65); await nextFrame();

  /* --- 8. trees, rocks, bushes and deer --- */
  const objAt = new Uint8Array(NN);
  const treeOk = (i, j) => { const k = j * N + i; return !wat[k] && !frozen[k] && !keep[k] && !occ[k] && !objAt[k] && ter[k] !== T.DIRT && i > 2 && j > 2 && i < N - 3 && j < N - 3; };
  const forestCut = [0.6, 0.6, 0.78, 0.56, 0.62];        // how much of each land is woods (higher: less)
  const scatter = [0.02, 0.03, 0.006, 0.02, 0.025];
  const speciesFor = (L, i, j) => {
    const r = hash2(i, j, 41);
    if (L === 0) return fbm(nForest, i / 40 + 9, j / 40, 2) > 0.55 ? SPECIES.PINE : r < 0.22 ? SPECIES.BIRCH : SPECIES.OAK;
    if (L === 1) return r < 0.62 ? SPECIES.WILLOW : SPECIES.DEAD;
    if (L === 2) return SPECIES.DEAD;
    if (L === 3) return r < 0.85 ? SPECIES.SNOWPINE : SPECIES.PINE;
    return SPECIES.ASHEN;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, L = ground[k];
    if (!treeOk(i, j)) continue;
    const f = fbm(nForest, i / 11, j / 11, 4) * 0.85 + nForest(i * 0.45 + 50, j * 0.45) * 0.15;
    const r = hash2(i, j, 44);
    let tree = false;
    if (f > forestCut[L]) { tree = r < 0.62 + (f - forestCut[L]) * 2; if (tree && ter[k] !== T.SNOW && ter[k] !== T.ASH && ter[k] !== T.REDROCK) ter[k] = L === 0 ? T.FOREST : ter[k]; }
    else if (r < scatter[L]) tree = true;
    if (!tree) continue;
    objAt[k] = 1;
    objects.push({ type: 'tree', i, j, v: speciesFor(L, i, j) * 8 + Math.floor(hash2(i, j, 5) * 8) });
  }
  // rock piles in the canyon and the peaks, a few gold seams, berry bushes in the valley and the swamp
  const clumps = [['stone', 2, 160, 3], ['stone', 3, 90, 3], ['gold', 2, 40, 3], ['gold', 3, 25, 3], ['stone', 4, 50, 2], ['berry', 0, 60, 4], ['berry', 1, 30, 3], ['stone', 0, 30, 2]];
  for (const [type, L, count, size] of clumps) {
    for (let n = 0, tries = 0; n < count && tries < count * 40; tries++) {
      const cx = rng.int(20, N - 20), cy = rng.int(20, N - 20);
      if (land[cy * N + cx] !== L) continue;
      let placed = 0;
      for (let q = 0; q < size * 3 && placed < size; q++) {
        const i = cx + rng.int(-2, 2), j = cy + rng.int(-2, 2);
        if (!inMap(i, j) || !treeOk(i, j)) continue;
        objAt[j * N + i] = 1; objects.push({ type, i, j, v: Math.floor(hash2(i, j, 9) * 8) }); placed++;
      }
      if (placed) n++;
    }
  }
  {
    const arng = new RNG(((setup.seed >>> 0) ^ 0x5bd1e995) >>> 0);
    for (let herds = 0, tries = 0; herds < 70 && tries < 4000; tries++) {
      const cx = arng.int(30, N - 30), cy = arng.int(30, N - 30), L = land[cy * N + cx];
      if (L !== 0 && L !== 3) continue;
      let placed = 0;
      for (let q = 0; q < 12 && placed < 3; q++) {
        const i = cx + arng.int(-2, 2), j = cy + arng.int(-2, 2);
        if (!inMap(i, j) || !treeOk(i, j)) continue;
        objAt[j * N + i] = 1;
        objects.push({ type: 'deer', i, j, x: i + 0.3 + arng.next() * 0.4, y: j + 0.3 + arng.next() * 0.4, v: arng.int(0, 7) }); placed++;
      }
      if (placed) herds++;
    }
  }
  for (const s of shrines) objects.push({ type: 'shrine', i: s.i, j: s.j, id: s.id });
  // chests, golden chests and their torches, treasure-map spots, ruins and the wardens' dens
  const treasure = questTreasure(map, { N, land, wat, frozen, road, occ, objAt, villages, shrines, lairs, rng: new RNG(((setup.seed >>> 0) ^ 0x2c1b3c6d) >>> 0), objects });
  progress(0.78); await nextFrame();

  /* --- 9. small things painted into the ground --- */
  const deco = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, t = ter[k], r = hash2(i, j, 63);
    if (objAt[k] || occ[k]) continue;
    let kind = -1;
    if (t === T.GRASS || t === T.MEADOW) {
      const fl = t === T.MEADOW ? 0.08 : 0.045;
      if (r < fl) kind = [DECOR.FLOWER_Y, DECOR.FLOWER_W, DECOR.FLOWER_P][Math.floor(hash2(i, j, 64) * 3)];
      else if (r < fl + 0.08) kind = DECOR.TUFT; else if (r < fl + 0.095) kind = DECOR.ROCK;
    } else if (t === T.DRYGRASS) { if (r < 0.12) kind = DECOR.TUFT; else if (r < 0.14) kind = DECOR.ROCK; }
    else if (t === T.DIRT) { if (r < 0.05) kind = DECOR.PEBBLES; }
    else if (t === T.FOREST) { if (r < 0.12) kind = DECOR.FERN; else if (r < 0.16) kind = DECOR.MUSHROOM; else if (r < 0.17) kind = DECOR.LOG; }
    else if (t === T.BOG) { if (r < 0.1) kind = DECOR.TUFT; else if (r < 0.15) kind = DECOR.MUSHROOM; else if (r < 0.2 && distW[k] <= 3) kind = DECOR.REEDS; else if (r < 0.21) kind = DECOR.LOG; }
    else if (t === T.MUD) { if (r < 0.2 && distW[k] <= 2) kind = DECOR.REEDS; else if (r < 0.24) kind = DECOR.PEBBLES; }
    else if (t === T.REDSAND || t === T.REDROCK) { if (r < 0.05) kind = DECOR.PEBBLES; else if (r < 0.075) kind = DECOR.ROCK; }
    else if (t === T.SNOW) { if (r < 0.02) kind = DECOR.ROCK; }
    else if (t === T.ASH || t === T.DUSK) { if (r < 0.04) kind = DECOR.ROCK; else if (r < 0.07) kind = DECOR.PEBBLES; }
    else if (t === T.SAND) { if (r < 0.12 && distW[k] <= 1) kind = DECOR.REEDS; else if (r < 0.16) kind = DECOR.PEBBLES; }
    else if (t === T.SHALLOW) {
      const lake = map.waterId[k] >= 0 && map.bodies[map.waterId[k]].kind === 'lake';
      if (!map.ford[k] && distW[k] === 0 && land[k] === 1 && r < 0.3) kind = DECOR.LILY;
      else if (lake && r < 0.2) kind = DECOR.LILY;
    }
    if (kind < 0) continue;
    deco.push([k, i + 0.2 + hash2(i, j, 65) * 0.6, j + 0.2 + hash2(i, j, 66) * 0.6, kind, Math.floor(hash2(i, j, 67) * 3)]);
  }
  map.decorX = new Float32Array(deco.length); map.decorY = new Float32Array(deco.length);
  map.decorKind = new Uint8Array(deco.length); map.decorVar = new Uint8Array(deco.length);
  {
    let di = 0;
    for (let k = 0; k <= NN; k++) {
      map.decorStart[k] = di;
      while (di < deco.length && deco[di][0] === k) { map.decorX[di] = deco[di][1]; map.decorY[di] = deco[di][2]; map.decorKind[di] = deco[di][3]; map.decorVar[di] = deco[di][4]; di++; }
    }
  }
  progress(0.86); await nextFrame();

  /* --- 10. bookkeeping --- */
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, t = ter[k];
    let u = 1;
    for (let dj = -1; dj <= 1 && u; dj++) for (let dx = -1; dx <= 1; dx++) {
      const ni = clamp(i + dx, 0, N - 1), nj = clamp(j + dj, 0, N - 1);
      if (ter[nj * N + ni] !== t) { u = 0; break; }
    }
    map.uniform[k] = u;
  }
  // the village is yours; the monsters' side has no home on the map (a far corner stands in for it)
  map.starts = [{ x: startV.x, y: startV.y, angle: 0 }, { x: N - 40, y: 40, angle: 0 }];
  objects.forEach((o) => { if (o.type === 'building' && o.b === 'townHall') o.owner = 0; });
  map.quest = { land, villages, shrines, lairs, roads, road, ...treasure, rivers: rivers.map((r) => r.filter((p, q) => q % 8 === 0)), start: startV };
  const count = (t) => objects.filter((o) => o.type === t).length;
  Object.assign(map.stats, { size: N, type: 'quest', players: 2, trees: count('tree'), villages: villages.length, shrines: shrines.length, lairs: lairs.length, decor: deco.length, roads: roads.length });
  progress(0.9);
  return { map, objects };
}
