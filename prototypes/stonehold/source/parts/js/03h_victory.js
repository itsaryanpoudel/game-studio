/* ============================== SIM · VICTORY ============================== */
/* Conquest: a player left with no soldiers and no building that trains people is out
   of the game, and the last one standing wins. Wonder: a finished Wonder that stays
   standing for ten minutes wins at once, and every player is told where it stands.
   Kill the King: every house has a King, and a house whose King dies is out.
   A few numbers are noted down as the game goes, for the end screen's graph. */
/** Buildings that keep a house in the game: those that train anyone who walks on land. */
const STANDING_BUILDINGS = {};
for (const [t, d] of Object.entries(CONFIG.buildings)) if (d.trains && d.trains.some((u) => !CONFIG.units[u].naval)) STANDING_BUILDINGS[t] = true;
const Victory = {
  init(world) {
    world.over = null;
    world.hist = { t: [], g: [], v: [], m: [] };     // seconds; per player: resources gathered, villagers, soldiers
    for (let p = 0; p < world.players.length; p++) { world.hist.g.push([]); world.hist.v.push([]); world.hist.m.push([]); }
    this.record(world);
  },
  wonderOn(world) { const v = world.setup.victory; return v !== 'conquest' && v !== 'king'; },
  kingOn(world) { return world.setup.victory === 'king'; },
  /** A house's King, if it still lives (inside a building counts). */
  king(world, p) { for (const u of world.units) if (u.type === 'king' && u.owner === p && u.alive) return u; return null; },
  step(world) {
    if (!world.aiOn) return;
    const V = CONFIG.victory;
    if (world.tick % (V.historySeconds * TPS) === 0) this.record(world);
    if (world.tick % (V.checkSeconds * TPS) !== 0) return;
    for (const pl of world.players) if (pl.pop > pl.stats.peakPop) pl.stats.peakPop = pl.pop;
    for (const b of world.buildings) if (!b.dead && b.type === 'wonder' && b.progress >= 1 && b.wonderT === undefined) this.wonderDone(world, b);
    if (world.over) return;
    const standing = this.standing(world), why = this.kingOn(world) ? 'king' : 'conquest';
    for (const pl of world.players) if (!pl.defeated && !standing[pl.id]) this.defeat(world, pl.id);
    if (world.players[0].defeated) { Game.gameOver(false, why); return; }
    if (world.players.every((pl) => pl.id === 0 || pl.defeated)) { Game.gameOver(true, why); return; }
    if (!this.wonderOn(world)) return;
    for (const b of world.buildings) {
      if (b.dead || b.type !== 'wonder' || b.wonderT === undefined || this.left(world, b) > 0) continue;
      Game.gameOver(b.owner === 0, 'wonder', b.owner);
      return;
    }
  },
  /** Who still has a soldier, or a building that trains people (a foundation counts). Ships and Docks do not count:
      a beaten house cannot hold on with a galley hiding on a lake. In a Kill the King game: who still has a King. */
  standing(world) {
    const out = world.players.map(() => false);
    if (this.kingOn(world)) {
      for (const u of world.units) if (u.type === 'king' && u.owner >= 0 && u.alive) out[u.owner] = true;
      return out;
    }
    for (const u of world.units) if (u.owner >= 0 && !u.animal && u.alive && !u.naval && isMilitaryType(u.type) && u.type !== 'king') out[u.owner] = true;
    for (const b of world.buildings) if (!b.dead && b.owner >= 0 && STANDING_BUILDINGS[b.type]) out[b.owner] = true;
    return out;
  },
  /** A player is out. For a rival house, what is left of it falls at once. */
  defeat(world, p) {
    const pl = world.players[p];
    pl.defeated = true; pl.defeatedAt = world.tick;
    if (p === 0) return;
    UI.msg(this.kingOn(world) ? `The King of ${pl.name} is dead! ${pl.name} has been defeated.` : `${pl.name} has been defeated!`, 4200);
    Sound.play('rivalFallen');
    world.ghosts = world.ghosts.filter((g) => g.owner !== p);
    for (const b of world.buildings) if (!b.dead && b.owner === p) world.removeBuilding(b, true);
    for (const u of world.units) {
      if (u.owner !== p || u.gone) continue;
      if (u.animal) { if (u.type === 'sheep' && u.alive) { u.owner = -1; u.order = null; u.state = 'idle'; u.path = null; u.home = { x: u.x, y: u.y }; } continue; }
      if (u.alive) Sim.kill(world, u);
    }
    if (world.ai && world.ai[p]) { world.ai[p].army.group = []; world.ai[p].army.state = 'home'; }
  },
  /** A Wonder is finished: its clock starts, and every player learns where it is. */
  wonderDone(world, b) {
    b.wonderT = world.tick;
    const N = world.map.N;
    for (let q = 0; q < world.players.length; q++) {
      b.seen |= 1 << q;
      const e = Fog.exp[q];
      if (e) for (let j = Math.max(0, b.j - 2); j < Math.min(N, b.j + b.h + 2); j++) for (let i = Math.max(0, b.i - 2); i < Math.min(N, b.i + b.w + 2); i++) e[j * N + i] = 1;
    }
    if (Fog.w === world) Fog.update(world);
    const mins = Math.round(CONFIG.buildings.wonder.victorySeconds / 60), pl = world.players[b.owner];
    if (!this.wonderOn(world)) { if (b.owner !== 0) UI.msg(`${pl.name} has finished a Wonder.`, 3600); return; }
    if (b.owner === 0) { UI.msg(`Your Wonder is finished! Keep it standing for ${mins} minutes to win.`, 5200); Sound.play('wonder'); }
    else {
      UI.msg(`${pl.name} has finished a Wonder! Destroy it within ${mins} minutes or they win. Tap here to look.`, 6400, () => Game.lookAt(b.x, b.y));
      Sound.play('alarm');
      if (Game.mini) Game.mini.ping(b.x, b.y);
    }
    Game.drawGen++;
  },
  wonderLost(world, b) {
    if (b.wonderT === undefined || b.owner === 0 || !this.wonderOn(world)) return;
    UI.msg(`The Wonder of ${world.players[b.owner].name} has fallen. Its clock has stopped.`, 4200);
  },
  /** Seconds a finished Wonder still has to stand. */
  left(world, b) { return CONFIG.buildings.wonder.victorySeconds - (world.tick - b.wonderT) / TPS; },
  /** The standing Wonder closest to winning, or null. */
  leading(world) {
    if (!this.wonderOn(world)) return null;
    let best = null;
    for (const b of world.buildings) if (!b.dead && b.type === 'wonder' && b.wonderT !== undefined && (!best || b.wonderT < best.wonderT)) best = b;
    return best;
  },
  /** One more point on the end screen's graph; thinned out when the game runs long. */
  record(world) {
    const H = world.hist, V = CONFIG.victory, P = world.players.length;
    const t = Math.round(world.tick / TPS);
    if (H.t.length && H.t[H.t.length - 1] === t) return;
    const vill = new Array(P).fill(0), mil = new Array(P).fill(0);
    for (const u of world.units) {
      if (u.owner < 0 || u.animal || !u.alive) continue;
      if (u.type === 'villager') vill[u.owner]++; else if (isMilitaryType(u.type) && u.type !== 'king') mil[u.owner]++;
    }
    H.t.push(t);
    world.players.forEach((pl, p) => {
      const g = pl.stats.gathered;
      H.g[p].push(Math.round(g.food + g.wood + g.gold + g.stone)); H.v[p].push(vill[p]); H.m[p].push(mil[p]);
    });
    if (H.t.length > V.historyMax) {
      const keep = (a) => a.filter((v, n) => n % 2 === 0 || n === a.length - 1);
      H.t = keep(H.t);
      for (let p = 0; p < P; p++) { H.g[p] = keep(H.g[p]); H.v[p] = keep(H.v[p]); H.m[p] = keep(H.m[p]); }
    }
  },
};
