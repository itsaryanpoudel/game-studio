/* ======================= RENDERER · TERRAIN CHUNKS ====================== */
/* The ground is painted pixel by pixel into 256-pixel chunks, only when a chunk
   comes into view. Chunks that haven't been seen for a while are released, and
   the total number kept is capped, because iPad Safari limits canvas memory. */
const SCRATCH_T = new Int32Array(4), SCRATCH_W = new Float32Array(4), SCRATCH_S = new Float32Array(4);

function rasterTri(Q, ax, ay, au, av, al, bx, by, bu, bv, bl, cx, cy, cu, cv, cl, X0, Y0) {
  const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  if (det > -1e-6 && det < 1e-6) return;
  const id = 1 / det, e1x = bx - ax, e1y = by - ay, e2x = cx - ax, e2y = cy - ay;
  const dux = ((bu - au) * e2y - (cu - au) * e1y) * id, duy = ((cu - au) * e1x - (bu - au) * e2x) * id;
  const dvx = ((bv - av) * e2y - (cv - av) * e1y) * id, dvy = ((cv - av) * e1x - (bv - av) * e2x) * id;
  const dlx = ((bl - al) * e2y - (cl - al) * e1y) * id, dly = ((cl - al) * e1x - (bl - al) * e2x) * id;
  const SZ = Q.SZ;
  const ymin = Math.min(ay, by, cy), ymax = Math.max(ay, by, cy);
  let py0 = Math.floor(ymin), py1 = Math.ceil(ymax) - 1;
  if (py0 < 0) py0 = 0;
  if (py1 > SZ - 1) py1 = SZ - 1;
  if (py0 > py1) return;
  const buf = Q.buf, ter = Q.ter, uni = Q.uni, N = Q.N, TR = Q.TR, TG = Q.TG, TB = Q.TB, TH = Q.TH, NA = Q.NA, NB = Q.NB, FOAM = Q.FOAM;
  const tys = SCRATCH_T, tws = SCRATCH_W, trw = SCRATCH_S;
  for (let py = py0; py <= py1; py++) {
    let yc = py + 0.5;
    if (yc < ymin) yc = ymin; else if (yc > ymax) yc = ymax;
    let xl = 1e9, xr = -1e9;
    if ((ay <= yc && by >= yc) || (by <= yc && ay >= yc)) {
      if (ay === by) { xl = Math.min(xl, ax, bx); xr = Math.max(xr, ax, bx); }
      else { const x = ax + ((yc - ay) * (bx - ax)) / (by - ay); if (x < xl) xl = x; if (x > xr) xr = x; }
    }
    if ((by <= yc && cy >= yc) || (cy <= yc && by >= yc)) {
      if (by === cy) { xl = Math.min(xl, bx, cx); xr = Math.max(xr, bx, cx); }
      else { const x = bx + ((yc - by) * (cx - bx)) / (cy - by); if (x < xl) xl = x; if (x > xr) xr = x; }
    }
    if ((cy <= yc && ay >= yc) || (ay <= yc && cy >= yc)) {
      if (cy === ay) { xl = Math.min(xl, cx, ax); xr = Math.max(xr, cx, ax); }
      else { const x = cx + ((yc - cy) * (ax - cx)) / (ay - cy); if (x < xl) xl = x; if (x > xr) xr = x; }
    }
    if (xl > xr) continue;
    let px0 = Math.floor(xl), px1 = Math.ceil(xr) - 1;
    if (px1 < px0) px1 = px0;
    if (px0 < 0) px0 = 0;
    if (px1 > SZ - 1) px1 = SZ - 1;
    if (px0 > px1) continue;
    const fx = px0 + 0.5 - ax, fy = py + 0.5 - ay;
    let u = au + dux * fx + duy * fy, v = av + dvx * fx + dvy * fy, l = al + dlx * fx + dly * fy;
    const rowT = ((Y0 + py) & 255) << 8;
    let o4 = (py * SZ + px0) << 2;
    for (let px = px0; px <= px1; px++, o4 += 4, u += dux, v += dvx, l += dlx) {
      const t = rowT | ((X0 + px) & 255);
      let ti = u | 0, tj = v | 0;
      if (u < 0) ti = 0; else if (ti >= N) ti = N - 1;
      if (v < 0) tj = 0; else if (tj >= N) tj = N - 1;
      const k = tj * N + ti;
      let r, g, b;
      if (uni[k] === 1) {
        const ty = ter[k], o = (ty << 16) | t;
        if (ty > 1) { r = TR[o] * l; g = TG[o] * l; b = TB[o] * l; } else { r = TR[o]; g = TG[o]; b = TB[o]; }
      } else {
        const a = u - 0.5 + NA[t], bb = v - 0.5 + NB[t];
        let i0 = Math.floor(a), j0 = Math.floor(bb);
        const fa = a - i0, fb = bb - j0;
        let i1 = i0 + 1, j1 = j0 + 1;
        if (i0 < 0) i0 = 0; else if (i0 > N - 1) i0 = N - 1;
        if (i1 < 0) i1 = 0; else if (i1 > N - 1) i1 = N - 1;
        if (j0 < 0) j0 = 0; else if (j0 > N - 1) j0 = N - 1;
        if (j1 < 0) j1 = 0; else if (j1 > N - 1) j1 = N - 1;
        const t00 = ter[j0 * N + i0], t10 = ter[j0 * N + i1], t01 = ter[j1 * N + i0], t11 = ter[j1 * N + i1];
        const w00 = (1 - fa) * (1 - fb), w10 = fa * (1 - fb), w01 = (1 - fa) * fb, w11 = fa * fb;
        tys[0] = t00; tws[0] = w00;
        let n = 1;
        if (t10 === tys[0]) tws[0] += w10; else { tys[n] = t10; tws[n] = w10; n++; }
        { let q = 0; for (; q < n; q++) if (tys[q] === t01) { tws[q] += w01; break; } if (q === n) { tys[n] = t01; tws[n] = w01; n++; } }
        { let q = 0; for (; q < n; q++) if (tys[q] === t11) { tws[q] += w11; break; } if (q === n) { tys[n] = t11; tws[n] = w11; n++; } }
        let rawWater = 0;
        for (let q = 0; q < n; q++) if (tys[q] <= 1) rawWater += tws[q];
        if (rawWater > 0.999) {
          for (let q = 0; q < n; q++) trw[q] = tws[q];
        } else {
          let m = -1;
          for (let q = 0; q < n; q++) { const s = tws[q] + TH[(tys[q] << 16) | t] * 0.45; trw[q] = s; if (s > m) m = s; }
          let tw = 0;
          for (let q = 0; q < n; q++) { let s = trw[q] - m + 0.2; if (s < 0) s = 0; trw[q] = s; tw += s; }
          for (let q = 0; q < n; q++) trw[q] /= tw;
        }
        const wet = rawWater > 0 ? 1 - 0.28 * Math.min(1, rawWater * 2.2) : 1;
        r = 0; g = 0; b = 0;
        let water = 0;
        for (let q = 0; q < n; q++) {
          const wq = trw[q];
          if (wq <= 0) continue;
          const ty = tys[q], o = (ty << 16) | t;
          if (ty <= 1) { r += TR[o] * wq; g += TG[o] * wq; b += TB[o] * wq; water += wq; }
          else { const f = l * wet * wq; r += TR[o] * f; g += TG[o] * f; b += TB[o] * f; }
        }
        if (water > 0.02 && water < 0.98) {
          let fo = 1 - Math.abs(water - 0.5) * 4.2;
          if (fo > 0) { fo *= FOAM[t] * 0.62; r += (246 - r) * fo; g += (250 - g) * fo; b += (246 - b) * fo; }
        }
      }
      buf[o4] = r; buf[o4 + 1] = g; buf[o4 + 2] = b; buf[o4 + 3] = 255;
    }
  }
}

/** The land fades into the dark over its last few tiles, so the map has a soft edge rather than a hard cut. */
const EDGE_FADE = [0.06, 0.4, 0.7, 0.9];
function edgeFade(vi, vj, N) {
  const d = Math.min(vi, vj, N - vi, N - vj);
  return d >= EDGE_FADE.length ? 1 : EDGE_FADE[d];
}
/** The same fade at any point of the land (for the quick low-detail ground shown while the detailed ground is drawn). */
function edgeFadeAt(u, v, N) {
  const d = Math.min(u, v, N - u, N - v), n = EDGE_FADE.length;
  if (d >= n) return 1;
  const a = Math.max(0, Math.floor(d)), f = d - a, lo = EDGE_FADE[a], hi = a + 1 < n ? EDGE_FADE[a + 1] : 1;
  return lo + (hi - lo) * f;
}
class TerrainRenderer {
  constructor(map, world) {
    this.map = map; this.world = world;
    const N = map.N, R = CONFIG.render;
    this.CS = R.chunkPx; this.PAD = R.chunkPad; this.SZ = this.CS + 2 * this.PAD; this.OV = N > 200 ? 20 : R.overviewScale;   // the big quest world keeps its blurry overview small enough for an iPad
    this.minX = -N * 32; this.minY = -CONFIG.map.maxElevation * 16 - 8;
    this.cols = Math.ceil((N * 64) / this.CS); this.rows = Math.ceil((N * 32 - this.minY + 8) / this.CS);
    this.chunks = new Array(this.cols * this.rows).fill(null);
    this.empty = new Uint8Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const x0 = this.minX + c * this.CS, y0 = this.minY + r * this.CS;
      const X = clamp(0, x0, x0 + this.CS), Y = clamp(16 * N, y0, y0 + this.CS);
      this.empty[r * this.cols + c] = Math.abs(X) / 32 + Math.abs(Y - 16 * N) / 16 > N + 4 ? 1 : 0;
    }
    this.live = 0; this.pool = []; this.clock = 0; this.need = []; this.rendered = 0;
    const cv = mkCanvas(this.SZ, this.SZ);
    this.img = cv.getContext('2d').createImageData(this.SZ, this.SZ);
    const tex = Art.tex;
    this.Q = { SZ: this.SZ, buf: this.img.data, ter: map.terrain, uni: map.uniform, N, TR: tex.R, TG: tex.G, TB: tex.B, TH: tex.H, NA: tex.NA, NB: tex.NB, FOAM: tex.FOAM };
    this.overview = this.buildOverview();
  }
  buildOverview() {
    const map = this.map, N = map.N, OV = this.OV, avg = Art.tex.avg, V = N + 1, ents = this.world.entities;
    const W = Math.ceil((N * 64) / OV), H = Math.ceil((N * 32 - this.minY + 8) / OV);
    const c = mkCanvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const X = this.minX + (px + 0.5) * OV, Y = this.minY + (py + 0.5) * OV;
      const u = (Y / 16 + X / 32) / 2, v = (Y / 16 - X / 32) / 2;
      if (u < 0 || v < 0 || u >= N || v >= N) continue;
      const i = u | 0, j = v | 0, k = j * N + i, t = map.terrain[k];
      const l = (t <= T.SHALLOW ? 1 : map.light[j * V + i]) * edgeFadeAt(u, v, N);
      let col = avg[t];
      const b = map.blocker[k];
      if (b >= 0 && ents[b].kind === KIND.TREE) col = [42, 70, 30];
      const o = (py * W + px) * 4;
      d[o] = col[0] * l; d[o + 1] = col[1] * l; d[o + 2] = col[2] * l; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  take() {
    if (!this.pool.length && this.live >= CONFIG.render.maxChunks) this.evictLRU();
    this.live++;
    if (this.pool.length) return this.pool.pop();
    const cv = mkCanvas(this.SZ, this.SZ);
    return { c: cv, g: cv.getContext('2d'), used: 0, id: -1 };
  }
  evictLRU() {
    let oldest = null;
    for (const ch of this.chunks) if (ch && ch.used < this.clock && (!oldest || ch.used < oldest.used)) oldest = ch;
    if (!oldest) return;
    this.chunks[oldest.id] = null; this.live--; this.pool.push(oldest);
  }
  /** Frees chunks that haven't been on screen for about half a minute. */
  releaseStale() {
    const limit = this.clock - 1800;
    for (let id = 0; id < this.chunks.length; id++) {
      const ch = this.chunks[id];
      if (ch && ch.used < limit) { this.chunks[id] = null; this.live--; ch.c.width = ch.c.height = 0; }
    }
    for (const ch of this.pool) ch.c.width = ch.c.height = 0;
    this.pool.length = 0;
  }
  dispose() {
    for (const ch of this.chunks) if (ch) ch.c.width = ch.c.height = 0;
    for (const ch of this.pool) ch.c.width = ch.c.height = 0;
    this.chunks.fill(null); this.pool.length = 0; this.live = 0;
    this.overview.width = this.overview.height = 0;
  }
  liveCount() { return this.live; }
  renderChunk(id) {
    const map = this.map, N = map.N, Q = this.Q, V = N + 1, hv = map.hv, lt = map.light;
    const c = id % this.cols, r = (id / this.cols) | 0;
    const X0 = this.minX + c * this.CS - this.PAD, Y0 = this.minY + r * this.CS - this.PAD, SZ = this.SZ;
    Q.buf.fill(0);
    const dMin = Math.max(0, Math.floor(Y0 / 16) - 2), dMax = Math.min(2 * N - 2, Math.ceil((Y0 + SZ + 16 * CONFIG.map.maxElevation) / 16));
    const eMin = Math.max(-(N - 1), Math.floor(X0 / 32) - 1), eMax = Math.min(N - 1, Math.ceil((X0 + SZ) / 32) + 1);
    for (let d = dMin; d <= dMax; d++) {
      let e = eMin;
      if (((d + e) & 1) !== 0) e++;
      for (; e <= eMax; e += 2) {
        const i = (d + e) >> 1, j = (d - e) >> 1;
        if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const k = j * V + i;
        const hN = hv[k], hE = hv[k + 1], hW = hv[k + V], hS = hv[k + V + 1];
        const lN = lt[k] * edgeFade(i, j, N), lE = lt[k + 1] * edgeFade(i + 1, j, N), lW = lt[k + V] * edgeFade(i, j + 1, N), lS = lt[k + V + 1] * edgeFade(i + 1, j + 1, N);
        const nx = e * 32 - X0, ny = d * 16 - hN * 16 - Y0;
        const ex = nx + 32, ey = (d + 1) * 16 - hE * 16 - Y0;
        const sx = nx, sy = (d + 2) * 16 - hS * 16 - Y0;
        const wx = nx - 32, wy = (d + 1) * 16 - hW * 16 - Y0;
        rasterTri(Q, nx, ny, i, j, lN, ex, ey, i + 1, j, lE, wx, wy, i, j + 1, lW, X0, Y0);
        rasterTri(Q, wx, wy, i, j + 1, lW, ex, ey, i + 1, j, lE, sx, sy, i + 1, j + 1, lS, X0, Y0);
      }
    }
    const old = this.chunks[id];
    const entry = this.take();
    entry.stale = false;
    entry.g.putImageData(this.img, 0, 0);
    this.paintOverlay(entry.g, X0, Y0, dMin, dMax, eMin, eMax);
    entry.used = this.clock; entry.id = id;
    this.chunks[id] = entry;
    if (old && old !== entry) { this.live--; old.stale = false; this.pool.push(old); }
    this.rendered++;
  }
  /** Ground decorations, then the soft shadows of trees, bushes and mines. */
  paintOverlay(g, X0, Y0, dMin, dMax, eMin, eMax) {
    const map = this.map, N = map.N, ents = this.world.entities, D = Art.decor;
    const each = (fn) => {
      for (let d = Math.max(0, dMin - 2); d <= Math.min(2 * N - 2, dMax + 1); d++) {
        let e = Math.max(-(N - 1), eMin - 2);
        if (((d + e) & 1) !== 0) e++;
        for (; e <= Math.min(N - 1, eMax + 2); e += 2) {
          const i = (d + e) >> 1, j = (d - e) >> 1;
          if (i >= 0 && j >= 0 && i < N && j < N) fn(i, j, j * N + i);
        }
      }
    };
    const farmAt = this.world.farmAt;
    each((i, j, k) => {
      const bl = map.blocker[k];
      if (farmAt[k] >= 0 || (bl >= 0 && ents[bl].kind === KIND.BUILDING)) return;   // cleared ground under buildings and fields
      if (Math.min(i, j, N - 1 - i, N - 1 - j) < 2) return;                         // nor on the dark rim of the map
      for (let q = map.decorStart[k]; q < map.decorStart[k + 1]; q++) {
        const x = map.decorX[q], y = map.decorY[q], p = isoProject(x, y, map.heightAt(x, y));
        const sp = D[map.decorKind[q]][map.decorVar[q]];
        g.drawImage(sp.c, Math.round(p[0] - X0 - sp.ax), Math.round(p[1] - Y0 - sp.ay));
      }
    });
    each((i, j, k) => {
      const id = map.anchor[k];
      if (id < 0) return;
      const e = ents[id];
      if (e.dead) return;
      if (e.kind === KIND.TREE) {
        if (e.felled || e.amount <= 0) return;
        const sp = Art.spriteFor(e, this.world), sh = sp.shadow;
        g.drawImage(sh.c, Math.round(e.sx + sp.shadowDx - sh.ox - X0), Math.round(e.sy + sp.shadowDy - sh.oy - Y0));
      } else if (e.kind === KIND.GOLD || e.kind === KIND.STONE || e.kind === KIND.BERRY) {
        const sh = Art.smallShadow;
        g.drawImage(sh.c, Math.round(e.sx + 4 - sh.ox - X0), Math.round(e.sy + 1 - sh.oy - Y0));
      }
    });
  }
  /** Draws cached chunks for the visible world rectangle; missing ones get a blurry stand-in until painted. */
  draw(ctx, x0, y0, x1, y1) {
    this.clock++;
    const CS = this.CS, PAD = this.PAD, OV = this.OV, ov = this.overview;
    const c0 = Math.max(0, Math.floor((x0 - this.minX) / CS)), c1 = Math.min(this.cols - 1, Math.floor((x1 - this.minX) / CS));
    const r0 = Math.max(0, Math.floor((y0 - this.minY) / CS)), r1 = Math.min(this.rows - 1, Math.floor((y1 - this.minY) / CS));
    this.need.length = 0;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const id = r * this.cols + c;
      if (this.empty[id]) continue;
      const X = this.minX + c * CS, Y = this.minY + r * CS, ch = this.chunks[id];
      if (ch) { ch.used = this.clock; ctx.drawImage(ch.c, X - PAD, Y - PAD); if (ch.stale) this.need.push(id); continue; }
      const sx = (X - this.minX) / OV, sy = (Y - this.minY) / OV;
      const sw = Math.min(CS / OV, ov.width - sx), sh = Math.min(CS / OV, ov.height - sy);
      if (sw > 0 && sh > 0) ctx.drawImage(ov, sx, sy, sw, sh, X, Y, sw * OV, sh * OV);
      this.need.push(id);
    }
  }
  /** Paints missing chunks, nearest to the screen centre first, within a time budget. */
  work(budgetMs) {
    if (!this.need.length) return 0;
    const t0 = performance.now(), cols = this.cols, CS = this.CS;
    const cx = Camera.x, cy = Camera.y;
    const dist = (id) => { const X = this.minX + (id % cols + 0.5) * CS, Y = this.minY + (((id / cols) | 0) + 0.5) * CS; return (X - cx) ** 2 + (Y - cy) ** 2; };
    this.need.sort((a, b) => dist(a) - dist(b));
    let n = 0;
    for (const id of this.need) {
      if (this.chunks[id] && !this.chunks[id].stale) continue;
      this.renderChunk(id); n++;
      if (performance.now() - t0 > budgetMs) break;
    }
    if (this.clock % 240 === 0) this.releaseStale();
    return n;
  }
  /** Repaints the chunks around something that changed on the ground (a felled tree, an emptied mine). */
  invalidateAround(e) {
    const CS = this.CS, ext = Math.max(2, (e.w || 1) + (e.h || 1)) * 16;
    const x0 = e.sx - 78 - ext, x1 = e.sx + 78 + ext, y0 = e.sy - 54 - ext / 2, y1 = e.sy + 44 + ext / 2;
    const c0 = Math.max(0, Math.floor((x0 - this.minX) / CS)), c1 = Math.min(this.cols - 1, Math.floor((x1 - this.minX) / CS));
    const r0 = Math.max(0, Math.floor((y0 - this.minY) / CS)), r1 = Math.min(this.rows - 1, Math.floor((y1 - this.minY) / CS));
    // keep showing the old picture until the new one is painted in the frame's spare time
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const ch = this.chunks[r * this.cols + c]; if (ch) ch.stale = true; }
    // the blurry overview: paint the tile with its plain ground colour
    const map = this.map, N = map.N, V = N + 1, g = this.overview.getContext('2d'), OV = this.OV;
    for (let j = e.j; j < e.j + e.h; j++) for (let i = e.i; i < e.i + e.w; i++) {
      if (!map.inside(i, j)) continue;
      const t = map.terrain[j * N + i], col = Art.tex.avg[t], l = t <= T.SHALLOW ? 1 : map.light[j * V + i];
      const pts = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => [((x - y) * 32 - this.minX) / OV, ((x + y) * 16 - map.tileElevation(i, j) * 16 - this.minY) / OV]);
      polyPath(g, pts); g.fillStyle = `rgb(${col[0] * l | 0},${col[1] * l | 0},${col[2] * l | 0})`; g.fill();
    }
  }
  /** Paints every chunk in a world rectangle right away (used while loading). */
  prepare(x0, y0, x1, y1) {
    const CS = this.CS;
    const c0 = Math.max(0, Math.floor((x0 - this.minX) / CS)), c1 = Math.min(this.cols - 1, Math.floor((x1 - this.minX) / CS));
    const r0 = Math.max(0, Math.floor((y0 - this.minY) / CS)), r1 = Math.min(this.rows - 1, Math.floor((y1 - this.minY) / CS));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const id = r * this.cols + c;
      if (!this.empty[id] && (!this.chunks[id] || this.chunks[id].stale)) this.renderChunk(id);
    }
  }
}

/* ============================ RENDERER · MINIMAP ============================ */
class Minimap {
  constructor(canvas, world) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.world = world; this.base = null; this.key = ''; this.W = 1; this.H = 1;
    this.dirty = false; this.baseAt = 0; this.unitsAt = 0; this.pings = []; this.fogC = null; this.fogVer = -1; this.tileOf = null;
  }
  /** A red ring on the minimap where something of yours is attacked. */
  ping(x, y) { this.pings.push({ x, y, t: performance.now() }); this.key = ''; }
  resize() {
    const r = this.cv.getBoundingClientRect();
    this.cssW = Math.max(1, r.width); this.cssH = Math.max(1, r.height);
    const W = Math.round(this.cssW * View.dpr), H = Math.round(this.cssH * View.dpr);
    if (W !== this.W || H !== this.H || !this.base) { this.W = W; this.H = H; this.cv.width = W; this.cv.height = H; this.buildBase(); }
    this.key = '';
  }
  buildBase() {
    const map = this.world.map, N = map.N, V = N + 1, W = this.W, H = this.H, avg = Art.tex.avg, ents = this.world.entities;
    if (this.base) this.base.width = this.base.height = 0;
    const c = mkCanvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    const tileOf = (this.tileOf = new Int32Array(W * H).fill(-1));
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const X = ((px + 0.5) / W) * 64 * N - 32 * N, Y = ((py + 0.5) / H) * 32 * N;
      const u = (Y / 16 + X / 32) / 2, v = (Y / 16 - X / 32) / 2;
      if (u < 0 || v < 0 || u >= N || v >= N) continue;
      const i = u | 0, j = v | 0, k = j * N + i, t = map.terrain[k];
      tileOf[py * W + px] = k;
      let col = avg[t], l = t <= T.SHALLOW ? 1 : map.light[j * V + i];
      const b = map.blocker[k];
      if (b >= 0) {
        const kd = ents[b].kind;
        if (kd === KIND.TREE) col = [36, 66, 28];
        else if (kd === KIND.GOLD) { col = [246, 200, 50]; l = 1; }
        else if (kd === KIND.STONE) { col = [196, 192, 182]; l = 1; }
        else if (kd === KIND.BERRY) { col = [190, 60, 110]; l = 1; }
      }
      const o = (py * W + px) * 4;
      d[o] = col[0] * l; d[o + 1] = col[1] * l; d[o + 2] = col[2] * l; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.lineJoin = 'round';
    const dia = () => { g.beginPath(); g.moveTo(W / 2, 1); g.lineTo(W - 1, H / 2); g.lineTo(W / 2, H - 1); g.lineTo(1, H / 2); g.closePath(); };
    dia(); g.strokeStyle = 'rgba(20,14,8,0.95)'; g.lineWidth = 3 * View.dpr; g.stroke();
    dia(); g.strokeStyle = 'rgba(255,240,200,0.35)'; g.lineWidth = 1 * View.dpr; g.stroke();
    this.base = c;
    if (this.fogC) this.fogC.width = this.fogC.height = 0;
    this.fogC = mkCanvas(W, H); this.fogImg = this.fogC.getContext('2d').createImageData(W, H); this.fogVer = -1;
  }
  /** Black over unexplored land, a dim veil over what you cannot see now. */
  refreshFog() {
    const A = Fog.tileA, T = this.tileOf, d = this.fogImg.data, n = this.W * this.H;
    for (let q = 0; q < n; q++) { const k = T[q]; d[q * 4 + 3] = k < 0 ? 0 : A[k] * 0.92; }
    this.fogC.getContext('2d').putImageData(this.fogImg, 0, 0);
    this.fogVer = Fog.ver;
  }
  worldToMini(wx, wy) { const N = this.world.map.N; return [((wx + 32 * N) / (64 * N)) * this.W, (wy / (32 * N)) * this.H]; }
  miniToWorld(cssX, cssY) { const N = this.world.map.N; return [(cssX / this.cssW) * 64 * N - 32 * N, (cssY / this.cssH) * 32 * N]; }
  draw(force, now = 0) {
    if (this.dirty && now - this.baseAt > 2500) { this.dirty = false; this.baseAt = now; this.buildBase(); force = true; }
    if (now - this.unitsAt > 220) { this.unitsAt = now; force = true; }
    if (this.pings.length) force = true;
    const key = `${Camera.x | 0},${Camera.y | 0},${Camera.zoom.toFixed(3)},${View.w},${View.h},${this.world.selection.join('.')}`;
    if (!force && key === this.key) return;
    this.key = key;
    const g = this.g, W = this.W, H = this.H, dpr = View.dpr, world = this.world;
    g.clearRect(0, 0, W, H);
    g.drawImage(this.base, 0, 0);
    const fogOn = Fog.on && Fog.w === world, N = world.map.N, vis0 = Fog.vis[0];
    if (fogOn) { if (this.fogVer !== Fog.ver) this.refreshFog(); g.drawImage(this.fogC, 0, 0); }
    const blds = fogOn ? world.buildings.filter((b) => !b.dead && Fog.seen(0, b)).concat(world.ghosts.filter((q) => q.seen & 1)) : world.buildings;
    for (const e of blds) {
      if (e.kind !== KIND.BUILDING || e.dead) continue;
      const p = this.worldToMini((e.x - e.y) * 32, (e.x + e.y) * 16), s = Math.max(5, (W / 36) * (e.w / 4 + 0.35));
      if (e.type === 'farm') { g.fillStyle = e.dry ? '#9a8458' : '#c9a03e'; g.fillRect(p[0] - s / 2, p[1] - s / 4, s, s / 2); continue; }
      g.fillStyle = '#120a04'; g.fillRect(p[0] - s / 2 - dpr, p[1] - s / 2 - dpr, s + 2 * dpr, s + 2 * dpr);
      g.fillStyle = world.players[e.owner].color.main; g.fillRect(p[0] - s / 2, p[1] - s / 2, s, s);
    }
    const ds = Math.max(2, W / 110), dsA = ds * 0.8;
    for (const u of world.units) {
      if (u.gone || u.dead || u.state === 'dying' || u.inside >= 0) continue;
      if (fogOn && u.owner !== 0 && !vis0[clamp(Math.floor(u.y), 0, N - 1) * N + clamp(Math.floor(u.x), 0, N - 1)]) continue;
      const p = this.worldToMini((u.x - u.y) * 32, (u.x + u.y) * 16);
      if (u.animal && (u.owner < 0 || u.carcass)) {
        g.fillStyle = u.carcass ? '#8a5a40' : u.type === 'sheep' ? '#f4efe2' : u.type === 'deer' ? '#c89a62' : '#6a5040';
        g.fillRect(p[0] - dsA / 2, p[1] - dsA / 2, dsA, dsA);
        continue;
      }
      g.fillStyle = '#0c0703'; g.fillRect(p[0] - ds / 2 - dpr * 0.6, p[1] - ds / 2 - dpr * 0.6, ds + dpr * 1.2, ds + dpr * 1.2);
      g.fillStyle = world.players[u.owner].color.light; g.fillRect(p[0] - ds / 2, p[1] - ds / 2, ds, ds);
    }
    for (const id of world.selection) {
      const e = world.entities[id];
      if (!e || e.dead) continue;
      const p = this.worldToMini((e.x - e.y) * 32, (e.x + e.y) * 16);
      g.strokeStyle = '#fff'; g.lineWidth = 1.5 * dpr; circle(g, p[0], p[1], (world.selection.length > 1 ? 3.5 : 5) * dpr); g.stroke();
    }
    const a = this.worldToMini(Camera.x - View.w / 2 / Camera.zoom, Camera.y - View.h / 2 / Camera.zoom);
    const b = this.worldToMini(Camera.x + View.w / 2 / Camera.zoom, Camera.y + View.h / 2 / Camera.zoom);
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 3 * dpr; g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    g.strokeStyle = '#fffbe8'; g.lineWidth = 1.4 * dpr; g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    for (let q = this.pings.length - 1; q >= 0; q--) {
      const pg = this.pings[q], age = (now - pg.t) / 1000;
      if (age > 3.2 || age < 0) { this.pings.splice(q, 1); continue; }
      const p = this.worldToMini((pg.x - pg.y) * 32, (pg.x + pg.y) * 16);
      for (let r = 0; r < 2; r++) {
        const k = ((age + r * 0.4) % 0.8) / 0.8;
        g.globalAlpha = (1 - k) * (1 - age / 3.2);
        g.strokeStyle = '#ff4a2a'; g.lineWidth = 2.2 * dpr; circle(g, p[0], p[1], (4 + k * 16) * dpr); g.stroke();
      }
      g.globalAlpha = 1;
    }
  }
}

/* ---------- the fog over the map ---------- */
/* A small picture of the whole map (one pixel per 16 screen pixels) holds how dark
   each spot is; drawn stretched with smoothing it gives soft edges. Each pixel knows
   which ground it covers, allowing for hills, so the fog lies on the land. */
class FogLayer {
  constructor(world) {
    const map = world.map, N = (this.N = map.N), S = (this.S = 16);
    this.X0 = -32 * N - S; this.Y0 = -(CONFIG.map.maxElevation + 1) * 16 - S;
    const W = (this.W = Math.ceil((64 * N + 2 * S) / S)), H = (this.H = Math.ceil((32 * N - this.Y0 + S) / S));
    this.c = mkCanvas(W, H); this.g = this.c.getContext('2d'); this.img = this.g.createImageData(W, H);
    this.u = new Float32Array(W * H); this.v = new Float32Array(W * H);
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const X = this.X0 + (px + 0.5) * S, Y = this.Y0 + (py + 0.5) * S;
      let h = 0, u = 0, v = 0;
      for (let it = 0; it < 3; it++) {
        u = ((Y + h * 16) / 16 + X / 32) / 2; v = ((Y + h * 16) / 16 - X / 32) / 2;
        h = u >= 0 && v >= 0 && u < N && v < N ? map.heightAt(u, v) : 0;
      }
      const q = py * W + px;
      this.u[q] = u - 0.5; this.v[q] = v - 0.5;
    }
    this.ver = -1;
  }
  refresh(A) {
    const d = this.img.data, N = this.N, U = this.u, V = this.v, n = this.W * this.H, M = N - 1;
    for (let q = 0; q < n; q++) {
      const u = U[q], v = V[q];
      let a = 255;
      if (u > -1 && v > -1 && u < N && v < N) {
        const i0 = Math.floor(u), j0 = Math.floor(v), fu = u - i0, fv = v - j0;
        const ia = i0 < 0 ? 0 : i0 > M ? M : i0, ib = i0 + 1 > M ? M : i0 + 1 < 0 ? 0 : i0 + 1;
        const ja = j0 < 0 ? 0 : j0 > M ? M : j0, jb = j0 + 1 > M ? M : j0 + 1 < 0 ? 0 : j0 + 1;
        const a0 = A[ja * N + ia] + (A[ja * N + ib] - A[ja * N + ia]) * fu, a1 = A[jb * N + ia] + (A[jb * N + ib] - A[jb * N + ia]) * fu;
        a = a0 + (a1 - a0) * fv;
      }
      d[q * 4 + 3] = a;
    }
    this.g.putImageData(this.img, 0, 0);
  }
  draw(ctx) {
    if (Fog.ver !== this.ver) { this.ver = Fog.ver; this.refresh(Fog.tileA); }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.c, this.X0, this.Y0, this.W * this.S, this.H * this.S);
  }
  dispose() { this.c.width = this.c.height = 0; }
}

/* ============================ RENDERER · FRAME ============================ */
function pointPolyDist(px, py, poly) {
  let inside = false, best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    const dx = xj - xi, dy = yj - yi, L = dx * dx + dy * dy || 1;
    const t = clamp(((px - xi) * dx + (py - yi) * dy) / L, 0, 1);
    best = Math.min(best, Math.hypot(px - (xi + t * dx), py - (yi + t * dy)));
  }
  return inside ? 0 : best;
}

const Renderer = {
  canvas: null, ctx: null, list: [], fish: [], water: [], farms: [], sel: new Set(), shown: [],
  init(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); },
  draw(world, terr, time, reduced, alpha = 0) {
    const ctx = this.ctx, cv = this.canvas, k = View.dpr * Camera.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#050403'; ctx.fillRect(0, 0, cv.width, cv.height);
    const tx = Math.round(cv.width / 2 - Camera.x * k), ty = Math.round(cv.height / 2 - Camera.y * k);
    ctx.setTransform(k, 0, 0, k, tx, ty);
    ctx.imageSmoothingEnabled = true;
    const x0 = -tx / k, y0 = -ty / k, x1 = x0 + cv.width / k, y1 = y0 + cv.height / k;
    terr.draw(ctx, x0, y0, x1, y1);
    const map = world.map, N = map.N, ents = world.entities, list = this.list, fish = this.fish, water = this.water, farms = this.farms;
    const fogOn = Fog.on && Fog.w === world, vis0 = Fog.vis[0];
    list.length = 0; fish.length = 0; water.length = 0; farms.length = 0;
    const pa = world.quest && world.plantAt && Survival.on(world) ? world.plantAt : null, pl = world.plants;      // survival plants
    const dMin = Math.max(0, Math.floor((y0 - 80) / 16) - 1), dMax = Math.min(2 * N - 2, Math.ceil((y1 + 260) / 16) + 1);
    const eMin = Math.max(-(N - 1), Math.floor((x0 - 160) / 32) - 1), eMax = Math.min(N - 1, Math.ceil((x1 + 160) / 32) + 1);
    for (let d = dMin; d <= dMax; d++) {
      let e = eMin;
      if (((d + e) & 1) !== 0) e++;
      const rowY = (d + 1) * 16, waterRow = rowY > y0 - 24 && rowY < y1 + 24;
      for (; e <= eMax; e += 2) {
        const i = (d + e) >> 1, j = (d - e) >> 1;
        if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const kk = j * N + i, id = map.anchor[kk];
        if (id >= 0) { const en = ents[id]; if (!en.dead && (!fogOn || Fog.shows(en, kk))) (en.kind === KIND.FISH ? fish : en.type === 'farm' ? farms : list).push(en); }
        if (pa && pa[kk] >= 0 && (!fogOn || vis0[kk])) list.push(pl[pa[kk]]);
        if (waterRow && map.terrain[kk] <= T.SHALLOW) { const cx = e * 32; if (cx > x0 - 40 && cx < x1 + 40) water.push(kk); }
      }
    }
    // a survival camp: fire pit, shelters and the rest
    if (pa && world.campObjs) for (const c of world.campObjs) if (c.sx > x0 - 80 && c.sx < x1 + 80 && c.sy > y0 - 20 && c.sy < y1 + 140) list.push(c);
    // buildings that have fallen out of sight still show as you last saw them
    if (fogOn) for (const g of world.ghosts) if (g.seen & 1 && g.sx > x0 - 200 && g.sx < x1 + 200 && g.sy > y0 - 60 && g.sy < y1 + 300) list.push(g);
    const sel = this.sel;
    sel.clear();
    for (const id of world.selection) sel.add(id);
    // people and animals, between their last two positions
    const shown = this.shown;
    shown.length = 0;
    for (const u of world.units) {
      if (u.gone || u.inside >= 0) continue;
      if (fogOn && u.owner !== 0 && !vis0[clamp(Math.floor(u.y), 0, N - 1) * N + clamp(Math.floor(u.x), 0, N - 1)]) continue;
      const ix = u.px + (u.x - u.px) * alpha, iy = u.py + (u.y - u.py) * alpha;
      const sx = (ix - iy) * 32;
      if (sx < x0 - 50 || sx > x1 + 50) continue;
      const sy = (ix + iy) * 16 - map.heightAt(ix, iy) * 16;
      if (sy < y0 - 10 || sy > y1 + 70) continue;
      u.sx = sx; u.sy = sy;
      u.depth = ix + iy - (u.carcass || u.state === 'corpse' ? 0.35 : 0);
      list.push(u); shown.push(u);
    }
    this.drawGround(ctx, world, time, x0, y0, x1, y1);
    this.drawWater(ctx, map, time, reduced, world);
    this.drawMarkers(ctx, world, time, false);
    if (Game.placing && Game.world === world) this.drawPlacement(ctx, world, time, false);
    if (world.ninja) NinjaDraw.ground(ctx, world, alpha);
    list.sort((a, b) => a.depth - b.depth);
    UnitArt.clock++; UnitArt.refresh();
    for (let q = 0; q < list.length; q++) {
      const e = list[q];
      if (e.kind === KIND.UNIT) this.drawUnit(ctx, e, world, alpha); else this.drawEntity(ctx, e, world, time);
    }
    this.drawHidden(ctx, world, list);
    UnitArt.unlimited();
    this.drawShots(ctx, world, alpha, fogOn);
    this.drawParticles(ctx, world.particles, reduced);
    if (world.quest) QuestDraw.night(ctx, world, alpha);
    if (world.ninja) NinjaDraw.over(ctx, world, alpha);
    if (fogOn && Fog.mode !== 'visible') (world.fogLayer || (world.fogLayer = new FogLayer(world))).draw(ctx);
    if (world.quest) QuestDraw.over(ctx, world, alpha, x0, y0, x1, y1);
    this.drawMarkers(ctx, world, time, true);
    this.drawRally(ctx, world, time);
    if (Game.placing && Game.world === world) this.drawPlacement(ctx, world, time, true);
    ctx.globalAlpha = 1;
  },
  /** Where flames show on a building's roof, worked out once from its picture. */
  firePoints(b, world) {
    if (b.firePts) return b.firePts;
    const sp = Art.spriteFor(Object.assign({}, b, { progress: 1 }), world), hb = sp.hit || [-30, -60, 30, 0], poly = sp.hitPoly;
    // the picture's own pixels say where the building really is (not the air beside a flag pole)
    if (!sp.alpha) { try { sp.alpha = sp.c.getContext('2d').getImageData(0, 0, sp.c.width, sp.c.height); } catch (err) { sp.alpha = null; } }
    const solid = (x, y) => {
      const A = sp.alpha;
      if (!A) return true;
      const px = Math.round(sp.ax + x * sp.s), py = Math.round(sp.ay + y * sp.s);
      return px >= 0 && py >= 0 && px < A.width && py < A.height && A.data[(py * A.width + px) * 4 + 3] > 200;
    };
    const pts = [], n = 2 + Math.min(3, Math.floor((b.w + b.h) / 3));
    // spots well inside the building's outline, in its upper half (the roof), spread apart
    for (let q = 0, tries = 0; pts.length < n && tries < 200; tries++, q++) {
      const hx = hash2(b.i * 7 + q, b.j, 31), hy = hash2(b.i, b.j * 5 + q, 32);
      const p = [lerp(hb[0] * 0.6, hb[2] * 0.6, hx), lerp(hb[1] + (hb[3] - hb[1]) * 0.22, hb[1] + (hb[3] - hb[1]) * 0.5, hy)];
      if (poly && [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]].some(([dx, dy]) => pointPolyDist(p[0] + dx, p[1] + dy, poly) > 0)) continue;
      if (!solid(p[0], p[1]) || !solid(p[0], p[1] + 8)) continue;
      if (pts.some((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) < 14) && tries < 150) continue;
      pts.push(p);
    }
    if (!pts.length) pts.push([0, (hb[1] + hb[3]) / 2]);
    b.firePts = pts;
    return pts;
  },
  drawFire(ctx, b, world, time) {
    const pts = this.firePoints(b, world), heavy = b.hp < b.maxHp * CONFIG.damage.heavyFire, fl = Art.fx.flames;
    const n = heavy ? pts.length : Math.min(2, pts.length);
    for (let q = 0; q < n; q++) {
      const f = fl[Math.floor(time * 12 + q * 2.3 + b.i) % fl.length], k = (heavy ? 1.45 : 1.05) * (0.85 + 0.15 * Math.sin(time * 9 + q * 4));
      ctx.globalAlpha = 0.95;
      ctx.drawImage(f.c, b.sx + pts[q][0] - (f.ax / SS) * k, b.sy + pts[q][1] - (f.ay / SS) * k, (f.w / SS) * k, (f.h / SS) * k);
    }
    ctx.globalAlpha = 1;
  },
  buildingBar(ctx, b) {
    const w = 18 + (b.w + b.h) * 7, h = 5, x = b.sx, y = b.sy - 34 - (b.w + b.h) * 12, f = clamp(b.hp / b.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(10,6,2,0.85)'; ctx.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, h + 3);
    ctx.fillStyle = f > 0.5 ? '#6ad84e' : f > 0.25 ? '#e8c43a' : '#e0452c';
    ctx.fillRect(x - w / 2, y, w * f, h);
  },
  unitRing(u) { const d = CONFIG.units[u.type]; return d && d.naval ? (u.type === 'fishingBoat' ? 27 : 42) : d && d.siege ? (u.type === 'trebuchet' ? 34 : 26) : d && d.cavalry ? 14 : u.type === 'boar' ? 12 : u.type === 'deer' ? 11 : 9.5; },
  /** A ship rides the swell: ripples around the hull, a wake behind it when it moves, and it settles under the water as it sinks. */
  drawShip(ctx, u, world, sel) {
    const sx = u.sx, now = world.tick + (Game.alpha || 0), sinking = u.state === 'dying';
    const sy = u.sy + (sinking ? 0 : Math.sin(now * 0.12 + u.id) * 0.8), big = u.type === 'fishingBoat' ? 1.8 : 2.8, fx = Art.fx;
    const moving = u.anim === 'walk' && !sinking;
    ctx.globalAlpha = 0.22; ctx.fillStyle = '#06202c';
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, 15 * big, 6.5 * big, 0, 0, TAU); ctx.fill();
    const k = big * (0.8 + 0.06 * Math.sin(now * 0.2 + u.id));
    ctx.globalAlpha = sinking ? 0.7 : 0.35; ctx.drawImage(fx.ring, sx - 14 * k, sy - 7 * k + 1, 28 * k, 14 * k);
    if (moving) {
      // two lines of foam spreading out behind the stern
      const a = (u.dir * Math.PI) / 4, gx = Math.cos(a), gy = Math.sin(a), bx = -(gx - gy) * 0.7071, by = -(gx + gy) * 0.3536;
      const px = -by * 2, py = bx * 2;
      ctx.strokeStyle = 'rgba(232,248,255,0.55)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      for (let q = 0; q < 3; q++) {
        const t = ((now * 0.05 + q / 3) % 1), d = 12 * big + t * 18, w = 3 + t * 10;
        ctx.globalAlpha = 0.6 * (1 - t);
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(sx + bx * (d - 4), sy + by * (d - 4) + 2); ctx.lineTo(sx + bx * d + s * px * w * 0.25, sy + by * d + s * py * w * 0.25 + 2); ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
    if (sel) {
      const r = this.unitRing(u), w = 1.6 / Camera.zoom;
      ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.5, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = w * 2.2; ctx.stroke();
      ctx.strokeStyle = world.players[u.owner].color.light; ctx.lineWidth = w; ctx.stroke();
    }
    const cell = UnitArt.frame(world, u), at = UnitArt.atlasOf(u);
    if (sinking) ctx.globalAlpha = clamp(u.timer / CONFIG.naval.sinkSeconds + 0.25, 0, 1);
    UnitArt.blit(ctx, cell, at, sx, sy);
    ctx.globalAlpha = 1;
    if (sinking && Math.floor(now / 3) % 2 === 0) { ctx.globalAlpha = 0.5; ctx.drawImage(fx.ring, sx - 20 * big, sy - 10 * big, 40 * big, 20 * big); ctx.globalAlpha = 1; }
    if ((sel || world.tick - u.hurtAt < 80) && u.alive && u.hp < u.maxHp) this.hpBar(ctx, sx, sy + UNIT_HIT[u.type][1] - 5, u.hp / u.maxHp);
    if (sel && u.cargo && u.cargo.length && u.alive) {
      const txt = `${u.cargo.length}/${CONFIG.units[u.type].carries}`;
      ctx.font = 'bold 9px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10,6,2,0.8)'; ctx.fillRect(sx - 12, sy + 14, 24, 12);
      ctx.fillStyle = '#fff3d0'; ctx.fillText(txt, sx, sy + 23);
    }
  },
  drawUnit(ctx, u, world, alpha) {
    if (u.d3) { NinjaDraw.unit(ctx, u, world); return; }
    const sx = u.sx, sy = u.sy, sel = this.sel.has(u.id);
    if (u.naval) { this.drawShip(ctx, u, world, sel); return; }
    const ud = CONFIG.units[u.type], sh = UnitArt.shadow, big = ud && ud.siege ? (u.type === 'trebuchet' ? 3.6 : 3.1) : ud && ud.cavalry ? 1.45 : u.type === 'boar' || u.type === 'deer' ? 1.15 : 1;
    const wading = !u.carcass && Nav.walk[Math.floor(u.y) * Nav.N + Math.floor(u.x)] === 2;
    if (!wading && u.state !== 'corpse') { ctx.globalAlpha = u.state === 'dying' ? 0.6 : 1; ctx.drawImage(sh.c, sx - sh.ox * big + 2, sy - sh.oy * big + 1, sh.c.width * big, sh.c.height * big); ctx.globalAlpha = 1; }
    if (sel) {
      const r = this.unitRing(u), w = 1.6 / Camera.zoom;
      ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.5, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = w * 2.2; ctx.stroke();
      ctx.strokeStyle = u.owner >= 0 && !u.carcass ? world.players[u.owner].color.light : '#fffbe6'; ctx.lineWidth = w; ctx.stroke();
    }
    const cell = UnitArt.frame(world, u), at = UnitArt.atlasOf(u);
    if (u.state === 'corpse') ctx.globalAlpha = clamp(u.timer / 3, 0, 1);
    if (wading) {
      ctx.save(); ctx.beginPath(); ctx.rect(sx - 40, sy - 80, 80, 77.5); ctx.clip();
      UnitArt.blit(ctx, cell, at, sx, sy + 2);
      ctx.restore();
      const fx = Art.fx.ring, k = 0.55 + 0.08 * Math.sin(u.at * 6);
      ctx.globalAlpha = 0.55; ctx.drawImage(fx, sx - 14 * k, sy - 4 - 7 * k, 28 * k, 14 * k);
    } else UnitArt.blit(ctx, cell, at, sx, sy);
    ctx.globalAlpha = 1;
    if (u.healAt !== undefined || u.convertAt !== undefined || u.convertedAt !== undefined || u.prayTo >= 0) this.drawFaith(ctx, u, world);
    if ((sel || world.tick - u.hurtAt < 80) && u.alive && u.hp < u.maxHp) this.hpBar(ctx, sx, sy + UNIT_HIT[u.type][1] - 5, u.hp / u.maxHp);
    else if (sel && u.carcass) this.hpBar(ctx, sx, sy - 12, u.amount / u.maxAmount, true);
  },
  /** Monks at work: a faint line of light to who they pray for, green sparks of healing,
      rings of the monk's colour while someone is being won over, and a flash when they change sides. */
  drawFaith(ctx, u, world) {
    const now = world.tick + (Game.alpha || 0), sx = u.sx, sy = u.sy;
    if (u.prayTo >= 0 && u.state === 'pray' && u.alive) {
      const t = world.entities[u.prayTo];
      if (t && !t.gone && t.sx !== undefined) {
        const heal = u.order && u.order.type === 'heal';
        ctx.save(); ctx.globalAlpha = 0.32 + 0.12 * Math.sin(now * 0.4); ctx.setLineDash([3, 4]); ctx.lineDashOffset = -now * 0.6;
        ctx.strokeStyle = heal ? '#b8f0a0' : world.players[u.owner].color.light; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(sx + 4, sy - 26); ctx.lineTo(t.sx, t.sy - 14); ctx.stroke(); ctx.restore();
      }
    }
    if (u.healAt !== undefined && world.tick - u.healAt < 5 && u.alive) {
      ctx.fillStyle = '#a8f08a';
      for (let k = 0; k < 3; k++) {
        const ph = ((now * 0.05 + k / 3) % 1), x = sx + Math.sin(k * 2.1 + now * 0.07) * 7, y = sy - 10 - ph * 22;
        ctx.globalAlpha = 0.9 * (1 - ph); ctx.fillRect(x - 0.8, y - 2.6, 1.6, 5.2); ctx.fillRect(x - 2.6, y - 0.8, 5.2, 1.6);
      }
      ctx.globalAlpha = 1;
    }
    if (u.convertAt !== undefined && world.tick - u.convertAt < 5 && u.alive) {
      const col = world.players[u.convertBy] ? world.players[u.convertBy].color.light : '#fff';
      ctx.strokeStyle = col; ctx.lineWidth = 1.3;
      for (let k = 0; k < 2; k++) {
        const ph = (now * 0.04 + k / 2) % 1, r = 6 + ph * 12;
        ctx.globalAlpha = 0.8 * (1 - ph); ctx.beginPath(); ctx.ellipse(sx, sy - 2, r, r * 0.5, 0, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (u.convertedAt !== undefined && world.tick - u.convertedAt < 30) {
      const ph = (world.tick - u.convertedAt + (Game.alpha || 0)) / 30, col = world.players[u.owner] ? world.players[u.owner].color.light : '#fff';
      ctx.globalAlpha = 1 - ph; ctx.strokeStyle = col; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(sx, sy - 2, 6 + ph * 22, (6 + ph * 22) * 0.5, 0, 0, TAU); ctx.stroke();
      const g = ctx.createRadialGradient(sx, sy - 16, 1, sx, sy - 16, 18);
      g.addColorStop(0, 'rgba(255,248,210,0.85)'); g.addColorStop(1, 'rgba(255,248,210,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy - 16, 18, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
  },
  hpBar(ctx, x, y, f, res) {
    const w = 22, h = 3.4;
    ctx.fillStyle = 'rgba(10,6,2,0.85)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = res ? '#e2b84a' : f > 0.5 ? '#6ad84e' : f > 0.25 ? '#e8c43a' : '#e0452c';
    ctx.fillRect(x - w / 2, y, w * clamp(f, 0, 1), h);
  },
  /** Your people standing behind a building show as a coloured outline through it. */
  drawHidden(ctx, world, list) {
    let any = false;
    for (const e of list) if (e.kind === KIND.BUILDING) { any = true; break; }
    if (!any) return;
    ctx.globalAlpha = 0.5;
    for (const u of this.shown) {
      if (u.owner < 0 || u.dead || u.carcass || u.state === 'dying' || u.naval || u.d3 || (u.animal && u.type !== 'sheep')) continue;
      for (const b of list) {
        if (b.kind !== KIND.BUILDING || b.depth <= u.depth) continue;
        const sp = Art.spriteFor(b, world);
        if (!sp.hitPoly) continue;
        if (pointPolyDist(u.sx - b.sx, u.sy - 12 - b.sy, sp.hitPoly) > 0) continue;
        const cell = UnitArt.frame(world, u), at = UnitArt.atlasOf(u), sil = UnitArt.silhouette(cell, at, world.players[u.owner].color.light), sa = UnitArt.sil;
        UnitArt.blit(ctx, sil, sa, u.sx, u.sy);
        break;
      }
    }
    ctx.globalAlpha = 1;
  },
  /** Spears, arrows and javelins in flight, and missed arrows stuck in the ground. */
  drawShots(ctx, world, alpha, fogOn) {
    const map = world.map;
    ctx.lineCap = 'round';
    for (const s of world.shots.list) {
      if (!s.on && s.stuck <= 0) continue;
      if (fogOn && !Fog.sees(0, s.x0, s.y0) && !Fog.sees(0, s.x, s.y)) continue;
      if (s.kind === 'stone' || s.kind === 'boulder') {
        if (!s.on) continue;
        const t = clamp((s.t + alpha * DT) / s.dur, 0, 1), x = lerp(s.x0, s.x, t), y = lerp(s.y0, s.y, t), gz = map.heightAt(x, y) * 16;
        const gx = (x - y) * 32, gy = (x + y) * 16 - gz, z = lerp(s.z0, s.z1, t) + s.arc * 4 * t * (1 - t), r = s.kind === 'boulder' ? 6.2 : 4.6;
        // its shadow on the ground, then the stone up in the air with a little spin
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(gx, gy, r * 1.2, r * 0.55, 0, 0, TAU); ctx.fill();
        const sy = gy - z, rot = (s.t + alpha * DT) * 9;
        ctx.fillStyle = '#3a342c'; ctx.beginPath(); ctx.arc(gx, sy, r + 0.8, 0, TAU); ctx.fill();
        ctx.fillStyle = s.kind === 'boulder' ? '#8d8576' : '#9d9586'; ctx.beginPath(); ctx.arc(gx, sy, r, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,250,235,0.35)'; ctx.beginPath(); ctx.arc(gx - r * 0.3, sy - r * 0.35, r * 0.4, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(40,34,28,0.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(gx + Math.cos(rot) * r * 0.7, sy + Math.sin(rot) * r * 0.7); ctx.lineTo(gx - Math.cos(rot) * r * 0.2, sy - Math.sin(rot) * r * 0.2); ctx.stroke();
        continue;
      }
      const len = s.kind === 'javelin' ? 9 : s.kind === 'arrow' ? 6.5 : 7;
      if (!s.on) {
        // stuck in the ground, leaning back the way it came
        const gx = (s.x - s.y) * 32, gy = (s.x + s.y) * 16 - map.heightAt(s.x, s.y) * 16;
        const c = Math.cos(s.ang), sn = Math.sin(s.ang), ux = -(c - sn) * 0.55, uy = -(c + sn) * 0.28 - 0.75;
        ctx.globalAlpha = clamp(s.stuck / 1.2, 0, 1);
        ctx.strokeStyle = 'rgba(20,12,4,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + ux * len, gy + uy * len); ctx.stroke();
        ctx.strokeStyle = '#a07a4a'; ctx.lineWidth = 1; ctx.stroke();
        if (s.kind === 'arrow') { ctx.strokeStyle = '#efe6d2'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(gx + ux * (len - 2), gy + uy * (len - 2)); ctx.lineTo(gx + ux * len, gy + uy * len); ctx.stroke(); }
        ctx.globalAlpha = 1;
        continue;
      }
      const t = clamp((s.t + alpha * DT) / s.dur, 0, 1), t2 = clamp(t + 0.05, 0, 1);
      const at = (tt) => {
        const x = lerp(s.x0, s.x, tt), y = lerp(s.y0, s.y, tt);
        return [(x - y) * 32, (x + y) * 16 - map.heightAt(x, y) * 16 - lerp(s.z0, s.z1, tt) - s.arc * 4 * tt * (1 - tt)];
      };
      const a = at(t), b = at(t2), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      ctx.strokeStyle = 'rgba(20,12,4,0.8)'; ctx.lineWidth = s.kind === 'arrow' ? 2 : 2.6;
      ctx.beginPath(); ctx.moveTo(a[0] - ux * len, a[1] - uy * len); ctx.lineTo(a[0] + ux * len, a[1] + uy * len); ctx.stroke();
      ctx.strokeStyle = s.kind === 'arrow' ? '#b08a56' : '#9b7444'; ctx.lineWidth = s.kind === 'arrow' ? 1 : 1.4; ctx.stroke();
      ctx.strokeStyle = '#dfe3e8'; ctx.lineWidth = s.kind === 'arrow' ? 1.6 : 2;
      ctx.beginPath(); ctx.moveTo(a[0] + ux * (len - 2), a[1] + uy * (len - 2)); ctx.lineTo(a[0] + ux * (len + 1.5), a[1] + uy * (len + 1.5)); ctx.stroke();
      if (s.kind === 'arrow') { ctx.strokeStyle = '#f2ead6'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(a[0] - ux * len, a[1] - uy * len); ctx.lineTo(a[0] - ux * (len - 2.5), a[1] - uy * (len - 2.5)); ctx.stroke(); }
    }
  },
  /** Where a command was given: a ring on the ground, or a glow around the target. */
  drawMarkers(ctx, world, time, onTop) {
    const ms = Game.markers;
    for (let q = ms.length - 1; q >= 0; q--) {
      const m = ms[q], age = time - m.t0;
      if (age > 0.9 || age < -0.5) { ms.splice(q, 1); continue; }
      if ((m.target >= 0) !== onTop) continue;
      const k = age / 0.9, w = 2 / Camera.zoom;
      let x, y, r;
      if (m.target >= 0) {
        const e = world.entities[m.target];
        if (!e || e.gone) continue;
        x = e.sx; y = e.sy; r = (e.kind === KIND.UNIT ? this.unitRing(e) : e.kind === KIND.BUILDING ? 70 : e.kind === KIND.TREE ? 15 : 20) * (1.25 - 0.25 * k);
      } else {
        x = (m.x - m.y) * 32; y = (m.x + m.y) * 16 - world.map.heightAt(m.x, m.y) * 16; r = 15 * (1 - k * 0.6);
      }
      ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = w * 2.6; ctx.stroke();
      ctx.strokeStyle = m.color; ctx.lineWidth = w * 1.3; ctx.stroke();
      if (m.target < 0) {
        ctx.beginPath(); ctx.ellipse(x, y, r * 0.45, r * 0.22, 0, 0, TAU); ctx.stroke();
        for (let a = 0; a < 4; a++) {
          const ang = a * Math.PI / 2 + 0.785, ox = Math.cos(ang) * (r + 5 - k * 4), oy = Math.sin(ang) * (r + 5 - k * 4) * 0.5;
          ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.lineTo(x + ox * 0.8, y + oy * 0.8); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
  },
  drawWater(ctx, map, time, reduced, world) {
    const N = map.N, fx = Art.fx, water = this.water;
    for (let q = 0; q < water.length; q++) {
      const k = water[q], i = k % N, j = (k / N) | 0, h = hash2(i, j, 91);
      if (Math.min(i, j, N - 1 - i, N - 1 - j) < 2) continue;   // the dark rim of the map stays still
      const cx = (i - j) * 32, cy = (i + j + 1) * 16, flx = map.flowX[k], fly = map.flowY[k];
      if (flx || fly) {
        if (h < (reduced ? 0.3 : 0.62)) {
          const ph = (time * 0.32 + h * 7.3) % 1, along = (ph - 0.5) * 0.9;
          let ang = Math.atan2((flx + fly) * 16, (flx - fly) * 32);
          if (ang < 0) ang += Math.PI;
          const sp = fx.streaks[Math.round((ang / Math.PI) * 8) % 8];
          ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.42;
          ctx.drawImage(sp, cx + (flx - fly) * 32 * along - 7.5, cy + (flx + fly) * 16 * along - 7.5, 15, 15);
        }
      } else if (h < 0.11) {
        const ph = (time * 0.22 + h * 13) % 1, s = 0.35 + ph * 0.9;
        ctx.globalAlpha = (1 - ph) * 0.5;
        ctx.drawImage(fx.ring, cx - 14 * s + (h - 0.05) * 60, cy - 7 * s, 28 * s, 14 * s);
      }
      if (!reduced && h > 0.94) {
        const tw = Math.sin(time * 2.6 + h * 60);
        if (tw > 0.55) { ctx.globalAlpha = (tw - 0.55) * 2; ctx.drawImage(fx.glint, cx - 2.5 + (h - 0.97) * 300, cy - 2.5, 5, 5); }
      }
    }
    const fs = Art.fish, s = fs.s;
    for (let q = 0; q < this.fish.length; q++) {
      const e = this.fish[q], h = hash2(e.i, e.j, 17), dir = h < 0.5 ? 1 : -1;
      const a = time * 0.45 * dir + h * TAU, r = 0.22;
      const x = e.x + Math.cos(a) * r, y = e.y + Math.sin(a) * r * 0.8;
      const tx = -Math.sin(a) * dir, ty = Math.cos(a) * 0.8 * dir;
      const p = isoProject(x, y, 0);
      if (this.sel.has(e.id)) this.drawRing(ctx, e.sx, e.sy, 14);
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(Math.atan2((tx + ty) * 16, (tx - ty) * 32));
      ctx.globalAlpha = 0.6; ctx.drawImage(fs.c, -fs.ax / s, -fs.ay / s, fs.w / s, fs.h / s);
      ctx.restore();
      const ph = (time * 0.3 + h * 5) % 1;
      if (ph < 0.25) { const sc = 0.3 + ph * 2.4; ctx.globalAlpha = (0.25 - ph) * 2; ctx.drawImage(Art.fx.ring, p[0] - 14 * sc, p[1] - 7 * sc, 28 * sc, 14 * sc); }
    }
    ctx.globalAlpha = 1;
  },
  drawRing(ctx, x, y, rx) {
    const w = 2 / Camera.zoom;
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.5, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = w * 2; ctx.stroke();
    ctx.strokeStyle = '#fffbe6'; ctx.lineWidth = w; ctx.stroke();
  },
  drawEntity(ctx, e, world, time) {
    if (e.kind === KIND.QUEST) { QuestDraw.entity(ctx, e, world, time); return; }
    if (e.kind === KIND.PLANT) { PlantDraw.plant(ctx, e, world, time); return; }
    if (e.kind === KIND.CAMP) { CampDraw.draw(ctx, e, world, time); return; }
    const sp = Art.spriteFor(e, world), s = sp.s;
    if (this.sel.has(e.id)) {
      if (e.kind === KIND.BUILDING) {
        const h = e.baseH, pts = [[e.i, e.j], [e.i + e.w, e.j], [e.i + e.w, e.j + e.h], [e.i, e.j + e.h]].map(([x, y]) => isoProject(x, y, h));
        const w = 2 / Camera.zoom;
        polyPath(ctx, pts); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = w * 2.2; ctx.stroke();
        polyPath(ctx, pts); ctx.strokeStyle = world.players[e.owner].color.light; ctx.lineWidth = w; ctx.stroke();
      } else this.drawRing(ctx, e.sx, e.sy, e.kind === KIND.TREE ? 15 : 19);
    }
    if (e.ghost) ctx.globalAlpha = 0.85;
    ctx.drawImage(sp.c, e.sx - sp.ax / s, e.sy - sp.ay / s, sp.w / s, sp.h / s);
    ctx.globalAlpha = 1;
    if (e.ghost) return;
    if (e.kind === KIND.BUILDING && (this.sel.has(e.id) || world.tick - e.hurtAt < 120) && e.hp < e.maxHp && e.progress >= 1) this.buildingBar(ctx, e);
    if (e.kind === KIND.BUILDING && e.progress < 1) {
      // a building site: how far along it is
      if (e.owner === 0 || this.sel.has(e.id)) this.siteBar(ctx, e.sx, e.sy - (e.progress < CONFIG.construction.stages[0] ? 22 : 62) - (e.w - 2) * 14, e.progress);
      return;
    }
    if (sp.hub) {
      const fr = BuildArt.sails[Math.floor(time * 7 + e.id) & 7];
      ctx.drawImage(fr.c, e.sx + sp.hub[0] - fr.ax / s, e.sy + sp.hub[1] - fr.ay / s, fr.w / s, fr.h / s);
    }
    if (e.kind === KIND.BUILDING && sp.banners) {
      const bn = Art.bannersFor(world.players[e.owner].style);
      for (let q = 0; q < sp.banners.length; q++) {
        const b = sp.banners[q], f = bn[b.kind][Math.floor(time * 5 + q * 1.7 + e.id) & 3];
        ctx.drawImage(f.c, e.sx + b.x - f.ax / s, e.sy + b.y - f.ay / s, f.w / s, f.h / s);
      }
    }
    if (e.kind === KIND.BUILDING && Combat.burning(e)) this.drawFire(ctx, e, world, time);
  },
  siteBar(ctx, x, y, f) {
    const w = 46, h = 6;
    ctx.fillStyle = 'rgba(10,6,2,0.85)'; ctx.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, h + 3);
    ctx.fillStyle = '#3a2a14'; ctx.fillRect(x - w / 2, y, w, h);
    ctx.fillStyle = '#e8c24a'; ctx.fillRect(x - w / 2, y, w * clamp(f, 0, 1), h);
  },
  /** Flat things under everything else: fields and their crops, and rubble. */
  drawGround(ctx, world, time, x0, y0, x1, y1) {
    for (const r of world.rubble) {
      if (r.sx < x0 - 160 || r.sx > x1 + 160 || r.sy < y0 - 100 || r.sy > y1 + 100) continue;
      const sp = BuildArt.rubbleFor(r.w, r.h);
      ctx.globalAlpha = clamp(r.t / 6, 0, 1);
      ctx.drawImage(sp.c, r.sx - sp.ax / SS, r.sy - sp.ay / SS, sp.w / SS, sp.h / SS);
    }
    ctx.globalAlpha = 1;
    for (const f of this.farms) this.drawFarm(ctx, f, world, time);
  },
  drawFarm(ctx, f, world, time) {
    const map = world.map, A = BuildArt.farm, sel = this.sel.has(f.id), col = world.players[f.owner].color;
    if (f.progress < 1) {
      // staked out, the rows tilled one by one
      const soil = A.soil, rows = Math.floor(f.progress * 9 + 0.0001);
      if (rows > 0) {
        ctx.save();
        const p = (x, y) => [f.sx + (x - y) * 32, f.sy + (x + y - 3) * 16];
        const a = p(0, 0), b = p(3, 0), c = p(3, rows / 3), d = p(0, rows / 3);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.clip();
        ctx.drawImage(soil.c, f.sx - soil.ax / SS, f.sy - soil.ay / SS, soil.w / SS, soil.h / SS);
        ctx.restore();
      }
      // pegs at the corners and along the edges, with twine between them
      const V = map.N + 1, P = (a, b) => isoProject(f.i + a, f.j + b, map.hv[(f.j + b) * V + f.i + a]);
      const ring = [];
      for (let q = 0; q < 3; q++) ring.push(P(q, 0));
      for (let q = 0; q < 3; q++) ring.push(P(3, q));
      for (let q = 3; q > 0; q--) ring.push(P(q, 3));
      for (let q = 3; q > 0; q--) ring.push(P(0, q));
      ctx.beginPath(); ring.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1] - 5) : ctx.moveTo(p[0], p[1] - 5))); ctx.closePath();
      ctx.strokeStyle = 'rgba(236,222,186,0.85)'; ctx.lineWidth = 0.9; ctx.stroke();
      for (const p of ring) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(p[0] + 1.5, p[1] + 0.5, 2.2, 1, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#6e4c2c'; ctx.fillRect(p[0] - 0.9, p[1] - 7, 1.8, 7.5);
        ctx.fillStyle = '#9a7246'; ctx.fillRect(p[0] - 0.9, p[1] - 7, 0.8, 7.5);
      }
      if (sel) this.footOutline(ctx, f, col);
      if (f.owner === 0 || sel) this.siteBar(ctx, f.sx, f.sy - 30, f.progress);
      return;
    }
    if (sel) this.footOutline(ctx, f, col);
    let stage = 0, first = 0;
    if (f.dry) stage = 4;
    else if (f.grow >= 1) { stage = 3; first = 9 - Math.ceil((f.batch / CONFIG.farm.batchFood) * 9); }
    else if (f.grow >= 0.65) stage = 2;
    else if (f.grow >= 0.3) stage = 1;
    if (stage) {
      // each row in three pieces, lifted to follow the slope of the ground
      const rows = A.rows[stage];
      if (f.flat === undefined) {
        const V = map.N + 1; f.flat = true;
        for (let b = f.j; b <= f.j + 3; b++) for (let a = f.i; a <= f.i + 3; a++) if (map.hv[b * V + a] !== f.baseH) f.flat = false;
      }
      for (let r = Math.max(0, first); r < 9; r++) {
        const sp = rows[r], y = (r + 0.5) / 3;
        if (f.flat) { ctx.drawImage(sp.c, f.sx - sp.ax / SS, f.sy - sp.ay / SS, sp.w / SS, sp.h / SS); continue; }
        for (let q = 0; q < 3; q++) {
          const dh = (map.heightAt(f.i + q + 0.5, f.j + y) - f.baseH) * 16;
          const cx = sp.ax + ((q - 1.5) - (y - 1.5)) * 32 * SS - 2 * SS, cw = 32 * SS + 4 * SS;
          const sx0 = Math.max(0, cx), sx1 = Math.min(sp.w, cx + cw);
          if (sx1 <= sx0) continue;
          ctx.drawImage(sp.c, sx0, 0, sx1 - sx0, sp.h, f.sx + (sx0 - sp.ax) / SS, f.sy - sp.ay / SS - dh, (sx1 - sx0) / SS, sp.h / SS);
        }
      }
    }
    const sc = BuildArt.scarecrow(col), sh = (map.heightAt(f.i + 0.4, f.j + 0.4) - f.baseH) * 16;
    ctx.drawImage(sc.c, f.sx - 74 - sc.ax / SS, f.sy - 4 - sh - sc.ay / SS, sc.w / SS, sc.h / SS);
    if (sel && f.owner === 0 && !f.dry) this.hpBar(ctx, f.sx, f.sy - 34, f.amount / f.maxAmount, true);
  },
  footOutline(ctx, e, col) {
    const pts = [[e.i, e.j], [e.i + e.w, e.j], [e.i + e.w, e.j + e.h], [e.i, e.j + e.h]].map(([x, y]) => isoProject(x, y, e.baseH));
    const w = 2 / Camera.zoom;
    polyPath(ctx, pts); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = w * 2.2; ctx.stroke();
    polyPath(ctx, pts); ctx.strokeStyle = col.light; ctx.lineWidth = w; ctx.stroke();
  },
  /** The selected building's rally point: a flag and a dotted line to it. */
  drawRally(ctx, world, time) {
    if (world.selection.length !== 1) return;
    const b = world.entities[world.selection[0]];
    if (!b || b.kind !== KIND.BUILDING || b.dead || b.owner !== 0 || !b.rally) return;
    const r = b.rally, t = r.target >= 0 ? world.entities[r.target] : null;
    let x, y;
    if (t && !t.dead && !t.gone) { x = t.sx; y = t.sy; } else { x = (r.x - r.y) * 32; y = (r.x + r.y) * 16 - world.map.heightAt(r.x, r.y) * 16; }
    const w = 1.6 / Camera.zoom;
    ctx.setLineDash([6 / Camera.zoom, 6 / Camera.zoom]); ctx.lineDashOffset = -time * 14;
    ctx.beginPath(); ctx.moveTo(b.sx, b.sy - 10); ctx.lineTo(x, y);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = w * 2.4; ctx.stroke();
    ctx.strokeStyle = world.players[0].color.light; ctx.lineWidth = w; ctx.stroke();
    ctx.setLineDash([]);
    const fl = BuildArt.rallyFlag(world.players[0].color);
    ctx.drawImage(fl.c, x - fl.ax / SS, y - fl.ay / SS, fl.w / SS, fl.h / SS);
  },
  /** The building you are placing: green or red tiles under it, and a see-through picture on top. */
  drawPlacement(ctx, world, time, top) {
    if (Game.placing.wall) { this.drawWallPlacement(ctx, world, time, top); return; }
    const P = Game.placing, def = CONFIG.buildings[P.type], [w, h] = def.size, map = world.map, V = map.N + 1;
    const lo = world.footprintLow(clamp(P.i, 0, map.N - w), clamp(P.j, 0, map.N - h), w, h);
    if (!top) {
      for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
        const i = P.i + a, j = P.j + b;
        if (!map.inside(i, j)) continue;
        const bad = P.bad[b * w + a];
        const pts = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => isoProject(x, y, map.hv[Math.min(map.N, y) * V + Math.min(map.N, x)]));
        polyPath(ctx, pts);
        ctx.fillStyle = bad ? 'rgba(230,60,40,0.42)' : 'rgba(110,230,90,0.36)'; ctx.fill();
        ctx.strokeStyle = bad ? 'rgba(255,120,100,0.9)' : 'rgba(190,255,170,0.85)'; ctx.lineWidth = 1.2 / Camera.zoom; ctx.stroke();
      }
      return;
    }
    const p = isoProject(P.i + w / 2, P.j + h / 2, lo);
    const sp = P.type === 'farm' ? BuildArt.farm.rows[3] : def.gate ? BuildArt.piece(P.type, world.players[0].style, world.players[0].age, 'shut') : BuildArt.get(P.type, world.players[0].style, world.players[0].age);
    ctx.globalAlpha = P.why ? 0.45 : 0.62;
    if (P.type === 'farm') { const so = BuildArt.farm.soil; ctx.drawImage(so.c, p[0] - so.ax / SS, p[1] - so.ay / SS, so.w / SS, so.h / SS); for (const r of sp) ctx.drawImage(r.c, p[0] - r.ax / SS, p[1] - r.ay / SS, r.w / SS, r.h / SS); }
    else ctx.drawImage(sp.c, p[0] - sp.ax / SS, p[1] - sp.ay / SS, sp.w / SS, sp.h / SS);
    ctx.globalAlpha = 1;
    // a ring around it so it is easy to see where to grab it
    const R = (w + h) * 17 + 10, pulse = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.beginPath(); ctx.ellipse(p[0], p[1], R, R * 0.5, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 4 / Camera.zoom; ctx.stroke();
    ctx.strokeStyle = P.why ? `rgba(255,140,110,${0.6 + 0.4 * pulse})` : `rgba(200,255,170,${0.6 + 0.4 * pulse})`; ctx.lineWidth = 2 / Camera.zoom; ctx.stroke();
  },
  /** A wall being dragged out: a tile under each piece (green, red where it cannot go, orange where you
      cannot pay for it) and the pieces themselves joined up, see-through, on top. */
  drawWallPlacement(ctx, world, time, top) {
    const P = Game.placing, map = world.map, V = map.N + 1, tiles = P.tiles || [], pl = world.players[0];
    if (!top) {
      tiles.forEach(([i, j], q) => {
        if (!map.inside(i, j)) return;
        const bad = P.bad[q];
        const pts = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => isoProject(x, y, map.hv[Math.min(map.N, y) * V + Math.min(map.N, x)]));
        polyPath(ctx, pts);
        ctx.fillStyle = bad === 1 ? 'rgba(230,60,40,0.42)' : bad === 2 ? 'rgba(240,160,40,0.42)' : 'rgba(110,230,90,0.36)'; ctx.fill();
        ctx.strokeStyle = bad === 1 ? 'rgba(255,120,100,0.9)' : bad === 2 ? 'rgba(255,200,110,0.9)' : 'rgba(190,255,170,0.85)'; ctx.lineWidth = 1.2 / Camera.zoom; ctx.stroke();
      });
      return;
    }
    const good = new Set();
    tiles.forEach(([i, j], q) => { if (!P.bad[q]) good.add(j * map.N + i); });
    const order = tiles.map((t, q) => [t[0], t[1], q]).filter((t) => !P.bad[t[2]]).sort((a, b) => a[0] + a[1] - b[0] - b[1]);
    ctx.globalAlpha = 0.66;
    for (const [i, j] of order) {
      let m = 0;
      for (let q = 0; q < 8; q++) {
        const [dx, dy] = WALL_DIRS[q], ni = i + dx, nj = j + dy;
        if (!map.inside(ni, nj)) continue;
        if (good.has(nj * map.N + ni)) { m |= 1 << q; continue; }
        const id = map.blocker[nj * map.N + ni], o = id >= 0 ? world.entities[id] : null;
        if (o && o.kind === KIND.BUILDING && !o.dead && o.owner === 0 && (CONFIG.buildings[o.type].wall || CONFIG.buildings[o.type].gate || o.type === 'watchTower')) m |= 1 << q;
      }
      for (const q of [1, 3, 5, 7]) if (m & (1 << q) && (m & (1 << ((q + 7) % 8)) || m & (1 << ((q + 1) % 8)))) m &= ~(1 << q);
      const sp = BuildArt.piece(P.type, pl.style, pl.age, m), p = isoProject(i + 0.5, j + 0.5, map.heightAt(i + 0.5, j + 0.5));
      ctx.drawImage(sp.c, p[0] - sp.ax / SS, p[1] - sp.ay / SS, sp.w / SS, sp.h / SS);
    }
    ctx.globalAlpha = 1;
    // rings at the two ends so it is clear what the finger is dragging
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    for (const t of tiles.length > 1 ? [tiles[0], tiles[tiles.length - 1]] : tiles.slice(0, 1)) {
      const p = isoProject(t[0] + 0.5, t[1] + 0.5, map.heightAt(t[0] + 0.5, t[1] + 0.5));
      ctx.beginPath(); ctx.ellipse(p[0], p[1], 30, 15, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 4 / Camera.zoom; ctx.stroke();
      ctx.strokeStyle = P.why ? `rgba(255,140,110,${0.6 + 0.4 * pulse})` : `rgba(200,255,170,${0.6 + 0.4 * pulse})`; ctx.lineWidth = 2 / Camera.zoom; ctx.stroke();
    }
  },
  drawParticles(ctx, pool, reduced) {
    const puff = Art.fx.puff, smoke = Art.fx.smoke;
    for (let k = 0; k < pool.n; k++) {
      const life = pool.life[k];
      if (life <= 0) continue;
      const kind = pool.dark[k];
      if (kind >= 2) {
        // a spark (bright, with a short trail) or a fleck of earth
        const a = life / pool.max[k], x = pool.x[k], y = pool.y[k], s = pool.size[k];
        ctx.globalAlpha = Math.min(1, a * 1.6);
        ctx.fillStyle = kind === 2 ? '#fff1b8' : '#7a6447';
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
        if (kind === 2) { ctx.globalAlpha *= 0.5; ctx.fillStyle = '#ffb347'; ctx.fillRect(x - pool.vx[k] * 0.025 - s / 2, y - pool.vy[k] * 0.025 - s / 2, s, s); }
        continue;
      }
      const t = 1 - life / pool.max[k], size = pool.size[k] * (0.6 + t * 1.7);
      ctx.globalAlpha = Math.min(1, (1 - t) * 1.5) * (reduced ? 0.4 : kind ? 0.75 : 0.55);
      ctx.drawImage(kind ? smoke : puff, pool.x[k] - size / 2, pool.y[k] - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  },
  /** What a tap at a screen point means. People and animals come first: one under (or within a few pixels of)
      the finger wins, even standing behind a tree or a building. Otherwise the front-most object under the finger,
      else the nearest one within the pick radius. accept(e) can rule some out. */
  pick(sx, sy, world, accept) {
    const z = Camera.zoom, R = CONFIG.touch.pickRadius, NEAR = 6;
    let unit = null, unitD = Infinity, unitDepth = -Infinity;
    let inside = null, insideDepth = -Infinity, best = null, bestD = Infinity, bestDepth = -Infinity;
    const test = (e, d) => {
      if (d <= 0) { if (e.depth > insideDepth) { inside = e; insideDepth = e.depth; } return; }
      if (d > R) return;
      if (d < bestD - 0.5 || (Math.abs(d - bestD) <= 0.5 && e.depth > bestDepth)) { best = e; bestD = d; bestDepth = e.depth; }
    };
    const testUnit = (e, d) => {
      if (d > R) return;
      if (d < unitD - 0.5 || (Math.abs(d - unitD) <= 0.5 && e.depth > unitDepth)) { unit = e; unitD = d; unitDepth = e.depth; }
    };
    const rectD = (p, hb) => {
      const x0 = p[0] + hb[0] * z, y0 = p[1] + hb[1] * z, x1 = p[0] + hb[2] * z, y1 = p[1] + hb[3] * z;
      return Math.hypot(Math.max(x0 - sx, 0, sx - x1), Math.max(y0 - sy, 0, sy - y1));
    };
    for (const e of this.list.concat(this.fish)) {
      if (e.ghost || e.dead || e.gone || (e.kind === KIND.TREE && e.amount <= 0) || (accept && !accept(e))) continue;
      const p = Camera.toScreen(e.sx, e.sy);
      if (e.kind === KIND.UNIT) {
        if (e.state === 'corpse' || (e.state === 'dying' && !e.animal)) continue;
        testUnit(e, rectD(p, e.carcass ? [-12, -9, 12, 4] : UNIT_HIT[e.type]));
        continue;
      }
      const sp = Art.spriteFor(e, world);
      if (e.kind === KIND.BUILDING && sp.hitPoly) {
        test(e, pointPolyDist(sx, sy, sp.hitPoly.map(([x, y]) => [p[0] + x * z, p[1] + y * z])));
      } else test(e, rectD(p, sp.hit));
    }
    if (unit && unitD <= NEAR) return unit;
    if (inside) return inside;
    const near = unit && unitD - NEAR < bestD ? unit : best;
    if (near) return near;
    // fields lie under everything: they are picked only when nothing else is there
    for (const f of this.farms) {
      if (f.dead || (accept && !accept(f))) continue;
      const p = Camera.toScreen(f.sx, f.sy);
      if (pointPolyDist(sx, sy, BuildArt.farmPick.hitPoly.map(([x, y]) => [p[0] + x * z, p[1] + y * z])) <= 0) return f;
    }
    return null;
  },
};
