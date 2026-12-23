/* ==================== RENDERER · KEEPS, WALLS AND WORKSHOPS ==================== */
/* The Banner, Keep and Crown Age buildings: Blacksmith, Watch Tower, Castle, Siege
   Workshop and University; wall pieces that join up with their neighbours; gates
   that open, shut and lock; and the pictures on the research buttons. Stone is
   drawn in the colour of the owner's age (BSTYLE), like every other building. */

/** Shade for a vertical face by which way it faces: +y (lit) 0.97 ... +x (shadow) 0.68. */
function faceShade(nx, ny) { return 0.68 + 0.29 * clamp((ny - nx + 1) / 2, 0, 1); }
/** A vertical stone prism over a convex footprint (tile coords): the faces you can see, then the top. */
function prism(B, pts, z0, z1, opts = {}) {
  const { g, P, rng } = B;
  let cx = 0, cy = 0;
  for (const p of pts) { cx += p[0]; cy += p[1]; }
  cx /= pts.length; cy /= pts.length;
  for (let q = 0; q < pts.length; q++) {
    const a = pts[q], b = pts[(q + 1) % pts.length];
    let nx = b[1] - a[1], ny = -(b[0] - a[0]);
    if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) { nx = -nx; ny = -ny; }
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if (nx + ny <= 0.01) continue;
    const f = faceShade(nx, ny) * (opts.f || 1);
    if (opts.wood) plankFace(g, P, [a[0], a[1], z0], [b[0] - a[0], b[1] - a[1], 0], [0, 0, z1 - z0], f, rng, opts.wood);
    else stoneFace(g, P, [a[0], a[1], z0], [b[0] - a[0], b[1] - a[1], 0], [0, 0, z1 - z0], f, rng);
    if (opts.face) opts.face(a, b, nx, ny, f);
  }
  if (opts.top !== false) {
    polyPath(g, pts.map((p) => P(p[0], p[1], z1)));
    g.fillStyle = shade(opts.topC || (BSTYLE.age >= 4 ? '#cbbd9e' : '#9d9586'), 1.02 * (opts.f || 1)); g.fill();
  }
}
function boxPts(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
function octPts(cx, cy, r) { const o = []; for (let q = 0; q < 8; q++) { const a = ((q + 0.5) / 8) * TAU; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; }
/** Battlements: small stone blocks along the edges of a top, drawn back to front. */
function crenels(B, pts, z, opts = {}) {
  const size = opts.size || 0.07, gap = opts.gap || 0.2, h = opts.h || 6, list = [];
  for (let q = 0; q < pts.length; q++) {
    const a = pts[q], b = pts[(q + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / gap));
    if (opts.skip && opts.skip(a, b)) continue;
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; list.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); }
  }
  list.sort((p, q) => p[0] + p[1] - q[0] - q[1]);
  for (const [x, y] of list) prism(B, boxPts(x - size, y - size, x + size, y + size), z, z + h);
}
/** A cone roof over a round tower (slate or tile in the age's colours). */
function coneRoof(B, cx, cy, r, z, hgt) {
  const { g, P, rng } = B, look = AGE_LOOK[Math.max(2, BSTYLE.age)].roof, apex = P(cx, cy, z + hgt);
  const n = 16, ring = [];
  for (let q = 0; q <= n; q++) { const a = (q / n) * TAU; ring.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  for (let q = 0; q < n; q++) {
    const a = ring[q], b = ring[q + 1], nx = Math.cos(((q + 0.5) / n) * TAU), ny = Math.sin(((q + 0.5) / n) * TAU);
    if (nx + ny < -0.3) continue;
    polyPath(g, [P(a[0], a[1], z), P(b[0], b[1], z), apex]);
    g.fillStyle = shade(look.pal[q % 3 === 0 ? 2 : 1], faceShade(nx, ny) * (0.95 + rng.next() * 0.1)); g.fill();
  }
  g.strokeStyle = 'rgba(20,16,12,0.35)'; g.lineWidth = 0.8 * SS;
  for (let t = 0.25; t < 1; t += 0.25) {
    g.beginPath();
    for (let q = 0; q <= n; q++) { const a = (q / n) * TAU, p = P(cx + Math.cos(a) * r * (1 - t), cy + Math.sin(a) * r * (1 - t), z + hgt * t); if (q) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }
    g.stroke();
  }
  g.fillStyle = look.trim || '#c9a24a'; circle(g, apex[0], apex[1], 1.6 * SS); g.fill();
  return apex;
}
/** A pyramid roof on a square tower. */
function pyramidRoof(B, x0, y0, x1, y1, z, hgt) {
  const { g, P, rng } = B, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  thatchFace(g, P, [[x0, y1, z], [x1, y1, z], [cx, cy, z + hgt]], [0, 1, -hgt / ((y1 - y0) / 2)], 1.0, rng, { courses: false });
  thatchFace(g, P, [[x1, y1, z], [x1, y0, z], [cx, cy, z + hgt]], [1, 0, -hgt / ((x1 - x0) / 2)], 0.7, rng, { courses: false });
}
/** A narrow arrow slit in a face from a to b, at fraction s along it, between heights z0 and z1. */
function slit(g, P, a, b, s, z0, z1) {
  const x = lerp(a[0], b[0], s), y = lerp(a[1], b[1], s), dx = (b[0] - a[0]) * 0.012, dy = (b[1] - a[1]) * 0.012;
  polyPath(g, [P(x - dx, y - dy, z0), P(x + dx, y + dy, z0), P(x + dx, y + dy, z1), P(x - dx, y - dy, z1)]);
  g.fillStyle = '#1a1410'; g.fill();
}
/** The building helpers draw stone in the age's colour; make sure nothing below Keep looks like thatch on stone. */
function roofAge() { return Math.max(2, BSTYLE.age); }

/* ---------- Blacksmith: a smithy with a big chimney, an open forge, an anvil and a quench barrel ---------- */
function makeBlacksmith(col) {
  const B = bCanvas(3, 3, 120, 7373), { g, P, S, rng } = B;
  bShadow(B, [[0.3, 0.3, 2.2, 1.8, 62], [2.2, 0.5, 2.8, 1.3, 34]], [[0.6, 0.65, 100]]);
  // a cinder yard
  polyPath(g, [P(0.2, 1.8, 0), P(2.9, 1.8, 0), P(2.9, 2.9, 0), P(0.2, 2.9, 0)]); g.fillStyle = 'rgba(70,60,52,0.4)'; g.fill();
  for (let q = 0; q < 140; q++) { const p = P(0.25 + rng.next() * 2.6, 1.85 + rng.next() * 1.0, 0); g.fillStyle = rng.next() < 0.5 ? 'rgba(40,34,30,0.5)' : 'rgba(150,140,128,0.4)'; g.fillRect(p[0], p[1], 1.3 * S, 0.8 * S); }
  // the chimney rises at the back corner
  prism(B, boxPts(0.45, 0.5, 0.8, 0.85), 0, 96);
  polyPath(g, [P(0.5, 0.55, 96), P(0.75, 0.55, 96), P(0.75, 0.8, 96), P(0.5, 0.8, 96)]); g.fillStyle = '#1b1510'; g.fill();
  const hall = hallAlongX(B, 0.3, 0.3, 2.2, 1.8, 28, 24, {
    front: { posts: [0, 0.33, 0.66, 1], braces: [[0, 0.05, 0.33, 0.45]], windows: [[0.08, 0.2, 0.55, 0.85]], door: [0.42, 0.62, 0.86] },
    side: { posts: [0, 0.5, 1], windows: [[0.25, 0.42, 0.55, 0.82]] },
    roof: SHINGLE,
  });
  // the open forge shed on the right: stone hearth with glowing coals under a lean-to roof
  prism(B, boxPts(2.3, 0.7, 2.75, 1.25), 0, 13);
  const coal = P(2.52, 0.98, 13.5);
  const glow = g.createRadialGradient(coal[0], coal[1], 0, coal[0], coal[1], 16 * S);
  glow.addColorStop(0, 'rgba(255,200,90,0.95)'); glow.addColorStop(0.35, 'rgba(255,120,40,0.6)'); glow.addColorStop(1, 'rgba(255,90,30,0)');
  g.fillStyle = glow; circle(g, coal[0], coal[1], 16 * S); g.fill();
  for (let q = 0; q < 14; q++) { const p = P(2.36 + rng.next() * 0.34, 0.76 + rng.next() * 0.44, 13.4); g.fillStyle = rng.next() < 0.5 ? '#ffcf5a' : '#e0581e'; circle(g, p[0], p[1], 1.1 * S); g.fill(); }
  prism(B, boxPts(2.3, 0.62, 2.48, 0.8), 13, 46);
  for (const [x, y] of [[2.85, 0.55], [2.85, 1.35]]) post(B, x, y, 0, 30, 2.2);
  thatchFace(g, P, [[2.2, 0.45, 38], [2.2, 1.45, 38], [2.95, 1.45, 28], [2.95, 0.45, 28]], [1, 0, -0.5], 0.72, rng, SHINGLE);
  // the anvil on its stump, a quench barrel and a grindstone
  {
    const st = P(1.55, 2.35, 0);
    g.fillStyle = '#5a3a20'; g.beginPath(); g.ellipse(st[0], st[1] - 3 * S, 5 * S, 2.4 * S, 0, 0, TAU); g.fill();
    g.fillStyle = '#6e4a2a'; g.fillRect(st[0] - 5 * S, st[1] - 9 * S, 10 * S, 6 * S);
    g.fillStyle = '#8a6440'; g.beginPath(); g.ellipse(st[0], st[1] - 9 * S, 5 * S, 2.4 * S, 0, 0, TAU); g.fill();
    polyPath(g, [[st[0] - 7 * S, st[1] - 13 * S], [st[0] + 6 * S, st[1] - 13 * S], [st[0] + 9.5 * S, st[1] - 12 * S], [st[0] + 6 * S, st[1] - 11 * S], [st[0] + 3 * S, st[1] - 9.5 * S],
      [st[0] - 3 * S, st[1] - 9.5 * S], [st[0] - 5 * S, st[1] - 11 * S]]);
    g.fillStyle = '#4a4e55'; g.fill(); g.strokeStyle = '#1a1c20'; g.lineWidth = 0.9 * S; g.stroke();
    g.fillStyle = 'rgba(220,226,235,0.5)'; g.fillRect(st[0] - 6 * S, st[1] - 13.2 * S, 12 * S, 1 * S);
    const hm = P(1.62, 2.3, 14); g.strokeStyle = '#3a2414'; g.lineWidth = 1.2 * S; line(g, hm[0], hm[1], hm[0] + 6 * S, hm[1] - 3 * S);
    g.fillStyle = '#5e636b'; g.fillRect(hm[0] - 1.5 * S, hm[1] - 1.6 * S, 3 * S, 3 * S);
  }
  { const p = P(2.45, 2.0, 0); drawBarrel(g, p[0], p[1], rng); }
  {
    const c = P(0.75, 2.4, 9);
    post(B, 0.62, 2.4, 0, 9, 1.6); post(B, 0.88, 2.4, 0, 9, 1.6);
    g.fillStyle = '#9d9586'; g.beginPath(); g.ellipse(c[0], c[1], 3.2 * S, 7 * S, -0.5, 0, TAU); g.fill(); g.strokeStyle = '#4a4440'; g.lineWidth = 0.9 * S; g.stroke();
    g.fillStyle = '#6e685e'; circle(g, c[0], c[1], 1.2 * S); g.fill();
  }
  // a sword and a shield in the team's colour hung by the door
  wallShield(g, P, 1.0, 1.8, 26, 0.1, col, false);
  bPole(B, 2.95, 2.1, 0, 62, 'pennant');
  const ch = P(0.62, 0.68, 100);
  return bFinish(B, [[0.3, 0.3, 0], [2.9, 0.4, 0], [2.95, 1.5, 0], [2.9, 2.9, 0], [0.2, 2.9, 0], [0.2, 1.9, 0], [0.45, 0.5, 96], [0.8, 0.85, 96], [0.2, 0.2, 38], [2.3, 0.2, 38],
    [0.2, 1.05, hall.ridge], [2.3, 1.05, hall.ridge], [2.95, 1.45, 30], [2.95, 2.1, 60], [0.2, 1.9, 38]], { chimney: [(ch[0] - B.A[0]) / S, (ch[1] - B.A[1]) / S] });
}

/* ---------- Watch Tower: a stone base, a timber or stone fighting top, a pointed roof ---------- */
function makeWatchTower(col) {
  const B = bCanvas(1, 1, 128, 6161), { g, P, S, rng } = B;
  bShadow(B, [[0.12, 0.12, 0.88, 0.88, 100]], [], 0.4);
  const base = boxPts(0.14, 0.14, 0.86, 0.86), top = boxPts(0.06, 0.06, 0.94, 0.94);
  prism(B, base, 0, 54, {
    face: (a, b) => { slit(g, P, a, b, 0.5, 30, 42); },
  });
  // corbels and the overhanging fighting top
  for (let q = 0; q < 5; q++) { const t = 0.15 + q * 0.175; for (const [x, y] of [[0.88, t], [t, 0.88]]) { const p = P(x, y, 54); g.fillStyle = '#6e675c'; g.fillRect(p[0] - 1.3 * S, p[1] - 1 * S, 2.6 * S, 3.4 * S); } }
  const stone = BSTYLE.age >= 3;
  prism(B, top, 56, 78, stone ? { face: (a, b) => { for (const s of [0.3, 0.7]) slit(g, P, a, b, s, 62, 72); } } : { wood: '#8a6440', face: (a, b) => { for (const s of [0.3, 0.7]) slit(g, P, a, b, s, 62, 72); } });
  if (stone) {
    crenels(B, top, 78, { gap: 0.22, size: 0.065, h: 7 });
  } else {
    // a roof on corner posts over the open top
    for (const [x, y] of [[0.08, 0.92], [0.92, 0.92], [0.92, 0.08]]) post(B, x, y, 78, 90, 2);
    pyramidRoof(B, -0.02, -0.02, 1.02, 1.02, 90, 34);
  }
  if (stone) pyramidRoof(B, 0.16, 0.16, 0.84, 0.84, 84, 30);
  // the team's shield over the door, the door itself
  wallShield(g, P, 0.5, 0.86, 44, 0.1, col, false);
  { const a = P(0.4, 0.86, 0), b = P(0.6, 0.86, 0), c = P(0.6, 0.86, 20), d = P(0.4, 0.86, 20); polyPath(g, [a, b, c, d]); g.fillStyle = '#3e2716'; g.fill(); g.strokeStyle = '#1e130a'; g.lineWidth = 1 * S; g.stroke(); }
  bPole(B, 0.5, 0.5, stone ? 112 : 122, stone ? 134 : 140, 'pennant');
  return bFinish(B, [[0.14, 0.14, 0], [0.86, 0.14, 0], [0.86, 0.86, 0], [0.14, 0.86, 0], [0.06, 0.06, 78], [0.94, 0.06, 78], [0.94, 0.94, 78], [0.06, 0.94, 78], [0.5, 0.5, stone ? 114 : 124]]);
}

/* ---------- Castle: curtain walls, four corner towers, a tall keep and a gatehouse ---------- */
function makeCastle(col) {
  const B = bCanvas(4, 4, 140, 4848), { g, P, S, rng } = B;
  bShadow(B, [[0.2, 0.2, 3.8, 3.8, 46], [1.25, 1.25, 2.75, 2.75, 112]], [[0.5, 0.5, 120], [3.5, 3.5, 90]], 0.46);
  const T = 0.42, wallH = 40, towerH = 60, keepH = 104;
  // the courtyard
  polyPath(g, [P(0.3, 0.3, 0), P(3.7, 0.3, 0), P(3.7, 3.7, 0), P(0.3, 3.7, 0)]); g.fillStyle = '#8a7a60'; g.fill();
  const wall = (x0, y0, x1, y1) => {
    const pts = boxPts(x0, y0, x1, y1);
    prism(B, pts, 0, wallH);
    crenels(B, pts, wallH, { gap: 0.24, size: 0.06, h: 6, skip: (a, b) => (Math.abs(a[0] - b[0]) < 0.01 ? Math.abs(b[1] - a[1]) < 0.5 : Math.abs(b[0] - a[0]) < 0.5) });
  };
  const tower = (cx, cy, cone) => {
    const o = octPts(cx, cy, 0.5);
    prism(B, o, 0, towerH, { face: (a, b, nx, ny) => { if (nx + ny > 0.5) slit(g, P, a, b, 0.5, 34, 48); } });
    if (cone) { crenels(B, o, towerH, { gap: 0.2, size: 0.055, h: 5 }); coneRoof(B, cx, cy, 0.46, towerH + 5, 34); }
    else crenels(B, o, towerH, { gap: 0.2, size: 0.06, h: 7 });
  };
  tower(0.5, 0.5, true);
  wall(0.5, 0.3, 3.5, 0.3 + T);
  wall(0.3, 0.5, 0.3 + T, 3.5);
  tower(3.5, 0.5, false); tower(0.5, 3.5, false);
  // the keep: a tall square tower with corner turrets
  const kp = boxPts(1.25, 1.25, 2.75, 2.75);
  prism(B, kp, 0, keepH, {
    face: (a, b, nx, ny) => {
      for (const s of [0.28, 0.72]) {
        const x = lerp(a[0], b[0], s), y = lerp(a[1], b[1], s), dx = (b[0] - a[0]) * 0.05, dy = (b[1] - a[1]) * 0.05;
        const pts = [P(x - dx, y - dy, 58), P(x + dx, y + dy, 58), P(x + dx, y + dy, 72)];
        for (let k = 0; k <= 6; k++) { const t = Math.PI * (k / 6); pts.push(P(x + dx * Math.cos(t), y + dy * Math.cos(t), 72 + Math.sin(t) * 5)); }
        pts.push(P(x - dx, y - dy, 72));
        polyPath(g, pts); g.fillStyle = '#1e1812'; g.fill();
      }
      slit(g, P, a, b, 0.5, 30, 44);
    },
  });
  crenels(B, kp, keepH, { gap: 0.25, size: 0.07, h: 8 });
  for (const [x, y] of [[1.25, 1.25], [2.75, 1.25], [1.25, 2.75], [2.75, 2.75]]) {
    const o = octPts(x, y, 0.2);
    prism(B, o, keepH - 10, keepH + 12);
    coneRoof(B, x, y, 0.22, keepH + 12, 18);
  }
  // the front walls and the gatehouse in the middle of the front
  wall(3.58 - T, 0.5, 3.58, 3.5);
  const front = (x0, x1) => wall(x0, 3.58 - T, x1, 3.58);
  front(0.5, 1.5); front(2.5, 3.5);
  {
    const gp = boxPts(1.45, 3.42, 2.55, 3.82);
    prism(B, gp, 0, wallH + 14, {
      face: (a, b, nx, ny) => {
        if (ny < 0.9) return;
        const sc = 0.5, rs = 0.22, pts = [P(lerp(a[0], b[0], sc - rs), a[1], 0), P(lerp(a[0], b[0], sc - rs), a[1], 22)];
        for (let k = 0; k <= 10; k++) { const t = Math.PI * (1 - k / 10); pts.push(P(lerp(a[0], b[0], sc + Math.cos(t) * rs), a[1], 22 + Math.sin(t) * 10)); }
        pts.push(P(lerp(a[0], b[0], sc + rs), a[1], 0));
        polyPath(g, pts); g.fillStyle = '#1a140e'; g.fill();
        // the portcullis, half raised
        g.save(); polyPath(g, pts); g.clip();
        g.strokeStyle = '#4a4e55'; g.lineWidth = 1.3 * S;
        for (let k = 0; k <= 6; k++) { const s = sc - rs + (k / 6) * rs * 2, p0 = P(lerp(a[0], b[0], s), a[1], 12), p1 = P(lerp(a[0], b[0], s), a[1], 34); line(g, p0[0], p0[1], p1[0], p1[1]); }
        for (const z of [16, 24, 30]) { const p0 = P(lerp(a[0], b[0], sc - rs), a[1], z), p1 = P(lerp(a[0], b[0], sc + rs), a[1], z); line(g, p0[0], p0[1], p1[0], p1[1]); }
        g.restore();
        wallShield(g, P, (a[0] + b[0]) / 2, a[1], 44, 0.12, col, false);
      },
    });
    crenels(B, gp, wallH + 14, { gap: 0.22, size: 0.06, h: 6 });
  }
  tower(3.5, 3.5, false);
  bPole(B, 2.0, 2.0, keepH + 8, keepH + 50, 'hang');
  bPole(B, 3.5, 3.5, towerH + 6, towerH + 30, 'pennant');
  bPole(B, 0.5, 3.5, towerH + 6, towerH + 30, 'pennant');
  return bFinish(B, [[0, 0.5, 0], [0.5, 0, 0], [3.5, 0, 0], [4, 0.5, 0], [4, 3.5, 0], [3.5, 4, 0], [0.5, 4, 0], [0, 3.5, 0],
    [0.5, 0.5, towerH + 40], [1.25, 1.25, keepH + 30], [2.75, 1.25, keepH + 30], [1.25, 2.75, keepH + 30], [2.75, 2.75, keepH + 30], [3.5, 3.5, towerH + 8], [0.5, 3.5, towerH + 8], [3.5, 0.5, towerH + 8]]);
}

/* ---------- Siege Workshop: a great open timber shed with a ram and a catapult being built ---------- */
function makeSiegeWorkshop(col) {
  const B = bCanvas(4, 4, 120, 3131), { g, P, S, rng } = B;
  bShadow(B, [[0.3, 0.3, 3.7, 2.6, 70]], [[3.4, 3.2, 40]]);
  polyPath(g, [P(0.2, 0.2, 0), P(3.8, 0.2, 0), P(3.8, 3.8, 0), P(0.2, 3.8, 0)]); g.fillStyle = 'rgba(150,118,76,0.4)'; g.fill();
  for (let q = 0; q < 200; q++) { const p = P(0.25 + rng.next() * 3.5, 0.25 + rng.next() * 3.5, 0); g.fillStyle = rng.next() < 0.5 ? 'rgba(200,160,100,0.5)' : 'rgba(110,80,46,0.45)'; g.fillRect(p[0], p[1], 1.6 * S, 0.7 * S); }
  // back wall of planks, then the work inside
  plankFace.keep = true;
  plankFace(g, P, [0.35, 0.35, 0], [3.3, 0, 0], [0, 0, 40], 0.85, rng);
  plankFace(g, P, [0.35, 0.35, 0], [0, 2.2, 0], [0, 0, 40], 0.6, rng);
  plankFace.keep = false;
  // a ram frame on its wheels
  const wheel = (x, y, z, r, f = 1) => {
    const pts = []; for (let q = 0; q < 14; q++) { const a = (q / 14) * TAU; pts.push(P(x + Math.cos(a) * r * 0.03, y, z + Math.sin(a) * r)); }
    polyPath(g, pts); g.fillStyle = shade('#5a3a20', f); g.fill();
    const c = P(x, y, z); g.strokeStyle = shade('#8a6440', f); g.lineWidth = 1.2 * S;
    for (let q = 0; q < 3; q++) { const a = (q / 3) * Math.PI; line(g, c[0] + Math.cos(a) * r * 0.7 * S * 0.4, c[1] - Math.sin(a) * r * 0.7 * S, c[0] - Math.cos(a) * r * 0.7 * S * 0.4, c[1] + Math.sin(a) * r * 0.7 * S); }
    g.fillStyle = '#7a8088'; circle(g, c[0], c[1], 1.3 * S); g.fill();
  };
  for (const x of [0.9, 2.0]) wheel(x, 1.2, 5, 5, 0.85);
  g.strokeStyle = '#3a2414'; g.lineWidth = 3 * S; { const a = P(0.7, 1.4, 8), b = P(2.3, 1.4, 8); line(g, a[0], a[1], b[0], b[1]); }
  g.strokeStyle = '#7a5634'; g.lineWidth = 5 * S; { const a = P(0.6, 1.55, 14), b = P(2.5, 1.55, 14); line(g, a[0], a[1], b[0], b[1]); }
  { const p = P(2.55, 1.55, 14); g.fillStyle = '#6a6f77'; g.fillRect(p[0] - 3 * S, p[1] - 3.5 * S, 6 * S, 7 * S); }
  for (const x of [0.9, 2.0]) wheel(x, 1.75, 5, 5, 1);
  // the great roof on posts
  for (const [x, y] of [[0.3, 2.6], [1.45, 2.6], [2.6, 2.6], [3.7, 2.6], [3.7, 1.45], [3.7, 0.35]]) post(B, x, y, 0, 46, 2.8);
  thatchFace(g, P, [[0.15, 1.45, 76], [3.85, 1.45, 76], [3.85, 2.75, 46], [0.15, 2.75, 46]], [0, 1, -0.6], 1.0, rng, SHINGLE);
  thatchFace(g, P, [[3.85, 2.75, 46], [3.85, 0.2, 46], [3.85, 1.45, 76]], [1, 0, -0.4], 0.7, rng, { courses: false });
  // a catapult arm, logs and spare wheels in the yard
  logPile(B, 0.5, 1.6, 3.0, 3.6, 2);
  for (const [x, y] of [[2.4, 3.2], [2.75, 3.25]]) wheel(x, y, 5.5, 5.5, 0.95);
  {
    const a = P(3.0, 3.4, 4), b = P(3.6, 2.9, 26);
    g.strokeStyle = '#3a2414'; g.lineWidth = 4 * S; line(g, a[0], a[1], b[0], b[1]);
    g.strokeStyle = '#8a6440'; g.lineWidth = 2.4 * S; line(g, a[0], a[1], b[0], b[1]);
    g.fillStyle = '#5a3a20'; g.beginPath(); g.ellipse(b[0], b[1], 4 * S, 2.6 * S, -0.6, 0, TAU); g.fill();
  }
  // a crane with a rope
  post(B, 3.55, 3.6, 0, 58, 2.2);
  { const a = P(3.55, 3.6, 56), b = P(2.9, 3.6, 62); g.strokeStyle = '#3a2414'; g.lineWidth = 2 * S; line(g, a[0], a[1], b[0], b[1]); const c = P(2.9, 3.6, 30); g.strokeStyle = '#c9b48a'; g.lineWidth = 0.8 * S; line(g, b[0], b[1], c[0], c[1]); g.fillStyle = '#7a8088'; g.fillRect(c[0] - 1.5 * S, c[1], 3 * S, 3 * S); }
  // the team's banner on the gable
  bPole(B, 0.25, 2.75, 46, 92, 'hang');
  wallShield(g, P, 2.0, 2.6, 36, 0.12, col, false);
  return bFinish(B, [[0.2, 0.2, 0], [3.8, 0.2, 0], [3.8, 3.8, 0], [0.2, 3.8, 0], [0.15, 1.45, 76], [3.85, 1.45, 76], [3.85, 2.75, 46], [0.15, 2.75, 46], [3.55, 3.6, 62], [0.25, 2.75, 92], [0.35, 0.35, 40], [3.7, 0.35, 46]]);
}

/* ---------- University: a stone hall with a library tower and an observatory dome ---------- */
function makeUniversity(col) {
  const B = bCanvas(4, 4, 140, 2727), { g, P, S, rng } = B;
  bShadow(B, [[0.4, 1.3, 3.6, 3.1, 80], [0.5, 0.4, 1.6, 1.5, 126]], [[2.9, 0.9, 70]]);
  // a little walled garden at the front
  polyPath(g, [P(0.3, 3.15, 0), P(3.7, 3.15, 0), P(3.7, 3.85, 0), P(0.3, 3.85, 0)]); g.fillStyle = '#5f8a3a'; g.fill();
  for (let q = 0; q < 70; q++) { const p = P(0.35 + rng.next() * 3.3, 3.2 + rng.next() * 0.6, 0); g.fillStyle = rng.next() < 0.5 ? '#7aa84a' : '#4a7030'; circle(g, p[0], p[1], 1.2 * S); g.fill(); }
  // the tower at the back with a tall pyramid roof and a bell opening
  const tw = boxPts(0.55, 0.45, 1.55, 1.45);
  prism(B, tw, 0, 104, {
    face: (a, b) => {
      const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, dx = (b[0] - a[0]) * 0.14, dy = (b[1] - a[1]) * 0.14;
      const pts = [P(x - dx, y - dy, 82), P(x + dx, y + dy, 82), P(x + dx, y + dy, 94)];
      for (let k = 0; k <= 8; k++) { const t = Math.PI * (k / 8); pts.push(P(x + dx * Math.cos(t), y + dy * Math.cos(t), 94 + Math.sin(t) * 5)); }
      pts.push(P(x - dx, y - dy, 94));
      polyPath(g, pts); g.fillStyle = '#1e1812'; g.fill();
      const bell = P(x, y, 88); g.fillStyle = '#c9a24a'; g.beginPath(); g.moveTo(bell[0] - 2.6 * S, bell[1] + 2 * S); g.quadraticCurveTo(bell[0], bell[1] - 7 * S, bell[0] + 2.6 * S, bell[1] + 2 * S); g.fill();
      slit(g, P, a, b, 0.5, 46, 60);
    },
  });
  crenels(B, tw, 104, { gap: 0.25, size: 0.06, h: 5 });
  pyramidRoof(B, 0.6, 0.5, 1.5, 1.4, 108, 40);
  // the hall
  const hall = hallAlongX(B, 0.4, 1.3, 3.6, 3.1, 40, 32, {
    foot: 6,
    front: { posts: [0, 1], windows: [[0.08, 0.16, 0.45, 0.85], [0.24, 0.32, 0.45, 0.85], [0.68, 0.76, 0.45, 0.85], [0.84, 0.92, 0.45, 0.85]], door: [0.43, 0.57, 0.8] },
    side: { posts: [0, 1], windows: [[0.2, 0.34, 0.45, 0.85], [0.66, 0.8, 0.45, 0.85]] },
  });
  // a round window in the gable
  { const c = P(3.6, 2.2, 54); g.fillStyle = '#e8dfc6'; g.beginPath(); g.ellipse(c[0], c[1], 3.2 * S, 5.4 * S, 0.45, 0, TAU); g.fill(); g.fillStyle = '#2a3a4a'; g.beginPath(); g.ellipse(c[0], c[1], 2.2 * S, 3.8 * S, 0.45, 0, TAU); g.fill(); }
  // the observatory: a drum with a copper dome on the right
  {
    const cx = 3.0, cy = 0.85, r = 0.5, o = [];
    for (let q = 0; q < 12; q++) { const a = ((q + 0.5) / 12) * TAU; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    prism(B, o, 0, 52);
    const c = P(cx, cy, 52), rx = r * 32 * Math.SQRT2 * S * 0.98;
    const dg = g.createRadialGradient(c[0] - rx * 0.4, c[1] - rx * 0.7, 2 * S, c[0], c[1] - rx * 0.3, rx * 1.2);
    dg.addColorStop(0, '#9fd4c0'); dg.addColorStop(0.5, '#5a9a84'); dg.addColorStop(1, '#2e5a4c');
    g.fillStyle = dg; g.beginPath(); g.ellipse(c[0], c[1], rx, rx * 0.5, 0, 0, Math.PI); g.ellipse(c[0], c[1], rx, rx * 0.95, 0, Math.PI, TAU); g.fill();
    g.strokeStyle = 'rgba(20,40,34,0.6)'; g.lineWidth = 1 * S; g.stroke();
    // the slot the telescope looks out of
    g.fillStyle = '#1e2a26'; g.fillRect(c[0] - 1.6 * S, c[1] - rx * 0.9, 3.2 * S, rx * 0.8);
    g.fillStyle = '#c9a24a'; circle(g, c[0], c[1] - rx * 0.97, 1.6 * S); g.fill();
  }
  wallShield(g, P, 2.0, 3.1, 48, 0.12, col, false);
  bPole(B, 1.05, 0.95, 148, 176, 'pennant');
  bPole(B, 0.3, 3.2, 0, 62, 'hang');
  return bFinish(B, [[0.3, 0.3, 0], [3.6, 0.3, 0], [3.7, 3.85, 0], [0.3, 3.85, 0], [0.55, 0.45, 104], [1.55, 0.45, 104], [1.55, 1.45, 104], [1.05, 0.95, 150],
    [0.3, 2.2, hall.ridge], [3.7, 2.2, hall.ridge], [3.0, 0.85, 90], [0.3, 1.2, 46], [3.7, 1.2, 46]]);
}

/* ---------- walls: each piece joins its neighbours in all eight directions ---------- */
const WALL_DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
/** A stone bar from a to b, half as thick as t, with battlements. */
function stoneBar(B, a, b, t, H) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * t, ny = dx / L * t;
  const pts = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
  prism(B, pts, 0, H);
  // merlons along both outer edges
  const list = [], n = Math.max(1, Math.round(L / 0.2));
  for (let k = 0; k < n; k++) { const s = (k + 0.5) / n; for (const sd of [1, -1]) list.push([a[0] + dx * s + nx * 0.7 * sd, a[1] + dy * s + ny * 0.7 * sd]); }
  return list;
}
/* ---------- Wonder: a stepped sanctuary of pale stone, crowned with a golden spire ---------- */
/** Gold faces round a convex footprint, from z0 to z1, with a gold top. */
function goldBand(B, pts, z0, z1) {
  const { g, P } = B;
  let cx = 0, cy = 0;
  for (const p of pts) { cx += p[0]; cy += p[1]; }
  cx /= pts.length; cy /= pts.length;
  for (let q = 0; q < pts.length; q++) {
    const a = pts[q], b = pts[(q + 1) % pts.length];
    let nx = b[1] - a[1], ny = -(b[0] - a[0]);
    if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) { nx = -nx; ny = -ny; }
    if (nx + ny <= 0.01) continue;
    const l = Math.hypot(nx, ny) || 1;
    polyPath(g, [P(a[0], a[1], z0), P(b[0], b[1], z0), P(b[0], b[1], z1), P(a[0], a[1], z1)]);
    g.fillStyle = shade('#d9a93a', faceShade(nx / l, ny / l) * 1.08); g.fill();
  }
  polyPath(g, pts.map((p) => P(p[0], p[1], z1))); g.fillStyle = '#f0cc66'; g.fill();
}
/** A gold cone with ribs and a shining orb on top. */
function goldCone(B, cx, cy, r, z, hgt) {
  const { g, P, S } = B, apex = P(cx, cy, z + hgt), n = 16;
  for (let q = 0; q < n; q++) {
    const a0 = (q / n) * TAU, a1 = ((q + 1) / n) * TAU, nx = Math.cos((a0 + a1) / 2), ny = Math.sin((a0 + a1) / 2);
    if (nx + ny < -0.3) continue;
    polyPath(g, [P(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z), P(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, z), apex]);
    g.fillStyle = shade(q % 2 ? '#e2b545' : '#c99a2e', faceShade(nx, ny) * 1.1); g.fill();
  }
  // a bright edge down the lit side
  const lit = P(cx + Math.cos(TAU * 0.3) * r, cy + Math.sin(TAU * 0.3) * r, z);
  g.strokeStyle = 'rgba(255,240,190,0.7)'; g.lineWidth = 0.9 * S; line(g, lit[0], lit[1], apex[0], apex[1]);
  g.fillStyle = '#fff0b0'; circle(g, apex[0], apex[1] - 1.5 * S, 2.4 * S); g.fill();
  g.strokeStyle = '#a77a1c'; g.lineWidth = 0.7 * S; g.stroke();
  return apex;
}
/** An arched opening in a face from a to b at fraction s along it. */
function archWindow(g, P, a, b, s, half, z0, z1, rise, fill) {
  const x = lerp(a[0], b[0], s), y = lerp(a[1], b[1], s), dx = (b[0] - a[0]) * half, dy = (b[1] - a[1]) * half;
  const pts = [P(x - dx, y - dy, z0), P(x + dx, y + dy, z0), P(x + dx, y + dy, z1)];
  for (let k = 0; k <= 8; k++) { const t = Math.PI * (k / 8); pts.push(P(x + dx * Math.cos(t), y + dy * Math.cos(t), z1 + Math.sin(t) * rise)); }
  pts.push(P(x - dx, y - dy, z1));
  polyPath(g, pts); g.fillStyle = fill; g.fill();
}
function makeWonder(col) {
  const B = bCanvas(5, 5, 260, 5055), { g, P, S } = B;
  bShadow(B, [[0.2, 0.2, 4.8, 4.8, 36], [1.5, 1.5, 3.5, 3.5, 160]], [[2.5, 2.5, 262]], 0.46);
  // three terraces, each a little smaller
  for (const [m, z0, z1] of [[0.2, 0, 12], [0.62, 12, 24], [1.0, 24, 36]]) prism(B, boxPts(m, m, 5 - m, 5 - m), z0, z1, { topC: '#ddd0b0' });
  // a grand stair up the front
  for (let k = 0; k < 10; k++) prism(B, boxPts(2.02, 4.0 + k * 0.08, 2.98, 4.0 + (k + 1) * 0.08), 0, 36 - k * 3.6, { topC: '#e6dabd' });
  const pinnacle = (x, y) => {
    const o = octPts(x, y, 0.3);
    prism(B, o, 36, 98, { face: (a, b, nx, ny) => { if (nx + ny > 0.5) archWindow(g, P, a, b, 0.5, 0.18, 62, 76, 5, '#1e1812'); } });
    goldBand(B, octPts(x, y, 0.33), 98, 103);
    goldCone(B, x, y, 0.3, 103, 36);
  };
  pinnacle(1.35, 1.35); pinnacle(3.65, 1.35); pinnacle(1.35, 3.65);
  // the sanctuary: an eight-sided hall with tall windows and banners in the house colour
  const cx = 2.5, cy = 2.5, drum = octPts(cx, cy, 1.05);
  prism(B, drum, 36, 122, {
    face: (a, b, nx, ny) => {
      archWindow(g, P, a, b, 0.5, 0.15, 58, 92, 9, '#1c1610');
      archWindow(g, P, a, b, 0.5, 0.1, 62, 90, 6, 'rgba(240,190,90,0.35)');
      if (nx + ny > 0.9) {
        // a long banner on each side of the window, gold trimmed
        for (const sb of [0.16, 0.84]) {
          const x = lerp(a[0], b[0], sb), y = lerp(a[1], b[1], sb), dx = (b[0] - a[0]) * 0.06, dy = (b[1] - a[1]) * 0.06;
          const pts = [P(x - dx, y - dy, 112), P(x + dx, y + dy, 112), P(x + dx, y + dy, 70), P(x, y, 64), P(x - dx, y - dy, 70)];
          polyPath(g, pts); g.fillStyle = col.main; g.fill();
          g.strokeStyle = '#e0b448'; g.lineWidth = 0.9 * S; g.stroke();
          const c = P(x, y, 92); g.fillStyle = '#f2d27a'; circle(g, c[0], c[1], 1.7 * S); g.fill();
        }
      }
    },
  });
  goldBand(B, octPts(cx, cy, 1.12), 122, 129);
  // the upper hall and the golden spire
  const up = octPts(cx, cy, 0.74);
  prism(B, up, 129, 164, { face: (a, b, nx, ny) => { if (nx + ny > 0.3) archWindow(g, P, a, b, 0.5, 0.16, 138, 152, 5, '#1c1610'); } });
  goldBand(B, octPts(cx, cy, 0.8), 164, 169);
  goldCone(B, cx, cy, 0.72, 169, 92);
  pinnacle(3.65, 3.65);
  for (const [x, y] of [[3.65, 1.35], [1.35, 3.65], [3.65, 3.65]]) bPole(B, x, y, 139, 166, 'pennant');
  return bFinish(B, [[0, 0, 0], [5, 0, 0], [5, 5, 0], [0, 5, 0], [1.35, 1.35, 145], [3.65, 1.35, 145], [1.35, 3.65, 145], [3.65, 3.65, 145], [2.5, 2.5, 262]]);
}

function makeWallPiece(type, mask, col) {
  const B = bCanvas(1, 1, 62, 5000 + mask), { g, P, S, rng } = B;
  const stone = type === 'stoneWall', H = stone ? 32 : 28, c = [0.5, 0.5];
  const arms = WALL_DIRS.filter((d, q) => mask & (1 << q));
  bShadow(B, [[0.3, 0.3, 0.7, 0.7, H]], arms.map(([dx, dy]) => [0.5 + dx * 0.5, 0.5 + dy * 0.5, H]), 0.3);
  const straight = arms.length === 2 && arms[0][0] === -arms[1][0] && arms[0][1] === -arms[1][1];
  if (stone) {
    const items = [];
    for (const [dx, dy] of arms) items.push({ d: (dx + dy) * 0.25, draw: () => stoneBar(B, c, [0.5 + dx * 0.5, 0.5 + dy * 0.5], 0.16, H) });
    if (!straight) items.push({ d: 0.001, draw: () => { prism(B, boxPts(0.3, 0.3, 0.7, 0.7), 0, H + 4); return [[0.33, 0.33], [0.67, 0.33], [0.33, 0.67], [0.67, 0.67]]; }, top: H + 4 });
    items.sort((p, q) => p.d - q.d);
    const merl = [];
    for (const it of items) { const m = it.draw(); for (const p of m) merl.push([p[0], p[1], it.top || H]); }
    merl.sort((p, q) => p[0] + p[1] - q[0] - q[1]);
    for (const [x, y, z] of merl) prism(B, boxPts(x - 0.045, y - 0.045, x + 0.045, y + 0.045), z, z + 6);
    if (!arms.length) wallShield(g, P, 0.5, 0.7, H - 8, 0.08, col, false);
  } else {
    // sharpened logs set close together, lashed with rope
    const logs = [];
    const lay = (ax, ay, bx, by) => { const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 0.12)); for (let k = 0; k <= n; k++) logs.push([lerp(ax, bx, k / n), lerp(ay, by, k / n)]); };
    for (const [dx, dy] of arms) lay(0.5, 0.5, 0.5 + dx * 0.5, 0.5 + dy * 0.5);
    if (!arms.length) { lay(0.32, 0.5, 0.68, 0.5); lay(0.5, 0.32, 0.5, 0.68); }
    const seen = new Set(), list = [];
    for (const p of logs) { const k = `${Math.round(p[0] * 50)}|${Math.round(p[1] * 50)}`; if (!seen.has(k)) { seen.add(k); list.push(p); } }
    list.sort((p, q) => p[0] + p[1] - q[0] - q[1]);
    for (const [x, y] of list) {
      const h = H - 3 + hash2(Math.round(x * 97), Math.round(y * 97), 3) * 6, b0 = P(x, y, 0), t0 = P(x, y, h), r = 2.5 * S;
      const gr = g.createLinearGradient(b0[0] - r, 0, b0[0] + r, 0); gr.addColorStop(0, '#9a7246'); gr.addColorStop(0.6, '#6e4c2a'); gr.addColorStop(1, '#4a301a');
      g.fillStyle = '#2a1a0c'; g.fillRect(b0[0] - r - 0.6 * S, t0[1], 2 * r + 1.2 * S, b0[1] - t0[1]);
      g.fillStyle = gr; g.fillRect(b0[0] - r, t0[1], 2 * r, b0[1] - t0[1]);
      polyPath(g, [[t0[0] - r, t0[1] + 0.4 * S], [t0[0], t0[1] - 5.5 * S], [t0[0] + r, t0[1] + 0.4 * S]]); g.fillStyle = '#c9a26e'; g.fill(); g.strokeStyle = '#3a2414'; g.lineWidth = 0.7 * S; g.stroke();
      g.fillStyle = 'rgba(30,18,8,0.55)'; for (const z of [8, 19]) { const p = P(x, y, z); g.fillRect(p[0] - r, p[1] - 0.8 * S, 2 * r, 1.6 * S); }
    }
  }
  return bFinish(B, [[0.15, 0.15, 0], [0.85, 0.15, 0], [0.85, 0.85, 0], [0.15, 0.85, 0], [0.2, 0.2, H + 8], [0.8, 0.2, H + 8], [0.8, 0.8, H + 8], [0.2, 0.8, H + 8]]);
}

/* ---------- gates: two towers and a gateway; open, shut or locked ---------- */
function makeGate(alongY, state, col) {
  const w = alongY ? 1 : 4, h = alongY ? 4 : 1;
  const B = bCanvas(w, h, 90, 8484), { g, P, S, rng } = B;
  // local coordinates: u runs along the gate (0..4), v across it (0..1); the doors face +v
  const L = (u, v) => (alongY ? [v, u] : [u, v]);
  const Lp = (pts) => pts.map(([u, v]) => L(u, v));
  const H = 44, TH = 60;
  bShadow(B, [[0, 0, w, h, TH]], [], 0.35);
  const tower = (u0, u1) => { const pts = Lp([[u0, -0.04], [u1, -0.04], [u1, 1.04], [u0, 1.04]]); prism(B, pts, 0, TH, { face: (a, b, nx, ny) => { if ((alongY ? nx : ny) > 0.9) slit(g, P, a, b, 0.5, 30, 44); } }); crenels(B, pts, TH, { gap: 0.22, size: 0.06, h: 6 }); };
  tower(0, 1.05);
  // the gateway between the towers
  const mid = Lp([[1.05, 0.12], [2.95, 0.12], [2.95, 0.88], [1.05, 0.88]]);
  prism(B, mid, 0, H, {
    face: (a, b, nx, ny) => {
      if ((alongY ? nx : ny) < 0.9) return;
      const at = (s, z) => { const x = lerp(a[0], b[0], s), y = lerp(a[1], b[1], s); return P(x, y, z); };
      const arch = (pad) => { const pts = [at(0.14 - pad, 0), at(0.14 - pad, 22)]; for (let k = 0; k <= 12; k++) { const t = Math.PI * (1 - k / 12); pts.push(at(0.5 + Math.cos(t) * (0.36 + pad), 22 + Math.sin(t) * (12 + pad * 20))); } pts.push(at(0.86 + pad, 0)); return pts; };
      g.fillStyle = shade(BSTYLE.age >= 4 ? '#efe4c8' : '#c9c1b0', 0.95); polyPath(g, arch(0.03)); g.fill();
      const A = arch(0);
      if (state === 'open') {
        polyPath(g, A); g.fillStyle = '#1a140e'; g.fill();
        // the doors swung back against the passage walls
        for (const s of [0.16, 0.8]) { const p0 = at(s, 0), p1 = at(s + 0.04, 0), p2 = at(s + 0.04, 26), p3 = at(s, 26); polyPath(g, [p0, p1, p2, p3]); g.fillStyle = '#5a3a20'; g.fill(); }
        const ground = g.createLinearGradient(...at(0.5, 0), ...at(0.5, 14)); ground.addColorStop(0, 'rgba(140,110,70,0.6)'); ground.addColorStop(1, 'rgba(140,110,70,0)');
        g.fillStyle = ground; polyPath(g, A); g.fill();
      } else {
        g.save(); polyPath(g, A); g.clip();
        const dg = g.createLinearGradient(...at(0.14, 10), ...at(0.86, 10)); dg.addColorStop(0, '#7a5230'); dg.addColorStop(0.5, '#6a4426'); dg.addColorStop(1, '#4a2e18');
        g.fillStyle = dg; polyPath(g, A); g.fill();
        g.strokeStyle = 'rgba(20,10,4,0.6)'; g.lineWidth = 0.8 * S;
        for (let k = 1; k < 8; k++) { const p0 = at(0.14 + k * 0.09, 0), p1 = at(0.14 + k * 0.09, 40); line(g, p0[0], p0[1], p1[0], p1[1]); }
        g.strokeStyle = '#2a2622'; g.lineWidth = 1.6 * S;
        for (const z of [7, 20]) { const p0 = at(0.14, z), p1 = at(0.86, z); line(g, p0[0], p0[1], p1[0], p1[1]); }
        { const p0 = at(0.5, 0), p1 = at(0.5, 36); g.strokeStyle = 'rgba(10,6,2,0.8)'; g.lineWidth = 1.1 * S; line(g, p0[0], p0[1], p1[0], p1[1]); }
        if (state === 'locked') {
          // the iron portcullis down, and a heavy bar across
          g.strokeStyle = '#3c4048'; g.lineWidth = 1.5 * S;
          for (let k = 0; k <= 8; k++) { const p0 = at(0.14 + k * 0.09, 0), p1 = at(0.14 + k * 0.09, 40); line(g, p0[0], p0[1], p1[0], p1[1]); }
          for (const z of [4, 12, 20, 28]) { const p0 = at(0.14, z), p1 = at(0.86, z); line(g, p0[0], p0[1], p1[0], p1[1]); }
          g.fillStyle = '#7a8088';
          for (let k = 0; k <= 8; k++) { const p = at(0.14 + k * 0.09, 0); g.fillRect(p[0] - 1 * S, p[1] - 2.5 * S, 2 * S, 2.5 * S); }
        }
        g.restore();
      }
      wallShield(g, P, lerp(a[0], b[0], 0.5), lerp(a[1], b[1], 0.5), 39, 0.1, col, alongY);
    },
  });
  crenels(B, mid, H, { gap: 0.24, size: 0.06, h: 6 });
  tower(2.95, 4);
  const top = L(2, 0.5);
  bPole(B, ...L(0.5, 0.5), TH + 6, TH + 30, 'pennant');
  return bFinish(B, [[...L(0, 0), 0], [...L(4, 0), 0], [...L(4, 1), 0], [...L(0, 1), 0], [...L(0, 0), TH + 8], [...L(4, 0), TH + 8], [...L(4, 1), TH + 8], [...L(0, 1), TH + 8], [top[0], top[1], H + 8]]);
}

/* ---------- pictures for the research buttons ---------- */
function makeResearchIcon(name) {
  const Z = 64, c = mkCanvas(Z, Z), g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  const ol = (w = 2.5) => { g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = w; g.stroke(); };
  const bar = (x0, y0, x1, y1, w, col) => { g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = w + 3; line(g, x0, y0, x1, y1); g.strokeStyle = col; g.lineWidth = w; line(g, x0, y0, x1, y1); };
  switch (name) {
    case 'age2': case 'age3': case 'age4': {
      const n = +name[3] - 1;
      polyPath(g, [[14, 6], [50, 6], [50, 44], [32, 58], [14, 44]]); g.fillStyle = ['#c9563f', '#3e6fc4', '#7a3a9a'][n - 1]; g.fill(); ol(3);
      polyPath(g, [[18, 10], [46, 10], [46, 42], [32, 53], [18, 42]]); g.strokeStyle = '#e2b84a'; g.lineWidth = 1.6; g.stroke();
      g.fillStyle = '#ffe08a'; g.font = 'bold 22px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.strokeStyle = 'rgba(20,10,2,0.9)'; g.lineWidth = 3; g.strokeText(['II', 'III', 'IV'][n - 1], 32, 30); g.fillText(['II', 'III', 'IV'][n - 1], 32, 30);
      bar(32, 2, 32, 6, 2, '#a07a4a');
      break;
    }
    case 'cart': { // a wheelbarrow with a sack
      polyPath(g, [[10, 26], [44, 26], [40, 42], [16, 42]]); g.fillStyle = '#a77442'; g.fill(); ol();
      bar(44, 30, 58, 22, 3, '#8a6440'); bar(16, 42, 12, 54, 3, '#8a6440');
      g.beginPath(); g.arc(34, 48, 9, 0, TAU); g.fillStyle = '#6a4424'; g.fill(); ol(); g.beginPath(); g.arc(34, 48, 3, 0, TAU); g.fillStyle = '#c4c8cf'; g.fill();
      g.beginPath(); g.ellipse(26, 22, 10, 8, 0, 0, TAU); g.fillStyle = '#d8b878'; g.fill(); ol(2);
      break;
    }
    case 'axe': bar(16, 56, 44, 10, 5, '#a07a4a'); polyPath(g, [[38, 6], [56, 10], [54, 30], [40, 22]]); g.fillStyle = '#c4c8cf'; g.fill(); ol(); break;
    case 'pickGold': case 'pickStone': {
      g.beginPath(); g.ellipse(32, 50, 22, 9, 0, 0, TAU); g.fillStyle = name === 'pickGold' ? '#e8b025' : '#a9a498'; g.fill(); ol();
      for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(16 + q * 8, 48 - (q % 2) * 4, 4, 0, TAU); g.fillStyle = name === 'pickGold' ? '#fff0a0' : '#e4e0d6'; g.fill(); }
      bar(20, 44, 44, 10, 4, '#a07a4a');
      g.beginPath(); g.moveTo(28, 6); g.quadraticCurveTo(44, 4, 58, 18); g.lineTo(54, 20); g.quadraticCurveTo(44, 12, 30, 12); g.closePath(); g.fillStyle = '#c4c8cf'; g.fill(); ol(2);
      break;
    }
    case 'plough': {
      g.beginPath(); g.rect(4, 44, 56, 14); g.fillStyle = '#6a4a26'; g.fill(); ol(2);
      for (let q = 0; q < 4; q++) bar(8 + q * 14, 44, 14 + q * 14, 38, 2, '#7fc35a');
      bar(10, 16, 46, 36, 4, '#a07a4a'); polyPath(g, [[40, 30], [56, 44], [44, 46]]); g.fillStyle = '#c4c8cf'; g.fill(); ol(2);
      break;
    }
    case 'sword': bar(14, 52, 48, 10, 6, '#dfe3e8'); bar(8, 42, 24, 58, 4, '#c9a24a'); bar(10, 56, 6, 60, 4, '#5a3a22'); break;
    case 'arrow': bar(10, 54, 50, 14, 3, '#b08a56'); polyPath(g, [[56, 8], [40, 14], [50, 24]]); g.fillStyle = '#c4c8cf'; g.fill(); ol(2); polyPath(g, [[8, 56], [8, 44], [14, 50]]); g.fillStyle = '#efe6d2'; g.fill(); polyPath(g, [[8, 56], [20, 56], [14, 50]]); g.fill(); break;
    case 'shield': polyPath(g, [[12, 8], [52, 8], [52, 30], [32, 58], [12, 30]]); g.fillStyle = '#8d939b'; g.fill(); ol(3); polyPath(g, [[18, 14], [46, 14], [46, 29], [32, 50], [18, 29]]); g.fillStyle = '#b4bac2'; g.fill(); g.beginPath(); g.arc(32, 26, 5, 0, TAU); g.fillStyle = '#e2b84a'; g.fill(); break;
    case 'masonry': {
      for (let r = 0; r < 3; r++) for (let q = 0; q < 3 - (r % 2); q++) { g.beginPath(); g.rect(6 + q * 18 + (r % 2) * 9, 40 - r * 12, 16, 10); g.fillStyle = ['#a39a89', '#b8ae9c', '#948b7b'][(q + r) % 3]; g.fill(); ol(2); }
      polyPath(g, [[40, 6], [58, 12], [50, 22]]); g.fillStyle = '#c4c8cf'; g.fill(); ol(2); bar(44, 18, 36, 28, 3, '#a07a4a');
      break;
    }
    case 'wall': {
      g.beginPath(); g.rect(6, 26, 52, 30); g.fillStyle = '#a39a89'; g.fill(); ol(3);
      for (let q = 0; q < 4; q++) { g.beginPath(); g.rect(6 + q * 14, 16, 10, 10); g.fillStyle = '#a39a89'; g.fill(); ol(2); }
      g.strokeStyle = 'rgba(20,10,2,0.4)'; g.lineWidth = 1.2; for (const y of [36, 46]) line(g, 8, y, 56, y);
      bar(48, 6, 48, 16, 2, '#e2b84a'); polyPath(g, [[50, 2], [60, 6], [50, 10]]); g.fillStyle = '#e2b84a'; g.fill();
      break;
    }
    case 'tower': {
      g.beginPath(); g.rect(20, 18, 24, 40); g.fillStyle = '#a39a89'; g.fill(); ol(3);
      for (let q = 0; q < 3; q++) { g.beginPath(); g.rect(18 + q * 10, 10, 8, 8); g.fillStyle = '#a39a89'; g.fill(); ol(2); }
      g.fillStyle = '#1a1410'; g.fillRect(30, 28, 4, 12);
      bar(46, 36, 60, 22, 2, '#b08a56'); polyPath(g, [[62, 18], [54, 22], [58, 28]]); g.fillStyle = '#c4c8cf'; g.fill();
      break;
    }
    case 'siege': {
      for (const x of [16, 46]) { g.beginPath(); g.arc(x, 50, 8, 0, TAU); g.fillStyle = '#6a4424'; g.fill(); ol(2); }
      g.beginPath(); g.rect(8, 38, 48, 7); g.fillStyle = '#a77442'; g.fill(); ol(2);
      bar(22, 40, 48, 10, 4, '#a07a4a'); g.beginPath(); g.arc(50, 9, 6, 0, TAU); g.fillStyle = '#9d9586'; g.fill(); ol(2);
      g.strokeStyle = '#e2b84a'; g.lineWidth = 2; g.setLineDash([3, 3]); g.beginPath(); g.arc(46, 30, 16, -1.2, 0.2); g.stroke(); g.setLineDash([]);
      break;
    }
    default: { // a gold chevron: a promotion
      for (let q = 0; q < 2; q++) { const y = 30 - q * 14; polyPath(g, [[10, y + 18], [32, y], [54, y + 18], [54, y + 28], [32, y + 10], [10, y + 28]]); g.fillStyle = '#e2b84a'; g.fill(); ol(2.5); }
    }
  }
  return c;
}
/** A crest for the age banner: a shield in the team colour with the age's number. */
function makeAgeCrest(age, col) {
  const Z = 160, c = mkCanvas(Z, Z), g = c.getContext('2d');
  g.lineJoin = 'round';
  polyPath(g, [[30, 18], [130, 18], [130, 80], [80, 146], [30, 80]]);
  const gr = g.createLinearGradient(30, 18, 130, 146); gr.addColorStop(0, shade(col.main, 1.2)); gr.addColorStop(1, col.dark);
  g.fillStyle = gr; g.fill(); g.strokeStyle = '#e2b84a'; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#3a1a08'; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = '#ffe08a'; g.font = 'bold 54px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeStyle = 'rgba(30,10,4,0.9)'; g.lineWidth = 6;
  const t = ['I', 'II', 'III', 'IV'][age - 1]; g.strokeText(t, 80, 72); g.fillText(t, 80, 72);
  // a crown above for the Crown Age, a tower for the Keep, a banner for the Banner Age
  g.fillStyle = '#e2b84a'; g.strokeStyle = '#3a1a08'; g.lineWidth = 2.5;
  if (age === 4) { polyPath(g, [[52, 22], [60, 6], [70, 17], [80, 3], [90, 17], [100, 6], [108, 22]]); g.fill(); g.stroke(); }
  return c;
}
