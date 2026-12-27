/* ============================== NINJA QUEST · RAFTS ============================== */
/* Lash logs into a raft at the shore of a river or lake, climb on with your team and paddle across
   deep water that no one can wade. Tap Land at the far side: the raft stays where you left it, ready
   for the way back. Monsters on the bank cannot follow you onto the water. */
CAMP.raft = ['Raft', [['m_wood', 8], ['m_rope', 2]], 'Logs lashed together. Launch it from a shore, climb on, and paddle across deep rivers and lakes.'];
const RCFG = { speed: 0.72, near: 1.8, launchR: 2.6, landR: 1.9 };
const Raft = {
  water(world, x, y) {
    const N = world.map.N, i = Math.floor(x), j = Math.floor(y);
    if (i < 0 || j < 0 || i >= N || j >= N) return false;
    const k = j * N + i; return world.map.terrain[k] <= T.SHALLOW && world.map.blocker[k] < 0;
  },
  byId(world, id) { return Camp.C(world).list.find((c) => c.id === id && c.type === 'raft'); },
  /** The raft you are on, if any. */
  on(world) { const h = Ninja.hero(world); return h && h.raft ? this.byId(world, h.raft) || null : null; },
  near(world, h) {
    let best = null, bd = RCFG.near;
    for (const c of Camp.C(world).list) if (c.type === 'raft' && !c.on) { const d = Math.hypot(c.x - h.x, c.y - h.y); if (d < bd) { bd = d; best = c; } }
    return best;
  },
  /** Where a new raft goes in: the nearest open water by the ninja, deep water first. */
  launchSpot(world, h) {
    const N = world.map.N, R = Math.ceil(RCFG.launchR); let best = null, bd = 1e9;
    for (let j = Math.floor(h.y) - R; j <= Math.floor(h.y) + R; j++) for (let i = Math.floor(h.x) - R; i <= Math.floor(h.x) + R; i++) {
      if (!this.water(world, i + 0.5, j + 0.5)) continue;
      const d = Math.hypot(i + 0.5 - h.x, j + 0.5 - h.y); if (d > RCFG.launchR) continue;
      const s = d - (world.map.terrain[j * N + i] === T.DEEP ? 0.6 : 0);
      if (s < bd) { bd = s; best = { x: i + 0.5, y: j + 0.5 }; }
    }
    return best;
  },
  /** Dry ground close enough to step onto from the raft. */
  landSpot(world, h) {
    const N = world.map.N, L = Nav.land; let best = null, bd = RCFG.landR;
    for (let j = Math.floor(h.y) - 2; j <= Math.floor(h.y) + 2; j++) for (let i = Math.floor(h.x) - 2; i <= Math.floor(h.x) + 2; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const k = j * N + i; if (world.map.terrain[k] <= T.SHALLOW || !(L.walk[k] > 0) || L.gate[k]) continue;
      const cx = clamp(h.x, i + 0.2, i + 0.8), cy = clamp(h.y, j + 0.2, j + 0.8), d = Math.hypot(cx - h.x, cy - h.y);
      if (d < bd) { bd = d; best = { x: cx, y: cy }; }
    }
    return best;
  },
  board(world, c) {
    const h = Ninja.hero(world); if (!h || !c || c.on) return 'There is no raft here.';
    h.raft = c.id; h.naval = true; c.on = true;
    h.x = h.px = c.x; h.y = h.py = c.y; h.vx = h.vy = 0;
    Sound.play('water');
    const S = Survival.S(world);
    if (!S.tips.raft) { S.tips.raft = 1; NinjaUI.tip('All aboard! Paddle with the stick like walking, a little slower. Tap Land when you reach the far shore.', 3800); }
    return true;
  },
  land(world) {
    const h = Ninja.hero(world), c = this.on(world); if (!c) return 'You are not on a raft.';
    const s = this.landSpot(world, h); if (!s) return 'Paddle closer to the shore.';
    c.x = +h.x.toFixed(2); c.y = +h.y.toFixed(2); c.on = false;
    h.raft = 0; h.naval = false; h.x = h.px = s.x; h.y = h.py = s.y; h.vx = h.vy = 0;
    const was = Nav.use(Nav.land);
    for (const p of Party.partners(world)) { if (!p.naval) continue; p.naval = false; const q = Ninja.spotNear(s.x, s.y, 3) || s; p.x = p.px = q.x; p.y = p.py = q.y; p.vx = p.vy = 0; }
    Nav.use(was);
    Camp.refresh(world); Sound.play('water'); Quest.save(world);
    return true;
  },
  step(world, h) {
    if (!h || !Survival.on(world)) return;
    let c = this.on(world);
    if (!c && h.raft) { h.raft = 0; h.naval = false; }
    // after loading a journey saved on the water, climb back on
    if (!c) { c = Camp.C(world).list.find((r) => r.type === 'raft' && r.on); if (c) { h.raft = c.id; h.naval = true; h.x = h.px = c.x; h.y = h.py = c.y; } else return; }
    h.naval = true;
    h.survSpd = (h.survSpd ?? 1) * RCFG.speed;
    c.x = h.x; c.y = h.y;   // the raft goes wherever you paddle
  },
};
{
  Quest.ext.push({ step: (w, h) => Raft.step(w, h) });
  // the raft goes into the water; nothing is built on a raft
  const build = Camp.build;
  Camp.build = function (world, type) {
    const h = Ninja.hero(world);
    if (Raft.on(world)) return 'Land first: you cannot build on a raft.';
    let spot = null;
    if (type === 'raft') { spot = Raft.launchSpot(world, h); if (!spot) return 'Stand at the shore of a river or lake to launch a raft.'; }
    const r = build.call(this, world, type);
    if (r === true && spot) {
      const C = this.C(world), c = C.list[C.list.length - 1]; c.x = spot.x; c.y = spot.y; this.refresh(world);
      NinjaUI.tip('Raft launched! Walk to it and tap Board raft to cross the water.', 3200);
    }
    return r;
  };
  // partners sit on the raft behind you
  const think = Party.think;
  Party.think = function (world, u) {
    const lead = Ninja.hero(world);
    if (!u.npc && lead && lead.raft && lead.down <= 0 && !(u.down > 0)) {
      const q = Party.partners(world).indexOf(u), a = (lead.ang || 0) + Math.PI + (q === 0 ? 0.75 : -0.75);
      const lx = lead.x + (lead.vx || 0), ly = lead.y + (lead.vy || 0);   // where the raft will be after this step
      let x = lx + Math.cos(a) * 0.42, y = ly + Math.sin(a) * 0.42;
      if (!Raft.water(world, x, y)) { x = lx; y = ly; }
      u.naval = true; u.x = x; u.y = y; u.vx = u.vy = 0; u.ang = lead.ang; u.act = null; Sim.setAnim(u, 'idle');
      u.dir = ((Math.round(u.ang / (Math.PI / 4)) % 8) + 8) % 8;
      return true;
    }
    if (u.naval && !u.npc) { u.naval = false; if (lead) { const was = Nav.use(Nav.land), p = Ninja.spotNear(lead.x, lead.y, 4); Nav.use(was); if (p) { u.x = u.px = p.x; u.y = u.py = p.y; } } }
    Nav.L = u.naval ? Nav.sea : Nav.land;
    return think.call(this, world, u);
  };
}
