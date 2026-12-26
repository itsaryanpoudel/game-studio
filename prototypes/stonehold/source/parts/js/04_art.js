/* ========================== RENDERER · ART =========================== */
/* Everything is drawn in code once, at start-up, onto offscreen canvases.
   Sprites are drawn at 2x so they stay sharp on Retina screens.
   Light comes from the upper left; shadows fall to the lower right. */
const SS = CONFIG.render.spriteScale;

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}
function hexRgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgbS(r, g, b, a = 1) { return `rgba(${clamp(r | 0, 0, 255)},${clamp(g | 0, 0, 255)},${clamp(b | 0, 0, 255)},${a})`; }
function shade(hex, f, a = 1) { const [r, g, b] = hexRgb(hex); return rgbS(r * f, g * f, b * f, a); }
function mixHex(h1, h2, t, f = 1) { const a = hexRgb(h1), b = hexRgb(h2); return rgbS(lerp(a[0], b[0], t) * f, lerp(a[1], b[1], t) * f, lerp(a[2], b[2], t) * f); }
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, TAU); }
function polyPath(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }
function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
/** Soft shadow: draws only the blurred shadow of a shape (the shape itself lands off-canvas). */
function softShadow(g, makePath, color, blur) {
  g.save();
  g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetX = 20000; g.shadowOffsetY = 0;
  g.translate(-20000, 0); makePath(); g.fillStyle = '#000'; g.fill();
  g.restore();
}
function convexHull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  hi.pop(); lo.pop();
  return lo.concat(hi);
}
/** Wraps a canvas as a sprite. ax/ay = ground anchor in canvas pixels, s = canvas pixels per world pixel. */
function sprite(c, ax, ay, s, extra) { return Object.assign({ c, ax, ay, s, w: c.width, h: c.height }, extra || {}); }

/* ---------- terrain textures (256×256, tileable, one per terrain type) ---------- */
function buildTerrainTextures(seed) {
  const SZ = 256, AREA = SZ * SZ, rng = new RNG(seed);
  const R = new Uint8Array(T_COUNT * AREA), G = new Uint8Array(T_COUNT * AREA), B = new Uint8Array(T_COUNT * AREA);
  const H = new Float32Array(T_COUNT * AREA);
  const n1 = periodicFbm(SZ, 8, 5, rng), n2 = periodicFbm(SZ, 16, 4, rng), n3 = periodicFbm(SZ, 32, 3, rng), n4 = periodicFbm(SZ, 4, 4, rng);
  const n5 = periodicFbm(SZ, 64, 2, rng);
  const fine = new Float32Array(AREA); for (let i = 0; i < AREA; i++) fine[i] = rng.next();
  const fr = new Float32Array(AREA), fg = new Float32Array(AREA), fb = new Float32Array(AREA), fh = new Float32Array(AREA);
  const strokes = (count, len0, len1, light, dark, tilt) => {
    for (let s = 0; s < count; s++) {
      const x0 = rng.next() * SZ, y0 = rng.next() * SZ, len = len0 + rng.next() * (len1 - len0);
      const dx = (rng.next() - 0.5) * tilt, f = rng.next() < 0.55 ? light : dark;
      for (let t = 0; t < len; t++) {
        const p = ((((y0 - t) | 0) & 255) << 8) | (((x0 + dx * t) | 0) & 255);
        fr[p] *= f; fg[p] *= f; fb[p] *= f; fh[p] = Math.min(1, fh[p] + 0.12);
      }
    }
  };
  const put = (type) => {
    const o = type * AREA;
    for (let p = 0; p < AREA; p++) { R[o + p] = clamp(fr[p], 0, 255); G[o + p] = clamp(fg[p], 0, 255); B[o + p] = clamp(fb[p], 0, 255); H[o + p] = clamp(fh[p], 0, 1); }
  };
  const base = (lo, hi, mixFn, hFn) => {
    for (let p = 0; p < AREA; p++) {
      const v = clamp(mixFn(p), 0, 1);
      fr[p] = lerp(lo[0], hi[0], v); fg[p] = lerp(lo[1], hi[1], v); fb[p] = lerp(lo[2], hi[2], v);
      fh[p] = hFn(p);
    }
  };
  // deep water
  base([22, 60, 94], [40, 92, 126], (p) => 0.55 * n1[p] + 0.3 * n2[p] + 0.15 * fine[p], () => 0.5);
  for (let p = 0; p < AREA; p++) { const w = Math.pow(1 - Math.abs(n3[p] * 2 - 1), 7); fr[p] += w * 16; fg[p] += w * 24; fb[p] += w * 26; }
  put(T.DEEP);
  // shallow water
  base([54, 122, 130], [92, 160, 158], (p) => 0.6 * n1[p] + 0.4 * n2[p], () => 0.5);
  for (let p = 0; p < AREA; p++) { const c = Math.pow(1 - Math.abs(n3[p] * 2 - 1), 9) + 0.6 * Math.pow(1 - Math.abs(n5[p] * 2 - 1), 12); fr[p] += c * 26; fg[p] += c * 30; fb[p] += c * 26; }
  put(T.SHALLOW);
  // sand
  base([186, 160, 108], [226, 204, 150], (p) => 0.5 * n1[p] + 0.3 * n2[p] + 0.2 * fine[p], (p) => 0.25 + 0.5 * n2[p]);
  for (let p = 0; p < AREA; p++) {
    const x = p & 255, y = p >> 8, rip = Math.sin((y + n4[p] * 60 - x * 0.5) * 0.9) * 0.5 + 0.5;
    const f = 0.96 + rip * 0.06 - (fine[p] > 0.975 ? 0.12 : 0);
    fr[p] *= f; fg[p] *= f; fb[p] *= f;
  }
  put(T.SAND);
  // dirt
  base([100, 74, 47], [150, 117, 78], (p) => 0.5 * n1[p] + 0.3 * n2[p] + 0.2 * fine[p], (p) => 0.3 + 0.45 * n2[p]);
  for (let p = 0; p < AREA; p++) {
    if (fine[p] > 0.986) { fr[p] = 168; fg[p] = 150; fb[p] = 122; fh[p] = 0.9; const q = (p + 257) % AREA; fr[q] *= 0.7; fg[q] *= 0.7; fb[q] *= 0.7; }
  }
  put(T.DIRT);
  // grasses
  const grass = (type, lo, hi, blades) => {
    base(lo, hi, (p) => 0.42 * n1[p] + 0.3 * n2[p] + 0.28 * n3[p], (p) => 0.4 + 0.45 * n3[p]);
    strokes(blades, 2, 6, 1.13, 0.84, 1.1);
    put(type);
  };
  grass(T.GRASS, [66, 112, 38], [116, 156, 56], 5200);
  grass(T.MEADOW, [50, 94, 36], [88, 134, 50], 5600);
  for (let p = 0; p < AREA; p++) if (n2[p] > 0.66) { const o = T.MEADOW * AREA + p; G[o] = G[o] * 0.9; R[o] = R[o] * 0.86; }
  grass(T.DRYGRASS, [122, 124, 54], [170, 162, 86], 4600);
  // forest floor
  base([48, 58, 28], [84, 86, 42], (p) => 0.5 * n1[p] + 0.3 * n3[p] + 0.2 * fine[p], (p) => 0.45 + 0.45 * n3[p]);
  for (let p = 0; p < AREA; p++) {
    const lit = clamp((n2[p] - 0.5) * 3, 0, 1);
    fr[p] = lerp(fr[p], 98, lit * 0.55); fg[p] = lerp(fg[p], 74, lit * 0.55); fb[p] = lerp(fb[p], 40, lit * 0.55);
    if (fine[p] > 0.93) { const leaf = fine[p] > 0.965; fr[p] = leaf ? 132 : 62; fg[p] = leaf ? 96 : 84; fb[p] = leaf ? 42 : 30; }
  }
  strokes(1800, 2, 4, 1.15, 0.85, 1.2);
  put(T.FOREST);
  // farmland: furrows running along the world x axis
  base([88, 60, 36], [140, 104, 64], (p) => { const x = p & 255, y = p >> 8; return 0.6 * (0.5 + 0.5 * Math.sin(((y - x / 2) * TAU) / 8)) + 0.4 * n2[p]; }, () => 0.4);
  put(T.FARM);
  /* ---- the far lands of Ninja Quest ---- */
  // bog: dark, wet grass with black pools of standing water
  base([44, 58, 30], [82, 92, 44], (p) => 0.42 * n1[p] + 0.3 * n2[p] + 0.28 * n3[p], (p) => 0.4 + 0.45 * n3[p]);
  for (let p = 0; p < AREA; p++) if (n2[p] < 0.3) { const w = clamp((0.3 - n2[p]) * 6, 0, 1); fr[p] = lerp(fr[p], 34, w * 0.7); fg[p] = lerp(fg[p], 42, w * 0.7); fb[p] = lerp(fb[p], 30, w * 0.7); fh[p] *= 1 - w * 0.6; }
  strokes(4200, 2, 6, 1.12, 0.82, 1.1);
  put(T.BOG);
  // mud: brown sludge with a wet shine
  base([58, 46, 32], [98, 80, 54], (p) => 0.5 * n1[p] + 0.3 * n2[p] + 0.2 * fine[p], (p) => 0.2 + 0.4 * n2[p]);
  for (let p = 0; p < AREA; p++) { const w = Math.pow(1 - Math.abs(n3[p] * 2 - 1), 10); fr[p] += w * 34; fg[p] += w * 32; fb[p] += w * 26; }
  put(T.MUD);
  // red sand: rippled, sun-baked
  base([170, 92, 56], [214, 138, 88], (p) => 0.5 * n1[p] + 0.3 * n2[p] + 0.2 * fine[p], (p) => 0.25 + 0.5 * n2[p]);
  for (let p = 0; p < AREA; p++) {
    const x = p & 255, y = p >> 8, rip = Math.sin((y + n4[p] * 60 - x * 0.5) * 0.9) * 0.5 + 0.5;
    const f = 0.95 + rip * 0.08 - (fine[p] > 0.975 ? 0.14 : 0);
    fr[p] *= f; fg[p] *= f; fb[p] *= f;
  }
  put(T.REDSAND);
  // red rock: layered stone with cracks
  base([116, 56, 38], [168, 88, 60], (p) => 0.45 * n1[p] + 0.35 * n2[p] + 0.2 * fine[p], (p) => 0.45 + 0.45 * n2[p]);
  for (let p = 0; p < AREA; p++) {
    const x = p & 255, y = p >> 8, band = Math.sin((y - x * 0.5 + n4[p] * 40) * 0.55);
    const f = 0.9 + 0.12 * band;
    fr[p] *= f; fg[p] *= f; fb[p] *= f;
    if (Math.abs(n3[p] - 0.5) < 0.012) { fr[p] *= 0.55; fg[p] *= 0.55; fb[p] *= 0.55; }
  }
  put(T.REDROCK);
  // snow: soft white with blue hollows and a few sparkles
  base([196, 208, 224], [246, 249, 255], (p) => 0.55 * n1[p] + 0.3 * n2[p] + 0.15 * n3[p], (p) => 0.35 + 0.5 * n2[p]);
  for (let p = 0; p < AREA; p++) { if (n2[p] < 0.38) { const w = (0.38 - n2[p]) * 2; fr[p] -= w * 30; fg[p] -= w * 18; } if (fine[p] > 0.992) { fr[p] = fg[p] = fb[p] = 255; } }
  put(T.SNOW);
  // ice: pale blue sheet with white cracks
  base([128, 172, 200], [190, 222, 238], (p) => 0.6 * n1[p] + 0.4 * n2[p], () => 0.3);
  for (let p = 0; p < AREA; p++) {
    const c = Math.pow(1 - Math.abs(n3[p] * 2 - 1), 14) + 0.7 * Math.pow(1 - Math.abs(n5[p] * 2 - 1), 18);
    fr[p] += c * 70; fg[p] += c * 50; fb[p] += c * 30;
  }
  put(T.ICE);
  // ash: grey-violet dust with the odd glowing ember
  base([40, 34, 46], [80, 70, 86], (p) => 0.5 * n1[p] + 0.3 * n2[p] + 0.2 * fine[p], (p) => 0.3 + 0.45 * n2[p]);
  for (let p = 0; p < AREA; p++) if (fine[p] > 0.994) { fr[p] = 236; fg[p] = 110; fb[p] = 40; fh[p] = 0.9; }
  put(T.ASH);
  // dusk grass: dark purple blades of the shadow lands
  base([50, 44, 62], [94, 80, 104], (p) => 0.42 * n1[p] + 0.3 * n2[p] + 0.28 * n3[p], (p) => 0.4 + 0.45 * n3[p]);
  strokes(5000, 2, 6, 1.15, 0.82, 1.1);
  put(T.DUSK);

  const NA = new Float32Array(AREA), NB = new Float32Array(AREA), FOAM = new Float32Array(AREA);
  const pa = periodicFbm(SZ, 8, 3, rng), pb = periodicFbm(SZ, 8, 3, rng);
  for (let p = 0; p < AREA; p++) {
    NA[p] = (pa[p] - 0.5) * 0.62 + (fine[p] - 0.5) * 0.06;
    NB[p] = (pb[p] - 0.5) * 0.62 + (fine[(p * 7) % AREA] - 0.5) * 0.06;
    FOAM[p] = 0.45 + 0.55 * n3[p];
  }
  const avg = [];
  for (let t = 0; t < T_COUNT; t++) {
    let r = 0, g = 0, b = 0;
    for (let p = 0; p < AREA; p += 7) { r += R[t * AREA + p]; g += G[t * AREA + p]; b += B[t * AREA + p]; }
    const n = Math.ceil(AREA / 7);
    avg.push([r / n, g / n, b / n]);
  }
  return { R, G, B, H, NA, NB, FOAM, avg };
}

/* ---------- trees ---------- */
function swampLeaf(l, rnd) {
  const pal = [[30, 38, 22], [48, 60, 32], [70, 82, 44], [100, 108, 62], [138, 140, 90]];
  const v = clamp(l + (rnd - 0.5) * 0.35, 0, 0.999) * (pal.length - 1);
  const a = pal[Math.floor(v)], b = pal[Math.ceil(v)], t = v - Math.floor(v);
  return rgbS(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
}
/** A bare tree: the grey-brown dead wood of the canyon and the swamp, or the black, faintly glowing trees of the shadow lands. */
function makeDeadTree(rng, sz, ashen) {
  const W = 96, H = 120, S = SS, c = mkCanvas(W * S, H * S), g = c.getContext('2d');
  const bx = (W / 2) * S, by = (H - 8) * S;
  const th = (24 + rng.next() * 8) * sz * S, tw = 3.6 * sz * S;
  const light = ashen ? '#4a4052' : '#9a8a74', dark = ashen ? '#0c0910' : '#3a2e24';
  drawTrunk(g, bx, by, tw, th, light, dark);
  g.lineCap = 'round';
  const tips = [];
  const branch = (x, y, ang, len, w, depth) => {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    g.strokeStyle = depth >= 2 ? mixHex(light, dark, 0.45) : light; g.lineWidth = Math.max(0.7 * S, w);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + (rng.next() - 0.5) * len * 0.35, (y + y2) / 2, x2, y2); g.stroke();
    if (depth <= 0 || len < 3 * S) { tips.push([x2, y2]); return; }
    const n = 2 + (rng.next() < 0.3 ? 1 : 0);
    for (let k = 0; k < n; k++) branch(x2, y2, ang + (k - (n - 1) / 2) * 0.6 + (rng.next() - 0.5) * 0.4, len * (0.6 + rng.next() * 0.15), w * 0.64, depth - 1);
  };
  for (let k = 0; k < 3; k++) branch(bx + (k - 1) * tw * 0.4, by - th + 2 * S, -Math.PI / 2 + (k - 1) * 0.62 + (rng.next() - 0.5) * 0.3, (13 + rng.next() * 6) * sz * S, tw * 0.95, 3);
  // one low side branch
  branch(bx + (rng.next() < 0.5 ? -1 : 1) * tw * 0.5, by - th * 0.55, rng.next() < 0.5 ? -2.4 : -0.7, 9 * sz * S, tw * 0.6, 1);
  if (ashen) for (const [x, y] of tips) {
    const gr = g.createRadialGradient(x, y, 0, x, y, 3.2 * S);
    gr.addColorStop(0, 'rgba(210,130,255,0.6)'); gr.addColorStop(1, 'rgba(210,130,255,0)');
    g.fillStyle = gr; circle(g, x, y, 3.2 * S); g.fill();
  }
  let minX = bx, maxX = bx, minY = by;
  for (const [x, y] of tips) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); }
  const R = Math.max(10 * S, (maxX - minX) / 2);
  return sprite(c, bx, by, S, { canopy: { x: 0, y: ((minY + by - th) / 2 - by) / S, r: (R / S) * 0.6 }, hit: [(-R / S) * 0.6, (minY - by) / S, (R / S) * 0.6, 3] });
}
function leafColour(l, rnd) {
  const pal = [[34, 56, 24], [52, 86, 32], [76, 118, 42], [110, 150, 58], [160, 190, 86]];
  const v = clamp(l + (rnd - 0.5) * 0.35, 0, 0.999) * (pal.length - 1);
  const a = pal[Math.floor(v)], b = pal[Math.ceil(v)], t = v - Math.floor(v);
  return rgbS(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
}
function drawTrunk(g, bx, by, tw, th, light, dark) {
  const gr = g.createLinearGradient(bx - tw, 0, bx + tw, 0);
  gr.addColorStop(0, light); gr.addColorStop(0.5, mixHex(light, dark, 0.5)); gr.addColorStop(1, dark);
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(bx - tw * 1.7, by);
  g.quadraticCurveTo(bx - tw * 0.7, by - tw * 0.8, bx - tw * 0.6, by - th);
  g.lineTo(bx + tw * 0.6, by - th);
  g.quadraticCurveTo(bx + tw * 0.7, by - tw * 0.8, bx + tw * 1.7, by);
  g.closePath(); g.fill();
}
function makeBroadleaf(rng, sz, birch, style) {
  const willow = style === 'willow';
  const W = 84, H = 118, S = SS, c = mkCanvas(W * S, H * S), g = c.getContext('2d');
  const bx = (W / 2) * S, by = (H - 8) * S;
  const th = (birch ? 34 : 24 + rng.next() * 6) * sz * S, tw = (birch ? 2.6 : 4.4) * sz * S;
  if (birch) {
    drawTrunk(g, bx, by, tw, th + 14 * S, '#f1ece0', '#9c968a');
    g.fillStyle = '#2a2622';
    for (let k = 0; k < 7; k++) { const y = by - rng.next() * (th + 10 * S); g.fillRect(bx - tw * 0.6 + rng.next() * tw * 0.4, y, tw * (0.5 + rng.next() * 0.5), 1.2 * S); }
  } else {
    drawTrunk(g, bx, by, tw, th, willow ? '#6a5a46' : '#8a6a44', willow ? '#221a12' : '#33231a');
    g.strokeStyle = 'rgba(28,16,8,0.45)'; g.lineWidth = 0.8 * S;
    for (let k = 0; k < 4; k++) { const x = bx + (rng.next() - 0.5) * tw; line(g, x, by - 2 * S, x + (rng.next() - 0.5) * S, by - th * (0.5 + rng.next() * 0.4)); }
  }
  g.strokeStyle = birch ? '#6f6a60' : '#4a321c'; g.lineCap = 'round';
  for (let b = 0; b < 3; b++) {
    g.lineWidth = (2.2 - b * 0.5) * S * sz;
    const sx = bx + (rng.next() - 0.5) * tw, sy = by - th * (0.75 + b * 0.08);
    g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + (b - 1) * 8 * S, sy - 8 * S, sx + (b - 1) * 13 * S, sy - 15 * S); g.stroke();
  }
  const R = (birch ? 15 : 21 + rng.next() * 5) * sz * S;
  const ccx = bx + (rng.next() - 0.5) * 4 * S, ccy = by - th - R * (birch ? 0.9 : 0.62);
  const cl = mkCanvas(W * S, H * S), cg = cl.getContext('2d');
  const blobs = [];
  const nb = birch ? 9 : 10 + Math.floor(rng.next() * 5);
  for (let k = 0; k < nb; k++) {
    const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * R * 0.62;
    blobs.push({ x: ccx + Math.cos(a) * d * (birch ? 0.8 : 1.12), y: ccy + Math.sin(a) * d * (birch ? 1.25 : 0.85), r: R * (0.42 + rng.next() * 0.28) });
  }
  blobs.push({ x: ccx, y: ccy, r: R * 0.72 });
  const inside = (x, y) => blobs.some((b) => (x - b.x) ** 2 + (y - b.y) ** 2 < b.r * b.r);
  cg.fillStyle = birch ? '#3b5420' : willow ? '#1a2414' : '#22381a';
  for (const b of blobs) { circle(cg, b.x, b.y, b.r + 1.3 * S); cg.fill(); }
  for (const b of blobs) {
    const gr = cg.createRadialGradient(b.x - b.r * 0.4, b.y - b.r * 0.45, b.r * 0.1, b.x, b.y, b.r * 1.05);
    gr.addColorStop(0, birch ? '#b4d064' : willow ? '#7f8a4c' : '#86b04a'); gr.addColorStop(0.55, birch ? '#77a03c' : willow ? '#4b582c' : '#4f7c2c'); gr.addColorStop(1, birch ? '#4b6e28' : willow ? '#27301a' : '#2d4e1c');
    cg.fillStyle = gr; circle(cg, b.x, b.y, b.r); cg.fill();
  }
  const clumps = Math.floor((birch ? 380 : 560) * sz);
  for (let n = 0; n < clumps; n++) {
    const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * R * 1.1;
    const x = ccx + Math.cos(a) * d * 1.15, y = ccy + Math.sin(a) * d;
    if (!inside(x, y)) continue;
    const l = 0.55 - ((x - ccx) * 0.6 + (y - ccy) * 0.8) / (2.2 * R);
    cg.fillStyle = birch ? leafColour(clamp(l + 0.18, 0, 1), rng.next()) : willow ? swampLeaf(l, rng.next()) : leafColour(l, rng.next());
    cg.beginPath(); cg.ellipse(x, y, (1.2 + rng.next() * 1.6) * S, (1 + rng.next() * 1.2) * S, rng.next() * 3, 0, TAU); cg.fill();
  }
  cg.globalCompositeOperation = 'source-atop';
  const sh = cg.createRadialGradient(ccx - R * 0.55, ccy - R * 0.6, R * 0.15, ccx, ccy, R * 1.55);
  sh.addColorStop(0, 'rgba(255,244,180,0.20)'); sh.addColorStop(0.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(8,22,4,0.5)');
  cg.fillStyle = sh; cg.fillRect(0, 0, cl.width, cl.height);
  cg.globalCompositeOperation = 'source-over';
  if (willow) {
    // grey-green moss hanging from the lower edge of the crown
    cg.lineCap = 'round';
    for (let n = 0; n < 34; n++) {
      const x = ccx + (rng.next() - 0.5) * R * 2.0, y0 = ccy + R * (0.1 + rng.next() * 0.45), len = (6 + rng.next() * 12) * S;
      if (!inside(x, y0 - 2 * S)) continue;
      cg.strokeStyle = rng.next() < 0.5 ? 'rgba(120,132,92,0.9)' : 'rgba(78,90,58,0.9)'; cg.lineWidth = (0.8 + rng.next() * 0.8) * S;
      cg.beginPath(); cg.moveTo(x, y0); cg.quadraticCurveTo(x + (rng.next() - 0.5) * 3 * S, y0 + len * 0.5, x + (rng.next() - 0.5) * 2 * S, y0 + len); cg.stroke();
    }
  }
  g.drawImage(cl, 0, 0);
  return sprite(c, bx, by, S, { canopy: { x: (ccx - bx) / S, y: (ccy - by) / S, r: R / S }, hit: [-R / S * 0.75, (ccy - by) / S - R / S * 0.7, R / S * 0.75, 3] });
}
function makePine(rng, sz, snow) {
  const W = 66, H = 126, S = SS, c = mkCanvas(W * S, H * S), g = c.getContext('2d');
  const bx = (W / 2) * S, by = (H - 8) * S;
  drawTrunk(g, bx, by, 3.1 * sz * S, 18 * S, '#7d5d3c', '#2f2014');
  const tiers = 6 + Math.floor(rng.next() * 2), total = (80 + rng.next() * 14) * sz * S, baseW = (20 + rng.next() * 4) * sz * S;
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1), ty = by - 10 * S - f * total * 0.76, w = baseW * (1 - f * 0.8), th = total * 0.3 * (1 - f * 0.35);
    const ax = bx + (rng.next() - 0.5) * 1.5 * S;
    const pts = [[ax, ty - th]];
    pts.push([bx + w * 0.55, ty - th * 0.35]);
    const teeth = 7;
    for (let q = 0; q <= teeth; q++) pts.push([bx + w - (2 * w * q) / teeth, ty + (q % 2 ? -1.5 : 2.5) * S * (0.7 + rng.next() * 0.6)]);
    pts.push([bx - w * 0.55, ty - th * 0.35]);
    const gr = g.createLinearGradient(bx - w, 0, bx + w, 0);
    if (snow) { gr.addColorStop(0, '#4f7a5a'); gr.addColorStop(0.45, '#244636'); gr.addColorStop(1, '#10241c'); }
    else { gr.addColorStop(0, '#5d8f4e'); gr.addColorStop(0.45, '#2e5636'); gr.addColorStop(1, '#152c1e'); }
    g.fillStyle = '#10221a'; polyPath(g, pts.map((p) => [p[0] + 0.8 * S, p[1] + 0.8 * S])); g.fill();
    g.fillStyle = gr; polyPath(g, pts); g.fill();
    g.save(); polyPath(g, pts); g.clip();
    g.lineWidth = 0.9 * S;
    for (let n = 0; n < 60 * (w / S / 20); n++) {
      const x = bx - w + rng.next() * 2 * w, y = ty - th + rng.next() * (th + 2 * S), side = (x - bx) / w;
      g.strokeStyle = side < -0.1 ? 'rgba(150,200,120,0.45)' : side > 0.3 ? 'rgba(5,20,10,0.4)' : 'rgba(70,120,70,0.35)';
      line(g, x, y, x + side * 3 * S, y + 3 * S);
    }
    if (snow) {
      // snow lying on the upper side of each tier, thicker towards the light
      const sg = g.createLinearGradient(bx - w, 0, bx + w, 0);
      sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.6, '#e2ecf6'); sg.addColorStop(1, '#9fb4cc');
      g.fillStyle = sg; g.beginPath(); g.moveTo(bx - w * 1.1, ty - th * 0.28);
      for (let q = 0; q <= 8; q++) { const x = bx - w * 1.1 + (2.2 * w * q) / 8; g.lineTo(x, ty - th * (0.32 + 0.12 * (q / 8)) + (q % 2 ? -1 : 1.5) * S); }
      g.lineTo(bx + w * 1.1, ty - th - 4 * S); g.lineTo(bx - w * 1.1, ty - th - 4 * S); g.closePath(); g.fill();
    }
    g.restore();
  }
  return sprite(c, bx, by, S, { canopy: { x: 0, y: -total / S * 0.45, r: baseW / S * 0.8 }, hit: [-baseW / S * 0.6, -total / S * 0.85, baseW / S * 0.6, 3] });
}
function makeShadowBlob(rx, ry, alpha, blur) {
  const pad = blur * 2, c = mkCanvas(rx * 2 + pad * 2, ry * 2 + pad * 2), g = c.getContext('2d');
  softShadow(g, () => { g.beginPath(); g.ellipse(c.width / 2, c.height / 2, rx, ry, 0, 0, TAU); }, `rgba(0,0,0,${alpha})`, blur);
  return { c, ox: c.width / 2, oy: c.height / 2 };
}

/* ---------- berry bushes, mines, fish ---------- */
function makeBerryBush(rng) {
  const W = 44, H = 36, S = SS, c = mkCanvas(W * S, H * S), g = c.getContext('2d');
  const cx = (W / 2) * S, cy = (H - 13) * S;
  const blobs = [];
  for (let k = 0; k < 8; k++) blobs.push({ x: cx + (rng.next() - 0.5) * 20 * S, y: cy + (rng.next() - 0.6) * 9 * S, r: (6 + rng.next() * 4) * S });
  g.fillStyle = '#1d3314'; for (const b of blobs) { circle(g, b.x + 0.6 * S, b.y + 0.8 * S, b.r + S); g.fill(); }
  for (const b of blobs) {
    const gr = g.createRadialGradient(b.x - b.r * 0.4, b.y - b.r * 0.5, 1, b.x, b.y, b.r);
    gr.addColorStop(0, '#6f9c3c'); gr.addColorStop(1, '#2c4c1c'); g.fillStyle = gr; circle(g, b.x, b.y, b.r); g.fill();
  }
  for (let n = 0; n < 160; n++) {
    const b = blobs[n % blobs.length], a = rng.next() * TAU, d = Math.sqrt(rng.next()) * b.r;
    const x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d;
    g.fillStyle = leafColour(0.55 - ((x - cx) * 0.5 + (y - cy) * 0.9) / (40 * S), rng.next());
    g.beginPath(); g.ellipse(x, y, 1.3 * S, 0.9 * S, rng.next() * 3, 0, TAU); g.fill();
  }
  for (let n = 0; n < 26; n++) {
    const b = blobs[n % blobs.length], a = rng.next() * TAU, d = Math.sqrt(rng.next()) * b.r * 0.85;
    const x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d;
    g.fillStyle = rng.next() < 0.7 ? '#c41e3a' : '#7b1f5a'; circle(g, x, y, 1.6 * S); g.fill();
    g.fillStyle = 'rgba(255,230,230,0.85)'; circle(g, x - 0.5 * S, y - 0.6 * S, 0.5 * S); g.fill();
  }
  return sprite(c, cx, cy + 9 * S, S, { hit: [-13, -20, 13, 4] });
}
function makeRockPile(rng, gold) {
  const W = 62, H = 48, S = SS, c = mkCanvas(W * S, H * S), g = c.getContext('2d');
  const ax = (W / 2) * S, ay = (H - 12) * S;
  const rocks = [];
  const n = 4 + Math.floor(rng.next() * 2);
  for (let k = 0; k < n; k++) rocks.push({ x: ax + (rng.next() - 0.5) * 30 * S, y: ay - 4 * S + (rng.next() - 0.5) * 10 * S, r: (7 + rng.next() * 6) * S, cut: !gold && rng.next() < 0.45 });
  rocks.sort((a, b) => a.y - b.y);
  const pal = gold ? ['#b9a37e', '#8a7656', '#574632', '#352a1c'] : ['#cfcbc0', '#a7a397', '#76726a', '#4a4741'];
  for (const r of rocks) {
    const pts = [];
    const m = r.cut ? 5 : 7 + Math.floor(rng.next() * 2);
    for (let q = 0; q < m; q++) {
      const a = (q / m) * TAU + rng.next() * 0.3, rr = r.r * (r.cut ? 0.95 : 0.75 + rng.next() * 0.35);
      pts.push([r.x + Math.cos(a) * rr, r.y + Math.sin(a) * rr * 0.72 - (Math.sin(a) < 0 ? r.r * 0.35 : 0)]);
    }
    g.fillStyle = pal[3]; polyPath(g, pts.map((p) => [p[0] + 1.2 * S, p[1] + 1.2 * S])); g.fill();
    const gr = g.createLinearGradient(r.x - r.r, r.y - r.r, r.x + r.r, r.y + r.r * 0.6);
    gr.addColorStop(0, pal[0]); gr.addColorStop(0.5, pal[1]); gr.addColorStop(1, pal[2]);
    g.fillStyle = gr; polyPath(g, pts); g.fill();
    g.save(); polyPath(g, pts); g.clip();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 0.8 * S;
    line(g, r.x - r.r * 0.2, r.y - r.r * 0.8, r.x + r.r * 0.1, r.y + r.r * 0.5);
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1.2 * S;
    line(g, r.x - r.r * 0.8, r.y - r.r * 0.1, r.x - r.r * 0.2, r.y - r.r * 0.75);
    for (let s = 0; s < 18; s++) { g.fillStyle = rng.next() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.12)'; circle(g, r.x + (rng.next() - 0.5) * r.r * 1.8, r.y + (rng.next() - 0.5) * r.r * 1.2, 0.6 * S); g.fill(); }
    if (gold) {
      g.strokeStyle = 'rgba(255,214,80,0.8)'; g.lineWidth = 1.1 * S;
      g.beginPath(); g.moveTo(r.x - r.r * 0.5, r.y + r.r * 0.1); g.lineTo(r.x - r.r * 0.1, r.y - r.r * 0.2); g.lineTo(r.x + r.r * 0.4, r.y); g.stroke();
    }
    g.restore();
  }
  if (gold) {
    for (let k = 0; k < 9; k++) {
      const x = ax + (rng.next() - 0.5) * 34 * S, y = ay - 2 * S + (rng.next() - 0.5) * 12 * S, s = (1.8 + rng.next() * 2) * S;
      const pts = [[x - s, y], [x - s * 0.3, y - s * 0.9], [x + s * 0.8, y - s * 0.5], [x + s, y + s * 0.3], [x, y + s * 0.6]];
      g.fillStyle = '#7a5410'; polyPath(g, pts.map((p) => [p[0] + 0.6 * S, p[1] + 0.6 * S])); g.fill();
      const gr = g.createLinearGradient(x - s, y - s, x + s, y + s);
      gr.addColorStop(0, '#fff3a6'); gr.addColorStop(0.4, '#f6c935'); gr.addColorStop(1, '#a86c0c');
      g.fillStyle = gr; polyPath(g, pts); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.9)'; circle(g, x - s * 0.3, y - s * 0.4, 0.5 * S); g.fill();
    }
  }
  return sprite(c, ax, ay, S, { hit: [-18, -24, 18, 6] });
}
function makeFish() {
  const S = SS, c = mkCanvas(24 * S, 12 * S), g = c.getContext('2d');
  g.fillStyle = 'rgba(16,36,46,0.85)';
  g.beginPath(); g.ellipse(10 * S, 6 * S, 7 * S, 2.6 * S, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(3.5 * S, 6 * S); g.lineTo(0, 2.5 * S); g.lineTo(0.8 * S, 6 * S); g.lineTo(0, 9.5 * S); g.closePath(); g.fill();
  g.fillStyle = 'rgba(120,170,170,0.35)'; g.beginPath(); g.ellipse(11 * S, 5 * S, 4 * S, 1 * S, 0, 0, TAU); g.fill();
  return sprite(c, 10 * S, 6 * S, S, { hit: [-11, -7, 11, 7] });
}
function makeWaterFx() {
  const S = SS;
  const ring = mkCanvas(28 * S, 14 * S), rg = ring.getContext('2d');
  rg.strokeStyle = 'rgba(235,250,255,0.85)'; rg.lineWidth = 1.1 * S;
  rg.beginPath(); rg.ellipse(14 * S, 7 * S, 12 * S, 5.5 * S, 0, 0, TAU); rg.stroke();
  const streaks = [];
  for (let d = 0; d < 8; d++) {
    const a = (d / 8) * Math.PI, c = mkCanvas(30 * S, 30 * S), g = c.getContext('2d');
    g.translate(15 * S, 15 * S); g.rotate(a);
    g.strokeStyle = 'rgba(230,248,255,0.9)'; g.lineWidth = 1.1 * S; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-8 * S, 0); g.quadraticCurveTo(0, -2.2 * S, 8 * S, 0); g.stroke();
    g.strokeStyle = 'rgba(230,248,255,0.45)';
    g.beginPath(); g.moveTo(-4 * S, 3 * S); g.quadraticCurveTo(1 * S, 1.6 * S, 5 * S, 3 * S); g.stroke();
    streaks.push(c);
  }
  const glint = mkCanvas(10 * S, 10 * S), gg = glint.getContext('2d');
  gg.fillStyle = 'rgba(255,255,255,0.95)';
  gg.beginPath(); gg.moveTo(5 * S, 0); gg.lineTo(5.7 * S, 4.3 * S); gg.lineTo(10 * S, 5 * S); gg.lineTo(5.7 * S, 5.7 * S); gg.lineTo(5 * S, 10 * S); gg.lineTo(4.3 * S, 5.7 * S); gg.lineTo(0, 5 * S); gg.lineTo(4.3 * S, 4.3 * S); gg.closePath(); gg.fill();
  const puff = mkCanvas(32 * S, 32 * S), pg = puff.getContext('2d');
  const gr = pg.createRadialGradient(16 * S, 16 * S, 1, 16 * S, 16 * S, 16 * S);
  gr.addColorStop(0, 'rgba(206,202,196,0.75)'); gr.addColorStop(0.55, 'rgba(176,172,166,0.38)'); gr.addColorStop(1, 'rgba(160,156,150,0)');
  pg.fillStyle = gr; pg.fillRect(0, 0, puff.width, puff.height);
  const smoke = mkCanvas(32 * S, 32 * S), sg = smoke.getContext('2d');
  const sr = sg.createRadialGradient(16 * S, 16 * S, 1, 16 * S, 16 * S, 16 * S);
  sr.addColorStop(0, 'rgba(46,40,36,0.85)'); sr.addColorStop(0.55, 'rgba(56,50,46,0.45)'); sr.addColorStop(1, 'rgba(60,54,50,0)');
  sg.fillStyle = sr; sg.fillRect(0, 0, smoke.width, smoke.height);
  return { ring, streaks, glint, puff, smoke, flames: makeFlames() };
}
/** Six frames of a flickering flame, about 16 x 26 pixels, the base at the bottom centre. */
function makeFlames() {
  const S = SS, out = [];
  for (let f = 0; f < 6; f++) {
    const c = mkCanvas(18 * S, 28 * S), g = c.getContext('2d'), rng = new RNG(700 + f);
    g.translate(9 * S, 27 * S); g.scale(S, S);
    const tongue = (w, h, sway, col) => {
      g.beginPath(); g.moveTo(-w, 0);
      g.bezierCurveTo(-w * 1.1, -h * 0.45, sway - w * 0.3, -h * 0.7, sway, -h);
      g.bezierCurveTo(sway + w * 0.35, -h * 0.68, w * 1.1, -h * 0.42, w, 0);
      g.closePath(); g.fillStyle = col; g.fill();
    };
    const sw = Math.sin(f * 1.05) * 2.2;
    g.globalAlpha = 0.9;
    tongue(7, 22 + rng.next() * 4, sw, '#d23a12');
    tongue(5.2, 17 + rng.next() * 4, -sw * 0.7, '#f07a1a');
    tongue(3.4, 11 + rng.next() * 3, sw * 0.5, '#ffc93a');
    tongue(1.8, 6 + rng.next() * 2, 0, '#fff3b0');
    g.globalAlpha = 1;
    out.push({ c, ax: 9 * S, ay: 27 * S, w: c.width, h: c.height });
  }
  return out;
}

/* ---------- small ground decorations (1x, painted into the terrain) ---------- */
function makeDecor(kind, v) {
  const rng = new RNG(1000 + kind * 17 + v * 101);
  let c, g, ax, ay;
  const mk = (w, h, x, y) => { c = mkCanvas(w, h); g = c.getContext('2d'); ax = x; ay = y; };
  switch (kind) {
    case DECOR.FLOWER_Y: case DECOR.FLOWER_W: case DECOR.FLOWER_P: {
      mk(14, 10, 7, 6);
      const col = kind === DECOR.FLOWER_Y ? ['#f6d64a', '#b88a12'] : kind === DECOR.FLOWER_W ? ['#f8f4ea', '#c9c0a8'] : ['#b78ae6', '#6c3fa3'];
      for (let n = 0; n < 4 + v; n++) {
        const x = 2 + rng.next() * 10, y = 2 + rng.next() * 6;
        g.fillStyle = '#3e6a24'; g.fillRect(x, y + 1, 1, 2);
        g.fillStyle = col[1]; g.fillRect(x + 0.6, y + 0.6, 1.6, 1.6);
        g.fillStyle = col[0]; g.fillRect(x, y, 1.6, 1.6);
      }
      break;
    }
    case DECOR.TUFT: {
      mk(14, 11, 7, 10);
      g.lineWidth = 1;
      for (let n = 0; n < 7 + v * 2; n++) {
        const x = 7 + (rng.next() - 0.5) * 7, a = (rng.next() - 0.5) * 1.3, l = 4 + rng.next() * 5;
        g.strokeStyle = rng.next() < 0.5 ? 'rgba(46,86,26,0.9)' : 'rgba(132,170,70,0.9)';
        g.beginPath(); g.moveTo(x, 10); g.quadraticCurveTo(x + a * 3, 10 - l * 0.6, x + a * 5, 10 - l); g.stroke();
      }
      break;
    }
    case DECOR.ROCK: {
      mk(14, 10, 7, 7);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(8.5, 7.5, 5, 2, 0, 0, TAU); g.fill();
      const gr = g.createLinearGradient(3, 2, 10, 8); gr.addColorStop(0, '#c9c4b6'); gr.addColorStop(1, '#6e6a60');
      g.fillStyle = gr; g.beginPath(); g.ellipse(7, 5.5, 3.6 + v * 0.6, 2.6 + v * 0.3, -0.2, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(5, 4, 2, 1);
      break;
    }
    case DECOR.MUSHROOM: {
      mk(10, 10, 5, 8);
      for (let n = 0; n < 1 + (v % 2) + 1; n++) {
        const x = 3 + n * 3.4, y = 8 - n;
        g.fillStyle = '#eae2cc'; g.fillRect(x - 0.5, y - 3, 1.2, 3);
        g.fillStyle = v === 2 ? '#9a6a3a' : '#c8322a'; g.beginPath(); g.ellipse(x, y - 3, 2.4, 1.5, 0, Math.PI, 0); g.fill();
        if (v !== 2) { g.fillStyle = '#fff'; g.fillRect(x - 1, y - 4, 0.8, 0.8); g.fillRect(x + 0.6, y - 3.6, 0.7, 0.7); }
      }
      break;
    }
    case DECOR.FERN: {
      mk(18, 12, 9, 10);
      g.lineWidth = 1;
      for (let n = 0; n < 6; n++) {
        const a = -Math.PI / 2 + (n - 2.5) * 0.45, l = 6 + rng.next() * 3;
        g.strokeStyle = n % 2 ? '#3f6e2a' : '#5e8f3a';
        g.beginPath(); g.moveTo(9, 10); g.quadraticCurveTo(9 + Math.cos(a) * l * 0.5, 10 + Math.sin(a) * l * 0.7, 9 + Math.cos(a) * l, 10 + Math.sin(a) * l * 0.55 + 2); g.stroke();
      }
      break;
    }
    case DECOR.REEDS: {
      mk(16, 26, 8, 24);
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(10, 24, 6, 1.6, 0, 0, TAU); g.fill();
      for (let n = 0; n < 7 + v * 2; n++) {
        const x = 8 + (rng.next() - 0.5) * 9, h = 12 + rng.next() * 10, bend = (rng.next() - 0.3) * 4;
        g.strokeStyle = rng.next() < 0.5 ? '#5b7a2e' : '#8a9a48'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, 24); g.quadraticCurveTo(x + bend * 0.3, 24 - h * 0.6, x + bend, 24 - h); g.stroke();
        if (n < 2) { g.fillStyle = '#5a3a1e'; g.beginPath(); g.ellipse(x + bend * 0.9, 24 - h + 3, 1.2, 2.8, 0, 0, TAU); g.fill(); }
      }
      break;
    }
    case DECOR.LILY: {
      mk(14, 8, 7, 4);
      g.fillStyle = 'rgba(10,40,30,0.35)'; g.beginPath(); g.ellipse(7.8, 4.6, 5, 2.4, 0, 0, TAU); g.fill();
      g.fillStyle = '#4f8a36'; g.beginPath(); g.ellipse(7, 4, 5, 2.3, 0, 0.35, TAU - 0.05); g.lineTo(7, 4); g.closePath(); g.fill();
      g.fillStyle = 'rgba(180,230,120,0.4)'; g.beginPath(); g.ellipse(6, 3.4, 2.5, 0.9, 0, 0, TAU); g.fill();
      if (v === 1) { g.fillStyle = '#f3b6cf'; circle(g, 8, 3, 1.4); g.fill(); g.fillStyle = '#fff3a0'; g.fillRect(7.6, 2.6, 0.8, 0.8); }
      break;
    }
    case DECOR.PEBBLES: {
      mk(14, 8, 7, 5);
      for (let n = 0; n < 4 + v; n++) {
        const x = 2 + rng.next() * 10, y = 2 + rng.next() * 4;
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 0.6, y + 0.6, 1.6, 1);
        g.fillStyle = rng.next() < 0.5 ? '#bfb6a2' : '#8f8676'; g.fillRect(x, y, 1.6, 1.2);
      }
      break;
    }
    default: { // LOG
      mk(20, 10, 10, 7);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(11, 7.5, 8, 2, -0.3, 0, TAU); g.fill();
      g.strokeStyle = '#5b3e22'; g.lineWidth = 3; g.lineCap = 'round'; line(g, 3, 7, 16, 3);
      g.strokeStyle = '#86613a'; g.lineWidth = 1; line(g, 3, 6, 16, 2);
      g.fillStyle = '#c9a26e'; circle(g, 16.4, 2.8, 1.6); g.fill();
    }
  }
  return { c, ax, ay };
}

/* ---------- the look of each age ----------
   Buildings are drawn from the same shapes in every age; the walls and roofs change:
   Hearth: timber frame and thatch. Banner: whitewashed plaster and red clay tiles.
   Keep: dressed grey stone and blue slate. Crown: pale ornate stone, dark slate, gold trim. */
const BSTYLE = { age: 1, col: null, fac: 'river' };
const AGE_LOOK = {
  1: { stone: '#a39a89', roof: null },
  2: { stone: '#a39a89', roof: { base: '#a8532e', pal: ['#c4693a', '#a8532e', '#8a4224', '#73361d'], rows: 11 } },
  3: { stone: '#9c968c', roof: { base: '#5a6474', pal: ['#6e7888', '#5a6474', '#4a5262', '#3c4352'], rows: 12 } },
  4: { stone: '#d2c3a2', roof: { base: '#3e4a60', pal: ['#52607a', '#3e4a60', '#323c50', '#283042'], rows: 12, trim: '#d8b04a' } },
};
/* Each faction roofs its buildings its own way (River Kingdom keeps the looks above):
   Highland Clans: dark heather thatch, then mossy green slate and near-black slate.
   Steppe Riders: ochre straw, then yellow-ochre tiles, rust-red tiles and lacquered crimson.
   Mountain Realm: grey shingle, then stone slabs, pale grey slate and silver-blue slate. */
const FACTION_LOOK = {
  river: { thatch: null, roofs: {} },
  highland: {
    thatch: { colour: '#8c7650', palette: ['#a99064', '#8c7650', '#6a5a3c', '#4e4230'] },
    roofs: {
      2: { base: '#56603e', pal: ['#6a7650', '#56603e', '#464f32', '#3a4128'], rows: 11 },
      3: { base: '#46524c', pal: ['#58665e', '#46524c', '#38423e', '#2c3430'], rows: 12 },
      4: { base: '#2e3236', pal: ['#3e4448', '#2e3236', '#24282c', '#1c1f22'], rows: 12, trim: '#d8b04a' },
    },
  },
  steppe: {
    thatch: { colour: '#c8913c', palette: ['#e4b060', '#c8913c', '#a06e28', '#7a521c'] },
    roofs: {
      2: { base: '#c08a32', pal: ['#d8a24a', '#c08a32', '#9e6e24', '#80561a'], rows: 11 },
      3: { base: '#8e3a2a', pal: ['#a84a36', '#8e3a2a', '#742e20', '#5e2418'], rows: 12 },
      4: { base: '#9a1e26', pal: ['#b42e34', '#9a1e26', '#7e161e', '#641016'], rows: 12, trim: '#e8c45a' },
    },
  },
  mountain: {
    thatch: { colour: '#8a7a66', palette: ['#a29380', '#8a7a66', '#6c5e4c', '#544838'] },
    roofs: {
      2: { base: '#8e8270', pal: ['#a69a86', '#8e8270', '#766c5c', '#5e564a'], rows: 9 },
      3: { base: '#a4a29c', pal: ['#bab8b2', '#a4a29c', '#8c8a84', '#76746e'], rows: 12 },
      4: { base: '#b4c0cc', pal: ['#cad4de', '#b4c0cc', '#9aa6b4', '#84909e'], rows: 12, trim: '#f2f4f6' },
    },
  },
};
/** The look of an age for the faction being drawn now. */
function ageLook(age) {
  const base = AGE_LOOK[age], f = FACTION_LOOK[BSTYLE.fac] || FACTION_LOOK.river, roof = f.roofs[age];
  return roof ? { stone: base.stone, roof } : base;
}
/** Rows of overlapping tiles or slates on a roof face (drawn instead of thatch from the Banner Age on). */
function tileRoof(g, pts, dx, dy, f, rng, look) {
  const base = look.base;
  g.fillStyle = shade(base, f); polyPath(g, pts); g.fill();
  g.save(); polyPath(g, pts); g.clip();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  // courses run across the slope (perpendicular to the way water runs off)
  const px = -dy, py = dx, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2 + 2 * SS;
  const step = 3.2 * SS, n = Math.ceil((2 * R) / step), tw = 4.2 * SS;
  for (let r = 0; r <= n; r++) {
    const off = -R + r * step, ox = cx + dx * off, oy = cy + dy * off;
    // the shadowed lower edge of the course above
    g.strokeStyle = shade(look.pal[3], f, 0.85); g.lineWidth = 1.1 * SS;
    line(g, ox - px * R, oy - py * R, ox + px * R, oy + py * R);
    const m = Math.ceil((2 * R) / tw);
    for (let q = 0; q < m; q++) {
      const s0 = -R + (q + (r % 2) * 0.5) * tw, ax = ox + px * s0, ay = oy + py * s0;
      g.fillStyle = shade(look.pal[Math.floor(rng.next() * 3)], f, 0.55 + rng.next() * 0.25);
      g.beginPath(); g.moveTo(ax + px * 0.3 * SS, ay + py * 0.3 * SS);
      g.lineTo(ax + px * (tw - 0.3 * SS), ay + py * (tw - 0.3 * SS));
      g.lineTo(ax + px * (tw - 0.3 * SS) + dx * (step - 1.1 * SS), ay + py * (tw - 0.3 * SS) + dy * (step - 1.1 * SS));
      g.lineTo(ax + px * 0.3 * SS + dx * (step - 1.1 * SS), ay + py * 0.3 * SS + dy * (step - 1.1 * SS));
      g.closePath(); g.fill();
    }
  }
  const lg = g.createLinearGradient(pts[0][0], pts[0][1], pts[pts.length - 1][0], pts[pts.length - 1][1]);
  lg.addColorStop(0, 'rgba(0,0,0,0.16)'); lg.addColorStop(1, 'rgba(255,240,220,0.08)');
  g.fillStyle = lg; polyPath(g, pts); g.fill();
  g.restore();
  // a neat eave board along the first edge, gilded in the Crown Age
  g.strokeStyle = look.trim || shade(look.pal[3], f * 0.8); g.lineWidth = (look.trim ? 1.6 : 1.2) * SS;
  line(g, pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
}

/* ---------- Town Hall (Hearth Age: timber, plaster and thatch) ---------- */
function stoneFace(g, P, O, U, Vv, f, rng) {
  const F = (s, t) => P(O[0] + U[0] * s + Vv[0] * t, O[1] + U[1] * s + Vv[1] * t, O[2] + U[2] * s + Vv[2] * t);
  const pts = [F(0, 0), F(1, 0), F(1, 1), F(0, 1)];
  const stoneC = ageLook(BSTYLE.age).stone;
  g.fillStyle = shade(stoneC, f); polyPath(g, pts); g.fill();
  g.save(); polyPath(g, pts); g.clip();
  const len = Math.hypot(U[0], U[1]) * 1.6, rows = Math.max(2, Math.round(Math.abs(Vv[2]) / 5));
  for (let r = 0; r < rows; r++) {
    const t0 = r / rows, t1 = (r + 1) / rows, n = Math.max(2, Math.round(len * 2.2)), off = (r % 2) * 0.5;
    for (let q = -1; q < n; q++) {
      const s0 = (q + off) / n, s1 = (q + off + 1) / n, v = 0.86 + rng.next() * 0.22;
      g.fillStyle = shade(stoneC, f * v);
      polyPath(g, [F(s0 + 0.01, t0 + 0.06), F(s1 - 0.01, t0 + 0.06), F(s1 - 0.01, t1 - 0.04), F(s0 + 0.01, t1 - 0.04)]); g.fill();
    }
  }
  g.restore();
}
function timberWall(g, P, O, U, Vv, f, rng, opts) {
  const F = (s, t) => P(O[0] + U[0] * s + Vv[0] * t, O[1] + U[1] * s + Vv[1] * t, O[2] + U[2] * s + Vv[2] * t);
  const quad = (s0, t0, s1, t1) => polyPath(g, [F(s0, t0), F(s1, t0), F(s1, t1), F(s0, t1)]);
  if (BSTYLE.age >= 3) { masonWall(g, P, O, U, Vv, f, rng, opts, F, quad); return; }
  const banner = BSTYLE.age === 2;
  if (banner) opts = Object.assign({}, opts, { posts: [0, 1], braces: [] });
  quad(0, 0, 1, 1); g.fillStyle = shade(banner ? '#f1ead8' : '#e8dcbf', f); g.fill();
  g.save(); quad(0, 0, 1, 1); g.clip();
  for (let n = 0; n < 900; n++) {
    const p = F(rng.next(), rng.next());
    g.fillStyle = rng.next() < 0.5 ? `rgba(120,100,70,${0.08 + rng.next() * 0.1})` : 'rgba(255,250,235,0.12)';
    g.fillRect(p[0], p[1], SS * 1.2, SS * 1.2);
  }
  const bottom = g.createLinearGradient(...F(0.5, 0), ...F(0.5, 0.35));
  bottom.addColorStop(0, 'rgba(90,70,40,0.28)'); bottom.addColorStop(1, 'rgba(90,70,40,0)');
  g.fillStyle = bottom; quad(0, 0, 1, 1); g.fill();
  g.restore();
  const beam = (s1, t1, s2, t2, w = 2.6) => {
    const a = F(s1, t1), b = F(s2, t2);
    g.strokeStyle = shade('#4a301c', f); g.lineWidth = w * SS; line(g, a[0], a[1], b[0], b[1]);
    g.strokeStyle = shade('#7a5634', f, 0.7); g.lineWidth = 0.8 * SS; line(g, a[0] - 0.6 * SS, a[1] - 0.6 * SS, b[0] - 0.6 * SS, b[1] - 0.6 * SS);
  };
  for (const o of opts.windows || []) {
    quad(o[0] - 0.035, o[2] - 0.05, o[1] + 0.035, o[3] + 0.05); g.fillStyle = shade('#5a3c22', f); g.fill();
    quad(o[0], o[2], o[1], o[3]); g.fillStyle = shade('#2a1c12', f); g.fill();
    const glow = F((o[0] + o[1]) / 2, (o[2] + o[3]) / 2);
    g.fillStyle = 'rgba(255,190,90,0.18)'; circle(g, glow[0], glow[1], 3 * SS); g.fill();
    beam((o[0] + o[1]) / 2, o[2], (o[0] + o[1]) / 2, o[3], 1.3);
    beam(o[0], (o[2] + o[3]) / 2, o[1], (o[2] + o[3]) / 2, 1.3);
    beam(o[0] - 0.04, o[2] - 0.06, o[1] + 0.04, o[2] - 0.06, 2.2);
  }
  beam(0, 0.02, 1, 0.02, 3.2); beam(0, 0.5, 1, 0.5); beam(0, 0.98, 1, 0.98, 3.2);
  for (const s of opts.posts) beam(s, 0, s, 1, 3);
  for (const [s1, t1, s2, t2] of opts.braces || []) beam(s1, t1, s2, t2, 2.2);
  if (opts.door) {
    const [d0, d1, dt] = opts.door, sc = (d0 + d1) / 2, rs = (d1 - d0) / 2, pts = [F(d0, 0), F(d0, dt * 0.72)];
    for (let a = Math.PI; a >= 0; a -= Math.PI / 10) pts.push(F(sc + Math.cos(a) * rs, dt * 0.72 + Math.sin(a) * dt * 0.28));
    pts.push(F(d1, 0));
    const frame = pts.map((p) => p);
    g.fillStyle = shade('#3e2716', f); polyPath(g, frame); g.fill();
    g.save(); polyPath(g, frame); g.clip();
    const dg = g.createLinearGradient(...F(d0, 0.3), ...F(d1, 0.3)); dg.addColorStop(0, shade('#7a5230', f)); dg.addColorStop(1, shade('#4a301a', f));
    g.fillStyle = dg; polyPath(g, frame); g.fill();
    g.strokeStyle = 'rgba(20,10,4,0.6)'; g.lineWidth = 0.8 * SS;
    for (let q = 1; q < 5; q++) { const a = F(d0 + ((d1 - d0) * q) / 5, 0), b = F(d0 + ((d1 - d0) * q) / 5, dt); line(g, a[0], a[1], b[0], b[1]); }
    g.fillStyle = '#20160e';
    for (const tt of [0.25, 0.55]) for (let q = 0; q < 4; q++) { const p = F(d0 + ((d1 - d0) * (q + 0.5)) / 4, tt); circle(g, p[0], p[1], 0.7 * SS); g.fill(); }
    g.restore();
    const r = F(sc + rs * 0.45, 0.35); g.strokeStyle = '#c9a24a'; g.lineWidth = 0.8 * SS; circle(g, r[0], r[1], 1.4 * SS); g.stroke();
  }
}
/** Stone walls (Keep and Crown Ages): coursed masonry, stone-framed windows, an arched door. */
function masonWall(g, P, O, U, Vv, f, rng, opts, F, quad) {
  stoneFace(g, P, O, U, Vv, f, rng);
  const crown = BSTYLE.age >= 4;
  const frameC = crown ? '#efe4c8' : '#c9c1b0';
  for (const o of opts.windows || []) {
    const top = o[3] + (o[3] - o[2]) * 0.25, sc = (o[0] + o[1]) / 2, rs = (o[1] - o[0]) / 2 + 0.035;
    const pts = [F(o[0] - 0.035, o[2] - 0.05)];
    for (let a = Math.PI; a >= 0; a -= Math.PI / 8) pts.push(F(sc + Math.cos(a) * rs, o[3] + Math.sin(a) * (top - o[3] + 0.04)));
    pts.push(F(o[1] + 0.035, o[2] - 0.05));
    g.fillStyle = shade(frameC, f); polyPath(g, pts); g.fill();
    const inner = [F(o[0], o[2])];
    for (let a = Math.PI; a >= 0; a -= Math.PI / 8) inner.push(F(sc + Math.cos(a) * (rs - 0.035), o[3] + Math.sin(a) * (top - o[3])));
    inner.push(F(o[1], o[2]));
    g.fillStyle = shade('#1e1812', f); polyPath(g, inner); g.fill();
    const glow = F(sc, (o[2] + o[3]) / 2);
    g.fillStyle = 'rgba(255,190,90,0.22)'; circle(g, glow[0], glow[1], 3 * SS); g.fill();
    g.strokeStyle = shade('#3a3026', f); g.lineWidth = 0.9 * SS;
    { const a = F(sc, o[2]), b = F(sc, top - 0.02); line(g, a[0], a[1], b[0], b[1]); }
  }
  // a string course near the top; in the Crown Age a band in the team colour with gold edges
  if (crown && BSTYLE.col) {
    quad(0, 0.86, 1, 0.95); g.fillStyle = shade(BSTYLE.col.main, f); g.fill();
    g.strokeStyle = shade('#d8b04a', f); g.lineWidth = 1 * SS;
    for (const t of [0.86, 0.95]) { const a = F(0, t), b = F(1, t); line(g, a[0], a[1], b[0], b[1]); }
  } else {
    quad(0, 0.9, 1, 0.95); g.fillStyle = shade(frameC, f * 0.95); g.fill();
  }
  quad(0, 0, 1, 0.06); g.fillStyle = shade('#6e675c', f); g.fill();
  if (opts.door) {
    const [d0, d1, dt] = opts.door, sc = (d0 + d1) / 2, rs = (d1 - d0) / 2;
    const arch = (pad) => { const pts = [F(d0 - pad, 0), F(d0 - pad, dt * 0.7)]; for (let a = Math.PI; a >= 0; a -= Math.PI / 10) pts.push(F(sc + Math.cos(a) * (rs + pad), dt * 0.7 + Math.sin(a) * (dt * 0.3 + pad))); pts.push(F(d1 + pad, 0)); return pts; };
    g.fillStyle = shade(frameC, f); polyPath(g, arch(0.04)); g.fill();
    const fr = arch(0);
    const dg = g.createLinearGradient(...F(d0, 0.3), ...F(d1, 0.3)); dg.addColorStop(0, shade('#6a4426', f)); dg.addColorStop(1, shade('#3e2614', f));
    g.fillStyle = dg; polyPath(g, fr); g.fill();
    g.save(); polyPath(g, fr); g.clip();
    g.strokeStyle = 'rgba(20,10,4,0.6)'; g.lineWidth = 0.8 * SS;
    for (let q = 1; q < 5; q++) { const a = F(d0 + ((d1 - d0) * q) / 5, 0), b = F(d0 + ((d1 - d0) * q) / 5, dt); line(g, a[0], a[1], b[0], b[1]); }
    g.strokeStyle = '#2a2622'; g.lineWidth = 1.1 * SS;
    for (const tt of [0.25, 0.55]) { const a = F(d0, tt), b = F(d1, tt); line(g, a[0], a[1], b[0], b[1]); }
    g.restore();
  }
}
function thatchFace(g, P, pts3, down3, f, rng, opts = {}) {
  const pts = pts3.map((p) => P(p[0], p[1], p[2]));
  const look = ageLook(BSTYLE.age).roof;
  if (look && !opts.keepThatch) {
    const o = P(pts3[0][0], pts3[0][1], pts3[0][2]), dd = P(pts3[0][0] + down3[0], pts3[0][1] + down3[1], pts3[0][2] + down3[2]);
    let dx = dd[0] - o[0], dy = dd[1] - o[1]; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    tileRoof(g, pts, dx, dy, f, rng, look);
    return;
  }
  const ft = (FACTION_LOOK[BSTYLE.fac] || FACTION_LOOK.river).thatch;
  if (ft && !opts.colour) opts = Object.assign({}, opts, ft);
  const base = opts.colour || '#c29a4c';
  g.fillStyle = shade(base, f); polyPath(g, pts); g.fill();
  g.save(); polyPath(g, pts); g.clip();
  const o = P(pts3[0][0], pts3[0][1], pts3[0][2]), dd = P(pts3[0][0] + down3[0], pts3[0][1] + down3[1], pts3[0][2] + down3[2]);
  let dx = dd[0] - o[0], dy = dd[1] - o[1]; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const n = Math.floor(((x1 - x0) * (y1 - y0)) / (SS * SS * 5));
  g.lineWidth = 1 * SS; g.lineCap = 'round';
  const pal = opts.palette || ['#e2c372', '#c39a4a', '#97722f', '#6f521f'];
  for (let k = 0; k < n; k++) {
    const x = x0 + rng.next() * (x1 - x0), y = y0 + rng.next() * (y1 - y0), len = (4 + rng.next() * 8) * SS;
    g.strokeStyle = shade(pal[Math.floor(rng.next() * pal.length)], f, 0.55);
    line(g, x, y, x + dx * len, y + dy * len);
  }
  if (opts.courses !== false && pts3.length >= 4) {
    g.strokeStyle = 'rgba(60,40,14,0.35)'; g.lineWidth = 1.4 * SS;
    for (let c = 1; c < 6; c++) {
      const t = c / 6;
      const a = [lerp(pts[0][0], pts[3][0], t), lerp(pts[0][1], pts[3][1], t)], b = [lerp(pts[1][0], pts[2][0], t), lerp(pts[1][1], pts[2][1], t)];
      g.beginPath(); g.moveTo(a[0], a[1]);
      for (let s = 1; s <= 12; s++) { const u = s / 12; g.lineTo(lerp(a[0], b[0], u), lerp(a[1], b[1], u) + Math.sin(u * 20 + c) * 0.6 * SS); }
      g.stroke();
    }
  }
  const lg = g.createLinearGradient(pts[0][0], pts[0][1], pts[pts.length - 1][0], pts[pts.length - 1][1]);
  lg.addColorStop(0, 'rgba(0,0,0,0.18)'); lg.addColorStop(1, 'rgba(255,240,200,0.06)');
  g.fillStyle = lg; polyPath(g, pts); g.fill();
  g.restore();
  // ragged eave along the first edge
  g.strokeStyle = shade('#5d431a', f, 0.9); g.lineWidth = 1 * SS;
  const e0 = pts[0], e1 = pts[1], steps = Math.ceil(Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) / (1.6 * SS));
  for (let s = 0; s <= steps; s++) { const u = s / steps, x = lerp(e0[0], e1[0], u), y = lerp(e0[1], e1[1], u); line(g, x, y - 1 * SS, x + dx * 2.5 * SS, y + dy * (1.5 + rng.next() * 2.2) * SS); }
}
function drawBarrel(g, x, y, rng) {
  const r = 4.6 * SS, h = 10 * SS;
  const gr = g.createLinearGradient(x - r, 0, x + r, 0); gr.addColorStop(0, '#9a6a3a'); gr.addColorStop(0.6, '#6a4424'); gr.addColorStop(1, '#3a2412');
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 3 * SS, y + 1 * SS, r * 1.2, r * 0.5, 0, 0, TAU); g.fill();
  g.fillStyle = gr; g.beginPath(); g.moveTo(x - r, y - h); g.lineTo(x - r, y); g.ellipse(x, y, r, r * 0.45, 0, Math.PI, 0, true); g.lineTo(x + r, y - h); g.closePath(); g.fill();
  g.strokeStyle = '#2b2b2b'; g.lineWidth = 1 * SS;
  for (const t of [0.25, 0.75]) { g.beginPath(); g.ellipse(x, y - h * t, r, r * 0.45, 0, 0, Math.PI); g.stroke(); }
  g.fillStyle = '#b4875a'; g.beginPath(); g.ellipse(x, y - h, r, r * 0.45, 0, 0, TAU); g.fill();
  g.strokeStyle = '#5a3a1e'; g.lineWidth = 0.7 * SS; g.beginPath(); g.ellipse(x, y - h, r * 0.7, r * 0.3, 0, 0, TAU); g.stroke();
}
function makeTownHall(col) {
  const S = SS, W = 330, H = 316, ox = 150 * S, oy = 160 * S;
  const c = mkCanvas(W * S, H * S), g = c.getContext('2d');
  const P = (x, y, z) => [ox + (x - y) * 32 * S, oy + (x + y) * 16 * S - z * S];
  const rng = new RNG(4242);
  const shadowPts = [];
  const lift = (x, y, z) => [x + z * 0.0115, y - z * 0.0035];
  const addShadowBox = (x0, y0, x1, y1, z) => { for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { shadowPts.push(P(x, y, 0)); const q = lift(x, y, z); shadowPts.push(P(q[0], q[1], 0)); } };
  addShadowBox(0.4, 1.2, 3.62, 3.56, 50);
  for (const [x, y, z] of [[1.55, 2.38, 98], [2.45, 2.38, 98], [1.0, 1.05, 146], [0.32, 0.37, 104], [1.68, 0.37, 104], [1.68, 1.73, 104]]) { const q = lift(x, y, z); shadowPts.push(P(q[0], q[1], 0)); }
  const hull = convexHull(shadowPts);
  softShadow(g, () => polyPath(g, hull), 'rgba(0,0,0,0.45)', 12 * S);

  // stone plinth
  polyPath(g, [P(0.3, 0.5, 7), P(3.7, 0.5, 7), P(3.7, 3.6, 7), P(0.3, 3.6, 7)]); g.fillStyle = '#9b9384'; g.fill();
  stoneFace(g, P, [0.3, 3.6, 0], [3.4, 0, 0], [0, 0, 7], 0.95, rng);
  stoneFace(g, P, [3.7, 3.6, 0], [0, -3.1, 0], [0, 0, 7], 0.68, rng);

  // tower at the back
  stoneFace(g, P, [0.45, 1.55, 7], [1.05, 0, 0], [0, 0, 38], 0.95, rng);
  stoneFace(g, P, [1.5, 1.55, 7], [0, -1.05, 0], [0, 0, 38], 0.66, rng);
  timberWall(g, P, [0.4, 1.6, 45], [1.15, 0, 0], [0, 0, 59], 0.96, rng, { posts: [0, 0.5, 1], braces: [[0, 0.05, 0.5, 0.45], [1, 0.05, 0.5, 0.45]], windows: [[0.68, 0.8, 0.6, 0.85]] });
  timberWall(g, P, [1.55, 1.6, 45], [0, -1.15, 0], [0, 0, 59], 0.68, rng, { posts: [0, 0.5, 1], braces: [[0, 0.05, 0.5, 0.45]], windows: [[0.66, 0.76, 0.6, 0.85]] });
  thatchFace(g, P, [[0.32, 0.37, 104], [0.32, 1.73, 104], [1.0, 1.05, 146]], [-0.3, 0, -1], 1.05, rng, { courses: false });
  thatchFace(g, P, [[0.32, 1.73, 104], [1.68, 1.73, 104], [1.0, 1.05, 146]], [0, 0.4, -1], 0.94, rng, { courses: false });
  thatchFace(g, P, [[1.68, 1.73, 104], [1.68, 0.37, 104], [1.0, 1.05, 146]], [0.4, 0, -1], 0.64, rng, { courses: false });

  // main hall walls
  timberWall(g, P, [0.6, 3.35, 7], [2.8, 0, 0], [0, 0, 43], 0.97, rng, {
    posts: [0, 0.16, 0.33, 0.67, 0.84, 1], braces: [[0, 0.05, 0.16, 0.48], [1, 0.05, 0.84, 0.48], [0.33, 0.52, 0.42, 0.95], [0.67, 0.52, 0.58, 0.95]],
    windows: [[0.205, 0.29, 0.56, 0.84], [0.71, 0.795, 0.56, 0.84]], door: [0.42, 0.58, 0.78],
  });
  timberWall(g, P, [3.4, 3.35, 7], [0, -1.95, 0], [0, 0, 43], 0.7, rng, {
    posts: [0, 0.2, 0.5, 0.8, 1], braces: [[0.2, 0.05, 0.5, 0.48], [0.8, 0.05, 0.5, 0.48]], windows: [[0.28, 0.42, 0.56, 0.84], [0.58, 0.72, 0.56, 0.84]],
  });

  // wood shed on the right
  const logs = (O, U, Vv, f) => {
    const F = (s, t) => P(O[0] + U[0] * s + Vv[0] * t, O[1] + U[1] * s + Vv[1] * t, O[2] + U[2] * s + Vv[2] * t);
    polyPath(g, [F(0, 0), F(1, 0), F(1, 1), F(0, 1)]); g.fillStyle = shade('#3a2414', f); g.fill();
    for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) {
      const p = F((q + 0.5 + (r % 2) * 0.4) / 6.4, (r + 0.5) / 4.2);
      g.fillStyle = shade('#6a4626', f); circle(g, p[0], p[1], 2.4 * S); g.fill();
      g.fillStyle = shade('#d4ac74', f); circle(g, p[0] - 0.3 * S, p[1] - 0.3 * S, 1.8 * S); g.fill();
      g.strokeStyle = shade('#9a7448', f); g.lineWidth = 0.5 * S; circle(g, p[0] - 0.3 * S, p[1] - 0.3 * S, 1 * S); g.stroke();
    }
  };
  logs([3.42, 3.28, 0], [0.44, 0, 0], [0, 0, 24], 0.95);
  logs([3.86, 3.28, 0], [0, -0.8, 0], [0, 0, 24], 0.66);
  g.strokeStyle = '#3a2414'; g.lineWidth = 2.4 * S;
  for (const [x, y] of [[3.88, 3.3], [3.88, 2.47]]) { const a = P(x, y, 0), b = P(x, y, 27); line(g, a[0], a[1], b[0], b[1]); }
  thatchFace(g, P, [[3.95, 3.36, 23], [3.95, 2.4, 23], [3.4, 2.4, 34], [3.4, 3.36, 34]], [1, 0, -0.4], 0.72, rng, { courses: false });
  thatchFace(g, P, [[3.4, 3.36, 34], [3.95, 3.36, 23], [3.95, 3.36, 21], [3.4, 3.36, 32]], [0.5, 0, -0.5], 0.9, rng, { courses: false });

  // hall roof
  const eave = 47, ridge = 98;
  thatchFace(g, P, [[3.62, 1.2, eave], [0.4, 1.2, eave], [1.55, 2.38, ridge], [2.45, 2.38, ridge]], [0, -1, -1], 0.85, rng);
  thatchFace(g, P, [[0.4, 3.56, eave], [3.62, 3.56, eave], [2.45, 2.38, ridge], [1.55, 2.38, ridge]], [0, 1.18, -51], 0.97, rng);
  thatchFace(g, P, [[3.62, 3.56, eave], [3.62, 1.2, eave], [2.45, 2.38, ridge]], [1.17, 0, -51], 0.64, rng);
  g.strokeStyle = '#5a3f16'; g.lineWidth = 3.4 * S; g.lineCap = 'round';
  { const a = P(1.55, 2.38, ridge + 1), b = P(2.45, 2.38, ridge + 1); line(g, a[0], a[1], b[0], b[1]); }
  g.strokeStyle = '#8a6a2c'; g.lineWidth = 1.2 * S;
  { const a = P(1.55, 2.38, ridge + 2), b = P(2.45, 2.38, ridge + 2); line(g, a[0], a[1], b[0], b[1]); }

  // chimney
  stoneFace(g, P, [1.05, 2.45, 74], [0.3, 0, 0], [0, 0, 44], 0.95, rng);
  stoneFace(g, P, [1.35, 2.45, 74], [0, -0.3, 0], [0, 0, 44], 0.66, rng);
  polyPath(g, [P(1.02, 2.12, 118), P(1.38, 2.12, 118), P(1.38, 2.48, 118), P(1.02, 2.48, 118)]); g.fillStyle = '#8f877a'; g.fill();
  polyPath(g, [P(1.1, 2.2, 118), P(1.3, 2.2, 118), P(1.3, 2.4, 118), P(1.1, 2.4, 118)]); g.fillStyle = '#1b1510'; g.fill();

  // steps, barrels, crates
  stoneFace(g, P, [1.76, 3.62, 0], [0.5, 0, 0], [0, 0, 7], 1.0, rng);
  polyPath(g, [P(1.76, 3.35, 7), P(2.26, 3.35, 7), P(2.26, 3.62, 7), P(1.76, 3.62, 7)]); g.fillStyle = '#aaa293'; g.fill();
  for (const [x, y] of [[1.28, 3.72], [1.5, 3.82]]) { const p = P(x, y, 0); drawBarrel(g, p[0], p[1], rng); }
  {
    const x0 = 2.62, y0 = 3.66, s = 0.26, h = 11;
    polyPath(g, [P(x0, y0 + s, 0), P(x0 + s, y0 + s, 0), P(x0 + s, y0 + s, h), P(x0, y0 + s, h)]); g.fillStyle = '#9a7246'; g.fill();
    polyPath(g, [P(x0 + s, y0 + s, 0), P(x0 + s, y0, 0), P(x0 + s, y0, h), P(x0 + s, y0 + s, h)]); g.fillStyle = '#6a4c2c'; g.fill();
    polyPath(g, [P(x0, y0, h), P(x0 + s, y0, h), P(x0 + s, y0 + s, h), P(x0, y0 + s, h)]); g.fillStyle = '#b48a5a'; g.fill();
    g.strokeStyle = '#4a321c'; g.lineWidth = 0.8 * S;
    { const a = P(x0, y0 + s, 0), b = P(x0 + s, y0 + s, h); line(g, a[0], a[1], b[0], b[1]); }
  }

  // banner poles
  const poles = [[0.3, 3.7], [3.72, 3.72]], banners = [];
  for (const [x, y] of poles) {
    const a = P(x, y, 0), b = P(x, y, 68);
    g.strokeStyle = '#2a1a0c'; g.lineWidth = 2.6 * S; line(g, a[0], a[1], b[0], b[1]);
    g.strokeStyle = '#8a6a44'; g.lineWidth = 0.9 * S; line(g, a[0] - 0.6 * S, a[1], b[0] - 0.6 * S, b[1]);
    g.fillStyle = '#e2b84a'; circle(g, b[0], b[1] - 1.5 * S, 2 * S); g.fill();
    g.strokeStyle = '#2a1a0c'; g.lineWidth = 1.6 * S; line(g, b[0], b[1] + 3 * S, b[0] + 15 * S, b[1] + 3 * S);
    banners.push({ x: (b[0] - P(2, 2, 0)[0]) / S, y: (b[1] + 3 * S - P(2, 2, 0)[1]) / S, kind: 'hang' });
  }
  {
    const a = P(1.0, 1.05, 144), b = P(1.0, 1.05, 172);
    g.strokeStyle = '#2a1a0c'; g.lineWidth = 2 * S; line(g, a[0], a[1], b[0], b[1]);
    g.fillStyle = '#e2b84a'; circle(g, b[0], b[1] - 1 * S, 1.6 * S); g.fill();
    banners.push({ x: (b[0] - P(2, 2, 0)[0]) / S, y: (b[1] + 1 * S - P(2, 2, 0)[1]) / S, kind: 'pennant' });
  }
  // team colour trim along the hall's eave
  g.strokeStyle = shade(col.main, 0.9); g.lineWidth = 2 * S;
  { const a = P(0.4, 3.56, eave - 1), b = P(3.62, 3.56, eave - 1); line(g, a[0], a[1], b[0], b[1]); }
  const A = P(2, 2, 0), ch = P(1.2, 2.3, 121);
  // tap area: the outline of the building, roofs, chimney and banners
  const outline = [
    [0.3, 0.5, 0], [3.7, 0.5, 0], [3.7, 3.6, 0], [0.3, 3.6, 0], [1.2, 3.95, 0], [2.95, 3.95, 0],
    [0.4, 1.2, 47], [3.62, 1.2, 47], [3.62, 3.56, 47], [0.4, 3.56, 47], [1.55, 2.38, 98], [2.45, 2.38, 98],
    [0.32, 0.37, 104], [1.68, 0.37, 104], [1.68, 1.73, 104], [0.32, 1.73, 104], [1.0, 1.05, 150],
    [1.02, 2.12, 118], [1.38, 2.48, 118], [0.3, 3.7, 70], [3.72, 3.72, 70],
  ].map(([x, y, z]) => { const p = P(x, y, z); return [(p[0] - A[0]) / S, (p[1] - A[1]) / S]; });
  outline.push([outline[19][0] + 16, outline[19][1] + 30], [outline[20][0] + 16, outline[20][1] + 30]);
  const hitPoly = convexHull(outline);
  let top = 0; for (const p of hitPoly) top = Math.min(top, p[1]);
  return sprite(c, A[0], A[1], S, {
    chimney: [(ch[0] - A[0]) / S, (ch[1] - A[1]) / S], banners, hitPoly,
    hit: [-128, top, 128, 66],
  });
}
/** Waving banners in four frames, in the shape of the owner's faction:
    River Kingdom a pointed banner with a tower, Highland Clans a swallowtail with a saltire,
    Steppe Riders a long triangle with a sun, Mountain Realm a square banner with peaks and three tails. */
function makeBanner(col, kind) {
  const S = SS, frames = [], fac = col.fac || 'river';
  for (let f = 0; f < 4; f++) {
    const ph = (f / 4) * TAU;
    if (kind === 'hang') {
      const W = 22, H = 36, c = mkCanvas(W * S, H * S), g = c.getContext('2d');
      const segs = 10, len = fac === 'steppe' ? 33 : fac === 'river' ? 26 : 30;
      const wave = (t, k) => Math.sin(ph + t * 3 + k) * 1.4 * t * S;
      const left = [], right = [];
      for (let k = 0; k <= segs; k++) {
        const t = k / segs, y = t * len * S;
        // the Steppe banner narrows to a point; the others hang straight
        const half = fac === 'steppe' ? 7 * (1 - t * 0.92) : 7;
        left.push([8 * S - half * S + wave(t, 0), y]); right.push([8 * S + half * S + wave(t, 0.6), y]);
      }
      const L = left[segs], R = right[segs], mid = (L[0] + R[0]) / 2;
      let bottom;
      if (fac === 'river') bottom = [[mid, len * S + 4 * S]];
      else if (fac === 'highland') bottom = [[mid, len * S - 6 * S]];                       // the fork of the swallowtail
      else if (fac === 'mountain') bottom = [[L[0] + (mid - L[0]) * 0.5, len * S - 4 * S], [mid, len * S + 1 * S], [mid + (R[0] - mid) * 0.5, len * S - 4 * S]];
      else bottom = [];
      const outline = left.concat(bottom, right.slice().reverse());
      g.fillStyle = shade(col.dark, 0.8); polyPath(g, outline.map((p) => [p[0] + 0.8 * S, p[1] + 0.8 * S])); g.fill();
      g.fillStyle = col.main; polyPath(g, outline); g.fill();
      g.save(); polyPath(g, outline); g.clip();
      for (let k = 0; k < segs; k++) {
        const t = k / segs, dark = 0.5 + 0.5 * Math.sin(ph + t * 3 + 1.2);
        g.fillStyle = `rgba(0,0,0,${0.22 * dark})`; g.fillRect(0, t * len * S, W * S, (len / segs + 0.3) * S);
      }
      const cx = (left[4][0] + right[4][0]) / 2, cy = 12 * S;
      g.fillStyle = col.light; g.strokeStyle = col.light;
      if (fac === 'river') {
        // a little tower
        g.fillRect(cx - 3.5 * S, cy - 3 * S, 7 * S, 8 * S);
        for (let q = 0; q < 3; q++) g.fillRect(cx - 3.5 * S + q * 2.6 * S, cy - 5 * S, 1.8 * S, 2.2 * S);
        g.fillStyle = col.dark; g.fillRect(cx - 1 * S, cy + 1.5 * S, 2 * S, 3.5 * S);
      } else if (fac === 'highland') {
        // a saltire from corner to corner
        g.lineWidth = 2.2 * S; g.lineCap = 'butt';
        line(g, left[0][0] + 1 * S, 1 * S, right[7][0] - 1 * S, left[7][1]); line(g, right[0][0] - 1 * S, 1 * S, left[7][0] + 1 * S, left[7][1]);
      } else if (fac === 'steppe') {
        // a sun with short rays, over two bands
        g.fillRect(0, 20 * S, W * S, 1.6 * S); g.fillRect(0, 24 * S, W * S, 1.2 * S);
        g.beginPath(); g.arc(cx, cy, 3.2 * S, 0, TAU); g.fill();
        g.lineWidth = 1 * S;
        for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU; line(g, cx + Math.cos(a) * 4.2 * S, cy + Math.sin(a) * 4.2 * S, cx + Math.cos(a) * 5.8 * S, cy + Math.sin(a) * 5.8 * S); }
      } else {
        // two mountain peaks, snow on the taller
        polyPath(g, [[cx - 6 * S, cy + 4 * S], [cx - 2 * S, cy - 4 * S], [cx + 0.5 * S, cy], [cx + 2.5 * S, cy - 2 * S], [cx + 6 * S, cy + 4 * S]]); g.fill();
        g.fillStyle = '#ffffff'; polyPath(g, [[cx - 3.4 * S, cy - 1.2 * S], [cx - 2 * S, cy - 4 * S], [cx - 0.6 * S, cy - 1.2 * S]]); g.fill();
      }
      g.restore();
      g.strokeStyle = fac === 'mountain' ? '#e0e4ea' : '#e2b84a'; g.lineWidth = 0.8 * S; polyPath(g, outline); g.stroke();
      frames.push(sprite(c, 1 * S, 0, S));
    } else {
      const W = 34, H = 16, c = mkCanvas(W * S, H * S), g = c.getContext('2d');
      const top = [], bot = [], segs = 10, len = fac === 'steppe' ? 31 : 26;
      for (let k = 0; k <= segs; k++) {
        const t = k / segs, wv = Math.sin(ph + t * 4) * 1.8 * t * S;
        // how wide the flag is along its length
        const half = fac === 'mountain' ? 4.6 : fac === 'steppe' ? 4.4 * (1 - t * 0.95) : fac === 'highland' ? 5 - t * 1.2 : 5 - t * 4;
        top.push([t * len * S, 7 * S - half * S + wv]); bot.push([t * len * S, 7 * S + half * S + wv]);
      }
      const end = fac === 'highland' ? [[(len - 6) * S, 7 * S + Math.sin(ph + 4) * 1.8 * S]] : [];
      const outline = top.concat(end, bot.reverse());
      g.fillStyle = col.main; polyPath(g, outline); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.2)'; polyPath(g, outline.map(([x, y]) => [x, y + 2.5 * S])); g.fill();
      g.fillStyle = col.main; polyPath(g, outline.map(([x, y]) => [x, y - 0.6 * S])); g.fill();
      if (fac === 'mountain') { g.strokeStyle = col.light; g.lineWidth = 1 * S; polyPath(g, outline.map(([x, y]) => [x, y - 0.6 * S])); g.stroke(); }
      if (fac === 'steppe') {
        // tassels at the tip
        const tip = top[segs]; g.strokeStyle = col.light; g.lineWidth = 0.9 * S;
        for (let q = 0; q < 3; q++) line(g, tip[0], tip[1] + 0.5 * S, tip[0] + 2.4 * S, tip[1] + (q - 1) * 1.6 * S + 2 * S);
      }
      frames.push(sprite(c, 0, 7 * S, S));
    }
  }
  return frames;
}

/* ---------- UI icons and materials ---------- */
/** A Market button picture: the resource with a green arrow in (buy) or a red arrow out (sell). */
function makeTradeIcon(res, buy) {
  const Z = 64, c = mkCanvas(Z, Z), g = c.getContext('2d');
  g.drawImage(makeIconCanvas(res), 4, 6, 50, 50);
  g.save(); g.translate(48, buy ? 20 : 44); if (!buy) g.rotate(Math.PI);
  g.beginPath(); g.moveTo(0, -14); g.lineTo(12, 0); g.lineTo(5, 0); g.lineTo(5, 13); g.lineTo(-5, 13); g.lineTo(-5, 0); g.lineTo(-12, 0); g.closePath();
  g.fillStyle = buy ? '#6fd25a' : '#e8604a'; g.fill(); g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 3; g.stroke();
  g.restore();
  return c.toDataURL();
}
function makeIconCanvas(name) {
  const Z = 64, c = mkCanvas(Z, Z), g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  const outline = (w = 3) => { g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = w; g.stroke(); };
  switch (name) {
    case 'food': {
      g.beginPath(); g.ellipse(30, 38, 22, 15, 0, 0, TAU);
      const gr = g.createLinearGradient(10, 22, 50, 52); gr.addColorStop(0, '#f2c07a'); gr.addColorStop(0.5, '#c8853e'); gr.addColorStop(1, '#7a461c');
      g.fillStyle = gr; g.fill(); outline();
      g.strokeStyle = '#ffe3b0'; g.lineWidth = 3;
      for (let q = 0; q < 3; q++) line(g, 18 + q * 10, 32, 24 + q * 10, 42);
      g.beginPath(); g.arc(48, 22, 10, 0, TAU); const ag = g.createRadialGradient(44, 18, 2, 48, 22, 10); ag.addColorStop(0, '#ff8f7a'); ag.addColorStop(1, '#a8141e'); g.fillStyle = ag; g.fill(); outline(2.5);
      g.strokeStyle = '#4a7a24'; g.lineWidth = 3; line(g, 48, 12, 52, 6);
      break;
    }
    case 'wood': {
      const logEnd = (x, y) => {
        g.beginPath(); g.ellipse(x, y, 10, 10, 0, 0, TAU); g.fillStyle = '#6a4424'; g.fill(); outline(2.5);
        g.beginPath(); g.ellipse(x, y, 7.5, 7.5, 0, 0, TAU); g.fillStyle = '#e2bb82'; g.fill();
        g.strokeStyle = '#a77d4c'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, y, 1.8, 0, TAU); g.stroke();
      };
      g.fillStyle = '#5a3a1e'; g.fillRect(8, 30, 48, 24);
      logEnd(18, 44); logEnd(40, 44); logEnd(29, 24);
      break;
    }
    case 'gold': {
      for (const [x, y] of [[22, 46], [42, 46], [32, 38], [32, 28]]) {
        g.beginPath(); g.ellipse(x, y, 13, 6, 0, 0, TAU);
        const gr = g.createLinearGradient(x - 13, y - 6, x + 13, y + 6); gr.addColorStop(0, '#fff2a0'); gr.addColorStop(0.5, '#f0b829'); gr.addColorStop(1, '#94600a');
        g.fillStyle = gr; g.fill(); outline(2.5);
        g.strokeStyle = 'rgba(255,250,210,0.8)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, 8, 3.5, 0, Math.PI, TAU); g.stroke();
      }
      break;
    }
    case 'stone': {
      const block = (pts, col) => { polyPath(g, pts); g.fillStyle = col; g.fill(); outline(2.5); };
      block([[8, 34], [30, 26], [52, 34], [30, 42]], '#d8d4ca');
      block([[8, 34], [30, 42], [30, 56], [8, 48]], '#a6a196');
      block([[30, 42], [52, 34], [52, 48], [30, 56]], '#77736a');
      block([[20, 18], [36, 12], [50, 18], [34, 24]], '#e2ded4');
      block([[20, 18], [34, 24], [34, 32], [20, 26]], '#b3aea3');
      block([[34, 24], [50, 18], [50, 26], [34, 32]], '#86817a');
      break;
    }
    case 'pop': {
      const person = (x, y, s, col) => {
        g.beginPath(); g.arc(x, y - 16 * s, 7 * s, 0, TAU); g.fillStyle = '#f2d2a6'; g.fill(); outline(2.5);
        g.beginPath(); g.moveTo(x - 12 * s, y + 14 * s); g.quadraticCurveTo(x - 12 * s, y - 7 * s, x, y - 7 * s); g.quadraticCurveTo(x + 12 * s, y - 7 * s, x + 12 * s, y + 14 * s); g.closePath();
        g.fillStyle = col; g.fill(); outline(2.5);
      };
      person(42, 38, 0.9, '#5b7fc4'); person(24, 40, 1, '#c45b4a');
      break;
    }
    case 'age': {
      polyPath(g, [[16, 56], [16, 22], [22, 22], [22, 16], [28, 16], [28, 22], [36, 22], [36, 16], [42, 16], [42, 22], [48, 22], [48, 56]]);
      const gr = g.createLinearGradient(16, 0, 48, 0); gr.addColorStop(0, '#e6e0d2'); gr.addColorStop(1, '#8e887c'); g.fillStyle = gr; g.fill(); outline();
      g.fillStyle = '#3a2410'; g.beginPath(); g.moveTo(27, 56); g.lineTo(27, 44); g.arc(32, 44, 5, Math.PI, 0); g.lineTo(37, 56); g.fill();
      g.strokeStyle = '#2a1a0c'; g.lineWidth = 2.5; line(g, 32, 16, 32, 4);
      polyPath(g, [[32, 4], [46, 7], [32, 11]]); g.fillStyle = '#d33a2c'; g.fill();
      break;
    }
    case 'pause': {
      for (const x of [18, 36]) { g.beginPath(); g.roundRect ? g.roundRect(x, 14, 11, 36, 3) : g.rect(x, 14, 11, 36); g.fillStyle = '#f6e7c1'; g.fill(); outline(2.5); }
      break;
    }
    case 'play': {
      polyPath(g, [[20, 12], [50, 32], [20, 52]]); g.fillStyle = '#f6e7c1'; g.fill(); outline(3);
      break;
    }
    case 'menu': {
      for (const y of [18, 32, 46]) { g.beginPath(); g.moveTo(14, y); g.lineTo(50, y); g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 9; g.stroke(); g.strokeStyle = '#f6e7c1'; g.lineWidth = 5; g.stroke(); }
      break;
    }
    case 'townhall': {
      polyPath(g, [[12, 30], [32, 12], [52, 30], [52, 54], [12, 54]]); g.fillStyle = '#efe2c4'; g.fill(); outline();
      g.strokeStyle = '#4a301c'; g.lineWidth = 3; line(g, 12, 42, 52, 42); line(g, 22, 30, 22, 54); line(g, 42, 30, 42, 54);
      polyPath(g, [[6, 32], [32, 8], [58, 32], [50, 34], [32, 18], [14, 34]]); g.fillStyle = '#d9a94c'; g.fill(); outline(2.5);
      g.fillStyle = '#4a2c16'; g.beginPath(); g.moveTo(27, 54); g.lineTo(27, 44); g.arc(32, 44, 5, Math.PI, 0); g.lineTo(37, 54); g.fill();
      break;
    }
    case 'box': { // select mode: a dashed frame with a pointing finger
      g.setLineDash([7, 5]); g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 7; g.strokeRect(8, 8, 40, 34);
      g.strokeStyle = '#f6e7c1'; g.lineWidth = 3.5; g.strokeRect(8, 8, 40, 34); g.setLineDash([]);
      polyPath(g, [[34, 26], [34, 56], [41, 50], [46, 60], [51, 58], [46, 48], [55, 47]]);
      g.fillStyle = '#fff6da'; g.fill(); outline(2.5);
      break;
    }
    case 'idle': { // a villager with a resting axe and a floating Z
      g.beginPath(); g.arc(26, 18, 8, 0, TAU); g.fillStyle = '#f2d2a6'; g.fill(); outline(2.5);
      g.beginPath(); g.arc(26, 15, 8.5, Math.PI * 1.05, Math.PI * 1.95); g.fillStyle = '#6a4524'; g.fill();
      g.beginPath(); g.moveTo(12, 58); g.quadraticCurveTo(12, 28, 26, 28); g.quadraticCurveTo(40, 28, 40, 58); g.closePath();
      g.fillStyle = '#5b7fc4'; g.fill(); outline(2.5);
      g.strokeStyle = '#7d5a36'; g.lineWidth = 3.5; line(g, 44, 60, 44, 30);
      polyPath(g, [[44, 31], [54, 27], [55, 38], [44, 37]]); g.fillStyle = '#c4c8cf'; g.fill(); outline(2);
      g.font = 'bold 18px Georgia, serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(20,10,2,0.9)'; g.strokeText('z', 44, 18); g.fillStyle = '#fff3cf'; g.fillText('z', 44, 18);
      g.font = 'bold 13px Georgia, serif'; g.strokeText('z', 54, 8); g.fillText('z', 54, 8);
      break;
    }
    case 'crown': { // a gold crown with five points and three jewels
      const pts = [[8, 50], [8, 22], [19, 34], [25, 14], [32, 30], [39, 14], [45, 34], [56, 22], [56, 50]];
      polyPath(g, pts);
      const gr = g.createLinearGradient(0, 14, 0, 50); gr.addColorStop(0, '#ffe58a'); gr.addColorStop(0.55, '#e0ae32'); gr.addColorStop(1, '#a8741a');
      g.fillStyle = gr; g.fill(); outline(3);
      g.fillStyle = '#c99a2e'; g.fillRect(8, 42, 48, 8); g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 2; g.strokeRect(8, 42, 48, 8);
      for (const [x, y] of [[8, 22], [25, 14], [39, 14], [56, 22]]) { g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fillStyle = '#fff1b8'; g.fill(); outline(1.6); }
      for (const [x, col] of [[20, '#2d64d8'], [32, '#cf2f2a'], [44, '#2e9a3c']]) { g.beginPath(); g.arc(x, 46, 3, 0, TAU); g.fillStyle = col; g.fill(); outline(1.4); }
      break;
    }
    case 'army': { // crossed spears over a shield
      for (const [a, b, cc, d] of [[10, 54, 54, 10], [54, 54, 10, 10]]) {
        g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 7; line(g, a, b, cc, d);
        g.strokeStyle = '#a07a4a'; g.lineWidth = 3.5; line(g, a, b, cc, d);
        const ux = (cc - a) / 62, uy = (d - b) / 62;
        polyPath(g, [[cc + ux * 2, d + uy * 2], [cc - ux * 10 - uy * 4, d - uy * 10 + ux * 4], [cc - ux * 10 + uy * 4, d - uy * 10 - ux * 4]]);
        g.fillStyle = '#d8dce2'; g.fill(); outline(2);
      }
      g.beginPath(); g.moveTo(20, 22); g.lineTo(44, 22); g.lineTo(44, 38); g.quadraticCurveTo(44, 52, 32, 58); g.quadraticCurveTo(20, 52, 20, 38); g.closePath();
      g.fillStyle = '#c0392b'; g.fill(); outline(2.5);
      g.strokeStyle = '#f3c95c'; g.lineWidth = 3; line(g, 32, 24, 32, 54); line(g, 22, 34, 42, 34);
      break;
    }
    case 'stop': { // an octagon with a raised hand bar
      const pts = [];
      for (let q = 0; q < 8; q++) { const a = Math.PI / 8 + (q * Math.PI) / 4; pts.push([32 + Math.cos(a) * 25, 32 + Math.sin(a) * 25]); }
      polyPath(g, pts); g.fillStyle = '#c9563f'; g.fill(); outline(3);
      g.strokeStyle = 'rgba(20,10,2,0.6)'; g.lineWidth = 9; line(g, 19, 32, 45, 32);
      g.strokeStyle = '#fff3e0'; g.lineWidth = 6; line(g, 19, 32, 45, 32);
      break;
    }
    case 'return': { // a full sack and an arrow to the Town Hall
      g.beginPath(); g.moveTo(10, 56); g.quadraticCurveTo(6, 34, 18, 28); g.lineTo(28, 28); g.quadraticCurveTo(38, 34, 34, 56); g.closePath();
      g.fillStyle = '#c9a26a'; g.fill(); outline(2.5);
      g.strokeStyle = '#7a5530'; g.lineWidth = 3; line(g, 17, 28, 29, 28);
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 8; g.beginPath(); g.moveTo(30, 18); g.quadraticCurveTo(42, 8, 52, 18); g.stroke();
      g.strokeStyle = '#f3c95c'; g.lineWidth = 4; g.stroke();
      polyPath(g, [[46, 20], [58, 22], [54, 10]]); g.fillStyle = '#f3c95c'; g.fill(); outline(2);
      polyPath(g, [[40, 46], [50, 37], [60, 46], [60, 58], [40, 58]]); g.fillStyle = '#efe2c4'; g.fill(); outline(2.5);
      break;
    }
    case 'delete': { // a broken shield
      g.beginPath(); g.moveTo(14, 12); g.lineTo(50, 12); g.lineTo(50, 32); g.quadraticCurveTo(50, 50, 32, 58); g.quadraticCurveTo(14, 50, 14, 32); g.closePath();
      g.fillStyle = '#8d929b'; g.fill(); outline(3);
      g.strokeStyle = 'rgba(20,10,2,0.95)'; g.lineWidth = 6; g.beginPath(); g.moveTo(32, 10); g.lineTo(27, 24); g.lineTo(36, 32); g.lineTo(29, 46); g.lineTo(33, 58); g.stroke();
      g.strokeStyle = '#e8735c'; g.lineWidth = 2.5; g.stroke();
      break;
    }
    default: { // deselect
      for (const [a, b, cc, d] of [[16, 16, 48, 48], [48, 16, 16, 48]]) {
        g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 13; line(g, a, b, cc, d);
        g.strokeStyle = '#e8735c'; g.lineWidth = 8; line(g, a, b, cc, d);
      }
    }
  }
  return c;
}
function makeIcon(name) { return makeIconCanvas(name).toDataURL(); }
function makeMaterial(kind) {
  const rng = new RNG(kind === 'wood' ? 11 : kind === 'stone' ? 12 : 13);
  if (kind === 'wood') {
    const W = 256, H = 64, c = mkCanvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H);
    const n = periodicFbm(256, 4, 4, rng), m = periodicFbm(256, 32, 2, rng);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = ((y * 4) & 255) * 256 + x;
      const grain = 0.5 + 0.5 * Math.sin((y + n[p] * 22) * 0.95 + m[p] * 2);
      const v = 0.78 + grain * 0.22 + (m[p] - 0.5) * 0.15;
      const o = (y * W + x) * 4;
      img.data[o] = 104 * v; img.data[o + 1] = 68 * v; img.data[o + 2] = 38 * v; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (const y of [0, 32]) g.fillRect(0, y, W, 1);
    return c.toDataURL();
  }
  const Z = kind === 'stone' ? 128 : 256, c = mkCanvas(Z, Z), g = c.getContext('2d'), img = g.createImageData(Z, Z);
  const n = periodicFbm(Z, 8, 4, rng), f = periodicFbm(Z, 32, 2, rng);
  for (let p = 0; p < Z * Z; p++) {
    const o = p * 4;
    if (kind === 'stone') {
      const v = 0.8 + n[p] * 0.3 + (rng.next() - 0.5) * 0.08;
      img.data[o] = 112 * v; img.data[o + 1] = 107 * v; img.data[o + 2] = 98 * v;
    } else {
      const v = 0.9 + n[p] * 0.12 + f[p] * 0.04;
      img.data[o] = 236 * v; img.data[o + 1] = 216 * v; img.data[o + 2] = 172 * v;
    }
    img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  if (kind === 'stone') {
    g.strokeStyle = 'rgba(30,26,22,0.35)'; g.lineWidth = 1.5;
    for (let r = 0; r < 4; r++) {
      line(g, 0, r * 32, Z, r * 32);
      for (let q = 0; q < 3; q++) { const x = ((q + (r % 2) * 0.5) * Z) / 3; line(g, x, r * 32, x, r * 32 + 32); }
    }
  }
  return c.toDataURL();
}

const Art = {
  ready: false,
  async init(progress) {
    this.tex = buildTerrainTextures(7);
    progress(0.25); await nextFrame();
    const rng = new RNG(99);
    this.trees = [[], [], []];
    const sizes = [0.86, 0.94, 1.0, 1.06, 1.12, 0.9, 1.02, 1.1];
    for (let v = 0; v < 6; v++) this.trees[SPECIES.OAK].push(makeBroadleaf(rng, sizes[v], false));
    for (let v = 0; v < 6; v++) this.trees[SPECIES.PINE].push(makePine(rng, sizes[v + 1] || 1));
    for (let v = 0; v < 4; v++) this.trees[SPECIES.BIRCH].push(makeBroadleaf(rng, sizes[v + 2], true));
    // the far lands: snowy pines, bare dead trees, mossy swamp willows and the black trees of the shadow lands
    this.trees.push([], [], [], []);
    for (let v = 0; v < 5; v++) this.trees[SPECIES.SNOWPINE].push(makePine(rng, sizes[v + 1] || 1, true));
    for (let v = 0; v < 5; v++) this.trees[SPECIES.DEAD].push(makeDeadTree(rng, sizes[v + 1], false));
    for (let v = 0; v < 5; v++) this.trees[SPECIES.WILLOW].push(makeBroadleaf(rng, sizes[v + 1], false, 'willow'));
    for (let v = 0; v < 5; v++) this.trees[SPECIES.ASHEN].push(makeDeadTree(rng, sizes[v + 1], true));
    for (const list of this.trees) for (const t of list) {
      const r = t.canopy.r, hc = -t.canopy.y;
      t.shadow = makeShadowBlob(r * 1.05, r * 0.42, 0.34, 5);
      t.shadowDx = hc * 0.5; t.shadowDy = hc * 0.1;
    }
    progress(0.55); await nextFrame();
    this.bushes = [0, 1, 2].map((v) => makeBerryBush(new RNG(300 + v)));
    this.gold = [0, 1, 2].map((v) => makeRockPile(new RNG(400 + v), true));
    this.stone = [0, 1, 2].map((v) => makeRockPile(new RNG(500 + v), false));
    this.smallShadow = makeShadowBlob(15, 6, 0.32, 4);
    this.fish = makeFish();
    this.fx = makeWaterFx();
    this.decor = [];
    for (let k = 0; k < DECOR_COUNT; k++) this.decor.push([0, 1, 2].map((v) => makeDecor(k, v)));
    progress(0.7); await nextFrame();
    this.townHall = {}; this.banners = {};
    this.townHallInfo = null;
    for (const col of CONFIG.players.colors) this.getTownHall(col);
    progress(0.9); await nextFrame();
    this.icons = {};
    for (const n of ['food', 'wood', 'gold', 'stone', 'pop', 'age', 'pause', 'play', 'menu', 'townhall', 'deselect', 'box', 'idle', 'army', 'stop', 'return', 'delete', 'crown']) this.icons[n] = makeIcon(n);
    for (const r of ['food', 'wood', 'stone']) { this.icons[`buy_${r}`] = makeTradeIcon(r, true); this.icons[`sell_${r}`] = makeTradeIcon(r, false); }
    UnitArt.init();
    BuildArt.init();
    for (const n of ['build', 'train', 'rally', 'reseed', 'back', 'confirm', 'cancel', 'amove', 'patrol', 'stance', 'formation', 'garrison', 'ungarrison', 'unload', 'lock', 'unlock', 'more', 'turn']) this.icons[n] = makeCmdIcon(n).toDataURL();
    this.rIcons = {}; this.crests = {};
    this.materials = { wood: makeMaterial('wood'), stone: makeMaterial('stone'), parch: makeMaterial('parch') };
    this.ready = true;
    progress(1);
  },
  /** The waving banners of a house: its colour, in its faction's shape. */
  bannersFor(col) {
    return this.banners[col.id] || (this.banners[col.id] = { hang: makeBanner(col, 'hang'), pennant: makeBanner(col, 'pennant') });
  },
  /** The Town Hall in a team's colour, in the style of an age (1 = Hearth). */
  getTownHall(col, age = 1) {
    const key = age > 1 ? `${col.id}|${age}` : col.id;
    if (!this.townHall[key]) {
      const keep = BSTYLE.age, keepC = BSTYLE.col, keepF = BSTYLE.fac;
      BSTYLE.age = age; BSTYLE.col = col; BSTYLE.fac = col.fac || 'river';
      try { this.townHall[key] = makeTownHall(col); } finally { BSTYLE.age = keep; BSTYLE.col = keepC; BSTYLE.fac = keepF; }
      this.bannersFor(col);
      if (!this.townHallInfo) this.townHallInfo = { chimney: this.townHall[key].chimney, banners: this.townHall[key].banners };
    }
    return this.townHall[key];
  },
  /** The picture on a research button (cached data URL). */
  researchIcon(name) {
    if (!this.rIcons[name]) this.rIcons[name] = makeResearchIcon(name).toDataURL();
    return this.rIcons[name];
  },
  /** The crest shown on the banner when an age begins. */
  ageCrest(age, col) {
    const key = `${age}|${col.id}`;
    if (!this.crests[key]) this.crests[key] = makeAgeCrest(age, col);
    return this.crests[key];
  },
  spriteFor(e, world) {
    switch (e.kind) {
      case KIND.TREE: {
        const sp = (e.variant >> 3) % this.trees.length, st = UnitArt.stumps[sp === SPECIES.SNOWPINE ? 1 : sp > 2 ? 0 : sp];
        if (e.amount <= 0) return st.bare;
        if (e.felled) return st.felled;
        const list = this.trees[sp]; return list[(e.variant & 7) % list.length];
      }
      case KIND.GOLD: return this.gold[e.variant % 3];
      case KIND.STONE: return this.stone[e.variant % 3];
      case KIND.BERRY: return this.bushes[e.variant % 3];
      case KIND.FISH: return this.fish;
      case KIND.QUEST: return QuestDraw.shrineSprite(e);
      default: return BuildArt.spriteFor(e, world);
    }
  },
};
