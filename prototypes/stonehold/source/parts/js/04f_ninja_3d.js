/* ============================== NINJA SURVIVAL · 3D FIGURES ============================== */
/* Ren the ninja and the monsters are built from simple 3D shapes (with the three.js library),
   posed for each moment of each move, and drawn with Stonehold's own projection: 2:1 isometric,
   seen from 45° round and 30° down. Each pose is turned into a picture once, with a dark outline,
   and kept, so the figures sit in the 2D world like everyone else and cost no more to draw.
   Pictures that have not been used for a while are thrown away to keep memory low on an iPad. */
const N3 = (() => {
  const U2PX = 32 / Math.SQRT1_2, D = Math.PI / 180;
  const GLW = 640, GLH = 640;               // the 3D drawing surface; every picture is drawn in one corner of it
  const BUCKETS = [1, 1.25, 1.5, 1.75, 2, 2.25];
  const BUDGET_PX = 9e6;                    // pixels of kept pictures before the oldest go
  let T = null;                             // the three.js library, once loaded
  const N3 = { ok: false, failed: false, cache: new Map(), px: 0, clock: 0, models: {}, bakeMs: 0, baked: 0, frameBudget: 5 };

  /* ---------------------------------------------------------------- building blocks */
  const M = {};
  const std = (o) => new T.MeshStandardMaterial(o);
  function mats() {
    M.cloth = (c, r = 0.82) => std({ color: c, roughness: r, metalness: 0 });
    M.lacq = (c) => std({ color: c, roughness: 0.32, metalness: 0.05 });
    M.metal = (c, r = 0.28) => std({ color: c, roughness: r, metalness: 0.95 });
    M.skin = (c = '#d9a57c') => std({ color: c, roughness: 0.62, metalness: 0 });
    M.glow = (c, i = 2.2) => std({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.4 });
  }
  function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); return m; }
  function grp(x = 0, y = 0, z = 0) { const g = new T.Group(); g.position.set(x, y, z); return g; }
  /** A rounded, tapered limb hanging down the group's -Y axis. */
  function limb(L, r0, r1, mat, seg = 12) {
    const g = new T.Group();
    g.add(mesh(new T.CylinderGeometry(r0, r1, L, seg, 1, true), mat, 0, -L / 2, 0));
    g.add(mesh(new T.SphereGeometry(r0, seg, 8), mat));
    g.add(mesh(new T.SphereGeometry(r1, seg, 8), mat, 0, -L, 0));
    return g;
  }
  function lathe(profile, mat, seg = 20) { return mesh(new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), seg), mat); }
  /** A strip of cloth whose shape can be changed for every pose without making a new one. */
  const RIB_N = 16;
  function ribbon(mat) {
    const g = new T.BufferGeometry(), idx = [];
    g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((RIB_N + 1) * 6), 3));
    for (let i = 0; i < RIB_N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    const m = mat.clone(); m.side = T.DoubleSide;
    const r = new T.Mesh(g, m); r.frustumCulled = false;
    return r;
  }
  const _p = [];
  /** Lays a ribbon along points (a Catmull-Rom curve through them), width wide across `side`. */
  function shapeRibbon(r, pts, width, side, taper) {
    const pos = r.geometry.attributes.position, a = pos.array, n = pts.length - 1;
    for (let i = 0; i <= RIB_N; i++) {
      const t = (i / RIB_N) * n, s = Math.min(n - 1, Math.floor(t)), f = t - s;
      const p0 = pts[Math.max(0, s - 1)], p1 = pts[s], p2 = pts[s + 1], p3 = pts[Math.min(n, s + 2)];
      for (let c = 0; c < 3; c++) {
        const k = ['x', 'y', 'z'][c];
        _p[c] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * f * f * f);
      }
      const w = (width * (1 - taper * (i / RIB_N))) / 2, o = i * 6;
      a[o] = _p[0] - side.x * w; a[o + 1] = _p[1] - side.y * w; a[o + 2] = _p[2] - side.z * w;
      a[o + 3] = _p[0] + side.x * w; a[o + 4] = _p[1] + side.y * w; a[o + 5] = _p[2] + side.z * w;
    }
    pos.needsUpdate = true;
    r.geometry.computeVertexNormals();
    r.geometry.computeBoundingSphere();
  }
  function rock(r, detail, seed, mat, squash = [1, 1, 1]) {
    let geo = new T.IcosahedronGeometry(r, detail);
    geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
    geo = T.mergeVertices(geo);
    const p = geo.attributes.position; let s = seed;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < p.count; i++) { const k = 0.82 + rnd() * 0.3; p.setXYZ(i, p.getX(i) * k * squash[0], p.getY(i) * k * squash[1], p.getZ(i) * k * squash[2]); }
    geo = geo.toNonIndexed(); geo.computeVertexNormals();
    return new T.Mesh(geo, mat);
  }

  /* ---------------------------------------------------------------- the ninjas */
  // Twenty looks to choose from (ten boys, then ten girls): colours, hair, hood, mask and build. The first is Ren.
  const NL = (name, girl, desc, o) => Object.assign({ name, girl, desc, trim: 'gold', hood: false, mask: 'none', band: false, scarf: false, pad: true, wrap: null, tie: '#8f8468', boot: '#15171d' }, o);
  const NINJA_LOOKS = [
    NL('Ren', false, 'Navy and crimson, hooded and masked', { gi: '#232a3d', dark: '#171c2a', inner: '#4a536b', wrap: '#2c3242', accent: '#b3202a', accent2: '#7a121b', plate: '#5a1218', skin: '#d9a57c', hood: true, mask: 'full', band: true, scarf: true }),
    NL('Daichi', false, 'Forest green and amber, topknot', { gi: '#2f4a2a', dark: '#1e301b', inner: '#6b7a4a', accent: '#c98a1e', accent2: '#8a5a10', plate: '#3d2a14', trim: 'bronze', skin: '#b9845a', hair: 'topknot', hairC: '#14100c', band: true }),
    NL('Kaito', false, 'Charcoal and teal, hooded and masked', { gi: '#2b2e33', dark: '#1a1c20', inner: '#5b6168', accent: '#1f9e98', accent2: '#126460', plate: '#22353a', trim: 'silver', skin: '#e0b48c', hood: true, mask: 'full', scarf: true }),
    NL('Sora', false, 'Sky slate and ivory, spiky brown hair', { gi: '#3a5878', dark: '#24384f', inner: '#9ab0c4', accent: '#e8dcc0', accent2: '#b8a888', plate: '#2a3e55', trim: 'silver', skin: '#f0c8a0', hair: 'spiky', hairC: '#3a2414', scarf: true }),
    NL('Jiro', false, 'Desert sand and rust, hooded and masked', { gi: '#a08a62', dark: '#6e5c3c', inner: '#c8b48a', accent: '#a3471e', accent2: '#6e2c10', plate: '#5a3a1c', trim: 'bronze', skin: '#8a5a36', hood: true, mask: 'full', band: true, scarf: true, boot: '#3a2a1a' }),
    NL('Haru', false, 'All black with a white scarf', { gi: '#1c1c1e', dark: '#0e0e10', inner: '#3a3a3e', accent: '#e8e8e8', accent2: '#a8a8ac', plate: '#2a2a2e', trim: 'silver', skin: '#e6bc94', hair: 'short', hairC: '#121010', scarf: true }),
    NL('Tetsu', false, 'Slate and mustard, red crest of hair, masked', { gi: '#3d4450', dark: '#262b33', inner: '#6a7280', accent: '#c9a227', accent2: '#8a6e14', plate: '#4a3a10', trim: 'black', skin: '#c8946a', hair: 'mohawk', hairC: '#7a1c12', mask: 'full' }),
    NL('Riku', false, 'Deep purple and lilac, long ponytail', { gi: '#3a2850', dark: '#251a35', inner: '#6a5a88', accent: '#b8b0d0', accent2: '#7a7090', plate: '#2a1c3c', trim: 'silver', skin: '#f2d2b6', hair: 'ponytail', hairC: '#16121a', band: true }),
    NL('Goro', false, 'Olive and red, grey hair and beard', { gi: '#4a4a2a', dark: '#30301a', inner: '#7a7a52', accent: '#9a2a1e', accent2: '#5e140c', plate: '#3a1a10', trim: 'bronze', skin: '#c08860', hair: 'short', hairC: '#9a9a96', beard: true }),
    NL('Kenta', false, 'Snow white and sky blue, hooded and masked', { gi: '#d8d4c8', dark: '#a8a498', inner: '#eeeae0', wrap: '#bcb8ac', accent: '#5a9ad8', accent2: '#2e66a8', plate: '#7a9cc0', trim: 'silver', skin: '#e8c098', hood: true, mask: 'full', band: true, scarf: true, boot: '#5a5650' }),
    NL('Aiko', true, 'Plum and gold, black ponytail', { gi: '#4a2448', dark: '#30152e', inner: '#7a4a72', accent: '#d8a838', accent2: '#9a7420', plate: '#3a1030', skin: '#f0c8a8', hair: 'ponytail', hairC: '#16100e', band: true }),
    NL('Yuki', true, 'Snow white and ice blue, silver bob', { gi: '#e4e6ea', dark: '#b4bac4', inner: '#f4f6f8', wrap: '#c4cad4', accent: '#5ab8e0', accent2: '#2a7aa8', plate: '#8ab8d8', trim: 'silver', skin: '#f6dcc8', hair: 'bob', hairC: '#8e9ab4', scarf: true, boot: '#6a7280' }),
    NL('Kaede', true, 'Crimson and black, hooded and masked, ponytail', { gi: '#7a1a1e', dark: '#4a0e12', inner: '#a84040', accent: '#1e1e22', accent2: '#0e0e10', plate: '#2a0a0c', skin: '#e8b890', hood: true, mask: 'full', hair: 'hoodTail', hairC: '#120e0e', scarf: true }),
    NL('Mei', true, 'Teal and coral, hair in a bun', { gi: '#1e5a5a', dark: '#123c3c', inner: '#4a8a84', accent: '#e8705a', accent2: '#a84838', plate: '#0e3a3a', skin: '#c8946a', hair: 'bun', hairC: '#2e1a0e', scarf: true }),
    NL('Emi', true, 'Black and violet, long black hair, masked', { gi: '#16141c', dark: '#0c0a10', inner: '#3a3048', accent: '#8a4ad8', accent2: '#5a2a98', plate: '#24143a', trim: 'silver', skin: '#f0d0b8', hair: 'long', hairC: '#100c12', mask: 'full' }),
    NL('Hana', true, 'Emerald and gold, auburn braid', { gi: '#1e5a34', dark: '#123a20', inner: '#4a8a5a', accent: '#d8b040', accent2: '#987a20', plate: '#0e3a1c', skin: '#f2c8a4', hair: 'braid', hairC: '#8a3a1a', band: true }),
    NL('Suzu', true, 'Midnight blue and pink, black bob, masked', { gi: '#1c2038', dark: '#10132a', inner: '#3c4268', accent: '#e87aa8', accent2: '#a84a78', plate: '#2a1a3a', trim: 'silver', skin: '#e8c4a0', hair: 'bob', hairC: '#120e14', mask: 'full', band: true, scarf: true }),
    NL('Nami', true, 'Mustard and forest green, twin tails', { gi: '#a8862a', dark: '#6e5414', inner: '#d0b25a', accent: '#2e5a2a', accent2: '#1a3a18', plate: '#3a2a0e', trim: 'bronze', skin: '#7a4a2a', hair: 'twin', hairC: '#14100c', band: true, boot: '#2a1e10' }),
    NL('Akane', true, 'Dusty rose and grey, long brown hair', { gi: '#8a5260', dark: '#5a3440', inner: '#b08088', accent: '#5a5e66', accent2: '#3a3e44', plate: '#3a2a30', trim: 'silver', skin: '#e6b896', hair: 'long', hairC: '#5a3418', band: true }),
    NL('Chiyo', true, 'Ash grey and jade, short copper hair', { gi: '#5a5a5a', dark: '#3a3a3a', inner: '#8a8a8a', accent: '#3aa878', accent2: '#1e7050', plate: '#2a3a32', skin: '#f4d4b8', hair: 'short', hairC: '#b4522a', band: true, scarf: true }),
    NL('Master Hōzan', false, 'The old teacher', { gi: '#5a4632', dark: '#3a2c1e', inner: '#8a7458', accent: '#c9a14a', accent2: '#8a6a2a', plate: '#3a2a1a', trim: 'gold', skin: '#c89a74', hair: 'topknot', hairC: '#e4e4e0', beard: true }),
    NL('The Hollow Mask', false, 'The masked stranger', { gi: '#1a1420', dark: '#0e0a12', inner: '#3a2a48', accent: '#8a2ad0', accent2: '#5a1490', plate: '#22122e', trim: 'black', skin: '#bfb8c8', hood: true, mask: 'full', scarf: true }),
  ];
  const TRIM = { gold: '#c9a14a', silver: '#c8ccd2', bronze: '#a8703a', black: '#2e2e32' };
  /** Hair on a bare head (or a tail through the hood), in the look's hair colour. */
  function addHair(head, st, C, tails) {
    const H = C.hair, up = new T.Vector3(0, 1, 0);
    const cap = (theta = 0.56, tilt = -0.5, r = 0.108) => { const m = mesh(new T.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI * theta), H, 0, 0.004, -0.006); m.rotation.x = tilt; m.scale.set(1.03, 1.08, 1.06); head.add(m); return m; };
    const bangs = () => { for (const [x, y, z, k] of [[-0.046, 0.056, 0.08, 1], [0, 0.064, 0.088, 1.15], [0.046, 0.056, 0.08, 1]]) { const b = mesh(new T.SphereGeometry(0.03 * k, 8, 6), H, x, y, z); b.scale.set(1.25, 0.55, 0.7); head.add(b); } };
    const spike = (d, r, L, at = 0.085) => { const v = new T.Vector3(...d).normalize(), c = mesh(new T.ConeGeometry(r, L, 6), H, v.x * at, v.y * at + 0.01, v.z * at); c.quaternion.setFromUnitVectors(up, v); c.translateY(L * 0.4); head.add(c); return c; };
    const tie = (x, y, z, r) => head.add(mesh(new T.SphereGeometry(r, 8, 6), C.red, x, y, z));
    const tail = (x, y, z, rx, rz, L, r0, flowW) => {
      const g = grp(x, y, z); g.rotation.set(rx, 0, rz); head.add(g);
      g.add(limb(L, r0, r0 * 0.3, H, 10));
      if (flowW) { const a = grp(x, y - 0.03, z - 0.02); head.add(a); tails.push({ at: a, r: ribbon(H), w: flowW, L: 0.55, droop: 1.6, off: [0, -0.04, -0.02], taper: 0.8 }); }
      tie(x, y, z, r0 * 0.95);
    };
    switch (st) {
      case 'short': cap(); bangs(); break;
      case 'spiky': cap(); for (let k = 0; k < 9; k++) { const a = -1.3 + k * 0.325; spike([Math.sin(a) * 0.9, 0.55 + 0.25 * Math.cos(a * 2), -0.55 - 0.2 * Math.cos(a)], 0.028, 0.1); } bangs(); break;
      case 'mohawk': for (let k = 0; k < 6; k++) { const b = -0.25 + k * 0.38; const c = spike([0, Math.cos(b), -Math.sin(b) * 1.1], 0.03, 0.09 + 0.02 * Math.sin(k), 0.09); c.scale.x = 0.45; } break;
      case 'topknot': cap(0.5, -0.4); head.add(mesh(new T.CylinderGeometry(0.022, 0.026, 0.05, 8), H, 0, 0.115, -0.03)); head.add(mesh(new T.SphereGeometry(0.032, 10, 8), H, 0, 0.15, -0.035)); tie(0, 0.128, -0.031, 0.026); break;
      case 'ponytail': cap(); bangs(); tail(0, 0.04, -0.1, 0.6, 0, 0.3, 0.034, 0.05); break;
      case 'hoodTail': tail(0, 0.03, -0.1, 0.55, 0, 0.3, 0.032, 0.045); break;
      case 'twin': cap(); bangs(); for (const sx of [-1, 1]) tail(sx * 0.085, 0.06, -0.05, 0.45, sx * 0.4, 0.26, 0.03, 0.04); break;
      case 'bun': cap(); bangs(); head.add(mesh(new T.SphereGeometry(0.052, 12, 10), H, 0, 0.085, -0.085)); { const r = mesh(new T.TorusGeometry(0.03, 0.008, 6, 14), C.red, 0, 0.07, -0.07); r.rotation.x = 0.9; head.add(r); } break;
      case 'bob': cap(0.68, -0.22, 0.112); bangs(); break;
      case 'long': { cap(0.6, -0.42); bangs(); const b = mesh(new T.SphereGeometry(0.1, 14, 10), H, 0, -0.12, -0.075); b.scale.set(1.05, 2.0, 0.42); head.add(b);
        const a = grp(0, -0.26, -0.08); head.add(a); tails.push({ at: a, r: ribbon(H), w: 0.15, L: 0.32, droop: 1.2, off: [0, 0, 0], taper: 0.6 }); break; }
      case 'braid': cap(); bangs(); for (let k = 0; k < 6; k++) { const b = mesh(new T.SphereGeometry(0.03 - k * 0.0025, 8, 6), H, 0, -0.005 - k * 0.046, -0.105 - k * 0.012); b.scale.set(1, 1.15, 0.9); head.add(b); } tie(0, -0.28, -0.175, 0.016); break;
      default: break;
    }
  }
  /** One of the ninjas (Ren unless another look is given), or his shadow twin, or the Spirit Colossus made of light. */
  function makeNinja(style, look = NINJA_LOOKS[0]) {
    const Lk = look, girl = Lk.girl, gk = girl ? 0.86 : 1;   // girls are slimmer in the arms and legs
    const C = {
      gi: M.cloth(Lk.gi), giDark: M.cloth(Lk.dark), inner: M.cloth(Lk.inner), wrap: M.cloth(Lk.wrap || Lk.dark, 0.9), tie: M.cloth(Lk.tie, 0.9),
      red: M.cloth(Lk.accent, 0.7), redDark: M.cloth(Lk.accent2, 0.7), skin: M.skin(Lk.skin), boot: M.cloth(Lk.boot, 0.7),
      steel: M.metal('#dfe6ee', 0.16), iron: M.metal('#5d6470', 0.38), gold: M.metal(TRIM[Lk.trim] || TRIM.gold, 0.3),
      plate: M.lacq(Lk.plate), eye: std({ color: '#1a1410', roughness: 0.2 }), shine: M.glow('#ffffff', 1.5),
      hilt: M.cloth('#1a1a1a', 0.6), sheath: M.lacq('#14100e'), hair: M.cloth(Lk.hairC || '#14100c', 0.55),
    };
    // a shadow twin is Ren made of dusk; the Spirit Colossus is Ren made of blue light
    if (style) {
      const ghost = style === 'shade'
        ? (c) => std({ color: c, roughness: 0.6, transparent: true, opacity: 0.82, emissive: '#3a1f7a', emissiveIntensity: 0.55 })
        : (c) => std({ color: c, roughness: 0.3, transparent: true, opacity: 0.55, emissive: '#5aa8ff', emissiveIntensity: 1.6, depthWrite: false });
      const tone = style === 'shade' ? ['#2a2140', '#1c1630', '#4b3a78', '#7a52d8'] : ['#6fb8ff', '#3f86e8', '#bfe4ff', '#e0f4ff'];
      for (const k of Object.keys(C)) {
        const v = k === 'red' || k === 'redDark' || k === 'plate' ? tone[3] : k === 'steel' || k === 'gold' || k === 'shine' ? tone[2] : k === 'skin' || k === 'inner' ? tone[2] : k.includes('Dark') || k === 'boot' || k === 'hilt' || k === 'sheath' ? tone[1] : tone[0];
        C[k] = ghost(v);
      }
    }
    const root = grp(), all = grp(), J = { all };
    root.add(all);
    const hips = (J.hips = grp(0, 0.92, 0)); all.add(hips);
    hips.add(lathe([[0.001, -0.1], [0.12, -0.09], [0.15, -0.02], [0.145, 0.06], [0.001, 0.07]], C.giDark));
    const belt = lathe([[0.152, -0.02], [0.158, 0.02], [0.155, 0.06], [0.15, 0.065]], C.red); belt.scale.set(1, 1, 0.78); hips.add(belt);
    const knot = mesh(new T.SphereGeometry(0.035, 10, 8), C.red, -0.07, 0.03, 0.12); knot.scale.set(1.2, 0.8, 0.7); hips.add(knot);
    J.beltTail = grp(-0.06, 0.02, 0.13); hips.add(J.beltTail);
    const skirt = lathe(girl ? [[0.15, 0.0], [0.17, -0.08], [0.21, -0.22], [0.225, -0.3]] : [[0.15, 0.0], [0.17, -0.08], [0.2, -0.2], [0.21, -0.24]], C.gi); skirt.scale.set(1, 1, 0.8); hips.add(skirt);
    const spine = (J.spine = grp(0, 0.06, 0)); hips.add(spine);
    const chest = (J.chest = grp(0, 0.2, 0)); spine.add(chest);
    const torso = lathe([[0.001, -0.22], [0.135, -0.21], [0.15, -0.1], [0.17, 0.0], [0.19, 0.12], [0.18, 0.2], [0.11, 0.26], [0.001, 0.27]], C.gi);
    if (girl) torso.scale.set(0.95, 1, 0.68); else torso.scale.set(1.05, 1, 0.72);
    chest.add(torso);
    const brp = mesh(new T.SphereGeometry(0.17, 20, 12, -0.95, 1.9, Math.PI * 0.3, Math.PI * 0.32), C.plate, 0, 0.02, -0.02); brp.scale.set(1.08, 1.05, 0.84); chest.add(brp);
    const bpr = mesh(new T.TorusGeometry(0.15, 0.006, 6, 20, 1.9), C.gold, 0, -0.065, -0.005); bpr.rotation.set(Math.PI / 2 - 0.1, 0, Math.PI / 2 - 0.95); bpr.scale.set(1.12, 0.9, 1); chest.add(bpr);
    const lapel = (s) => { const m = mesh(new T.BoxGeometry(0.035, 0.1, 0.02), C.inner, s * 0.03, 0.2, 0.09); m.rotation.z = s * 0.5; m.rotation.x = -0.35; return m; };
    chest.add(lapel(1), lapel(-1));
    const sh = (J.sheath = grp(0.02, 0.06, -0.15)); sh.rotation.z = 0.75; sh.rotation.x = 0.12;
    sh.add(mesh(new T.CylinderGeometry(0.022, 0.018, 0.78, 8), C.sheath));
    sh.add(mesh(new T.CylinderGeometry(0.026, 0.026, 0.04, 8), C.gold, 0, 0.37, 0), mesh(new T.CylinderGeometry(0.02, 0.02, 0.04, 8), C.gold, 0, -0.38, 0));
    chest.add(sh);
    if (Lk.scarf) {
      const scarf = mesh(new T.TorusGeometry(0.085, 0.035, 8, 18), C.red, 0, 0.25, -0.01); scarf.rotation.x = Math.PI / 2 - 0.25; chest.add(scarf);
    }
    J.scarfTail = grp(0.03, 0.25, -0.08); chest.add(J.scarfTail);
    const neck = (J.neck = grp(0, 0.27, 0)); chest.add(neck);
    neck.add(mesh(new T.CylinderGeometry(0.045, 0.05, 0.08, 10), C.giDark, 0, 0.03, 0));
    const head = (J.head = grp(0, 0.12, 0.01)); neck.add(head);
    const hooded = Lk.hood, hairTails = [];
    const skull = mesh(new T.SphereGeometry(0.1, 20, 14), hooded ? C.gi : C.skin); skull.scale.set(girl ? 0.93 : 0.95, 1.08, 1.02); head.add(skull);
    if (hooded) { const band = mesh(new T.CylinderGeometry(0.101, 0.099, 0.042, 20, 1, true, -0.95, 1.9), C.skin, 0, 0.012, 0); band.scale.set(0.97, 1, 1.05); head.add(band); }
    for (const s of [-1, 1]) {
      const e = mesh(new T.SphereGeometry(girl ? 0.016 : 0.014, 8, 6), C.eye, s * 0.036, 0.012, 0.092); e.scale.set(1.25, girl ? 0.85 : 0.7, 0.5); head.add(e);
      head.add(mesh(new T.SphereGeometry(0.004, 6, 4), C.shine, s * 0.032, 0.016, 0.1));
      const brow = mesh(new T.BoxGeometry(girl ? 0.034 : 0.04, girl ? 0.006 : 0.009, 0.012), hooded ? C.giDark : C.hair, s * 0.036, girl ? 0.036 : 0.034, 0.098); brow.rotation.z = -s * (girl ? 0.18 : 0.32); head.add(brow);
    }
    if (Lk.mask === 'full') { const mask = mesh(new T.SphereGeometry(0.098, 18, 10, -1.1, 2.2, Math.PI * 0.55, Math.PI * 0.35), C.giDark); mask.scale.set(0.98, 1.05, 1.12); head.add(mask); }
    else if (!hooded) {
      // a face: nose and mouth, just enough to read at this size
      head.add(mesh(new T.SphereGeometry(0.011, 6, 5), C.skin, 0, -0.012, 0.1));
      const mo = mesh(new T.BoxGeometry(girl ? 0.022 : 0.028, 0.005, 0.006), std({ color: girl ? '#a8454a' : '#6a3a2a', roughness: 0.6 }), 0, -0.042, 0.093); head.add(mo);
    }
    if (Lk.beard) { const bd = mesh(new T.SphereGeometry(0.07, 14, 10, -1.2, 2.4, Math.PI * 0.55, Math.PI * 0.4), C.hair, 0, 0.0, 0.012); bd.scale.set(1.02, 1.15, 1.12); head.add(bd); }
    if (Lk.band) {
      const hb = mesh(new T.CylinderGeometry(0.103, 0.103, 0.022, 24, 1, true), C.red, 0, hooded ? 0.05 : 0.058, -0.004); hb.rotation.x = -0.22; hb.scale.set(hooded ? 0.97 : 1.04, 1, hooded ? 1.03 : 1.1); head.add(hb);
      const hbk = mesh(new T.SphereGeometry(0.02, 8, 6), C.redDark, 0, 0.03, -0.1 - (hooded ? 0 : 0.012)); hbk.scale.set(1.3, 0.8, 0.7); head.add(hbk);
    }
    J.bandTail = grp(0, 0.03, -0.105 - (hooded ? 0 : 0.012)); head.add(J.bandTail);
    if (Lk.hair) addHair(head, Lk.hair, C, hairTails);
    const arm = (s) => {
      const a = grp(s * (girl ? 0.188 : 0.205), 0.17, -0.005); chest.add(a);
      const pad = mesh(new T.SphereGeometry(girl ? 0.066 : 0.075, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), s > 0 && Lk.pad ? C.plate : C.gi, 0, 0.005, 0); pad.scale.set(1.15, 0.75, 1.1); pad.rotation.z = -s * 0.35; a.add(pad);
      if (s > 0 && Lk.pad) { const rim = mesh(new T.TorusGeometry(0.083, 0.006, 6, 18), C.gold, 0, 0.002, 0); rim.rotation.x = Math.PI / 2; rim.rotation.y = -s * 0.35; rim.scale.set(1.12, 1.08, 1); a.add(rim); }
      a.add(limb(0.28, 0.058 * gk, 0.048 * gk, C.gi));
      const el = grp(0, -0.28, 0); a.add(el);
      el.add(limb(0.25, 0.045 * gk, 0.036 * gk, C.giDark));
      el.add(mesh(new T.CylinderGeometry(0.05 * gk, 0.043 * gk, 0.15, 12), C.iron, 0, -0.14, 0));
      for (const y of [-0.075, -0.2]) el.add(mesh(new T.TorusGeometry(0.048 * gk, 0.006, 6, 14), C.gold, 0, y, 0).rotateX(Math.PI / 2));
      const hand = grp(0, -0.26, 0); el.add(hand);
      const fist = mesh(new T.SphereGeometry(0.042, 10, 8), C.boot, 0, -0.02, 0); fist.scale.set(0.9, 1.1, 1.1); hand.add(fist);
      return { a, el, hand };
    };
    const L = arm(1), R = arm(-1);
    Object.assign(J, { shL: L.a, elL: L.el, handL: L.hand, shR: R.a, elR: R.el, handR: R.hand });
    const kat = (J.katana = grp(0, -0.03, 0)); R.hand.add(kat);
    kat.add(mesh(new T.CylinderGeometry(0.014, 0.014, 0.24, 8), C.hilt, 0, 0.02, 0));
    for (let i = 0; i < 5; i++) kat.add(mesh(new T.TorusGeometry(0.015, 0.004, 4, 8), C.tie, 0, -0.07 + i * 0.04, 0).rotateX(Math.PI / 2));
    kat.add(mesh(new T.CylinderGeometry(0.045, 0.045, 0.01, 16), C.gold, 0, -0.105, 0));
    const bl = new T.BoxGeometry(0.007, 0.82, 0.034, 1, 16, 1), bp = bl.attributes.position;
    for (let i = 0; i < bp.count; i++) { const y = bp.getY(i), t = (y + 0.41) / 0.82; bp.setXYZ(i, bp.getX(i), y, bp.getZ(i) + 0.035 * t * t); }
    bl.computeVertexNormals();
    kat.add(mesh(bl, C.steel, 0, -0.52, 0));
    J.edge = mesh(new T.BoxGeometry(0.004, 0.8, 0.006), std({ color: '#bfefff', emissive: '#7fdcff', emissiveIntensity: 0, roughness: 0.2 }), 0, -0.52, -0.017);
    { const ep = J.edge.geometry.attributes.position; for (let i = 0; i < ep.count; i++) { const t = (ep.getY(i) + 0.4) / 0.8; ep.setZ(i, ep.getZ(i) + 0.035 * t * t); } }
    kat.add(J.edge);
    const leg = (s) => {
      const hp = grp(s * 0.085, -0.04, 0); hips.add(hp);
      hp.add(lathe([[0.075, 0.02], [0.088, -0.06], [0.092, -0.2], [0.075, -0.4], [0.06, -0.44]].map(([r, y]) => [r * gk, y]), C.gi, 16));
      hp.add(mesh(new T.BoxGeometry(0.05, 0.07, 0.04), C.boot, s * 0.075, -0.16, 0.02));
      const kn = grp(0, -0.43, 0); hp.add(kn);
      kn.add(limb(0.4, 0.058 * gk, 0.045 * gk, C.wrap));
      for (let i = 0; i < 5; i++) kn.add(mesh(new T.TorusGeometry((0.057 - i * 0.002) * gk, 0.005, 4, 12), C.tie, 0, -0.07 - i * 0.065, 0).rotateX(Math.PI / 2 + (i % 2 ? 0.3 : -0.3)));
      kn.add(mesh(new T.CylinderGeometry(0.046 * gk, 0.04 * gk, 0.2, 10, 1, true, -0.9, 1.8), C.iron, 0, -0.18, 0.012));
      const ft = grp(0, -0.42, 0); kn.add(ft);
      const boot = mesh(new T.SphereGeometry(0.06, 12, 8), C.boot, 0, -0.025, 0.05); boot.scale.set(0.85, 0.6, 1.7); ft.add(boot);
      return { hp, kn, ft };
    };
    const LL = leg(1), RL = leg(-1);
    Object.assign(J, { hipL: LL.hp, kneeL: LL.kn, footL: LL.ft, hipR: RL.hp, kneeR: RL.kn, footR: RL.ft });
    J.tails = [
      ...(Lk.scarf ? [
        { at: J.scarfTail, r: ribbon(C.red), w: 0.085, L: 1, droop: 1, off: [0, 0, 0], taper: 0.4 },
        { at: J.scarfTail, r: ribbon(C.redDark), w: 0.07, L: 0.75, droop: 1.4, off: [0.03, -0.03, 0], taper: 0.4 }] : []),
      ...(Lk.band ? [
        { at: J.bandTail, r: ribbon(C.red), w: 0.03, L: 0.5, droop: 0.35, off: [0, 0, 0], taper: 0.3 },
        { at: J.bandTail, r: ribbon(C.redDark), w: 0.026, L: 0.42, droop: 0.6, off: [0.02, -0.015, 0], taper: 0.3 }] : []),
      { at: J.beltTail, r: ribbon(C.redDark), w: 0.05, L: 0.36, droop: 2.2, off: [-0.01, 0, 0], taper: 0.2, belt: true },
      { at: J.beltTail, r: ribbon(C.red), w: 0.045, L: 0.42, droop: 2.4, off: [0.02, 0, 0.01], taper: 0.2, belt: true },
      ...hairTails,
    ];
    for (const t of J.tails) t.at.add(t.r);
    all.scale.setScalar(girl ? 0.64 : 0.66);
    root.userData = { J, C, kind: 'ninja' };
    return root;
  }
  const V = (x, y, z) => ({ x, y, z });
  /** Puts Ren in a pose: joint angles in degrees [x, y, z], how low the hips sit, the sword, its glow, and how the cloth flows. */
  function poseNinja(n, p) {
    const { J } = n.userData;
    for (const k of NINJA_JOINTS) J[k].rotation.set(0, 0, 0);
    for (const k in p.j) { const a = p.j[k]; J[k].rotation.set(a[0] * D, a[1] * D, (a[2] || 0) * D); }
    J.hips.position.y = 0.92 + (p.drop || 0);
    J.hips.position.z = p.shift || 0;
    const kt = p.katana || [0, 0, 0];
    J.katana.rotation.set(kt[0] * D, kt[1] * D, kt[2] * D);
    J.edge.material.emissiveIntensity = p.glow || 0;
    const rr = p.root || [0, 0, 0];
    J.all.rotation.set(rr[0] * D, rr[1] * D, rr[2] * D);
    J.all.position.y = p.lift || 0;
    // the cloth: tails flowing along `flow`, waving a little and drooping
    const fl = p.flow || [0, 0.1, -1], fn = Math.hypot(fl[0], fl[1], fl[2]) || 1, f = V(fl[0] / fn, fl[1] / fn, fl[2] / fn);
    let side = V(-f.z, 0, f.x); const sl = Math.hypot(side.x, side.z);
    side = sl < 0.3 ? V(1, 0, 0) : V(side.x / sl, 0, side.z / sl);
    const wave = p.wave ?? 0.05, len = p.len ?? 0.55, droop = p.droop ?? 0.12;
    for (const t of J.tails) {
      const L = t.belt ? t.L * (0.5 + len * 0.5) : len * t.L, dr = t.belt ? 0.05 + droop * 0.3 : droop * t.droop, pts = [];
      const ff = t.belt ? V(f.x * 0.5, -1, f.z * 0.5) : f;
      for (let i = 0; i <= 5; i++) {
        const s = i / 5;
        pts.push(V(t.off[0] + ff.x * L * s + Math.sin(s * 5 + 1) * wave, t.off[1] + ff.y * L * s - dr * s * s, t.off[2] + ff.z * L * s + Math.cos(s * 4) * wave * 0.5));
      }
      shapeRibbon(t.r, pts, t.w, side, t.taper);
    }
  }
  const NINJA_JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'handL', 'shR', 'elR', 'handR', 'hipL', 'kneeL', 'footL', 'hipR', 'kneeR', 'footR'];
  const MIRROR = { hipL: 'hipR', hipR: 'hipL', kneeL: 'kneeR', kneeR: 'kneeL', footL: 'footR', footR: 'footL' };
  /** The same pose with the legs the other way round. */
  function mirrorLegs(p) {
    const j = {};
    for (const k in p.j) {
      const a = p.j[k];
      if (MIRROR[k]) j[MIRROR[k]] = [a[0], -(a[1] || 0), -(a[2] || 0)];
      else j[k] = k === 'hips' || k === 'spine' || k === 'chest' || k === 'neck' || k === 'head' ? [a[0], -(a[1] || 0), -(a[2] || 0)] : a.slice();
    }
    return Object.assign({}, p, { j });
  }
  function lerpPose(a, b, t) {
    const j = {}, keys = new Set([...Object.keys(a.j), ...Object.keys(b.j)]);
    for (const k of keys) { const x = a.j[k] || [0, 0, 0], y = b.j[k] || [0, 0, 0]; j[k] = [0, 1, 2].map((c) => (x[c] || 0) + ((y[c] || 0) - (x[c] || 0)) * t); }
    const L = (k, d = 0) => (a[k] ?? d) + ((b[k] ?? d) - (a[k] ?? d)) * t;
    const L3 = (k, d) => [0, 1, 2].map((c) => ((a[k] || d)[c]) + (((b[k] || d)[c]) - ((a[k] || d)[c])) * t);
    return { j, drop: L('drop'), shift: L('shift'), lift: L('lift'), glow: L('glow'), len: L('len', 0.55), wave: L('wave', 0.05), droop: L('droop', 0.12),
      katana: L3('katana', [0, 0, 0]), flow: L3('flow', [0, 0.1, -1]), root: L3('root', [0, 0, 0]) };
  }
  const P = {
    idle: { drop: -0.03, j: { hips: [0, 10, 0], spine: [2, -6, 0], chest: [0, -4, 0], neck: [-4, -8, 0], hipL: [-8, 0, -6], kneeL: [12, 0, 0], hipR: [6, 0, 8], kneeR: [10, 0, 0], footR: [0, -20, 0], shL: [8, 0, 10], elL: [-25, 0, 0], shR: [-5, 0, -14], elR: [-30, 0, 0], handR: [-10, 0, -10] }, katana: [180, 0, 0], flow: [0.2, -0.6, -0.5], len: 0.45, wave: 0.03, droop: 0.15 },
    runA: { drop: -0.09, j: { hips: [14, 0, 0], spine: [16, 0, 0], chest: [8, -6, 0], neck: [-26, 6, 0], hipL: [-58, 0, -4], kneeL: [40, 0, 0], footL: [-10, 0, 0], hipR: [42, 0, 4], kneeR: [70, 0, 0], footR: [38, 0, 0], shL: [62, 0, 16], elL: [-18, 0, 0], shR: [66, 0, -18], elR: [-12, 0, 0] }, katana: [20, 0, 0], flow: [0.05, 0.3, -1], len: 0.65, wave: 0.06, droop: 0.02 },
    runMid: { drop: -0.03, j: { hips: [14, 0, 0], spine: [16, 0, 0], chest: [8, 0, 0], neck: [-26, 0, 0], hipL: [10, 0, -4], kneeL: [30, 0, 0], footL: [20, 0, 0], hipR: [-30, 0, 4], kneeR: [105, 0, 0], footR: [20, 0, 0], shL: [62, 0, 16], elL: [-18, 0, 0], shR: [66, 0, -18], elR: [-12, 0, 0] }, katana: [20, 0, 0], flow: [0.05, 0.36, -1], len: 0.66, wave: 0.07, droop: 0.02 },
  };
  P.idle2 = Object.assign({}, P.idle, { drop: -0.045, j: Object.assign({}, P.idle.j, { chest: [3, -4, 0], neck: [-6, -8, 0], kneeL: [16, 0, 0], kneeR: [14, 0, 0], shL: [10, 0, 12] }), wave: 0.045 });
  P.runB = mirrorLegs(P.runA); P.runMidB = mirrorLegs(P.runMid);
  // three sword strokes: across to the left, back across to the right, and a leaping cut downwards
  const S = {
    s1a: { drop: -0.12, j: { hips: [6, -35, 0], spine: [4, -20, 0], chest: [0, -25, 0], neck: [-6, 45, 0], hipL: [-30, 20, -12], kneeL: [40, 0, 0], hipR: [20, -10, 18], kneeR: [30, 0, 0], shL: [-30, 0, 30], elL: [-40, 0, 0], shR: [-60, 0, -95], elR: [-40, 0, 0] }, katana: [-90, 0, 0], flow: [-0.6, 0.2, -0.8], len: 0.55, wave: 0.05, droop: 0.05 },
    s1b: { drop: -0.2, j: { hips: [8, 35, 0], spine: [8, 18, 0], chest: [6, 24, 0], neck: [-10, -50, 0], head: [4, -12, 0], hipL: [-62, -20, -22], kneeL: [70, 0, 0], footL: [-8, 25, 0], hipR: [34, 25, 26], kneeR: [50, 0, 0], footR: [24, 0, 0], shL: [20, 0, 70], elL: [-30, 0, 0], shR: [-95, -10, -75], elR: [-15, 0, 0] }, katana: [-90, 0, -10], glow: 2.5, flow: [0.9, 0.35, -0.5], len: 0.7, wave: 0.07, droop: 0.02 },
    s1c: { drop: -0.16, j: { hips: [6, 50, 0], spine: [6, 22, 0], chest: [4, 30, 0], neck: [-10, -60, 0], hipL: [-50, -20, -20], kneeL: [60, 0, 0], hipR: [30, 25, 22], kneeR: [44, 0, 0], shL: [30, 0, 60], elL: [-20, 0, 0], shR: [-80, 40, -20], elR: [-20, 0, 0] }, katana: [-90, 0, 20], glow: 0.6, flow: [0.8, 0.2, -0.6], len: 0.6, wave: 0.05, droop: 0.06 },
  };
  S.s2a = Object.assign({}, S.s1c, { glow: 0 });
  S.s2b = { drop: -0.18, j: { hips: [8, -40, 0], spine: [8, -20, 0], chest: [6, -26, 0], neck: [-10, 55, 0], hipL: [-40, 15, -15], kneeL: [55, 0, 0], hipR: [40, -20, 25], kneeR: [60, 0, 0], footR: [20, 0, 0], shL: [10, 0, 50], elL: [-30, 0, 0], shR: [-85, -30, -100], elR: [-10, 0, 0] }, katana: [-90, 0, 10], glow: 2.5, flow: [-0.9, 0.35, -0.5], len: 0.7, wave: 0.07, droop: 0.02 };
  S.s2c = { drop: -0.14, j: { hips: [6, -50, 0], spine: [6, -22, 0], chest: [4, -24, 0], neck: [-8, 60, 0], hipL: [-36, 15, -14], kneeL: [50, 0, 0], hipR: [34, -20, 20], kneeR: [50, 0, 0], shL: [0, 0, 40], elL: [-30, 0, 0], shR: [-50, -20, -120], elR: [-10, 0, 0] }, katana: [-90, 0, 0], glow: 0.6, flow: [-0.8, 0.2, -0.6], len: 0.6, wave: 0.05, droop: 0.06 };
  S.s3a = { drop: -0.05, lift: 0.22, j: { hips: [-8, 0, 0], spine: [-10, 0, 0], chest: [-10, 0, 0], neck: [10, 0, 0], hipL: [-70, 0, -6], kneeL: [100, 0, 0], hipR: [-20, 0, 6], kneeR: [110, 0, 0], footR: [40, 0, 0], shL: [-160, 0, 10], elL: [-30, 0, 0], shR: [-165, 0, -10], elR: [-30, 0, 0] }, katana: [-60, 0, 0], glow: 1, flow: [0, -0.8, -0.6], len: 0.6, wave: 0.04, droop: 0.2 };
  S.s3b = { drop: -0.32, j: { hips: [30, 0, 0], spine: [20, 0, 0], chest: [10, 0, 0], neck: [-40, 0, 0], hipL: [-80, 0, -10], kneeL: [100, 0, 0], footL: [-10, 0, 0], hipR: [20, 0, 15], kneeR: [100, 0, 0], footR: [40, 0, 0], shL: [-60, 0, 20], elL: [-40, 0, 0], shR: [-70, 0, -10], elR: [-10, 0, 0] }, katana: [-100, 0, 0], glow: 3, flow: [0, 0.9, -0.4], len: 0.7, wave: 0.06, droop: 0 };
  S.s3c = Object.assign({}, S.s3b, { drop: -0.28, glow: 0.8, j: Object.assign({}, S.s3b.j, { shR: [-40, 0, -14], elR: [-20, 0, 0], neck: [-30, 0, 0] }), flow: [0, 0.3, -0.9] });
  // hands together for a spell, then the open hand thrown forward
  const K = {
    seal: { drop: -0.08, j: { hips: [0, 0, 0], spine: [4, 0, 0], chest: [2, 0, 0], neck: [-6, 0, 0], hipL: [-14, 0, -12], kneeL: [22, 0, 0], hipR: [10, 0, 12], kneeR: [20, 0, 0], shL: [-55, 0, 30], elL: [-95, 0, 0], handL: [0, 0, 0], shR: [-55, 0, -30], elR: [-95, 0, 0] }, katana: [-170, 0, 0], flow: [0, 0.5, -0.8], len: 0.6, wave: 0.08, droop: 0.05 },
  };
  K.seal2 = Object.assign({}, K.seal, { drop: -0.1, j: Object.assign({}, K.seal.j, { shL: [-70, 0, 26], shR: [-70, 0, -26], elL: [-80, 0, 0], elR: [-80, 0, 0], neck: [-12, 0, 0] }), flow: [0, 0.9, -0.4], wave: 0.1 });
  K.cast = { drop: -0.14, j: { hips: [10, 20, 0], spine: [8, 10, 0], chest: [4, 10, 0], neck: [-14, -20, 0], hipL: [-45, 0, -10], kneeL: [50, 0, 0], hipR: [30, 0, 14], kneeR: [30, 0, 0], footR: [20, 0, 0], shL: [-90, -10, 10], elL: [-5, 0, 0], shR: [30, 0, -30], elR: [-40, 0, 0] }, katana: [20, 0, 0], flow: [0.2, 0.4, -1], len: 0.7, wave: 0.07, droop: 0 };
  K.throwA = { drop: -0.08, j: { hips: [0, -30, 0], spine: [0, -20, 0], chest: [0, -20, 0], neck: [-4, 50, 0], hipL: [-30, 0, -10], kneeL: [30, 0, 0], hipR: [20, 0, 14], kneeR: [24, 0, 0], shL: [-40, 0, 20], elL: [-50, 0, 0], shR: [-150, 0, -40], elR: [-80, 0, 0] }, katana: [180, 0, 0], flow: [-0.4, 0.3, -0.8], len: 0.6 };
  K.throwB = { drop: -0.12, j: { hips: [6, 30, 0], spine: [6, 20, 0], chest: [4, 20, 0], neck: [-8, -40, 0], hipL: [-50, 0, -10], kneeL: [44, 0, 0], hipR: [30, 0, 14], kneeR: [40, 0, 0], shL: [20, 0, 40], elL: [-40, 0, 0], shR: [-95, 20, -20], elR: [-5, 0, 0] }, katana: [180, 0, 0], flow: [0.4, 0.3, -0.8], len: 0.65 };
  K.dash = { drop: -0.3, shift: -0.05, j: { hips: [25, 0, 0], spine: [18, 0, 0], chest: [12, 0, 0], neck: [-38, 0, 0], hipL: [-75, 0, -8], kneeL: [85, 0, 0], footL: [-5, 0, 0], hipR: [55, 0, 8], kneeR: [40, 0, 0], footR: [45, 0, 0], shL: [-20, 0, 25], elL: [-50, 0, 0], shR: [60, 0, -25], elR: [-10, 0, 0], handR: [-80, 0, 0] }, katana: [90, 0, 0], glow: 1.4, flow: [0, 0.2, -1], len: 0.8, wave: 0.025, droop: 0.0 };
  K.hurt = { drop: -0.1, j: { hips: [-12, 0, 0], spine: [-14, 0, 0], chest: [-10, 0, 0], neck: [20, 0, 0], hipL: [-20, 0, -10], kneeL: [30, 0, 0], hipR: [20, 0, 12], kneeR: [20, 0, 0], shL: [-30, 0, 50], elL: [-40, 0, 0], shR: [-20, 0, -50], elR: [-40, 0, 0] }, katana: [-60, 0, 0], flow: [0, 0.4, 0.9], len: 0.5, wave: 0.08 };
  K.down1 = { drop: -0.42, j: { hips: [20, 0, 0], spine: [20, 0, 0], chest: [10, 0, 0], neck: [10, 0, 0], hipL: [-90, 0, -10], kneeL: [150, 0, 0], footL: [30, 0, 0], hipR: [-10, 0, 10], kneeR: [150, 0, 0], footR: [40, 0, 0], shL: [-20, 0, 10], elL: [-20, 0, 0], shR: [-30, 0, -10], elR: [-20, 0, 0] }, katana: [20, 0, 0], flow: [0, -0.8, -0.4], len: 0.45, droop: 0.2 };
  K.down2 = { drop: -0.6, root: [0, 0, 82], lift: 0.05, j: { hips: [10, 0, 0], spine: [6, 0, 0], neck: [10, 0, 0], hipL: [-50, 0, -8], kneeL: [80, 0, 0], hipR: [-20, 0, 8], kneeR: [60, 0, 0], shL: [-60, 0, 30], elL: [-30, 0, 0], shR: [-90, 0, -10], elR: [-10, 0, 0] }, katana: [-90, 0, 0], flow: [0.6, -0.8, 0], len: 0.4, droop: 0.25 };

  /* ---------------------------------------------------------------- monsters */
  function makeSlime(hue, core) {
    const root = grp(), all = grp(); root.add(all);
    const body = grp(); all.add(body);
    const jelly = std({ color: hue, roughness: 0.14, metalness: 0, transparent: true, opacity: 0.9, emissive: core || '#16400a', emissiveIntensity: 0.25, envMapIntensity: 0.6 });
    const geo = new T.SphereGeometry(0.3, 28, 18), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = y < -0.1 ? 1 + (-0.1 - y) * 1.6 : 1 - Math.max(0, y - 0.1) * 0.35; p.setXYZ(i, p.getX(i) * k, Math.max(y, -0.2) * 0.85 + 0.17, p.getZ(i) * k); }
    geo.computeVertexNormals();
    body.add(new T.Mesh(geo, jelly));
    body.add(mesh(new T.SphereGeometry(0.1, 12, 10), std({ color: core || '#2f6b16', roughness: 0.5, transparent: true, opacity: 0.6 }), 0.04, 0.16, -0.04));
    const bone = std({ color: '#e8dfc6', roughness: 0.7, transparent: true, opacity: 0.75 });
    body.add(mesh(new T.SphereGeometry(0.06, 10, 8), bone, -0.08, 0.12, -0.06));
    const b2 = mesh(new T.CylinderGeometry(0.012, 0.012, 0.14, 6), bone, 0.07, 0.1, -0.02); b2.rotation.z = 1.1; body.add(b2);
    const face = grp(); body.add(face);
    for (const s of [-1, 1]) {
      const w = mesh(new T.SphereGeometry(0.06, 12, 8), std({ color: '#fbfbf2', roughness: 0.25 }), s * 0.085, 0.3, 0.22); w.scale.set(1, 1.15, 0.7); face.add(w);
      face.add(mesh(new T.SphereGeometry(0.028, 8, 6), std({ color: '#140c08', roughness: 0.2 }), s * 0.075, 0.29, 0.262));
      face.add(mesh(new T.SphereGeometry(0.008, 6, 4), M.glow('#ffffff', 1), s * 0.068, 0.305, 0.282));
      const br = mesh(new T.BoxGeometry(0.08, 0.016, 0.02), std({ color: '#244d0f', roughness: 0.4 }), s * 0.085, 0.375, 0.235); br.rotation.z = s * 0.4; face.add(br);
    }
    const mouth = mesh(new T.TorusGeometry(0.06, 0.014, 6, 14, Math.PI), std({ color: '#1b3a0b', roughness: 0.4 }), 0, 0.2, 0.27); mouth.rotation.z = Math.PI; face.add(mouth);
    for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.31 + (i % 3) * 0.02; const d = mesh(new T.SphereGeometry(0.03 + (i % 2) * 0.012, 8, 6), jelly, Math.cos(a) * r, 0.015, Math.sin(a) * r); d.scale.y = 0.5; body.add(d); }
    for (let i = 0; i < 4; i++) body.add(mesh(new T.SphereGeometry(0.015 + i * 0.004, 8, 6), std({ color: '#d9ffb8', roughness: 0.1, transparent: true, opacity: 0.6 }), -0.12 + i * 0.07, 0.18 + (i % 2) * 0.12, 0.12));
    all.scale.setScalar(0.9);
    root.userData = { kind: 'slime', J: { all, body, face, mouth } };
    return root;
  }
  function poseSlime(m, p) {
    const J = m.userData.J;
    J.body.scale.set(p.sx || 1, p.sy || 1, p.sx || 1);
    J.body.position.set(0, p.y || 0, p.z || 0);
    J.body.rotation.set((p.rx || 0) * D, 0, 0);
    J.mouth.scale.set(1, p.mouth || 1, 1);
  }
  /* the monsters of the far lands of Ninja Quest wear their land's colours */
  const LAND_PAL = {
    bog: { slime: ['#5f7030', '#1e2a0a'], big: ['#3f5a3a', '#0f200c'], wolf: ['#4a5038', '#262a1c', '#7a7a5a', '#3a4a22', '#6a8a2a', '#c8ff40'], golem: ['#6e6c4c', '#4c4a34', '#6f9a2c', '#7aff3a'] },
    dust: { slime: ['#e0682e', '#5a1a06'], big: ['#b8401c', '#4a1004'], wolf: ['#9a6a44', '#5a3622', '#c8a078', '#7a3a1a', '#a08040', '#ffd040'], golem: ['#a65a3c', '#7a3c26', '#8a6a3a', '#ff8a2a'] },
    frost: { slime: ['#8fd4f4', '#2a5a7a'], big: ['#5aa8e0', '#163a5a'], wolf: ['#d8dde6', '#8a96a8', '#f4f6fa', '#7fb4d8', '#bcd8ee', '#60d8ff'], golem: ['#b8d0e2', '#86a4bc', '#dfeaf4', '#5ae0ff'] },
    ash: { slime: ['#46325a', '#7a2ac0'], big: ['#2a1a3a', '#a040ff'], wolf: ['#2a2430', '#110d14', '#4a3e52', '#5a2a7a', '#3a2a4a', '#c070ff'], golem: ['#34303a', '#1c1920', '#3a2a4a', '#b450ff'] },
  };
  const dk = (h, f) => '#' + hexRgb(h).map((v) => Math.round(v * f).toString(16).padStart(2, '0')).join('');
  function makeWolf(alpha, land) {
    const L = LAND_PAL[land] && LAND_PAL[land].wolf, a = alpha ? 0.68 : 1;
    const fur = M.cloth(L ? dk(L[0], a) : alpha ? '#2f2c33' : '#4b4a50', 0.95), dark = M.cloth(L ? dk(L[1], a) : alpha ? '#17151a' : '#2b2a2f', 0.95), belly = M.cloth(L ? dk(L[2], a) : alpha ? '#5a4f48' : '#8a8478', 0.95);
    const thorn = std({ color: L ? L[3] : alpha ? '#7a2a16' : '#5a3b22', roughness: 0.8 }), moss = M.cloth(L ? L[4] : '#4f7a2a', 1), eye = M.glow(L ? L[5] : alpha ? '#ff4020' : '#ffb020', 3);
    const root = grp(), all = grp(), J = { all }; root.add(all);
    const body = (J.body = grp(0, 0.4, 0)); all.add(body);
    const chest = mesh(new T.SphereGeometry(0.17, 16, 12), fur, 0, 0.02, 0.16); chest.scale.set(0.95, 1.08, 1.2); body.add(chest);
    const hip = mesh(new T.SphereGeometry(0.13, 14, 10), fur, 0, 0.0, -0.22); hip.scale.set(0.95, 1, 1.15); body.add(hip);
    const mid = mesh(new T.CylinderGeometry(0.12, 0.15, 0.36, 14), fur, 0, 0.0, -0.03); mid.rotation.x = Math.PI / 2; body.add(mid);
    const bel = mesh(new T.SphereGeometry(0.12, 12, 8), belly, 0, -0.07, 0.1); bel.scale.set(0.8, 0.6, 1.6); body.add(bel);
    for (let i = 0; i < 8; i++) { const r = mesh(new T.ConeGeometry(0.05, 0.14, 6), dark, Math.sin(i * 1.7) * 0.11, 0.12 + Math.cos(i * 1.3) * 0.03, 0.18 - (i % 4) * 0.03); r.rotation.set(-1.0 - (i % 3) * 0.2, 0, Math.sin(i * 1.7) * 0.8); body.add(r); }
    for (let i = 0; i < 7; i++) { const t = mesh(new T.ConeGeometry(0.024 + (i < 3 ? 0.01 : 0), (0.16 - i * 0.012) * (alpha ? 1.5 : 1), 6), thorn, Math.sin(i * 2.1) * 0.025, 0.15 - i * 0.008, 0.14 - i * 0.07); t.rotation.set(-0.5, 0, Math.sin(i * 2.1) * 0.4); body.add(t); }
    for (let i = 0; i < 5; i++) { const mm = mesh(new T.SphereGeometry(0.04, 8, 6), moss, -0.08 + i * 0.04, 0.13 - (i % 2) * 0.02, 0.05 - i * 0.07); mm.scale.y = 0.45; body.add(mm); }
    const neck = (J.neck = grp(0, 0.07, 0.26)); body.add(neck);
    neck.rotation.x = 0.25;
    const head = (J.head = grp(0, 0.06, 0.1)); neck.add(head);
    const skull = mesh(new T.SphereGeometry(0.095, 14, 10), fur); skull.scale.set(1, 0.9, 1.1); head.add(skull);
    const snout = mesh(new T.CylinderGeometry(0.035, 0.065, 0.16, 10), fur, 0, -0.02, 0.12); snout.rotation.x = Math.PI / 2; head.add(snout);
    head.add(mesh(new T.SphereGeometry(0.022, 8, 6), std({ color: '#0d0b0b', roughness: 0.3 }), 0, -0.005, 0.2));
    const jaw = (J.jaw = grp(0, -0.05, 0.04)); jaw.rotation.x = 0.55; head.add(jaw);
    const jm = mesh(new T.CylinderGeometry(0.025, 0.05, 0.14, 8), dark, 0, -0.01, 0.08); jm.rotation.x = Math.PI / 2; jaw.add(jm);
    jaw.add(mesh(new T.BoxGeometry(0.05, 0.01, 0.1), std({ color: '#7a1f22', roughness: 0.5 }), 0, 0.012, 0.08));
    for (const s of [-1, 1]) {
      const f = mesh(new T.ConeGeometry(0.009, 0.04, 6), std({ color: '#f2ead8', roughness: 0.3 }), s * 0.025, -0.045, 0.17); f.rotation.x = Math.PI; head.add(f);
      jaw.add(mesh(new T.ConeGeometry(0.008, 0.032, 6), std({ color: '#f2ead8', roughness: 0.3 }), s * 0.02, 0.02, 0.12));
      const ear = mesh(new T.ConeGeometry(0.04, 0.1, 6), dark, s * 0.06, 0.09, -0.03); ear.rotation.set(-0.5, 0, -s * 0.35); head.add(ear);
      head.add(mesh(new T.SphereGeometry(0.016, 8, 6), eye, s * 0.045, 0.03, 0.075));
      const brow = mesh(new T.BoxGeometry(0.05, 0.012, 0.02), dark, s * 0.045, 0.055, 0.075); brow.rotation.z = s * 0.45; head.add(brow);
    }
    const leg = (x, z, up, lo) => {
      const g = grp(x, -0.02, z); body.add(g);
      g.add(limb(up, 0.045, 0.032, fur));
      const k = grp(0, -up, 0); g.add(k);
      k.add(limb(lo, 0.03, 0.024, dark));
      const paw = mesh(new T.SphereGeometry(0.035, 8, 6), dark, 0, -lo - 0.01, 0.02); paw.scale.set(1, 0.6, 1.4); k.add(paw);
      return { g, k };
    };
    J.legs = [leg(0.09, 0.2, 0.2, 0.2), leg(-0.09, 0.2, 0.2, 0.2), leg(0.08, -0.25, 0.2, 0.22), leg(-0.08, -0.25, 0.2, 0.22)];
    const tail = (J.tail = grp(0, 0.05, -0.33)); body.add(tail); tail.rotation.x = -0.6;
    const tm = mesh(new T.ConeGeometry(0.05, 0.32, 8), fur, 0, 0, -0.14); tm.rotation.x = -Math.PI / 2 - 0.3; tail.add(tm);
    all.scale.setScalar(alpha ? 1.3 : 1);
    root.userData = { kind: 'wolf', J };
    return root;
  }
  /** legs: [upper, lower] for front-left, front-right, back-left, back-right. */
  function poseWolf(m, p) {
    const J = m.userData.J;
    J.body.position.y = 0.4 + (p.y || 0); J.body.position.z = p.z || 0;
    J.body.rotation.set((p.rx || 0) * D, 0, (p.rz || 0) * D);
    J.neck.rotation.x = (p.neck ?? 14) * D;
    J.jaw.rotation.x = (p.jaw ?? 30) * D;
    J.tail.rotation.x = (p.tail ?? -34) * D;
    p.legs.forEach((l, i) => { J.legs[i].g.rotation.x = l[0] * D; J.legs[i].k.rotation.x = l[1] * D; });
  }
  function makeGolem(ancient, land) {
    const L = LAND_PAL[land] && LAND_PAL[land].golem, a = ancient ? 0.8 : 1;
    const stone = std({ color: L ? dk(L[0], a) : ancient ? '#6d6660' : '#8f877a', roughness: 0.92, flatShading: true }), stone2 = std({ color: L ? dk(L[1], a) : ancient ? '#4f4a45' : '#6f685e', roughness: 0.95, flatShading: true });
    const moss = std({ color: L ? L[2] : '#5d8a2c', roughness: 1, flatShading: true });
    const rc = L ? L[3] : ancient ? '#ff7a2a' : '#1aa9d6', re = L ? L[3] : ancient ? '#ff6a10' : '#12c8ff';
    const rune = std({ color: rc, emissive: re, emissiveIntensity: 1.1, roughness: 0.4 }), eye = std({ color: ancient ? '#ffb070' : '#3fd8ff', emissive: re, emissiveIntensity: 1.6, roughness: 0.3 });
    const root = grp(), all = grp(), J = { all }; root.add(all);
    const hips = (J.hips = grp(0, 0.95, 0)); all.add(hips);
    hips.add(rock(0.36, 1, 11, stone2, [1.2, 0.7, 0.9]));
    const chest = (J.chest = grp(0, 0.62, 0.02)); hips.add(chest);
    chest.add(rock(0.62, 1, 7, stone, [1.15, 0.95, 0.85]));
    for (const [x, y, r, l] of [[0, 0.12, 0, 0.32], [0, 0.12, Math.PI / 2, 0.22], [-0.12, -0.08, 0.6, 0.18], [0.12, -0.08, -0.6, 0.18], [0, -0.2, 0, 0.14]]) { const g = mesh(new T.BoxGeometry(0.035, l, 0.04), rune, x, y, 0.5); g.rotation.z = r; chest.add(g); }
    chest.add(mesh(new T.TorusGeometry(0.12, 0.018, 6, 18), rune, 0, 0.12, 0.49));
    for (const s of [-1, 1]) { const m = rock(0.2, 0, 30 + s, moss, [1.4, 0.45, 1.1]); m.position.set(s * 0.4, 0.42, -0.05); chest.add(m); }
    const head = (J.head = grp(0, 0.62, 0.12)); chest.add(head);
    head.add(rock(0.26, 1, 5, stone2, [1.1, 0.85, 1]));
    const brow = rock(0.22, 0, 9, stone, [1.5, 0.4, 0.8]); brow.position.set(0, 0.08, 0.1); head.add(brow);
    for (const s of [-1, 1]) head.add(mesh(new T.SphereGeometry(0.045, 8, 6), eye, s * 0.1, 0.0, 0.21));
    const jaw = rock(0.17, 0, 13, stone, [1.3, 0.5, 0.9]); jaw.position.set(0, -0.15, 0.08); head.add(jaw);
    const crown = rock(0.16, 0, 17, moss, [1.6, 0.4, 1.3]); crown.position.set(0, 0.22, -0.02); head.add(crown);
    if (ancient) for (const s of [-1, 1]) { const h = mesh(new T.ConeGeometry(0.07, 0.36, 6), stone2, s * 0.2, 0.26, -0.02); h.rotation.z = -s * 0.5; head.add(h); }
    const arm = (s) => {
      const sh = grp(s * 0.72, 0.28, 0); chest.add(sh);
      sh.add(rock(0.3, 1, 20 + s * 3, stone, [1, 0.9, 1]));
      const m = rock(0.14, 0, 40 + s, moss, [1.5, 0.5, 1.2]); m.position.set(0, 0.24, 0); sh.add(m);
      const up = rock(0.2, 0, 50 + s, stone2, [0.9, 1.4, 0.9]); up.position.set(0, -0.3, 0); sh.add(up);
      const el = grp(0, -0.55, 0); sh.add(el);
      const fo = rock(0.22, 0, 60 + s, stone, [1, 1.4, 1]); fo.position.set(0, -0.2, 0); el.add(fo);
      el.add(mesh(new T.BoxGeometry(0.03, 0.2, 0.03), rune, 0, -0.2, 0.2));
      const fist = rock(0.3, 1, 70 + s, stone2, [1.1, 1, 1.1]); fist.position.set(0, -0.55, 0); el.add(fist);
      return { sh, el };
    };
    const A = arm(1), B = arm(-1); Object.assign(J, { shL: A.sh, elL: A.el, shR: B.sh, elR: B.el });
    for (const s of [-1, 1]) {
      const lg = grp(s * 0.28, -0.1, 0); hips.add(lg);
      const a = rock(0.24, 0, 80 + s, stone, [1, 1.3, 1]); a.position.set(0, -0.3, 0); lg.add(a);
      const b = rock(0.27, 0, 90 + s, stone2, [1.1, 1, 1.25]); b.position.set(0, -0.72, 0.05); lg.add(b);
      J['leg' + (s > 0 ? 'L' : 'R')] = lg;
    }
    all.scale.setScalar(0.72);   // the Old Cairn is made bigger by its own scale (1.28) in CONFIG
    root.userData = { kind: 'golem', J };
    return root;
  }
  const GOLEM_JOINTS = ['hips', 'chest', 'head', 'shL', 'elL', 'shR', 'elR', 'legL', 'legR'];
  function poseGolem(g, p) {
    const J = g.userData.J;
    for (const k of GOLEM_JOINTS) { const a = (p.j && p.j[k]) || [0, 0, 0]; J[k].rotation.set(a[0] * D, (a[1] || 0) * D, (a[2] || 0) * D); }
    J.hips.position.y = 0.95 + (p.drop || 0);
    const rr = p.root || [0, 0, 0];
    J.all.rotation.set(rr[0] * D, rr[1] * D, rr[2] * D);
    J.all.position.y = p.lift || 0;
  }

  /* ---------------------------------------------------------------- the wooden giant of the grove */
  function makeGrove() {
    const wood = std({ color: '#8a5a2e', roughness: 0.85 }), dark = std({ color: '#5a3818', roughness: 0.9 }), pale = std({ color: '#b98a50', roughness: 0.8 });
    const moss = std({ color: '#5f8f2a', roughness: 1 }), leaf = std({ color: '#3f7a24', roughness: 0.9 }), eye = M.glow('#9dff6a', 2.4);
    const root = grp(), all = grp(), J = { all, arms: [] }; root.add(all);
    // roots spreading over the ground and a great carved lotus seat
    for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + 0.2, r = mesh(new T.CylinderGeometry(0.05, 0.13, 1.4, 6), dark, Math.cos(a) * 0.9, 0.08, Math.sin(a) * 0.9); r.rotation.set(Math.sin(a) * 1.35, 0, -Math.cos(a) * 1.35); all.add(r); }
    all.add(lathe([[0.001, 0], [1.0, 0.02], [1.1, 0.14], [0.95, 0.3], [0.7, 0.36], [0.001, 0.37]], wood, 28));
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, p = mesh(new T.SphereGeometry(0.34, 10, 8), k % 2 ? pale : wood, Math.cos(a) * 0.85, 0.36, Math.sin(a) * 0.85); p.scale.set(0.55, 0.42, 1.0); p.rotation.y = -a; p.rotation.x = 0.5; all.add(p); }
    // the seated body
    const body = (J.body = grp(0, 0.5, 0)); all.add(body);
    const legs = mesh(new T.TorusGeometry(0.5, 0.2, 10, 20), wood, 0, 0.12, 0.1); legs.rotation.x = Math.PI / 2; legs.scale.set(1, 0.7, 1); body.add(legs);
    body.add(lathe([[0.001, 0.05], [0.5, 0.1], [0.58, 0.5], [0.62, 0.9], [0.5, 1.25], [0.25, 1.38], [0.001, 1.4]], wood, 24));
    for (let k = 0; k < 6; k++) body.add(mesh(new T.TorusGeometry(0.56 - Math.abs(k - 2.5) * 0.03, 0.018, 6, 24), dark, 0, 0.35 + k * 0.15, 0).rotateX(Math.PI / 2));
    const chestMoss = mesh(new T.SphereGeometry(0.22, 10, 8), moss, 0.32, 1.1, 0.32); chestMoss.scale.y = 0.4; body.add(chestMoss);
    // two hands together in front of the chest
    for (const s of [-1, 1]) { const a = limb(0.55, 0.11, 0.09, wood); a.position.set(s * 0.5, 1.15, 0.1); a.rotation.set(-1.1, 0, s * 0.5); body.add(a); }
    const palms = mesh(new T.BoxGeometry(0.16, 0.3, 0.1), pale, 0, 1.0, 0.56); palms.rotation.x = -0.2; body.add(palms);
    // the head: a calm carved mask with glowing eyes and a crown of leaves
    const head = grp(0, 1.68, 0.02); body.add(head);
    const skull = mesh(new T.SphereGeometry(0.34, 18, 14), pale); skull.scale.set(0.92, 1.1, 0.95); head.add(skull);
    for (const s of [-1, 1]) {
      const e = mesh(new T.SphereGeometry(0.05, 8, 6), eye, s * 0.12, 0.04, 0.3); e.scale.set(1.4, 0.55, 0.6); head.add(e);
      const brow = mesh(new T.BoxGeometry(0.16, 0.03, 0.05), dark, s * 0.12, 0.12, 0.3); brow.rotation.z = s * 0.15; head.add(brow);
      const ear = mesh(new T.SphereGeometry(0.08, 8, 6), wood, s * 0.33, 0, 0); ear.scale.set(0.5, 1.6, 0.6); head.add(ear);
    }
    head.add(mesh(new T.BoxGeometry(0.05, 0.14, 0.06), wood, 0, -0.04, 0.33));
    const mouth = mesh(new T.TorusGeometry(0.06, 0.012, 6, 12, Math.PI), dark, 0, -0.16, 0.3); mouth.rotation.z = Math.PI; head.add(mouth);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI - Math.PI / 2, l = mesh(new T.ConeGeometry(0.09, 0.42, 6), k % 2 ? leaf : moss, Math.sin(a) * 0.28, 0.36 + Math.cos(a) * 0.12, -0.05); l.rotation.z = -a * 0.9; head.add(l); }
    // the ring of arms behind: each a carved arm with an open hand
    const halo = (J.halo = grp(0, 1.25, -0.42)); body.add(halo);
    halo.add(mesh(new T.TorusGeometry(1.25, 0.05, 8, 40), dark));
    const n = 18;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU, g = grp(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0); g.rotation.z = a - Math.PI / 2; halo.add(g);
      const arm = limb(1.05, 0.07, 0.055, k % 3 ? wood : pale); arm.rotation.z = Math.PI; g.add(arm);
      const hand = grp(0, 1.12, 0); g.add(hand);
      const palm = mesh(new T.BoxGeometry(0.2, 0.2, 0.06), pale); hand.add(palm);
      for (let f = 0; f < 4; f++) hand.add(mesh(new T.CylinderGeometry(0.022, 0.02, 0.15, 5), pale, -0.075 + f * 0.05, 0.17, 0));
      const th = mesh(new T.CylinderGeometry(0.024, 0.02, 0.12, 5), pale, 0.12, 0.04, 0); th.rotation.z = -0.9; hand.add(th);
      J.arms.push(g);
    }
    all.scale.setScalar(1.05);
    root.userData = { kind: 'grove', J };
    return root;
  }
  function poseGrove(m, p) {
    const J = m.userData.J;
    J.halo.rotation.z = p.f ? 0.09 : 0;
    J.arms.forEach((g, k) => { g.scale.setScalar(p.f && k % 2 ? 0.9 : 1); });
  }

  /* ---------------------------------------------------------------- moves: poses for every frame */
  // box: [width, height, x of the feet, y of the feet] in world pixels before the figure's size; dirs: 16 or 8
  const lerpG = (a, b, t) => { const j = {}; for (const k of GOLEM_JOINTS) { const x = (a.j && a.j[k]) || [0, 0, 0], y = (b.j && b.j[k]) || [0, 0, 0]; j[k] = [0, 1, 2].map((c) => (x[c] || 0) + ((y[c] || 0) - (x[c] || 0)) * t); } return { j, drop: (a.drop || 0) + ((b.drop || 0) - (a.drop || 0)) * t, root: [0, 1, 2].map((c) => ((a.root || [0, 0, 0])[c]) + (((b.root || [0, 0, 0])[c]) - ((a.root || [0, 0, 0])[c])) * t), lift: (a.lift || 0) + ((b.lift || 0) - (a.lift || 0)) * t }; };
  const G = {
    idle: { j: { shL: [0, 0, 10], shR: [0, 0, -10], elL: [-10, 0, 0], elR: [-10, 0, 0] } },
    stepA: { drop: -0.04, j: { hips: [0, 8, 0], chest: [6, -8, 0], legL: [-28, 0, 0], legR: [22, 0, 0], shL: [24, 0, 12], shR: [-24, 0, -12], elL: [-14, 0, 0], elR: [-20, 0, 0] } },
    up: { j: { chest: [8, -10, 0], head: [10, 10, 0], shL: [-165, 0, 15], elL: [-30, 0, 0], shR: [-30, 0, -20], elR: [-30, 0, 0], legL: [-10, 0, 0], legR: [10, 0, 0] } },
    slam: { drop: -0.16, j: { chest: [36, 6, 0], head: [-10, 0, 0], shL: [-60, 0, 8], elL: [-10, 0, 0], shR: [10, 0, -24], elR: [-20, 0, 0], legL: [-30, 0, 0], legR: [20, 0, 0] } },
    fall1: { drop: -0.3, j: { chest: [30, 0, 0], head: [20, 0, 0], shL: [-30, 0, 20], shR: [-30, 0, -20], legL: [-60, 0, 0], legR: [-60, 0, 0] } },
    fall2: { drop: -0.7, root: [70, 0, 0], j: { chest: [20, 0, 0], shL: [-150, 0, 30], shR: [-150, 0, -30], legL: [-20, 0, 0], legR: [-10, 0, 0] } },
  };
  G.stepB = { drop: -0.04, j: { hips: [0, -8, 0], chest: [6, 8, 0], legL: [22, 0, 0], legR: [-28, 0, 0], shL: [-24, 0, 12], shR: [24, 0, -12], elL: [-20, 0, 0], elR: [-14, 0, 0] } };
  const W = {
    stand: { neck: 14, jaw: 30, tail: -34, legs: [[-5, 10], [5, 0], [5, -10], [-5, 0]] },
    run: [
      { y: 0.02, rx: -4, neck: 4, jaw: 40, tail: -30, legs: [[-45, 30], [-20, 15], [40, -50], [20, -30]] },
      { y: 0.05, rx: 2, neck: 8, jaw: 45, tail: -20, legs: [[-10, 40], [10, 50], [10, -20], [35, -60]] },
      { y: 0.0, rx: 6, neck: 12, jaw: 40, tail: -26, legs: [[30, 20], [40, 10], [-30, 30], [-10, 10]] },
      { y: -0.03, rx: 2, neck: 10, jaw: 35, tail: -34, legs: [[10, 50], [-10, 40], [-20, 10], [-40, 40]] },
    ],
    bite: [
      { y: 0.02, z: -0.05, rx: 10, neck: 30, jaw: 20, tail: -10, legs: [[10, 20], [5, 20], [20, -40], [25, -40]] },
      { y: 0.1, z: 0.12, rx: -16, neck: -4, jaw: 60, tail: -30, legs: [[-70, 20], [-60, 30], [40, -20], [35, -10]] },
    ],
    death: [
      { y: -0.1, rz: 30, neck: 30, jaw: 50, tail: -10, legs: [[20, 20], [-20, 20], [20, -20], [-20, -20]] },
      { y: -0.24, rz: 86, neck: 40, jaw: 55, tail: 10, legs: [[-30, 40], [-50, 30], [30, -40], [20, -30]] },
    ],
  };
  const NIN = { box: [92, 96, 46, 74], scale: 1, shadow: 1.2 };
  const ANIMS = {
    ninja: {
      box: NIN.box, shadow: NIN.shadow,
      anims: {
        idle: { n: 2, dirs: 16, box: [64, 84, 32, 70], pose: (f) => (f ? P.idle2 : P.idle) },
        run: { n: 6, dirs: 16, box: [70, 84, 35, 70], pose: (f) => [P.runA, lerpPose(P.runA, P.runMidB, 0.6), P.runMidB, P.runB, lerpPose(P.runB, P.runMid, 0.6), P.runMid][f] },
        s1: { n: 3, dirs: 16, pose: (f) => [S.s1a, S.s1b, S.s1c][f] },
        s2: { n: 3, dirs: 16, pose: (f) => [S.s2a, S.s2b, S.s2c][f] },
        s3: { n: 3, dirs: 16, box: [96, 110, 48, 84], pose: (f) => [S.s3a, S.s3b, S.s3c][f] },
        cast: { n: 3, dirs: 8, pose: (f) => [K.seal, K.seal2, K.cast][f] },
        throw: { n: 2, dirs: 16, pose: (f) => [K.throwA, K.throwB][f] },
        dash: { n: 1, dirs: 16, pose: () => K.dash },
        hurt: { n: 1, dirs: 8, pose: () => K.hurt },
        death: { n: 3, dirs: 8, pose: (f) => [K.hurt, K.down1, K.down2][f] },
      },
      variants: { '': () => makeNinja(), shade: () => makeNinja('shade'), spirit: () => makeNinja('spirit') },
      // 'L3' is look 3; 'L3.shade' and 'L3.spirit' are its shadow twin and Spirit Colossus
      variantOf: (v) => { const m = /^L(\d+)(?:\.(shade|spirit))?$/.exec(v); return m && NINJA_LOOKS[+m[1]] ? () => makeNinja(m[2] || null, NINJA_LOOKS[+m[1]]) : null; },
      apply: (m, p) => poseNinja(m, p),
    },
    grove: {
      box: [300, 330, 150, 250], shadow: 4,
      anims: { idle: { n: 2, dirs: 1, pose: (f) => ({ f }) } },
      make: () => makeGrove(), apply: (m, p) => poseGrove(m, p),
    },
    slime: {
      box: [64, 56, 32, 42], shadow: 1.2,
      anims: {
        idle: { n: 2, dirs: 8, pose: (f) => (f ? { sx: 1.04, sy: 0.95 } : { sx: 1, sy: 1 }) },
        walk: { n: 4, dirs: 8, pose: (f) => [{ sx: 1.12, sy: 0.84 }, { sx: 0.92, sy: 1.12, y: 0.06 }, { sx: 0.96, sy: 1.06, y: 0.1 }, { sx: 1.04, sy: 0.92, y: 0.02 }][f] },
        attack: { n: 2, dirs: 8, pose: (f) => [{ sx: 1.18, sy: 0.78, z: -0.04 }, { sx: 0.9, sy: 1.1, y: 0.08, z: 0.14, rx: 14, mouth: 2.2 }][f] },
        death: { n: 3, dirs: 8, pose: (f) => [{ sx: 1.25, sy: 0.7 }, { sx: 1.5, sy: 0.4 }, { sx: 1.8, sy: 0.16 }][f] },
      },
      variants: { '': () => makeSlime('#4f9e24'), big: () => makeSlime('#7d3fb0', '#2a0f40') },
      variantOf: (v) => { const m = /^(big)?\.?(bog|dust|frost|ash)$/.exec(v); if (!m) return null; const P = LAND_PAL[m[2]][m[1] ? 'big' : 'slime']; return () => makeSlime(P[0], P[1]); },
      apply: (m, p) => poseSlime(m, p),
    },
    wolf: {
      box: [96, 72, 48, 52], shadow: 1.5,
      anims: {
        idle: { n: 1, dirs: 8, pose: () => W.stand },
        walk: { n: 4, dirs: 8, pose: (f) => W.run[f] },
        attack: { n: 2, dirs: 8, pose: (f) => W.bite[f] },
        death: { n: 2, dirs: 8, pose: (f) => W.death[f] },
      },
      variants: { '': () => makeWolf(false), alpha: () => makeWolf(true) },
      variantOf: (v) => { const m = /^(alpha)?\.?(bog|dust|frost|ash)$/.exec(v); return m ? () => makeWolf(!!m[1], m[2]) : null; },
      apply: (m, p) => poseWolf(m, p),
    },
    golem: {
      box: [200, 196, 100, 150], shadow: 2.8,
      anims: {
        idle: { n: 1, dirs: 8, pose: () => G.idle },
        walk: { n: 4, dirs: 8, pose: (f) => [G.stepA, lerpG(G.stepA, G.stepB, 0.5), G.stepB, lerpG(G.stepB, G.stepA, 0.5)][f] },
        attack: { n: 3, dirs: 8, pose: (f) => [G.up, lerpG(G.up, G.slam, 0.6), G.slam][f] },
        death: { n: 3, dirs: 8, pose: (f) => [G.fall1, lerpG(G.fall1, G.fall2, 0.5), G.fall2][f] },
      },
      variants: { '': () => makeGolem(false), ancient: () => makeGolem(true) },
      variantOf: (v) => { const m = /^(ancient)?\.?(bog|dust|frost|ash)$/.exec(v); return m ? () => makeGolem(!!m[1], m[2]) : null; },
      apply: (m, p) => poseGolem(m, p),
      big: true,
    },
  };

  /* ---------------------------------------------------------------- drawing pictures */
  N3.init = function () {
    if (this.ok || this.failed) return this.ok;
    try {
      T = window.THREE;
      if (!T) throw new Error('3D library missing');
      mats();
      const cv = document.createElement('canvas'); cv.width = GLW; cv.height = GLH;
      const r = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
      if (!r.getContext()) throw new Error('no WebGL');
      r.setPixelRatio(1); r.setSize(GLW, GLH, false); r.setClearColor(0x000000, 0);
      r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = T.SRGBColorSpace;
      const s = new T.Scene();
      const pm = new T.PMREMGenerator(r);
      s.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.45;
      pm.dispose();
      const sun = new T.DirectionalLight('#fff1dc', 2.6); sun.position.set(-1.0, 1.25, -0.25); s.add(sun);
      const rim = new T.DirectionalLight('#9fc4ff', 1.6); rim.position.set(-0.6, 0.5, -1.0); s.add(rim);
      const fill = new T.DirectionalLight('#ffe2b8', 0.5); fill.position.set(1, 0.3, 0.9); s.add(fill);
      s.add(new T.HemisphereLight('#d6e6ff', '#5b6a35', 0.9));
      const c = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
      const a = Math.cos(Math.PI / 6) / Math.SQRT2;
      c.position.set(a * 60, 0.5 * 60, a * 60); c.up.set(0, 1, 0); c.lookAt(0, 0, 0);
      Object.assign(this, { r, scene: s, cam: c, glc: cv, ok: true });
      this.tmp = mkCanvas(GLW, GLH);
      this.tmpG = this.tmp.getContext('2d');
      cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }, false);
      cv.addEventListener('webglcontextrestored', () => { this.lost = false; }, false);
    } catch (err) {
      console.warn('Ninja Survival: 3D drawing is not available', err);
      this.failed = true; this.ok = false;
    }
    return this.ok;
  };
  N3.model = function (kind, variant = '') {
    const key = `${kind}|${variant}`;
    if (!this.models[key]) { const A = ANIMS[kind]; this.models[key] = A.variants ? (A.variants[variant] || (A.variantOf && A.variantOf(variant)) || A.variants[''])() : A.make(); }
    return this.models[key];
  };
  N3.bucket = function (k) { for (const b of BUCKETS) if (b >= k - 0.02) return b; return BUCKETS[BUCKETS.length - 1]; };
  N3.dirsOf = function (kind, anim) { const a = ANIMS[kind].anims[anim] || ANIMS[kind].anims.idle; return a.dirs; };
  N3.framesOf = function (kind, anim) { const a = ANIMS[kind].anims[anim] || ANIMS[kind].anims.idle; return a.n; };
  N3.shadowOf = function (kind) { return ANIMS[kind].shadow; };
  /** Draws one pose into a new picture with a dark outline. */
  N3.bake = function (kind, variant, anim, frame, dir, b, scale) {
    const t0 = performance.now();
    const A = ANIMS[kind], an = A.anims[anim] || A.anims.idle, m = this.model(kind, variant);
    const box = (A.boxOf && A.boxOf(variant, anim)) || an.box || A.box, sc = scale || 1, k = b;
    const bw = box[0] * sc, bh = box[1] * sc, ax = box[2] * sc, ay = box[3] * sc;
    const Wd = Math.min(GLW, Math.ceil(bw * k)), Ht = Math.min(GLH, Math.ceil(bh * k));
    A.apply(m, an.pose(frame));
    m.rotation.y = (dir / an.dirs) * Math.PI * 2;
    m.scale.setScalar(sc);
    const r = this.r, c = this.cam, kk = U2PX * k;
    c.left = -(ax * k) / kk; c.right = (Wd - ax * k) / kk; c.top = (ay * k) / kk; c.bottom = -(Ht - ay * k) / kk; c.updateProjectionMatrix();
    r.setViewport(0, 0, Wd, Ht); r.setScissor(0, 0, Wd, Ht); r.setScissorTest(true);
    r.clear();
    this.scene.add(m);
    r.render(this.scene, c);
    this.scene.remove(m);
    const pad = Math.ceil(Math.max(2, k * 1.2)), out = mkCanvas(Wd + pad * 2, Ht + pad * 2), g = out.getContext('2d');
    const tg = this.tmpG;
    tg.globalCompositeOperation = 'copy';
    tg.drawImage(this.glc, 0, GLH - Ht, Wd, Ht, 0, 0, Wd, Ht);
    tg.globalCompositeOperation = 'source-in';
    tg.fillStyle = `rgba(22,13,6,${0.9 * (A.outline ?? 1)})`; tg.fillRect(0, 0, Wd, Ht);
    tg.globalCompositeOperation = 'source-over';
    const o = Math.max(1, k * 0.55) * (A.outline != null ? 0.8 : 1);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.drawImage(this.tmp, 0, 0, Wd, Ht, pad + Math.cos(a) * o, pad + Math.sin(a) * o, Wd, Ht); }
    g.drawImage(this.glc, 0, GLH - Ht, Wd, Ht, pad, pad, Wd, Ht);
    this.bakeMs += performance.now() - t0; this.baked++;
    return { c: out, ox: ax * k + pad, oy: ay * k + pad, b: k, px: out.width * out.height, used: this.clock };
  };
  N3.key = (kind, variant, anim, frame, dir, b, scale) => `${kind}|${variant}|${anim}|${frame}|${dir}|${b}|${scale}`;
  /** The picture for a pose: kept, made now if there is time this frame, or the nearest one already made. */
  N3.get = function (kind, variant, anim, frame, dir, b, scale, must) {
    const key = this.key(kind, variant, anim, frame, dir, b, scale);
    let s = this.cache.get(key);
    if (s) { s.used = this.clock; return s; }
    if (must || this.spent < this.frameBudget || this.lost) {
      if (this.lost) return this.fallback(kind, variant, anim, frame, dir, b, scale);
      const t0 = performance.now();
      s = this.bake(kind, variant, anim, frame, dir, b, scale);
      this.spent += performance.now() - t0;
      this.cache.set(key, s); this.px += s.px;
      if (this.px > BUDGET_PX) this.trim();
      return s;
    }
    return this.fallback(kind, variant, anim, frame, dir, b, scale) || this.get(kind, variant, anim, frame, dir, b, scale, true);
  };
  N3.fallback = function (kind, variant, anim, frame, dir, b, scale) {
    const tries = [[anim, 0, dir, b], [anim, frame, dir, null], ['idle', 0, dir, b], ['idle', 0, dir, null]];
    for (const [an, f, d, bb] of tries) {
      const nd = this.dirsOf(kind, an), dd = Math.round((d / this.dirsOf(kind, anim)) * nd) % nd;
      for (const B of bb ? [bb] : BUCKETS) { const s = this.cache.get(this.key(kind, variant, an, f, dd, B, scale)); if (s) { s.used = this.clock; return s; } }
    }
    return null;
  };
  /** Throws away the pictures used longest ago until the kept ones fit the budget again. */
  N3.trim = function () {
    const list = [...this.cache.entries()].sort((a, b) => a[1].used - b[1].used);
    for (const [k, s] of list) {
      if (this.px <= BUDGET_PX * 0.75) break;
      if (s.used >= this.clock - 2) continue;
      this.cache.delete(k); this.px -= s.px; s.c.width = s.c.height = 0;
    }
  };
  N3.clear = function () { for (const s of this.cache.values()) s.c.width = s.c.height = 0; this.cache.clear(); this.px = 0; };
  N3.frameStart = function () { this.clock++; this.spent = 0; };
  /** Makes the pictures for these moves ahead of time (while a loading bar shows). */
  N3.prebake = async function (jobs, b, progress) {
    let n = 0, total = 0;
    for (const j of jobs) total += (j.anims || []).reduce((s, an) => s + this.framesOf(j.kind, an) * this.dirsOf(j.kind, an), 0);
    let last = performance.now();
    for (const j of jobs) for (const an of j.anims) {
      const nd = this.dirsOf(j.kind, an), nf = this.framesOf(j.kind, an);
      for (let d = 0; d < nd; d++) for (let f = 0; f < nf; f++) {
        this.get(j.kind, j.variant || '', an, f, d, b, j.scale || 1, true);
        n++;
        if (performance.now() - last > 30) { if (progress) progress(n / total); await nextFrame(); last = performance.now(); }
      }
    }
    if (progress) progress(1);
  };
  /** Ren's face for the corner of the screen. */
  N3.portrait = function (size, variant = '') {
    const m = this.model('ninja', variant);
    poseNinja(m, P.idle);
    m.rotation.y = Math.PI / 4 - 0.25; m.scale.setScalar(1); m.position.set(0, 0, 0);
    // frame the head and shoulders: find where the head is as the camera sees it
    m.updateMatrixWorld(true);
    const r = this.r, c = this.cam, hp = new T.Vector3();
    m.userData.J.head.getWorldPosition(hp);
    c.updateMatrixWorld(true); hp.applyMatrix4(c.matrixWorldInverse);
    const half = 0.27;
    c.left = hp.x - half; c.right = hp.x + half; c.top = hp.y + half * 0.78; c.bottom = hp.y - half * 1.22; c.updateProjectionMatrix();
    r.setViewport(0, 0, size, size); r.setScissor(0, 0, size, size); r.setScissorTest(true); r.clear();
    this.scene.add(m); r.render(this.scene, c); this.scene.remove(m);
    const out = mkCanvas(size, size); out.getContext('2d').drawImage(this.glc, 0, GLH - size, size, size, 0, 0, size, size);
    return out;
  };
  N3.ANIMS = ANIMS;
  // the building blocks, for the parts that add their own figures (the giant beasts)
  N3.lib = { get T() { return T; }, std, mesh, grp, limb, lathe, rock, M, makeNinja, poseNinja, lerpPose, mirrorLegs, TRIM };
  N3.LOOKS = NINJA_LOOKS;
  return N3;
})();
