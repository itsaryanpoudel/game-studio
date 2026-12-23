/* ========================= MONKS AND THE MARKET ========================= */
/* Monks walk up to a hurt friend and heal them, or to an enemy and win them over:
   that takes a few seconds of prayer within range, after which the enemy joins the
   monk's side and the monk must rest before trying again. Kings never change sides.
   The Market buys and sells food, wood and stone for gold, 100 at a time; prices move
   with every trade and slowly drift back. */

const Monks = {
  def: () => CONFIG.units.monk,
  /** Can monk m heal t? */
  canHeal(world, m, t) {
    if (!t || t.gone || t.kind !== KIND.UNIT || t.animal || !t.alive || t.inside >= 0 || t === m || t.owner !== m.owner) return false;
    const d = CONFIG.units[t.type];
    return !!d && !d.siege && !d.naval && t.hp < t.maxHp;
  },
  /** Can monk m try to win t over? */
  canConvert(world, m, t) {
    if (!t || t.gone || t.kind !== KIND.UNIT || t.animal || !t.alive || t.inside >= 0 || !Combat.enemies(m.owner, t.owner)) return false;
    const d = CONFIG.units[t.type];
    if (!d || d.king || d.naval) return false;
    return Fog.sees(m.owner, t.x, t.y) || Math.hypot(t.x - m.x, t.y - m.y) < 1.5;
  },
  /** Every tick, before the order: faith comes back; an idle monk looks for someone to help or win over. */
  think(world, u) {
    const d = this.def();
    if (u.faith === undefined) u.faith = 1;
    if (u.faith < 1) u.faith = Math.min(1, u.faith + DT / d.restSeconds);
    if (u.order || (u.scanT -= DT) > 0) return;
    u.scanT = CONFIG.combat.scanSeconds * (0.8 + 0.4 * hash2(u.id, world.tick, 17));
    let best = null, bd = Infinity;
    Sim.near(world, u.x, u.y, d.sight, (v) => {
      if (!this.canHeal(world, u, v)) return;
      const dd = Math.hypot(v.x - u.x, v.y - u.y);
      if (dd < bd) { bd = dd; best = v; }
    });
    if (best) { this.order(u, 'heal', best, true); return; }
    if (u.faith < 1 || u.stance === 'passive') return;
    // an enemy that comes close: soldiers first, then the rest
    Sim.near(world, u.x, u.y, d.convertRange, (v) => {
      if (!this.canConvert(world, u, v)) return;
      const dd = Math.hypot(v.x - u.x, v.y - u.y) + (isMilitaryType(v.type) ? 0 : 4);
      if (dd < bd) { bd = dd; best = v; }
    });
    if (best) this.order(u, 'convert', best, true);
  },
  order(u, type, t, auto) {
    Paths.cancel(u);
    u.order = { type, target: t.id, auto, t: 0, need: 0, home: auto ? { x: u.x, y: u.y } : null };
    u.state = 'idle'; u.repaths = 0; u.unreachable = false;
  },
  done(world, u) {
    const o = u.order;
    Paths.cancel(u); u.state = 'idle'; u.repaths = 0; u.scanT = 0; u.prayTo = -1;
    // back to where an idle monk was standing
    if (o && o.auto && o.home && Math.hypot(u.x - o.home.x, u.y - o.home.y) > 2) { Sim.goBack(world, u, o.home); return; }
    u.order = null; Sim.idle(u);
  },
  /** Monk m wins t over. */
  convert(world, m, t) {
    const from = t.owner, to = m.owner, d = CONFIG.units[t.type], pf = world.players[from], pt = world.players[to];
    Paths.cancel(t);
    t.order = null; t.state = 'idle'; t.striking = -1; t.guard = null; t.lastAttacker = -1; t.repaths = 0;
    if (!d.noPop) { pf.pop--; pt.pop++; }
    t.owner = to;
    // a ship changes sides with everyone on board
    if (t.cargo) for (const id of t.cargo) { const c = world.entities[id]; if (c && !c.gone) { if (!CONFIG.units[c.type].noPop) { pf.pop--; pt.pop++; } c.owner = to; } }
    pf.losses++; pt.stats.converted++;
    m.faith = 0;
    t.convertedAt = world.tick;
    for (const a of world.players[from].armies) { const k = a.indexOf(t.id); if (k >= 0) a.splice(k, 1); }
    if (to !== 0 && world.selection.includes(t.id)) Game.select(world.selection.filter((id) => id !== t.id));
    if (from === 0) { Game.notify(`An enemy Monk won over your ${d.name}!`, t); Game.sfx('convert', t); }
    else if (to === 0) { Game.notify(`Your Monk won over a ${d.name}.`, t); Game.sfx('convert', t); }
    else Game.sfx('convert', t);
  },
};

Object.assign(Sim, {
  /** Walks a monk to within reach of t, following it as it moves. */
  monkChase(world, u, t, reach) {
    const g = u.goal, moved = g && Math.hypot(g.x - t.x, g.y - t.y) > 0.9;
    if (u.state !== 'chase' || (!u.path && !u.waiting) || (moved && (u.retarget -= DT) <= 0)) {
      u.state = 'chase'; u.retarget = 0.6;
      Paths.request(u, { kind: 'near', x: t.x, y: t.y, r: Math.max(0.5, reach - 0.4) });
      return;
    }
    const r = this.follow(world, u), o = u.order, d = Math.hypot(t.x - u.x, t.y - u.y);
    if (r === 'done' || r === 'stuck') {
      // following someone on the move: a leg that got closer does not count as a failed try
      if (r === 'done' && !u.unreachable && d < (o.lastD ?? Infinity) - 0.5) { o.lastD = d; Paths.request(u, { kind: 'near', x: t.x, y: t.y, r: Math.max(0.5, reach - 0.4) }); return; }
      o.lastD = d;
      if (u.unreachable || u.repaths >= CONFIG.path.repathLimit) { if (u.owner === 0 && !u.order.auto) Game.notify('The Monk cannot reach them.'); Monks.done(world, u); return; }
      u.repaths++;
      Paths.request(u, { kind: 'near', x: t.x, y: t.y, r: Math.max(0.5, reach - 0.4) });
    }
  },
  /** Prayer pose: the raise-the-staff animation, over and over. */
  monkPray(u, t) {
    if (u.state !== 'pray') { Paths.cancel(u); u.state = 'pray'; u.repaths = 0; if (u.order) u.order.lastD = undefined; }
    this.face(u, t.x, t.y);
    if (u.anim !== 'attack' || u.at > 1.1) { u.anim = 'attack'; u.at = 0; }
    u.prayTo = t.id;
  },
  doHeal(world, u) {
    const o = u.order, t = world.entities[o.target], d = Monks.def();
    if (!Monks.canHeal(world, u, t)) { Monks.done(world, u); return; }
    const reach = d.healRange + t.radius, dist = Math.hypot(t.x - u.x, t.y - u.y);
    if (dist <= reach + (u.state === 'pray' ? 0.4 : 0)) {
      this.monkPray(u, t);
      t.hp = Math.min(t.maxHp, t.hp + d.healRate * DT);
      t.healAt = world.tick;
      return;
    }
    // an idle monk does not wander far after the hurt
    if (o.auto && o.home && Math.hypot(u.x - o.home.x, u.y - o.home.y) > d.sight + 2) { Monks.done(world, u); return; }
    u.prayTo = -1;
    this.monkChase(world, u, t, reach);
  },
  doConvert(world, u) {
    const o = u.order, t = world.entities[o.target], d = Monks.def();
    if (!Monks.canConvert(world, u, t)) { Monks.done(world, u); return; }
    const reach = d.convertRange + t.radius, dist = Math.hypot(t.x - u.x, t.y - u.y);
    if (dist <= reach + (u.state === 'pray' ? 0.5 : 0)) {
      if (u.faith < 1) {
        // still resting from the last one: wait in place (an idle monk gives up)
        if (o.auto) { Monks.done(world, u); return; }
        if (u.state !== 'rest') { Paths.cancel(u); u.state = 'rest'; u.repaths = 0; o.lastD = undefined; this.setAnim(u, 'idle'); u.prayTo = -1; }
        this.face(u, t.x, t.y);
        return;
      }
      this.monkPray(u, t);
      if (!o.need) o.need = d.convertMin + (d.convertMax - d.convertMin) * hash2(u.id, t.id, 31 + (world.tick % 97));
      o.t += DT;
      t.convertAt = world.tick; t.convertBy = u.owner;
      if (o.t >= o.need) { Monks.convert(world, u, t); Monks.done(world, u); }
      return;
    }
    if (o.auto && o.home && Math.hypot(u.x - o.home.x, u.y - o.home.y) > d.convertRange + 4) { Monks.done(world, u); return; }
    u.prayTo = -1;
    this.monkChase(world, u, t, reach);
  },
});

Object.assign(Orders, {
  /** Monks go to win t over; returns the monks sent. */
  convert(world, units, t) {
    const monks = units.filter((u) => u.type === 'monk' && u.alive);
    for (const u of monks) Monks.order(u, 'convert', t, false);
    return monks;
  },
  heal(world, units, t) {
    const monks = units.filter((u) => u.type === 'monk' && u.alive && u !== t);
    for (const u of monks) Monks.order(u, 'heal', t, false);
    return monks;
  },
});

const Market = {
  price(pl, res) { if (!pl.prices) pl.prices = { food: 100, wood: 100, stone: 100 }; return pl.prices[res]; },
  /** Gold it costs to buy 100, and gold you get for selling 100. */
  buyCost(pl, res) { return Math.round(this.price(pl, res) * CONFIG.market.buy); },
  sellGain(pl, res) { return Math.max(1, Math.round(this.price(pl, res) * CONFIG.market.sell)); },
  /** Does player p have a finished Market? */
  has(world, p) { return world.buildings.some((b) => b.owner === p && !b.dead && b.progress >= 1 && b.type === 'market'); },
  /** Buys 100 of res; returns '' or why not. */
  buy(world, p, res) {
    const pl = world.players[p], M = CONFIG.market, c = this.buyCost(pl, res);
    if (!this.has(world, p)) return 'You need a finished Market to trade.';
    if (pl.res.gold < c) return `Not enough gold: buying ${M.lot} ${res} costs ${c} gold.`;
    pl.res.gold -= c; pl.res[res] += M.lot;
    pl.prices[res] = Math.min(M.max, pl.prices[res] + M.step);
    return '';
  },
  sell(world, p, res) {
    const pl = world.players[p], M = CONFIG.market;
    if (!this.has(world, p)) return 'You need a finished Market to trade.';
    if (pl.res[res] < M.lot) return `Not enough ${res}: you sell ${M.lot} at a time.`;
    const g = this.sellGain(pl, res);
    pl.res[res] -= M.lot; pl.res.gold += g;
    pl.prices[res] = Math.max(M.min, pl.prices[res] - M.step);
    return '';
  },
  /** Prices drift one step back towards the start price every few seconds. */
  step(world) {
    const M = CONFIG.market;
    if (world.tick % Math.round(M.driftSeconds / DT) !== 0) return;
    for (const pl of world.players) {
      if (!pl.prices) continue;
      for (const r in pl.prices) { const v = pl.prices[r]; if (v !== M.start) pl.prices[r] = v + Math.sign(M.start - v); }
    }
  },
};
