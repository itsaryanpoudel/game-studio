/* ============================== NINJA QUEST · TREASURE ON THE MAP ============================== */
/* Where the chests lie, the golden chests with their four stone torches, the spots where a
   treasure map's X is buried, the old ruins where lost things are found, and the dens of the
   great beasts (the wardens of the story). Called once while the quest world is being made. */
const QTREASURE = {
  chestsPer: [14, 24, 24, 24, 24],
  goldsPer: [2, 2, 2, 2, 2],
  torchR: [8, 11],
};

function questTreasure(map, g) {
  const { N, land, wat, frozen, road, occ, objAt, villages, shrines, lairs, rng, objects } = g;
  const inMap = (i, j) => i >= 2 && j >= 2 && i < N - 2 && j < N - 2;
  const used = new Uint8Array(N * N);
  /** Clear ground all round (no water, trees, rocks, buildings or other treasure). */
  const clear = (i, j, r) => {
    for (let b = j - r; b <= j + r; b++) for (let a = i - r; a <= i + r; a++) {
      if (!inMap(a, b)) return false;
      const k = b * N + a;
      if (wat[k] || frozen[k] || occ[k] || objAt[k] || used[k]) return false;
    }
    return !road[j * N + i];
  };
  const away = (x, y, dv, ds, dl) => !villages.some((v) => Math.hypot(v.x - x, v.y - y) < dv) && !shrines.some((s) => Math.hypot(s.x - x, s.y - y) < ds) && !lairs.some((l) => Math.hypot(l.x - x, l.y - y) < dl);
  const take = (i, j) => { used[j * N + i] = 1; objAt[j * N + i] = 1; };
  const chests = [], golds = [], digs = [], ruins = [];

  // plain chests, spread through each land
  QTREASURE.chestsPer.forEach((count, L) => {
    for (let n = 0, tries = 0; n < count && tries < 9000; tries++) {
      const i = rng.int(20, N - 20), j = rng.int(20, N - 20);
      if (land[j * N + i] !== L || !clear(i, j, 2)) continue;
      if (!away(i, j, 14, 8, 7)) continue;
      if (chests.some((c) => Math.hypot(c.x - i, c.y - j) < 22)) continue;
      take(i, j);
      chests.push({ id: chests.length, i, j, x: i + 0.5, y: j + 0.5, land: L, piece: -1 });
      n++;
    }
  });
  // three chests in each land hold a piece of that land's treasure map
  for (let L = 0; L < 5; L++) {
    const mine = chests.filter((c) => c.land === L);
    for (let q = 0; q < 3 && mine.length; q++) mine.splice(Math.floor(rng.next() * mine.length), 1)[0].piece = L;
  }
  // golden chests: sealed until four stone torches round them burn at once
  QTREASURE.goldsPer.forEach((count, L) => {
    for (let n = 0, tries = 0; n < count && tries < 6000; tries++) {
      const i = rng.int(30, N - 30), j = rng.int(30, N - 30);
      if (land[j * N + i] !== L || !clear(i, j, 2)) continue;
      if (!away(i, j, 30, 14, 12)) continue;
      if (golds.some((c) => Math.hypot(c.x - i, c.y - j) < 90) || chests.some((c) => Math.hypot(c.x - i, c.y - j) < 10)) continue;
      const torches = [];
      const a0 = rng.next() * TAU;
      for (let q = 0; q < 4; q++) {
        let spot = null;
        for (let t = 0; t < 30 && !spot; t++) {
          const a = a0 + (q * Math.PI) / 2 + (rng.next() - 0.5) * 0.7, r = QTREASURE.torchR[0] + rng.next() * (QTREASURE.torchR[1] - QTREASURE.torchR[0]);
          const ti = Math.round(i + Math.cos(a) * r), tj = Math.round(j + Math.sin(a) * r);
          if (clear(ti, tj, 1)) spot = { i: ti, j: tj, x: ti + 0.5, y: tj + 0.5 };
        }
        if (!spot) break;
        torches.push(spot);
      }
      if (torches.length < 4) continue;
      take(i, j); for (const t of torches) take(t.i, t.j);
      golds.push({ id: golds.length, i, j, x: i + 0.5, y: j + 0.5, land: L, torches });
      n++;
    }
  });
  // the X of each land's treasure map: open ground well away from everything
  for (let L = 0; L < 5; L++) {
    for (let tries = 0; tries < 6000; tries++) {
      const i = rng.int(30, N - 30), j = rng.int(30, N - 30);
      if (land[j * N + i] !== L || !clear(i, j, 2) || !away(i, j, 35, 20, 14)) continue;
      take(i, j);
      digs.push({ land: L, i, j, x: i + 0.5, y: j + 0.5 });
      break;
    }
  }
  // old ruins a fair walk from each village, where its lost things are found
  villages.forEach((v, n) => {
    if (v.start) { ruins.push(null); return; }
    let r = null;
    for (let tries = 0; tries < 4000 && !r; tries++) {
      const a = rng.next() * TAU, d = 28 + rng.next() * 36, i = Math.round(v.x + Math.cos(a) * d), j = Math.round(v.y + Math.sin(a) * d);
      if (!inMap(i, j) || land[j * N + i] !== v.land || !clear(i, j, 2) || !away(i, j, 20, 10, 10)) continue;
      take(i, j);
      r = { village: n, i, j, x: i + 0.5, y: j + 0.5 };
    }
    ruins.push(r);
  });
  for (const c of chests) objects.push({ type: 'qobj', t: 'chest', i: c.i, j: c.j, id: c.id, blocks: true });
  for (const c of golds) {
    objects.push({ type: 'qobj', t: 'gold', i: c.i, j: c.j, id: c.id, blocks: true });
    c.torches.forEach((t, q) => objects.push({ type: 'qobj', t: 'torch', i: t.i, j: t.j, id: c.id, q, blocks: true }));
  }
  for (const r of ruins) if (r) objects.push({ type: 'qobj', t: 'ruin', i: r.i, j: r.j, id: r.village, blocks: false });
  for (const d of digs) objects.push({ type: 'qobj', t: 'dig', i: d.i, j: d.j, id: d.land, blocks: false });
  // the great beasts' dens: the strongest lair of each far land
  const dens = [null];
  for (let L = 1; L < 5; L++) {
    let best = null;
    for (const l of lairs) if (l.land === L && (!best || l.lvl > best.lvl)) best = l;
    if (best) best.den = L;
    dens.push(best ? best.id : null);
  }
  return { chests, golds, digs, ruins, dens };
}
