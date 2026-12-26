/* ============================== NINJA QUEST · THE GIANT BEASTS (3D) ============================== */
/* Great beasts a ninja can ride, built from simple 3D shapes like the ninjas and monsters.
   Each can be made with or without a rider on its back ('lion' is the beast alone, 'lion.L3'
   carries ninja look 3). They are posed for standing, running, biting and sleeping. */
const Beast3D = (() => {
  const B = {};
  const D = Math.PI / 180;
  let lib = null, T = null, M = null;
  const S = (r, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 14) => { const o = lib.mesh(new T.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))), m, x, y, z); o.scale.set(sx, sy, sz); return o; };
  const C = (r0, r1, h, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 12) => { const o = lib.mesh(new T.CylinderGeometry(r0, r1, h, seg), m, x, y, z); o.rotation.set(rx, ry, rz); return o; };
  const K = (r, h, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 8) => { const o = lib.mesh(new T.ConeGeometry(r, h, seg), m, x, y, z); o.rotation.set(rx, ry, rz); return o; };
  const X = (w, h, d, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = lib.mesh(new T.BoxGeometry(w, h, d), m, x, y, z); o.rotation.set(rx, ry, rz); return o; };
  const R = (rad, tube, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, arc = TAU, seg = 24) => { const o = lib.mesh(new T.TorusGeometry(rad, tube, 6, seg, arc), m, x, y, z); o.rotation.set(rx, ry, rz); return o; };
  const G = (x = 0, y = 0, z = 0) => lib.grp(x, y, z);
  const H = Math.PI / 2;
  /** A bent tube through points (tails, trunks, tusks, antlers). */
  function tube(parent, pts, rs, m, seg = 10) {
    const up = new T.Vector3(0, 1, 0);
    parent.add(S(rs[0], m, pts[0][0], pts[0][1], pts[0][2], 1, 1, 1, seg));
    for (let i = 0; i < pts.length - 1; i++) {
      const a = new T.Vector3(...pts[i]), b = new T.Vector3(...pts[i + 1]), d = b.clone().sub(a), L = d.length();
      const o = lib.mesh(new T.CylinderGeometry(rs[i + 1], rs[i], L, seg, 1, true), m);
      o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(up, d.normalize());
      parent.add(o); parent.add(S(rs[i + 1], m, pts[i + 1][0], pts[i + 1][1], pts[i + 1][2], 1, 1, 1, seg));
    }
  }
  /** A leg hanging from (x, y, z): upper part, knee, lower part, and a group for the foot. */
  function leg(J, parent, x, y, z, up, lo, r0, r1, r2, mU, mL, u0 = 0, l0 = 0) {
    const g = G(x, y, z); parent.add(g);
    g.add(lib.limb(up, r0, r1, mU));
    const k = G(0, -up, 0); g.add(k);
    k.add(lib.limb(lo, r1, r2, mL));
    const f = G(0, -lo, 0); k.add(f);
    const l = { g, k, f, u0, l0 }; J.legs.push(l);
    return l;
  }
  /** A smooth, furry, tapering tail along a curve; the last part (from `tipAt`) uses the tip colour. */
  function brush(parent, pts, prof, m, mTip, tipAt = 0.8, N = 26, RS = 10, fluff = 0.09) {
    const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2])));
    const fr = curve.computeFrenetFrames(N, false), cut = Math.round(N * tipAt);
    const part = (i0, i1, mat) => {
      const pos = [], idx = [];
      for (let i = i0; i <= i1; i++) {
        const t = i / N, P = curve.getPointAt(t), n = fr.normals[i], bn = fr.binormals[i], r = prof(t);
        for (let j = 0; j < RS; j++) {
          const a = (j / RS) * TAU, f = 1 + fluff * Math.sin(a * 5 + t * 23) * Math.sin(Math.PI * Math.min(1, t * 1.2));
          const c = Math.cos(a) * r * f, sn = Math.sin(a) * r * f;
          pos.push(P.x + n.x * c + bn.x * sn, P.y + n.y * c + bn.y * sn, P.z + n.z * c + bn.z * sn);
        }
      }
      for (let i = 0; i < i1 - i0; i++) for (let j = 0; j < RS; j++) {
        const a = i * RS + j, a1 = i * RS + ((j + 1) % RS), b = a + RS, b1 = a1 + RS;
        idx.push(a, a1, b, a1, b1, b);
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      parent.add(lib.mesh(g, mat));
    };
    part(0, cut, m); part(cut, N, mTip);
    return curve;
  }
  function paw(f, r, m, claw) {
    f.add(S(r * 1.3, m, 0, -r * 0.3, r * 0.5, 1, 0.6, 1.35));
    if (claw) for (let q = -1; q <= 1; q++) f.add(K(r * 0.22, r * 0.6, claw, q * r * 0.55, -r * 0.45, r * 1.55, H));
  }
  function hoof(f, r, m) { f.add(C(r * 1.05, r * 1.35, r * 1.3, m, 0, -r * 0.45, r * 0.1)); }
  /** A saddle on the back: seat, front and back rests, side cloths that hang over a body of radius `bodyR`. */
  function saddle(parent, y, z, w, m0, trim, bodyR, drop = 0.36) {
    const g = G(0, y, z); parent.add(g);
    const m = M.cloth('#' + m0.color.getHexString(), 0.78);
    g.add(X(w * 1.2, 0.07, w * 1.55, m));
    g.add(X(w * 1.26, 0.03, w * 1.6, trim, 0, -0.035, 0));
    g.add(X(w * 0.8, 0.15, 0.07, m, 0, 0.07, w * 0.74)); g.add(X(w * 0.84, 0.03, 0.08, trim, 0, 0.15, w * 0.74));
    g.add(X(w * 0.95, 0.13, 0.07, m, 0, 0.06, -w * 0.76)); g.add(X(w * 0.99, 0.03, 0.08, trim, 0, 0.13, -w * 0.76));
    for (const s of [-1, 1]) {
      const x0 = w * 0.6, x1 = bodyR + 0.04, a = Math.atan2(x1 - x0, drop);
      g.add(X(0.03, drop, w * 1.35, m, s * (x0 + x1) / 2, -drop / 2, 0, 0, 0, s * a));
      g.add(X(0.036, 0.035, w * 1.4, trim, s * x1, -drop, 0, 0, 0, s * a));
      g.add(C(0.012, 0.012, drop * 0.9, trim, s * (x0 + x1) / 2 + s * 0.02, -drop / 2, w * 0.45, 0, 0, s * a, 6));
      g.add(X(0.06, 0.09, 0.03, trim, s * x1, -drop - 0.06, w * 0.45));
    }
    return g;
  }
  function start(h, k = 1) { const root = G(), all = G(), J = { legs: [], baseY: h, rx0: 0, k }; all.scale.setScalar(k); root.add(all); J.body = G(0, h, 0); all.add(J.body); return { root, J, b: J.body }; }
  const mats = () => {
    const white = lib.std({ color: '#fbf6ea', roughness: 0.3 }), dark = lib.std({ color: '#1a120c', roughness: 0.45 }), glossy = lib.std({ color: '#120c08', roughness: 0.12 });
    return { white, dark, glossy };
  };

  /* ---------------------------------------------------------------- the ten beasts */
  const BUILD = {
    /** 1. A guardian lion-dog: cream fur, jade curls, a red harness and a gold bell. */
    lion() {
      const { root, J, b } = start(1.02), Q = mats();
      const fur = M.cloth('#eadcc0', 0.9), fur2 = M.cloth('#d2bf98', 0.92), mane = M.cloth('#2e8a72', 0.78), mane2 = M.cloth('#1f6655', 0.84);
      const red = M.lacq('#b3261c'), gold = M.metal('#d8ad4c', 0.3), eye = M.glow('#ffc93a', 1.3), mouth = M.cloth('#7a1f22', 0.5);
      b.add(S(0.42, fur, 0, 0.04, 0.36, 1.02, 1.0, 1.0)); b.add(S(0.37, fur, 0, 0.02, -0.4, 1, 0.95, 1.05));
      b.add(C(0.4, 0.37, 0.78, fur, 0, 0.03, -0.02, H)); b.add(S(0.3, fur2, 0, -0.19, 0.02, 1.05, 0.6, 1.6));
      for (let i = 0; i < 4; i++) b.add(S(0.075, i % 2 ? mane : mane2, 0, 0.41, -0.32 - i * 0.12));
      for (const [x, y, z, up, lo, r0] of [[0.25, -0.12, 0.42, 0.44, 0.42, 0.15], [-0.25, -0.12, 0.42, 0.44, 0.42, 0.15], [0.23, -0.1, -0.46, 0.46, 0.42, 0.17], [-0.23, -0.1, -0.46, 0.46, 0.42, 0.17]]) {
        const l = leg(J, b, x, y, z, up, lo, r0, 0.11, 0.09, fur, fur);
        l.k.add(S(0.075, mane, Math.sign(x) * 0.05, -0.02, -0.08)); l.k.add(S(0.06, mane2, Math.sign(x) * 0.07, -0.12, -0.07));
        paw(l.f, 0.09, fur, Q.white);
      }
      const neck = (J.neck = G(0, 0.22, 0.62)); b.add(neck); J.neck0 = -0.1;
      neck.add(S(0.3, mane2, 0, 0.1, -0.06, 1.15, 1.15, 0.8));
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; neck.add(S(0.125, i % 2 ? mane : mane2, Math.cos(a) * 0.31, Math.sin(a) * 0.3 + 0.1, -0.04 + (i % 3) * 0.03)); }
      const head = (J.head = G(0, 0.2, 0.2)); neck.add(head); J.head0 = 0.1;
      head.add(S(0.25, fur, 0, 0.02, 0, 1.12, 0.95, 1.0)); head.add(S(0.17, fur, 0, -0.09, 0.2, 1.25, 0.78, 0.9));
      head.add(S(0.065, Q.dark, 0, -0.03, 0.35, 1.5, 0.85, 0.8));
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; head.add(S(0.1, i % 2 ? mane : mane2, Math.cos(a) * 0.28, Math.sin(a) * 0.26 + 0.03, -0.1)); }
      for (const s of [-1, 1]) {
        head.add(S(0.075, Q.white, s * 0.12, 0.07, 0.19)); head.add(S(0.05, eye, s * 0.125, 0.07, 0.235)); head.add(S(0.022, Q.dark, s * 0.127, 0.07, 0.278));
        head.add(S(0.07, mane, s * 0.13, 0.17, 0.15, 1.25, 0.7, 0.9));
        head.add(K(0.022, 0.08, Q.white, s * 0.075, -0.17, 0.3, Math.PI));
      }
      const jaw = (J.jaw = G(0, -0.14, 0.1)); head.add(jaw); J.jaw0 = 0.25;
      jaw.add(S(0.13, fur, 0, -0.03, 0.12, 1.2, 0.5, 0.95)); jaw.add(S(0.1, mouth, 0, 0.0, 0.13, 1.05, 0.35, 0.85));
      for (const s of [-1, 1]) jaw.add(K(0.02, 0.07, Q.white, s * 0.07, 0.03, 0.2));
      jaw.add(S(0.075, mane, 0, -0.08, 0.08, 1.4, 0.7, 1));
      const tail = (J.tail = G(0, 0.28, -0.72)); b.add(tail); J.tail0 = -0.35;
      [[0, 0, 0], [0, 0.15, -0.12], [0, 0.32, -0.18], [0, 0.48, -0.12], [0, 0.58, 0.02]].forEach((p, i) => tail.add(S(0.1 + i * 0.025, i % 2 ? mane : mane2, ...p)));
      for (let i = 0; i < 6; i++) { const a = i * 1.05; tail.add(S(0.09, mane, Math.cos(a) * 0.13, 0.48 + Math.sin(a) * 0.1, -0.06)); }
      b.add(R(0.41, 0.035, red, 0, 0.02, 0.6)); b.add(S(0.085, gold, 0, -0.43, 0.68)); b.add(S(0.03, Q.dark, 0, -0.49, 0.71));
      saddle(b, 0.4, -0.04, 0.36, red, gold, 0.4);
      J.seat = [0, 0.45, -0.06];
      return { root, J };
    },
    /** 2. A storm wolf: slate fur, a spiky ruff, ice-blue eyes and iron plates. */
    wolf() {
      const { root, J, b } = start(1.08), Q = mats();
      const fur = M.cloth('#5c6a7c', 0.92), fur2 = M.cloth('#3b4552', 0.95), belly = M.cloth('#a9b2bf', 0.95), ruff = M.cloth('#7c899a', 0.95);
      const iron = M.metal('#6a717c', 0.35), blue = M.cloth('#28467a', 0.8), eye = M.glow('#7fe8ff', 2.4);
      b.add(S(0.35, fur, 0, 0.05, 0.4, 0.95, 1.08, 1.2)); b.add(S(0.29, fur, 0, 0.03, -0.52, 0.92, 0.95, 1.1));
      b.add(C(0.33, 0.27, 0.95, fur, 0, 0.03, -0.06, H)); b.add(S(0.25, belly, 0, -0.16, 0.12, 0.82, 0.5, 1.6));
      for (let i = 0; i < 6; i++) b.add(K(0.05, 0.17, fur2, 0, 0.32, -0.3 - i * 0.07 + 0.0, -0.9));
      for (const [x, y, z, up, lo, r0, u0, l0] of [[0.19, -0.1, 0.46, 0.52, 0.5, 0.12, 0, 0], [-0.19, -0.1, 0.46, 0.52, 0.5, 0.12, 0, 0], [0.18, -0.05, -0.56, 0.54, 0.52, 0.14, 0.3, -0.5], [-0.18, -0.05, -0.56, 0.54, 0.52, 0.14, 0.3, -0.5]]) {
        const l = leg(J, b, x, y, z, up, lo, r0, 0.085, 0.065, fur, fur2, u0, l0);
        paw(l.f, 0.065, fur2, Q.white);
      }
      const neck = (J.neck = G(0, 0.22, 0.66)); b.add(neck); J.neck0 = -0.55;
      neck.add(C(0.2, 0.25, 0.45, fur, 0, 0, 0.18, H));
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; neck.add(K(0.065, 0.26, i % 2 ? ruff : fur, Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0.02, -H + Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4)); }
      const head = (J.head = G(0, 0.02, 0.42)); neck.add(head); J.head0 = 0.6;
      head.add(S(0.19, fur, 0, 0, 0, 1, 0.9, 1.15)); head.add(C(0.075, 0.12, 0.34, fur, 0, -0.04, 0.25, H));
      head.add(S(0.045, Q.dark, 0, -0.02, 0.42)); head.add(S(0.1, belly, 0, -0.09, 0.12, 1.1, 0.6, 1.2));
      for (const s of [-1, 1]) {
        head.add(S(0.036, eye, s * 0.09, 0.05, 0.15));
        head.add(X(0.08, 0.02, 0.05, fur2, s * 0.09, 0.09, 0.15, 0, 0, s * 0.4));
        head.add(K(0.07, 0.27, fur2, s * 0.1, 0.22, -0.05, -0.2, 0, -s * 0.28));
        head.add(K(0.016, 0.06, Q.white, s * 0.05, -0.09, 0.34, Math.PI));
      }
      head.add(X(0.15, 0.03, 0.24, iron, 0, 0.165, 0.06, -0.25)); head.add(K(0.03, 0.12, iron, 0, 0.2, -0.04, -1.1));
      const jaw = (J.jaw = G(0, -0.1, 0.08)); head.add(jaw); J.jaw0 = 0.3;
      jaw.add(C(0.045, 0.085, 0.3, fur2, 0, 0, 0.16, H)); for (const s of [-1, 1]) jaw.add(K(0.014, 0.05, Q.white, s * 0.04, 0.035, 0.26));
      for (const s of [-1, 1]) { b.add(X(0.06, 0.3, 0.34, iron, s * 0.32, 0.14, 0.42, 0, 0, s * 0.35)); b.add(X(0.065, 0.04, 0.36, blue, s * 0.37, 0.0, 0.42, 0, 0, s * 0.35)); }
      b.add(X(0.38, 0.28, 0.05, iron, 0, -0.06, 0.78, -0.35)); b.add(S(0.035, M.metal('#c8ccd2', 0.2), 0, -0.04, 0.81));
      const tail = (J.tail = G(0, 0.12, -0.8)); b.add(tail); J.tail0 = -0.35;
      tube(tail, [[0, 0, 0], [0, -0.06, -0.26], [0, -0.08, -0.52], [0, 0.02, -0.76]], [0.07, 0.13, 0.12, 0.05], fur);
      saddle(b, 0.36, -0.08, 0.34, blue, iron, 0.34);
      J.seat = [0, 0.41, -0.1];
      return { root, J };
    },
    /** 3. A great hawk: brown and gold feathers, a white head, a hooked beak and wide wings. */
    hawk() {
      const { root, J, b } = start(1.26), Q = mats();
      const brown = M.cloth('#6e4a28', 0.85), brown2 = M.cloth('#4a301a', 0.88), breast = M.cloth('#b8925e', 0.9), wht = M.cloth('#efe9dc', 0.85);
      const yellow = M.lacq('#e8b42c'), tip = M.cloth('#2a1a0c', 0.8), eye = M.glow('#ffb81c', 1.5), leather = M.cloth('#7a3a1c', 0.75), brass = M.metal('#c8a14a', 0.3);
      J.rx0 = -12 * D;
      b.add(S(0.46, brown, 0, 0, 0, 0.92, 0.95, 1.3)); b.add(S(0.36, breast, 0, -0.08, 0.3, 0.95, 1, 0.85));
      for (let i = 0; i < 5; i++) b.add(S(0.1, brown2, 0, 0.36 - i * 0.02, -0.15 - i * 0.12, 1.8, 0.25, 1));
      for (const s of [-1, 1]) {
        const l = leg(J, b, s * 0.2, -0.3, -0.02, 0.46, 0.5, 0.15, 0.06, 0.05, brown, yellow, 0.35, -0.6);
        l.g.add(S(0.17, brown, 0, -0.1, 0, 0.9, 1.2, 1));
        for (let q = -1; q <= 1; q++) { l.f.add(K(0.035, 0.2, yellow, q * 0.06, -0.03, 0.1, H, q * 0.35)); l.f.add(K(0.015, 0.07, tip, q * 0.095, -0.05, 0.22, H + 0.6, q * 0.35)); }
        l.f.add(K(0.03, 0.14, yellow, 0, -0.03, -0.07, -H)); l.f.add(K(0.014, 0.06, tip, 0, -0.06, -0.15, -H - 0.6));
      }
      const neck = (J.neck = G(0, 0.32, 0.42)); b.add(neck); J.neck0 = -0.75;
      neck.add(C(0.15, 0.2, 0.34, wht, 0, 0, 0.14, H));
      const head = (J.head = G(0, 0, 0.32)); neck.add(head); J.head0 = 0.85;
      head.add(S(0.19, wht, 0, 0, 0, 0.95, 0.95, 1.15)); head.add(K(0.075, 0.26, yellow, 0, -0.03, 0.28, H)); head.add(K(0.03, 0.1, yellow, 0, -0.08, 0.39, Math.PI));
      for (const s of [-1, 1]) {
        head.add(S(0.036, eye, s * 0.11, 0.04, 0.12)); head.add(X(0.09, 0.025, 0.07, brown2, s * 0.1, 0.09, 0.12, 0, 0, -s * 0.45));
        head.add(K(0.04, 0.2, wht, s * 0.08, 0.04, -0.18, -H - 0.35));
      }
      // wings, half open: soft rows of feathers
      J.wings = [];
      const feather = (par, x, y, z, len, wid, m, ry = 0) => { const f = S(1, m, x, y, z - len / 2, wid, 0.014, len / 2, 10); f.rotation.y = ry; par.add(f); return f; };
      for (const s of [-1, 1]) {
        const w = G(s * 0.34, 0.18, 0.14); b.add(w); J.wings.push(w); w.userData.s = s;
        w.add(S(1, brown, s * 0.3, 0, -0.08, 0.34, 0.07, 0.2, 12));
        for (let i = 0; i < 6; i++) { const f = G(s * (0.05 + i * 0.1), -0.02, 0.02); w.add(f); feather(f, 0, 0, 0, 0.5, 0.075, i % 2 ? brown2 : brown); }
        const hand = G(s * 0.6, 0, 0); w.add(hand);
        hand.add(S(1, brown, s * 0.12, 0, -0.04, 0.18, 0.05, 0.14, 10));
        for (let i = 0; i < 7; i++) {
          const f = G(s * (0.04 + i * 0.045), 0, 0); f.rotation.y = s * (0.2 + i * 0.17); hand.add(f);
          feather(f, 0, -0.005, 0, 0.7 + i * 0.03, 0.07, i < 2 ? brown2 : brown);
          feather(f, 0, -0.012, -0.5 - i * 0.02, 0.24, 0.072, tip);
        }
      }
      const tail = (J.tail = G(0, -0.05, -0.56)); b.add(tail); J.tail0 = 0.15;
      for (let i = 0; i < 7; i++) { const f = G((i - 3) * 0.05, 0, 0); f.rotation.y = (i - 3) * 0.17; tail.add(f); feather(f, 0, 0, 0, 0.55, 0.08, i % 2 ? brown : brown2); feather(f, 0, -0.008, -0.42, 0.14, 0.082, wht); }
      saddle(b, 0.42, 0.06, 0.34, leather, brass, 0.42, 0.3);
      b.add(R(0.44, 0.025, leather, 0, -0.02, 0.24, 0, 0, 0)); b.add(R(0.44, 0.025, leather, 0, -0.02, -0.18, 0, 0, 0));
      J.seat = [0, 0.47, 0.04];
      return { root, J };
    },
    /** 4. A tusk boar: huge and low, black bristles, great ivory tusks, a spiked collar. */
    boar() {
      const { root, J, b } = start(0.92), Q = mats();
      const hide = M.cloth('#3b2a20', 0.95), hide2 = M.cloth('#241810', 0.95), bristle = M.cloth('#16100a', 0.95), snout = M.skin('#8f6c5c');
      const tusk = lib.std({ color: '#efe4c8', roughness: 0.35 }), eye = M.glow('#ff4a1a', 2), leather = M.cloth('#6a3c1c', 0.8), iron = M.metal('#6a6460', 0.35), paint = M.cloth('#b02a1a', 0.8);
      b.add(S(0.5, hide, 0, 0.1, 0.28, 1.08, 1.02, 1.0)); b.add(S(0.42, hide, 0, 0.0, -0.45, 1.0, 0.92, 1.0));
      b.add(C(0.46, 0.42, 0.7, hide, 0, 0.04, -0.08, H)); b.add(S(0.38, hide2, 0, -0.2, 0, 1, 0.5, 1.5));
      for (let i = 0; i < 15; i++) b.add(K(0.05, 0.24 - Math.abs(i - 4) * 0.01, bristle, 0, 0.55 - Math.abs(i - 4) * 0.025, 0.55 - i * 0.075, -0.45));
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(X(0.02, 0.05, 0.22, paint, s * 0.52, 0.1 - i * 0.1, 0.25, 0, 0, s * 0.2));
      for (const [x, y, z, r0] of [[0.3, -0.25, 0.42, 0.17], [-0.3, -0.25, 0.42, 0.17], [0.28, -0.22, -0.5, 0.19], [-0.28, -0.22, -0.5, 0.19]]) {
        const l = leg(J, b, x, y, z, 0.33, 0.3, r0, 0.13, 0.11, hide, hide2);
        hoof(l.f, 0.11, Q.dark);
      }
      const neck = (J.neck = G(0, 0.02, 0.72)); b.add(neck); J.neck0 = 0.12;
      const head = (J.head = G(0, 0, 0.1)); neck.add(head); J.head0 = 0;
      head.add(S(0.33, hide, 0, 0.02, 0.05, 1.0, 0.92, 1.15)); head.add(X(0.42, 0.08, 0.16, hide2, 0, 0.18, 0.22, -0.3));
      head.add(C(0.16, 0.22, 0.32, hide, 0, -0.08, 0.38, H)); head.add(S(0.165, snout, 0, -0.08, 0.55, 1.0, 0.85, 0.3));
      for (const s of [-1, 1]) {
        head.add(S(0.035, Q.dark, s * 0.06, -0.08, 0.59)); head.add(S(0.042, eye, s * 0.17, 0.1, 0.26));
        head.add(K(0.09, 0.22, hide2, s * 0.2, 0.26, -0.04, -0.4, 0, -s * 0.5));
        tube(head, [[s * 0.12, -0.16, 0.42], [s * 0.21, -0.1, 0.56], [s * 0.28, 0.05, 0.63], [s * 0.3, 0.22, 0.57]], [0.055, 0.048, 0.035, 0.01], tusk);
      }
      const jaw = (J.jaw = G(0, -0.18, 0.2)); head.add(jaw); J.jaw0 = 0.08;
      jaw.add(S(0.18, hide2, 0, -0.02, 0.15, 1.1, 0.5, 1.2));
      b.add(R(0.43, 0.05, leather, 0, 0.1, 0.62));
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 1.1 - 0.05; b.add(K(0.03, 0.12, iron, Math.cos(a) * 0.48, 0.1 + Math.sin(a) * 0.48, 0.62, 0, 0, a - H)); }
      const sd = saddle(b, 0.56, -0.08, 0.38, leather, iron, 0.48, 0.34);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) sd.add(S(0.025, iron, s * 0.4, -0.15 - i * 0.08, 0.1));
      const tail = (J.tail = G(0, 0.1, -0.86)); b.add(tail); J.tail0 = 0;
      tail.add(C(0.02, 0.035, 0.3, hide2, 0, -0.14, -0.02)); tail.add(K(0.05, 0.12, bristle, 0, -0.32, -0.02, Math.PI));
      J.seat = [0, 0.61, -0.1];
      return { root, J };
    },
    /** 5. A snow tiger: white with black stripes, ice-blue eyes, a long ringed tail. */
    tiger() {
      const { root, J, b } = start(0.98), Q = mats();
      const fur = M.cloth('#f2eee6', 0.9), stripe = M.cloth('#17171f', 0.85), belly = M.cloth('#ffffff', 0.9), nose = M.skin('#d8908c');
      const eye = M.glow('#8fd8ff', 2), blue = M.lacq('#2a5aa0'), silver = M.metal('#c8ccd2', 0.2);
      b.add(S(0.36, fur, 0, 0.04, 0.52, 0.95, 1.0, 1.15)); b.add(S(0.33, fur, 0, 0.03, -0.58, 0.95, 0.95, 1.15));
      b.add(C(0.34, 0.32, 1.1, fur, 0, 0.03, -0.03, H)); b.add(S(0.27, belly, 0, -0.15, 0, 0.85, 0.5, 1.9));
      for (let i = 0; i < 9; i++) b.add(R(0.352, 0.026, stripe, 0, 0.03, 0.62 - i * 0.15, i % 2 ? 0.25 : -0.2, 0, Math.PI * 0.14, Math.PI * 0.72, 18));
      for (const [x, y, z, up, lo, r0, u0, l0] of [[0.2, -0.1, 0.52, 0.44, 0.42, 0.14, 0, 0], [-0.2, -0.1, 0.52, 0.44, 0.42, 0.14, 0, 0], [0.2, -0.06, -0.6, 0.46, 0.44, 0.16, 0.22, -0.38], [-0.2, -0.06, -0.6, 0.46, 0.44, 0.16, 0.22, -0.38]]) {
        const l = leg(J, b, x, y, z, up, lo, r0, 0.1, 0.085, fur, fur, u0, l0);
        l.g.add(R(0.135, 0.02, stripe, 0, -0.18, 0, H)); l.k.add(R(0.1, 0.018, stripe, 0, -0.14, 0, H)); l.k.add(R(0.092, 0.017, stripe, 0, -0.27, 0, H));
        paw(l.f, 0.085, fur, Q.white);
      }
      const neck = (J.neck = G(0, 0.12, 0.78)); b.add(neck); J.neck0 = -0.15;
      const head = (J.head = G(0, 0.12, 0.12)); neck.add(head); J.head0 = 0.15;
      head.add(S(0.25, fur, 0, 0, 0, 1.12, 0.95, 1.0)); head.add(S(0.14, belly, 0, -0.09, 0.2, 1.3, 0.75, 0.95));
      head.add(S(0.045, nose, 0, -0.03, 0.31, 1.4, 0.8, 0.8));
      for (const s of [-1, 1]) {
        head.add(S(0.13, belly, s * 0.2, -0.06, 0.04, 0.8, 1, 0.9));
        head.add(S(0.04, eye, s * 0.1, 0.06, 0.2)); head.add(S(0.08, fur, s * 0.17, 0.2, -0.04, 1, 1, 0.45)); head.add(S(0.05, stripe, s * 0.17, 0.2, -0.07, 1, 1, 0.3));
        for (let k = 0; k < 2; k++) head.add(X(0.1, 0.02, 0.03, stripe, s * 0.24, 0.04 - k * 0.07, 0.07, 0, -s * 0.4, s * 0.3));
        for (let k = 0; k < 3; k++) head.add(C(0.004, 0.004, 0.24, Q.white, s * 0.18, -0.08 + k * 0.02, 0.24, 0, 0, s * (H - 0.15 + k * 0.12), 4));
        head.add(K(0.02, 0.07, Q.white, s * 0.06, -0.15, 0.27, Math.PI));
      }
      for (let k = -1; k <= 1; k++) head.add(X(0.025, 0.012, 0.15, stripe, k * 0.05, 0.22, 0.08 - Math.abs(k) * 0.03, -0.5));
      const jaw = (J.jaw = G(0, -0.13, 0.1)); head.add(jaw); J.jaw0 = 0.2;
      jaw.add(S(0.11, belly, 0, -0.02, 0.1, 1.2, 0.5, 1)); jaw.add(S(0.08, M.cloth('#8a2a2a', 0.5), 0, 0.01, 0.12, 1.1, 0.3, 0.8));
      const tail = (J.tail = G(0, 0.1, -0.86)); b.add(tail); J.tail0 = -0.35;
      const tp = [[0, 0, 0], [0, -0.1, -0.3], [0, -0.05, -0.6], [0, 0.15, -0.85], [0, 0.36, -0.95]];
      tube(tail, tp, [0.07, 0.065, 0.06, 0.055, 0.05], fur);
      tail.add(S(0.06, stripe, ...tp[4])); for (let i = 1; i < 4; i++) tail.add(R(0.066, 0.018, stripe, ...tp[i], H + (i === 3 ? 0.9 : 0.2)));
      saddle(b, 0.38, -0.08, 0.34, blue, silver, 0.36);
      J.seat = [0, 0.43, -0.1];
      return { root, J };
    },
    /** 6. A forest stag: tall and slender, white spots, great antlers with leaves and spirit lights. */
    stag() {
      const { root, J, b } = start(1.18), Q = mats();
      const fur = M.cloth('#8c5a32', 0.88), fur2 = M.cloth('#6a4222', 0.9), spot = M.cloth('#f4ead8', 0.9), chest = M.cloth('#efe2c8', 0.9);
      const antler = lib.std({ color: '#e0d0b0', roughness: 0.7 }), leaf = M.cloth('#5aa63e', 0.7), moss = M.cloth('#3f7a2a', 1), glow = M.glow('#b8ff8a', 2.4), green = M.lacq('#2f5a32'), gold = M.metal('#d8ad4c', 0.3);
      b.add(S(0.31, fur, 0, 0.05, 0.38, 0.88, 1.05, 1.15)); b.add(S(0.3, fur, 0, 0.06, -0.42, 0.9, 1, 1.05));
      b.add(C(0.28, 0.27, 0.8, fur, 0, 0.05, -0.02, H)); b.add(S(0.2, chest, 0, -0.06, 0.6, 0.8, 1.1, 0.6)); b.add(S(0.22, chest, 0, -0.14, 0.0, 0.8, 0.5, 1.6));
      for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, z = 0.32 - Math.floor(i / 2) * 0.14; b.add(S(0.035, spot, s * 0.235, 0.2 + (i % 3) * 0.03, z, 0.5, 1, 1)); }
      for (const [x, y, z, up, lo, r0, u0, l0] of [[0.16, -0.12, 0.42, 0.5, 0.58, 0.095, 0, 0], [-0.16, -0.12, 0.42, 0.5, 0.58, 0.095, 0, 0], [0.16, -0.06, -0.46, 0.52, 0.6, 0.11, 0.3, -0.55], [-0.16, -0.06, -0.46, 0.52, 0.6, 0.11, 0.3, -0.55]]) {
        const l = leg(J, b, x, y, z, up, lo, r0, 0.06, 0.05, fur, fur2, u0, l0);
        hoof(l.f, 0.05, Q.dark);
      }
      const neck = (J.neck = G(0, 0.2, 0.5)); b.add(neck); J.neck0 = -0.95;
      neck.add(C(0.12, 0.17, 0.64, fur, 0, 0, 0.28, H)); neck.add(S(0.14, chest, 0, -0.08, 0.2, 0.9, 0.8, 1.6));
      const head = (J.head = G(0, 0, 0.62)); neck.add(head); J.head0 = 1.0;
      head.add(S(0.14, fur, 0, 0, 0, 1, 0.95, 1.25)); head.add(C(0.055, 0.1, 0.24, fur, 0, -0.04, 0.17, H)); head.add(S(0.045, Q.dark, 0, -0.035, 0.3));
      for (const s of [-1, 1]) {
        head.add(S(0.03, Q.glossy, s * 0.09, 0.03, 0.06)); head.add(S(0.075, fur2, s * 0.17, 0.06, -0.08, 1.4, 0.45, 0.8));
        const pts = [[s * 0.06, 0.1, -0.04], [s * 0.18, 0.3, -0.1], [s * 0.3, 0.5, -0.08], [s * 0.38, 0.72, 0.0], [s * 0.42, 0.9, 0.1]];
        tube(head, pts, [0.032, 0.027, 0.022, 0.017, 0.009], antler, 8);
        [[1, 0.02, 0.2, 0.14], [2, 0.04, 0.2, 0.12], [3, 0.0, 0.18, 0.1], [2, 0.12, 0.12, -0.14], [3, 0.1, 0.1, -0.12]].forEach(([q, dx, dy, dz]) => {
          const p = pts[q], e = [p[0] + s * dx, p[1] + dy, p[2] + dz];
          tube(head, [p, e], [0.016, 0.006], antler, 6);
          head.add(S(0.04, leaf, e[0], e[1], e[2], 1.2, 0.35, 1.5));
        });
        for (let k = 0; k < 3; k++) head.add(S(0.024, glow, s * (0.25 + k * 0.08), 0.45 + k * 0.2, 0.12 - k * 0.1));
      }
      b.add(S(0.12, moss, 0.12, 0.3, -0.36, 1, 0.3, 1.2)); b.add(S(0.1, moss, -0.14, 0.3, 0.26, 1, 0.3, 1.2));
      b.add(R(0.3, 0.014, leaf, 0, 0.04, 0.2, 0, 0, 0)); b.add(S(0.03, leaf, 0.2, 0.22, 0.2, 1.4, 0.4, 1)); b.add(S(0.03, leaf, -0.25, -0.1, 0.2, 1.4, 0.4, 1));
      const tail = (J.tail = G(0, 0.18, -0.72)); b.add(tail); J.tail0 = 0;
      tail.add(S(0.075, chest, 0, 0, 0, 1, 1.3, 0.8));
      saddle(b, 0.33, -0.04, 0.32, green, gold, 0.3, 0.3);
      J.seat = [0, 0.38, -0.06];
      return { root, J };
    },
    /** 7. A raptor drake: runs on two legs, green scales, a red feather crest, a long tail. */
    drake() {
      const { root, J, b } = start(1.12), Q = mats();
      const scale = M.cloth('#3e7a48', 0.55), scale2 = M.cloth('#28522f', 0.6), belly = M.cloth('#d6c66a', 0.75), crest = M.cloth('#c8302a', 0.7);
      const claw = lib.std({ color: '#efe6cf', roughness: 0.4 }), eye = M.glow('#ffb020', 2), leather = M.cloth('#5a3a1e', 0.8), bronze = M.metal('#a8703a', 0.3);
      b.add(S(0.33, scale, 0, 0.06, 0.18, 0.88, 0.95, 1.45)); b.add(S(0.3, scale, 0, 0.02, -0.3, 0.9, 0.95, 1.05)); b.add(S(0.26, belly, 0, -0.12, 0.2, 0.8, 0.6, 1.4));
      for (let i = 0; i < 6; i++) b.add(K(0.04, 0.13, crest, 0, 0.35 - i * 0.012, 0.52 - i * 0.18, -0.7));
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.add(S(0.06, scale2, s * 0.25, 0.12, 0.3 - i * 0.18, 0.4, 0.8, 1.3));
      for (const s of [-1, 1]) {
        const l = leg(J, b, s * 0.22, -0.1, -0.24, 0.45, 0.65, 0.14, 0.08, 0.05, scale, scale2, -0.5, 1.0);
        l.g.add(S(0.2, scale, 0, -0.12, 0, 0.8, 1.25, 1));
        for (let q = -1; q <= 1; q++) { l.f.add(K(0.04, 0.22, scale2, q * 0.06, -0.03, 0.12, H, q * 0.3)); l.f.add(K(0.018, 0.07, claw, q * 0.1, -0.05, 0.25, H + 0.5, q * 0.3)); }
        l.f.add(K(0.025, 0.13, claw, s * 0.05, 0.05, 0.05, -0.6));
        const arm = G(s * 0.2, -0.04, 0.5); b.add(arm); arm.rotation.x = -0.7;
        arm.add(lib.limb(0.22, 0.05, 0.035, scale)); for (let q = -1; q <= 1; q++) arm.add(K(0.012, 0.06, claw, q * 0.02, -0.25, 0.02, Math.PI - 0.4));
      }
      const neck = (J.neck = G(0, 0.15, 0.6)); b.add(neck); J.neck0 = -0.8;
      tube(neck, [[0, 0, 0], [0, 0, 0.22], [0, 0, 0.42]], [0.15, 0.12, 0.1], scale);
      for (let i = 0; i < 4; i++) neck.add(K(0.03, 0.12, crest, 0, 0.12 - i * 0.01, 0.06 + i * 0.1, -0.9));
      const head = (J.head = G(0, 0, 0.46)); neck.add(head); J.head0 = 0.85;
      head.add(S(0.14, scale, 0, 0.02, 0.04, 0.95, 0.9, 1.5)); head.add(S(0.1, scale, 0, -0.01, 0.24, 0.9, 0.72, 1.4));
      for (const s of [-1, 1]) {
        head.add(S(0.032, eye, s * 0.08, 0.06, 0.08)); head.add(X(0.07, 0.02, 0.08, scale2, s * 0.08, 0.1, 0.08, 0, 0, -s * 0.35));
        for (let k = 0; k < 5; k++) head.add(K(0.008, 0.035, claw, s * 0.058, -0.065, 0.12 + k * 0.045, Math.PI));
      }
      for (let k = 0; k < 6; k++) head.add(X(0.016, 0.22 - k * 0.02, 0.07, crest, 0, 0.16 - k * 0.01, -0.04 - k * 0.06, -0.55 - k * 0.12));
      const jaw = (J.jaw = G(0, -0.06, 0.06)); head.add(jaw); J.jaw0 = 0.35;
      jaw.add(S(0.08, scale2, 0, -0.02, 0.15, 0.9, 0.45, 1.9)); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) jaw.add(K(0.007, 0.03, claw, s * 0.05, 0.0, 0.12 + k * 0.045));
      const tail = (J.tail = G(0, 0.03, -0.52)); b.add(tail); J.tail0 = -0.12;
      const tp = [[0, 0, 0], [0, 0.02, -0.35], [0, 0.03, -0.7], [0, 0.06, -1.0], [0, 0.12, -1.25]];
      tube(tail, tp, [0.2, 0.15, 0.1, 0.06, 0.03], scale);
      for (let i = 1; i < 4; i++) tail.add(R([0.15, 0.1, 0.06][i - 1] + 0.005, 0.015, scale2, ...tp[i], 0, 0, 0));
      for (let k = -1; k <= 1; k++) tail.add(K(0.045, 0.26, crest, k * 0.05, 0.13, -1.36, -H - 0.15, k * 0.3));
      saddle(b, 0.36, -0.02, 0.32, leather, bronze, 0.32, 0.3);
      J.seat = [0, 0.41, -0.04];
      return { root, J };
    },
    /** 8. A war bear: a great brown bear in an iron helmet and shoulder plates. */
    bear() {
      const { root, J, b } = start(1.1), Q = mats();
      const fur = M.cloth('#6b4a2e', 0.95), fur2 = M.cloth('#4a321e', 0.95), muzzle = M.cloth('#a8875f', 0.9), claw = lib.std({ color: '#ece4d2', roughness: 0.4 });
      const iron = M.metal('#6b6f78', 0.32), red = M.cloth('#9a2a1e', 0.75), eye = M.glow('#ffcc33', 0.9);
      b.add(S(0.52, fur, 0, 0.14, 0.25, 1.0, 1.0, 1.05)); b.add(S(0.46, fur, 0, 0.0, -0.4, 1.0, 0.95, 1.0));
      b.add(C(0.48, 0.45, 0.6, fur, 0, 0.04, -0.08, H)); b.add(S(0.4, fur2, 0, -0.2, -0.05, 1.0, 0.6, 1.4));
      for (let i = 0; i < 8; i++) { const a = i * 0.8; b.add(K(0.06, 0.16, fur2, Math.cos(a) * 0.45, 0.25 + Math.sin(a) * 0.15, 0.1 - (i % 3) * 0.15, -1.2, 0, Math.cos(a) * 0.6)); }
      for (const [x, y, z, r0] of [[0.3, -0.18, 0.4, 0.2], [-0.3, -0.18, 0.4, 0.2], [0.3, -0.12, -0.45, 0.22], [-0.3, -0.12, -0.45, 0.22]]) {
        const l = leg(J, b, x, y, z, 0.44, 0.42, r0, 0.16, 0.14, fur, fur);
        paw(l.f, 0.14, fur2, claw);
      }
      const neck = (J.neck = G(0, 0.06, 0.72)); b.add(neck); J.neck0 = 0.1;
      const head = (J.head = G(0, 0.02, 0.18)); neck.add(head); J.head0 = 0;
      head.add(S(0.29, fur, 0, 0, 0, 1.05, 0.95, 1.0)); head.add(S(0.16, muzzle, 0, -0.08, 0.26, 1.0, 0.85, 1.2)); head.add(S(0.06, Q.dark, 0, -0.03, 0.43, 1.3, 0.9, 0.8));
      for (const s of [-1, 1]) { head.add(S(0.03, eye, s * 0.11, 0.06, 0.24)); head.add(S(0.085, fur, s * 0.2, 0.22, -0.02, 1, 1, 0.5)); head.add(S(0.05, fur2, s * 0.2, 0.22, 0.01, 1, 1, 0.3)); head.add(K(0.02, 0.07, claw, s * 0.07, -0.16, 0.36, Math.PI)); }
      const helm = lib.mesh(new T.SphereGeometry(0.31, 18, 10, 0, TAU, 0, Math.PI / 2.4), iron, 0, 0.04, -0.03); head.add(helm);
      head.add(X(0.05, 0.2, 0.03, iron, 0, 0.12, 0.28, -0.55)); head.add(R(0.27, 0.02, M.metal('#a8703a', 0.3), 0, 0.12, -0.02, H));
      head.add(K(0.05, 0.32, red, 0, 0.38, -0.12, -0.7));
      const jaw = (J.jaw = G(0, -0.15, 0.18)); head.add(jaw); J.jaw0 = 0.15;
      jaw.add(S(0.13, muzzle, 0, -0.02, 0.1, 1.1, 0.5, 1.2)); jaw.add(S(0.09, M.cloth('#7a1f22', 0.5), 0, 0.01, 0.12, 1, 0.3, 0.9));
      for (const s of [-1, 1]) {
        const p = lib.mesh(new T.SphereGeometry(0.24, 14, 8, 0, TAU, 0, Math.PI / 2), iron, s * 0.36, 0.3, 0.38); p.scale.set(1, 0.45, 1.15); p.rotation.z = -s * 0.75; b.add(p);
        b.add(R(0.2, 0.018, red, s * 0.42, 0.24, 0.38, H, 0, -s * 0.75));
      }
      b.add(X(0.5, 0.36, 0.05, iron, 0, -0.04, 0.76, -0.25)); for (const s of [-1, 1]) b.add(S(0.03, M.metal('#c8ccd2', 0.2), s * 0.18, 0.08, 0.79));
      saddle(b, 0.58, -0.1, 0.38, red, iron, 0.5, 0.34);
      const tail = (J.tail = G(0, 0.15, -0.86)); b.add(tail); J.tail0 = 0; tail.add(S(0.08, fur2, 0, 0, 0));
      J.seat = [0, 0.63, -0.12];
      return { root, J };
    },
    /** 9. An ember steed: a black horse with a mane and tail of fire and burning hooves. */
    steed() {
      const { root, J, b } = start(1.22), Q = mats();
      const coat = M.cloth('#231d20', 0.65), coat2 = M.cloth('#151113', 0.7), flame = M.glow('#ff5a0a', 1.25), flame2 = M.glow('#ffa21a', 1.15);
      const gold = M.metal('#d8ad4c', 0.28), red = M.lacq('#9a1e18'), eye = M.glow('#ffa030', 2.2);
      b.add(S(0.34, coat, 0, 0.04, 0.44, 0.92, 1.1, 1.15)); b.add(S(0.34, coat, 0, 0.05, -0.46, 0.98, 1, 1.1));
      b.add(C(0.32, 0.31, 0.92, coat, 0, 0.04, -0.01, H)); b.add(S(0.26, coat2, 0, -0.14, 0, 0.9, 0.55, 1.7));
      for (const [x, y, z, up, lo, r0, u0, l0] of [[0.17, -0.12, 0.46, 0.52, 0.56, 0.11, 0, 0], [-0.17, -0.12, 0.46, 0.52, 0.56, 0.11, 0, 0], [0.18, -0.05, -0.5, 0.55, 0.58, 0.13, 0.22, -0.42], [-0.18, -0.05, -0.5, 0.55, 0.58, 0.13, 0.22, -0.42]]) {
        const l = leg(J, b, x, y, z, up, lo, r0, 0.07, 0.065, coat, coat, u0, l0);
        hoof(l.f, 0.065, Q.dark); l.f.add(S(0.06, flame, 0, -0.06, 0.02, 1.4, 0.6, 1.4));
        for (let q = 0; q < 3; q++) l.f.add(K(0.03, 0.13, q % 2 ? flame : flame2, Math.cos(q * 2.1) * 0.05, 0.04, Math.sin(q * 2.1) * 0.05 - 0.02, -0.3, 0, Math.cos(q * 2.1) * 0.3));
      }
      const neck = (J.neck = G(0, 0.22, 0.58)); b.add(neck); J.neck0 = -0.8;
      neck.add(C(0.13, 0.2, 0.72, coat, 0, 0, 0.3, H));
      for (let i = 0; i < 9; i++) neck.add(K(0.055 + (i % 3) * 0.01, 0.24 + (i % 2) * 0.1, i % 2 ? flame : flame2, 0, 0.15 - i * 0.004, 0.0 + i * 0.075, -1.25 + i * 0.03));
      const head = (J.head = G(0, 0, 0.66)); neck.add(head); J.head0 = 1.45;
      head.add(S(0.14, coat, 0, 0, 0, 0.9, 1, 1.1)); head.add(C(0.085, 0.12, 0.42, coat, 0, 0, 0.24, H)); head.add(S(0.09, coat2, 0, 0, 0.45, 1, 0.9, 0.8));
      head.add(X(0.11, 0.02, 0.32, gold, 0, 0.1, 0.16, -0.18)); head.add(R(0.1, 0.012, gold, 0, 0, 0.32));
      head.add(K(0.05, 0.22, flame2, 0, 0.14, -0.02, -0.9)); head.add(K(0.035, 0.16, flame, 0.04, 0.12, -0.06, -1.1));
      for (const s of [-1, 1]) { head.add(S(0.032, eye, s * 0.11, 0.05, 0.06)); head.add(K(0.04, 0.15, coat, s * 0.07, 0.15, -0.05, -0.25)); head.add(S(0.02, Q.dark, s * 0.04, -0.04, 0.52)); }
      const tail = (J.tail = G(0, 0.2, -0.78)); b.add(tail); J.tail0 = -0.15;
      for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.03 + (i % 4) * 0.012; tail.add(K(0.05 + (i % 3) * 0.015, 0.22 + (i % 4) * 0.06, i % 3 ? flame : flame2, Math.cos(a) * r, -0.05 - i * 0.045, -0.06 - i * 0.07 + Math.sin(a) * r, -H - 0.5 - (i % 5) * 0.12, 0, Math.cos(a) * 0.35)); }
      tail.add(S(0.06, flame2, 0, -0.05, -0.08)); tail.add(S(0.05, flame, 0, -0.3, -0.45));
      b.add(X(0.48, 0.24, 0.05, red, 0, -0.08, 0.78, -0.3)); b.add(X(0.5, 0.03, 0.06, gold, 0, 0.04, 0.82, -0.3)); b.add(S(0.05, gold, 0, -0.08, 0.81, 1, 1, 0.4));
      saddle(b, 0.36, -0.04, 0.34, red, gold, 0.33, 0.32);
      J.seat = [0, 0.41, -0.06];
      return { root, J };
    },
    /** 10. A woolly mammoth: huge and shaggy, long curved tusks, a wooden seat with red cloths. */
    mammoth() {
      const { root, J, b } = start(1.62, 0.84), Q = mats();
      const fur = M.cloth('#6b4630', 0.97), fur2 = M.cloth('#4c2f1d', 0.97), fur3 = M.cloth('#8a6040', 0.97), skin = M.skin('#4a3a34');
      const tusk = lib.std({ color: '#efe2c4', roughness: 0.35 }), wood = M.cloth('#7a5230', 0.8), red = M.lacq('#a82a1e'), gold = M.metal('#d8ad4c', 0.3);
      b.add(S(0.82, fur, 0, 0.02, -0.05, 1.0, 0.95, 1.25)); b.add(S(0.58, fur, 0, 0.45, 0.42)); b.add(S(0.62, fur, 0, -0.02, -0.55));
      for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const z = 0.75 - i * 0.12; b.add(K(0.08, 0.45, i % 2 ? fur2 : fur3, s * (0.76 - Math.abs(z) * 0.12), -0.42, z, Math.PI, 0, s * 0.12)); }
      for (let i = 0; i < 6; i++) b.add(K(0.07, 0.3, fur2, 0, -0.6, 0.5 - i * 0.22, Math.PI));
      for (const [x, z] of [[0.42, 0.5], [-0.42, 0.5], [0.42, -0.6], [-0.42, -0.6]]) {
        const l = leg(J, b, x, -0.35, z, 0.62, 0.6, 0.27, 0.24, 0.22, fur, skin);
        for (let q = 0; q < 5; q++) l.g.add(K(0.06, 0.3, fur2, Math.cos(q * 1.26) * 0.24, -0.35, Math.sin(q * 1.26) * 0.24, Math.PI));
        l.f.add(C(0.25, 0.27, 0.12, skin, 0, -0.04, 0)); for (let q = -1; q <= 1; q++) l.f.add(S(0.05, tusk, q * 0.1, -0.06, 0.22, 1, 0.7, 0.6));
      }
      const neck = (J.neck = G(0, 0.35, 0.95)); b.add(neck); J.neck0 = 0.15;
      const head = (J.head = G(0, 0, 0.15)); neck.add(head); J.head0 = 0;
      head.add(S(0.42, fur, 0, 0.18, 0, 1, 1.15, 0.95)); head.add(S(0.33, fur3, 0, -0.08, 0.15, 1, 1, 0.9));
      for (const s of [-1, 1]) {
        head.add(S(0.04, Q.glossy, s * 0.25, 0.0, 0.32)); head.add(S(0.17, fur2, s * 0.38, 0.02, -0.06, 0.4, 1, 1));
        tube(head, [[s * 0.18, -0.25, 0.35], [s * 0.3, -0.55, 0.6], [s * 0.33, -0.66, 0.95], [s * 0.23, -0.5, 1.25], [s * 0.08, -0.26, 1.38]], [0.075, 0.07, 0.06, 0.045, 0.02], tusk);
      }
      tube(head, [[0, -0.15, 0.4], [0, -0.45, 0.5], [0, -0.75, 0.52], [0, -1.0, 0.45], [0, -1.15, 0.52], [0, -1.17, 0.64]], [0.16, 0.13, 0.1, 0.08, 0.065, 0.05], skin);
      for (let i = 0; i < 4; i++) head.add(K(0.06, 0.25, fur2, 0, -0.2 - i * 0.12, 0.48, Math.PI + 0.3));
      const jaw = (J.jaw = G(0, -0.3, 0.2)); head.add(jaw); J.jaw0 = 0; jaw.add(S(0.14, skin, 0, 0, 0.1, 1, 0.5, 1));
      const hd = G(0, 0.98, -0.12); b.add(hd);
      hd.add(X(0.95, 0.07, 1.05, wood)); hd.add(X(0.5, 0.08, 0.5, red, 0, 0.07, 0));
      for (const [x, z] of [[0.43, 0.48], [-0.43, 0.48], [0.43, -0.48], [-0.43, -0.48]]) { hd.add(C(0.025, 0.025, 0.34, wood, x, 0.17, z)); hd.add(S(0.04, gold, x, 0.36, z)); }
      for (const s of [-1, 1]) {
        hd.add(X(0.9, 0.03, 0.03, wood, 0, 0.3, s * 0.48)); hd.add(X(0.03, 0.03, 0.98, wood, s * 0.43, 0.3, 0));
        hd.add(X(0.04, 0.62, 0.98, M.cloth('#a82a1e', 0.8), s * 0.6, -0.3, 0, 0, 0, s * 0.38)); hd.add(X(0.045, 0.04, 1.0, gold, s * 0.72, -0.58, 0, 0, 0, s * 0.38));
      }
      const tail = (J.tail = G(0, 0.0, -1.15)); b.add(tail); J.tail0 = 0.3;
      tail.add(C(0.03, 0.05, 0.4, skin, 0, -0.2, -0.02)); tail.add(K(0.07, 0.18, fur2, 0, -0.45, -0.02, Math.PI));
      J.seat = [0, 1.1, -0.14];
      return { root, J };
    },
  };

  /* ---------------------------------------------------------------- the list, and how big each picture is */
  B.SPECIES = [
    { id: 'lion', name: 'Guardian Lion-Dog', desc: 'Strong and loyal. Cream fur, jade curls and a golden bell.', box: [240, 196, 120, 150] },
    { id: 'wolf', name: 'Storm Wolf', desc: 'Fast and fierce. Slate fur, ice-blue eyes and iron plates.', box: [240, 196, 120, 150] },
    { id: 'hawk', name: 'Great Hawk', desc: 'A giant bird with wide wings. Swift, and it glides over rivers.', box: [260, 210, 130, 158] },
    { id: 'boar', name: 'Tusk Boar', desc: 'Low, heavy and hard to stop. Charges through crowds of monsters.', box: [240, 180, 120, 140] },
    { id: 'tiger', name: 'Snow Tiger', desc: 'White with black stripes. Pounces on monsters from far away.', box: [250, 190, 125, 145] },
    { id: 'stag', name: 'Forest Stag', desc: 'Tall and graceful, with glowing antlers. Heals the team as it runs.', box: [240, 230, 120, 172] },
    { id: 'drake', name: 'Raptor Drake', desc: 'A lizard that runs on two legs. Very fast, with a toothy bite.', box: [260, 200, 130, 150] },
    { id: 'bear', name: 'War Bear', desc: 'A huge bear in an iron helmet. Slow but very tough.', box: [240, 200, 120, 152] },
    { id: 'steed', name: 'Ember Steed', desc: 'A black horse with a mane of fire. Leaves burning hoofprints.', box: [240, 216, 120, 164] },
    { id: 'mammoth', name: 'Woolly Mammoth', desc: 'The biggest of all. Tramples everything, with a seat on its back.', box: [280, 236, 140, 180] },
  ];

  /* ---------------------------------------------------------------- the nine-tailed foxes (ten looks) */
  const FOXES = [
    { name: 'Celestial White Fox', desc: 'Snow-white with red markings and golden tail tips. A sacred rope with paper charms and bells round its neck.', fur: '#f6f2ea', fur2: '#e4ddcf', chest: '#ffffff', ear: '#f2c8c0', tip: ['#e8c25a', 0.5], eye: '#ffcf4a', mark: '#c8282a', acc: 'rope', tails: 'fan', saddle: ['#b3261c', '#d8ad4c'] },
    { name: 'Golden Sun Fox', desc: 'Fur like warm gold, white tail tips and a golden sun on its brow.', fur: '#e2ac3e', fur2: '#c08a28', chest: '#fff3d6', ear: '#f6d8a0', tip: ['#fffaf0', 0], eye: '#ff7a2a', mark: '#9a3a10', acc: 'sun', tails: 'high', saddle: ['#6a1f5a', '#f0d070'] },
    { name: 'Silver Moon Fox', desc: 'Silver fur, a crescent moon on its forehead and tails that glow pale blue at night.', fur: '#c6cedb', fur2: '#9ca6b6', chest: '#eef2f8', ear: '#dfe6f0', tip: ['#a8d8ff', 1.4], eye: '#9fe0ff', mark: null, acc: 'moon', tails: 'flow', saddle: ['#1e2c5a', '#c8ccd2'] },
    { name: 'Shadow Fox', desc: 'Black as night, with violet eyes, violet-lit tails and little spirit lights floating round it.', fur: '#221d28', fur2: '#141018', chest: '#3c3448', ear: '#5a3a7a', tip: ['#b060ff', 1.6], eye: '#d08aff', mark: '#8a4ad8', acc: 'wisps', tails: 'wave', saddle: ['#1a1420', '#8a4ad8'] },
    { name: 'Frost Fox', desc: 'Pale ice-blue fur, a crown of ice and tails that end in sharp crystals.', fur: '#e0f0fa', fur2: '#b6d4e8', chest: '#ffffff', ear: '#c8e8f8', tip: ['#bfefff', 0.6], eye: '#5ad8ff', mark: '#3a8ac8', acc: 'ice', tails: 'fan', saddle: ['#2a5aa0', '#ffffff'] },
    { name: 'Autumn Fox', desc: 'A wild red-brown fox with dark legs, white tail tips, a red bib and maple leaves.', fur: '#b45a2a', fur2: '#7a3a18', chest: '#f4e6d0', ear: '#2a1a10', sock: '#2e1c12', tip: ['#fbf6ea', 0], eye: '#e8a020', mark: null, acc: 'leaves', tails: 'curl', saddle: ['#3a5a2a', '#d8ad4c'] },
    { name: 'Jade Spirit Fox', desc: 'Soft jade-green fur, white tips with tiny flowers and a necklace of jade beads.', fur: '#86c8aa', fur2: '#57a083', chest: '#ecfff4', ear: '#d8f4e6', tip: ['#ffffff', 0], eye: '#ffd84a', mark: '#2a7a5a', acc: 'jade', tails: 'fan', saddle: ['#f4ead2', '#2f8a72'] },
    { name: 'Blossom Fox', desc: 'Pale pink fur, a crown of blossoms and tails that end in flowers.', fur: '#f4d2dc', fur2: '#dfa8bb', chest: '#fff6f8', ear: '#ffc0d4', tip: ['#ff9fc0', 0], eye: '#c8306a', mark: '#d8508a', acc: 'blossom', tails: 'curl', saddle: ['#ffffff', '#e86a9a'] },
    { name: 'Storm Fox', desc: 'Storm-grey fur with tails that crackle yellow like lightning, and clouds at its feet.', fur: '#45526a', fur2: '#2c3546', chest: '#8e9ab0', ear: '#6a7690', tip: ['#ffe95a', 1.8], eye: '#ffe95a', mark: '#ffe95a', acc: 'storm', tails: 'flow', saddle: ['#1c2230', '#ffd23a'] },
    { name: 'Foxfire Fox', desc: 'Lavender-white with blue markings. Blue spirit fire burns at every tail tip and floats beside it.', fur: '#eeeaf6', fur2: '#d2cce4', chest: '#ffffff', ear: '#c8d4ff', tip: ['#4aa8ff', 1.6], eye: '#6ac8ff', mark: '#2a6ad8', acc: 'foxfire', tails: 'high', saddle: ['#2a2a6a', '#9fe0ff'] },
  ];
  function buildFox(n) {
    const F = FOXES[n - 1] || FOXES[0];
    const { root, J, b } = start(1.02), Q = mats();
    const fur = M.cloth(F.fur, 0.88), fur2 = M.cloth(F.fur2, 0.9), chest = M.cloth(F.chest, 0.9), ear = M.cloth(F.ear, 0.8), sock = F.sock ? M.cloth(F.sock, 0.9) : fur;
    const tip = F.tip[1] > 0 ? M.glow(F.tip[0], F.tip[1]) : M.cloth(F.tip[0], 0.85), eye = M.glow(F.eye, 1.1), mark = F.mark ? M.glow(F.mark, 0.5) : null;
    const gold = M.metal('#d8ad4c', 0.28), red = M.cloth('#c0281e', 0.75);
    // body: slim, with a fluffy chest
    b.add(S(0.32, fur, 0, 0.05, 0.42, 0.9, 1.05, 1.15)); b.add(S(0.28, fur, 0, 0.04, -0.45, 0.9, 0.95, 1.05));
    b.add(C(0.3, 0.26, 0.86, fur, 0, 0.04, -0.02, H)); b.add(S(0.22, chest, 0, -0.14, 0.12, 0.85, 0.55, 1.6));
    for (const sd of [-1, 1]) { b.add(S(0.16, fur, sd * 0.15, -0.06, -0.47, 0.75, 1.15, 1.2)); b.add(S(0.13, fur, sd * 0.15, -0.08, 0.44, 0.75, 1.15, 1.05)); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI - Math.PI; b.add(S(0.1, chest, Math.cos(a) * 0.17, -0.02 + Math.sin(a) * 0.14, 0.68 + (i % 2) * 0.03)); }
    for (const [x, y, z, up, lo, r0, u0, l0] of [[0.17, -0.12, 0.45, 0.46, 0.46, 0.11, 0, 0], [-0.17, -0.12, 0.45, 0.46, 0.46, 0.11, 0, 0], [0.17, -0.08, -0.48, 0.48, 0.48, 0.13, 0.3, -0.5], [-0.17, -0.08, -0.48, 0.48, 0.48, 0.13, 0.3, -0.5]]) {
      const l = leg(J, b, x, y, z, up, lo, r0, 0.075, 0.052, fur, sock, u0, l0);
      paw(l.f, 0.058, sock, null);
    }
    // neck and head: a fine, narrow face with tall ears and slanted glowing eyes
    const neck = (J.neck = G(0, 0.2, 0.62)); b.add(neck); J.neck0 = -0.6;
    neck.add(C(0.15, 0.2, 0.42, fur, 0, 0, 0.16, H));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; neck.add(S(0.085, i % 2 ? chest : fur, Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.02)); }
    const head = (J.head = G(0, 0.02, 0.38)); neck.add(head); J.head0 = 0.65;
    head.add(S(0.17, fur, 0, 0, 0, 1.05, 0.9, 1.05));
    head.add(K(0.085, 0.3, fur, 0, -0.045, 0.22, H)); head.add(S(0.07, chest, 0, -0.085, 0.14, 1, 0.55, 1.6)); head.add(S(0.03, Q.dark, 0, -0.04, 0.37));
    for (const s of [-1, 1]) {
      head.add(K(0.075, 0.22, chest, s * 0.15, -0.06, -0.02, 0, 0, -s * (H + 0.2)));
      const e = S(0.042, eye, s * 0.085, 0.045, 0.13, 1.35, 0.55, 0.6); e.rotation.z = s * 0.38; head.add(e);
      head.add(K(0.085, 0.32, fur, s * 0.1, 0.21, -0.05, -0.15, 0, -s * 0.24)); head.add(K(0.055, 0.24, ear, s * 0.1, 0.2, -0.02, -0.15, 0, -s * 0.24));
      if (mark) { head.add(X(0.014, 0.014, 0.13, mark, s * 0.075, 0.11, 0.09, -0.45, 0, -s * 0.5)); head.add(X(0.012, 0.012, 0.09, mark, s * 0.14, -0.02, 0.06, 0, s * 0.6, 0)); }
    }
    const jaw = (J.jaw = G(0, -0.08, 0.1)); head.add(jaw); J.jaw0 = 0.04; jaw.add(S(0.055, chest, 0, -0.01, 0.12, 1, 0.5, 1.6));
    // nine long, bushy tails, each a smooth brush that fans out behind
    const tails = (J.tail = G(0, 0.14, -0.66)); b.add(tails); J.tail0 = 0;
    const style = F.tails, NP = 14, tipEnds = [];
    for (let i = 0; i < 9; i++) {
      const o = i - 4, ao = Math.abs(o), layer = (i * 4) % 3 - 1;
      let L = 2.05 * (1 - ao * 0.025), p0, p1, y0, y1, wig = 0;
      // pitch: how steeply the tail climbs, start -> end (degrees); yaw: how far it swings to the side
      if (style === 'fan') { p0 = 18 + layer * 4; p1 = 78 - ao * 7; y0 = o * 0.2; y1 = o * 0.27; }
      else if (style === 'high') { p0 = 42 + layer * 4; p1 = 104 - ao * 8; y0 = o * 0.15; y1 = o * 0.24; L *= 0.95; }
      else if (style === 'curl') { p0 = 30 + layer * 5; p1 = 150 - ao * 14; y0 = o * 0.21; y1 = o * 0.3; L *= 0.88; }
      else { p0 = 4 + layer * 9; p1 = 40 + layer * 10 - ao * 2; y0 = o * 0.085; y1 = o * 0.16; L *= 1.08; wig = style === 'wave' ? 0.2 : 0.05; }
      const pts = [[0, 0, 0]]; let x = 0, y = 0, z = 0;
      for (let k = 1; k < NP; k++) {
        const t = k / (NP - 1), pit = (p0 + (p1 - p0) * t * t * 0.4 + (p1 - p0) * t * 0.6) * D, yaw = y0 + (y1 - y0) * t + Math.sin(t * 7 + i * 1.3) * wig * t;
        const st = L / (NP - 1);
        x += Math.sin(yaw) * Math.cos(pit) * st; y += Math.sin(pit) * st; z -= Math.cos(yaw) * Math.cos(pit) * st;
        pts.push([x, y, z]);
      }
      const rmax = 0.135 - ao * 0.004;
      const curve = brush(tails, pts, (t) => 0.055 * (1 - t) * (1 - t) + rmax * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(t, 0.995), 1.35)), 0.6), fur, tip, 0.78);
      tipEnds.push({ e: curve.getPointAt(0.97), d: curve.getTangentAt(0.97) });
    }
    for (const { e, d } of tipEnds) {
      const at = (m, r, h, dx = 0, dz = 0) => { const c = lib.mesh(new T.ConeGeometry(r, h, 8), m); c.position.set(e.x + d.x * h * 0.3 + dx, e.y + d.y * h * 0.3, e.z + d.z * h * 0.3 + dz); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d); tails.add(c); return c; };
      if (F.acc === 'ice') for (let q = 0; q < 3; q++) at(M.glow('#d8f6ff', 0.5), 0.028, 0.24, (q - 1) * 0.05, (q - 1) * 0.03);
      if (F.acc === 'foxfire' || F.acc === 'storm') for (let q = 0; q < 3; q++) at(M.glow(q % 2 ? F.tip[0] : '#ffffff', 1.4), 0.05 - q * 0.01, 0.26 + q * 0.07, (q - 1) * 0.035);
      if (F.acc === 'blossom' || F.acc === 'jade') for (let q = 0; q < 5; q++) { const a = (q / 5) * TAU; tails.add(S(0.04, F.acc === 'jade' ? M.cloth('#ffd84a', 0.6) : M.cloth('#ff8fb4', 0.7), e.x + Math.cos(a) * 0.07, e.y + 0.02, e.z + Math.sin(a) * 0.07, 1, 0.4, 1)); }
    }
    // what each fox wears
    if (F.acc === 'rope' || F.acc === 'foxfire') {
      neck.add(R(0.2, 0.03, M.cloth('#efe6cc', 0.9), 0, 0, 0.02)); neck.add(R(0.2, 0.012, M.cloth('#c8b890', 0.9), 0, 0.02, 0.0, 0, 0, 0.3));
      for (let q = -1; q <= 1; q++) { const g = G(q * 0.12, -0.18, 0.08); neck.add(g); for (let z = 0; z < 3; z++) g.add(X(0.045, 0.05, 0.006, Q.white, (z % 2) * 0.02, -z * 0.045, 0)); }
      neck.add(S(0.04, gold, 0, -0.22, 0.1));
    }
    if (F.acc === 'sun') { head.add(S(0.045, gold, 0, 0.13, 0.09, 1, 1, 0.3)); for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU; head.add(X(0.012, 0.03, 0.006, gold, Math.cos(a) * 0.065, 0.13 + Math.sin(a) * 0.065, 0.1, 0, 0, a + H)); } neck.add(R(0.19, 0.02, gold, 0, 0, 0.02)); }
    if (F.acc === 'moon') { head.add(R(0.045, 0.012, M.glow('#dff0ff', 1.2), 0, 0.13, 0.1, -0.45, 0, 0.8, Math.PI * 1.2, 16)); neck.add(R(0.19, 0.015, M.metal('#c8ccd2', 0.2), 0, 0, 0.02)); neck.add(R(0.05, 0.014, M.glow('#dff0ff', 1), 0, -0.22, 0.12, 0, 0, 0.6, Math.PI * 1.2, 14)); }
    if (F.acc === 'wisps' || F.acc === 'foxfire') { const wm = M.glow(F.acc === 'wisps' ? '#c890ff' : '#6ab8ff', 1.8); [[0.55, 0.5, 0.3], [-0.6, 0.35, -0.1], [0.45, 0.8, -0.6], [-0.5, 0.9, 0.5], [0.2, 1.1, -0.2]].forEach(([x, y, z]) => { b.add(S(0.05, wm, x, y, z)); b.add(K(0.035, 0.12, wm, x, y + 0.07, z)); }); }
    if (F.acc === 'ice') for (let q = 0; q < 5; q++) head.add(K(0.022, 0.12 + (q === 2 ? 0.06 : 0), M.glow('#d8f6ff', 0.5), (q - 2) * 0.04, 0.16, 0.0, -0.2, 0, (q - 2) * 0.25));
    if (F.acc === 'leaves' || F.acc === 'blossom') {
      { const bib = K(0.2, 0.3, red, 0, -0.08, 0.72, Math.PI, 0, 0); bib.scale.set(1, 1, 0.18); b.add(bib); }
      const lm = F.acc === 'leaves' ? [M.cloth('#d8501a', 0.8), M.cloth('#e8a020', 0.8)] : [M.cloth('#ff9fc0', 0.7), M.cloth('#ffffff', 0.7)];
      for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU; (F.acc === 'leaves' ? neck : head).add(S(0.045, lm[q % 2], Math.cos(a) * (F.acc === 'leaves' ? 0.2 : 0.11), (F.acc === 'leaves' ? 0 : 0.15) + Math.sin(a) * (F.acc === 'leaves' ? 0.2 : 0.05), F.acc === 'leaves' ? 0.04 : -0.02 + Math.sin(a) * 0.06, 1.3, 0.35, 1)); }
    }
    if (F.acc === 'jade') for (let q = 0; q < 12; q++) { const a = (q / 12) * TAU; neck.add(S(0.03, M.lacq('#2f9a6a'), Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.03)); }
    if (F.acc === 'storm') for (let q = 0; q < 4; q++) J.legs[q].f.add(S(0.09, M.cloth('#c8ccd6', 0.95), 0, -0.02, 0, 1.6, 0.5, 1.4));
    saddle(b, 0.34, -0.06, 0.32, M.cloth(F.saddle[0]), M.metal(F.saddle[1], 0.3), 0.3, 0.3);
    J.seat = [0, 0.39, -0.08];
    return { root, J };
  }
  B.FOXES = FOXES.map((f, i) => ({ id: `fox${i + 1}`, name: f.name, desc: f.desc, box: [284, 280, 142, 210] }));
  B.byId = Object.fromEntries(B.SPECIES.concat(B.FOXES).map((s) => [s.id, s]));

  /* ---------------------------------------------------------------- the rider */
  const RIDE = { drop: -0.9, j: { spine: [8, 0, 0], chest: [6, 0, 0], neck: [-12, 0, 0], hipL: [-72, 0, -30], kneeL: [80, 0, 0], footL: [20, 0, 0], hipR: [-72, 0, 30], kneeR: [80, 0, 0], footR: [20, 0, 0], shL: [-40, 0, 16], elL: [-62, 0, 0], shR: [-40, 0, -16], elR: [-62, 0, 0] }, katana: [180, 0, 0], flow: [0, 0.25, -1], len: 0.6, wave: 0.05, droop: 0.06 };
  const LEAN = Object.assign({}, RIDE, { j: Object.assign({}, RIDE.j, { spine: [24, 0, 0], chest: [14, 0, 0], neck: [-30, 0, 0], shL: [-60, 0, 14], shR: [-60, 0, -14], elL: [-40, 0, 0], elR: [-40, 0, 0] }), flow: [0, 0.4, -1], len: 0.7, wave: 0.07 });
  const SLASH = Object.assign({}, RIDE, { j: Object.assign({}, RIDE.j, { spine: [14, 30, 0], chest: [8, 20, 0], neck: [-14, -30, 0], shR: [-95, -10, -75], elR: [-15, 0, 0], shL: [20, 0, 60], elL: [-30, 0, 0] }), katana: [-90, 0, -10], glow: 2.5 });
  B.RIDE = RIDE;

  /** Makes a beast ('lion') or a beast with a rider ('lion.L3'). */
  function make(variant) {
    lib = N3.lib; T = lib.T; M = lib.M;
    const [sp, rider] = String(variant || 'lion').split('.');
    const fx = /^fox(\d+)$/.exec(sp), m = fx ? buildFox(+fx[1]) : (BUILD[sp] || BUILD.lion)(), J = m.J;
    const look = /^L(\d+)$/.exec(rider || '');
    if (look && N3.LOOKS[+look[1]]) {
      const r = lib.makeNinja(null, N3.LOOKS[+look[1]]);
      r.position.set(...J.seat); r.scale.setScalar(1 / (J.k || 1)); J.body.add(r); J.rider = r;
      lib.poseNinja(r, RIDE);
    }
    m.root.userData = { kind: 'beast', J, sp };
    return m.root;
  }

  /* ---------------------------------------------------------------- poses */
  // y: body up/down; rx: body tipped (nose down +); legs: [upper, lower] per leg, in degrees, added to the rest pose
  const Q4 = {
    stand: { legs: [[-3, 4], [3, 0], [2, -3], [-2, 0]] },
    stand2: { y: -0.012, neck: 4, jaw: 6, tail: 6, legs: [[-3, 6], [3, 2], [2, -2], [-2, 2]] },
    run: [
      { y: 0.03, rx: -5, neck: -6, jaw: 8, tail: -10, legs: [[-42, 28], [-22, 14], [36, -40], [18, -24]] },
      { y: 0.07, rx: 2, neck: 0, jaw: 10, tail: 0, legs: [[-10, 36], [8, 44], [8, -16], [30, -50]] },
      { y: 0.0, rx: 6, neck: 6, jaw: 8, tail: -6, legs: [[28, 18], [36, 8], [-28, 26], [-10, 8]] },
      { y: -0.03, rx: 2, neck: 4, jaw: 6, tail: -12, legs: [[8, 44], [-8, 36], [-18, 8], [-36, 34]] },
    ],
    bite: [
      { y: 0.02, z: -0.05, rx: 8, neck: 16, jaw: -10, tail: 8, legs: [[8, 16], [4, 16], [16, -30], [20, -30]] },
      { y: 0.08, z: 0.1, rx: -12, neck: -12, jaw: 30, tail: -10, legs: [[-50, 18], [-44, 24], [30, -16], [26, -8]] },
    ],
    sleep: { y: -0.5, rx: 0, neck: 30, jaw: -10, tail: 20, legs: [[-85, 150], [-85, 150], [75, -150], [75, -150]] },
  };
  const Q2 = {
    stand: { legs: [[0, 0], [0, 0]], wing: [0.42, 0] },
    stand2: { y: -0.015, neck: 4, jaw: 6, legs: [[0, 2], [0, 2]], wing: [0.5, 0] },
    run: [
      { y: 0.04, rx: 4, neck: -8, legs: [[-38, 30], [26, -6]], wing: [0.5, 0.2] },
      { y: 0.08, rx: 2, neck: -4, legs: [[-12, 50], [10, 10]], wing: [0.1, 0.25] },
      { y: 0.04, rx: 4, neck: -8, legs: [[26, -6], [-38, 30]], wing: [-0.2, 0.3] },
      { y: 0.08, rx: 2, neck: -4, legs: [[10, 10], [-12, 50]], wing: [0.1, 0.25] },
    ],
    bite: [
      { y: 0.02, rx: -6, neck: -20, jaw: -10, legs: [[10, 0], [-10, 0]], wing: [0.6, 0.15] },
      { y: 0.0, rx: 14, neck: 24, jaw: 30, legs: [[-20, 10], [14, 0]], wing: [0.2, 0.2] },
    ],
    sleep: { y: -0.5, rx: 6, neck: 40, legs: [[-60, 110], [-60, 110]], wing: [-0.05, 0.9] },
  };
  const isBiped = (sp) => sp === 'hawk' || sp === 'drake';
  function apply(m, p) {
    const J = m.userData.J;
    J.body.position.y = J.baseY + (p.y || 0); J.body.position.z = p.z || 0;
    J.body.rotation.set(J.rx0 + (p.rx || 0) * D, 0, (p.rz || 0) * D);
    if (J.neck) J.neck.rotation.x = (J.neck0 || 0) + (p.neck || 0) * D;
    if (J.head) J.head.rotation.x = (J.head0 || 0);
    if (J.jaw) J.jaw.rotation.x = (J.jaw0 || 0) + (p.jaw || 0) * D;
    if (J.tail) J.tail.rotation.x = (J.tail0 || 0) + (p.tail || 0) * D;
    J.legs.forEach((l, i) => {
      const a = (p.legs && p.legs[i]) || [0, 0], u = l.u0 + a[0] * D, k = l.l0 + a[1] * D;
      l.g.rotation.x = u; l.k.rotation.x = k; l.f.rotation.x = -(u + k) - J.body.rotation.x;
    });
    if (J.wings && p.wing) for (const w of J.wings) { const s = w.userData.s; w.rotation.set(0, s * p.wing[1] * -0.6, s * p.wing[0]); }
    if (J.rider) lib.poseNinja(J.rider, p.rider || RIDE);
  }
  const pick = (sp) => (isBiped(sp) ? Q2 : Q4);
  B.RIDER = { RIDE, LEAN, SLASH };
  N3.ANIMS.beast = {
    box: [240, 200, 120, 150], shadow: 3,
    boxOf: (v) => (B.byId[String(v).split('.')[0]] || B.SPECIES[0]).box,
    anims: {
      idle: { n: 2, dirs: 16, pose: (f, sp) => ({ sp, k: f ? 'stand2' : 'stand' }) },
      walk: { n: 4, dirs: 16, pose: (f, sp) => ({ sp, k: 'run', f, rider: LEAN }) },
      attack: { n: 2, dirs: 16, pose: (f, sp) => ({ sp, k: 'bite', f, rider: f ? SLASH : LEAN }) },
      sleep: { n: 1, dirs: 16, pose: (f, sp) => ({ sp, k: 'sleep' }) },
      death: { n: 1, dirs: 16, pose: (f, sp) => ({ sp, k: 'sleep' }) },
    },
    variants: { '': () => make('lion') },
    variantOf: (v) => () => make(v),
    apply: (m, q) => {
      const sp = m.userData.sp, set = pick(sp), base = set[q.k], p = Array.isArray(base) ? base[q.f || 0] : base;
      apply(m, Object.assign({}, p, q.rider ? { rider: q.rider } : {}));
    },
  };
  return B;
})();
