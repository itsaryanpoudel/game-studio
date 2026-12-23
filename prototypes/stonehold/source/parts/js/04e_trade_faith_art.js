/* ================= MARKET, MONASTERY AND DOCK ART ================= */
/* Drawn in code like the other buildings, in the owner's colour, house style and age. */

/** A barrel standing upright at (x, y). */
function barrelAt(B, x, y, r = 3.2, h = 8) {
  const { g, P, S } = B, p = P(x, y, 0), R = r * S, H = h * S;
  g.fillStyle = '#5a3a1e'; g.beginPath(); g.ellipse(p[0], p[1], R, R * 0.5, 0, 0, Math.PI); g.lineTo(p[0] - R, p[1] - H); g.ellipse(p[0], p[1] - H, R, R * 0.5, 0, Math.PI, 0, true); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,220,170,0.18)'; g.fillRect(p[0] - R * 0.6, p[1] - H, R * 0.35, H);
  g.strokeStyle = '#2a1a0c'; g.lineWidth = 0.9 * S;
  for (const t of [0.22, 0.78]) { g.beginPath(); g.ellipse(p[0], p[1] - H * t, R, R * 0.5, 0, 0, Math.PI); g.stroke(); }
  g.fillStyle = '#8a6440'; g.beginPath(); g.ellipse(p[0], p[1] - H, R, R * 0.5, 0, 0, TAU); g.fill();
}
/** A small wooden crate with its corner at (x, y). */
function crateAt(B, x, y, s = 0.28, h = 7) {
  const { g, P, S } = B;
  plankFace.keep = true;
  try {
    polyPath(g, [P(x, y, h), P(x + s, y, h), P(x + s, y + s, h), P(x, y + s, h)]); g.fillStyle = '#b08458'; g.fill();
    plankFace(g, P, [x, y + s, 0], [s, 0, 0], [0, 0, h], 0.95, B.rng, '#9a7046');
    plankFace(g, P, [x + s, y + s, 0], [0, -s, 0], [0, 0, h], 0.7, B.rng, '#9a7046');
  } finally { plankFace.keep = false; }
  g.strokeStyle = 'rgba(40,24,10,0.6)'; g.lineWidth = 0.7 * S; polyPath(g, [P(x, y, h), P(x + s, y, h), P(x + s, y + s, h), P(x, y + s, h)]); g.stroke();
}
/** A sack of grain. */
function sackAt(B, x, y) {
  const { g, P, S } = B, p = P(x, y, 0);
  g.fillStyle = '#c9b48a'; g.beginPath(); g.ellipse(p[0], p[1] - 3.4 * S, 3.2 * S, 3.8 * S, 0, 0, TAU); g.fill();
  g.fillStyle = '#a8946a'; g.beginPath(); g.ellipse(p[0] + 1 * S, p[1] - 2.6 * S, 2 * S, 2.8 * S, 0, 0, TAU); g.fill();
  g.strokeStyle = '#6a5a3a'; g.lineWidth = 0.8 * S; line(g, p[0] - 1.2 * S, p[1] - 6.8 * S, p[0] + 1.2 * S, p[1] - 6.8 * S);
}
/** A market stall: a counter with goods under a striped awning in the house colour. */
function marketStall(B, x0, y0, x1, y1, col, goods) {
  const { g, P, S, rng } = B;
  // back posts, counter, goods, then the front posts and the awning over everything
  post(B, x0 + 0.05, y0 + 0.05, 0, 24, 2); post(B, x1 - 0.05, y0 + 0.05, 0, 24, 2);
  plankFace.keep = true;
  try {
    const cy = y1 - 0.18, ch = 8;
    polyPath(g, [P(x0 + 0.1, cy - 0.3, ch), P(x1 - 0.1, cy - 0.3, ch), P(x1 - 0.1, cy, ch), P(x0 + 0.1, cy, ch)]); g.fillStyle = '#b08458'; g.fill();
    plankFace(g, P, [x0 + 0.1, cy, 0], [x1 - x0 - 0.2, 0, 0], [0, 0, ch], 0.95, rng, '#8a6440');
    plankFace(g, P, [x1 - 0.1, cy, 0], [0, -0.3, 0], [0, 0, ch], 0.7, rng, '#8a6440');
    // goods heaped on the counter
    const n = Math.round((x1 - x0) * 9);
    for (let q = 0; q < n; q++) {
      const p = P(x0 + 0.18 + rng.next() * (x1 - x0 - 0.36), cy - 0.25 + rng.next() * 0.2, ch + 1);
      g.fillStyle = goods[q % goods.length]; circle(g, p[0], p[1], (1.4 + rng.next() * 0.6) * S); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)'; circle(g, p[0] - 0.5 * S, p[1] - 0.5 * S, 0.5 * S); g.fill();
    }
  } finally { plankFace.keep = false; }
  post(B, x0 + 0.05, y1 - 0.02, 0, 18, 2); post(B, x1 - 0.05, y1 - 0.02, 0, 18, 2);
  const stripes = Math.max(4, Math.round((x1 - x0) * 6));
  for (let q = 0; q < stripes; q++) {
    const a = x0 - 0.05 + (x1 - x0 + 0.1) * q / stripes, b = x0 - 0.05 + (x1 - x0 + 0.1) * (q + 1) / stripes;
    polyPath(g, [P(a, y1 + 0.08, 18), P(b, y1 + 0.08, 18), P(b, y0 - 0.02, 25), P(a, y0 - 0.02, 25)]);
    g.fillStyle = q % 2 ? '#efe6cf' : col.main; g.fill();
    // a scalloped edge hanging at the front
    const m = P((a + b) / 2, y1 + 0.08, 15.6);
    polyPath(g, [P(a, y1 + 0.08, 18), P(b, y1 + 0.08, 18), m]); g.fillStyle = shade(q % 2 ? '#efe6cf' : col.main, 0.85); g.fill();
  }
  g.strokeStyle = 'rgba(40,24,10,0.45)'; g.lineWidth = 0.8 * S;
  polyPath(g, [P(x0 - 0.05, y1 + 0.08, 18), P(x1 + 0.05, y1 + 0.08, 18), P(x1 + 0.05, y0 - 0.02, 25), P(x0 - 0.05, y0 - 0.02, 25)]); g.stroke();
  // the stall's side, in shadow
  polyPath(g, [P(x1 + 0.05, y1 + 0.08, 18), P(x1 + 0.05, y0 - 0.02, 25), P(x1 + 0.05, y0 - 0.02, 22), P(x1 + 0.05, y1 + 0.08, 16)]); g.fillStyle = shade(col.dark, 0.8); g.fill();
}

/** Market: a timber trading hall behind a paved square with two stalls, crates, sacks and barrels. */
function makeMarket(col) {
  const B = bCanvas(4, 4, 112, 4141), { g, P, S, rng } = B;
  bShadow(B, [[0.45, 0.4, 3.55, 1.7, 62], [0.4, 2.2, 1.8, 3.4, 26], [2.2, 2.2, 3.6, 3.4, 26]], [[0.3, 3.75, 52]]);
  // a cobbled square
  polyPath(g, [P(0.12, 0.12, 0), P(3.88, 0.12, 0), P(3.88, 3.88, 0), P(0.12, 3.88, 0)]); g.fillStyle = 'rgba(150,132,104,0.62)'; g.fill();
  for (let q = 0; q < 520; q++) {
    const p = P(0.18 + rng.next() * 3.64, 0.18 + rng.next() * 3.64, 0), v = 0.8 + rng.next() * 0.35;
    g.fillStyle = shade('#a89a82', v); g.beginPath(); g.ellipse(p[0], p[1], 1.7 * S, 0.9 * S, 0, 0, TAU); g.fill();
  }
  // the trading hall
  const hall = hallAlongX(B, 0.45, 0.4, 3.55, 1.7, 30, 24, {
    foot: 5,
    front: { posts: [0, 0.5, 1], windows: [[0.08, 0.2, 0.45, 0.85], [0.8, 0.92, 0.45, 0.85]], door: [0.34, 0.66, 0.86] },
    side: { posts: [0, 1], windows: [[0.32, 0.68, 0.45, 0.85]] },
  });
  wallShield(g, P, 2.0, 1.7, 46, 0.12, col, false);
  // goods waiting by the hall
  crateAt(B, 0.55, 1.78); crateAt(B, 0.86, 1.8, 0.24, 6); sackAt(B, 3.3, 1.95); sackAt(B, 3.52, 2.0);
  // two stalls
  marketStall(B, 0.45, 2.3, 1.75, 3.3, col, ['#c8342a', '#e8a838', '#7ab040', '#d86a2a']);
  marketStall(B, 2.25, 2.3, 3.55, 3.3, col, ['#e8d8a0', '#a85c2a', '#d8c070', '#f0ecd8']);
  barrelAt(B, 1.98, 3.55); barrelAt(B, 2.1, 3.25, 2.8, 7); sackAt(B, 3.75, 3.6); crateAt(B, 0.2, 3.5, 0.24, 6);
  bPole(B, 0.25, 3.75, 0, 58, 'hang');
  bPole(B, 3.62, 0.5, 0, 74, 'pennant');
  return bFinish(B, [[0.12, 0.12, 0], [3.88, 0.12, 0], [3.88, 3.88, 0], [0.12, 3.88, 0], [0.4, 1.05, hall.ridge], [3.6, 1.05, hall.ridge], [0.3, 0.3, 40], [3.7, 0.3, 40],
    [0.4, 2.2, 26], [3.6, 2.2, 26], [0.25, 3.75, 60], [3.62, 0.5, 76]]);
}

/** Monastery: a stone chapel with a bell tower topped by a golden sun, and a walled herb garden. */
function makeMonastery(col) {
  const B = bCanvas(3, 3, 150, 6161), { g, P, S, rng } = B;
  bShadow(B, [[0.3, 1.0, 2.75, 2.25, 62], [0.3, 0.25, 1.15, 1.05, 120]], [[0.72, 0.65, 150]]);
  // the herb garden in front, inside a low wall
  polyPath(g, [P(1.2, 2.35, 0), P(2.85, 2.35, 0), P(2.85, 2.9, 0), P(1.2, 2.9, 0)]); g.fillStyle = '#5a7a34'; g.fill();
  for (let r = 0; r < 3; r++) for (let q = 0; q < 9; q++) {
    const p = P(1.32 + q * 0.17, 2.45 + r * 0.15, 0);
    g.fillStyle = ['#8ab84a', '#6a9a3a', '#b8a0d8'][(q + r) % 3]; circle(g, p[0], p[1] - 1.2 * S, 1.6 * S); g.fill();
  }
  // the bell tower at the back left
  const tw = boxPts(0.3, 0.25, 1.1, 1.05);
  prism(B, tw, 0, 96, {
    face: (a, b) => {
      archWindow(g, P, a, b, 0.5, 0.16, 74, 84, 6, '#1e1812');
      const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, bell = P(x, y, 79);
      g.fillStyle = '#c9a24a'; g.beginPath(); g.moveTo(bell[0] - 2.6 * S, bell[1] + 2.4 * S); g.quadraticCurveTo(bell[0], bell[1] - 7 * S, bell[0] + 2.6 * S, bell[1] + 2.4 * S); g.fill();
      slit(g, P, a, b, 0.5, 34, 48);
    },
  });
  pyramidRoof(B, 0.25, 0.2, 1.15, 1.1, 96, 34);
  {
    // a golden sun on a short spire
    const a = P(0.7, 0.65, 130), b = P(0.7, 0.65, 140);
    g.strokeStyle = '#6a4a1a'; g.lineWidth = 1.4 * S; line(g, a[0], a[1], b[0], b[1]);
    g.fillStyle = '#e8c04a'; circle(g, b[0], b[1] - 3 * S, 3.4 * S); g.fill();
    g.strokeStyle = '#e8c04a'; g.lineWidth = 1 * S;
    for (let k = 0; k < 8; k++) { const t = (k / 8) * TAU; line(g, b[0] + Math.cos(t) * 4.2 * S, b[1] - 3 * S + Math.sin(t) * 4.2 * S, b[0] + Math.cos(t) * 6 * S, b[1] - 3 * S + Math.sin(t) * 6 * S); }
    g.fillStyle = '#fff2b8'; circle(g, b[0] - 0.8 * S, b[1] - 3.8 * S, 1.2 * S); g.fill();
  }
  // the chapel: a long stone hall with tall arched windows
  const hall = hallAlongX(B, 0.3, 1.0, 2.75, 2.25, 36, 28, {
    foot: 6,
    front: { posts: [0, 1], windows: [[0.12, 0.2, 0.3, 0.88], [0.32, 0.4, 0.3, 0.88], [0.6, 0.68, 0.3, 0.88], [0.8, 0.88, 0.3, 0.88]], door: [0.44, 0.56, 0.8] },
    side: { posts: [0, 1], windows: [[0.4, 0.6, 0.35, 0.88]] },
  });
  // a round window in the gable end
  { const c = P(2.75, 1.62, 56); g.fillStyle = '#e8dfc6'; g.beginPath(); g.ellipse(c[0], c[1], 3.4 * S, 5.4 * S, 0.45, 0, TAU); g.fill(); g.fillStyle = col.dark; g.beginPath(); g.ellipse(c[0], c[1], 2.4 * S, 4 * S, 0.45, 0, TAU); g.fill(); g.fillStyle = '#f2d27a'; g.beginPath(); g.ellipse(c[0], c[1], 0.9 * S, 1.5 * S, 0.45, 0, TAU); g.fill(); }
  // the garden wall
  stoneBox(B, 1.15, 2.88, 2.9, 2.98, 0, 5);
  stoneBox(B, 2.82, 2.35, 2.92, 2.98, 0, 5);
  bPole(B, 0.25, 2.5, 0, 60, 'hang');
  return bFinish(B, [[0.25, 0.2, 0], [2.95, 0.9, 0], [2.95, 2.98, 0], [0.25, 2.98, 0], [0.25, 0.2, 96], [1.15, 0.2, 96], [1.15, 1.1, 96], [0.7, 0.65, 146],
    [0.3, 1.62, hall.ridge], [2.75, 1.62, hall.ridge], [0.25, 2.5, 62]]);
}

/** Dock: a plank pier on posts over the water, a net shed, a little crane, nets, fish racks and barrels. */
function makeDock(col) {
  const B = bCanvas(3, 3, 104, 8282), { g, P, S, rng } = B;
  bShadow(B, [[0.15, 0.15, 2.85, 2.85, 6], [0.25, 0.25, 1.45, 1.3, 46]], [[2.35, 0.55, 70]], 0.3);
  plankFace.keep = true;
  try {
    // posts going down into the water along the two open sides
    for (let q = 0; q <= 6; q++) { const t = 0.15 + q * 0.45; post(B, 2.85, t, -7, 6, 2.4); post(B, t, 2.85, -7, 6, 2.4); }
    // the deck: boards running along x
    const deck = [P(0.12, 0.12, 6), P(2.88, 0.12, 6), P(2.88, 2.88, 6), P(0.12, 2.88, 6)];
    polyPath(g, deck); g.fillStyle = '#9a7650'; g.fill();
    for (let q = 0; q < 22; q++) {
      const y0 = 0.12 + q * 2.76 / 22, y1 = y0 + 2.76 / 22;
      polyPath(g, [P(0.12, y0 + 0.01, 6), P(2.88, y0 + 0.01, 6), P(2.88, y1 - 0.01, 6), P(0.12, y1 - 0.01, 6)]);
      g.fillStyle = shade('#a8845a', 0.84 + rng.next() * 0.26); g.fill();
    }
    // the deck's edge facing the viewer
    polyPath(g, [P(0.12, 2.88, 6), P(2.88, 2.88, 6), P(2.88, 2.88, 3), P(0.12, 2.88, 3)]); g.fillStyle = '#6a4a2a'; g.fill();
    polyPath(g, [P(2.88, 2.88, 6), P(2.88, 0.12, 6), P(2.88, 0.12, 3), P(2.88, 2.88, 3)]); g.fillStyle = '#54381e'; g.fill();
  } finally { plankFace.keep = false; }
  // the net shed at the back
  const shed = hallAlongX(B, 0.25, 0.25, 1.45, 1.3, 24, 18, { foot: 6, front: { posts: [0, 1], door: [0.3, 0.7, 0.85] }, side: { posts: [0, 1], windows: [[0.35, 0.65, 0.45, 0.8]] } });
  // a fishing net hung to dry on a frame
  {
    const a = P(1.75, 0.4, 6), b = P(1.75, 0.4, 30), c = P(1.75, 1.35, 6), d = P(1.75, 1.35, 30);
    g.strokeStyle = '#3a2414'; g.lineWidth = 1.8 * S; line(g, a[0], a[1], b[0], b[1]); line(g, c[0], c[1], d[0], d[1]); line(g, b[0], b[1], d[0], d[1]);
    g.strokeStyle = 'rgba(70,60,44,0.75)'; g.lineWidth = 0.6 * S;
    for (let k = 1; k < 8; k++) { const t = k / 8, p = P(1.75, 0.4 + 0.95 * t, 30), q2 = P(1.75, 0.4 + 0.95 * t + 0.08, 12 + Math.sin(t * 3.1) * 3); line(g, p[0], p[1], q2[0], q2[1]); }
    for (let k = 0; k < 4; k++) { const z = 27 - k * 4.5; const p = P(1.75, 0.42, z), q2 = P(1.75, 1.33, z - 1.5); line(g, p[0], p[1], q2[0], q2[1]); }
  }
  // a wooden crane with a rope and a basket at the corner over the water
  {
    const base = P(2.35, 0.55, 6), top = P(2.35, 0.55, 60), tip = P(2.95, 1.2, 64);
    g.strokeStyle = '#3a2414'; g.lineWidth = 2.8 * S; line(g, base[0], base[1], top[0], top[1]);
    g.lineWidth = 2.2 * S; line(g, top[0], top[1], tip[0], tip[1]);
    const brace = P(2.35, 0.55, 40); g.lineWidth = 1.4 * S; line(g, brace[0], brace[1], P(2.7, 0.92, 62)[0], P(2.7, 0.92, 62)[1]);
    const hang = P(2.95, 1.2, 34); g.strokeStyle = '#c9b48a'; g.lineWidth = 0.7 * S; line(g, tip[0], tip[1], hang[0], hang[1]);
    g.fillStyle = '#8a6a42'; g.beginPath(); g.ellipse(hang[0], hang[1] + 2 * S, 3.2 * S, 2 * S, 0, 0, TAU); g.fill();
    g.fillStyle = '#b8c4cc'; circle(g, hang[0] - 1 * S, hang[1], 1 * S); g.fill(); circle(g, hang[0] + 1.2 * S, hang[1] + 0.4 * S, 0.9 * S); g.fill();
  }
  // a rack of fish drying, barrels and a coil of rope at the front
  {
    const a = P(0.45, 2.2, 6), b = P(1.35, 2.2, 6), a2 = P(0.45, 2.2, 22), b2 = P(1.35, 2.2, 22);
    g.strokeStyle = '#3a2414'; g.lineWidth = 1.6 * S; line(g, a[0], a[1], a2[0], a2[1]); line(g, b[0], b[1], b2[0], b2[1]); line(g, a2[0], a2[1], b2[0], b2[1]);
    for (let k = 0; k < 7; k++) {
      const p = P(0.52 + k * 0.12, 2.2, 21);
      g.fillStyle = k % 2 ? '#9aa8b0' : '#b8c4cc'; g.beginPath(); g.ellipse(p[0], p[1] + 3.4 * S, 1.1 * S, 3 * S, 0, 0, TAU); g.fill();
    }
  }
  barrelAt(B, 2.2, 2.0); barrelAt(B, 2.5, 2.25, 2.8, 7); crateAt(B, 1.65, 2.3, 0.26, 6);
  { const p = P(2.45, 2.6, 6); g.strokeStyle = '#c9b48a'; g.lineWidth = 1.2 * S; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(p[0], p[1] - k * 1.1 * S, (3.2 - k * 0.6) * S, (1.6 - k * 0.3) * S, 0, 0, TAU); g.stroke(); } }
  bPole(B, 0.2, 2.75, 6, 62, 'hang');
  return bFinish(B, [[0.12, 0.12, 0], [2.9, 0.12, 0], [2.9, 2.9, 0], [0.12, 2.9, 0], [0.25, 0.78, shed.ridge], [1.45, 0.78, shed.ridge], [2.35, 0.55, 62], [2.95, 1.2, 66], [0.2, 2.75, 64]]);
}
