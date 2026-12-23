/* ======================== RENDERER · BUILDING ART ======================== */
/* Hearth Age buildings in timber, plaster, thatch and stone, drawn once per team
   colour from simple 3D shapes. Also the stages a building goes through while it
   is put up (foundation, scaffolding), the rubble it leaves, and farm crops. */

/** A canvas for a building with a w x h footprint; P(x, y, z) projects footprint tiles and height in pixels. */
function bCanvas(w, h, top, seed) {
  const S = SS, right = 62, left = 18, bottom = 14;
  const W = (w + h) * 32 + left + right, H = top + (w + h) * 16 + bottom;
  const ox = (h * 32 + left) * S, oy = top * S;
  const c = mkCanvas(W * S, H * S), g = c.getContext('2d');
  const P = (x, y, z) => [ox + (x - y) * 32 * S, oy + (x + y) * 16 * S - z * S];
  g.lineJoin = 'round';
  return { c, g, P, S, w, h, rng: new RNG(seed), A: P(w / 2, h / 2, 0), banners: [] };
}
/** Tap outline (from 3D points) and the finished sprite. */
function bFinish(B, pts3, extra) {
  const { P, A, S } = B;
  const pts = pts3.map(([x, y, z]) => { const p = P(x, y, z); return [(p[0] - A[0]) / S, (p[1] - A[1]) / S]; });
  const hitPoly = convexHull(pts);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of hitPoly) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  return sprite(B.c, A[0], A[1], S, Object.assign({ hitPoly, hit: [x0, y0, x1, y1], banners: B.banners }, extra || {}));
}
/** A soft shadow thrown to the lower right by boxes [x0, y0, x1, y1, height] and loose points [x, y, z]. */
function bShadow(B, boxes, points = [], alpha = 0.42) {
  const { g, P, S } = B, pts = [];
  const lift = (x, y, z) => [x + z * 0.0115, y - z * 0.0035];
  for (const [x0, y0, x1, y1, z] of boxes) for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { pts.push(P(x, y, 0)); const q = lift(x, y, z); pts.push(P(q[0], q[1], 0)); }
  for (const [x, y, z] of points) { const q = lift(x, y, z); pts.push(P(q[0], q[1], 0)); }
  const hull = convexHull(pts);
  softShadow(g, () => polyPath(g, hull), `rgba(0,0,0,${alpha})`, 9 * S);
}
/** A stone face with four free corners (bottom-left, bottom-right, top-left, top-right). */
function stoneQuad(g, P, a, b, c, d, f, rng, base = '#a39a89') {
  const L = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const F = (s, t) => { const lo = L(a, b, s), hi = L(c, d, s), m = L(lo, hi, t); return P(m[0], m[1], m[2]); };
  const pts = [F(0, 0), F(1, 0), F(1, 1), F(0, 1)];
  g.fillStyle = shade(base, f); polyPath(g, pts); g.fill();
  g.save(); polyPath(g, pts); g.clip();
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.6, rows = Math.max(2, Math.round(Math.abs(c[2] - a[2]) / 5));
  for (let r = 0; r < rows; r++) {
    const t0 = r / rows, t1 = (r + 1) / rows, n = Math.max(2, Math.round(len * 2.2)), off = (r % 2) * 0.5;
    for (let q = -1; q < n; q++) {
      const s0 = (q + off) / n, s1 = (q + off + 1) / n;
      g.fillStyle = shade(base, f * (0.86 + rng.next() * 0.22));
      polyPath(g, [F(s0 + 0.01, t0 + 0.06), F(s1 - 0.01, t0 + 0.06), F(s1 - 0.01, t1 - 0.04), F(s0 + 0.01, t1 - 0.04)]); g.fill();
    }
  }
  g.restore();
}
/** A low stone plinth: the top and the two faces you can see. */
function stoneBox(B, x0, y0, x1, y1, z0, z1, f = 1) {
  const { g, P, rng } = B;
  polyPath(g, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)]); g.fillStyle = shade(BSTYLE.age >= 4 ? '#cbbd9e' : '#9d9586', f * 1.02); g.fill();
  stoneFace(g, P, [x0, y1, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], 0.95 * f, rng);
  stoneFace(g, P, [x1, y1, z0], [0, y0 - y1, 0], [0, 0, z1 - z0], 0.68 * f, rng);
}
/** Vertical boards. */
function plankFace(g, P, O, U, Vv, f, rng, base = '#8a6440') {
  if (BSTYLE.age >= 3 && !plankFace.keep) { masonWall(g, P, O, U, Vv, f, rng, {}, (s, t) => P(O[0] + U[0] * s + Vv[0] * t, O[1] + U[1] * s + Vv[1] * t, O[2] + U[2] * s + Vv[2] * t), (s0, t0, s1, t1) => { const F2 = (s, t) => P(O[0] + U[0] * s + Vv[0] * t, O[1] + U[1] * s + Vv[1] * t, O[2] + U[2] * s + Vv[2] * t); polyPath(g, [F2(s0, t0), F2(s1, t0), F2(s1, t1), F2(s0, t1)]); }); return; }
  const F = (s, t) => P(O[0] + U[0] * s + Vv[0] * t, O[1] + U[1] * s + Vv[1] * t, O[2] + U[2] * s + Vv[2] * t);
  const pts = [F(0, 0), F(1, 0), F(1, 1), F(0, 1)];
  g.fillStyle = shade(base, f); polyPath(g, pts); g.fill();
  const n = Math.max(3, Math.round(Math.hypot(U[0], U[1]) * 7));
  for (let q = 0; q < n; q++) {
    const s0 = q / n, s1 = (q + 1) / n;
    g.fillStyle = shade(base, f * (0.85 + rng.next() * 0.25));
    polyPath(g, [F(s0 + 0.008, 0.02), F(s1 - 0.008, 0.02), F(s1 - 0.008, 0.98), F(s0 + 0.008, 0.98)]); g.fill();
  }
  g.strokeStyle = shade('#3a2414', f, 0.8); g.lineWidth = 1.2 * SS;
  for (const t of [0.2, 0.75]) { const a = F(0, t), b = F(1, t); line(g, a[0], a[1], b[0], b[1]); }
}
function post(B, x, y, z0, z1, w = 2.6) {
  const { g, P, S } = B, a = P(x, y, z0), b = P(x, y, z1);
  g.lineCap = 'butt';
  g.strokeStyle = '#3a2414'; g.lineWidth = w * S; line(g, a[0], a[1], b[0], b[1]);
  g.strokeStyle = 'rgba(160,120,80,0.6)'; g.lineWidth = w * 0.35 * S; line(g, a[0] - w * 0.25 * S, a[1], b[0] - w * 0.25 * S, b[1]);
  g.lineCap = 'round';
}
/** A flag pole; kind 'hang' (banner) or 'pennant'. The waving cloth is drawn live on top. */
function bPole(B, x, y, z0, z1, kind) {
  const { g, P, S, A } = B, a = P(x, y, z0), b = P(x, y, z1);
  g.strokeStyle = '#2a1a0c'; g.lineWidth = (kind === 'hang' ? 2.4 : 1.8) * S; line(g, a[0], a[1], b[0], b[1]);
  g.strokeStyle = '#8a6a44'; g.lineWidth = 0.8 * S; line(g, a[0] - 0.5 * S, a[1], b[0] - 0.5 * S, b[1]);
  g.fillStyle = '#e2b84a'; circle(g, b[0], b[1] - 1.2 * S, 1.7 * S); g.fill();
  if (kind === 'hang') {
    g.strokeStyle = '#2a1a0c'; g.lineWidth = 1.5 * S; line(g, b[0], b[1] + 3 * S, b[0] + 14 * S, b[1] + 3 * S);
    B.banners.push({ x: (b[0] - A[0]) / S, y: (b[1] + 3 * S - A[1]) / S, kind });
  } else B.banners.push({ x: (b[0] - A[0]) / S, y: (b[1] + 1 * S - A[1]) / S, kind });
}
function logEnd(g, x, y, r, f = 1) {
  g.fillStyle = shade('#5e3d20', f); circle(g, x, y, r); g.fill();
  g.fillStyle = shade('#d4ac74', f); circle(g, x - r * 0.12, y - r * 0.12, r * 0.76); g.fill();
  g.strokeStyle = shade('#9a7448', f); g.lineWidth = 0.5 * SS; circle(g, x - r * 0.12, y - r * 0.12, r * 0.4); g.stroke();
}
/** Logs lying along x, stacked in rows, ends showing on the +x side. */
function logPile(B, x0, x1, y0, y1, rows) {
  const { g, P, S } = B, r = 2.6;
  for (let row = 0; row < rows; row++) {
    const n = Math.max(1, Math.round((y1 - y0) / 0.13) - row);
    for (let q = 0; q < n; q++) {
      const y = y0 + 0.065 + (q + row * 0.5) * 0.13, z = r + row * r * 1.7;
      const a = P(x0, y, z), b = P(x1, y, z);
      g.strokeStyle = shade('#3a2414', 1); g.lineWidth = r * 2 * S + 1.2 * S; g.lineCap = 'butt'; line(g, a[0], a[1], b[0], b[1]);
      g.strokeStyle = shade('#7a5230', 0.9 + (q % 3) * 0.06); g.lineWidth = r * 2 * S - 0.6 * S; line(g, a[0], a[1], b[0], b[1]);
      g.strokeStyle = 'rgba(30,18,8,0.35)'; g.lineWidth = 0.6 * S; line(g, a[0], a[1] + r * 0.4 * S, b[0], b[1] + r * 0.4 * S);
      g.lineCap = 'round';
      logEnd(g, b[0], b[1], r * S, 0.95);
    }
  }
}
function sack(g, x, y, s, col = '#c9a26a') {
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 2 * s, y + 0.5 * s, 5 * s, 2 * s, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(x - 4.5 * s, y); g.quadraticCurveTo(x - 6 * s, y - 7 * s, x - 2 * s, y - 9 * s); g.lineTo(x + 2 * s, y - 9 * s);
  g.quadraticCurveTo(x + 6 * s, y - 7 * s, x + 4.5 * s, y); g.closePath();
  const gr = g.createLinearGradient(x - 5 * s, 0, x + 5 * s, 0); gr.addColorStop(0, shade(col, 1.1)); gr.addColorStop(1, shade(col, 0.7));
  g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(40,25,10,0.7)'; g.lineWidth = 0.7 * s; g.stroke();
  g.strokeStyle = '#6a4a26'; g.lineWidth = 1 * s; line(g, x - 2 * s, y - 8.5 * s, x + 2 * s, y - 8.5 * s);
}
function oreLump(g, x, y, r, gold, rng) {
  const pts = [];
  for (let q = 0; q < 7; q++) { const a = (q / 7) * TAU, rr = r * (0.75 + rng.next() * 0.4); pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7]); }
  polyPath(g, pts);
  const gr = g.createLinearGradient(x - r, y - r, x + r, y + r);
  if (gold) { gr.addColorStop(0, '#fff0a0'); gr.addColorStop(0.5, '#e8b025'); gr.addColorStop(1, '#8a5a08'); }
  else { gr.addColorStop(0, '#e4e0d6'); gr.addColorStop(0.6, '#a9a498'); gr.addColorStop(1, '#6a665e'); }
  g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(30,20,10,0.6)'; g.lineWidth = 0.6 * SS; g.stroke();
}

/* ---------- House: a timber cottage with a thatched gable roof and a chimney ---------- */
function makeHouse(col) {
  const B = bCanvas(2, 2, 104, 5151), { g, P, S, rng } = B;
  bShadow(B, [[0.25, 0.25, 1.75, 1.75, 35]], [[1.0, 0.1, 72], [1.0, 1.9, 72], [0.55, 0.58, 84]]);
  stoneBox(B, 0.25, 0.25, 1.75, 1.75, 0, 5);
  timberWall(g, P, [0.3, 1.7, 5], [1.4, 0, 0], [0, 0, 30], 0.97, rng, {
    posts: [0, 0.5, 1], braces: [[0, 0.05, 0.22, 0.45], [1, 0.05, 0.78, 0.45]], windows: [[0.14, 0.32, 0.5, 0.82]], door: [0.6, 0.84, 0.82],
  });
  timberWall(g, P, [1.7, 1.7, 5], [0, -1.4, 0], [0, 0, 30], 0.7, rng, { posts: [0, 0.5, 1], braces: [[0.5, 0.05, 0.72, 0.45]], windows: [[0.2, 0.38, 0.5, 0.82], [0.62, 0.8, 0.5, 0.82]] });
  // team-coloured shutters
  for (const [s0, s1] of [[0.07, 0.12], [0.34, 0.39]]) {
    const F = (s, t) => P(0.3 + 1.4 * s, 1.7, 5 + 30 * t);
    polyPath(g, [F(s0, 0.48), F(s1, 0.48), F(s1, 0.84), F(s0, 0.84)]); g.fillStyle = shade(col.main, 0.95); g.fill();
    g.strokeStyle = shade(col.dark, 0.8); g.lineWidth = 0.6 * S; g.stroke();
  }
  // gable end over the front wall
  {
    const pts = [P(0.3, 1.7, 35), P(1.7, 1.7, 35), P(1.0, 1.7, 68)];
    polyPath(g, pts); g.fillStyle = shade('#e8dcbf', 0.95); g.fill();
    g.strokeStyle = shade('#4a301c', 0.95); g.lineWidth = 2.4 * S;
    const a = P(1.0, 1.7, 35), b = P(1.0, 1.7, 68); line(g, a[0], a[1], b[0], b[1]);
    const c = P(0.65, 1.7, 35), d = P(1.0, 1.7, 58), e2 = P(1.35, 1.7, 35); line(g, c[0], c[1], d[0], d[1]); line(g, e2[0], e2[1], d[0], d[1]);
    const l0 = P(0.3, 1.7, 35.5), l1 = P(1.7, 1.7, 35.5); g.lineWidth = 3 * S; line(g, l0[0], l0[1], l1[0], l1[1]);
  }
  const roofZ = (x) => 35 + 36 * Math.max(0, 1 - Math.abs(x - 1) / 0.85);
  thatchFace(g, P, [[0.15, 0.1, 35], [0.15, 1.9, 35], [1.0, 1.9, 71], [1.0, 0.1, 71]], [-0.85, 0, -36], 0.92, rng);
  // chimney on the back slope, cut off where it meets the thatch
  stoneQuad(g, P, [0.4, 0.72, roofZ(0.4)], [0.68, 0.72, roofZ(0.68)], [0.4, 0.72, 84], [0.68, 0.72, 84], 0.95, rng);
  stoneQuad(g, P, [0.68, 0.72, roofZ(0.68)], [0.68, 0.44, roofZ(0.68)], [0.68, 0.72, 84], [0.68, 0.44, 84], 0.66, rng);
  polyPath(g, [P(0.38, 0.42, 84), P(0.7, 0.42, 84), P(0.7, 0.74, 84), P(0.38, 0.74, 84)]); g.fillStyle = '#8f877a'; g.fill();
  polyPath(g, [P(0.46, 0.5, 84), P(0.62, 0.5, 84), P(0.62, 0.66, 84), P(0.46, 0.66, 84)]); g.fillStyle = '#1b1510'; g.fill();
  thatchFace(g, P, [[1.85, 1.9, 35], [1.85, 0.1, 35], [1.0, 0.1, 71], [1.0, 1.9, 71]], [0.85, 0, -36], 0.68, rng);
  g.strokeStyle = '#5a3f16'; g.lineWidth = 3 * S; { const a = P(1.0, 0.1, 72), b = P(1.0, 1.9, 72); line(g, a[0], a[1], b[0], b[1]); }
  // a barrel and a bench by the door
  { const p = P(1.95, 1.82, 0); drawBarrel(g, p[0], p[1], rng); }
  bPole(B, 0.18, 1.86, 0, 52, 'pennant');
  const ch = P(0.54, 0.58, 88);
  return bFinish(B, [[0.25, 0.25, 0], [1.75, 0.25, 0], [1.75, 1.75, 0], [0.25, 1.75, 0], [0.15, 0.1, 35], [1.85, 0.1, 35], [1.85, 1.9, 35], [0.15, 1.9, 35],
    [1.0, 0.1, 73], [1.0, 1.9, 73], [0.55, 0.58, 86], [0.18, 1.86, 56], [2.0, 1.85, 12]], { chimney: [(ch[0] - B.A[0]) / S, (ch[1] - B.A[1]) / S] });
}

/* ---------- Mill: a stone footing, a timber tower, a pointed thatch roof and turning sails ---------- */
function makeMill(col) {
  const B = bCanvas(2, 2, 132, 6262), { g, P, S, rng } = B;
  bShadow(B, [[0.3, 0.3, 1.7, 1.7, 60]], [[1.0, 1.0, 100], [1.75, 0.6, 110], [1.75, 1.4, 30]]);
  stoneBox(B, 0.3, 0.3, 1.7, 1.7, 0, 12);
  timberWall(g, P, [0.42, 1.58, 12], [1.16, 0, 0], [0, 0, 48], 0.97, rng, {
    posts: [0, 0.33, 0.67, 1], braces: [[0, 0.05, 0.33, 0.45], [1, 0.05, 0.67, 0.45]], windows: [[0.42, 0.58, 0.72, 0.9]], door: [0.38, 0.62, 0.52],
  });
  timberWall(g, P, [1.58, 1.58, 12], [0, -1.16, 0], [0, 0, 48], 0.7, rng, { posts: [0, 0.5, 1], braces: [[0, 0.05, 0.5, 0.45], [1, 0.05, 0.5, 0.45]], windows: [[0.38, 0.62, 0.55, 0.78]] });
  thatchFace(g, P, [[0.32, 0.32, 60], [0.32, 1.68, 60], [1.0, 1.0, 102]], [-0.3, 0, -1], 1.04, rng, { courses: false });
  thatchFace(g, P, [[0.32, 1.68, 60], [1.68, 1.68, 60], [1.0, 1.0, 102]], [0, 0.4, -1], 0.94, rng, { courses: false });
  thatchFace(g, P, [[1.68, 1.68, 60], [1.68, 0.32, 60], [1.0, 1.0, 102]], [0.4, 0, -1], 0.64, rng, { courses: false });
  // the axle that carries the sails
  { const a = P(1.58, 1.0, 70), b = P(1.82, 1.0, 72); g.strokeStyle = '#2e1c0e'; g.lineWidth = 4 * S; line(g, a[0], a[1], b[0], b[1]); }
  for (const [x, y] of [[0.62, 1.86], [0.86, 1.92], [0.74, 1.72]]) { const p = P(x, y, 0); sack(g, p[0], p[1], S); }
  bPole(B, 1.0, 1.0, 100, 124, 'pennant');
  const hub = P(1.84, 1.0, 72);
  return bFinish(B, [[0.3, 0.3, 0], [1.7, 0.3, 0], [1.7, 1.7, 0], [0.3, 1.7, 0], [0.32, 0.32, 60], [1.68, 0.32, 60], [1.68, 1.68, 60], [0.32, 1.68, 60],
    [1.0, 1.0, 126], [1.84, 0.0, 116], [1.84, 2.0, 30], [1.84, 0.0, 30], [1.84, 2.0, 116]], { hub: [(hub[0] - B.A[0]) / S, (hub[1] - B.A[1]) / S] });
}
/** Mill sails turning in the plane of the mill's right-hand wall; 8 frames for a quarter turn. */
function makeMillSails() {
  const S = SS, frames = [], R = 46, W = 2 * R + 12, H = 2 * R + 12;
  const dy = [32 / 36, -16 / 36];          // screen direction of the wall plane (per pixel along it)
  for (let f = 0; f < 8; f++) {
    const c = mkCanvas(W * S, H * S), g = c.getContext('2d'), cx = (W / 2) * S, cy = (H / 2) * S;
    const at = (u, v) => [cx + (u * dy[0]) * S, cy + (u * dy[1] - v) * S];
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = 0; k < 4; k++) {
      const a = (f / 8) * (Math.PI / 2) + (k * Math.PI) / 2, ca = Math.cos(a), sa = Math.sin(a);
      const pt = (r, side) => at(ca * r - sa * side, sa * r + ca * side);
      // canvas sail on a lattice frame, set to one side of the spar
      const q = [pt(10, 0), pt(R, 0), pt(R, 11), pt(10, 11)];
      polyPath(g, q); g.fillStyle = k % 2 ? '#e9dfc6' : '#d9cdb0'; g.fill();
      g.strokeStyle = 'rgba(90,64,36,0.85)'; g.lineWidth = 0.9 * S;
      for (let r = 14; r < R; r += 6) { const p1 = pt(r, 0), p2 = pt(r, 11); line(g, p1[0], p1[1], p2[0], p2[1]); }
      { const p1 = pt(10, 11), p2 = pt(R, 11); line(g, p1[0], p1[1], p2[0], p2[1]); }
      g.strokeStyle = '#3a2414'; g.lineWidth = 2.4 * S; { const p1 = pt(0, 0), p2 = pt(R + 2, 0); line(g, p1[0], p1[1], p2[0], p2[1]); }
    }
    g.fillStyle = '#2a1a0c'; circle(g, cx, cy, 3.4 * S); g.fill();
    g.fillStyle = '#8a6a44'; circle(g, cx - 0.8 * S, cy - 0.8 * S, 1.4 * S); g.fill();
    frames.push(sprite(c, cx, cy, S));
  }
  return frames;
}

/* ---------- Lumber Camp: an open shed with a lean-to roof, logs, a saw horse and a chopping block ---------- */
function makeLumberCamp(col) {
  const B = bCanvas(2, 2, 70, 7373), { g, P, S, rng } = B;
  bShadow(B, [[0.25, 0.35, 1.8, 1.4, 34]], [[1.85, 1.85, 12]], 0.36);
  // trodden ground with wood chips
  polyPath(g, [P(0.15, 0.3, 0), P(1.9, 0.3, 0), P(1.9, 1.95, 0), P(0.15, 1.95, 0)]); g.fillStyle = 'rgba(110,80,46,0.35)'; g.fill();
  for (let q = 0; q < 140; q++) { const p = P(0.2 + rng.next() * 1.65, 0.4 + rng.next() * 1.5, 0); g.fillStyle = rng.next() < 0.5 ? '#d8b47c' : '#a77b48'; g.fillRect(p[0], p[1], 1.6 * S, 0.9 * S); }
  plankFace(g, P, [0.3, 0.45, 0], [1.4, 0, 0], [0, 0, 36], 0.96, rng);
  logPile(B, 0.42, 1.55, 0.5, 0.95, 3);
  post(B, 0.32, 1.25, 0, 25); post(B, 1.68, 1.25, 0, 25);
  thatchFace(g, P, [[0.18, 1.4, 24], [1.82, 1.4, 24], [1.82, 0.32, 40], [0.18, 0.32, 40]], [0, 1, -0.6], 0.95, rng, { courses: false });
  // the open end of the roof
  polyPath(g, [P(1.82, 1.4, 24), P(1.82, 0.32, 40), P(1.82, 0.32, 36.5), P(1.82, 1.4, 21)]); g.fillStyle = shade('#6a4a1e', 0.75); g.fill();
  logPile(B, 1.25, 1.88, 1.45, 1.9, 3);
  // saw horse with a log, chopping block with an axe
  {
    const a = P(0.75, 1.5, 0), b = P(0.75, 1.5, 9), c = P(1.05, 1.5, 0), d = P(1.05, 1.5, 9);
    g.strokeStyle = '#3a2414'; g.lineWidth = 1.6 * S; line(g, a[0] - 3 * S, a[1], b[0] + 2 * S, b[1]); line(g, a[0] + 3 * S, a[1], b[0] - 2 * S, b[1]);
    line(g, c[0] - 3 * S, c[1], d[0] + 2 * S, d[1]); line(g, c[0] + 3 * S, c[1], d[0] - 2 * S, d[1]);
    const l0 = P(0.62, 1.5, 11), l1 = P(1.18, 1.5, 11);
    g.strokeStyle = '#4a2e18'; g.lineWidth = 5 * S; g.lineCap = 'butt'; line(g, l0[0], l0[1], l1[0], l1[1]);
    g.strokeStyle = '#8a5e36'; g.lineWidth = 3.6 * S; line(g, l0[0], l0[1], l1[0], l1[1]); g.lineCap = 'round';
    logEnd(g, l1[0], l1[1], 2.5 * S);
  }
  {
    const p = P(0.45, 1.75, 0), r = 4.2 * S;
    g.fillStyle = '#4a2e18'; g.beginPath(); g.ellipse(p[0], p[1], r, r * 0.5, 0, 0, Math.PI); g.lineTo(p[0] - r, p[1] - 5 * S); g.ellipse(p[0], p[1] - 5 * S, r, r * 0.5, 0, Math.PI, 0, true); g.closePath(); g.fill();
    g.fillStyle = '#d4ac74'; g.beginPath(); g.ellipse(p[0], p[1] - 5 * S, r, r * 0.5, 0, 0, TAU); g.fill();
    g.strokeStyle = '#6a4a28'; g.lineWidth = 2 * S; line(g, p[0], p[1] - 6 * S, p[0] + 6 * S, p[1] - 14 * S);
    polyPath(g, [[p[0] - 2 * S, p[1] - 7.5 * S], [p[0] + 1.5 * S, p[1] - 4 * S], [p[0] + 2.4 * S, p[1] - 8.5 * S]]); g.fillStyle = '#c8ccd2'; g.fill();
  }
  bPole(B, 0.18, 1.5, 0, 50, 'hang');
  return bFinish(B, [[0.15, 0.3, 0], [1.9, 0.3, 0], [1.9, 1.95, 0], [0.15, 1.95, 0], [0.18, 0.32, 41], [1.82, 0.32, 41], [1.82, 1.4, 25], [0.18, 1.4, 25], [0.18, 1.5, 54], [0.5, 1.6, 50]]);
}

/* ---------- Mining Camp: a stone-backed shed with a plank roof, ore piles, a barrow and tools ---------- */
function makeMiningCamp(col) {
  const B = bCanvas(2, 2, 70, 8484), { g, P, S, rng } = B;
  bShadow(B, [[0.25, 0.35, 1.8, 1.4, 32]], [[1.6, 1.8, 10]], 0.36);
  polyPath(g, [P(0.15, 0.3, 0), P(1.9, 0.3, 0), P(1.9, 1.95, 0), P(0.15, 1.95, 0)]); g.fillStyle = 'rgba(96,86,74,0.35)'; g.fill();
  for (let q = 0; q < 90; q++) { const p = P(0.2 + rng.next() * 1.65, 0.4 + rng.next() * 1.5, 0); g.fillStyle = rng.next() < 0.6 ? '#9a958a' : '#6e6a62'; g.fillRect(p[0], p[1], 1.4 * S, 1 * S); }
  stoneFace(g, P, [0.3, 0.45, 0], [1.4, 0, 0], [0, 0, 32], 0.95, rng);
  // tools and barrels under the roof
  for (const [x, kind] of [[0.55, 'pick'], [0.75, 'pick'], [0.95, 'shovel']]) {
    const a = P(x, 0.52, 0), b = P(x + 0.05, 0.5, 22);
    g.strokeStyle = '#6a4a28'; g.lineWidth = 1.6 * S; line(g, a[0], a[1], b[0], b[1]);
    if (kind === 'pick') { g.strokeStyle = '#9aa0a8'; g.lineWidth = 2 * S; g.beginPath(); g.moveTo(b[0] - 6 * S, b[1] + 3 * S); g.quadraticCurveTo(b[0], b[1] - 2 * S, b[0] + 6 * S, b[1] + 3 * S); g.stroke(); }
    else { polyPath(g, [[a[0] - 2.5 * S, a[1] - 1 * S], [a[0] + 2.5 * S, a[1] - 1 * S], [a[0] + 2 * S, a[1] - 7 * S], [a[0] - 2 * S, a[1] - 7 * S]]); g.fillStyle = '#9aa0a8'; g.fill(); }
  }
  for (const [x, y] of [[1.3, 0.7], [1.52, 0.78]]) { const p = P(x, y, 0); drawBarrel(g, p[0], p[1], rng); }
  post(B, 0.32, 1.25, 0, 23); post(B, 1.68, 1.25, 0, 23);
  // plank lean-to roof
  {
    const pts = [[0.18, 1.38, 22], [1.82, 1.38, 22], [1.82, 0.32, 37], [0.18, 0.32, 37]], pp = pts.map(([x, y, z]) => P(x, y, z));
    polyPath(g, pp); g.fillStyle = shade('#7a5634', 0.95); g.fill();
    for (let q = 0; q < 12; q++) {
      const s0 = q / 12, s1 = (q + 1) / 12, F = (s, t) => P(0.18 + 1.64 * s, 1.38 - 1.06 * t, 22 + 15 * t);
      g.fillStyle = shade('#8a6440', 0.85 + rng.next() * 0.25); polyPath(g, [F(s0 + 0.004, 0), F(s1 - 0.004, 0), F(s1 - 0.004, 1), F(s0 + 0.004, 1)]); g.fill();
    }
    g.strokeStyle = '#3a2414'; g.lineWidth = 1.6 * S; line(g, pp[0][0], pp[0][1], pp[1][0], pp[1][1]);
    polyPath(g, [P(1.82, 1.38, 22), P(1.82, 0.32, 37), P(1.82, 0.32, 34.5), P(1.82, 1.38, 19.5)]); g.fillStyle = '#3a2414'; g.fill();
  }
  // lantern
  { const p = P(1.68, 1.28, 18); g.strokeStyle = '#2a1a0c'; g.lineWidth = 0.8 * S; line(g, p[0], p[1], p[0], p[1] + 3 * S); g.fillStyle = '#ffd36a'; g.fillRect(p[0] - 1.6 * S, p[1] + 3 * S, 3.2 * S, 4 * S); g.strokeRect(p[0] - 1.6 * S, p[1] + 3 * S, 3.2 * S, 4 * S); }
  // ore piles
  for (let q = 0; q < 16; q++) { const p = P(0.4 + rng.next() * 0.45, 1.5 + rng.next() * 0.38, 0); oreLump(g, p[0], p[1] - (q > 9 ? 3 * S : 0), (2.4 + rng.next() * 1.4) * S, true, rng); }
  for (let q = 0; q < 14; q++) { const p = P(1.2 + rng.next() * 0.5, 1.5 + rng.next() * 0.38, 0); oreLump(g, p[0], p[1] - (q > 8 ? 3 * S : 0), (2.8 + rng.next() * 1.4) * S, false, rng); }
  // a wheelbarrow of gold
  {
    const p = P(1.0, 1.85, 0);
    g.strokeStyle = '#3a2414'; g.lineWidth = 1.4 * S; line(g, p[0] - 9 * S, p[1] - 2 * S, p[0] + 9 * S, p[1] - 9 * S);
    polyPath(g, [[p[0] - 7 * S, p[1] - 4 * S], [p[0] + 4 * S, p[1] - 8 * S], [p[0] + 6 * S, p[1] - 3 * S], [p[0] - 4 * S, p[1] + 1 * S]]); g.fillStyle = '#6a4a28'; g.fill(); g.stroke();
    for (let q = 0; q < 5; q++) oreLump(g, p[0] - 3 * S + q * 2 * S, p[1] - 6 * S - (q % 2) * S, 1.8 * S, true, rng);
    g.fillStyle = '#2a1a0c'; circle(g, p[0] + 7 * S, p[1] - 1 * S, 2.6 * S); g.fill();
  }
  bPole(B, 0.18, 1.5, 0, 50, 'hang');
  return bFinish(B, [[0.15, 0.3, 0], [1.9, 0.3, 0], [1.9, 1.95, 0], [0.15, 1.95, 0], [0.18, 0.32, 38], [1.82, 0.32, 38], [1.82, 1.38, 23], [0.18, 1.38, 23], [0.18, 1.5, 54], [0.5, 1.6, 50]]);
}

/* ---------- military buildings ---------- */
const SHINGLE = { colour: '#6e4a2c', palette: ['#9a6e46', '#7a5634', '#5e3e24', '#4a301c'] };
/** A long timber hall on a stone footing with its ridge running along x and a gable end on the right. */
function hallAlongX(B, x0, y0, x1, y1, wall, rise, opts = {}) {
  const { g, P, rng } = B, foot = opts.foot ?? 8, top = foot + wall, ym = (y0 + y1) / 2, ridge = top + rise;
  if (foot > 0) stoneBox(B, x0, y0, x1, y1, 0, foot);
  timberWall(g, P, [x0 + 0.02, y1, foot], [x1 - x0 - 0.04, 0, 0], [0, 0, wall], 0.97, rng, opts.front || { posts: [0, 0.5, 1] });
  timberWall(g, P, [x1, y1 - 0.02, foot], [0, -(y1 - y0 - 0.04), 0], [0, 0, wall], 0.7, rng, opts.side || { posts: [0, 0.5, 1] });
  // the gable end above the right wall
  polyPath(g, [P(x1, y1, top), P(x1, y0, top), P(x1, ym, ridge - 2)]); g.fillStyle = shade(BSTYLE.age >= 3 ? ageLook(BSTYLE.age).stone : BSTYLE.age === 2 ? '#f1ead8' : '#e8dcbf', 0.66); g.fill();
  if (BSTYLE.age < 3) {
    g.strokeStyle = shade('#4a301c', 0.75); g.lineWidth = 2.4 * SS;
    { const a = P(x1, ym, top), b = P(x1, ym, ridge - 3); line(g, a[0], a[1], b[0], b[1]); const c = P(x1, y1 - 0.15, top), d = P(x1, ym, ridge - 8), e = P(x1, y0 + 0.15, top); line(g, c[0], c[1], d[0], d[1]); line(g, e[0], e[1], d[0], d[1]); }
  }
  if (opts.loft) { const a = P(x1, ym + 0.14, top + 4), b = P(x1, ym - 0.14, top + 4), c = P(x1, ym - 0.14, top + 13), d = P(x1, ym + 0.14, top + 13); polyPath(g, [a, b, c, d]); g.fillStyle = '#2a1c12'; g.fill(); g.strokeStyle = '#4a301c'; g.lineWidth = 1.6 * SS; g.stroke(); }
  const ov = 0.1, roof = opts.roof || {};
  thatchFace(g, P, [[x0 - ov, y0 - ov, top], [x1 + ov, y0 - ov, top], [x1 + ov, ym, ridge], [x0 - ov, ym, ridge]], [0, -1, -rise / ((y1 - y0) / 2)], 0.78, rng, roof);
  thatchFace(g, P, [[x0 - ov, y1 + ov, top], [x1 + ov, y1 + ov, top], [x1 + ov, ym, ridge], [x0 - ov, ym, ridge]], [0, 1, -rise / ((y1 - y0) / 2)], 1.0, rng, roof);
  g.strokeStyle = '#3a2414'; g.lineWidth = 3 * SS; { const a = P(x0 - ov, ym, ridge + 1), b = P(x1 + ov, ym, ridge + 1); line(g, a[0], a[1], b[0], b[1]); }
  return { top, ridge, ym };
}
/** A round shield seen face-on in the plane of a wall facing +y (or +x when side is true). */
function wallShield(g, P, x, y, z, r, col, side) {
  const pts = [];
  for (let q = 0; q < 16; q++) { const t = (q / 16) * TAU, u = Math.cos(t) * r, v = Math.sin(t) * r * 32; pts.push(side ? P(x, y - u, z + v) : P(x + u, y, z + v)); }
  polyPath(g, pts); g.fillStyle = '#4a2e18'; g.fill();
  const inner = pts.map((p, q) => { const c = side ? P(x, y, z) : P(x, y, z); return [lerp(c[0], p[0], 0.84), lerp(c[1], p[1], 0.84)]; });
  polyPath(g, inner); g.fillStyle = side ? col.dark : col.main; g.fill();
  const c = P(x, y, z); g.fillStyle = '#c4c8cf'; circle(g, c[0], c[1], r * 7 * SS); g.fill();
}
/** Barracks: a long timber hall with a shingle roof, a weapon rack and a straw practice dummy in the yard. */
function makeBarracks(col) {
  const B = bCanvas(3, 3, 104, 9191), { g, P, S, rng } = B;
  bShadow(B, [[0.3, 0.3, 2.7, 1.8, 72]], [[2.3, 2.45, 26], [1.0, 2.5, 18]]);
  // trodden practice yard
  polyPath(g, [P(0.15, 1.75, 0), P(2.9, 1.75, 0), P(2.9, 2.9, 0), P(0.15, 2.9, 0)]); g.fillStyle = 'rgba(128,100,66,0.38)'; g.fill();
  for (let q = 0; q < 160; q++) { const p = P(0.2 + rng.next() * 2.65, 1.85 + rng.next() * 1.0, 0); g.fillStyle = rng.next() < 0.5 ? 'rgba(90,66,40,0.5)' : 'rgba(200,176,130,0.45)'; g.fillRect(p[0], p[1], 1.4 * S, 0.9 * S); }
  hallAlongX(B, 0.3, 0.3, 2.7, 1.8, 30, 30, {
    front: { posts: [0, 0.2, 0.4, 0.6, 0.8, 1], braces: [[0, 0.05, 0.2, 0.45], [1, 0.05, 0.8, 0.45]], windows: [[0.06, 0.15, 0.55, 0.85], [0.65, 0.74, 0.55, 0.85], [0.85, 0.94, 0.55, 0.85]], door: [0.42, 0.58, 0.88] },
    side: { posts: [0, 0.5, 1], windows: [[0.2, 0.36, 0.55, 0.82], [0.64, 0.8, 0.55, 0.82]] },
    roof: SHINGLE,
  });
  // shields hung on the front wall in the team's colour
  for (const x of [0.62, 1.95]) wallShield(g, P, x, 1.8, 28, 0.11, col, false);
  // a weapon rack: two posts, a rail, spears leaning on it
  {
    post(B, 0.55, 2.35, 0, 15, 2); post(B, 1.35, 2.35, 0, 15, 2);
    const a = P(0.55, 2.35, 14), b = P(1.35, 2.35, 14); g.strokeStyle = '#3a2414'; g.lineWidth = 2 * S; line(g, a[0], a[1], b[0], b[1]);
    for (let q = 0; q < 6; q++) {
      const x = 0.62 + q * 0.13, f = P(x, 2.48, 0), t = P(x - 0.02, 2.3, 34);
      g.strokeStyle = '#5a3a20'; g.lineWidth = 1.2 * S; line(g, f[0], f[1], t[0], t[1]);
      polyPath(g, [[t[0] - 1.2 * S, t[1] + 1 * S], [t[0], t[1] - 4.5 * S], [t[0] + 1.2 * S, t[1] + 1 * S]]); g.fillStyle = '#c4c8cf'; g.fill();
    }
    g.strokeStyle = '#3a2414'; g.lineWidth = 1.6 * S; line(g, a[0], a[1] + 4 * S, b[0], b[1] + 4 * S);
  }
  // a straw practice dummy on a post
  {
    post(B, 2.3, 2.45, 0, 26, 1.8);
    const c = P(2.3, 2.45, 18);
    g.beginPath(); g.ellipse(c[0], c[1], 4.6 * S, 7 * S, 0, 0, TAU); g.fillStyle = '#d8b866'; g.fill(); g.strokeStyle = 'rgba(90,64,20,0.8)'; g.lineWidth = 0.8 * S; g.stroke();
    for (let q = 0; q < 3; q++) { g.strokeStyle = '#8a6a2a'; line(g, c[0] - 4 * S, c[1] - 3 * S + q * 3 * S, c[0] + 4 * S, c[1] - 3 * S + q * 3 * S); }
    const h = P(2.3, 2.45, 29); g.fillStyle = '#e2c372'; circle(g, h[0], h[1], 3 * S); g.fill(); g.stroke();
    const l = P(2.12, 2.6, 22), r = P(2.48, 2.3, 22); g.strokeStyle = '#3a2414'; g.lineWidth = 1.8 * S; line(g, l[0], l[1], r[0], r[1]);
    g.fillStyle = col.main; g.fillRect(c[0] - 4 * S, c[1] + 1 * S, 8 * S, 2.4 * S);
  }
  { const p = P(2.75, 2.1, 0); drawBarrel(g, p[0], p[1], rng); }
  bPole(B, 0.2, 2.0, 0, 66, 'hang');
  return bFinish(B, [[0.3, 0.3, 0], [2.7, 0.3, 0], [2.7, 1.8, 0], [0.3, 1.8, 0], [0.2, 0.2, 38], [2.8, 0.2, 38], [2.8, 1.9, 38], [0.2, 1.9, 38],
    [0.2, 1.05, 70], [2.8, 1.05, 70], [0.2, 2.0, 70], [0.55, 2.5, 36], [2.3, 2.45, 33], [2.85, 2.9, 0], [0.15, 2.9, 0]]);
}
/** A straw target on an A-frame stand, its face towards +y. */
function strawTarget(B, x, y, col) {
  const { g, P, S } = B, cz = 15, r = 0.17;
  const a = P(x - 0.1, y - 0.12, 0), b = P(x, y - 0.03, 20), c = P(x + 0.1, y - 0.12, 0), d = P(x, y - 0.18, 0);
  g.strokeStyle = '#3a2414'; g.lineWidth = 1.8 * S; line(g, a[0], a[1], b[0], b[1]); line(g, c[0], c[1], b[0], b[1]); line(g, d[0], d[1], b[0], b[1]);
  const ring = (k, fill) => {
    const pts = [];
    for (let q = 0; q < 20; q++) { const t = (q / 20) * TAU; pts.push(P(x + Math.cos(t) * r * k, y, cz + Math.sin(t) * r * k * 36)); }
    polyPath(g, pts); g.fillStyle = fill; g.fill();
  };
  ring(1.08, '#6e5320'); ring(1, '#e0c47a'); ring(0.78, '#f1ead4'); ring(0.58, col.main); ring(0.36, '#f1ead4'); ring(0.18, '#e8b02a');
  // straw texture and a couple of arrows stuck in it
  g.strokeStyle = 'rgba(120,90,30,0.5)'; g.lineWidth = 0.6 * S;
  for (let q = 0; q < 10; q++) { const t = (q / 10) * TAU, p0 = P(x + Math.cos(t) * r * 0.8, y, cz + Math.sin(t) * r * 0.8 * 36), p1 = P(x + Math.cos(t) * r * 1.02, y, cz + Math.sin(t) * r * 1.02 * 36); line(g, p0[0], p0[1], p1[0], p1[1]); }
  for (const [dx, dz] of [[0.04, 3], [-0.07, -2]]) { const p = P(x + dx, y, cz + dz), q = P(x + dx + 0.04, y + 0.2, cz + dz + 2); g.strokeStyle = '#8a6a42'; g.lineWidth = 1 * S; line(g, p[0], p[1], q[0], q[1]); g.strokeStyle = '#efe6d2'; g.lineWidth = 1.6 * S; line(g, q[0], q[1], q[0] - 1.5 * S, q[1] + 1.2 * S); }
}
function hayBale(B, x, y, z = 0) {
  const { g, P, S, rng } = B, w = 0.2, d = 0.13, h = 8;
  polyPath(g, [P(x - w, y - d, z + h), P(x + w, y - d, z + h), P(x + w, y + d, z + h), P(x - w, y + d, z + h)]); g.fillStyle = '#e6c870'; g.fill();
  polyPath(g, [P(x - w, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x - w, y + d, z + h)]); g.fillStyle = '#cfa94e'; g.fill();
  polyPath(g, [P(x + w, y + d, z), P(x + w, y - d, z), P(x + w, y - d, z + h), P(x + w, y + d, z + h)]); g.fillStyle = '#a8863a'; g.fill();
  g.strokeStyle = 'rgba(110,80,24,0.55)'; g.lineWidth = 0.6 * S;
  for (let q = 0; q < 14; q++) { const s = rng.next(), a = P(x - w + 2 * w * s, y + d, z + 1 + rng.next() * (h - 2)); line(g, a[0], a[1], a[0] + 2 * S, a[1] - 0.6 * S); }
  g.strokeStyle = '#7a5a20'; g.lineWidth = 0.8 * S;
  for (const s of [0.3, 0.7]) { const a = P(x - w + 2 * w * s, y + d, z), b = P(x - w + 2 * w * s, y + d, z + h), c = P(x - w + 2 * w * s, y - d, z + h); line(g, a[0], a[1], b[0], b[1]); line(g, b[0], b[1], c[0], c[1]); }
}
function railFence(B, pts, h = 10) {
  const { g, P, S } = B;
  for (let q = 0; q < pts.length - 1; q++) {
    const [x0, y0] = pts[q], [x1, y1] = pts[q + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.45));
    for (let k = 0; k <= n; k++) post(B, lerp(x0, x1, k / n), lerp(y0, y1, k / n), 0, h + 1, 1.6);
    for (const z of [h * 0.45, h]) { const a = P(x0, y0, z), b = P(x1, y1, z); g.strokeStyle = '#3a2414'; g.lineWidth = 1.7 * S; line(g, a[0], a[1], b[0], b[1]); g.strokeStyle = '#8a6440'; g.lineWidth = 0.7 * S; line(g, a[0], a[1] - 0.4 * S, b[0], b[1] - 0.4 * S); }
  }
}
/** Archery Range: an open shed with bows and quivers, two straw targets, hay bales and a rail fence. */
function makeArcheryRange(col) {
  const B = bCanvas(3, 3, 78, 9292), { g, P, S, rng } = B;
  bShadow(B, [[0.25, 0.3, 1.65, 1.2, 44]], [[2.2, 0.6, 22], [2.8, 0.6, 22]], 0.36);
  polyPath(g, [P(0.1, 0.1, 0), P(2.9, 0.1, 0), P(2.9, 2.9, 0), P(0.1, 2.9, 0)]); g.fillStyle = 'rgba(176,150,96,0.34)'; g.fill();
  for (let q = 0; q < 170; q++) { const p = P(0.2 + rng.next() * 2.6, 0.2 + rng.next() * 2.6, 0); g.fillStyle = rng.next() < 0.5 ? 'rgba(120,96,56,0.4)' : 'rgba(226,206,150,0.4)'; g.fillRect(p[0], p[1], 1.3 * S, 0.8 * S); }
  // a shooting line marked with pegs and a rope
  { const a = P(0.3, 2.3, 2), b = P(2.7, 2.3, 2); g.strokeStyle = 'rgba(240,230,200,0.8)'; g.lineWidth = 0.9 * S; line(g, a[0], a[1], b[0], b[1]); for (const x of [0.3, 1.1, 1.9, 2.7]) post(B, x, 2.3, 0, 4, 1.4); }
  // the shed: plank back wall, open front, lean-to roof
  plankFace(g, P, [0.3, 0.4, 0], [1.3, 0, 0], [0, 0, 38], 0.96, rng);
  plankFace(g, P, [1.6, 1.2, 0], [0, -0.8, 0], [0, 0, 26], 0.66, rng);
  // bows and quivers hung on the back wall, a barrel of arrows
  for (let q = 0; q < 4; q++) {
    const x = 0.45 + q * 0.2, a = P(x, 0.42, 30), b = P(x, 0.42, 12);
    g.strokeStyle = '#5a3a20'; g.lineWidth = 1.6 * S; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(a[0] + 5 * S, (a[1] + b[1]) / 2, b[0], b[1]); g.stroke();
    g.strokeStyle = 'rgba(240,236,220,0.9)'; g.lineWidth = 0.5 * S; line(g, a[0], a[1], b[0], b[1]);
  }
  for (const x of [1.3, 1.45]) { const a = P(x, 0.42, 26), b = P(x, 0.42, 12); g.strokeStyle = '#6a4424'; g.lineWidth = 3.4 * S; line(g, a[0], a[1], b[0], b[1]); g.strokeStyle = '#efe6d2'; g.lineWidth = 1 * S; line(g, a[0] - 1 * S, a[1] - 1 * S, a[0] - 1 * S, a[1] - 4 * S); line(g, a[0] + 1 * S, a[1] - 1 * S, a[0] + 1 * S, a[1] - 4 * S); }
  { const p = P(0.6, 0.85, 0); drawBarrel(g, p[0], p[1], rng); for (let q = 0; q < 5; q++) { g.strokeStyle = '#8a6a42'; g.lineWidth = 0.8 * S; line(g, p[0] - 2 * S + q * S, p[1] - 10 * S, p[0] - 3 * S + q * 1.5 * S, p[1] - 16 * S); g.strokeStyle = '#efe6d2'; g.lineWidth = 1.4 * S; line(g, p[0] - 3 * S + q * 1.5 * S, p[1] - 16 * S, p[0] - 3 * S + q * 1.5 * S, p[1] - 18 * S); } }
  post(B, 0.32, 1.2, 0, 27); post(B, 1.58, 1.2, 0, 27);
  thatchFace(g, P, [[0.18, 1.34, 26], [1.72, 1.34, 26], [1.72, 0.3, 42], [0.18, 0.3, 42]], [0, 1, -0.6], 0.95, rng, Object.assign({ courses: false }, SHINGLE));
  polyPath(g, [P(1.72, 1.34, 26), P(1.72, 0.3, 42), P(1.72, 0.3, 39), P(1.72, 1.34, 23)]); g.fillStyle = '#3a2414'; g.fill();
  // targets and bales
  hayBale(B, 2.05, 0.42); hayBale(B, 2.6, 0.42); hayBale(B, 2.32, 0.42, 8);
  strawTarget(B, 2.05, 0.75, col); strawTarget(B, 2.6, 0.75, col);
  railFence(B, [[2.9, 0.2], [2.9, 2.9], [0.2, 2.9]]);
  hayBale(B, 0.55, 2.62);
  bPole(B, 0.2, 1.5, 0, 60, 'pennant');
  return bFinish(B, [[0.1, 0.1, 0], [2.9, 0.1, 0], [2.9, 2.9, 0], [0.1, 2.9, 0], [0.18, 0.3, 44], [1.72, 0.3, 44], [1.72, 1.34, 28], [0.2, 1.5, 62], [2.05, 0.75, 22], [2.6, 0.75, 22], [2.9, 2.9, 12], [2.9, 0.2, 12]]);
}
/** Stable: a thatched barn with stalls and half doors, horses looking out, a trough, hay and a paddock fence. */
function makeStable(col) {
  const B = bCanvas(3, 3, 96, 9393), { g, P, S, rng } = B;
  bShadow(B, [[0.3, 0.3, 2.7, 1.65, 66]], [[2.4, 2.3, 12]]);
  polyPath(g, [P(0.15, 1.6, 0), P(2.9, 1.6, 0), P(2.9, 2.9, 0), P(0.15, 2.9, 0)]); g.fillStyle = 'rgba(112,86,50,0.4)'; g.fill();
  for (let q = 0; q < 120; q++) { const p = P(0.2 + rng.next() * 2.6, 1.7 + rng.next() * 1.1, 0); g.fillStyle = rng.next() < 0.6 ? 'rgba(214,186,104,0.6)' : 'rgba(80,60,34,0.45)'; g.fillRect(p[0], p[1], 1.8 * S, 0.7 * S); }
  const { top } = hallAlongX(B, 0.3, 0.3, 2.7, 1.65, 28, 30, {
    foot: 0, loft: true,
    front: { posts: [0, 0.25, 0.5, 0.75, 1], braces: [] },
    side: { posts: [0, 0.5, 1], braces: [[0, 0.05, 0.5, 0.45], [1, 0.05, 0.5, 0.45]] },
  });
  // four stalls along the front: dark openings over half doors, a horse in two of them
  const horse = ['#6a4426', '#3a2818', '#a07448', '#d8d0c0'];
  for (let q = 0; q < 4; q++) {
    const x0 = 0.42 + q * 0.6, x1 = x0 + 0.36, y = 1.65;
    polyPath(g, [P(x0, y, 10), P(x1, y, 10), P(x1, y, 24), P(x0, y, 24)]); g.fillStyle = '#1e140c'; g.fill();
    if (q === 0 || q === 2) {
      const hc = horse[(q + col.id.length) % horse.length], m = P((x0 + x1) / 2, y + 0.02, 16);
      g.fillStyle = hc; g.beginPath(); g.ellipse(m[0] + 1 * S, m[1] - 2 * S, 3.6 * S, 5.4 * S, -0.25, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(m[0] - 1.2 * S, m[1] + 3.2 * S, 2.6 * S, 2 * S, -0.3, 0, TAU); g.fill();
      g.fillStyle = shade(hc, 0.6); polyPath(g, [[m[0] - 1 * S, m[1] - 7 * S], [m[0] + 0.2 * S, m[1] - 10.5 * S], [m[0] + 1.2 * S, m[1] - 6.6 * S]]); g.fill();
      g.fillStyle = '#120a06'; circle(g, m[0] - 0.4 * S, m[1] - 3 * S, 0.7 * S); g.fill();
      g.fillStyle = col.main; g.fillRect(m[0] - 2.6 * S, m[1] - 1 * S, 5 * S, 1.2 * S);
    }
    plankFace(g, P, [x0, y + 0.01, 0], [x1 - x0, 0, 0], [0, 0, 11], 0.9, rng, '#7a5634');
    g.strokeStyle = '#3a2414'; g.lineWidth = 1.2 * S; { const a = P(x0, y + 0.01, 1), b = P(x1, y + 0.01, 10); line(g, a[0], a[1], b[0], b[1]); }
  }
  thatchFace(g, P, [[0.2, 0.2, top], [2.8, 0.2, top], [2.8, 0.975, top + 30], [0.2, 0.975, top + 30]], [0, -1, -44], 0.78, rng);
  thatchFace(g, P, [[0.2, 1.75, top], [2.8, 1.75, top], [2.8, 0.975, top + 30], [0.2, 0.975, top + 30]], [0, 1, -44], 1.0, rng);
  { const a = P(0.2, 0.975, top + 31), b = P(2.8, 0.975, top + 31); g.strokeStyle = '#5a3f16'; g.lineWidth = 3 * S; line(g, a[0], a[1], b[0], b[1]); }
  // a water trough and a hay pile
  {
    const x0 = 0.6, x1 = 1.25, y0 = 2.0, y1 = 2.16, h = 6;
    polyPath(g, [P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, h), P(x0, y1, h)]); g.fillStyle = '#6a4a2c'; g.fill();
    polyPath(g, [P(x1, y1, 0), P(x1, y0, 0), P(x1, y0, h), P(x1, y1, h)]); g.fillStyle = '#4a321c'; g.fill();
    polyPath(g, [P(x0 + 0.03, y0 + 0.03, h), P(x1 - 0.03, y0 + 0.03, h), P(x1 - 0.03, y1 - 0.03, h), P(x0 + 0.03, y1 - 0.03, h)]); g.fillStyle = '#5a8aa8'; g.fill();
    g.fillStyle = 'rgba(255,255,255,0.4)'; const p = P(0.9, 2.07, h); g.fillRect(p[0], p[1], 5 * S, 0.8 * S);
  }
  for (let q = 0; q < 50; q++) { const p = P(2.05 + rng.next() * 0.4, 2.05 + rng.next() * 0.3, 0), hh = (1 - Math.hypot(rng.next() - 0.5, 0)) * 10; g.strokeStyle = rng.next() < 0.5 ? '#e2c372' : '#b08a3a'; g.lineWidth = 0.9 * S; line(g, p[0], p[1] - hh * S * 0.4, p[0] + (rng.next() - 0.5) * 6 * S, p[1] - hh * S); }
  hayBale(B, 1.7, 2.1);
  railFence(B, [[0.2, 2.85], [2.85, 2.85], [2.85, 1.75]]);
  bPole(B, 2.8, 1.8, 0, 62, 'hang');
  return bFinish(B, [[0.3, 0.3, 0], [2.7, 0.3, 0], [2.7, 1.65, 0], [0.3, 1.65, 0], [0.2, 0.2, 28], [2.8, 0.2, 28], [2.8, 1.75, 28], [0.2, 1.75, 28],
    [0.2, 0.975, 60], [2.8, 0.975, 60], [2.8, 1.8, 66], [0.2, 2.85, 0], [2.85, 2.85, 0], [2.85, 2.85, 12]]);
}

/* ---------- construction stages and rubble, for any footprint ---------- */
function groundPatch(B, inset, col, alpha, dots) {
  const { g, P, S, rng, w, h } = B;
  polyPath(g, [P(inset, inset, 0), P(w - inset, inset, 0), P(w - inset, h - inset, 0), P(inset, h - inset, 0)]);
  g.fillStyle = col; g.globalAlpha = alpha; g.fill(); g.globalAlpha = 1;
  for (let q = 0; q < dots * w * h; q++) {
    const p = P(inset + rng.next() * (w - 2 * inset), inset + rng.next() * (h - 2 * inset), 0);
    g.fillStyle = rng.next() < 0.5 ? 'rgba(60,40,20,0.35)' : 'rgba(200,170,120,0.3)'; g.fillRect(p[0], p[1], 1.4 * S, 0.9 * S);
  }
}
function makeFoundation(w, h) {
  const B = bCanvas(w, h, 30, 900 + w * 7 + h), { g, P, S, rng } = B, m = 0.14;
  groundPatch(B, 0.06, '#7a5a38', 0.75, 40);
  // marker string between corner stakes
  const corners = [[m, m], [w - m, m], [w - m, h - m], [m, h - m]];
  g.strokeStyle = 'rgba(250,240,210,0.85)'; g.lineWidth = 0.8 * S;
  polyPath(g, corners.map(([x, y]) => P(x, y, 5))); g.stroke();
  // squared stones laid along the outline
  const block = (x, y) => {
    const s = 0.09, z = 4;
    polyPath(g, [P(x - s, y - s, z), P(x + s, y - s, z), P(x + s, y + s, z), P(x - s, y + s, z)]); g.fillStyle = '#c4bcac'; g.fill();
    polyPath(g, [P(x - s, y + s, 0), P(x + s, y + s, 0), P(x + s, y + s, z), P(x - s, y + s, z)]); g.fillStyle = '#958d7e'; g.fill();
    polyPath(g, [P(x + s, y + s, 0), P(x + s, y - s, 0), P(x + s, y - s, z), P(x + s, y + s, z)]); g.fillStyle = '#6e685c'; g.fill();
  };
  for (let x = m + 0.2; x < w - m - 0.1; x += 0.24) { block(x, m + 0.05); block(x, h - m - 0.05); }
  for (let y = m + 0.3; y < h - m - 0.1; y += 0.24) { block(m + 0.05, y); block(w - m - 0.05, y); }
  for (const [x, y] of corners) post(B, x, y, 0, 10, 1.6);
  // a stack of planks
  for (let q = 0; q < 4; q++) {
    const z = 1.6 * q + 1.5, y = h * 0.55;
    const a = P(w * 0.3, y, z), b = P(w * 0.62, y, z);
    g.strokeStyle = q % 2 ? '#a77d4c' : '#8a6440'; g.lineWidth = 3 * S; g.lineCap = 'butt'; line(g, a[0], a[1], b[0], b[1]); g.lineCap = 'round';
  }
  return bFinish(B, corners.map(([x, y]) => [x, y, 0]).concat([[m, m, 12], [w - m, h - m, 12]]));
}
function makeScaffold(w, h) {
  const B = bCanvas(w, h, 64, 950 + w * 7 + h), { g, P, S, rng } = B, m = 0.25, top = 34;
  groundPatch(B, 0.06, '#7a5a38', 0.7, 30);
  const x0 = m, y0 = m, x1 = w - m, y1 = h - m;
  bShadow(B, [[x0, y0, x1, y1, top * 0.6]], [], 0.3);
  // back frame first, a little paler
  for (const [a, b] of [[[x0, y0], [x1, y0]], [[x0, y0], [x0, y1]]]) {
    for (let t = 0; t <= 1.001; t += 0.5) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; post(B, x, y, 5, top, 2); }
    const p = P(a[0], a[1], top), q = P(b[0], b[1], top); g.strokeStyle = '#4a301c'; g.lineWidth = 2 * S; line(g, p[0], p[1], q[0], q[1]);
  }
  stoneBox(B, x0, y0, x1, y1, 0, 5);
  // a plank floor on the footing
  for (let q = 0, n = Math.round((x1 - x0) * 7); q < n; q++) {
    const s0 = x0 + ((x1 - x0) * q) / n, s1 = x0 + ((x1 - x0) * (q + 1)) / n;
    polyPath(g, [P(s0 + 0.01, y0, 5), P(s1 - 0.01, y0, 5), P(s1 - 0.01, y1, 5), P(s0 + 0.01, y1, 5)]); g.fillStyle = shade('#9a7448', 0.85 + rng.next() * 0.25); g.fill();
  }
  // half-plastered front walls inside the timber frame
  timberWall(g, P, [x0, y1, 5], [x1 - x0, 0, 0], [0, 0, 12], 0.97, rng, { posts: [0, 0.5, 1] });
  timberWall(g, P, [x1, y1, 5], [0, y0 - y1, 0], [0, 0, 12], 0.7, rng, { posts: [0, 0.5, 1] });
  for (const [a, b, f] of [[[x0, y1], [x1, y1], 0.95], [[x1, y1], [x1, y0], 0.7]]) {
    for (let t = 0; t <= 1.001; t += 0.5) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; post(B, x, y, 17, top, 2.4); }
    const p = P(a[0], a[1], top), q = P(b[0], b[1], top), r = P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, top);
    g.strokeStyle = shade('#4a301c', f); g.lineWidth = 2.6 * S; line(g, p[0], p[1], q[0], q[1]);
    const lo = P(a[0], a[1], 17); g.lineWidth = 1.8 * S; line(g, lo[0], lo[1], r[0], r[1]);
  }
  // scaffolding poles, planks and a ladder outside the front corner
  const sx = x1 + 0.16, sy = y1 + 0.16;
  for (const [x, y] of [[sx, y0 + 0.2], [sx, sy], [x0 + 0.2, sy]]) post(B, x, y, 0, top + 10, 1.5);
  for (const z of [16, top + 2]) {
    g.strokeStyle = '#b08a5a'; g.lineWidth = 2.4 * S; g.lineCap = 'butt';
    let a = P(sx, y0 + 0.2, z), b = P(sx, sy, z); line(g, a[0], a[1], b[0], b[1]);
    a = P(x0 + 0.2, sy, z); b = P(sx, sy, z); line(g, a[0], a[1], b[0], b[1]);
    g.lineCap = 'round';
  }
  {
    const lx = (x0 + x1) / 2, a = P(lx - 0.08, sy + 0.1, 0), b = P(lx - 0.08, sy, top), c = P(lx + 0.08, sy + 0.1, 0), d = P(lx + 0.08, sy, top);
    g.strokeStyle = '#6a4a28'; g.lineWidth = 1.2 * S; line(g, a[0], a[1], b[0], b[1]); line(g, c[0], c[1], d[0], d[1]);
    for (let t = 0.1; t < 1; t += 0.14) line(g, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t);
  }
  return bFinish(B, [[0.06, 0.06, 0], [w - 0.06, 0.06, 0], [w - 0.06, h - 0.06, 0], [0.06, h - 0.06, 0], [x0, y0, top + 4], [x1, y0, top + 4], [sx, sy, top + 10], [x0, y1, top + 4]]);
}
function makeRubble(w, h) {
  const B = bCanvas(w, h, 30, 990 + w * 7 + h), { g, P, S, rng } = B;
  groundPatch(B, 0.1, '#3b2c1f', 0.75, 30);
  const items = [];
  for (let q = 0; q < 30 * w * h; q++) items.push([0.25 + rng.next() * (w - 0.5), 0.25 + rng.next() * (h - 0.5), rng.next()]);
  items.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
  for (const [x, y, k] of items) {
    const p = P(x, y, 0);
    if (k < 0.45) { // stone block
      const s = (2.4 + rng.next() * 2.4) * S;
      polyPath(g, [[p[0] - s, p[1]], [p[0], p[1] - s * 0.5], [p[0] + s, p[1]], [p[0], p[1] + s * 0.5]]); g.fillStyle = '#b4ac9c'; g.fill();
      polyPath(g, [[p[0] - s, p[1]], [p[0], p[1] + s * 0.5], [p[0], p[1] + s * 1.1], [p[0] - s, p[1] + s * 0.6]]); g.fillStyle = '#857e70'; g.fill();
    } else if (k < 0.75) { // broken beam
      const a = rng.next() * TAU, L = (6 + rng.next() * 9) * S;
      g.strokeStyle = '#2e1d10'; g.lineWidth = 2.6 * S; line(g, p[0], p[1], p[0] + Math.cos(a) * L, p[1] + Math.sin(a) * L * 0.5 - 2 * S);
      g.strokeStyle = '#6a4626'; g.lineWidth = 1.2 * S; line(g, p[0], p[1] - 0.5 * S, p[0] + Math.cos(a) * L, p[1] + Math.sin(a) * L * 0.5 - 2.5 * S);
    } else { // thatch scraps
      g.strokeStyle = rng.next() < 0.5 ? '#a8823c' : '#6f521f'; g.lineWidth = 0.9 * S;
      for (let s = 0; s < 5; s++) { const a = rng.next() * TAU; line(g, p[0], p[1], p[0] + Math.cos(a) * 4 * S, p[1] + Math.sin(a) * 2 * S); }
    }
  }
  return bFinish(B, [[0.1, 0.1, 0], [w - 0.1, 0.1, 0], [w - 0.1, h - 0.1, 0], [0.1, h - 0.1, 0], [w / 2, h / 2, 8]]);
}

/* ---------- farms: soil, crops by row, dry soil and a scarecrow ---------- */
const FARM_ROWS = 9;
function farmCanvas(extra) {
  const S = SS, W = 3 * 64 + 8, H = 96 + 8 + extra;
  const c = mkCanvas(W * S, H * S), g = c.getContext('2d'), ox = (96 + 4) * S, oy = (4 + extra) * S;
  const P = (x, y, z = 0) => [ox + (x - y) * 32 * S, oy + (x + y) * 16 * S - z * S];
  return { c, g, P, S, A: P(1.5, 1.5) };
}
function makeFarmSoil(dry) {
  const F = farmCanvas(0), { g, P, S } = F, rng = new RNG(dry ? 1717 : 1616);
  const quad = [P(0.04, 0.04), P(2.96, 0.04), P(2.96, 2.96), P(0.04, 2.96)];
  polyPath(g, quad); g.fillStyle = dry ? '#a48c66' : '#6b4a2b'; g.fill();
  g.save(); polyPath(g, quad); g.clip();
  for (let q = 0; q < 1400; q++) {
    const p = P(rng.next() * 3, rng.next() * 3);
    g.fillStyle = dry ? (rng.next() < 0.5 ? 'rgba(90,70,40,0.25)' : 'rgba(230,210,170,0.25)') : (rng.next() < 0.5 ? 'rgba(40,24,10,0.3)' : 'rgba(150,110,70,0.25)');
    g.fillRect(p[0], p[1], 1.5 * S, 1 * S);
  }
  for (let r = 0; r < FARM_ROWS; r++) {
    const y = (r + 0.5) / 3, a = P(0.12, y), b = P(2.88, y);
    g.strokeStyle = dry ? 'rgba(110,90,60,0.6)' : 'rgba(40,24,10,0.65)'; g.lineWidth = 2.2 * S; line(g, a[0], a[1] + 1 * S, b[0], b[1] + 1 * S);
    g.strokeStyle = dry ? 'rgba(220,200,160,0.5)' : 'rgba(160,118,74,0.55)'; g.lineWidth = 1.4 * S; line(g, a[0], a[1] - 0.8 * S, b[0], b[1] - 0.8 * S);
  }
  if (dry) {
    g.strokeStyle = 'rgba(80,60,36,0.55)'; g.lineWidth = 0.7 * S;
    for (let q = 0; q < 26; q++) { let p = P(rng.next() * 3, rng.next() * 3); g.beginPath(); g.moveTo(p[0], p[1]); for (let s = 0; s < 4; s++) { p = [p[0] + (rng.next() - 0.5) * 9 * S, p[1] + (rng.next() - 0.5) * 4 * S]; g.lineTo(p[0], p[1]); } g.stroke(); }
    for (let q = 0; q < 40; q++) { const p = P(0.2 + rng.next() * 2.6, (Math.floor(rng.next() * FARM_ROWS) + 0.5) / 3); g.strokeStyle = '#7a6440'; g.lineWidth = 0.8 * S; line(g, p[0], p[1], p[0] + (rng.next() - 0.5) * 3 * S, p[1] - 4 * S); }
  }
  g.restore();
  g.strokeStyle = dry ? 'rgba(90,70,40,0.6)' : 'rgba(50,32,14,0.7)'; g.lineWidth = 1.4 * S; polyPath(g, quad); g.stroke();
  return sprite(F.c, F.A[0], F.A[1], S);
}
/** One row of crops at a stage (1 sprouts, 2 green, 3 golden, 4 dry stubble), as its own small sprite so rows can be harvested one by one. */
function makeFarmRow(stage, r) {
  const S = SS, rng = new RNG(2000 + stage * 31 + r), y = (r + 0.5) / 3, hgt = stage === 1 ? 4 : stage === 2 ? 9 : stage === 4 ? 6 : 13;
  const W = 3 * 32 + 14, H = 3 * 16 + hgt + 10, ox = (8 + y * 32) * S, oy = (hgt + 6 - y * 16) * S;
  const c = mkCanvas(W * S, H * S), g = c.getContext('2d');
  const P = (x, yy, z = 0) => [ox + (x - yy) * 32 * S, oy + (x + yy) * 16 * S - z * S];
  g.lineCap = 'round';
  for (let x = 0.16; x < 2.86; x += stage === 1 ? 0.13 : stage === 4 ? 0.11 : 0.085) {
    const p = P(x + (rng.next() - 0.5) * 0.03, y + (rng.next() - 0.5) * 0.06);
    if (stage === 4) {
      // short broken stalks, pale and dry
      for (let s = 0; s < 2; s++) {
        const a = -Math.PI / 2 + (rng.next() - 0.5) * 1.6, L = (2 + rng.next() * 4) * S;
        g.strokeStyle = rng.next() < 0.5 ? '#b49a62' : '#8a7444'; g.lineWidth = 0.8 * S;
        line(g, p[0] + (s - 0.5) * S, p[1], p[0] + (s - 0.5) * S + Math.cos(a) * L, p[1] + Math.sin(a) * L);
      }
    } else if (stage === 1) {
      g.fillStyle = rng.next() < 0.5 ? '#7cc24a' : '#5c9a32';
      g.beginPath(); g.ellipse(p[0] - 1.2 * S, p[1] - 1.6 * S, 1.6 * S, 0.9 * S, -0.5, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(p[0] + 1.2 * S, p[1] - 1.8 * S, 1.6 * S, 0.9 * S, 0.5, 0, TAU); g.fill();
    } else if (stage === 2) {
      for (let s = 0; s < 4; s++) {
        const a = -Math.PI / 2 + (s - 1.5) * 0.45 + (rng.next() - 0.5) * 0.3, L = (6 + rng.next() * 4) * S;
        g.strokeStyle = s % 2 ? '#4f8f2c' : '#76b844'; g.lineWidth = 1.5 * S;
        g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[0] + Math.cos(a) * L * 0.4, p[1] + Math.sin(a) * L * 0.8, p[0] + Math.cos(a) * L, p[1] + Math.sin(a) * L * 0.9); g.stroke();
      }
    } else {
      for (let s = 0; s < 3; s++) {
        const lean = (rng.next() - 0.5) * 3 * S + 1.2 * S, L = (10 + rng.next() * 3) * S, bx = p[0] + (s - 1) * 1.2 * S;
        g.strokeStyle = s % 2 ? '#b8902e' : '#d9b24a'; g.lineWidth = 0.9 * S; line(g, bx, p[1], bx + lean, p[1] - L);
        g.fillStyle = s % 2 ? '#e8c35a' : '#f3d77a';
        g.beginPath(); g.ellipse(bx + lean, p[1] - L - 1.8 * S, 1.1 * S, 2.6 * S, lean / L, 0, TAU); g.fill();
      }
    }
  }
  const A = P(1.5, 1.5);
  return sprite(c, A[0], A[1], S);
}
function makeScarecrow(col) {
  const S = SS, W = 22, H = 38, c = mkCanvas(W * S, H * S), g = c.getContext('2d'), x = 11 * S, y = 36 * S;
  g.lineCap = 'round';
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 3 * S, y, 5 * S, 2 * S, 0, 0, TAU); g.fill();
  g.strokeStyle = '#4a2e18'; g.lineWidth = 1.8 * S; line(g, x, y, x, y - 30 * S); line(g, x - 9 * S, y - 22 * S, x + 9 * S, y - 22 * S);
  polyPath(g, [[x - 5 * S, y - 24 * S], [x + 5 * S, y - 24 * S], [x + 4 * S, y - 12 * S], [x - 4 * S, y - 12 * S]]); g.fillStyle = col.main; g.fill();
  g.strokeStyle = col.dark; g.lineWidth = 0.7 * S; g.stroke();
  g.strokeStyle = '#d9b24a'; g.lineWidth = 0.8 * S;
  for (const s of [-1, 1]) for (let q = 0; q < 3; q++) line(g, x + s * 9 * S, y - 22 * S, x + s * (10 + q) * S, y - (19 + q) * S);
  g.fillStyle = '#e6d6a8'; circle(g, x, y - 27 * S, 3.4 * S); g.fill();
  g.fillStyle = '#b8902e'; g.beginPath(); g.ellipse(x, y - 29.5 * S, 6 * S, 1.6 * S, 0, 0, TAU); g.fill();
  polyPath(g, [[x - 3 * S, y - 30 * S], [x + 3 * S, y - 30 * S], [x + 2 * S, y - 34 * S], [x - 2 * S, y - 34 * S]]); g.fill();
  return sprite(c, x, y, S);
}

/** A small team flag planted where new units gather. */
function makeRallyFlag(col) {
  const S = SS, c = mkCanvas(30 * S, 40 * S), g = c.getContext('2d'), x = 8 * S, y = 37 * S;
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 2 * S, y, 6 * S, 2.2 * S, 0, 0, TAU); g.fill();
  g.strokeStyle = '#2a1a0c'; g.lineWidth = 2.4 * S; line(g, x, y, x, y - 32 * S);
  g.strokeStyle = '#a07a4a'; g.lineWidth = 1 * S; line(g, x - 0.4 * S, y, x - 0.4 * S, y - 32 * S);
  polyPath(g, [[x + 1 * S, y - 32 * S], [x + 20 * S, y - 28 * S], [x + 15 * S, y - 23.5 * S], [x + 20 * S, y - 19 * S], [x + 1 * S, y - 19 * S]]);
  g.fillStyle = col.main; g.fill(); g.strokeStyle = col.dark; g.lineWidth = 1 * S; g.stroke();
  g.fillStyle = col.light; polyPath(g, [[x + 1 * S, y - 31 * S], [x + 12 * S, y - 29 * S], [x + 1 * S, y - 27 * S]]); g.fill();
  g.fillStyle = '#e2b84a'; circle(g, x, y - 33 * S, 1.6 * S); g.fill();
  return sprite(c, x, y, S);
}

/* ---------- icons for building and command buttons ---------- */
function iconFromSprite(sp) {
  const Z = 64, c = mkCanvas(Z, Z), g = c.getContext('2d');
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of sp.hitPoly || [[-50, -50], [50, 20]]) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const k = Math.min((Z - 4) / (x1 - x0), (Z - 4) / (y1 - y0));
  const cx = Z / 2 - ((x0 + x1) / 2) * k, cy = Z / 2 - ((y0 + y1) / 2) * k;
  g.imageSmoothingQuality = 'high';
  g.drawImage(sp.c, cx - (sp.ax / sp.s) * k, cy - (sp.ay / sp.s) * k, (sp.w / sp.s) * k, (sp.h / sp.s) * k);
  return c;
}
function makeCmdIcon(name) {
  const Z = 64, c = mkCanvas(Z, Z), g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  const outline = (w = 3) => { g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = w; g.stroke(); };
  switch (name) {
    case 'build': { // a hammer over a stack of planks
      for (let q = 0; q < 3; q++) { g.beginPath(); g.rect(8, 44 - q * 7, 40, 6); g.fillStyle = q % 2 ? '#c9965a' : '#a77442'; g.fill(); outline(2); }
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 8; line(g, 22, 52, 50, 14);
      g.strokeStyle = '#a07a4a'; g.lineWidth = 4.5; line(g, 22, 52, 50, 14);
      polyPath(g, [[40, 6], [58, 18], [53, 25], [35, 13]]); g.fillStyle = '#c4c8cf'; g.fill(); outline(2.5);
      break;
    }
    case 'train': { // a villager with a plus
      g.beginPath(); g.arc(26, 18, 9, 0, TAU); g.fillStyle = '#f2d2a6'; g.fill(); outline(2.5);
      g.beginPath(); g.arc(26, 15, 9.5, Math.PI * 1.05, Math.PI * 1.95); g.fillStyle = '#6a4524'; g.fill();
      g.beginPath(); g.moveTo(10, 60); g.quadraticCurveTo(10, 30, 26, 30); g.quadraticCurveTo(42, 30, 42, 60); g.closePath(); g.fillStyle = '#5b7fc4'; g.fill(); outline(2.5);
      g.beginPath(); g.arc(48, 44, 11, 0, TAU); g.fillStyle = '#6fbf4a'; g.fill(); outline(2.5);
      g.strokeStyle = '#fff7df'; g.lineWidth = 4; line(g, 48, 37, 48, 51); line(g, 41, 44, 55, 44);
      break;
    }
    case 'rally': { // a flag on a pole planted in the ground
      g.beginPath(); g.ellipse(26, 56, 14, 4, 0, 0, TAU); g.fillStyle = 'rgba(60,40,20,0.6)'; g.fill();
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 7; line(g, 22, 58, 22, 8);
      g.strokeStyle = '#a07a4a'; g.lineWidth = 3.5; line(g, 22, 58, 22, 8);
      polyPath(g, [[23, 9], [54, 15], [44, 22], [54, 30], [23, 30]]); g.fillStyle = '#e2b84a'; g.fill(); outline(2.5);
      break;
    }
    case 'reseed': { // a wheat ear and a circling arrow
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 8; g.beginPath(); g.arc(32, 34, 21, -0.4, Math.PI * 1.45); g.stroke();
      g.strokeStyle = '#7fc35a'; g.lineWidth = 4; g.stroke();
      polyPath(g, [[52, 18], [58, 34], [44, 30]]); g.fillStyle = '#7fc35a'; g.fill(); outline(2);
      g.strokeStyle = '#8a6a2a'; g.lineWidth = 2.5; line(g, 32, 50, 32, 18);
      for (let q = 0; q < 4; q++) for (const s of [-1, 1]) { g.beginPath(); g.ellipse(32 + s * 4, 22 + q * 6, 3, 5, s * 0.5, 0, TAU); g.fillStyle = '#f0c95a'; g.fill(); g.strokeStyle = 'rgba(20,10,2,0.7)'; g.lineWidth = 1.2; g.stroke(); }
      break;
    }
    case 'amove': { // a sword pointing forward with a marching arrow
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 8; line(g, 10, 54, 34, 30);
      g.strokeStyle = '#d9dde3'; g.lineWidth = 4.5; line(g, 10, 54, 34, 30);
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 7; line(g, 6, 44, 20, 58);
      g.strokeStyle = '#c9a24a'; g.lineWidth = 3.5; line(g, 6, 44, 20, 58);
      polyPath(g, [[30, 18], [56, 8], [46, 34]]); g.fillStyle = '#ff7a52'; g.fill(); outline(2.5);
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 8; line(g, 32, 32, 46, 20); g.strokeStyle = '#ff7a52'; g.lineWidth = 4; line(g, 32, 32, 46, 20);
      break;
    }
    case 'patrol': { // two arrows chasing each other round a loop
      for (const [a0, a1, col] of [[-0.3, 2.6, '#7ac8ff'], [2.85, 5.75, '#7ac8ff']]) {
        g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 9; g.beginPath(); g.ellipse(32, 32, 22, 15, 0, a0, a1); g.stroke();
        g.strokeStyle = col; g.lineWidth = 4.5; g.beginPath(); g.ellipse(32, 32, 22, 15, 0, a0, a1); g.stroke();
        const x = 32 + Math.cos(a1) * 22, y = 32 + Math.sin(a1) * 15, tx = -Math.sin(a1) * 22, ty = Math.cos(a1) * 15, l = Math.hypot(tx, ty), ux = tx / l, uy = ty / l;
        polyPath(g, [[x + ux * 9, y + uy * 9], [x - uy * 8, y + ux * 8], [x + uy * 8, y - ux * 8]]); g.fillStyle = col; g.fill(); outline(2);
      }
      break;
    }
    case 'stance': { // a kite shield with a sword behind it
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 7; line(g, 46, 6, 46, 58); g.strokeStyle = '#d9dde3'; g.lineWidth = 3.5; line(g, 46, 6, 46, 54);
      g.strokeStyle = '#c9a24a'; g.lineWidth = 4; line(g, 38, 46, 54, 46);
      g.beginPath(); g.moveTo(10, 12); g.lineTo(38, 12); g.lineTo(38, 30); g.quadraticCurveTo(38, 48, 24, 58); g.quadraticCurveTo(10, 48, 10, 30); g.closePath();
      g.fillStyle = '#5b7fc4'; g.fill(); outline(3);
      g.strokeStyle = '#f2e6c8'; g.lineWidth = 3.5; line(g, 24, 15, 24, 52); line(g, 13, 28, 35, 28);
      break;
    }
    case 'formation': { // soldiers in rows
      for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) {
        const x = 12 + q * 13 + (r % 2) * 3, y = 16 + r * 15;
        g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fillStyle = r === 0 ? '#e07a4a' : r === 1 ? '#d8b866' : '#7ac8ff'; g.fill(); outline(2);
      }
      break;
    }
    case 'garrison': case 'ungarrison': { // a tower with an arrow going in or out of its door
      polyPath(g, [[10, 58], [10, 20], [16, 20], [16, 12], [22, 12], [22, 20], [28, 20], [28, 12], [34, 12], [34, 20], [40, 20], [40, 58]]);
      g.fillStyle = '#a39a89'; g.fill(); outline(3);
      g.strokeStyle = 'rgba(40,30,20,0.5)'; g.lineWidth = 1.5; for (const y of [30, 40, 50]) line(g, 12, y, 38, y);
      g.beginPath(); g.moveTo(19, 58); g.lineTo(19, 44); g.arc(25, 44, 6, Math.PI, 0); g.lineTo(31, 58); g.closePath(); g.fillStyle = '#2a1c12'; g.fill();
      const out = name === 'ungarrison', y = 46, a = out ? 30 : 60, b = out ? 60 : 30, dir = out ? 1 : -1;
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 9; line(g, a, y, b - dir * 6, y);
      g.strokeStyle = out ? '#ffd36a' : '#9fe08a'; g.lineWidth = 4.5; line(g, a, y, b - dir * 6, y);
      polyPath(g, [[b + dir * 2, y], [b - dir * 9, y - 9], [b - dir * 9, y + 9]]); g.fillStyle = out ? '#ffd36a' : '#9fe08a'; g.fill(); outline(2);
      break;
    }
    case 'unload': { // a ship's hull with an arrow stepping off it onto the shore
      polyPath(g, [[2, 58], [30, 58], [30, 50], [62, 44], [62, 62], [2, 62]]); g.fillStyle = '#8a9a5a'; g.fill(); outline(2);
      g.beginPath(); g.moveTo(4, 40); g.lineTo(36, 40); g.quadraticCurveTo(34, 54, 20, 56); g.quadraticCurveTo(8, 56, 4, 40); g.closePath();
      g.fillStyle = '#8a6440'; g.fill(); outline(2.5);
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 5; line(g, 18, 40, 18, 8); g.strokeStyle = '#6a4a2c'; g.lineWidth = 2.5; line(g, 18, 40, 18, 8);
      polyPath(g, [[19, 10], [32, 16], [32, 34], [19, 34]]); g.fillStyle = '#efe2c2'; g.fill(); outline(2);
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 9; line(g, 30, 30, 50, 30);
      g.strokeStyle = '#ffd36a'; g.lineWidth = 4.5; line(g, 30, 30, 50, 30);
      polyPath(g, [[60, 30], [49, 21], [49, 39]]); g.fillStyle = '#ffd36a'; g.fill(); outline(2);
      break;
    }
    case 'back': {
      g.beginPath(); g.moveTo(44, 12); g.lineTo(20, 32); g.lineTo(44, 52);
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 13; g.stroke(); g.strokeStyle = '#f6e7c1'; g.lineWidth = 7; g.stroke();
      break;
    }
    case 'confirm': {
      g.beginPath(); g.moveTo(12, 34); g.lineTo(26, 48); g.lineTo(52, 16);
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 14; g.stroke(); g.strokeStyle = '#8fe06a'; g.lineWidth = 8; g.stroke();
      break;
    }
    case 'cancel': {
      for (const [a, b, cc, d] of [[16, 16, 48, 48], [48, 16, 16, 48]]) {
        g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 13; line(g, a, b, cc, d);
        g.strokeStyle = '#e8735c'; g.lineWidth = 8; line(g, a, b, cc, d);
      }
      break;
    }
    case 'lock': case 'unlock': { // a padlock, shut or with its shackle swung open
      const open = name === 'unlock';
      g.beginPath();
      if (open) { g.moveTo(22, 30); g.lineTo(22, 18); g.arc(32, 18, 10, Math.PI, 0); g.lineTo(42, 14); }
      else { g.moveTo(22, 32); g.lineTo(22, 22); g.arc(32, 22, 10, Math.PI, 0); g.lineTo(42, 32); }
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 10; g.stroke(); g.strokeStyle = '#c4c8cf'; g.lineWidth = 5; g.stroke();
      g.beginPath(); g.rect(14, 30, 36, 28); g.fillStyle = open ? '#8fe06a' : '#e2b84a'; g.fill(); outline(3);
      g.beginPath(); g.arc(32, 41, 4, 0, TAU); g.fillStyle = '#3a2410'; g.fill(); g.fillRect(30, 42, 4, 9);
      break;
    }
    case 'more': { // three pages fanned out with an arrow
      for (let q = 0; q < 3; q++) { g.beginPath(); g.rect(8 + q * 7, 12 + q * 5, 28, 36); g.fillStyle = ['#c9b48a', '#dcc89c', '#f1e4c2'][q]; g.fill(); outline(2.5); }
      polyPath(g, [[42, 26], [58, 38], [42, 50]]); g.fillStyle = '#ffd36a'; g.fill(); outline(2.5);
      break;
    }
    case 'turn': { // a curved arrow turning a quarter round
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 11; g.beginPath(); g.arc(32, 34, 18, Math.PI * 0.9, Math.PI * 2.1); g.stroke();
      g.strokeStyle = '#7ac8ff'; g.lineWidth = 6; g.stroke();
      polyPath(g, [[56, 26], [52, 46], [38, 34]]); g.fillStyle = '#7ac8ff'; g.fill(); outline(2.5);
      g.beginPath(); g.rect(24, 28, 16, 16); g.fillStyle = '#a39a89'; g.fill(); outline(2);
      break;
    }
    default: break;
  }
  return c;
}

/* ---------- cache ---------- */
const BuildArt = {
  sprites: {}, stage: {}, rubble: {}, icons: {}, ready: false,
  init() {
    this.sprites = {}; this.stage = {}; this.rubble = {};
    this.sails = makeMillSails();
    this.farm = { soil: makeFarmSoil(false), dry: makeFarmSoil(true), rows: [null, [], [], []] };
    this.farm.rows.push([]);
    for (let s = 1; s <= 4; s++) for (let r = 0; r < FARM_ROWS; r++) this.farm.rows[s].push(makeFarmRow(s, r));
    this.rallyFlags = {};
    // farms are drawn flat under everything; this is only their tap outline
    const fp = [[0, 0], [3, 0], [3, 3], [0, 3]].map(([x, y]) => [(x - y) * 32 - 0, (x + y) * 16 - 48]);
    this.farmPick = { hitPoly: fp.map(([x, y]) => [x, y]), hit: [-96, -48, 96, 48], c: this.farm.soil.c, ax: this.farm.soil.ax, ay: this.farm.soil.ay, s: SS, w: this.farm.soil.w, h: this.farm.soil.h };
    this.scarecrows = {};
    this.ready = true;
  },
  /** The finished building in a team colour (drawn the first time it is needed). */
  get(type, col, age = 1) {
    const key = `${type}|${col.id}|${age}`;
    let sp = this.sprites[key];
    if (!sp) {
      const make = {
        house: makeHouse, mill: makeMill, lumberCamp: makeLumberCamp, miningCamp: makeMiningCamp, barracks: makeBarracks, archeryRange: makeArcheryRange, stable: makeStable,
        blacksmith: makeBlacksmith, watchTower: makeWatchTower, castle: makeCastle, siegeWorkshop: makeSiegeWorkshop, university: makeUniversity, wonder: makeWonder, market: makeMarket, monastery: makeMonastery, dock: makeDock,
        palisade: (c) => makeWallPiece('palisade', 0, c), stoneWall: (c) => makeWallPiece('stoneWall', 0, c), gate: (c) => makeGate(true, 'shut', c), gateB: (c) => makeGate(false, 'shut', c),
      }[type];
      // buildings of a later age are never drawn in an earlier age's style
      const look = Math.max(age, CONFIG.buildings[type] ? CONFIG.buildings[type].age || 1 : 1);
      const keep = BSTYLE.age, keepC = BSTYLE.col, keepF = BSTYLE.fac;
      BSTYLE.age = look; BSTYLE.col = col; BSTYLE.fac = col.fac || 'river';
      try { sp = this.sprites[key] = make ? make(col) : Art.getTownHall(col, look); } finally { BSTYLE.age = keep; BSTYLE.col = keepC; BSTYLE.fac = keepF; }
    }
    return sp;
  },
  /** A wall piece that joins its neighbours (mask: one bit per direction), or a gate as it stands now. */
  piece(type, col, age, mask) {
    const key = `w|${type}|${col.id}|${age}|${mask}`;
    let sp = this.sprites[key];
    if (!sp) {
      const keep = BSTYLE.age, keepC = BSTYLE.col, keepF = BSTYLE.fac;
      BSTYLE.age = Math.max(age, type === 'palisade' ? 1 : 2); BSTYLE.col = col; BSTYLE.fac = col.fac || 'river';
      try { sp = this.sprites[key] = type === 'gate' || type === 'gateB' ? makeGate(type === 'gate', mask, col) : makeWallPiece(type, mask, col); } finally { BSTYLE.age = keep; BSTYLE.col = keepC; BSTYLE.fac = keepF; }
    }
    return sp;
  },
  /** Which neighbours a wall piece joins: other walls of its kind, gates and towers of the same owner. */
  wallMask(e, world) {
    const N = world.map.N, map = world.map;
    let m = 0;
    for (let q = 0; q < 8; q++) {
      const [dx, dy] = WALL_DIRS[q], i = e.i + dx, j = e.j + dy;
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const id = map.blocker[j * N + i], o = id >= 0 ? world.entities[id] : null;
      if (!o || o.kind !== KIND.BUILDING || o.dead || o.owner !== e.owner) continue;
      const d = CONFIG.buildings[o.type];
      if (o.type === e.type || d.gate || o.type === 'watchTower' || (d.wall && CONFIG.buildings[e.type].wall)) m |= 1 << q;
    }
    // diagonal joins only where there is no straight join beside them, so corners stay neat
    for (const q of [1, 3, 5, 7]) if (m & (1 << q) && (m & (1 << ((q + 7) % 8)) || m & (1 << ((q + 1) % 8)))) m &= ~(1 << q);
    return m;
  },
  /** Is one of the owner's people close to this gate (so it stands open)? */
  gateState(e, world) {
    if (e.locked) return 'locked';
    if (e.progress < 1 || !Sim.head) return 'shut';
    const r = CONFIG.gates.openRadius;
    let open = false;
    Sim.near(world, e.x, e.y, r + Math.max(e.w, e.h) / 2, (u) => { if (!open && u.owner === e.owner && u.alive && rectDist(u.x, u.y, e.i, e.j, e.w, e.h) < r) open = true; });
    return open ? 'open' : 'shut';
  },
  foundation(w, h) { const k = `f${w}x${h}`; return this.stage[k] || (this.stage[k] = makeFoundation(w, h)); },
  scaffold(w, h) { const k = `s${w}x${h}`; return this.stage[k] || (this.stage[k] = makeScaffold(w, h)); },
  rubbleFor(w, h) { const k = `${w}x${h}`; return this.rubble[k] || (this.rubble[k] = makeRubble(w, h)); },
  scarecrow(col) { return this.scarecrows[col.id] || (this.scarecrows[col.id] = makeScarecrow(col)); },
  rallyFlag(col) { return this.rallyFlags[col.id] || (this.rallyFlags[col.id] = makeRallyFlag(col)); },
  /** The picture for a building as it stands now: foundation, scaffolding or finished. */
  spriteFor(e, world) {
    if (e.type === 'farm') return this.farmPick;
    if (e.progress < 1) return e.progress < CONFIG.construction.stages[0] ? this.foundation(e.w, e.h) : this.scaffold(e.w, e.h);
    const pl = world.players[e.owner], def = CONFIG.buildings[e.type];
    if (def.wall) return this.piece(e.type, pl.style, pl.age, this.wallMask(e, world));
    if (def.gate) return this.piece(e.type, pl.style, pl.age, this.gateState(e, world));
    return this.get(e.type, pl.style, pl.age);
  },
  /** A house has moved on to a new age: its buildings are never shown in the older looks again,
      so those pictures are let go (this keeps picture memory down on the iPad). */
  forgetOlder(col, age) {
    // keys are type|colour|age, or w|type|colour|age|mask for wall pieces and gates (a colour id can itself hold a |)
    const ageIn = (rest) => (rest.startsWith(col.id + '|') ? parseInt(rest.slice(col.id.length + 1), 10) : NaN);
    for (const key of Object.keys(this.sprites)) {
      const p = key.split('|'), wall = p[0] === 'w';
      const a = ageIn(key.slice((wall ? p[0].length + p[1].length + 2 : p[0].length + 1)));
      if (a < age) delete this.sprites[key];
    }
    // the town hall is also kept by the main picture store, keyed colour (age 1) or colour|age
    for (const key of Object.keys(Art.townHall)) {
      const a = key === col.id ? 1 : ageIn(key);
      if (a < age) delete Art.townHall[key];
    }
  },
  /** The build-menu icon if it has been drawn already (or null). */
  iconIfReady(type, col, age = 1) { return this.icons[`${type}|${col.id}|${age}`] || null; },
  /** Data-URL icons for the build menu, in the player's colour. */
  icon(type, col, age = 1) {
    const key = `${type}|${col.id}|${age}`;
    if (!this.icons[key]) {
      let c;
      if (type === 'farm') {
        const F = farmCanvas(14), g = F.g, soil = this.farm.soil;
        g.drawImage(soil.c, F.A[0] - soil.ax, F.A[1] - soil.ay);
        for (const row of this.farm.rows[3]) g.drawImage(row.c, F.A[0] - row.ax, F.A[1] - row.ay);
        const sc = this.scarecrow(col); g.drawImage(sc.c, F.A[0] - 30 * SS - sc.ax, F.A[1] - 10 * SS - sc.ay);
        c = iconFromSprite(sprite(F.c, F.A[0], F.A[1], SS, { hitPoly: [[-96, -48], [96, -48], [96, 48], [-96, 48]] }));
      } else if (CONFIG.buildings[type].wall) c = iconFromSprite(this.piece(type, col, age, 0b10001));
      else c = iconFromSprite(this.get(type, col, age));
      this.icons[key] = c.toDataURL();
    }
    return this.icons[key];
  },
  /** Draws the common buildings for the colours in play ahead of time (called while the game loads). */
  prewarm(world) {
    for (const pl of world.players) {
      for (const t of ['house', 'mill', 'lumberCamp', 'miningCamp', 'barracks', 'archeryRange', 'stable']) this.get(t, pl.style, pl.age || 1);
      // walls and buildings already standing (after a load) are drawn now rather than mid-game
      for (const b of world.entities) if (b && b.kind === KIND.BUILDING && !b.dead && b.owner === pl.id && b.progress >= 1) this.spriteFor(b, world);
    }
    this.foundation(2, 2); this.scaffold(2, 2); this.foundation(3, 3);
  },
};

/** Pictures that will soon be needed are drawn ahead of time, one at a time between frames,
    so nothing stalls when they are needed: when a house starts researching its next age,
    its buildings (and, for you, the build menu) are redrawn in that age's look in the background. */
const ArtPrep = {
  q: [], keys: new Set(),
  add(key, fn) { if (this.keys.has(key)) return; this.keys.add(key); this.q.push([key, fn]); },
  /** Draws pictures from the queue for up to ms milliseconds (always at least one). */
  work(ms) {
    const end = performance.now() + ms;
    while (this.q.length) {
      const [key, fn] = this.q.shift();
      this.keys.delete(key);
      fn();
      if (performance.now() >= end) break;
    }
  },
  clear() { this.q.length = 0; this.keys.clear(); },
  age(world, owner, age) {
    const pl = world.players[owner], col = pl.style;
    const types = new Set();
    for (const b of world.buildings) {
      const def = CONFIG.buildings[b.type];
      if (b.owner === owner && !b.dead && b.type !== 'farm' && !def.wall && !def.gate) types.add(b.type);
    }
    for (const t of types) this.add(`s|${t}|${col.id}|${age}`, () => BuildArt.get(t, col, age));
    if (owner === 0) for (const t of CONFIG.buildMenu) this.add(`i|${t}|${col.id}|${age}`, () => BuildArt.icon(t, col, age));
  },
};
