/* ======================== RENDERER · UNIT ART ======================== */
/* People and animals are drawn from small 3D skeletons, so all 8 facing
   directions and every pose come from the same code. Frames are drawn the
   first time they are needed and kept in sprite sheets with a fixed memory
   budget (the least recently used frames are redrawn when space runs out). */

class SpriteAtlas {
  constructor(cw, ch, ax, ay, maxSheets) {
    this.cw = cw * SS; this.ch = ch * SS; this.ax = ax; this.ay = ay;
    this.cols = Math.floor(1024 / this.cw); this.rows = Math.floor(1024 / this.ch);
    this.per = this.cols * this.rows; this.max = maxSheets;
    this.sheets = []; this.cells = []; this.map = new Map();
    this.budget = Infinity;
  }
  /** fallback: a frame to show instead when this screen refresh has already drawn its share of new frames. */
  get(key, draw, clock, fallback) {
    let cell = this.map.get(key);
    if (cell) { cell.used = clock; return cell; }
    if (fallback && this.budget <= 0) { fallback.used = clock; return fallback; }
    this.budget--;
    cell = this.alloc(clock);
    if (cell.key !== null) this.map.delete(cell.key);
    const g = cell.g;
    g.save();
    g.clearRect(cell.x, cell.y, this.cw, this.ch);
    g.beginPath(); g.rect(cell.x, cell.y, this.cw, this.ch); g.clip();
    g.translate(cell.x, cell.y); g.scale(SS, SS);
    draw(g, this.ax, this.ay);
    g.restore();
    cell.key = key; cell.used = clock;
    this.map.set(key, cell);
    return cell;
  }
  alloc(clock) {
    if (this.cells.length < this.per * this.max) {
      const n = this.cells.length, s = Math.floor(n / this.per);
      if (!this.sheets[s]) { const c = mkCanvas(this.cols * this.cw, this.rows * this.ch); this.sheets[s] = { c, g: c.getContext('2d') }; }
      const q = n % this.per, sh = this.sheets[s];
      const cell = { c: sh.c, g: sh.g, x: (q % this.cols) * this.cw, y: Math.floor(q / this.cols) * this.ch, w: this.cw, h: this.ch, key: null, used: clock };
      this.cells.push(cell);
      return cell;
    }
    // reuse the frame that has gone unused for longest
    let best = this.cells[0];
    for (const c of this.cells) if (c.used < best.used) best = c;
    return best;
  }
  clear() { for (const s of this.sheets) s.c.width = s.c.height = 0; this.sheets = []; this.cells = []; this.map.clear(); }
}

/* ---------- a tiny 3D rig: project limbs, outline the silhouette, paint far to near ---------- */
const Rig = {
  begin(ax, ay, theta) {
    this.ax = ax; this.ay = ay;
    const c = Math.cos(theta), s = Math.sin(theta);
    this.Fx = c; this.Fy = s; this.Rx = -s; this.Ry = c;
    this.parts = []; this.centre = 0; this.xf = null;
  },
  /** Optional whole-body transform (falling over), applied before projection. */
  P(p) {
    let f = p[0], r = p[1], z = p[2];
    if (this.xf) { const q = this.xf(f, r, z); f = q[0]; r = q[1]; z = q[2]; }
    const gx = this.Fx * f + this.Rx * r, gy = this.Fy * f + this.Ry * r;
    return [this.ax + (gx - gy) * 0.7071, this.ay + (gx + gy) * 0.3536 - z, gx + gy];
  },
  seg(a, b, w, col, far, bias = 0, outline = true) {
    const A = this.P(a), B = this.P(b);
    this.parts.push({ t: 0, A, B, w, col, far: far || col, d: (A[2] + B[2]) / 2 + bias, ol: outline });
  },
  ball(c, r, col, far, bias = 0, outline = true) {
    const C = this.P(c);
    this.parts.push({ t: 1, A: C, r, col, far: far || col, d: C[2] + bias, ol: outline });
  },
  poly(pts, col, far, bias = 0, outline = true) {
    const Q = pts.map((p) => this.P(p));
    let d = 0; for (const q of Q) d += q[2];
    this.parts.push({ t: 2, Q, col, far: far || col, d: d / Q.length + bias, ol: outline });
  },
  thin(a, b, w, col, bias = 0) {
    const A = this.P(a), B = this.P(b);
    this.parts.push({ t: 3, A, B, w, col, far: col, d: (A[2] + B[2]) / 2 + bias, ol: false });
  },
  /** A part that draws itself (a head with a face); outline() adds its shape to the silhouette. */
  custom(d, draw, outline) { this.parts.push({ t: 4, d, draw, outline, ol: !!outline }); },
  /** How much a direction in the figure's own frame faces the viewer (1 = straight at you, below 0 = away). */
  facing(n) {
    const gx = this.Fx * n[0] + this.Rx * n[1], gy = this.Fy * n[0] + this.Ry * n[1];
    return 0.632 * (gx + gy) + 0.447 * n[2];
  },
  end(g, outlineCol = 'rgba(28,17,8,0.92)') {
    g.lineCap = 'round'; g.lineJoin = 'round';
    const ps = this.parts;
    g.strokeStyle = outlineCol; g.fillStyle = outlineCol;
    for (const p of ps) {
      if (!p.ol) continue;
      if (p.t === 0) { g.lineWidth = p.w + 1.5; g.beginPath(); g.moveTo(p.A[0], p.A[1]); g.lineTo(p.B[0], p.B[1]); g.stroke(); }
      else if (p.t === 1) { g.beginPath(); g.arc(p.A[0], p.A[1], p.r + 0.75, 0, TAU); g.fill(); }
      else if (p.t === 4) p.outline(g);
      else { g.lineWidth = 1.5; polyPath(g, p.Q); g.fill(); g.stroke(); }
    }
    ps.sort((a, b) => a.d - b.d);
    const c0 = this.centre;
    for (const p of ps) {
      const col = p.d < c0 - 0.6 ? p.far : p.col;
      if (p.t === 0 || p.t === 3) { g.strokeStyle = col; g.lineWidth = p.w; g.beginPath(); g.moveTo(p.A[0], p.A[1]); g.lineTo(p.B[0], p.B[1]); g.stroke(); }
      else if (p.t === 1) { g.fillStyle = col; g.beginPath(); g.arc(p.A[0], p.A[1], p.r, 0, TAU); g.fill(); }
      else if (p.t === 4) p.draw(g);
      else { g.fillStyle = col; polyPath(g, p.Q); g.fill(); }
    }
  },
};
/** Two-bone reach: the middle joint for a limb from A to target T with the given bend direction. */
function ik(A, T, l1, l2, pole) {
  let dx = T[0] - A[0], dy = T[1] - A[1], dz = T[2] - A[2];
  let d = Math.hypot(dx, dy, dz) || 1e-6;
  const max = (l1 + l2) * 0.999;
  if (d > max) { const k = max / d; dx *= k; dy *= k; dz *= k; d = max; }
  const ux = dx / d, uy = dy / d, uz = dz / d;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let px = pole[0], py = pole[1], pz = pole[2];
  const dot = px * ux + py * uy + pz * uz;
  px -= dot * ux; py -= dot * uy; pz -= dot * uz;
  const pl = Math.hypot(px, py, pz) || 1;
  px /= pl; py /= pl; pz /= pl;
  return [[A[0] + ux * a + px * h, A[1] + uy * a + py * h, A[2] + uz * a + pz * h], [A[0] + dx, A[1] + dy, A[2] + dz]];
}
const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
};

/* ---------- palettes ---------- */
const SKIN = ['#efc9a1', '#d3a074', '#9a6842', '#7a4e30'];
const HAIR = ['#3a2716', '#6a4524', '#b48a4e', '#1d140c', '#8a3a1c'];
function hexMix(h1, h2, t, f = 1) {
  const a = hexRgb(h1), b = hexRgb(h2);
  const c = (i) => clamp(Math.round(lerp(a[i], b[i], t) * f), 0, 255).toString(16).padStart(2, '0');
  return `#${c(0)}${c(1)}${c(2)}`;
}
const paletteCache = new Map();
function palette(colorId, sex, look) {
  const key = `${colorId}|${sex}|${look}`;
  let p = paletteCache.get(key);
  if (p) return p;
  const col = CONFIG.players.colors.find((c) => c.id === colorId) || { main: '#8a7a5a', light: '#c8b890', dark: '#4a3a2a' };
  const skin = SKIN[look % SKIN.length], hair = HAIR[(look * 3 + sex) % HAIR.length];
  const cloth = sex ? hexMix(col.main, '#7a5242', 0.25) : hexMix(col.main, '#6a5638', 0.28);
  p = {
    team: col.main, teamLight: col.light, teamDark: col.dark,
    cloth, clothFar: hexMix(cloth, '#000000', 0.25), skin, skinFar: hexMix(skin, '#000000', 0.2), hair, hairFar: hexMix(hair, '#000000', 0.2),
    trousers: '#5c4a38', trousersFar: '#463828', boots: '#3a2a1c', apron: '#e9ddc2', apronFar: '#c9bca0', scarf: look % 2 ? '#efe3c8' : '#c9a882',
    skinLit: hexMix(skin, '#fff1dc', 0.3), skinShade: hexMix(skin, '#3a1e10', 0.32), lip: hexMix(skin, '#8a2e22', 0.42),
    brow: hexMix(hair, '#140c06', 0.35), eye: look % 4 === 2 ? '#3d5a6a' : '#2a1a10', blush: sex ? 'rgba(214,96,80,0.22)' : 'rgba(190,90,70,0.1)',
    // men: 0 short beard + cap, 1 clean-shaven, 2 full beard, 3 moustache + cap
    beard: sex ? -1 : look % 4,
  };
  paletteCache.set(key, p);
  return p;
}

/* ---------- tools and loads ---------- */
function drawTool(R, tool, grip, dir, opt = {}) {
  const wood = '#7d5a36', woodFar = '#5e4228', metal = '#c4c8cf', metalFar = '#8d929b';
  const D = v3.norm(dir);
  let side = v3.cross(D, [0, 0, 1]);
  if (Math.hypot(side[0], side[1], side[2]) < 0.2) side = [1, 0, 0];
  side = v3.norm(side);
  const at = (k) => v3.add(grip, v3.mul(D, k));
  switch (tool) {
    case 'axe': {
      R.seg(at(-2.2), at(8.4), 1.1, wood, woodFar, 0.1);
      const e = at(8.4), b = opt.blade ? v3.norm(opt.blade) : side;
      R.poly([v3.add(e, v3.mul(D, 0.6)), v3.add(v3.add(e, v3.mul(b, 3)), v3.mul(D, 1.6)), v3.add(v3.add(e, v3.mul(b, 3.2)), v3.mul(D, -1.7)), v3.add(e, v3.mul(D, -0.9))], metal, metalFar, 0.15);
      break;
    }
    case 'pick': {
      R.seg(at(-2.2), at(8.6), 1.1, wood, woodFar, 0.1);
      const e = at(8.6), b = opt.blade ? v3.norm(opt.blade) : side;
      R.seg(v3.add(e, v3.mul(b, -3.4)), v3.add(e, v3.mul(b, 3.4)), 1.2, metal, metalFar, 0.15);
      break;
    }
    case 'spear':
      R.seg(at(-6), at(10.5), 0.9, wood, woodFar, 0.1);
      R.seg(at(10.2), at(12.8), 1.3, metal, metalFar, 0.12);
      break;
    case 'knife':
      R.seg(grip, at(3.2), 0.9, metal, metalFar, 0.1);
      break;
    case 'rod': {
      const tip = at(13.5);
      R.seg(at(-2), tip, 0.7, '#5a3e22', '#3e2a16', 0.1);
      if (opt.line) R.thin(tip, opt.line, 0.35, 'rgba(235,235,225,0.85)', 0.2);
      break;
    }
    case 'hammer': {
      R.seg(at(-1.5), at(6.2), 1.0, wood, woodFar, 0.1);
      const e = at(6.4), b = opt.blade ? v3.norm(opt.blade) : side;
      R.seg(v3.add(e, v3.mul(b, -1.9)), v3.add(e, v3.mul(b, 2.2)), 1.7, '#8d929b', '#5e636b', 0.15);
      break;
    }
    case 'hoe': {
      R.seg(at(-3), at(11.5), 0.9, wood, woodFar, 0.1);
      const e = at(11.5), b = opt.blade ? v3.norm(opt.blade) : side;
      R.poly([v3.add(e, v3.mul(side, -1.6)), v3.add(e, v3.mul(side, 1.6)), v3.add(v3.add(e, v3.mul(side, 1.3)), v3.mul(b, 3.2)), v3.add(v3.add(e, v3.mul(side, -1.3)), v3.mul(b, 3.2))], metal, metalFar, 0.15);
      break;
    }
    case 'sickle': {
      R.seg(at(-0.8), at(2.6), 0.9, wood, woodFar, 0.1);
      const e = at(2.6), b = opt.blade ? v3.norm(opt.blade) : side;
      const p1 = v3.add(e, v3.mul(D, 2.4)), p2 = v3.add(v3.add(e, v3.mul(D, 3.6)), v3.mul(b, 2.4)), p3 = v3.add(v3.add(e, v3.mul(D, 2.2)), v3.mul(b, 4.2));
      R.seg(e, p1, 0.55, metal, metalFar, 0.14); R.seg(p1, p2, 0.55, metal, metalFar, 0.14); R.seg(p2, p3, 0.5, metal, metalFar, 0.14);
      break;
    }
    case 'sword': {
      R.seg(at(-1.3), at(0.7), 1.1, '#5a3a22', '#3e2816', 0.1);
      R.ball(at(-1.5), 0.7, '#c9a24a', '#8a6a2a', 0.11);
      R.seg(v3.add(at(0.8), v3.mul(side, -1.8)), v3.add(at(0.8), v3.mul(side, 1.8)), 0.8, '#c9a24a', '#8a6a2a', 0.12);
      R.seg(at(1), at(8.2), 1.15, metal, metalFar, 0.13);
      R.seg(at(8.2), at(9.3), 0.6, '#e4e8ee', metalFar, 0.13);
      break;
    }
    case 'greatsword': {
      // a long two-handed sword: a long grip, wide straight guard and a broad blade
      R.seg(at(-3.4), at(0.7), 1.1, '#4a2e1a', '#34200f', 0.1);
      R.ball(at(-3.6), 0.8, '#c4c8cf', '#8d929b', 0.11);
      R.seg(v3.add(at(0.8), v3.mul(side, -2.6)), v3.add(at(0.8), v3.mul(side, 2.6)), 0.85, '#c4c8cf', '#8d929b', 0.12);
      R.seg(at(1), at(12.6), 1.4, metal, metalFar, 0.13);
      R.seg(at(12.6), at(14), 0.7, '#e4e8ee', metalFar, 0.13);
      break;
    }
    case 'staff': {
      // a tall walking staff topped with a ring and a small lamp
      R.seg(at(-12.5), at(9.5), 0.85, '#8a6a42', '#5e4628', 0.1);
      const top = at(10.6);
      R.ball(top, 1.15, '#d9b85a', '#9a7a2a', 0.11);
      R.ball(top, 0.6, '#fff4c4', '#f2d27a', 0.115, false);
      break;
    }
    case 'crossbow': {
      // a crossbow: aimed level along fwd when drawn, else carried upright in the left hand
      const F = v3.norm(opt.fwd || [1, 0, 0]), aim = !!opt.pull;
      const s0 = aim ? opt.pull : v3.add(grip, v3.mul(D, -2.2)), sd = aim ? F : D, s1 = v3.add(aim ? grip : s0, v3.mul(sd, aim ? 2.6 : 8.2));
      R.seg(s0, s1, 1.25, '#6a4424', '#4a2e18', 0.14);
      let px = v3.cross(sd, [0, 0, 1]);
      if (Math.hypot(px[0], px[1], px[2]) < 0.2) px = v3.cross(sd, F);
      px = v3.norm(px);
      const pa = v3.add(s1, v3.mul(px, 3.6)), pb = v3.add(s1, v3.mul(px, -3.6)), back = v3.mul(sd, -1.2);
      R.seg(pa, s1, 0.9, '#7c828a', '#565b62', 0.145); R.seg(s1, pb, 0.9, '#7c828a', '#565b62', 0.145);
      const nut = v3.add(s1, v3.mul(sd, aim ? -4.4 : -5.6));
      R.thin(v3.add(pa, back), nut, 0.3, 'rgba(240,236,220,0.9)', 0.15); R.thin(v3.add(pb, back), nut, 0.3, 'rgba(240,236,220,0.9)', 0.15);
      if (aim && opt.nocked) R.seg(nut, v3.add(s1, v3.mul(sd, 0.8)), 0.6, '#b08a56', '#8a6a42', 0.16, false);
      break;
    }
    case 'pike':
      R.seg(at(-9), at(23), 0.95, wood, woodFar, 0.1);
      R.poly([at(22.8), v3.add(at(24.2), v3.mul(side, 0.8)), at(26.8), v3.add(at(24.2), v3.mul(side, -0.8))], metal, metalFar, 0.12);
      R.seg(at(20.6), at(21.4), 1.3, '#5a3a22', '#3e2816', 0.11);
      break;
    case 'lance':
      R.seg(at(-6), at(20), 1.15, '#d8cfb8', '#a89e86', 0.1);
      R.seg(at(-1.2), at(0.8), 2.2, '#8a8f97', '#5e636b', 0.11);
      R.poly([at(19.8), v3.add(at(21), v3.mul(side, 0.8)), at(23.2), v3.add(at(21), v3.mul(side, -0.8))], metal, metalFar, 0.12);
      break;
    case 'longspear':
      R.seg(at(-7.5), at(16.5), 0.9, wood, woodFar, 0.1);
      R.poly([at(16.3), v3.add(at(17.6), v3.mul(side, 0.9)), at(19.8), v3.add(at(17.6), v3.mul(side, -0.9))], metal, metalFar, 0.12);
      break;
    case 'javelin':
      R.seg(at(-5), at(8.5), 0.75, '#8a6a42', woodFar, 0.1);
      R.seg(at(8.3), at(10.3), 1.0, metal, metalFar, 0.12);
      break;
    case 'bow': {
      // a longbow held at the middle: tips bend back towards the archer; the string runs to the drawing hand
      const F = v3.norm(opt.fwd || [1, 0, 0]), pts = [];
      const L = opt.long ? 9.6 : opt.short ? 5.2 : 7.6, bend = opt.short ? 2.6 : 2.3;
      for (let q = 0; q <= 8; q++) { const t = q / 4 - 1; pts.push(v3.add(v3.add(grip, v3.mul(D, L * t)), v3.mul(F, -bend * t * t))); }
      for (let q = 0; q < 8; q++) R.seg(pts[q], pts[q + 1], q === 3 || q === 4 ? 1.55 : 1.15, opt.short ? '#6a4424' : '#9a6a36', opt.short ? '#4a2e18' : '#6a4424', 0.14);
      const top = pts[8], bot = pts[0], pull = opt.pull;
      if (pull) {
        R.thin(top, pull, 0.32, 'rgba(240,236,220,0.9)', 0.15); R.thin(bot, pull, 0.32, 'rgba(240,236,220,0.9)', 0.15);
        if (opt.nocked) { const tip = v3.add(grip, v3.mul(F, 2.6)); R.seg(pull, tip, 0.55, '#b08a56', '#8a6a42', 0.16, false); R.seg(tip, v3.add(tip, v3.mul(F, 0.9)), 0.8, metal, metalFar, 0.16, false); }
      } else R.thin(top, bot, 0.32, 'rgba(240,236,220,0.9)', 0.15);
      break;
    }
    case 'basket': {
      const c = v3.add(grip, [0.3, 0, -1.6]);
      R.ball(c, 2.3, '#9b7342', '#7a5832', 0.2);
      if (opt.full) { R.ball(v3.add(c, [0.2, -0.6, 1.2]), 0.8, '#c2213a', '#9a1a2e', 0.3, false); R.ball(v3.add(c, [-0.4, 0.5, 1.1]), 0.8, '#d02a42', '#9a1a2e', 0.31, false); }
      break;
    }
    default: break;
  }
}
function drawLoad(R, kind, P) {
  switch (kind) {
    case 'logs':
      for (let q = 0; q < 3; q++) {
        const r = 3.4 + (q % 2) * 0.9, z = 25 + Math.floor(q / 2) * 1.6 + (q % 2) * 0.4;
        R.seg([-4.6, r, z], [4.6, r, z], 2.1, q === 1 ? '#8a6238' : '#7a5530', '#5a3e22', 0.3);
        R.ball([4.7, r, z], 1.0, '#d9b47c', '#b8935e', 0.35, false);
      }
      break;
    case 'meat':
      R.seg([-2.4, 3.8, 25.5], [3, 3.6, 25.8], 3.4, '#b0473c', '#86332b', 0.3);
      R.seg([3, 3.6, 25.8], [4.4, 3.5, 26], 1.1, '#efe6d2', '#c9c0aa', 0.35);
      break;
    case 'gold': case 'stone': {
      const c = [-3.2, 0.4, 19.5];
      R.ball(c, 3.7, '#a07e4c', '#7d5f36', -0.2);
      R.seg([-1.4, -2.2, 23], [0.6, 2.8, 22], 0.8, '#5a3e22', '#5a3e22', 0.4, false);
      if (kind === 'gold') { R.ball(v3.add(c, [0.6, -0.8, 3.2]), 1.1, '#f6cf3a', '#c89a1a', 0.1); R.ball(v3.add(c, [-0.4, 0.9, 3.1]), 0.9, '#ffe37a', '#c89a1a', 0.12); }
      else { R.ball(v3.add(c, [0.4, -0.5, 3.1]), 1.3, '#bdb8ad', '#8d887e', 0.1); R.ball(v3.add(c, [-0.6, 0.9, 2.9]), 1.0, '#a9a498', '#7d786e', 0.12); }
      break;
    }
    case 'berries':
      drawTool(R, 'basket', P.handL, [0, 0, -1], { full: true });
      break;
    case 'wheat': // a sheaf of wheat on the shoulder
      R.seg([-4.4, 3.6, 24.6], [4.2, 3.4, 26.4], 2.2, '#c99a3a', '#9a7426', 0.3);
      R.seg([0, 3.5, 24.8], [0.4, 3.5, 26.6], 0.7, '#7a5a22', '#7a5a22', 0.31, false);
      R.ball([4.8, 3.3, 26.8], 1.7, '#f0cf6a', '#c9a23e', 0.32, false);
      R.ball([5.4, 3.6, 25.6], 1.3, '#e8c25a', '#b8902e', 0.33, false);
      break;
    case 'fish':
      R.seg(v3.add(P.handR, [0.2, 0.2, -0.8]), v3.add(P.handR, [0.4, 0.3, -6]), 2.0, '#b8c4cc', '#8a969e', 0.2);
      R.ball(v3.add(P.handR, [0.4, 0.3, -6.4]), 1.0, '#9aa6ae', '#7a868e', 0.21, false);
      break;
    default: break;
  }
}

/* ---------- people ---------- */
const HUMAN_ANIMS = { idle: 4, walk: 8, chop: 8, mine: 8, forage: 8, butcher: 8, fish: 8, throw: 6, death: 6, build: 8, till: 8, harvest: 8, attack: 6 };
/** The soldier's kit for each type of foot soldier (villagers have none). */
const KITS = { monk: 'monk', claymore: 'claymore', riverguard: 'riverguard', arbalester: 'arbalester', king: 'king', militia: 'militia', spearman: 'spearman', archer: 'archer', skirmisher: 'skirmisher', swordsman: 'swordsman', pikeman: 'pikeman', longbowman: 'longbowman', eliteSkirmisher: 'eliteSkirmisher' };
/** Promoted soldiers move like the soldier they grew from. */
const POSE_OF = { claymore: 'militia', riverguard: 'spearman', arbalester: 'archer', king: 'militia', swordsman: 'militia', pikeman: 'spearman', longbowman: 'archer', eliteSkirmisher: 'skirmisher' };
/** How each rider looks: helmet, armour, weapon and horse. */
const RIDER_KITS = { lancer: 'lancer', scout: 'scout', lightRider: 'light', knight: 'knight', paladin: 'paladin', horseArcher: 'horseArcher' };
const WORK_TOOL = { chop: 'axe', mine: 'pick', forage: 'basket', butcher: 'knife', fish: 'rod', throw: 'spear', build: 'hammer', till: 'hoe', harvest: 'sickle' };
const blend8 = [0.42, 0.08, 0.0, 0.35, 1.0, 0.9, 0.74, 0.58];

function humanPose(o0) {
  const o = o0.kit && POSE_OF[o0.kit] ? Object.assign({}, o0, { kit: POSE_OF[o0.kit] }) : o0;
  const n = HUMAN_ANIMS[o.anim] || 4, t = (o.frame % n) / n, ph = t * TAU;
  const P = {
    hip: 14.2, lean: 0.03, footL: [0.3, -2.1, 0], footR: [0.3, 2.1, 0], handL: [0.5, -4.5, 13.2], handR: [0.5, 4.5, 13.2],
    tool: null, grip: null, dir: null, blade: null, line: null, kneePole: [1, 0, 0.15], fall: 0, full: false,
    shield: 0, fwd: null, pull: null, nocked: false,
  };
  // how each soldier holds his weapon while standing or marching
  const kitHold = () => {
    switch (o.kit) {
      case 'militia': P.handR = [2.0, 4.4, 12.4]; P.tool = 'sword'; P.grip = P.handR; P.dir = [0.62, 0.1, 0.78]; P.handL = [3.4, -3.0, 14.4]; P.shield = 1; break;
      case 'spearman': P.handR = [1.4, 4.4, 14.6]; P.tool = 'longspear'; P.grip = P.handR; P.dir = v3.norm([0.12, 0, 1]); P.handL = [0.9, -4.4, 13.2]; break;
      case 'archer': P.handL = [1.5, -4.5, 13.4]; P.tool = 'bow'; P.grip = P.handL; P.dir = v3.norm([0.12, 0, 1]); P.fwd = [1, 0, 0]; break;
      case 'monk': P.handR = [1.6, 4.3, 13.6]; P.tool = 'staff'; P.grip = P.handR; P.dir = v3.norm([0.1, 0, 1]); P.handL = [2.6, -2.2, 14.2]; break;
      case 'skirmisher': P.handR = [0.6, 4.2, 17.4]; P.tool = 'javelin'; P.grip = P.handR; P.dir = v3.norm([0.85, 0.05, 0.5]); P.handL = [3.0, -3.2, 14.0]; P.shield = 2; break;
      default: break;
    }
  };
  const legsWalk = () => {
    P.footL = [3.0 * Math.sin(ph), -2.0, Math.max(0, Math.cos(ph)) * 1.4];
    P.footR = [3.0 * Math.sin(ph + Math.PI), 2.0, Math.max(0, Math.cos(ph + Math.PI)) * 1.4];
    P.hip = 13.9 + 0.4 * (1 - Math.abs(Math.sin(ph)));
    P.handL = [-2.5 * Math.sin(ph), -4.4, 13.3];
    P.handR = [2.5 * Math.sin(ph), 4.4, 13.3];
    P.lean = 0.07;
  };
  const holdTool = (tool) => {
    if (tool === 'axe' || tool === 'pick') { P.handR = [1.0, 3.9, 21.2]; P.tool = tool; P.grip = P.handR; P.dir = [-0.72, 0.1, 0.68]; P.blade = [0, 1, 0]; }
    else if (tool === 'hoe') { P.handR = [1.0, 3.9, 21]; P.tool = 'hoe'; P.grip = P.handR; P.dir = [-0.66, 0.1, 0.74]; P.blade = [0.74, 0, 0.66]; }
    else if (tool === 'hammer' || tool === 'sickle') { P.handR = [0.9, 4.6, 12.8]; P.tool = tool; P.grip = P.handR; P.dir = [0.2, 0.15, -0.97]; P.blade = [1, 0, 0]; }
    else if (tool === 'spear') { P.handR = [1.1, 4.4, 15]; P.tool = 'spear'; P.grip = P.handR; P.dir = [0.14, 0.02, 0.99]; }
    else if (tool === 'rod') { P.handR = [1.0, 3.9, 21]; P.tool = 'rod'; P.grip = P.handR; P.dir = [-0.62, 0.15, 0.77]; }
    else if (tool === 'basket') { P.handL = [1.2, -4.3, 12.8]; P.tool = 'basket'; P.grip = P.handL; P.dir = [0, 0, -1]; }
  };
  const carryArms = (kind) => {
    if (kind === 'logs' || kind === 'meat') P.handR = [0.6, 3.3, 25.4];
    else if (kind === 'gold' || kind === 'stone') P.handR = [0.9, 2.5, 21.5];
    else if (kind === 'berries') P.handL = [1.3, -4.2, 12.8];
    else if (kind === 'fish') P.handR = [0.6, 4.7, 12.6];
  };
  const kitAfter = () => {
    // the Claymore Guard swings his great sword with both hands and carries no shield
    if (o0.kit === 'claymore' && P.tool === 'sword') { P.tool = 'greatsword'; P.handL = v3.add(P.handR, v3.mul(v3.norm(P.dir), -2.3)); P.shield = 0; }
    if (o0.kit === 'arbalester' && P.tool === 'bow') P.tool = 'crossbow';
  };
  switch (o.anim) {
    case 'walk':
      legsWalk();
      if (o.kit) kitHold();
      else if (o.carry) carryArms(o.carry); else if (o.tool) holdTool(o.tool);
      break;
    case 'attack': {
      const f = o.frame % 6;
      P.footL = [1.7, -2.3, 0]; P.footR = [-1.3, 2.2, 0];
      if (o.kit === 'monk') { // both arms raised, the staff held high: healing or winning someone over
        const b = [0.2, 0.6, 1.0, 1.0, 0.6, 0.3][f];
        P.footL = [0.9, -2.1, 0]; P.footR = [-0.4, 2.1, 0]; P.lean = -0.04 * b;
        P.handR = v3.lerp([2.0, 4.3, 15], [3.2, 3.6, 24.5], b); P.handL = v3.lerp([3.0, -2.4, 15], [3.6, -3.8, 25.5], b);
        P.tool = 'staff'; P.grip = P.handR; P.dir = v3.norm([0.25, 0, 1]);
      } else if (o.kit === 'spearman') { // a two-handed thrust
        const b = [0.2, 0.0, 0.0, 0.85, 1.0, 0.45][f];
        P.lean = 0.08 + 0.24 * b; P.hip = 13.8 - b * 0.6;
        P.dir = v3.norm([1, -0.14, 0.05]);
        P.handR = v3.lerp([-2.4, 3.4, 15.6], [3.6, 2.2, 16.2], b);
        P.handL = v3.add(P.handR, v3.mul(P.dir, 5.6));
        P.tool = 'longspear'; P.grip = P.handR;
      } else if (o.kit === 'archer') { // nock, draw to the cheek, loose
        const pull = [0.0, 0.45, 0.85, 1.0, 0.0, 0.0][f];
        P.lean = 0.02; P.footL = [1.2, -2.6, 0]; P.footR = [-1.6, 1.8, 0];
        P.handL = [6.4, -1.1, 21.4];
        P.handR = f === 4 ? [-0.8, 3.4, 23.4] : f === 5 ? [2.6, 3.9, 18.6] : v3.lerp([5.8, -0.8, 21.4], [0.9, 1.7, 22.9], pull);
        P.tool = 'bow'; P.grip = P.handL; P.dir = [0, 0, 1]; P.fwd = [1, 0, 0];
        if (f <= 3) { P.pull = P.handR; P.nocked = true; }
      } else if (o.kit === 'skirmisher') { // an overarm throw
        const hr = [[-0.5, 4.2, 23.6], [-3.6, 4.5, 24.4], [-4.2, 4.6, 24.8], [3.6, 3.2, 25], [5.2, 2.2, 19], [2, 4, 17]][f];
        P.lean = [0.05, -0.12, -0.18, 0.22, 0.32, 0.12][f];
        P.handR = hr; P.handL = f < 3 ? [5.2, -3, 21.5] : [3.0, -3.2, 14.5]; P.shield = 2;
        if (f < 3) { P.tool = 'javelin'; P.grip = P.handR; P.dir = v3.norm([0.95, -0.12, 0.3]); }
      } else { // a slash: the militia's sword, or a villager's knife
        const b = [0.1, 0.0, 0.0, 0.75, 1.0, 0.5][f];
        P.lean = 0.05 + 0.2 * b;
        P.handR = v3.lerp([-0.8, 4.0, 24.2], [6.0, 1.2, 14.6], b);
        P.dir = v3.norm(v3.lerp([-0.35, 0.25, 0.9], [0.8, -0.35, -0.35], b));
        P.tool = o.kit === 'militia' ? 'sword' : 'knife'; P.grip = P.handR;
        P.handL = o.kit === 'militia' ? [3.9, -2.6, 15] : [3.4, -3.6, 15.5]; P.shield = o.kit === 'militia' ? 1 : 0;
      }
      break;
    }
    case 'chop': {
      const b = blend8[o.frame % 8];
      P.footL = [0.9, -2.4, 0]; P.footR = [-0.7, 2.3, 0]; P.lean = 0.12 + 0.18 * b;
      P.handR = v3.lerp([-1.0, 4.6, 24], [5.6, 1.0, 15.2], b);
      P.dir = v3.norm(v3.lerp([-0.45, 0.55, 0.7], [0.82, -0.45, -0.2], b));
      P.handL = v3.sub(P.handR, v3.mul(P.dir, 2.3));
      P.tool = 'axe'; P.grip = P.handR; P.blade = v3.lerp([0, 0, 1], [0, 0, -1], b);
      break;
    }
    case 'mine': {
      const b = blend8[o.frame % 8];
      P.footL = [1.0, -2.2, 0]; P.footR = [-0.8, 2.2, 0]; P.lean = 0.1 + 0.35 * b; P.hip = 14.2 - b * 0.8;
      P.handR = v3.lerp([-0.4, 1.4, 27.4], [5.3, 0.9, 12.2], b);
      P.dir = v3.norm(v3.lerp([-0.55, 0.1, 0.83], [0.6, 0.0, -0.8], b));
      P.handL = v3.sub(P.handR, v3.mul(P.dir, 2.4));
      P.tool = 'pick'; P.grip = P.handR; P.blade = v3.lerp([1, 0, 0.1], [0.2, 0, 1], b);
      break;
    }
    case 'forage': {
      const b = 0.5 + 0.5 * Math.sin(ph);
      P.hip = 11.6; P.footL = [1.9, -2.4, 0]; P.footR = [-1.3, 2.2, 0]; P.lean = 0.55;
      P.handL = [3.0, -3.6, 9.6];
      P.handR = v3.lerp([3.6, -2.4, 10], [6.8, 1.8, 6.3], b);
      P.tool = 'basket'; P.grip = P.handL; P.full = true;
      break;
    }
    case 'build': { // hammering at waist height, half crouched
      const b = blend8[o.frame % 8];
      P.hip = 12.6; P.footL = [1.6, -2.4, 0]; P.footR = [-1.2, 2.3, 0]; P.lean = 0.28 + 0.12 * b;
      P.handR = v3.lerp([1.4, 3.4, 21.5], [6.0, 1.6, 12.4], b);
      P.dir = v3.norm(v3.lerp([-0.3, 0.2, 0.93], [0.9, -0.2, -0.3], b));
      P.handL = [5.4, -1.6, 12.6];
      P.tool = 'hammer'; P.grip = P.handR; P.blade = v3.lerp([0.9, 0, 0.3], [0, 0, 1], b);
      break;
    }
    case 'till': { // hoeing the furrow in front
      const b = blend8[o.frame % 8];
      P.footL = [1.2, -2.3, 0]; P.footR = [-1.0, 2.2, 0]; P.lean = 0.14 + 0.3 * b; P.hip = 14.0 - b * 0.7;
      P.handR = v3.lerp([0.2, 2.0, 25.5], [4.4, 1.2, 14], b);
      P.dir = v3.norm(v3.lerp([-0.25, 0.05, 0.97], [0.75, 0, -0.66], b));
      P.handL = v3.add(P.handR, v3.mul(P.dir, 4.2));
      P.tool = 'hoe'; P.grip = P.handR; P.blade = v3.lerp([0.9, 0, 0.4], [0.3, 0, 0.95], b);
      break;
    }
    case 'harvest': { // bent over, sweeping a sickle through the stalks
      const b = 0.5 + 0.5 * Math.sin(ph);
      P.hip = 11.8; P.footL = [1.8, -2.4, 0]; P.footR = [-1.2, 2.2, 0]; P.lean = 0.5;
      P.handL = [5.6, -2.8, 9.8];
      P.handR = v3.lerp([5.4, 4.6, 8.4], [6.6, -1.4, 7.4], b);
      P.tool = 'sickle'; P.grip = P.handR; P.dir = v3.norm(v3.lerp([0.7, 0.6, 0.3], [0.8, -0.5, 0.2], b)); P.blade = [0, 0, -1];
      break;
    }
    case 'butcher':
      P.hip = 9.4; P.footL = [3.2, -2.2, 0]; P.footR = [-3.4, 2.1, 0.4]; P.lean = 0.68; P.kneePole = [1, 0, -0.6];
      P.handR = [6.0 + 1.3 * Math.sin(ph), 1.3, 5.0]; P.handL = [5.6, -1.6, 4.4];
      P.tool = 'knife'; P.grip = P.handR; P.dir = [0.7, -0.3, -0.62];
      break;
    case 'fish': {
      const bob = Math.sin(ph) * 0.5, pull = o.frame % 8 >= 6 ? 1 : 0;
      P.footL = [0.5, -2.2, 0]; P.footR = [-0.4, 2.2, 0];
      P.handR = [3.3, 1.8, 16 + bob + pull * 2]; P.handL = [2.1, 0.5, 14.6 + pull * 1.5];
      P.tool = 'rod'; P.grip = P.handR; P.dir = v3.norm([0.72, 0.1, 0.69 + pull * 0.3]);
      const tip = v3.add(P.grip, v3.mul(P.dir, 13.5));
      P.line = [tip[0] + 3.5, tip[1], -1.5 + bob];
      break;
    }
    case 'throw': {
      const f = o.frame % 6;
      const hr = [[-0.5, 4.2, 24], [-3.6, 4.5, 24.6], [-4.3, 4.6, 25], [3.6, 3.2, 25], [5.2, 2.2, 19], [2, 4, 17]][f];
      const leans = [0.05, -0.12, -0.18, 0.22, 0.32, 0.12];
      P.footL = [1.7, -2.3, 0]; P.footR = [-1.4, 2.1, 0]; P.lean = leans[f];
      P.handR = hr; P.handL = f < 3 ? [5.4, -3, 22.5] : [2, -4.5, 15];
      if (f < 3) { P.tool = 'spear'; P.grip = P.handR; P.dir = [0.95, -0.12, 0.3]; }
      break;
    }
    case 'death':
      P.fall = smoothstep(Math.min(1, (o.frame % 6) / 4.2)) * 1.48;
      P.hip = 14.2 - P.fall * 2.4;
      P.handL = [1.2, -5.4, 12 + P.fall * 3]; P.handR = [1.2, 5.4, 12 + P.fall * 3];
      break;
    default: // idle
      P.hip = 14.2 + 0.12 * Math.sin(ph);
      P.handL = [0.5, -4.5, 13.2 + 0.15 * Math.sin(ph)]; P.handR = [0.5, 4.5, 13.2 + 0.15 * Math.sin(ph)];
      if (o.kit) kitHold();
      else if (o.carry) carryArms(o.carry); else if (o.tool) holdTool(o.tool);
  }
  if (o0.kit) kitAfter();
  return P;
}

/** A head with a face. f = forward, r = right, z = up, in the figure's own frame. */
function drawHead(R, head, pal, o, bias = 0.02, hat = null) {
  const rH = 2.85, at = (f, r, z) => R.P([head[0] + f, head[1] + r, head[2] + z]);
  const C = R.P(head), J = at(0.55, 0, -1.15), fwd = R.facing([1, 0, 0]);
  const male = !o.sex, beard = pal.beard;
  const hairC = male ? at(-0.75, 0, 0.75) : at(-0.8, 0, 0.8), hairR = male ? 2.95 : 3.2, hairCol = male ? pal.hair : pal.scarf;
  const knot = male ? null : at(-2.85, 0, -0.5);
  const nose = at(2.95, 0, -0.35);
  const earL = at(-0.1, -2.7, -0.25), earR = at(-0.1, 2.7, -0.25);
  const vL = R.facing([0, -1, 0]), vR = R.facing([0, 1, 0]);
  const hatC = hat ? at(hat[0], 0, hat[1]) : null;
  const circle = (g, P, r) => { g.moveTo(P[0] + r, P[1]); g.arc(P[0], P[1], r, 0, TAU); };
  const facePath = (g) => { g.beginPath(); circle(g, C, rH); circle(g, J, 2.25); };
  const outline = (g) => {
    g.beginPath();
    circle(g, C, rH + 0.75); circle(g, J, 2.25 + 0.75); circle(g, hairC, hairR + 0.75);
    if (knot) circle(g, knot, 1.6 + 0.75);
    if (fwd > -0.25) circle(g, nose, 0.6 + 0.7);
    if (vL > -0.35) circle(g, earL, 0.75 + 0.7);
    if (vR > -0.35) circle(g, earR, 0.75 + 0.7);
    if (hatC) circle(g, hatC, hat[2] + 0.75);
    g.fill();
  };
  const draw = (g) => {
    const hairFirst = fwd > -0.15;
    const hairBlob = () => {
      g.fillStyle = hairCol; g.beginPath(); circle(g, hairC, hairR); g.fill();
      if (knot) { g.beginPath(); circle(g, knot, 1.6); g.fill(); g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); circle(g, knot, 1.0); g.fill(); }
    };
    if (hairFirst) hairBlob();
    // the face: skull and jaw, lit from the upper left
    g.fillStyle = pal.skin; facePath(g); g.fill();
    g.save(); facePath(g); g.clip();
    const sh = g.createRadialGradient(C[0] - 1.3, C[1] - 1.5, 0.4, C[0] - 0.4, C[1] - 0.2, 5.2);
    sh.addColorStop(0, 'rgba(255,240,215,0.34)'); sh.addColorStop(0.55, 'rgba(255,240,215,0)'); sh.addColorStop(1, 'rgba(40,18,6,0.42)');
    g.fillStyle = sh; g.fillRect(C[0] - 6, C[1] - 6, 12, 12);
    const vis = (n) => clamp((R.facing(n) - 0.04) * 3.2, 0, 1);
    // cheeks
    g.fillStyle = pal.blush;
    for (const side of [-1, 1]) { const k = vis([0.75, side * 0.65, -0.1]); if (k > 0) { g.globalAlpha = k; const Q = at(2.1, side * 1.45, -0.85); g.beginPath(); g.ellipse(Q[0], Q[1], 0.85, 0.55, 0, 0, TAU); g.fill(); } }
    g.globalAlpha = 1;
    // beard: a patch over the jaw, from cheek to cheek and under the chin
    if ((beard === 0 || beard === 2) && fwd > -0.5) {
      const J0 = [0.55, 0, -1.15], jr = 2.3, pts = [];
      const on = (a, b) => at(J0[0] + jr * Math.cos(a) * Math.cos(b), J0[1] + jr * Math.sin(a) * Math.cos(b), J0[2] + jr * Math.sin(b));
      const top = beard === 2 ? 0.42 : 0.05, A = beard === 2 ? 1.42 : 1.2;
      for (let q = 0; q <= 10; q++) pts.push(on(-A + (2 * A * q) / 10, top - (q === 0 || q === 10 ? 0.25 : 0)));
      for (let q = 10; q >= 0; q--) pts.push(on(-A + (2 * A * q) / 10, -1.25));
      g.fillStyle = beard === 2 ? pal.hair : hexMix(pal.hair, pal.skin, 0.4);
      polyPath(g, pts); g.fill();
      if (beard === 2) { g.fillStyle = 'rgba(0,0,0,0.16)'; const B = at(1.7, 0, -2.75); g.beginPath(); g.ellipse(B[0], B[1], 1.5, 0.6, 0, 0, TAU); g.fill(); }
    }
    // eyes and brows: each shows only when it is turned towards you
    for (const side of [-1, 1]) {
      const v = R.facing([0.86, side * 0.42, 0.1]), k = clamp((v - 0.06) * 3.5, 0, 1);
      if (k <= 0) continue;
      const E = at(2.45, side * 1.02, 0.3);
      const w = 0.5 * Math.min(1, 0.35 + v);
      g.globalAlpha = k;
      g.fillStyle = '#f2eadc'; g.beginPath(); g.ellipse(E[0], E[1], w + 0.12, 0.4, 0, 0, TAU); g.fill();
      g.fillStyle = pal.eye; g.beginPath(); g.ellipse(E[0], E[1] + 0.03, Math.max(0.26, w * 0.6), 0.38, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(30,14,6,0.35)'; g.fillRect(E[0] - w - 0.12, E[1] - 0.45, (w + 0.12) * 2, 0.16);
      const B0 = at(2.5, side * 0.42, 1.2), Bm = at(2.42, side * 0.98, 1.36), B1 = at(2.2, side * 1.5, 1.08);
      g.strokeStyle = pal.brow; g.lineWidth = 0.4;
      g.beginPath(); g.moveTo(B0[0], B0[1]); g.quadraticCurveTo(Bm[0], Bm[1], B1[0], B1[1]); g.stroke();
    }
    g.globalAlpha = 1;
    // nose: a soft shadow on the side away from the light
    { const k = vis([1, 0.2, 0]); if (k > 0) { g.globalAlpha = k * 0.8; const N0 = at(2.75, 0.3, 0.5), N1 = at(3.0, 0.32, -0.4); g.strokeStyle = pal.skinShade; g.lineWidth = 0.38; g.beginPath(); g.moveTo(N0[0], N0[1]); g.lineTo(N1[0], N1[1]); g.stroke(); g.globalAlpha = 1; } }
    g.restore();
    // ears on the sides of the head
    for (const [E, v] of [[earL, vL], [earR, vR]]) {
      if (v <= -0.35) continue;
      const ew = 0.45 + 0.35 * clamp(v, 0, 1);
      g.fillStyle = pal.skin; g.beginPath(); g.ellipse(E[0], E[1], ew, 0.95, 0, 0, TAU); g.fill();
      g.fillStyle = pal.skinShade; g.beginPath(); g.ellipse(E[0], E[1] + 0.1, ew * 0.45, 0.5, 0, 0, TAU); g.fill();
    }
    if (fwd > -0.25) {
      // the nose stands out of the face, most of all in profile
      g.fillStyle = pal.skin; g.beginPath(); circle(g, nose, 0.58); g.fill();
      g.fillStyle = pal.skinLit; g.beginPath(); circle(g, at(2.95, -0.22, -0.12), 0.24); g.fill();
      g.fillStyle = pal.skinShade; g.beginPath(); g.ellipse(nose[0], nose[1] + 0.42, 0.45, 0.18, 0, 0, TAU); g.fill();
    }
    { const k = vis([0.95, 0, -0.35]);
      if (k > 0) {
        g.globalAlpha = k;
        // mouth, and a moustache over it
        const M0 = at(2.6, -0.6, -1.38), M1 = at(2.6, 0.6, -1.38), Mc = at(2.75, 0, -1.5);
        g.strokeStyle = beard === 2 ? '#3a1c10' : pal.lip; g.lineWidth = 0.45;
        g.beginPath(); g.moveTo(M0[0], M0[1]); g.quadraticCurveTo(Mc[0], Mc[1] + 0.08, M1[0], M1[1]); g.stroke();
        if (beard === 3 || beard === 2 || beard === 0) {
          const T0 = at(2.65, -0.95, -1.15), T1 = at(2.65, 0.95, -1.15), Tc = at(2.98, 0, -0.85);
          g.strokeStyle = beard === 0 ? hexMix(pal.hair, pal.skin, 0.25) : pal.hair; g.lineWidth = beard === 3 ? 0.7 : 0.55;
          g.beginPath(); g.moveTo(T0[0], T0[1] + 0.2); g.quadraticCurveTo(Tc[0], Tc[1], T1[0], T1[1] + 0.2); g.stroke();
        }
        g.globalAlpha = 1;
      }
    }
    // hair or kerchief over the top of the head: the hairline sits above the brows
    g.save(); g.beginPath(); circle(g, C, rH + 0.02); g.clip();
    g.fillStyle = hairCol;
    const front = male ? at(-1.15, 0, 2.55) : at(-0.75, 0, 2.3), fr = male ? 3.05 : 3.15;
    g.beginPath(); circle(g, front, fr); g.fill();
    if (!male) {
      // a fold of the kerchief over the brow, and a strand of hair under it
      g.fillStyle = 'rgba(0,0,0,0.14)'; g.beginPath(); circle(g, front, fr); circle(g, at(-0.45, 0, 2.6), 3.1); g.fill('evenodd');
    }
    g.restore();
    if (!hairFirst) hairBlob();
    // a soft sheen on the hair
    g.fillStyle = male ? 'rgba(255,240,210,0.16)' : 'rgba(255,255,255,0.18)';
    const T = at(-0.4, -0.6, 2.7); g.beginPath(); g.ellipse(T[0] - 0.4, T[1], 1.3, 0.7, -0.4, 0, TAU); g.fill();
    if (hatC) {
      g.fillStyle = hat[3]; g.beginPath(); g.ellipse(hatC[0], hatC[1] + 0.6, hat[2] + 0.9, 1.1, 0, 0, TAU); g.fill();
      g.beginPath(); circle(g, hatC, hat[2]); g.fill();
      g.fillStyle = 'rgba(255,230,190,0.16)'; g.beginPath(); circle(g, [hatC[0] - 0.7, hatC[1] - 0.6], hat[2] * 0.55); g.fill();
    }
  };
  R.custom(C[2] + bias, draw, outline);
}

function drawHuman(g, ax, ay, o) {
  const P = humanPose(o), pal = palette(o.color, o.sex, o.look), R = Rig;
  R.begin(ax, ay, (o.dir * Math.PI) / 4);
  if (P.fall) { const c = Math.cos(P.fall), s = Math.sin(P.fall); R.xf = (f, r, z) => [f * c - z * s - 1, r + z * s * 0.15, Math.max(0.4, f * s + z * c)]; }
  const hip = P.hip, lean = P.lean;
  const hipC = [0, 0, hip], hipL = [0, -2.1, hip], hipR = [0, 2.1, hip];
  const sh = [Math.sin(lean) * 9.4, 0, hip + Math.cos(lean) * 9.4];
  const shL = v3.add(sh, [0, -4.1, 0]), shR = v3.add(sh, [0, 4.1, 0]);
  const head = v3.add(sh, [Math.sin(lean) * 4.5 + 0.3, 0, Math.cos(lean) * 4.6]);
  R.centre = R.P(hipC)[2];
  const [kL, fL] = ik(hipL, P.footL, 7.3, 7.3, P.kneePole), [kR, fR] = ik(hipR, P.footR, 7.3, 7.3, P.kneePole);
  const [eL, hL] = ik(shL, P.handL, 5.4, 5.3, [-0.5, -0.6, -0.6]), [eR, hR] = ik(shR, P.handR, 5.4, 5.3, [-0.5, 0.6, -0.6]);
  const kit = o.kit || '', base = POSE_OF[kit] || kit;
  const ROBE = '#6e5034', ROBE_FAR = '#4c3622';
  const coat = kit === 'monk' ? ROBE : kit ? pal.team : pal.cloth, coatFar = kit === 'monk' ? ROBE_FAR : kit ? pal.teamDark : pal.clothFar;
  const sleeve = kit === 'monk' ? ROBE : kit === 'riverguard' ? '#8d939b' : kit === 'arbalester' ? '#8a7a5a' : kit === 'claymore' ? '#e8e0cc' : kit === 'king' ? pal.team : kit === 'swordsman' || base === 'spearman' ? '#8d939b' : kit === 'longbowman' ? '#5e6a3c' : base === 'militia' ? '#7a5a3a' : kit ? hexMix(pal.team, '#5a4a32', 0.5) : pal.cloth;
  const sleeveFar = kit ? hexMix(sleeve, '#000000', 0.25) : pal.clothFar;
  // legs
  R.seg(hipL, kL, 2.7, pal.trousers, pal.trousersFar);
  R.seg(hipR, kR, 2.7, pal.trousers, pal.trousersFar);
  R.seg(kL, fL, 2.2, pal.trousers, pal.trousersFar);
  R.seg(kR, fR, 2.2, pal.trousers, pal.trousersFar);
  R.seg(fL, v3.add(fL, [1.4, 0, 0.2]), 1.9, pal.boots, pal.boots, 0.05);
  R.seg(fR, v3.add(fR, [1.4, 0, 0.2]), 1.9, pal.boots, pal.boots, 0.05);
  // body
  if (o.sex) {
    const hem = [], waist = [];
    for (let q = 0; q < 8; q++) {
      const a = (q / 8) * TAU, c = Math.cos(a), s = Math.sin(a);
      hem.push([c * 4.4 + Math.sin(lean) * 1.5, s * 4.0, Math.max(1, hip - 8.4)]);
      waist.push([c * 2.6 + Math.sin(lean) * 3.2, s * 2.9, hip + 2.5]);
    }
    const pts = hem.concat(waist).map((p) => R.P(p));
    const hull = convexHull(pts.map((p) => [p[0], p[1]]));
    R.parts.push({ t: 2, Q: hull, col: pal.cloth, far: pal.cloth, d: R.centre + 0.4, ol: true });
    const ap = [[3.6, -2, hip - 7.5], [3.6, 2, hip - 7.5], [2.4 + Math.sin(lean) * 3, 1.8, hip + 2.2], [2.4 + Math.sin(lean) * 3, -1.8, hip + 2.2]];
    R.poly(ap, pal.apron, pal.apronFar, 0.6, false);
  }
  R.seg(hipC, sh, 5.0, coat, coatFar);
  R.poly([v3.add(hipL, [0, -0.8, -0.6]), v3.add(hipR, [0, 0.8, -0.6]), v3.add(shR, [0, 0.4, 0.4]), v3.add(shL, [0, -0.4, 0.4])], coat, coatFar, 0.05);
  if (kit === 'monk') {
    // a plain habit down to the feet, a strip of the house colour down the front and a rope belt
    const hem = [], waist = [];
    for (let q = 0; q < 10; q++) {
      const a = (q / 10) * TAU, c = Math.cos(a), s = Math.sin(a);
      hem.push([c * 4.1 + Math.sin(lean) * 1.2, s * 3.8, 1.2]);
      waist.push([c * 2.7 + Math.sin(lean) * 3.0, s * 3.0, hip + 2.2]);
    }
    const robe = convexHull(hem.concat(waist).map((p) => R.P(p)).map((p) => [p[0], p[1]]));
    R.parts.push({ t: 2, Q: robe, col: ROBE, far: ROBE_FAR, d: R.centre + 0.35, ol: true });
    R.poly([v3.add(sh, [2.0, -1.0, -0.6]), v3.add(sh, [2.0, 1.0, -0.6]), [3.6 + Math.sin(lean) * 1.2, 1.1, 2.0], [3.6 + Math.sin(lean) * 1.2, -1.1, 2.0]], pal.team, pal.teamDark, 0.45);
    R.seg(v3.add(hipR, [2.2, 0.6, 1.0]), [3.2, 2.6, hip - 6.0], 0.55, '#d8c48e', '#a8945e', 0.46, false);
  } else if (kit === 'king') {
    // a long royal robe in the house colour with a gold hem, and a cape of deep red behind
    const hem = [], waist = [];
    for (let q = 0; q < 10; q++) {
      const a = (q / 10) * TAU, c = Math.cos(a), s = Math.sin(a);
      hem.push([c * 4.3 + Math.sin(lean) * 1.2, s * 3.9, 1.4]);
      waist.push([c * 2.7 + Math.sin(lean) * 3.0, s * 3.0, hip + 2.2]);
    }
    const robe = convexHull(hem.concat(waist).map((p) => R.P(p)).map((p) => [p[0], p[1]]));
    R.parts.push({ t: 2, Q: robe, col: pal.team, far: pal.teamDark, d: R.centre + 0.35, ol: true });
    R.seg([2.9 + Math.sin(lean) * 1.2, -2.6, 1.7], [2.9 + Math.sin(lean) * 1.2, 2.6, 1.7], 0.9, '#e2b84a', '#9a7426', 0.4, false);
    R.poly([v3.add(shL, [-1.2, -0.6, 0.3]), v3.add(shR, [-1.2, 0.6, 0.3]), [-3.4, 4.9, 1.2], [-3.4, -4.9, 1.2]], '#8a1c22', '#5e1016', -0.4);
  } else if (kit) {
    // a soldier's tabard hangs below the belt, front and back
    const lo = Math.max(2, hip - 5.2);
    R.poly([v3.add(hipL, [0.9, 0.3, 0.2]), v3.add(hipR, [0.9, -0.3, 0.2]), [1.5 + Math.sin(lean) * 1.2, 1.5, lo], [1.5 + Math.sin(lean) * 1.2, -1.5, lo]], coat, coatFar, 0.25);
    R.poly([v3.add(hipL, [-0.9, 0.3, 0.2]), v3.add(hipR, [-0.9, -0.3, 0.2]), [-1.6, 1.5, lo], [-1.6, -1.5, lo]], coatFar, coatFar, -0.25);
    if (base === 'spearman') R.seg(v3.add(sh, [0.25, 0, -1.2]), v3.add(sh, [0.25, 0, 0.5]), 4.8, '#9aa0a8', '#70757c', 0.08, false);
    if (kit === 'claymore') {
      // a pleated kilt in the house colour, checked with dark stripes, and a plaid over the shoulder
      const k0 = [1.9 + Math.sin(lean) * 1.2, 2.9, lo - 1.2], k1 = [1.9 + Math.sin(lean) * 1.2, -2.9, lo - 1.2];
      R.poly([v3.add(hipL, [1.2, -0.7, -0.4]), v3.add(hipR, [1.2, 0.7, -0.4]), k0, k1], pal.team, pal.teamDark, 0.27);
      for (const t of [0.3, 0.7]) R.thin(v3.lerp(v3.add(hipL, [1.25, -0.7, -0.4]), v3.add(hipR, [1.25, 0.7, -0.4]), t), v3.lerp(k1, k0, t), 0.45, 'rgba(20,24,30,0.55)', 0.28);
      R.thin(v3.lerp(k1, k0, 0), v3.lerp(k1, k0, 1), 0.5, 'rgba(20,24,30,0.5)', 0.28);
      R.seg(v3.add(shL, [0.6, 0.4, 0.2]), v3.add(hipR, [1.3, 0.2, 1.4]), 2.0, pal.teamDark, hexMix(pal.teamDark, '#000000', 0.3), 0.29);
    }
    if (kit === 'riverguard') {
      R.poly([v3.add(hipL, [1.1, -0.4, -1.0]), v3.add(hipR, [1.1, 0.4, -1.0]), [1.7, 2.4, lo - 1.2], [1.7, -2.4, lo - 1.2]], '#8d939b', '#62676e', 0.2);
      R.seg(v3.add(sh, [0.3, -3.4, 0.1]), v3.add(sh, [0.3, 3.4, 0.1]), 1.6, '#a4aab2', '#70757c', 0.09, true);
    }
    if (kit === 'swordsman' || kit === 'pikeman') {
      // a mail skirt showing under the tabard, and a gold-trimmed collar
      R.poly([v3.add(hipL, [1.1, -0.4, -1.0]), v3.add(hipR, [1.1, 0.4, -1.0]), [1.7, 2.3, lo - 0.8], [1.7, -2.3, lo - 0.8]], '#8d939b', '#62676e', 0.2);
      R.seg(v3.add(sh, [0.3, -2.6, -0.3]), v3.add(sh, [0.3, 2.6, -0.3]), 1.0, '#d4ad4a', '#8a6a2a', 0.09, false);
    }
  }
  R.seg(v3.add(hipL, [0.3, -0.4, 0.8]), v3.add(hipR, [0.3, 0.4, 0.8]), 1.1, kit === 'king' ? '#e2b84a' : '#4a3420', kit === 'king' ? '#9a7426' : '#3a2818', 0.3, false);
  // a quiver or a bundle of javelins on the back, or the spearman's shield
  if (base === 'archer') {
    const q0 = v3.add(hipC, [-2.4, -1.4, 3.2]), q1 = v3.add(sh, [-2.6, -0.4, 1.8]);
    R.seg(q0, q1, 2.4, '#6a4424', '#4a2e18', -0.3);
    for (let q = 0; q < 3; q++) R.seg(v3.add(q1, [0.1, -0.5 + q * 0.5, -0.2]), v3.add(q1, [-0.3, -0.6 + q * 0.6, 1.6]), 0.7, q === 1 ? '#c8382a' : '#efe6d2', '#a89e8a', -0.25, false);
  } else if (base === 'skirmisher') {
    for (let q = 0; q < (kit === 'eliteSkirmisher' ? 4 : 3); q++) R.seg(v3.add(hipC, [-2.2, -1.2 + q * 0.5, 1.5]), v3.add(sh, [-2.4, -2.4 + q * 0.6, 4.6]), 0.6, '#8a6a42', '#5e4228', -0.3);
  } else if (base === 'spearman' && kit !== 'riverguard') shieldDisc(R, v3.add(sh, [-2.7, 0, -3.2]), [-1, 0, 0.12], kit === 'pikeman' ? 3.7 : 3.3, pal, -0.2);
  // arms
  R.seg(shL, eL, 2.1, sleeve, sleeveFar);
  R.seg(shR, eR, 2.1, sleeve, sleeveFar);
  R.seg(eL, hL, 1.8, pal.skin, pal.skinFar);
  R.seg(eR, hR, 1.8, pal.skin, pal.skinFar);
  R.ball(hL, 1.0, pal.skin, pal.skinFar, 0.1);
  R.ball(hR, 1.0, pal.skin, pal.skinFar, 0.1);
  // neck, head and face
  R.seg(v3.add(sh, [0, 0, 0.4]), v3.add(head, [0.1, 0, -2.2]), 1.9, pal.skin, pal.skinFar, -0.1);
  drawHead(R, head, pal, o, 0.02, kit === 'skirmisher' ? [-0.5, 2.5, 2.4, '#5a3a22'] : !kit && !o.sex && o.look % 3 === 0 ? [-0.5, 2.55, 2.3, '#6a4a2a'] : null);
  if (kit === 'swordsman' || kit === 'pikeman') {
    // a broad-brimmed steel kettle hat; the pikeman's has a crest in the team colour
    R.ball(v3.add(head, [-0.45, 0, 1.6]), 3.0, '#b4bac2', '#7c828a', 0.03);
    const brim = [];
    for (let q = 0; q < 10; q++) { const a = (q / 10) * TAU; brim.push(v3.add(head, [Math.cos(a) * 4.5 - 0.4, Math.sin(a) * 4.5, 1.25])); }
    R.poly(brim, '#a2a8b0', '#6c7178', 0.034, true);
    if (kit === 'pikeman') R.seg(v3.add(head, [-2.4, 0, 4.4]), v3.add(head, [1.4, 0, 4.6]), 1.1, pal.team, pal.teamDark, 0.037);
    else R.ball(v3.add(head, [-0.45, 0, 4.4]), 0.8, '#d4ad4a', '#8a6a2a', 0.037);
  } else if (kit === 'longbowman') {
    // a wide felt hat with a long feather
    R.ball(v3.add(head, [-0.5, 0, 1.6]), 3.0, '#4e5a30', '#363f20', 0.03);
    const brim = [];
    for (let q = 0; q < 10; q++) { const a = (q / 10) * TAU; brim.push(v3.add(head, [Math.cos(a) * 4.2 - 0.3, Math.sin(a) * 4.2, 1.5])); }
    R.poly(brim, '#5a6838', '#3a4422', 0.034, true);
    R.seg(v3.add(head, [-1.2, 2.2, 3.4]), v3.add(head, [-4.8, 2.9, 6.4]), 0.8, pal.teamLight, pal.team, 0.036);
  } else if (kit === 'eliteSkirmisher') {
    R.ball(v3.add(head, [-0.45, 0, 1.5]), 3.05, '#a4aab2', '#767c84', 0.03);
    R.seg(v3.add(head, [-0.2, -2.9, 0.75]), v3.add(head, [-0.2, 2.9, 0.75]), 0.9, pal.team, pal.teamDark, 0.035, false);
  } else if (kit === 'militia' || kit === 'spearman') {
    // an iron cap; the spearman's is pointed, with a nose guard
    R.ball(v3.add(head, [-0.45, 0, 1.5]), 3.05, '#a4aab2', '#767c84', 0.03);
    R.seg(v3.add(head, [-0.2, -2.9, 0.75]), v3.add(head, [-0.2, 2.9, 0.75]), 0.9, '#7c828a', '#5e636a', 0.035, false);
    if (kit === 'spearman') {
      R.seg(v3.add(head, [-0.45, 0, 3.6]), v3.add(head, [-0.5, 0, 5.2]), 1.4, '#a4aab2', '#767c84', 0.036);
      R.seg(v3.add(head, [2.75, 0, 1.3]), v3.add(head, [3.05, 0, -0.2]), 0.7, '#80868e', '#80868e', 0.04);
    }
  } else if (kit === 'king') {
    // a white fur collar, and a gold crown with points and red stones
    R.seg(v3.add(sh, [0.2, -3.6, 0.2]), v3.add(sh, [0.2, 3.6, 0.2]), 1.7, '#f3eee2', '#c9c2b2', 0.06, true);
    const ring = [];
    for (let q = 0; q < 12; q++) { const a = (q / 12) * TAU; ring.push(v3.add(head, [Math.cos(a) * 2.75 - 0.4, Math.sin(a) * 2.75, 2.0])); }
    R.poly(ring, '#e8bf4a', '#a77a1c', 0.034, true);
    for (let q = 0; q < 6; q++) {
      const a = (q / 6) * TAU, b0 = v3.add(head, [Math.cos(a) * 2.6 - 0.4, Math.sin(a) * 2.6, 2.2]);
      R.seg(b0, v3.add(b0, [0, 0, 1.7]), 0.8, '#f2cf62', '#a77a1c', 0.036, false);
      R.ball(v3.add(b0, [0, 0, 1.9]), 0.45, '#fff0b0', '#c99a2e', 0.037, false);
    }
    R.ball(v3.add(head, [2.0, 0, 2.3]), 0.5, '#d8283a', '#8a1622', 0.038, false);
  } else if (kit === 'monk') {
    // a deep hood over the head and a cowl around the shoulders
    R.ball(v3.add(head, [-0.85, 0, 0.75]), 3.45, ROBE, ROBE_FAR, 0.03);
    R.seg(v3.add(sh, [-0.4, -3.4, 0.5]), v3.add(sh, [-0.4, 3.4, 0.5]), 2.0, ROBE, ROBE_FAR, 0.06, true);
  } else if (kit === 'claymore') {
    // a soft bonnet in the house colour with a white feather
    const ring = [];
    for (let q = 0; q < 10; q++) { const a = (q / 10) * TAU; ring.push(v3.add(head, [Math.cos(a) * 3.2 - 0.6, Math.sin(a) * 3.2, 2.0])); }
    R.ball(v3.add(head, [-0.5, 0, 1.6]), 2.85, pal.team, pal.teamDark, 0.03);
    R.poly(ring, pal.team, pal.teamDark, 0.034, true);
    R.seg(v3.add(head, [-0.8, 2.4, 2.6]), v3.add(head, [-3.6, 3.2, 5.6]), 0.8, '#f4f0e6', '#c9c2b2', 0.036);
  } else if (kit === 'riverguard') {
    // a rounded steel helm with cheek plates and a crest in the house colour
    R.ball(v3.add(head, [-0.45, 0, 1.3]), 3.2, '#b4bac2', '#7c828a', 0.03);
    for (const s of [-1, 1]) R.seg(v3.add(head, [0.6, s * 2.7, 0.6]), v3.add(head, [1.1, s * 2.6, -1.4]), 0.9, '#a2a8b0', '#6c7178', 0.035);
    R.seg(v3.add(head, [-2.8, 0, 3.8]), v3.add(head, [1.6, 0, 4.4]), 1.4, pal.team, pal.teamDark, 0.037);
  } else if (kit === 'arbalester') {
    // a steel kettle hat with a narrow brim
    R.ball(v3.add(head, [-0.45, 0, 1.6]), 3.0, '#b4bac2', '#7c828a', 0.03);
    const brim = [];
    for (let q = 0; q < 10; q++) { const a = (q / 10) * TAU; brim.push(v3.add(head, [Math.cos(a) * 3.9 - 0.4, Math.sin(a) * 3.9, 1.3])); }
    R.poly(brim, '#a2a8b0', '#6c7178', 0.034, true);
    R.ball(v3.add(head, [-0.45, 0, 4.4]), 0.7, pal.team, pal.teamDark, 0.037);
  } else if (kit === 'archer') {
    // a hood in the team's colour
    R.ball(v3.add(head, [-0.7, 0, 0.95]), 3.35, pal.team, pal.teamDark, 0.03);
    R.seg(v3.add(head, [-2.4, 0, 2.2]), v3.add(head, [-3.9, 0, 0.2]), 1.3, pal.team, pal.teamDark, 0.025);
  }
  if (kit === 'riverguard' && !P.fall) {
    // a tall shield on the left arm, painted in the house colour with a river wave
    const c = v3.add(hL, [1.2, -0.6, -1.4]), n = v3.norm([0.85, -0.5, 0.0]), up = [0, 0, 1], ac = v3.norm(v3.cross(n, up));
    const q = (u, v) => v3.add(c, v3.add(v3.mul(ac, u), v3.mul(up, v)));
    const front = R.facing(n) > 0;
    R.poly([q(-2.9, -6.2), q(2.9, -6.2), q(2.9, 6.0), q(-2.9, 6.0)], '#5a3a20', '#3e2814', 0.19);
    R.poly([q(-2.5, -5.8), q(2.5, -5.8), q(2.5, 5.6), q(-2.5, 5.6)], front ? pal.team : '#8a6a42', front ? pal.teamDark : '#6a4e30', 0.2, false);
    if (front) {
      const wv = [];
      for (let k = 0; k <= 6; k++) wv.push(q(-2.2 + k * 0.73, 0.4 + Math.sin(k * 1.4) * 0.8));
      for (let k = 0; k < 6; k++) R.thin(wv[k], wv[k + 1], 0.7, pal.teamLight, 0.205);
      R.ball(v3.add(c, v3.mul(n, 0.3)), 0.9, '#b8bcc4', '#80868e', 0.21, false);
    }
  }
  // shield on the left arm
  if (P.shield && kit !== 'king' && kit !== 'claymore') {
    const n = v3.norm([0.75, -0.66, 0.05]);
    shieldDisc(R, v3.add(hL, v3.mul(n, 0.9)), n, P.shield === 2 ? (kit === 'eliteSkirmisher' ? 2.9 : 2.3) : kit === 'swordsman' ? 4.1 : 3.5, pal, 0.2);
  }
  // tool and load
  const tool = kit === 'pikeman' && P.tool === 'longspear' ? 'pike' : P.tool;
  if (tool) drawTool(R, tool, P.grip, P.dir || [0, 0, 1], { blade: P.blade, line: P.line, full: P.full, fwd: P.fwd, pull: P.pull, nocked: P.nocked, long: kit === 'longbowman' });
  if (o.carry && (o.anim === 'walk' || o.anim === 'idle')) drawLoad(R, o.carry, { handL: hL, handR: hR });
  R.end(g);
}

/** A round wooden shield painted in the team colour, with an iron boss; the back shows plain wood. */
function shieldDisc(R, c, n, r, pal, bias) {
  n = v3.norm(n);
  let a = v3.cross(n, [0, 0, 1]);
  if (Math.hypot(a[0], a[1], a[2]) < 0.1) a = [1, 0, 0];
  a = v3.norm(a);
  const b = v3.cross(n, a), pts = [], rim = [];
  for (let q = 0; q < 12; q++) {
    const t = (q / 12) * TAU, k = v3.add(v3.mul(a, Math.cos(t)), v3.mul(b, Math.sin(t)));
    pts.push(v3.add(c, v3.mul(k, r))); rim.push(v3.add(v3.add(c, v3.mul(k, r + 0.45)), v3.mul(n, -0.2)));
  }
  const front = R.facing(n) > 0;
  R.poly(rim, '#5a3a20', '#3e2814', bias - 0.01);
  if (front) {
    R.poly(pts, pal.team, pal.teamDark, bias, false);
    const st = [0, 6].map((q) => pts[q]);
    R.thin(st[0], st[1], 0.9, pal.teamLight, bias + 0.005);
    R.ball(v3.add(c, v3.mul(n, 0.4)), r * 0.28, '#b8bcc4', '#80868e', bias + 0.01, false);
  } else R.poly(pts, '#8a6a42', '#6a4e30', bias, false);
}

/* ---------- mounted scout ---------- */
const HORSE_ANIMS = { idle: 4, walk: 8, attack: 6, death: 6 };
function drawRider(g, ax, ay, o) {
  const pal = palette(o.color, 0, o.look), R = Rig;
  const n = HORSE_ANIMS[o.anim] || 4, t = (o.frame % n) / n, ph = t * TAU;
  R.begin(ax, ay, (o.dir * Math.PI) / 4);
  let fall = 0;
  if (o.anim === 'death') {
    fall = smoothstep(Math.min(1, (o.frame % 6) / 4.2)) * 1.4;
    const c = Math.cos(fall), s = Math.sin(fall);
    R.xf = (f, r, z) => [f, r * c + z * s, Math.max(0.5, -r * s + z * c)];
  }
  const bob = o.anim === 'walk' ? Math.sin(ph * 2) * 0.7 : 0;
  const body = (p) => [p[0], p[1], p[2] + bob];
  const kit = o.kit || 'scout', heavy = kit === 'knight' || kit === 'paladin', lancer = kit === 'lancer';
  const coatC = { scout: '#7a4a2a', light: '#9a7a4a', knight: '#8c8a86', paladin: '#dcd6cc', horseArcher: '#8a5030', lancer: '#b8955a' }[kit] || '#7a4a2a';
  const bay = coatC, bayFar = hexMix(coatC, '#000000', 0.28), dark = kit === 'paladin' ? '#8a8478' : '#2a1a10';
  R.centre = R.P([0, 0, 12])[2];
  // legs: [shoulder f, side], gait phase
  const legs = [[4.4, -1.6, 0], [4.4, 1.6, 0.12], [-4.6, -1.6, 0.55], [-4.6, 1.6, 0.67]];
  for (const [lf, lr, off] of legs) {
    const top = body([lf, lr, 12.2]);
    let hoof;
    if (o.anim === 'walk') { const a = ph + off * TAU; hoof = [lf + 3.2 * Math.sin(a), lr, Math.max(0, Math.cos(a)) * 2.4]; }
    else hoof = [lf + (o.anim === 'attack' && lf > 0 ? 1 : 0), lr, 0];
    const [knee, h] = ik(top, hoof, 6.2, 6.4, lf > 0 ? [1, 0, 0] : [-1, 0, 0]);
    R.seg(top, knee, 1.9, bay, bayFar);
    R.seg(knee, h, 1.5, '#4a2c18', '#3a2010');
    R.ball(h, 0.95, dark, dark, 0.05);
  }
  const headUp = o.anim === 'idle' ? Math.sin(ph) * 0.6 : 0;
  R.seg(body([-5.6, 0, 15.4]), body([4.6, 0, 15.6]), 7.4, bay, bayFar);
  R.seg(body([-4.2, 0, 12.6]), body([3.4, 0, 12.8]), 6, bay, bayFar);
  R.ball(body([5.6, 0, 13.6]), 3.3, bay, bayFar);
  R.seg(body([5.2, 0, 15.6]), body([8.6, 0, 21.6 + headUp]), 3.6, bay, bayFar, 0.2);
  R.seg(body([4.7, 0, 17.4]), body([8.1, 0, 23 + headUp]), 1.4, dark, dark, 0.15);
  R.seg(body([8.6, 0, 21.6 + headUp]), body([11.6, 0, 18.6 + headUp]), 2.6, bay, bayFar, 0.3);
  R.ball(body([11.8, 0, 18.4 + headUp]), 1.3, '#3a2216', '#3a2216', 0.32);
  R.seg(body([8.3, -0.7, 23 + headUp]), body([8.0, -0.8, 24.6 + headUp]), 0.8, bay, bayFar, 0.25);
  R.seg(body([8.3, 0.7, 23 + headUp]), body([8.0, 0.8, 24.6 + headUp]), 0.8, bay, bayFar, 0.25);
  const swish = Math.sin(ph) * 1.2;
  R.seg(body([-6.2, 0, 15.6]), body([-8.6, swish, 9.2]), 1.8, dark, dark, -0.1);
  if (heavy) {
    // a long caparison in the team colour, with a light hem; the paladin's horse wears a steel face plate
    for (const s of [-1, 1]) R.poly([body([-6.4, s * 3.9, 16.4]), body([5.4, s * 3.9, 16.6]), body([5.2, s * 4.2, 9.6]), body([-6.2, s * 4.2, 9.4])], pal.team, pal.teamDark, s > 0 ? 0.32 : 0.28);
    for (const s of [-1, 1]) R.seg(body([-6.2, s * 4.25, 9.6]), body([5.2, s * 4.25, 9.8]), 0.9, kit === 'paladin' ? '#e2c05a' : pal.teamLight, pal.team, s > 0 ? 0.33 : 0.29, false);
    R.poly([body([-6.4, -3.9, 16.4]), body([5.4, -3.9, 16.6]), body([5.4, 3.9, 16.6]), body([-6.4, 3.9, 16.4])], pal.team, pal.teamDark, 0.4);
    if (kit === 'paladin') R.seg(body([8.8, 0, 21.4 + headUp]), body([11.4, 0, 18.9 + headUp]), 2.9, '#c4c8cf', '#8d929b', 0.33);
  } else {
    // saddle cloth in team colour
    R.poly([body([-2.8, -3.6, 15.4]), body([2.2, -3.6, 15.4]), body([2.2, 3.6, 15.4]), body([-2.8, 3.6, 15.4])], pal.team, pal.teamDark, 0.4);
    R.poly([body([-2.8, 3.7, 15.4]), body([2.2, 3.7, 15.4]), body([2, 3.8, 11.8]), body([-2.6, 3.8, 11.8])], pal.team, pal.teamDark, 0.3);
    R.poly([body([-2.8, -3.7, 15.4]), body([2.2, -3.7, 15.4]), body([2, -3.8, 11.8]), body([-2.6, -3.8, 11.8])], pal.team, pal.teamDark, 0.3);
  }
  const torso = heavy ? '#8d939b' : lancer ? '#9a8a6a' : kit === 'light' || kit === 'horseArcher' ? '#7a5a36' : pal.cloth, torsoFar = hexMix(torso, '#000000', 0.25);
  // rider
  const hip = body([-0.6, 0, 18.2]), sh = body([0.2, 0, 25.6]), head = body([0.5, 0, 29.6]);
  for (const s of [-1, 1]) {
    const knee = body([1.7, s * 3.7, 15.6]), foot = body([0.8, s * 3.9, 10.6]);
    R.seg(body([-0.6, s * 1.8, 18.2]), knee, 2.4, pal.trousers, pal.trousersFar, 0.5);
    R.seg(knee, foot, 2.0, pal.boots, pal.boots, 0.5);
  }
  R.poly([body([0, -4, 25.2]), body([0, 4, 25.2]), body([-3.6, 3.2, 17.6]), body([-3.6, -3.2, 17.6])], pal.team, pal.teamDark, 0.35);
  R.seg(hip, sh, 4.8, torso, torsoFar, 0.6);
  if (heavy) R.poly([body([0.9, -2.6, 25]), body([0.9, 2.6, 25]), body([1.1, 2.2, 17.6]), body([1.1, -2.2, 17.6])], pal.team, pal.teamDark, 0.61);
  if (lancer) {
    // a coat of small scales: rows of lines over a coat in the house colour
    R.poly([body([0.9, -2.7, 25]), body([0.9, 2.7, 25]), body([1.1, 2.4, 17.4]), body([1.1, -2.4, 17.4])], pal.team, pal.teamDark, 0.61);
    for (let z = 18.6; z < 24.6; z += 1.5) R.thin(body([1.15, -2.5, z]), body([1.15, 2.5, z]), 0.35, 'rgba(30,24,16,0.45)', 0.615);
  }
  const shL = v3.add(sh, [0, -3.8, 0]), shR = v3.add(sh, [0, 3.8, 0]);
  let handR = body([1.2, 3.4, 22]), sdir = [0.35, 0, 0.94], handL = body([3.8, -1.2, 20.6]), bowPull = null, f6 = o.frame % 6;
  const archer = kit === 'horseArcher';
  if (archer) {
    // the bow held up in the left hand; the right hand draws and looses
    handL = body([5.6, -1.6, 25.4]);
    if (o.anim === 'attack') {
      const pull = [0.0, 0.45, 0.85, 1.0, 0.0, 0.0][f6];
      handR = f6 === 4 ? body([-0.4, 3.2, 26]) : f6 === 5 ? body([1.8, 3.6, 22]) : v3.lerp(body([5.2, -1.2, 25.4]), body([0.6, 1.6, 26.2]), pull);
      if (f6 <= 3) bowPull = handR;
    } else handR = body([1.4, 3.4, 21.6]);
  } else if (o.anim === 'attack') {
    const k = [0, 0.3, 1, 0.85, 0.5, 0.2][f6];
    handR = v3.lerp(body([-0.6, 3.6, 24]), body([7.4, 2.2, 20]), k);
    sdir = v3.norm(v3.lerp([0.95, 0, 0.3], [0.97, -0.1, -0.2], k));
  } else if (heavy || lancer) { handR = body([1.6, 3.6, 21]); sdir = v3.norm([0.55, 0, 0.84]); }
  const [eL, hL] = ik(shL, handL, 4.8, 4.6, [-0.4, -0.6, -0.6]), [eR, hR] = ik(shR, handR, 4.8, 4.6, [-0.4, 0.6, -0.6]);
  const arm = heavy ? '#8d939b' : torso, armFar = hexMix(arm, '#000000', 0.25), hand = heavy ? '#6a6f77' : pal.skin, handFar = heavy ? '#4a4e55' : pal.skinFar;
  R.seg(shL, eL, 2, arm, armFar, 0.6); R.seg(eL, hL, 1.7, hand, handFar, 0.6);
  R.seg(shR, eR, 2, arm, armFar, 0.6); R.seg(eR, hR, 1.7, hand, handFar, 0.6);
  if (!archer) R.thin(hL, body([10.4, 0, 19.6 + headUp]), 0.5, '#3a2616', 0.4);
  drawHead(R, head, pal, { sex: 0, look: o.look }, 0.62);
  if (heavy) {
    // a flat-topped great helm with an eye slit; the paladin's has a gold crest and plume
    R.seg(v3.add(head, [-0.5, 0, -1.4]), v3.add(head, [-0.5, 0, 2.9]), 6.2, kit === 'paladin' ? '#d0d4da' : '#a4aab2', '#70757c', 0.63);
    R.seg(v3.add(head, [2.3, -1.9, 0.9]), v3.add(head, [2.3, 1.9, 0.9]), 0.55, '#1a1a1e', '#1a1a1e', 0.64, false);
    if (kit === 'paladin') {
      R.seg(v3.add(head, [-0.5, -2.8, 2.9]), v3.add(head, [-0.5, 2.8, 2.9]), 0.9, '#e2c05a', '#9a7a2a', 0.645, false);
      R.seg(v3.add(head, [-0.8, 0, 3.4]), v3.add(head, [-4.6, 0, 6.6]), 1.6, pal.teamLight, pal.team, 0.646);
    } else R.ball(v3.add(head, [-0.6, 0, 3.6]), 0.9, pal.team, pal.teamDark, 0.645);
  } else if (lancer) {
    // a pointed steel helm with a long horsehair plume in the house colour
    R.ball(v3.add(head, [-0.45, 0, 1.5]), 3.05, '#a4aab2', '#767c84', 0.63);
    R.seg(v3.add(head, [-0.45, 0, 3.6]), v3.add(head, [-0.5, 0, 6.0]), 1.2, '#b4bac2', '#7c828a', 0.635);
    R.seg(v3.add(head, [-0.6, 0, 5.8]), v3.add(head, [-4.4, 0, 2.6]), 1.3, pal.teamLight, pal.team, 0.64);
    R.seg(v3.add(head, [-0.3, -3.0, 0.4]), v3.add(head, [-0.3, 3.0, 0.4]), 1.0, '#c9a24a', '#8a6a2a', 0.636, false);
  } else if (kit === 'light' || archer) {
    // a leather cap with fur trim
    R.ball(v3.add(head, [-0.5, 0, 1.6]), 3.0, '#6a4a2a', '#4a321c', 0.63);
    R.seg(v3.add(head, [-0.3, -3.0, 0.8]), v3.add(head, [-0.3, 3.0, 0.8]), 1.3, '#a08060', '#7a5e40', 0.635, false);
    if (archer) R.seg(v3.add(head, [-1.4, 0, 3.6]), v3.add(head, [-4.2, 1.2, 5.4]), 0.7, pal.teamLight, pal.team, 0.64);
  } else {
    // an iron helmet with a nose guard
    R.ball(v3.add(head, [-0.45, 0, 1.5]), 3.05, '#a4aab2', '#767c84', 0.63);
    R.seg(v3.add(head, [-0.2, -2.9, 0.75]), v3.add(head, [-0.2, 2.9, 0.75]), 0.9, '#7c828a', '#5e636a', 0.635, false);
    R.seg(v3.add(head, [2.75, 0, 1.3]), v3.add(head, [3.05, 0, -0.2]), 0.7, '#80868e', '#80868e', 0.64);
  }
  if (archer) {
    // a quiver at the hip
    R.seg(body([-2.6, 2.6, 15.4]), body([-3.6, 3.0, 20.6]), 2.0, '#6a4424', '#4a2e18', 0.58);
    for (let q = 0; q < 3; q++) R.seg(body([-3.6, 2.6 + q * 0.4, 20.4]), body([-4.0, 2.6 + q * 0.5, 22.2]), 0.6, q === 1 ? '#c8382a' : '#efe6d2', '#a89e8a', 0.585, false);
  }
  if (fall < 0.6) {
    if (archer) drawTool(R, 'bow', hL, [0, 0, 1], { fwd: [1, 0, 0], pull: bowPull, nocked: !!bowPull, short: true });
    else drawTool(R, heavy || lancer ? 'lance' : 'spear', hR, sdir);
    if (lancer) {
      // a little pennant in the house colour below the lance head
      const d = v3.norm(sdir), at = (k) => v3.add(hR, v3.mul(d, k)), fl = [-1.6, 0.4, -0.6];
      R.poly([at(15.5), at(18.5), v3.add(at(17), v3.mul(fl, 2.6))], pal.team, pal.teamDark, 0.7, false);
    }
  }
  R.end(g);
}

/* ---------- siege engines: battering ram, catapult, trebuchet ---------- */
const SIEGE_ANIMS = { idle: 1, walk: 6, attack: 6, death: 6, pack: 6 };
/** A spoked wheel standing in the f-z plane at side r. */
function siegeWheel(R, f, r, z, rad, turn, bias) {
  const rim = [], hub = [f, r, z];
  for (let q = 0; q < 12; q++) { const a = (q / 12) * TAU; rim.push([f + Math.cos(a) * rad, r, z + Math.sin(a) * rad]); }
  R.poly(rim, '#5a3a20', '#3e2814', bias);
  const inner = rim.map((p) => [f + (p[0] - f) * 0.72, r + (r > 0 ? 0.15 : -0.15), z + (p[2] - z) * 0.72]);
  R.poly(inner, '#8a6440', '#6a4a2c', bias + 0.01, false);
  for (let q = 0; q < 3; q++) { const a = turn + (q / 3) * Math.PI; R.thin([f + Math.cos(a) * rad * 0.7, r + (r > 0 ? 0.2 : -0.2), z + Math.sin(a) * rad * 0.7], [f - Math.cos(a) * rad * 0.7, r + (r > 0 ? 0.2 : -0.2), z - Math.sin(a) * rad * 0.7], 0.7, '#4a301a', bias + 0.02); }
  R.ball([hub[0], hub[1] + (r > 0 ? 0.3 : -0.3), hub[2]], 0.8, '#7a8088', '#5a6068', bias + 0.03, false);
}
/** Siege engines are drawn larger than people: a ram or catapult is about a tile long, a trebuchet towers over a house. */
const SIEGE_SCALE = { batteringRam: 1.4, catapult: 1.4, trebuchet: 1.7 };
function drawSiege(g, ax, ay, o) {
  const SC = SIEGE_SCALE[o.type] || 1;
  g.save(); g.translate(ax, ay); g.scale(SC, SC);
  drawSiegeAt(g, o);
  g.restore();
}
function drawSiegeAt(g, o) {
  const R = Rig, pal = palette(o.color, 0, 0), n = SIEGE_ANIMS[o.anim] || 1, f = o.frame % Math.max(1, n);
  R.begin(0, 0, (o.dir * Math.PI) / 4);
  let fall = 0;
  if (o.anim === 'death') {
    fall = smoothstep(Math.min(1, f / 4)) * 0.9;
    const c = Math.cos(fall), s = Math.sin(fall);
    R.xf = (F, r, z) => [F, r * c + z * s, Math.max(0.3, -r * s + z * c)];
  }
  const wood = '#8a6440', woodFar = '#5e4228', dark = '#4a301a', iron = '#7a8088', ironFar = '#555b63';
  const turn = o.anim === 'walk' ? (f / 6) * Math.PI : 0;
  const beam = (a, b, w = 1.8, bias = 0) => R.seg(a, b, w, wood, woodFar, bias);
  if (o.type === 'batteringRam') {
    R.centre = R.P([0, 0, 8])[2];
    for (const fw of [-6.5, 6.5]) for (const s of [-1, 1]) siegeWheel(R, fw, s * 5.6, 3, 3, turn, s > 0 ? 0.1 : -0.1);
    for (const s of [-1, 1]) beam([-10, s * 4.6, 4.2], [10, s * 4.6, 4.2], 2.2);
    beam([-9, -4.6, 4.2], [-9, 4.6, 4.2], 1.8); beam([9, -4.6, 4.2], [9, 4.6, 4.2], 1.8);
    // the ram log, swinging on ropes under the roof
    const sw = o.anim === 'attack' ? [0, -1.6, -2.6, 2.8, 4.2, 1.4][f] : 0;
    R.seg([-11 + sw, 0, 8.4], [9.5 + sw, 0, 8.4], 3.2, '#7a5634', '#5a3e22', 0.05);
    R.poly([[9.5 + sw, -1.9, 10.4], [9.5 + sw, 1.9, 10.4], [9.5 + sw, 1.9, 6.4], [9.5 + sw, -1.9, 6.4]], iron, ironFar, 0.06);
    R.seg([9.5 + sw, 0, 8.4], [12.2 + sw, 0, 8.4], 2.6, iron, ironFar, 0.07);
    for (const rf of [-4, 4]) R.thin([rf + sw * 0.5, 0, 8.4], [rf, 0, 15], 0.5, '#c9b48a', 0.04);
    // a sloped roof of planks under wet hides, with the team colour painted along it
    for (const s of [-1, 1]) {
      R.poly([[-10.5, s * 5.6, 5.4], [10.5, s * 5.6, 5.4], [10.5, 0, 16.4], [-10.5, 0, 16.4]], s > 0 ? '#7a5a3a' : '#6a4a2e', '#4a321e', s > 0 ? 0.2 : -0.2);
      R.poly([[-10.5, s * 3.3, 11.2], [10.5, s * 3.3, 11.2], [10.5, s * 2.4, 13.2], [-10.5, s * 2.4, 13.2]], pal.team, pal.teamDark, s > 0 ? 0.21 : -0.19, false);
      for (const ff of [-7, -2, 3, 8]) R.thin([ff, s * 5.5, 5.6], [ff, s * 0.2, 16.2], 0.5, 'rgba(40,24,10,0.7)', s > 0 ? 0.22 : -0.18);
    }
    R.poly([[10.5, -5.6, 5.4], [10.5, 5.6, 5.4], [10.5, 0, 16.4]], '#6a4a2e', '#4a321e', 0.15);
    R.poly([[-10.5, -5.6, 5.4], [-10.5, 5.6, 5.4], [-10.5, 0, 16.4]], '#5e4228', '#4a321e', -0.15);
    R.seg([-10.6, 0, 16.6], [10.6, 0, 16.6], 1.2, dark, dark, 0.3);
  } else if (o.type === 'catapult') {
    R.centre = R.P([0, 0, 7])[2];
    for (const fw of [-6, 6]) for (const s of [-1, 1]) siegeWheel(R, fw, s * 5, 2.6, 2.6, turn, s > 0 ? 0.1 : -0.1);
    for (const s of [-1, 1]) beam([-9, s * 4, 3.8], [9, s * 4, 3.8], 2.2);
    beam([-8, -4, 3.8], [-8, 4, 3.8]); beam([8, -4, 3.8], [8, 4, 3.8]);
    // uprights and the padded crossbar the arm strikes
    for (const s of [-1, 1]) { beam([3, s * 4, 3.8], [5.2, s * 3.4, 15.4], 1.8, s * 0.05); beam([9, s * 4, 3.8], [5.2, s * 3.4, 15.4], 1.4, s * 0.05); }
    R.seg([5.2, -3.8, 15.4], [5.2, 3.8, 15.4], 2.4, '#6a4a2c', '#4a321e', 0.1);
    R.seg([4.6, -2.6, 15.6], [4.6, 2.6, 15.6], 2.0, pal.team, pal.teamDark, 0.12);
    // the twisted-rope skein the arm comes out of
    R.seg([-3, -4.2, 5.2], [-3, 4.2, 5.2], 3, '#b09a6a', '#86744c', 0.08);
    // the arm: lying back when cocked, swinging up to the crossbar when it throws
    const k = o.anim === 'attack' ? [0, 0.15, 0.7, 1, 1, 0.6][f] : o.loaded === false ? 1 : 0;
    const a = lerp(Math.PI * 0.94, Math.PI * 0.42, k), tip = [-3 + Math.cos(a) * 14, 0, 5.2 + Math.sin(a) * 14];
    beam([-3, 0, 5.2], tip, 2, 0.15);
    R.ball(tip, 2.0, '#6a4a2c', '#4a321e', 0.16);
    if (k < 0.6) R.ball(v3.add(tip, [0, 0, 1.2]), 1.5, '#9d9586', '#6e685e', 0.17);
    R.seg([-8.6, 0, 3.8], [-6, 0, 6], 1.2, dark, dark, 0.05);
  } else {
    // trebuchet: packed on its wagon, or set up with its tall frame and long arm
    const st = o.anim === 'pack' ? (o.packing ? 1 - f / 5 : f / 5) : o.packed ? 0 : 1;
    R.centre = R.P([0, 0, 10])[2];
    if (st < 0.5) {
      for (const fw of [-8, 0, 8]) for (const s of [-1, 1]) siegeWheel(R, fw, s * 4.8, 2.6, 2.6, turn, s > 0 ? 0.1 : -0.1);
      for (const s of [-1, 1]) beam([-12, s * 3.8, 3.8], [12, s * 3.8, 3.8], 2.2);
      for (const ff of [-11, 0, 11]) beam([ff, -3.8, 3.8], [ff, 3.8, 3.8]);
      // the frame timbers and the long arm lashed along the wagon
      const rise = st * 2 * 8;
      for (const s of [-1, 1]) beam([-10, s * 2.4, 5.8 + rise * 0.3], [10, s * 2.4, 5.8 + rise], 1.6, 0.05);
      R.seg([-14, 0, 7.8], [15, 0, 7.8 + rise * 0.6], 2.4, '#7a5634', '#5a3e22', 0.1);
      R.poly([[-9.5, -3.4, 5], [-4.5, -3.4, 5], [-4.5, 3.4, 5], [-9.5, 3.4, 5], [-9.5, -3.4, 5]].map((p) => p), '#6a4a2c', '#4a321e', 0.06);
      R.poly([[-9.5, 3.4, 5], [-4.5, 3.4, 5], [-4.5, 3.4, 9], [-9.5, 3.4, 9]], '#5e4228', '#4a321e', 0.12);
      R.poly([[-9.5, -3.4, 9], [-4.5, -3.4, 9], [-4.5, 3.4, 9], [-9.5, 3.4, 9]], '#7a5a3a', '#5a3e22', 0.13);
      R.thin([-12, 0, 8.4], [14, 0, 8.4 + rise * 0.6], 0.6, pal.team, 0.14);
    } else {
      const H = 10 + 22 * Math.min(1, (st - 0.5) * 2);
      // a broad base like a cross, with braces up to the axle
      for (const s of [-1, 1]) beam([-12, s * 5, 1.6], [12, s * 5, 1.6], 2.4);
      beam([0, -9, 1.6], [0, 9, 1.6], 2.4);
      for (const s of [-1, 1]) { beam([-8, s * 5, 1.6], [0, s * 4.2, H], 2, s * 0.05); beam([8, s * 5, 1.6], [0, s * 4.2, H], 2, s * 0.05); beam([0, s * 9, 1.6], [0, s * 4.2, H], 1.4, s * 0.05); }
      R.seg([0, -4.8, H], [0, 4.8, H], 1.6, iron, ironFar, 0.1);
      // the arm: short end with the counterweight box, long end with the sling
      const k = o.anim === 'attack' ? [0, 0.2, 0.65, 1, 0.9, 0.5][f] : 0;
      const a = lerp(-Math.PI * 0.82, Math.PI * 0.38, k) * Math.min(1, (st - 0.5) * 2) + (1 - Math.min(1, (st - 0.5) * 2)) * -Math.PI * 0.98;
      const long = 26, short = 8, piv = [0, 0, H];
      const end = [Math.cos(a) * long, 0, H + Math.sin(a) * long], back = [-Math.cos(a) * short, 0, H - Math.sin(a) * short];
      R.seg(back, end, 2.4, '#7a5634', '#5a3e22', 0.2);
      const cw = [back[0], 0, back[2] - 4];
      R.poly([[cw[0] - 3, -3.2, cw[2] - 3.6], [cw[0] + 3, -3.2, cw[2] - 3.6], [cw[0] + 3, -3.2, cw[2] + 3], [cw[0] - 3, -3.2, cw[2] + 3]], '#6a4a2c', '#4a321e', 0.25);
      R.poly([[cw[0] - 3, 3.2, cw[2] - 3.6], [cw[0] + 3, 3.2, cw[2] - 3.6], [cw[0] + 3, 3.2, cw[2] + 3], [cw[0] - 3, 3.2, cw[2] + 3]], '#5e4228', '#3e2814', 0.26);
      R.poly([[cw[0] - 3, -3.2, cw[2] + 3], [cw[0] + 3, -3.2, cw[2] + 3], [cw[0] + 3, 3.2, cw[2] + 3], [cw[0] - 3, 3.2, cw[2] + 3]], '#8a6440', '#5e4228', 0.27);
      R.thin(back, [cw[0], 0, cw[2] + 3], 0.7, dark, 0.26);
      const sling = k > 0.6 ? v3.add(end, [3, 0, 2]) : v3.add(end, [1.5, 0, -4.5]);
      R.thin(end, sling, 0.45, '#c9b48a', 0.21);
      if (k < 0.7) R.ball(sling, 1.8, '#9d9586', '#6e685e', 0.22);
      R.seg([0, -4.6, H + 1.4], [0, -4.6, H + 6], 0.6, dark, dark, 0.3);
      R.poly([[0, -4.6, H + 6], [4.2, -4.6, H + 5.2], [0, -4.6, H + 4.2]], pal.team, pal.teamDark, 0.31, false);
    }
  }
  R.end(g);
}

/* ---------- animals ---------- */
const ANIMAL_ANIMS = { idle: 6, walk: 8, attack: 6, death: 6, dead: 1 };
function drawAnimal(g, ax, ay, o) {
  const R = Rig, kind = o.type, n = ANIMAL_ANIMS[o.anim] || 6, t = (o.frame % n) / n, ph = t * TAU;
  R.begin(ax, ay, (o.dir * Math.PI) / 4);
  let fall = 0;
  if (o.anim === 'death' || o.anim === 'dead') {
    fall = o.anim === 'dead' ? 1.45 : smoothstep(Math.min(1, (o.frame % 6) / 4)) * 1.45;
    const c = Math.cos(fall), s = Math.sin(fall);
    R.xf = (f, r, z) => [f, r * c + z * s, Math.max(0.4, -r * s + z * c)];
  }
  const S = {
    sheep: { body: '#ece4d2', far: '#cbc2ae', leg: '#3b322a', head: '#3b322a', hipZ: 5.2, l: 2.7, bf: 2.4, br: 1.5, w: 8.6, bz: 7.4, len: 3.1 },
    deer: { body: '#9c6a3a', far: '#7a5028', leg: '#7a5028', head: '#8a5a30', hipZ: 9.6, l: 4.9, bf: 3.2, br: 1.3, w: 5.4, bz: 11.2, len: 3.7 },
    boar: { body: '#4a382a', far: '#36281c', leg: '#2e2218', head: '#4a382a', hipZ: 5.0, l: 2.6, bf: 2.6, br: 1.7, w: 7.6, bz: 7.6, len: 3.5 },
  }[kind];
  R.centre = R.P([0, 0, S.bz])[2];
  const moving = o.anim === 'walk', grazing = o.anim === 'idle' && kind !== 'boar' && Math.sin(ph) > -0.2;
  const lunge = o.anim === 'attack' ? [0, 0.4, 1.0, 0.7, 0.3, 0.1][o.frame % 6] * 1.8 : 0;
  const body = (p) => [p[0] + lunge, p[1], p[2] + (moving ? Math.abs(Math.sin(ph)) * 0.5 : 0)];
  const legs = [[S.bf, -S.br, 0], [S.bf, S.br, 0.5], [-S.bf, -S.br, 0.5], [-S.bf, S.br, 0]];
  for (const [lf, lr, off] of legs) {
    const top = body([lf, lr, S.hipZ]);
    let foot = [lf + lunge * 0.4, lr * 1.05, 0];
    if (moving) { const a = ph + off * TAU; foot = [lf + 1.6 * Math.sin(a) * (kind === 'deer' ? 1.5 : 1), lr, Math.max(0, Math.cos(a)) * 1.2]; }
    if (fall) foot = [lf * 1.1, lr + (lr > 0 ? 1 : -1) * 1.2, S.hipZ * 0.4];
    const [knee, h] = ik(top, foot, S.l, S.l, lf > 0 ? [-1, 0, 0] : [1, 0, 0]);
    R.seg(top, knee, kind === 'deer' ? 1.2 : 1.4, S.leg, S.leg);
    R.seg(knee, h, kind === 'deer' ? 1.0 : 1.2, S.leg, S.leg);
  }
  R.seg(body([-S.len, 0, S.bz]), body([S.len * 0.9, 0, S.bz + 0.4]), S.w, S.body, S.far);
  if (kind === 'sheep') {
    for (const [f, r, z] of [[-2, -1.6, 2.6], [0.4, 1.4, 2.8], [1.8, -1, 2.4], [-0.6, 0, 3.4], [-2.6, 1.6, 1.8]]) R.ball(body([f, r, S.bz + z]), 2.4, '#f6f0e2', '#d8cfbc', 0.2, false);
    const hz = grazing ? 2.6 : 7.2;
    R.seg(body([3.4, 0, 8.6]), body([5.6, 0, hz]), 2.8, S.head, S.head, 0.3);
    R.seg(body([4.2, -1.3, 8.9]), body([4, -2.4, 8.4]), 0.8, S.head, S.head, 0.25);
    R.seg(body([4.2, 1.3, 8.9]), body([4, 2.4, 8.4]), 0.8, S.head, S.head, 0.25);
    if (o.owned) R.seg(body([3.1, -1.7, 8.4]), body([3.1, 1.7, 8.4]), 1.3, o.team, o.team, 0.35, false);
  } else if (kind === 'deer') {
    R.seg(body([-3, 0, 9.9]), body([3, 0, 10.1]), 2.4, '#dcc6a2', '#bba684', 0.1, false);
    const nz = grazing ? 6.5 : 17.4, nf = grazing ? 6.4 : 5.6;
    R.seg(body([3.5, 0, 12.3]), body([nf, 0, nz]), 2.4, S.body, S.far, 0.2);
    R.seg(body([nf, 0, nz]), body([nf + 2.1, 0, nz - 1.3]), 2.0, S.head, S.head, 0.3);
    R.seg(body([nf - 0.2, -0.8, nz + 0.8]), body([nf - 0.8, -1.7, nz + 2.0]), 0.8, S.head, S.head, 0.25);
    R.seg(body([nf - 0.2, 0.8, nz + 0.8]), body([nf - 0.8, 1.7, nz + 2.0]), 0.8, S.head, S.head, 0.25);
    if (o.variant % 2 === 0) {
      for (const s of [-1, 1]) {
        const b = body([nf - 0.3, s * 0.6, nz + 1.2]), top = body([nf - 1.6, s * 2.0, nz + 5.4]);
        R.seg(b, top, 0.6, '#e2d2b0', '#c2b290', 0.28, false);
        R.seg(v3.lerp(b, top, 0.45), body([nf + 0.4, s * 1.5, nz + 4.2]), 0.5, '#e2d2b0', '#c2b290', 0.29, false);
        R.seg(v3.lerp(b, top, 0.8), body([nf - 0.4, s * 2.6, nz + 6.2]), 0.5, '#e2d2b0', '#c2b290', 0.29, false);
      }
    }
    R.ball(body([-S.len - 0.4, 0, S.bz + 0.8]), 0.9, '#f4eee0', '#d4cec0', -0.1, false);
  } else {
    R.seg(body([-3.2, 0, S.bz + 3.2]), body([2.8, 0, S.bz + 3.6]), 1.2, '#2a1e14', '#2a1e14', 0.15, false);
    const hd = o.anim === 'attack' ? -1.5 : 0;
    R.seg(body([3.2, 0, 7.8]), body([6.4, 0, 5.2 + hd]), 4.6, S.head, S.far, 0.3);
    R.ball(body([6.9, 0, 4.9 + hd]), 1.4, '#7a5a4a', '#5a4234', 0.35);
    R.seg(body([6.1, -1.2, 4.8 + hd]), body([6.5, -1.7, 6.2 + hd]), 0.7, '#f2ead6', '#d2cab6', 0.4, false);
    R.seg(body([6.1, 1.2, 4.8 + hd]), body([6.5, 1.7, 6.2 + hd]), 0.7, '#f2ead6', '#d2cab6', 0.4, false);
    R.seg(body([4.2, -1.4, 9.4]), body([3.8, -2.1, 10.8]), 0.9, S.head, S.head, 0.25);
    R.seg(body([4.2, 1.4, 9.4]), body([3.8, 2.1, 10.8]), 0.9, S.head, S.head, 0.25);
  }
  R.end(g);
}

/* ---------- ships: fishing boat, war galley, transport ship ---------- */
/* Drawn with the same 3D rig as people: f runs from stern to bow, r across the beam, z up from the
   waterline. The hull side away from the viewer goes first, then the deck and what stands on it,
   then the near side, so a gunwale hides the feet of those on board. A sinking ship rolls over and
   settles into the water: points below the surface are pressed flat onto it. */
const SHIP_ANIMS = { idle: 2, walk: 4, work: 4, attack: 5, death: 6 };
/** Ships are drawn larger than their rig units: a galley is about a tile and a half long. */
const SHIP_SCALE = { fishingBoat: 1.25, warGalley: 1.35, transportShip: 1.35 };
const SHIP_SHAPES = {
  fishingBoat: { L: 16, W: 6.2, H: 4.6, sheer: 2.2, stern: 0.62, mast: 3, mastH: 27, sailW: 9, wood: '#9a7046', far: '#6a4a2c' },
  warGalley: { L: 27, W: 7.4, H: 5.4, sheer: 3.4, stern: 0.5, mast: 2, mastH: 44, sailW: 15, wood: '#7a5032', far: '#52341e' },
  transportShip: { L: 25, W: 9.6, H: 7, sheer: 3, stern: 0.78, mast: 0, mastH: 40, sailW: 16, wood: '#8c6640', far: '#5e4228' },
};
/** Half the beam at f along the hull: full amidships, closing to a point at the bow and a flat stern. */
function hullHalf(S, f) {
  const t = f / S.L;
  if (t >= 0) return S.W * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.2)));
  return S.W * (1 - (1 - S.stern) * Math.pow(-t, 2.4));
}
function drawShip(g, ax, ay, o) {
  const SC = SHIP_SCALE[o.type] || 1;
  g.save(); g.translate(ax, ay); g.scale(SC, SC);
  drawShipAt(g, o);
  g.restore();
}
function drawShipAt(g, o) {
  const R = Rig, S = SHIP_SHAPES[o.type], pal = palette(o.color, 0, 0), n = SHIP_ANIMS[o.anim] || 1, f0 = o.frame % Math.max(1, n);
  R.begin(0, 0, (o.dir * Math.PI) / 4);
  let roll = o.anim === 'walk' ? Math.sin((f0 / 4) * TAU) * 0.03 : o.anim === 'idle' ? (f0 ? 0.025 : -0.025) : 0, sink = 0, pitch = 0;
  if (o.anim === 'death') { const t = (f0 + 1) / 6; roll = smoothstep(t) * 0.75; sink = t * t * 14; pitch = t * 0.18; }
  const cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch);
  R.xf = (F, r, z) => {
    let r2 = r * cr - z * sr, z2 = r * sr + z * cr;
    const F2 = F * cp - z2 * sp; z2 = F * sp + z2 * cp;
    return [F2, r2, Math.max(0, z2 - sink)];
  };
  const L = S.L, H = S.H, steps = 9;
  const top = (f, s) => [f, s * hullHalf(S, f), H + S.sheer * Math.pow(Math.abs(f) / L, 2)];
  const low = (f, s) => [f * 0.93, s * hullHalf(S, f) * 0.74, 0];
  const fs = []; for (let q = 0; q <= steps; q++) fs.push(-L + (2 * L * q) / steps);
  const nearSide = R.facing([0, 1, 0]) > 0 ? 1 : -1;
  const sternFaces = R.facing([-1, 0, 0]) > 0;
  const wood = S.wood, far = S.far, dark = '#3a2414';
  // the hull sides: the far one first, the near one last of the hull
  for (const s of [-nearSide, nearSide]) {
    const near = s === nearSide, b = near ? 900 : -900;
    for (let q = 0; q < steps; q++) {
      const a = fs[q], c = fs[q + 1];
      R.poly([low(a, s), low(c, s), top(c, s), top(a, s)], near ? wood : far, far, b + q * 0.01);
    }
    if (near) {
      // planking lines, a coloured band under the rail, and the rail itself
      for (const k of [0.35, 0.68]) for (let q = 0; q < steps; q++) {
        const a = fs[q], c = fs[q + 1], pa = v3.lerp(low(a, s), top(a, s), k), pc = v3.lerp(low(c, s), top(c, s), k);
        R.thin(pa, pc, 0.45, 'rgba(40,24,10,0.55)', 905);
      }
      for (let q = 0; q < steps; q++) {
        const a = fs[q], c = fs[q + 1];
        R.poly([v3.lerp(low(a, s), top(a, s), 0.8), v3.lerp(low(c, s), top(c, s), 0.8), top(c, s), top(a, s)], pal.team, pal.teamDark, 906, false);
        R.seg(top(a, s), top(c, s), 1.1, dark, dark, 907, false);
      }
    }
  }
  // the stern board, and a deck of planks between the rails
  const st = [top(-L, -1), top(-L, 1), low(-L, 1), low(-L, -1)];
  R.poly(st, sternFaces ? '#6a4a2c' : far, far, sternFaces ? 899 : -899);
  const deck = [];
  for (const f of fs) deck.push([f, -hullHalf(S, f) * 0.92, H - 0.8]);
  for (let q = fs.length - 1; q >= 0; q--) deck.push([fs[q], hullHalf(S, fs[q]) * 0.92, H - 0.8]);
  R.poly(deck, '#b08a5c', '#957248', -800, false);
  for (let k = -2; k <= 2; k++) R.thin([-L * 0.95, k * S.W * 0.3, H - 0.7], [L * 0.8, k * S.W * 0.3 * 0.6, H - 0.7], 0.35, 'rgba(70,46,24,0.45)', -799);
  const onDeck = (f, r, z = 0) => [f, r, H - 0.8 + z];
  // people on board: a body and a head, in the team's colour
  const sailor = (f, r, hat, lean = 0, bias = 0) => {
    R.seg(onDeck(f, r, 0.5), onDeck(f + lean, r, 7), 3.2, pal.team, pal.teamDark, bias);
    R.ball(onDeck(f + lean * 1.2, r, 9), 1.8, '#d9a77a', '#b4875e', bias + 0.1);
    if (hat) R.ball(onDeck(f + lean * 1.2, r, 10.3), hat, '#8a8e96', '#666a72', bias + 0.2);
  };
  // the mast, yard and sail
  const mast = S.mast, mH = S.mastH;
  const furled = o.anim === 'death' && f0 >= 3;
  R.seg(onDeck(mast, 0, 0), onDeck(mast, 0, mH), 1.8, '#5a3a20', '#4a2e18', 0);
  if (o.type === 'fishingBoat') {
    // a single slanting sail
    const bow = [mast + 1, 0, H + mH * 0.95], foot1 = [mast - 0.5, 0, H + 4], foot2 = [mast - S.sailW * 0.8, S.sailW * 0.55, H + 5.5];
    if (!furled) R.poly([bow, foot1, foot2], '#efe2c2', '#c9bb98', 0.4);
    R.thin(bow, foot2, 0.8, '#5a3a20', 0.45);
    if (!furled) R.poly([v3.lerp(bow, foot2, 0.45), v3.lerp(foot1, foot2, 0.5), foot2, v3.lerp(bow, foot2, 0.75)], pal.team, pal.teamDark, 0.42, false);
    const haul = o.anim === 'work' ? [0, 1.5, 2.5, 1][f0] : 0;
    sailor(-9, 0.5, 0, o.anim === 'work' ? 1 + haul * 0.4 : 0, 0.2);
    sailor(8, -0.5, 0, 0, 0.2);
    if (o.anim === 'work') {
      // the net goes over the side and comes back up full
      const sd = nearSide, hand = onDeck(-7 + haul, sd * 1.4, 6), out = [-4 + haul * 0.5, sd * (S.W + 6 - haul), 0.2];
      R.thin(hand, out, 0.55, '#d8cfb6', 905);
      R.thin(onDeck(2, sd * S.W * 0.8, 4), [3, sd * (S.W + 5 - haul * 0.6), 0.2], 0.55, '#d8cfb6', 905);
      R.poly([out, [3, sd * (S.W + 5 - haul * 0.6), 0.2], [2, sd * (S.W + 7.5 - haul), 0.1], [-3, sd * (S.W + 8 - haul), 0.1]], 'rgba(220,212,186,0.55)', 'rgba(220,212,186,0.55)', 904, false);
    } else {
      // a coiled net and a basket of fish on deck
      R.ball(onDeck(-3, -1.5, 1), 2, '#c8bd9e', '#a89d7e', 0.1);
      R.ball(onDeck(-1.5, 2, 1), 1.6, '#8a6440', '#6a4a2c', 0.1);
    }
  } else {
    // a square sail on a yard, in the team's colours
    const yz = H + mH * 0.9, hw = S.sailW / 2, bulge = o.anim === 'walk' ? 2.2 : 1.2, ca = Math.cos(0.5), sa = Math.sin(0.5);
    // the yard is braced round at an angle, so the sail shows from every side
    const sp = (b, r, z) => [mast + b + r * sa, r * ca, z];
    R.seg(sp(0, -hw - 1, yz), sp(0, hw + 1, yz), 1.4, '#5a3a20', '#4a2e18', 0.3);
    if (!furled) {
      const lowZ = H + mH * 0.32, rows = 4;
      for (let q = 0; q < rows; q++) {
        const z1 = yz - ((yz - lowZ) * q) / rows, z2 = yz - ((yz - lowZ) * (q + 1)) / rows, b1 = bulge * Math.sin(((q + 0.5) / rows) * Math.PI);
        const stripe = o.type === 'warGalley' ? q === 1 || q === 2 : q % 2 === 0;
        R.poly([sp(b1, -hw, z1), sp(b1, hw, z1), sp(b1, hw, z2), sp(b1, -hw, z2)], stripe ? pal.team : '#efe2c2', stripe ? pal.teamDark : '#c9bb98', 0.35 + q * 0.001, false);
      }
      if (o.type === 'warGalley') R.ball(sp(bulge + 0.2, 0, (yz + lowZ) / 2), 2.6, '#f4d77a', '#c8aa52', 0.4, false);
    }
    R.thin([mast, 0, H + mH + 0.5], [L * 0.95, 0, H + S.sheer + 1], 0.45, '#4a3420', 0.2);
    R.thin([mast, 0, H + mH + 0.5], [-L * 0.95, 0, H + S.sheer + 1], 0.45, '#4a3420', 0.2);
    // a pennant at the masthead
    const fl = o.anim === 'walk' ? 1.5 : 0.6;
    R.poly([[mast, 0, H + mH + 1], [mast - 6, fl, H + mH], [mast, 0, H + mH - 2]], pal.team, pal.teamDark, 0.5, false);
  }
  if (o.type === 'warGalley') {
    // a bronze ram at the bow, a raised fighting deck at the stern, shields along the rails, oars
    R.seg([L * 0.92, 0, 1.2], [L + 5, 0, 0.6], 2.4, '#b48a44', '#8a6830', 950);
    R.poly([onDeck(-L * 0.95, -S.W * 0.55, 0), onDeck(-L * 0.6, -S.W * 0.8, 0), onDeck(-L * 0.6, S.W * 0.8, 0), onDeck(-L * 0.95, S.W * 0.55, 0)].map((p) => [p[0], p[1], p[2] + 3.2]), '#8a6440', '#6a4a2c', -700, false);
    const row = o.anim === 'walk' ? Math.sin((f0 / 4) * TAU) : 0;
    for (const s of [-nearSide, nearSide]) {
      const near = s === nearSide;
      for (let k = 0; k < 6; k++) {
        const f = -L * 0.55 + k * (L * 0.24), w = hullHalf(S, f);
        const pin = [f, s * w, H + 0.4], blade = [f + row * 4.5, s * (w + 11), row > 0 ? 1.2 : -0.2];
        R.thin(pin, blade, 0.9, '#c8a878', near ? 960 : -950);
        R.seg(v3.lerp(pin, blade, 0.85), blade, 1.8, '#a8865a', '#a8865a', near ? 961 : -949, false);
        if (k < 5) R.ball([f + L * 0.12, s * hullHalf(S, f + L * 0.12) * 1.02, H + 1.4], 1.9, k % 2 ? pal.team : pal.teamLight, pal.teamDark, near ? 962 : -948, near);
      }
    }
    const draw = o.anim === 'attack' ? [0, 0.8, 1.4, 0.4, 0][f0] : 0;
    sailor(-L * 0.8, 0, 1.5, -0.3, 0.2);
    sailor(L * 0.55, -1.2, 1.5, draw, 0.2);
    if (o.anim === 'attack' && f0 < 4) R.thin(onDeck(L * 0.55 + 2, -2.6, 9), onDeck(L * 0.55 + 4.4, -0.2, 6.5), 0.7, '#5a3a20', 0.3);
  } else if (o.type === 'transportShip') {
    // a raised castle at the stern and those on board
    R.poly([[-L * 0.98, -S.W * 0.6, H + 5], [-L * 0.62, -S.W * 0.86, H + 5], [-L * 0.62, S.W * 0.86, H + 5], [-L * 0.98, S.W * 0.6, H + 5]], '#8a6440', '#6a4a2c', -700, false);
    for (const s of [-1, 1]) R.poly([[-L * 0.98, s * S.W * 0.6, H], [-L * 0.62, s * S.W * 0.86, H], [-L * 0.62, s * S.W * 0.86, H + 5], [-L * 0.98, s * S.W * 0.6, H + 5]], s === nearSide ? '#7a5634' : '#5a3e22', '#5a3e22', s === nearSide ? 908 : -890);
    sailor(-L * 0.8, 0, 0, 0, 0.2);
    const load = o.load || 0;
    if (!load) {
      for (const [f, r] of [[6, -2.5], [9, 1.8], [-2, 3]]) { R.seg(onDeck(f, r, 0.2), onDeck(f, r, 3.6), 3.4, '#8a6440', '#6a4a2c', 0.1); R.thin(onDeck(f - 1.6, r, 1.8), onDeck(f + 1.6, r, 1.8), 0.4, dark, 0.15); }
    } else {
      for (let k = 0; k < load; k++) {
        const f = 13 - (k % 4) * 5.4 + (((k / 4) | 0) % 2) * 1.5, r = (((k / 4) | 0) - 1) * 3.4 + (k % 2 ? 0.6 : -0.6);
        R.seg(onDeck(f, r, 0.5), onDeck(f, r, 5.6), 2.8, k % 3 ? pal.team : pal.teamDark, pal.teamDark, 0.15);
        R.ball(onDeck(f, r, 7.2), 1.6, '#d9a77a', '#b4875e', 0.2);
        if (k % 2 === 0) R.ball(onDeck(f, r, 8.2), 1.5, '#8a8e96', '#666a72', 0.25);
      }
    }
  }
  R.end(g);
}

/* ---------- frame lookup ---------- */
const UnitArt = {
  clock: 0,
  init() {
    if (this.human) { this.human.clear(); this.horse.clear(); this.beast.clear(); this.sil.clear(); this.siege.clear(); this.ship.clear(); }
    this.human = new SpriteAtlas(48, 48, 24, 41, 9);
    this.horse = new SpriteAtlas(64, 60, 32, 50, 4);
    this.siege = new SpriteAtlas(130, 128, 65, 100, 4);
    this.ship = new SpriteAtlas(128, 118, 64, 88, 5);
    this.beast = new SpriteAtlas(44, 40, 22, 32, 3);
    this.sil = new SpriteAtlas(60, 56, 30, 47, 2);
    this.shadow = makeShadowBlob(10, 4.2, 0.36, 3);
    this.stumps = [0, 1, 2].map((sp) => ({ felled: makeStump(sp, true), bare: makeStump(sp, false) }));
  },
  colorOf(world, u) { return u.owner >= 0 ? world.players[u.owner].color.id : 'gaia'; },
  /** The sprite frame for a unit right now. */
  frame(world, u) {
    const anim = u.anim, col = this.colorOf(world, u);
    if (u.animal) {
      const a = u.carcass ? 'dead' : anim === 'work' ? 'idle' : anim;
      const n = ANIMAL_ANIMS[a] || 6, fps = a === 'walk' ? 4 + u.speedNow * 6 : a === 'idle' ? 2 : 6;
      const f = a === 'dead' ? 0 : a === 'death' ? Math.min(n - 1, Math.floor(u.at * 5)) : Math.floor(u.at * fps) % n;
      const owned = u.type === 'sheep' && u.owner >= 0;
      const key = `${u.type}|${owned ? col : ''}|${u.variant % 2}|${a}|${u.dir}|${f}`;
      return this.keep(u, this.beast.get(key, (g, ax, ay) => drawAnimal(g, ax, ay, { type: u.type, anim: a, frame: f, dir: u.dir, variant: u.variant, owned, team: owned ? world.players[u.owner].color.main : '' }), this.clock, this.last(u, key)));
    }
    const def = CONFIG.units[u.type];
    if (def && def.naval) {
      const a = anim === 'death' || anim === 'walk' || anim === 'attack' ? anim : anim === 'fish' ? 'work' : 'idle';
      const n = SHIP_ANIMS[a], fps = a === 'walk' ? 4 : a === 'idle' ? 0.8 : a === 'work' ? 2.5 : a === 'attack' ? 8 : 6 / CONFIG.naval.sinkSeconds;
      const f = a === 'death' || a === 'attack' ? Math.min(n - 1, Math.floor(u.at * fps)) : Math.floor(u.at * fps) % n;
      const load = u.cargo ? u.cargo.length : 0;
      const key = `b|${u.type}|${col}|${load}|${a}|${u.dir}|${f}`;
      return this.keep(u, this.ship.get(key, (g, ax, ay) => drawShip(g, ax, ay, { type: u.type, color: col, anim: a, frame: f, dir: u.dir, load }), this.clock, this.last(u, key)));
    }
    if (def && def.siege) {
      const a = anim === 'attack' || anim === 'death' || anim === 'walk' || anim === 'pack' ? anim : 'idle';
      const n = SIEGE_ANIMS[a], fps = a === 'walk' ? 8 : a === 'attack' ? 8 : a === 'pack' ? 6 / (def.packSeconds || 1) * 0.9 : 5;
      const f = a === 'death' ? (u.corpse > 0 ? n - 1 : Math.min(n - 1, Math.floor(u.at * fps))) : a === 'attack' || a === 'pack' ? Math.min(n - 1, Math.floor(u.at * fps)) : Math.floor(u.at * fps) % n;
      const packed = u.packed !== false, packing = a === 'pack' && !packed, loaded = !(a === 'idle' && u.cool > 0.5 && u.state === 'strike');
      const key = `g|${u.type}|${col}|${packed ? 1 : 0}${packing ? 1 : 0}${loaded ? 1 : 0}|${a}|${u.dir}|${f}`;
      return this.keep(u, this.siege.get(key, (g, ax, ay) => drawSiege(g, ax, ay, { type: u.type, color: col, anim: a, frame: f, dir: u.dir, packed, packing, loaded }), this.clock, this.last(u, key)));
    }
    if (def && def.cavalry) {
      const a = anim === 'attack' || anim === 'death' || anim === 'walk' ? anim : 'idle';
      const n = HORSE_ANIMS[a], fps = a === 'walk' ? 12 : a === 'idle' ? 2 : a === 'attack' ? (u.type === 'horseArcher' ? 10 : 6) : 5;
      const f = a === 'death' ? (u.corpse > 0 ? n - 1 : Math.min(n - 1, Math.floor(u.at * fps))) : a === 'attack' && u.type === 'horseArcher' ? Math.min(n - 1, Math.floor(u.at * fps)) : Math.floor(u.at * fps) % n;
      const kit = RIDER_KITS[u.type] || 'scout';
      const key = `s|${kit}|${col}|${u.look % 4}|${a}|${u.dir}|${f}`;
      return this.keep(u, this.horse.get(key, (g, ax, ay) => drawRider(g, ax, ay, { color: col, look: u.look % 4, anim: a, frame: f, dir: u.dir, kit }), this.clock, this.last(u, key)));
    }
    const a = HUMAN_ANIMS[anim] ? anim : 'idle', n = HUMAN_ANIMS[a];
    const fps = a === 'walk' ? 11 : a === 'idle' ? 2 : a === 'fish' ? 3 : a === 'forage' || a === 'harvest' ? 6 : a === 'till' ? 7 : a === 'throw' || a === 'attack' ? 10 : a === 'death' ? 5 : 8;
    const f = a === 'death' ? (u.corpse > 0 ? n - 1 : Math.min(n - 1, Math.floor(u.at * fps))) : a === 'attack' ? Math.min(n - 1, Math.floor(u.at * fps)) : Math.floor(u.at * fps) % n;
    const kit = KITS[u.type] || '';
    const carry = !kit && (a === 'walk' || a === 'idle') ? u.carryLook() : '';
    const tool = kit ? `k${kit}` : carry ? '' : a === 'walk' || a === 'idle' ? u.toolLook() : '';
    const sex = kit ? 0 : u.sex;
    const key = `h|${col}|${sex}${u.look % 4}|${a}|${tool}|${carry}|${u.dir}|${f}`;
    return this.keep(u, this.human.get(key, (g, ax, ay) => drawHuman(g, ax, ay, { color: col, sex, look: u.look % 4, anim: a, frame: f, dir: u.dir, tool: kit ? '' : tool, carry, kit }), this.clock, this.last(u, key)));
  },
  /** The frame this unit showed last, if it is still in the sheet and is the same pose apart from the animation step.
      Shown for a moment when too many new frames are needed at once, so a big crowd never stalls the game. */
  last(u, key) {
    const c = u.cell;
    if (!c || c.key !== u.cellKey) return null;
    const a = u.cellKey, cut = a.lastIndexOf('|');
    return cut > 0 && key.length > cut && key.slice(0, cut) === a.slice(0, cut) ? c : null;
  },
  keep(u, cell) { if (cell.key !== null) { u.cell = cell; u.cellKey = cell.key; } return cell; },
  /** Called once per screen refresh: how many new frames each sheet may draw. */
  refresh() { this.human.budget = 10; this.horse.budget = 6; this.beast.budget = 6; this.sil.budget = 4; this.siege.budget = 4; this.ship.budget = 4; },
  unlimited() { this.human.budget = this.horse.budget = this.beast.budget = this.sil.budget = this.siege.budget = this.ship.budget = Infinity; },
  atlasOf(u) { const d = CONFIG.units[u.type]; return u.animal ? this.beast : d && d.naval ? this.ship : d && d.siege ? this.siege : d && d.cavalry ? this.horse : this.human; },
  /** A flat team-coloured copy of a frame, shown when the unit is behind a building. */
  silhouette(cell, atlas, color) {
    const key = `${cell.key}|${color}`, sil = this.sil;
    return sil.get(key, (g, ax, ay) => {
      g.drawImage(cell.c, cell.x, cell.y, cell.w, cell.h, ax - atlas.ax, ay - atlas.ay, cell.w / SS, cell.h / SS);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = color; g.fillRect(0, 0, sil.cw / SS, sil.ch / SS);
    }, this.clock);
  },
  /** A large, sharp picture of a unit for the info panel, drawn straight from its skeleton. */
  portrait(g, u, world, W, H) {
    const col = this.colorOf(world, u);
    g.save();
    if (u.animal) {
      const k = (W / 30) * (u.type === 'deer' ? 0.82 : 1);
      g.setTransform(k, 0, 0, k, 0, 0);
      const owned = u.type === 'sheep' && u.owner >= 0 && !u.carcass;
      drawAnimal(g, W / k / 2 - 1, H / k * 0.72, { type: u.type, anim: u.carcass ? 'dead' : 'idle', frame: 1, dir: 1, variant: u.variant, owned, team: owned ? world.players[u.owner].color.main : '' });
    } else if (CONFIG.units[u.type] && CONFIG.units[u.type].naval) {
      const k = W / (u.type === 'fishingBoat' ? 56 : 88);
      g.setTransform(k, 0, 0, k, 0, 0);
      drawShip(g, W / k / 2, H / k * 0.74, { type: u.type, color: col, anim: 'idle', frame: 0, dir: 1, load: u.cargo ? u.cargo.length : 0 });
    } else if (CONFIG.units[u.type] && CONFIG.units[u.type].siege) {
      const k = W / (u.type === 'trebuchet' && u.packed === false ? 62 : 52) / SIEGE_SCALE[u.type];
      g.setTransform(k, 0, 0, k, 0, 0);
      drawSiege(g, W / k / 2, H / k * (u.type === 'trebuchet' && u.packed === false ? 0.92 : 0.8), { type: u.type, color: col, anim: 'idle', frame: 0, dir: 2, packed: u.packed !== false, loaded: true });
    } else if (CONFIG.units[u.type] && CONFIG.units[u.type].cavalry) {
      const k = W / 44;
      g.setTransform(k, 0, 0, k, 0, 0);
      drawRider(g, W / k / 2, H / k * 0.9, { color: col, look: u.look % 4, anim: 'idle', frame: 0, dir: 2, kit: RIDER_KITS[u.type] || 'scout' });
    } else {
      const k = H / 40;
      g.setTransform(k, 0, 0, k, 0, 0);
      const kit = KITS[u.type] || '';
      drawHuman(g, W / k / 2, H / k * 0.92, { color: col, sex: kit ? 0 : u.sex, look: u.look % 4, anim: 'idle', frame: 0, dir: 1, tool: kit ? '' : u.toolLook(), carry: kit ? '' : u.carryLook(), kit });
    }
    g.restore();
  },
  /** Draws common frames ahead of time so the first seconds of play don't stutter. */
  prewarm(world) {
    for (const u of world.units) {
      if (u.owner !== 0 && !u.animal) continue;
      const keep = { anim: u.anim, dir: u.dir, at: u.at };
      for (const anim of u.animal ? ['idle'] : ['idle', 'walk']) {
        for (let d = 0; d < 8; d++) {
          u.anim = anim; u.dir = d;
          for (let f = 0; f < 8; f++) { u.at = f / 10.9 + 0.001; this.frame(world, u); }
        }
      }
      Object.assign(u, keep);
    }
  },
};

/** A felled tree: stump with the trunk lying beside it. */
function makeStump(species, withTrunk) {
  const S = SS, c = mkCanvas(56 * S, 36 * S), g = c.getContext('2d');
  const ax = 22 * S, ay = 24 * S;
  const bark = species === SPECIES.BIRCH ? ['#efe9dc', '#a8a296'] : ['#7a5634', '#4a321e'];
  if (!withTrunk) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(ax + 2 * S, ay, 8 * S, 3.4 * S, 0, 0, TAU); g.fill(); }
  else { g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(ax + 14 * S, ay + 2 * S, 20 * S, 5 * S, -0.15, 0, TAU); g.fill(); }
  // fallen trunk
  if (withTrunk) {
  g.save(); g.translate(ax + 4 * S, ay - 2 * S); g.rotate(0.38);
  const gr = g.createLinearGradient(0, -3 * S, 0, 3 * S); gr.addColorStop(0, bark[0]); gr.addColorStop(1, bark[1]);
  g.fillStyle = '#2a1a0c'; g.fillRect(-1 * S, -3.6 * S, 28 * S, 7.2 * S);
  g.fillStyle = gr; g.fillRect(0, -3 * S, 27 * S, 6 * S);
  if (species === SPECIES.BIRCH) { g.fillStyle = '#2a2622'; for (let q = 0; q < 6; q++) g.fillRect((3 + q * 4) * S, (-1 + (q % 2) * 2) * S, 1.6 * S, 0.8 * S); }
  g.fillStyle = species === SPECIES.PINE ? '#2e5636' : '#4f7c2c';
  for (let q = 0; q < 5; q++) { g.beginPath(); g.arc((25 + (q % 3) * 3) * S, (-3 + q * 1.6) * S, (3 + (q % 2)) * S, 0, TAU); g.fill(); }
  g.fillStyle = '#d9b47c'; g.beginPath(); g.ellipse(0, 0, 1.6 * S, 3 * S, 0, 0, TAU); g.fill();
  g.strokeStyle = '#a7804e'; g.lineWidth = 0.6 * S; g.beginPath(); g.ellipse(0, 0, 0.8 * S, 1.6 * S, 0, 0, TAU); g.stroke();
  g.restore();
  }
  // stump
  g.fillStyle = '#2a1a0c'; g.beginPath(); g.ellipse(ax, ay - 1 * S, 5.4 * S, 3 * S, 0, 0, TAU); g.fill();
  const sg = g.createLinearGradient(ax - 5 * S, 0, ax + 5 * S, 0); sg.addColorStop(0, bark[0]); sg.addColorStop(1, bark[1]);
  g.fillStyle = sg; g.fillRect(ax - 4.6 * S, ay - 6 * S, 9.2 * S, 5 * S);
  g.beginPath(); g.ellipse(ax, ay - 1 * S, 4.6 * S, 2.4 * S, 0, 0, Math.PI); g.fill();
  g.fillStyle = '#e0bd86'; g.beginPath(); g.ellipse(ax, ay - 6 * S, 4.6 * S, 2.4 * S, 0, 0, TAU); g.fill();
  g.strokeStyle = '#a7804e'; g.lineWidth = 0.6 * S;
  for (const r of [1.2, 2.4, 3.6]) { g.beginPath(); g.ellipse(ax, ay - 6 * S, r * S, r * 0.52 * S, 0, 0, TAU); g.stroke(); }
  return sprite(c, ax, ay, S, { hit: withTrunk ? [-9, -12, 26, 8] : [-7, -9, 7, 3] });
}
