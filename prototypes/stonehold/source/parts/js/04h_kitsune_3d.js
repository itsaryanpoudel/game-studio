/* ============================== NINJA ARTS · THE SPIRIT FOX (true-to-life 3D) ============================== */
/* A giant nine-tailed spirit fox, made to look as real as the game can draw it. Instead of separate
   balls and tubes, its body is one smooth skin, shaped from rounded forms that melt into each other
   (worked out once, when it is first needed). A skeleton bends that skin for every pose. Fur is drawn
   as many thin layers of strands that lie along the body, darker at the roots and lighter at the tips;
   the eyes are glassy with slit pupils; and nine long, fluffy tails sway on their own bones.
   Variant names: a coat ('white', 'red', 'gold', 'shadow', 'silver'), then optionally '.L<n>' for a
   rider with ninja look n. */
const Kitsune3D = (() => {
  const K = {};
  let T = null, lib = null;
  const LAYERS = 14;                       // fur layers over the skin
  const H = 0.02;                          // size of the steps used to shape the body

  /* ---------------------------------------------------------------- the skeleton */
  const BONES = [];
  const bone = (n, p, x, y, z) => BONES.push([n, p, [x, y, z]]);
  bone('hips', null, 0, 1.12, -0.58); bone('spine', 'hips', 0, 1.13, -0.12); bone('chest', 'spine', 0, 1.12, 0.34);
  bone('neck', 'chest', 0, 1.24, 0.6); bone('head', 'neck', 0, 1.57, 0.9); bone('jaw', 'head', 0, 1.55, 0.96); bone('tail', 'hips', 0, 1.2, -0.84);
  for (const s of [1, -1]) {
    const S = s > 0 ? 'L' : 'R';
    bone('ear' + S, 'head', s * 0.085, 1.72, 0.95);
    bone('scap' + S, 'chest', s * 0.15, 1.24, 0.42); bone('arm' + S, 'scap' + S, s * 0.17, 0.98, 0.56); bone('fore' + S, 'arm' + S, s * 0.17, 0.72, 0.42);
    bone('wrist' + S, 'fore' + S, s * 0.155, 0.21, 0.46); bone('fpaw' + S, 'wrist' + S, s * 0.15, 0.06, 0.5);
    bone('thigh' + S, 'hips', s * 0.17, 1.06, -0.66); bone('shin' + S, 'thigh' + S, s * 0.19, 0.73, -0.47);
    bone('hock' + S, 'shin' + S, s * 0.17, 0.35, -0.8); bone('hpaw' + S, 'hock' + S, s * 0.16, 0.06, -0.73);
  }
  const BI = Object.fromEntries(BONES.map((b, i) => [b[0], i]));
  const REST = Object.fromEntries(BONES.map((b) => [b[0], b[2]]));

  /* ---------------------------------------------------------------- the rounded forms */
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const BODY = [], JAW = [];
  const E = (L, c, r, b, o) => L.push(Object.assign({ t: 'e', c, r, b, k: 0.06, fur: 0.05, comb: [0, -0.35, -1] }, o));
  const C = (L, a, e, ra, rb, b, o) => L.push(Object.assign({ t: 'c', a, e, ra, rb, b, k: 0.06, fur: 0.05, comb: null }, o));
  E(BODY, [0, 1.06, 0.36], [0.27, 0.33, 0.38], 'chest', { fur: 0.09 });
  E(BODY, [0, 1.3, 0.3], [0.13, 0.1, 0.22], 'chest', { fur: 0.075 });
  E(BODY, [0, 1.1, -0.12], [0.23, 0.26, 0.36], 'spine', { fur: 0.085, k: 0.1 });
  E(BODY, [0, 1.12, -0.58], [0.235, 0.26, 0.31], 'hips', { fur: 0.085, k: 0.1 });
  E(BODY, [0, 1.17, -0.8], [0.13, 0.13, 0.12], 'hips', { fur: 0.08 });
  C(BODY, [0, 1.2, 0.56], [0, 1.52, 0.86], 0.2, 0.14, 'neck', { fur: 0.15, k: 0.1, comb: [0, -0.6, -0.8] });
  E(BODY, [0, 1.22, 0.7], [0.17, 0.17, 0.15], 'neck', { fur: 0.17, k: 0.1, comb: [0, -1, 0.15] });
  E(BODY, [0, 1.615, 0.97], [0.16, 0.14, 0.165], 'head', { fur: 0.035, comb: [0, 0.15, -1] });
  C(BODY, [0, 1.6, 1.04], [0, 1.535, 1.37], 0.095, 0.038, 'head', { fur: 0.012, k: 0.07, comb: [0, 0.1, -1] });
  E(BODY, [0, 1.64, 1.12], [0.065, 0.05, 0.12], 'head', { fur: 0.012, k: 0.05, comb: [0, 0.1, -1] });
  for (const s of [1, -1]) {
    const S = s > 0 ? 'L' : 'R', en = norm([s * 0.3, 0, 1]);
    E(BODY, [s * 0.1, 1.55, 0.99], [0.09, 0.085, 0.1], 'head', { fur: 0.095, comb: [s * 0.6, -0.4, -0.7] });
    C(BODY, [s * 0.08, 1.71, 0.94], [s * 0.155, 2.0, 0.9], 0.088, 0.008, 'ear' + S, { fur: 0.012, k: 0.03, sq: { n: en, f: 0.38 }, comb: [0, 1, 0] });
    C(BODY, [s * 0.09, 1.725, 0.968], [s * 0.15, 1.97, 0.928], 0.062, 0.004, 'ear' + S, { neg: true, k: 0.012, sq: { n: en, f: 0.38 } });
    E(BODY, [s * 0.085, 1.645, 1.1], [0.027, 0.027, 0.027], 'head', { neg: true, k: 0.02 });
    E(BODY, [s * 0.15, 1.1, 0.46], [0.085, 0.21, 0.14], 'scap' + S, { fur: 0.07 });
    C(BODY, [s * 0.17, 0.98, 0.56], [s * 0.17, 0.72, 0.42], 0.11, 0.078, 'arm' + S, { fur: 0.055, comb: [0, -1, -0.2] });
    C(BODY, [s * 0.17, 0.72, 0.42], [s * 0.155, 0.22, 0.46], 0.07, 0.045, 'fore' + S, { fur: 0.032, k: 0.04 });
    C(BODY, [s * 0.155, 0.22, 0.46], [s * 0.15, 0.075, 0.5], 0.045, 0.046, 'wrist' + S, { fur: 0.022, k: 0.03 });
    E(BODY, [s * 0.15, 0.048, 0.54], [0.058, 0.046, 0.08], 'fpaw' + S, { fur: 0.022, k: 0.03, comb: [0, 0, 1] });
    E(BODY, [s * 0.15, 0.98, -0.62], [0.125, 0.26, 0.22], 'thigh' + S, { fur: 0.1, k: 0.09, comb: [0, -1, -0.3] });
    C(BODY, [s * 0.17, 1.04, -0.66], [s * 0.19, 0.73, -0.47], 0.125, 0.085, 'thigh' + S, { fur: 0.09 });
    E(BODY, [s * 0.185, 0.6, -0.6], [0.07, 0.16, 0.095], 'shin' + S, { fur: 0.06 });
    C(BODY, [s * 0.19, 0.73, -0.47], [s * 0.17, 0.35, -0.8], 0.08, 0.046, 'shin' + S, { fur: 0.05 });
    C(BODY, [s * 0.17, 0.35, -0.8], [s * 0.16, 0.075, -0.735], 0.046, 0.046, 'hock' + S, { fur: 0.022, k: 0.03 });
    E(BODY, [s * 0.16, 0.048, -0.7], [0.058, 0.046, 0.08], 'hpaw' + S, { fur: 0.022, k: 0.03, comb: [0, 0, 1] });
  }
  C(JAW, [0, 1.525, 1.0], [0, 1.495, 1.33], 0.072, 0.027, 'jaw', { fur: 0.015, comb: [0, 0, -1] });
  E(JAW, [0, 1.505, 1.06], [0.068, 0.048, 0.1], 'jaw', { fur: 0.03, comb: [0, -0.3, -1] });
  for (const L of [BODY, JAW]) for (const p of L) {
    if (p.t === 'c') { p.ba = [p.e[0] - p.a[0], p.e[1] - p.a[1], p.e[2] - p.a[2]]; p.l2 = p.ba[0] ** 2 + p.ba[1] ** 2 + p.ba[2] ** 2; if (!p.comb) p.comb = norm(p.ba); }
    p.comb = norm(p.comb);
  }

  /** How far a point is from one rounded form (below zero: inside it). */
  function sd(p, x, y, z) {
    if (p.t === 'e') {
      const r = p.r, X = (x - p.c[0]) / r[0], Y = (y - p.c[1]) / r[1], Z = (z - p.c[2]) / r[2];
      const k0 = Math.sqrt(X * X + Y * Y + Z * Z), k1 = Math.sqrt((X / r[0]) ** 2 + (Y / r[1]) ** 2 + (Z / r[2]) ** 2);
      return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(r[0], r[1], r[2]);
    }
    let px = x - p.a[0], py = y - p.a[1], pz = z - p.a[2];
    if (p.sq) { const n = p.sq.n, d = px * n[0] + py * n[1] + pz * n[2], e = d * (1 / p.sq.f - 1); px += n[0] * e; py += n[1] * e; pz += n[2] * e; }
    const ba = p.ba, l2 = p.l2, rr = p.ra - p.rb, a2 = l2 - rr * rr, il2 = 1 / l2;
    const Y = px * ba[0] + py * ba[1] + pz * ba[2], Z = Y - l2;
    const qx = px * l2 - ba[0] * Y, qy = py * l2 - ba[1] * Y, qz = pz * l2 - ba[2] * Y;
    const x2 = qx * qx + qy * qy + qz * qz, y2 = Y * Y * l2, z2 = Z * Z * l2, k = Math.sign(rr) * rr * rr * x2;
    let d;
    if (Math.sign(Z) * a2 * z2 > k) d = Math.sqrt(x2 + z2) * il2 - p.rb;
    else if (Math.sign(Y) * a2 * y2 < k) d = Math.sqrt(x2 + y2) * il2 - p.ra;
    else d = (Math.sqrt(x2 * a2 * il2) + Y * rr) * il2 - p.ra;
    return p.sq ? d * p.sq.f : d;
  }
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  function box(p) {
    if (p.t === 'e') return [p.c[0] - p.r[0], p.c[1] - p.r[1], p.c[2] - p.r[2], p.c[0] + p.r[0], p.c[1] + p.r[1], p.c[2] + p.r[2]];
    return [Math.min(p.a[0] - p.ra, p.e[0] - p.rb), Math.min(p.a[1] - p.ra, p.e[1] - p.rb), Math.min(p.a[2] - p.ra, p.e[2] - p.rb),
      Math.max(p.a[0] + p.ra, p.e[0] + p.rb), Math.max(p.a[1] + p.ra, p.e[1] + p.rb), Math.max(p.a[2] + p.ra, p.e[2] + p.rb)];
  }

  /** The distance from the whole shape, worked out on a grid of points (only near each form). */
  function field(prims) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const p of prims) if (!p.neg) { const b = box(p); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], b[i]); hi[i] = Math.max(hi[i], b[i + 3]); } }
    const pad = 0.08, o = lo.map((v) => v - pad), n = hi.map((v, i) => Math.ceil((v + pad - o[i]) / H) + 1);
    const [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz).fill(0.5);
    const run = (p, neg) => {
      const b = box(p), m = p.k + 3 * H;
      const i0 = Math.max(0, Math.floor((b[0] - m - o[0]) / H)), i1 = Math.min(nx - 1, Math.ceil((b[3] + m - o[0]) / H));
      const j0 = Math.max(0, Math.floor((b[1] - m - o[1]) / H)), j1 = Math.min(ny - 1, Math.ceil((b[4] + m - o[1]) / H));
      const k0 = Math.max(0, Math.floor((b[2] - m - o[2]) / H)), k1 = Math.min(nz - 1, Math.ceil((b[5] + m - o[2]) / H));
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const q = i + nx * (j + ny * k), d = sd(p, o[0] + i * H, o[1] + j * H, o[2] + k * H);
        F[q] = neg ? -smin(-F[q], d, p.k) : smin(F[q], d, p.k);
      }
    };
    for (const p of prims) if (!p.neg) run(p, false);
    for (const p of prims) if (p.neg) run(p, true);
    const at = (x, y, z) => {
      let fx = (x - o[0]) / H, fy = (y - o[1]) / H, fz = (z - o[2]) / H;
      fx = Math.max(0, Math.min(nx - 1.001, fx)); fy = Math.max(0, Math.min(ny - 1.001, fy)); fz = Math.max(0, Math.min(nz - 1.001, fz));
      const i = fx | 0, j = fy | 0, k = fz | 0, u = fx - i, v = fy - j, w = fz - k, q = i + nx * (j + ny * k), sy = nx, sz = nx * ny;
      const c00 = F[q] * (1 - u) + F[q + 1] * u, c10 = F[q + sy] * (1 - u) + F[q + sy + 1] * u;
      const c01 = F[q + sz] * (1 - u) + F[q + sz + 1] * u, c11 = F[q + sz + sy] * (1 - u) + F[q + sz + sy + 1] * u;
      return (c00 * (1 - v) + c10 * v) * (1 - w) + (c01 * (1 - v) + c11 * v) * w;
    };
    const grad = (x, y, z) => { const e = H * 0.7; return norm([at(x + e, y, z) - at(x - e, y, z), at(x, y + e, z) - at(x, y - e, z), at(x, y, z + e) - at(x, y, z - e)]); };
    return { F, n, o, at, grad };
  }

  /** Turns the grid into a smooth skin of triangles (the "surface nets" way). */
  function skin(fd) {
    const { F, n: [nx, ny, nz], o } = fd, cell = new Int32Array(nx * ny * nz).fill(-1), P = [];
    const co = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const v = new Float32Array(8), sy = nx, sz = nx * ny, off = co.map(([a, b, c]) => a + b * sy + c * sz);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const q = i + nx * (j + ny * k);
      let m = 0;
      for (let c = 0; c < 8; c++) { v[c] = F[q + off[c]]; if (v[c] < 0) m |= 1 << c; }
      if (m === 0 || m === 255) continue;
      let ax = 0, ay = 0, az = 0, cnt = 0;
      for (const [a, b] of ed) {
        if ((v[a] < 0) === (v[b] < 0)) continue;
        const t = v[a] / (v[a] - v[b]);
        ax += co[a][0] + t * (co[b][0] - co[a][0]); ay += co[a][1] + t * (co[b][1] - co[a][1]); az += co[a][2] + t * (co[b][2] - co[a][2]); cnt++;
      }
      cell[q] = P.length / 3;
      P.push(o[0] + (i + ax / cnt) * H, o[1] + (j + ay / cnt) * H, o[2] + (k + az / cnt) * H);
    }
    const I = [];
    const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; I.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const q = i + nx * (j + ny * k), s0 = F[q] < 0;
      if (s0 !== (F[q + 1] < 0)) quad(cell[q], cell[q - sy], cell[q - sy - sz], cell[q - sz]);
      if (s0 !== (F[q + sy] < 0)) quad(cell[q], cell[q - sz], cell[q - 1 - sz], cell[q - 1]);
      if (s0 !== (F[q + sz] < 0)) quad(cell[q], cell[q - 1], cell[q - 1 - sy], cell[q - sy]);
    }
    // smooth the skin a little, then pull every point back onto the true surface
    const nv = P.length / 3, nb = Array.from({ length: nv }, () => []);
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + ((e + 1) % 3)]; nb[a].push(b); nb[b].push(a); }
    for (let it = 0; it < 2; it++) {
      const Q = P.slice();
      for (let a = 0; a < nv; a++) {
        const L = nb[a]; if (!L.length) continue;
        let x = 0, y = 0, z = 0; for (const b of L) { x += P[b * 3]; y += P[b * 3 + 1]; z += P[b * 3 + 2]; }
        x = P[a * 3] * 0.5 + (x / L.length) * 0.5; y = P[a * 3 + 1] * 0.5 + (y / L.length) * 0.5; z = P[a * 3 + 2] * 0.5 + (z / L.length) * 0.5;
        for (let r = 0; r < 2; r++) { const d = fd.at(x, y, z), g = fd.grad(x, y, z); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
        Q[a * 3] = x; Q[a * 3 + 1] = y; Q[a * 3 + 2] = z;
      }
      for (let a = 0; a < P.length; a++) P[a] = Q[a];
    }
    const N = new Float32Array(P.length);
    for (let a = 0; a < nv; a++) { const g = fd.grad(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]); N[a * 3] = g[0]; N[a * 3 + 1] = g[1]; N[a * 3 + 2] = g[2]; }
    // every triangle faces outward
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
      if (fx * (N[a] + N[b] + N[c]) + fy * (N[a + 1] + N[b + 1] + N[c + 1]) + fz * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const s = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = s; }
    }
    return { P: new Float32Array(P), N, I };
  }

  /** For every point of the skin: which bones move it, how long its fur is, which way the fur lies,
      how much light reaches it, and which markings it carries. */
  function dress(sk, fd, prims) {
    const nv = sk.P.length / 3, SI = new Uint16Array(nv * 4), SW = new Float32Array(nv * 4);
    const FL = new Float32Array(nv), CB = new Float32Array(nv * 3), AO = new Float32Array(nv), info = [];
    const solid = prims.filter((p) => !p.neg);
    for (let a = 0; a < nv; a++) {
      const x = sk.P[a * 3], y = sk.P[a * 3 + 1], z = sk.P[a * 3 + 2], nx = sk.N[a * 3], ny = sk.N[a * 3 + 1], nz = sk.N[a * 3 + 2];
      const ds = solid.map((p) => sd(p, x, y, z)), dm = Math.min(...ds);
      const wb = {}; let fur = 0, fw = 0, cx = 0, cy = 0, cz = 0;
      solid.forEach((p, i) => {
        const w = Math.exp(-Math.max(0, ds[i] - dm) / 0.035);
        wb[p.b] = (wb[p.b] || 0) + w;
        const w2 = Math.exp(-Math.max(0, ds[i] - dm) / 0.02);
        fur += p.fur * w2; fw += w2; cx += p.comb[0] * w2; cy += p.comb[1] * w2; cz += p.comb[2] * w2;
      });
      const top = Object.entries(wb).sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((s, e) => s + e[1], 0);
      top.forEach(([b, w], i) => { SI[a * 4 + i] = BI[b]; SW[a * 4 + i] = w / sum; });
      FL[a] = fur / fw;
      // fur lies flat along the body, in the direction of its form
      let d = cx * nx + cy * ny + cz * nz; cx -= nx * d; cy -= ny * d; cz -= nz * d;
      const l = Math.hypot(cx, cy, cz) || 1; CB[a * 3] = cx / l; CB[a * 3 + 1] = cy / l; CB[a * 3 + 2] = cz / l;
      // soft shadow in folds and hollows
      let occ = 0;
      for (let s = 1; s <= 5; s++) { const st = s * 0.04; occ += (st - fd.at(x + nx * st, y + ny * st, z + nz * st)) / (1 << s); }
      AO[a] = Math.max(0.42, Math.min(1, 1 - occ * 3.2)) * (0.82 + 0.18 * Math.max(0, Math.min(1, ny + 0.6)));
      for (const k in wb) wb[k] /= sum;
      info.push({ x, y, z, nx, ny, nz, wb });
    }
    return { SI, SW, FL, CB, AO, info };
  }

  /* ---------------------------------------------------------------- coats */
  const COATS = {
    white: { name: 'Celestial White', coat: '#efe9df', coat2: '#e4dccf', white: '#fbf9f5', dark: '#d8d0c3', earIn: '#f6e4dc', ring: '#b8222a', mark: '#c4262c', eye: '#ffb42a', nose: '#3a2a2a', tailTip: '#f3d68c', band: null, tip: '#ffffff', tipAmt: 0.25 },
    red: { name: 'Red Fox', coat: '#c0521c', coat2: '#a8461a', white: '#f2ece2', dark: '#1e1410', earIn: '#efe2d4', ring: '#2a1a12', mark: null, eye: '#e9a43a', nose: '#141010', tailTip: '#f6f2ea', band: '#4a2614', tip: '#e9a46a', tipAmt: 0.3 },
    gold: { name: 'Golden Sun', coat: '#d6a04a', coat2: '#c48a36', white: '#faf2e2', dark: '#6e4420', earIn: '#f6e2c4', ring: '#7a3a12', mark: '#b8501a', eye: '#ff7a2a', nose: '#2a1810', tailTip: '#fff6e4', band: null, tip: '#ffe2a0', tipAmt: 0.3 },
    shadow: { name: 'Shadow', coat: '#2c2732', coat2: '#221e28', white: '#8a7e98', dark: '#100e13', earIn: '#5a4a6a', ring: '#9a4cff', mark: '#9a4cff', eye: '#c88aff', nose: '#0a080c', tailTip: '#b48ae8', band: null, tip: '#5a5068', tipAmt: 0.35 },
    silver: { name: 'Silver', coat: '#3c3c44', coat2: '#2e2e36', white: '#eeeef2', dark: '#141418', earIn: '#d8d4dc', ring: '#141418', mark: null, eye: '#f2c040', nose: '#101012', tailTip: '#ffffff', band: null, tip: '#e6eaf0', tipAmt: 0.65 },
  };
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /** The colour of one point of the skin for this coat (before light and shade). */
  function paint(cv, q, jaw) {
    const { x, y, z, nx, ny, nz, wb } = q, ax = Math.abs(x), sx = Math.sign(x) || 1;
    const g = (k) => wb[k] || 0, gs = (k) => g(k + 'L') + g(k + 'R');
    const head = g('head') + g('jaw'), ear = gs('ear'), torso = g('chest') + g('spine') + g('hips');
    let white = 0, dark = 0, earIn = 0, mark = 0, ring = 0, back = 0;
    if (jaw) white = 1;
    if (head > 0.4) {
      const line = 1.585 - (z - 1.0) * 0.1;
      white = Math.max(white, ss(line + 0.01, line - 0.02, y) * head);
      if (ax > 0.07 && y < 1.6 && z < 1.08) white = Math.max(white, ss(1.6, 1.56, y));
      const ed = Math.hypot(ax - 0.085, y - 1.645, z - 1.1);
      ring = ss(0.046, 0.034, ed);
      // the dark line from the eye to the corner of the mouth
      const t = Math.max(0, Math.min(1, (z - 1.12) / 0.18)), lx = 0.07 - t * 0.03, ly = 1.63 - t * 0.075;
      if (z > 1.1 && z < 1.32) ring = Math.max(ring, ss(0.016, 0.008, Math.hypot(ax - lx, y - ly)) * 0.85);
      // a flame on the brow and sweeps above the eyes (only coats with markings show them)
      mark = Math.max(ss(0.034, 0.02, Math.hypot(x, (y - 1.715) * 0.7, z - 1.06)), ss(0.022, 0.012, Math.hypot(ax - (0.085 + (1.1 - z) * 0.6), y - (1.68 + (1.1 - z) * 0.6))) * ss(1.12, 1.08, z) * ss(0.98, 1.02, z));
    }
    if (ear > 0.4) {
      const ef = nx * sx * 0.29 + nz * 0.96;
      if (ef < -0.1) dark = Math.max(dark, ss(-0.1, -0.35, ef) * 0.9);
      // inside the hollow of the ear: distance from its middle line
      const t = Math.max(0, Math.min(1, (y - 1.725) / 0.245)), cx = 0.09 + t * 0.06, cz = 0.968 - t * 0.04;
      const dh = Math.hypot(ax - cx, z - cz);
      if (ef > 0.1) earIn = ss(0.05 * (1 - t) + 0.012, 0.03 * (1 - t) + 0.004, dh) * ss(0.1, 0.4, ef);
      dark = Math.max(dark, ss(1.9, 1.96, y) * 0.9);
    }
    const neckChest = g('neck') + g('chest');
    if (neckChest > 0.35 && y < 1.5) white = Math.max(white, ss(0.1, 0.45, nz) * ss(0.55, 0.2, ny) * Math.min(1, neckChest * 1.5));
    if (torso > 0.45) { white = Math.max(white, ss(-0.35, -0.7, ny) * 0.75); back = ss(0.45, 0.85, ny); }
    if (gs('thigh') > 0.4 && nx * sx < -0.3) white = Math.max(white, 0.55);
    const legF = gs('fore') + gs('wrist') + gs('fpaw'), legH = gs('shin') + gs('hock') + gs('hpaw');
    if (legF > 0.3) dark = Math.max(dark, ss(0.66, 0.42, y) * Math.min(1, legF * 1.4), nz > 0.35 && y < 0.82 ? ss(0.35, 0.7, nz) * 0.8 : 0);
    if (legH > 0.3) dark = Math.max(dark, ss(0.5, 0.3, y) * Math.min(1, legH * 1.4));
    const col = new T.Color(cv.coat);
    col.lerp(new T.Color(cv.coat2), back * 0.7);
    col.lerp(new T.Color(cv.white), white);
    col.lerp(new T.Color(cv.dark), dark);
    col.lerp(new T.Color(cv.earIn), earIn);
    if (cv.mark) col.lerp(new T.Color(cv.mark), mark);
    col.lerp(new T.Color(cv.ring), ring);
    return col;
  }

  /* ---------------------------------------------------------------- the nine tails */
  const NB = 6, NR = 40, RS = 12;
  function tailShape() {
    const out = [], root = REST.tail;
    for (let i = 0; i < 9; i++) {
      const o = i - 4, ao = Math.abs(o), layer = (i * 4) % 3 - 1;
      const L = 1.95 * (1 - ao * 0.02), p0 = 24 + layer * 6, p1 = 72 - ao * 6, y0 = o * 0.17, y1 = o * 0.25;
      const pts = []; let x = root[0] + o * 0.012, y = root[1] + layer * 0.02, z = root[2];
      pts.push(new THREE_V(x, y, z));
      const n = 14;
      for (let k = 1; k <= n; k++) {
        const t = k / n, pit = (p0 + (p1 - p0) * (0.6 * t + 0.4 * t * t)) * (Math.PI / 180), yaw = y0 + (y1 - y0) * t, st = L / n;
        x += Math.sin(yaw) * Math.cos(pit) * st; y += Math.sin(pit) * st; z -= Math.cos(yaw) * Math.cos(pit) * st;
        pts.push(new THREE_V(x, y, z));
      }
      out.push(pts);
    }
    return out;
  }
  let THREE_V = null;
  function tailsGeo() {
    const shapes = tailShape(), P = [], CB = [], FL = [], TT = [], SI = [], SW = [], I = [], bones = [];
    shapes.forEach((pts, i) => {
      const curve = new T.CatmullRomCurve3(pts), fr = curve.computeFrenetFrames(NR, false), base = P.length / 3;
      const chain = [];
      for (let j = 0; j < NB; j++) chain.push(curve.getPointAt(j / (NB - 1)).toArray());
      bones.push(chain);
      const rmax = 0.12 - Math.abs(i - 4) * 0.004;
      for (let r = 0; r <= NR; r++) {
        const t = r / NR, c = curve.getPointAt(t), tg = curve.getTangentAt(t), nn = fr.normals[r], bb = fr.binormals[r];
        const rad = 0.05 * (1 - t) * (1 - t) + rmax * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(t, 0.995), 1.3)), 0.55) + 0.002;
        const f = t * (NB - 1), j0 = Math.min(NB - 2, Math.floor(f)), w1 = f - j0;
        for (let s = 0; s < RS; s++) {
          const a = (s / RS) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
          P.push(c.x + (nn.x * ca + bb.x * sa) * rad, c.y + (nn.y * ca + bb.y * sa) * rad, c.z + (nn.z * ca + bb.z * sa) * rad);
          CB.push(tg.x, tg.y - 0.25, tg.z);
          FL.push(0.07 + 0.08 * Math.sin(Math.PI * Math.min(1, t * 1.05)) + 0.02);
          TT.push(t);
          SI.push(i * NB + j0, i * NB + j0 + 1, 0, 0); SW.push(1 - w1, w1, 0, 0);
        }
      }
      for (let r = 0; r < NR; r++) for (let s = 0; s < RS; s++) {
        const a = base + r * RS + s, a1 = base + r * RS + ((s + 1) % RS), b = a + RS, b1 = a1 + RS;
        I.push(a, a1, b, a1, b1, b);
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    // fur along each tail: flattened against it, toward the tip
    const nrm = g.getAttribute('normal');
    for (let a = 0; a < CB.length / 3; a++) {
      const nx = nrm.getX(a), ny = nrm.getY(a), nz = nrm.getZ(a); let cx = CB[a * 3], cy = CB[a * 3 + 1], cz = CB[a * 3 + 2];
      const d = cx * nx + cy * ny + cz * nz; cx -= nx * d; cy -= ny * d; cz -= nz * d; const l = Math.hypot(cx, cy, cz) || 1;
      CB[a * 3] = cx / l; CB[a * 3 + 1] = cy / l; CB[a * 3 + 2] = cz / l;
    }
    g.setAttribute('comb', new T.Float32BufferAttribute(CB, 3)); g.setAttribute('furLen', new T.Float32BufferAttribute(FL, 1));
    g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(SI), 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4));
    return { g, TT, bones };
  }

  /* ---------------------------------------------------------------- fur: the shader that draws the strands */
  const HASH = 'float kHash(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}\n' +
    // one strand of fur per grid cell, set off from the centre by a random amount so no rows show
    'bool kStrand(vec3 q, float s, float clump){vec3 c=floor(q);float len=mix(0.62,1.0,kHash(c+s))*mix(0.8,1.0,clump);if(uH>len)return false;' +
    'vec3 j=vec3(kHash(c+s+7.1),kHash(c+s+3.7),kHash(c+s+11.3))-0.5;float rad=0.48*(1.0-uH/len)+0.08;return length(fract(q)-0.5-j*0.5)<rad;}\n';
  const FUR_FRAG = `
  float kClump = kHash(floor(vRoot * uDen * 0.2) + 17.0);
  if (uH > 0.0) {
    vec3 q = vRoot * uDen;
    if (!kStrand(q, 0.0, kClump) && !kStrand(q + 0.5, 31.0, kClump)) discard;
  }
  float kShade = mix(0.42, 1.0, smoothstep(0.0, 0.85, uH));
  diffuseColor.rgb = mix(diffuseColor.rgb, uTip, uTipAmt * smoothstep(0.5, 1.0, uH)) * kShade * mix(0.9, 1.06, kClump);
`;
  const furMats = new Map();
  /** The materials for one coat: the bare skin and every layer of fur above it. */
  function furSet(cv, den, key) {
    const k = key + '|' + den;
    if (furMats.has(k)) return furMats.get(k);
    const list = [];
    for (let l = 0; l <= LAYERS; l++) {
      const h = l / LAYERS, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
      const tip = new T.Color(cv.tip);
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uH = { value: h }; sh.uniforms.uDen = { value: den }; sh.uniforms.uTip = { value: tip }; sh.uniforms.uTipAmt = { value: cv.tipAmt };
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec3 comb;\nattribute float furLen;\nuniform float uH;\nvarying vec3 vRoot;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoot = position;\ntransformed += normal * (furLen * uH) + comb * (furLen * uH * uH * 0.9);');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uH;\nuniform float uDen;\nuniform vec3 uTip;\nuniform float uTipAmt;\nvarying vec3 vRoot;\n' + HASH)
          .replace('#include <color_fragment>', '#include <color_fragment>\n' + FUR_FRAG);
      };
      m.customProgramCacheKey = () => 'kitsuneFur1';
      list.push(m);
    }
    furMats.set(k, list);
    return list;
  }

  /* ---------------------------------------------------------------- building it (once) */
  let SHAPE = null;
  function shape() {
    if (SHAPE) return SHAPE;
    const t0 = performance.now();
    const fb = field(BODY), sb = skin(fb), db = dress(sb, fb, BODY);
    const fj = field(JAW), sj = skin(fj), dj = dress(sj, fj, JAW);
    const tails = tailsGeo();
    SHAPE = { sb, db, sj, dj, tails, ms: performance.now() - t0 };
    K.buildMs = SHAPE.ms; K.tris = (sb.I.length + sj.I.length) / 3 + tails.g.index.count / 3;
    return SHAPE;
  }
  const geoCache = new Map();
  /** The body, jaw and tail skins with this coat's colours. */
  function coatGeo(coat) {
    if (geoCache.has(coat)) return geoCache.get(coat);
    const cv = COATS[coat] || COATS.white, S = shape();
    const mk = (sk, dr, jaw) => {
      const g = new T.BufferGeometry(), nv = sk.P.length / 3, col = new Float32Array(nv * 3);
      g.setAttribute('position', new T.BufferAttribute(sk.P, 3)); g.setAttribute('normal', new T.BufferAttribute(sk.N, 3)); g.setIndex(sk.I);
      g.setAttribute('comb', new T.BufferAttribute(dr.CB, 3)); g.setAttribute('furLen', new T.BufferAttribute(dr.FL, 1));
      g.setAttribute('skinIndex', new T.BufferAttribute(dr.SI, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(dr.SW, 4));
      for (let a = 0; a < nv; a++) { const c = paint(cv, dr.info[a], jaw).multiplyScalar(dr.AO[a]); col[a * 3] = c.r; col[a * 3 + 1] = c.g; col[a * 3 + 2] = c.b; }
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      return g;
    };
    const body = mk(S.sb, S.db, false), jaw = mk(S.sj, S.dj, true);
    // tails: the coat, a dark band for some coats, then the bright tip
    const tg = S.tails.g.clone(), nv = tg.getAttribute('position').count, col = new Float32Array(nv * 3), nrm = tg.getAttribute('normal');
    const cA = new T.Color(cv.coat), cB = new T.Color(cv.coat2), cT = new T.Color(cv.tailTip), cBand = cv.band ? new T.Color(cv.band) : null, cW = new T.Color(cv.white);
    for (let a = 0; a < nv; a++) {
      const t = S.tails.TT[a], c = cA.clone().lerp(cB, ss(0.1, 0.5, t) * 0.6);
      c.lerp(cW, ss(0.1, -0.6, nrm.getY(a)) * 0.35);
      if (cBand) c.lerp(cBand, ss(0.55, 0.68, t) * (1 - ss(0.72, 0.78, t)));
      c.lerp(cT, ss(0.72, 0.84, t));
      c.multiplyScalar(0.8 + 0.2 * ss(0, 0.15, t));
      col[a * 3] = c.r; col[a * 3 + 1] = c.g; col[a * 3 + 2] = c.b;
    }
    tg.setAttribute('color', new T.BufferAttribute(col, 3));
    const out = { body, jaw, tails: tg, cv };
    geoCache.set(coat, out);
    return out;
  }

  /** A canvas picture of an eye, wrapped round a ball so the iris looks out along +Z. */
  const eyeTex = {};
  function eyeMap(color) {
    if (eyeTex[color]) return eyeTex[color];
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = '#1a0f08'; g.fillRect(0, 0, 256, 128);
    const cx = 64, cy = 64, R = 30;
    const gr = g.createRadialGradient(cx, cy, 2, cx, cy, R);
    gr.addColorStop(0, '#ffe9a8'); gr.addColorStop(0.35, color); gr.addColorStop(0.85, color); gr.addColorStop(1, '#3a2008');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(80,40,0,0.35)'; g.lineWidth = 1;
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6); g.lineTo(cx + Math.cos(a) * (R - 2), cy + Math.sin(a) * (R - 2)); g.stroke(); }
    g.fillStyle = '#050302'; g.beginPath(); g.ellipse(cx, cy, 3.6, 19, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(cx - 9, cy - 10, 4, 3, -0.5, 0, Math.PI * 2); g.fill();
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    eyeTex[color] = tx;
    return tx;
  }

  /* ---------------------------------------------------------------- one fox */
  function make(variant) {
    lib = N3.lib; T = lib.T; THREE_V = T.Vector3;
    const [coat, rider] = String(variant || 'white').split('.');
    const G = coatGeo(COATS[coat] ? coat : 'white'), cv = G.cv;
    const root = new T.Group(), b = {}, bl = [];
    for (const [n, p, pos] of BONES) {
      const bn = new T.Bone(); bn.name = n; b[n] = bn; bl.push(bn);
      const pp = p ? REST[p] : [0, 0, 0]; bn.position.set(pos[0] - pp[0], pos[1] - pp[1], pos[2] - pp[2]);
      if (p) b[p].add(bn); else root.add(bn);
    }
    // a chain of bones along every tail
    const S = shape(), tb = [];
    S.tails.bones.forEach((chain) => chain.forEach((pt, j) => {
      const bn = new T.Bone(), parent = j ? tb[tb.length - 1] : b.tail, pw = j ? chain[j - 1] : REST.tail;
      bn.position.set(pt[0] - pw[0], pt[1] - pw[1], pt[2] - pw[2]); parent.add(bn); tb.push(bn);
    }));
    root.updateMatrixWorld(true);
    const skel = new T.Skeleton(bl), tskel = new T.Skeleton(tb);
    const fur = furSet(cv, 105, 'b' + coat), tfur = furSet(cv, 80, 't' + coat);
    const layer = (geo, mats, sk, bind) => {
      let first = null;
      mats.forEach((m) => {
        const o = new T.SkinnedMesh(geo, m); o.frustumCulled = false; root.add(o);
        if (!first) { o.bind(sk); first = o; } else o.bind(sk, first.bindMatrix);
      });
    };
    layer(G.body, fur, skel); layer(G.tails, tfur, tskel);
    // the lower jaw moves with its own bone
    const jg = G.jaw.clone(), jr = REST.jaw;
    jg.translate(-jr[0], -jr[1], -jr[2]); jg.deleteAttribute('skinIndex'); jg.deleteAttribute('skinWeight');
    for (const m of fur) { const o = new T.Mesh(jg, m); o.frustumCulled = false; b.jaw.add(o); }
    // eyes, nose, mouth, teeth, whiskers and claws
    const at = (bn, x, y, z) => { const r = REST[bn]; return [x - r[0], y - r[1], z - r[2]]; };
    const put = (bn, o, x, y, z) => { o.position.set(...at(bn, x, y, z)); b[bn].add(o); return o; };
    const phys = (o) => new T.MeshPhysicalMaterial(o);
    const eyeM = phys({ map: eyeMap(cv.eye), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.02 });
    const lid = phys({ color: cv.ring, roughness: 0.5 }), noseM = phys({ color: cv.nose, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });
    for (const s of [1, -1]) {
      const e = put('head', new T.Mesh(new T.SphereGeometry(0.027, 24, 16), eyeM), s * 0.085, 1.645, 1.094); e.rotation.y = s * 0.55; e.rotation.x = -0.05;
      const lr = put('head', new T.Mesh(new T.TorusGeometry(0.026, 0.0055, 8, 28), lid), s * 0.087, 1.646, 1.098); lr.rotation.y = s * 0.55;
      lr.scale.set(1.12, 0.78, 1);
      put('head', new T.Mesh(new T.SphereGeometry(0.0065, 8, 6), phys({ color: '#050404', roughness: 0.6 })), s * 0.013, 1.536, 1.415).scale.set(1.3, 0.8, 0.6);
      for (let w = 0; w < 4; w++) {
        const wm = new T.Mesh(new T.CylinderGeometry(0.0016, 0.0008, 0.17, 4), phys({ color: '#f4efe6', roughness: 0.5 }));
        const g = new T.Group(); g.add(wm); wm.position.y = 0.085;
        g.rotation.set(0.3 + w * 0.12, 0, -s * (1.25 + w * 0.12)); g.rotation.order = 'YXZ'; g.rotation.y = -s * 0.45;
        put('head', g, s * 0.04, 1.54 - w * 0.008, 1.3 - w * 0.012);
      }
      // canine teeth, seen when the mouth opens
      const tooth = phys({ color: '#f8f2e6', roughness: 0.3 });
      const up = put('head', new T.Mesh(new T.ConeGeometry(0.009, 0.034, 6), tooth), s * 0.03, 1.488, 1.3); up.rotation.x = Math.PI;
      put('jaw', new T.Mesh(new T.ConeGeometry(0.008, 0.03, 6), tooth), s * 0.028, 1.52, 1.27);
    }
    const nose = put('head', new T.Mesh(new T.SphereGeometry(0.036, 18, 12), noseM), 0, 1.542, 1.392); nose.scale.set(1, 0.75, 0.75);
    put('head', new T.Mesh(new T.SphereGeometry(0.06, 14, 10), phys({ color: '#4a1414', roughness: 0.6 })), 0, 1.5, 1.2).scale.set(0.9, 0.4, 2.4);
    put('jaw', new T.Mesh(new T.SphereGeometry(0.045, 12, 8), phys({ color: '#c8606a', roughness: 0.45, clearcoat: 0.5 })), 0, 1.52, 1.16).scale.set(0.9, 0.28, 2.4);
    const claw = phys({ color: '#2a2420', roughness: 0.35 });
    for (const s of [1, -1]) for (const [pb, z] of [['fpaw', 0.535], ['hpaw', -0.7]]) {
      const S2 = s > 0 ? 'L' : 'R';
      for (let c = 0; c < 4; c++) { const cl = put(pb + S2, new T.Mesh(new T.ConeGeometry(0.008, 0.035, 5), claw), s * (pb === 'fpaw' ? 0.15 : 0.16) + (c - 1.5) * 0.022, 0.025, z + 0.075 - Math.abs(c - 1.5) * 0.012); cl.rotation.x = 1.9; }
    }
    // a sacred rope with paper charms and a bell round the neck
    const rope = new T.Mesh(new T.TorusGeometry(0.235, 0.045, 12, 44), phys({ map: ropeMap(), roughness: 0.85 }));
    const rp = put('neck', rope, 0, 1.37, 0.72); rp.rotation.x = -0.82;
    const paper = phys({ color: '#fbfaf6', roughness: 0.7, side: T.DoubleSide });
    for (const off of [-0.11, 0, 0.11]) {
      const zg = new T.Group();
      for (let q = 0; q < 4; q++) { const pc = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.004), paper); pc.position.set(((q % 2) - 0.5) * 0.026, -q * 0.045, 0); zg.add(pc); }
      put('neck', zg, off, 1.2 + Math.abs(off) * 0.25, 0.9 - Math.abs(off) * 0.3).rotation.y = off * 2.2;
    }
    put('neck', new T.Mesh(new T.SphereGeometry(0.045, 16, 12), phys({ color: '#d8ad4c', metalness: 1, roughness: 0.25 })), 0, 1.15, 0.9);
    // the seat and rider
    const silk = phys({ color: '#a8221c', roughness: 0.45, sheen: 1, sheenColor: '#ff8a70', sheenRoughness: 0.4 }), gold = phys({ color: '#d8ad4c', metalness: 1, roughness: 0.3 });
    const cloth = new T.Mesh(new T.CylinderGeometry(1, 1, 0.56, 36, 1, true, Math.PI - 1.45, 2.9), silk);
    cloth.material.side = T.DoubleSide;
    put('chest', cloth, 0, 1.03, 0.2).rotation.x = Math.PI / 2; cloth.scale.set(0.37, 1, 0.45);
    for (const s of [1, -1]) {
      const e = put('chest', new T.Mesh(new T.BoxGeometry(0.02, 0.022, 0.57), gold), s * 0.365, 1.09, 0.2); e.rotation.z = s * 0.25;
      for (let q = 0; q < 3; q++) { const ts = put('chest', new T.Mesh(new T.ConeGeometry(0.018, 0.09, 6), silk), s * 0.37, 1.04, 0.0 + q * 0.2); ts.rotation.z = Math.PI; }
    }
    const seat = put('chest', new T.Mesh(new T.SphereGeometry(0.15, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), phys({ color: '#1a1210', roughness: 0.25, clearcoat: 1 })), 0, 1.45, 0.2); seat.scale.set(1, 0.32, 1.25);
    let rid = null;
    const look = /^L(\d+)$/.exec(rider || '');
    if (look && N3.LOOKS[+look[1]]) {
      rid = lib.makeNinja(null, N3.LOOKS[+look[1]]);
      put('chest', rid, 0, 1.49, 0.2);
      lib.poseNinja(rid, Beast3D.RIDER.RIDE);
    }
    const rest = {}; for (const n in b) rest[n] = b[n].position.clone();
    const trest = tb.map((x) => x.position.clone());
    root.userData = { kind: 'kitsune', K: { b, rest, tb, trest, rider: rid } };
    return root;
  }
  let ropeTx = null;
  function ropeMap() {
    if (ropeTx) return ropeTx;
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32;
    const g = cv.getContext('2d'); g.fillStyle = '#cdb478'; g.fillRect(0, 0, 256, 32);
    for (let i = -4; i < 40; i++) { g.fillStyle = i % 2 ? '#a88c50' : '#dcc48a'; g.beginPath(); g.moveTo(i * 8, 0); g.lineTo(i * 8 + 8, 0); g.lineTo(i * 8 + 18, 32); g.lineTo(i * 8 + 10, 32); g.fill(); }
    ropeTx = new T.CanvasTexture(cv); ropeTx.colorSpace = T.SRGBColorSpace; ropeTx.wrapS = ropeTx.wrapT = T.RepeatWrapping; ropeTx.repeat.set(6, 1);
    return ropeTx;
  }

  /* ---------------------------------------------------------------- poses */
  const cyc = (x) => ((x % 1) + 1) % 1;
  /** One leg through a gallop: forward swing (+ = foot forward) and how bent it is. */
  function stride(t, phase) {
    const q = cyc(t - phase), ST = 0.34;
    if (q < ST) return { ang: 0.5 * (1 - (2 * q) / ST), flex: 0, push: q / ST };
    const u = (q - ST) / (1 - ST);
    return { ang: -0.5 + 1.0 * (0.5 - 0.5 * Math.cos(Math.PI * u)), flex: Math.sin(Math.PI * Math.min(1, u * 1.15)), push: 0 };
  }
  function legsGallop(b, t) {
    for (const [S, ph] of [['L', 0.42], ['R', 0.5]]) {
      const g = stride(t, ph);
      b['scap' + S].rotation.x = -g.ang * 0.75;
      b['arm' + S].rotation.x = -g.ang * 0.35 - g.flex * 0.25;
      b['fore' + S].rotation.x = g.flex * 1.15;
      b['wrist' + S].rotation.x = g.flex * 1.7 - g.push * g.push * 0.35;
      b['fpaw' + S].rotation.x = -g.push * 0.25;
    }
    for (const [S, ph] of [['L', 0.0], ['R', 0.08]]) {
      const g = stride(t, ph);
      b['thigh' + S].rotation.x = -g.ang * 0.95 + 0.05;
      b['shin' + S].rotation.x = g.flex * 0.85 - g.push * 0.15;
      b['hock' + S].rotation.x = -g.flex * 1.0 + g.push * 0.35;
      b['hpaw' + S].rotation.x = g.flex * 0.6 - g.push * 0.3;
    }
  }
  function tailsPose(J, mode, t) {
    J.tb.forEach((bn, n) => {
      const i = Math.floor(n / NB), j = n % NB, o = i - 4;
      bn.position.copy(J.trest[n]); bn.rotation.set(0, 0, 0);
      const w = Math.sin(Math.PI * 2 * t + i * 0.9 - j * 0.7);
      if (mode === 'run') {
        if (j === 0) { bn.rotation.x = -0.55; bn.rotation.y = -o * 0.07; }
        else { bn.rotation.x = -0.06 + 0.07 * w; bn.rotation.y = 0.06 * Math.cos(Math.PI * 2 * t + i - j * 0.6); }
      } else if (mode === 'howl') {
        if (j === 0) { bn.rotation.x = 0.18; bn.rotation.y = o * 0.05; }
        else bn.rotation.y = 0.03 * w;
      } else if (mode === 'sit') {
        if (j === 0) { bn.rotation.x = -0.9; bn.rotation.y = o * 0.04; }
        else bn.rotation.x = -0.12;
      } else { bn.rotation.y = 0.05 * w; bn.rotation.x = 0.03 * Math.cos(Math.PI * 2 * t + i * 1.3 - j * 0.6); }
    });
  }
  function pose(m, p) {
    const J = m.userData.K, b = J.b, t = p.t || 0, a = p.a, s2 = Math.sin(Math.PI * 2 * t);
    for (const n in b) { b[n].rotation.set(0, 0, 0); b[n].position.copy(J.rest[n]); }
    let rider = Beast3D.RIDER.RIDE, tm = 'idle';
    if (a === 'run') {
      legsGallop(b, t);
      const gth = Math.cos(Math.PI * 2 * (t - 0.9));
      b.hips.position.y += -0.04 + 0.06 * gth; b.hips.rotation.x = -0.07 * Math.sin(Math.PI * 2 * (t - 0.1));
      b.spine.rotation.x = 0.06 * gth; b.chest.rotation.x = -0.05 * gth;
      b.neck.rotation.x = 0.34 + 0.07 * Math.sin(Math.PI * 2 * (t + 0.15)); b.head.rotation.x = -0.3 - 0.07 * Math.sin(Math.PI * 2 * (t + 0.15));
      b.earL.rotation.x = b.earR.rotation.x = -0.5;
      rider = Beast3D.RIDER.LEAN; tm = 'run';
    } else if (a === 'attack') {
      const f = Math.round(t * 4) % 4, lunge = [-0.06, 0.14, 0.16, 0.05][f];
      b.hips.position.z += lunge; b.hips.position.y += [-0.05, 0, -0.02, -0.02][f];
      b.neck.rotation.x = [-0.12, 0.42, 0.55, 0.2][f]; b.head.rotation.x = [0.05, -0.12, 0.12, 0][f];
      b.jaw.rotation.x = [0.05, 0.55, 0.06, 0.15][f];
      b.armL.rotation.x = [0, -0.5, -0.65, -0.2][f]; b.foreL.rotation.x = [0, 0.8, 0.95, 0.3][f]; b.wristL.rotation.x = [0, 0.6, 0.7, 0.2][f];
      b.thighL.rotation.x = b.thighR.rotation.x = [0.12, -0.12, -0.15, 0][f];
      b.earL.rotation.x = b.earR.rotation.x = [-0.3, -0.55, -0.55, -0.3][f];
      rider = Beast3D.RIDER.SLASH; tm = 'howl';
    } else if (a === 'howl') {
      b.neck.rotation.x = -0.55; b.head.rotation.x = -0.75; b.jaw.rotation.x = 0.38;
      b.earL.rotation.x = b.earR.rotation.x = -0.25; b.hips.position.y -= 0.03;
      b.thighL.rotation.x = b.thighR.rotation.x = 0.1; b.shinL.rotation.x = b.shinR.rotation.x = 0.12;
      tm = 'howl';
    } else if (a === 'sit') {
      b.hips.position.y -= 0.42; b.hips.position.z += 0.05; b.hips.rotation.x = 0.7; b.spine.rotation.x = -0.2; b.chest.rotation.x = -0.25;
      b.neck.rotation.x = -0.3; b.head.rotation.x = 0.1;
      for (const S of ['L', 'R']) { b['thigh' + S].rotation.x = -1.1; b['shin' + S].rotation.x = 2.1; b['hock' + S].rotation.x = -1.4; b['hpaw' + S].rotation.x = 0.4; b['scap' + S].rotation.x = 0.45; b['arm' + S].rotation.x = 0.2; }
      tm = 'sit';
    } else {
      b.neck.rotation.x = 0.03 * s2; b.head.rotation.y = 0.16 * s2; b.head.rotation.x = -0.03 * s2;
      b.chest.position.y += 0.006 * s2;
      if (Math.round(t * 4) % 4 === 2) b.earL.rotation.z = -0.3;
    }
    tailsPose(J, tm, t);
    if (J.rider) lib.poseNinja(J.rider, rider);
  }

  /* ---------------------------------------------------------------- registering the fox as a 3D figure */
  K.COATS = COATS;
  K.make = make;
  K.pose = pose;
  K.shape = () => { lib = N3.lib; T = lib.T; THREE_V = T.Vector3; return shape(); };
  N3.ANIMS.kitsune = {
    box: [284, 250, 142, 188], shadow: 3.4, outline: 0.12,
    anims: {
      idle: { n: 4, dirs: 16, pose: (f) => ({ a: 'idle', t: f / 4 }) },
      walk: { n: 8, dirs: 16, pose: (f) => ({ a: 'run', t: f / 8 }) },
      run: { n: 8, dirs: 16, pose: (f) => ({ a: 'run', t: f / 8 }) },
      attack: { n: 4, dirs: 16, pose: (f) => ({ a: 'attack', t: f / 4 }) },
      howl: { n: 1, dirs: 16, pose: () => ({ a: 'howl', t: 0 }) },
      sit: { n: 1, dirs: 16, pose: () => ({ a: 'sit', t: 0 }) },
      death: { n: 1, dirs: 16, pose: () => ({ a: 'howl', t: 0 }) },
    },
    variants: { '': () => make('white') },
    variantOf: (v) => () => make(v),
    apply: (m, p) => pose(m, p),
  };
  return K;
})();
