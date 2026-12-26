/* =============================== COMBAT =============================== */
/* Soldiers look out for enemies as their stance allows, close in (or keep their
   distance and shoot), and strike on a timer. Damage = max(1, attack - armour) +
   bonus damage, +25% from higher ground. Town Halls shoot arrows at enemies in
   range, more with people inside. People can shelter in a Town Hall, villagers
   repair damaged buildings, and a building that runs out of hit points falls. */

const Combat = {
  def(e) { return e.kind === KIND.BUILDING ? CONFIG.buildings[e.type] : e.animal ? CONFIG.animals[e.type] : CONFIG.units[e.type]; },
  /** What a target counts as for bonus damage. */
  classes(e) {
    if (e.kind === KIND.BUILDING) return ['building'];
    const d = this.def(e);
    return (d && d.cls) || [];
  },
  bonus(from, t) {
    const d = from.kind === KIND.BUILDING ? CONFIG.buildings[from.type] : CONFIG.units[from.type] || CONFIG.animals[from.type];
    if (!d || !d.bonus) return 0;
    let b = 0;
    for (const c of this.classes(t)) b += d.bonus[c] || 0;
    return b;
  },
  enemies(a, b) { return a >= 0 && b >= 0 && a !== b; },
  isRanged(u) { const d = CONFIG.units[u.type]; return !!d && d.range > 0; },
  canAttack(u) { const d = CONFIG.units[u.type]; return !u.animal && !!d && d.attack > 0; },
  /** Ships on the water can only be hit by other ships and by those who shoot: no sword or lance reaches them. */
  canHitShips(u) { return !!u.naval || this.isRanged(u); },
  /** Rams and trebuchets only ever attack buildings. */
  onlyBuildings(u) { const d = CONFIG.units[u.type]; return !!d && !!d.buildingsOnly; },
  sight(e) {
    const d = this.def(e);
    if (e.kind === KIND.BUILDING) return e.progress < 1 ? 2 : d.sight !== undefined ? d.sight : 4;
    return (d && d.sight) || 4;
  },
  /** How close a unit has to be to strike (or shoot) the target. */
  reach(u, t, world = Game.world) {
    const d = CONFIG.units[u.type];
    if (d.range > 0) return Stats.range(world, u) + (t.kind === KIND.UNIT ? t.radius : 0) + 0.1;
    return t.kind === KIND.UNIT ? u.radius + t.radius + 0.35 : u.radius + 0.45;
  },
  dist(u, t) { return t.kind === KIND.BUILDING ? rectDist(u.x, u.y, t.i, t.j, t.w, t.h) : Math.hypot(t.x - u.x, t.y - u.y); },
  /** Is t still something u can go on fighting? */
  valid(world, u, t) {
    if (!t || t.gone) return false;
    if (t.kind === KIND.BUILDING) return !t.dead && t.owner !== u.owner && t.owner >= 0;
    if (this.onlyBuildings(u)) return false;
    if (!t.alive || t.inside >= 0) return false;
    if (t.naval && !this.canHitShips(u)) return false;
    if (t.animal) return t.owner !== u.owner || t.type !== 'sheep';
    if (!this.enemies(u.owner, t.owner)) return false;
    return Fog.sees(u.owner, t.x, t.y) || Math.hypot(t.x - u.x, t.y - u.y) < 1.5;
  },
  /** The best enemy within r tiles: soldiers first, then villagers, then (if allowed) buildings. */
  scan(world, u, r, buildings) {
    let best = null, bestS = Infinity;
    const hitShips = this.canHitShips(u);
    if (this.onlyBuildings(u)) buildings = true;
    else Sim.near(world, u.x, u.y, r, (v) => {
      if (v.animal || !v.alive || v.inside >= 0 || !this.enemies(u.owner, v.owner) || (v.naval && !hitShips)) return;
      const s = Math.hypot(v.x - u.x, v.y - u.y) + (v.type === 'villager' ? 2 : 0);
      if (s < bestS) { bestS = s; best = v; }
    });
    if (best || !buildings) return best;
    for (const b of world.buildings) {
      if (b.dead || !this.enemies(u.owner, b.owner) || b.type === 'farm') continue;
      const d = rectDist(u.x, u.y, b.i, b.j, b.w, b.h);
      if (d > r || !Fog.seen(u.owner, b)) continue;
      const s = d + (CONFIG.buildings[b.type].attack ? 0 : 1);
      if (s < bestS) { bestS = s; best = b; }
    }
    return best;
  },
  /** Called for every person each tick, before their order: soldiers look around now and then. */
  think(world, u) {
    if (!isMilitaryType(u.type)) return;
    if ((u.scanT -= DT) > 0) return;
    u.scanT = CONFIG.combat.scanSeconds * (0.8 + 0.4 * hash2(u.id, world.tick, 13));
    const o = u.order, def = CONFIG.units[u.type];
    if (!o) {
      if (u.stance === 'passive') return;
      const r = u.stance === 'stand' ? (def.range > 0 ? Stats.range(world, u) + 0.3 : u.radius + 0.9) : Math.max(def.sight, def.siege ? Stats.range(world, u) : 0);
      const t = this.scan(world, u, r, false);
      if (t) this.engage(u, t, null);
      return;
    }
    if (o.type === 'amove' || o.type === 'patrol') {
      const t = this.scan(world, u, def.sight, true);
      if (t) { this.engage(u, t, o); u.order.home = null; }
    }
  },
  /** Starts fighting t on the unit's own initiative; resume = the order to go back to afterwards. */
  engage(u, t, resume) {
    const home = resume ? null : u.guard || { x: u.x, y: u.y };
    Paths.cancel(u);
    u.order = { type: 'attack', target: t.id, auto: true, resume, home };
    u.state = 'idle'; u.repaths = 0;
  },
  /** Someone hurt this person: shout for help if it is yours, and fight back as the stance allows. */
  attacked(world, t, from) {
    t.lastAttacker = from.id;
    if (world === Fog.w && (t.owner === 0 || from.owner === 0) && this.enemies(from.owner, t.owner)) Music.fight();
    if (t.owner === 0 && this.enemies(from.owner, 0)) Game.underAttack(t, from);
    if (!t.alive || from.owner === t.owner) return;
    const src = world.entities[from.id];
    if (!src || src.gone || (src.kind === KIND.UNIT && !src.alive) || (src.kind === KIND.BUILDING && src.dead)) return;
    this.respond(world, t, src);
    // idle soldiers who can see it come to help (defensive ones only from close by)
    if (src.kind === KIND.UNIT && !src.animal) {
      Sim.near(world, t.x, t.y, 9, (v) => {
        if (v === t || v.owner !== t.owner || !v.alive || v.order || !isMilitaryType(v.type)) return;
        const d = Math.hypot(v.x - t.x, v.y - t.y);
        if ((v.stance === 'aggressive' && d <= Math.max(6, this.sight(v) + 1)) || (v.stance === 'defensive' && d <= 4)) this.respond(world, v, src);
      });
    }
  },
  respond(world, u, src) {
    if (u.inside >= 0 || !this.canAttack(u)) return;
    const o = u.order;
    if (o && !(o.type === 'attack' && o.auto && !this.valid(world, u, world.entities[o.target]))) return;
    if (u.type === 'villager') {
      // villagers stand up for themselves only against someone right next to them
      if (src.kind !== KIND.UNIT || Math.hypot(src.x - u.x, src.y - u.y) > 1.6) return;
      this.engage(u, src, null);
      return;
    }
    if (u.stance === 'passive') return;
    if (u.stance === 'stand' && this.dist(u, src) > this.reach(u, src)) return;
    if (u.stance === 'defensive' && src.kind === KIND.BUILDING) return;
    this.engage(u, src, null);
  },
  /** Counts what was brought down: enemy people as kills, enemy buildings as razed (animals do not count). */
  credit(world, from, t) {
    const pl = from.owner >= 0 ? world.players[from.owner] : null;
    if (!pl || t.owner < 0 || from.owner === t.owner || (t.kind === KIND.UNIT && t.animal)) return;
    if (t.kind === KIND.BUILDING) pl.stats.razed++;
    else pl.kills++;
  },
  /* ---------- buildings take damage, burn and fall ---------- */
  hitBuilding(world, from, b, amount, kind) {
    if (b.dead) return;
    const def = CONFIG.buildings[b.type];
    let dmg = Math.max(CONFIG.combat.minDamage, amount - Stats.armor(world, b, kind)) + this.bonus(from, b);
    if (world.map.heightAt(from.x, from.y) > b.baseH + 0.5) dmg *= 1 + CONFIG.combat.highGroundBonus;
    b.hp -= dmg; b.hurtAt = world.tick;
    if (world === Fog.w && (b.owner === 0 || from.owner === 0) && this.enemies(from.owner, b.owner)) Music.fight();
    if (b.owner === 0 && this.enemies(from.owner, 0)) Game.underAttack(b, from);
    if (b.hp <= 0) this.destroy(world, b, from);
  },
  destroy(world, b, from) {
    if (b.dead) return;
    this.ungarrison(world, b);
    if (from) this.credit(world, from, b);
    const pl = world.players[b.owner];
    if (pl) pl.lostBuildings = (pl.lostBuildings || 0) + 1;
    Fog.remember(world, b);
    if (b.type === 'wonder' && b.progress >= 1) Victory.wonderLost(world, b);
    if (b.owner === 0) Game.buildingLost(b);
    else if (b.type !== 'farm') Game.sfx('collapse', b);
    world.removeBuilding(b, true);
  },
  /* ---------- arrows from buildings ---------- */
  buildingStep(world, b) {
    const def = CONFIG.buildings[b.type];
    if (!def.attack || b.progress < 1) return;
    if ((b.cool -= DT) > 0) return;
    const range = Stats.range(world, b), r = range + Math.max(b.w, b.h) / 2;
    let best = null, bestD = Infinity;
    Sim.near(world, b.x, b.y, r + 0.5, (v) => {
      if (v.animal || !v.alive || v.inside >= 0 || !this.enemies(b.owner, v.owner)) return;
      const d = rectDist(v.x, v.y, b.i, b.j, b.w, b.h);
      if (d <= range && d < bestD) { bestD = d; best = v; }
    });
    if (!best) { b.cool = 0.3; return; }
    b.cool = def.reload;
    const atk = Stats.attack(world, b), z = b.type === 'watchTower' ? 62 : b.type === 'castle' ? 70 : 44;
    const extra = Math.min(5, Math.floor((b.garrison ? b.garrison.length : 0) / CONFIG.combat.arrowsPerGarrison));
    for (let q = 0; q <= extra; q++) {
      const a = (q / (extra + 1)) * TAU + hash2(b.id, world.tick, q) * 1.3, rr = Math.min(b.w, b.h) * 0.3;
      world.shots.fire(b, best, atk, 'arrow', { x: b.x + Math.cos(a) * rr, y: b.y + Math.sin(a) * rr, z0: z + (q % 3) * 8 });
    }
    Game.sfx('bow', b);
  },
  /* ---------- shelter ---------- */
  capacity(b) { const d = CONFIG.buildings[b.type]; return b.progress >= 1 ? d.garrison || 0 : 0; },
  room(b) { return this.capacity(b) - (b.garrison ? b.garrison.length : 0); },
  /** Your nearest finished building with room for people. */
  shelterFor(world, owner, x, y) {
    let best = null, bestD = Infinity;
    for (const b of world.buildings) {
      if (b.dead || b.owner !== owner || this.room(b) <= 0) continue;
      const d = rectDist(x, y, b.i, b.j, b.w, b.h);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  },
  enter(world, u, b) {
    if (!b.garrison) b.garrison = [];
    // villagers put down what they carry if the building takes it
    if (u.carry > 0 && world.accepts(b, u.carryRes)) { world.earn(u.owner, u.carryRes, u.carry); u.carry = 0; }
    Paths.cancel(u);
    u.inside = b.id; u.order = null; u.state = 'inside'; u.vx = u.vy = 0; u.striking = -1;
    b.garrison.push(u.id);
    Game.dropFromSelection(u.id);
    if (u.owner === 0) Game.sfx('garrison', b);
  },
  /** Everyone inside comes out on the side that faces the rally point, and goes there. */
  ungarrison(world, b) {
    if (!b.garrison || !b.garrison.length) return 0;
    const was = Nav.use(Nav.land);     // people step out onto the land, even when a ship's arrow brought the building down
    try { return this.ungarrisonOn(world, b); } finally { Nav.use(was); }
  },
  ungarrisonOn(world, b) {
    const out = b.garrison.slice(), r = b.rally;
    b.garrison.length = 0;
    const tx = r ? r.x : b.x + 1, ty = r ? r.y : b.y + 1;
    let dx = tx - b.x, dy = ty - b.y;
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const t = (b.w / 2 + 0.6) / Math.max(Math.abs(dx), Math.abs(dy), 0.3);
    const units = [];
    out.forEach((id, q) => {
      const u = world.entities[id];
      if (!u || u.gone || u.inside !== b.id) return;
      const side = ((q % 5) - 2) * 0.45;
      let x = b.x + dx * t - dy * side, y = b.y + dy * t + dx * side;
      if (!Nav.okAt(x, y)) { const n = Nav.nearest(x, y, -1, 8); if (n) { x = n.x; y = n.y; } }
      u.inside = -1; u.state = 'idle'; u.x = u.px = x; u.y = u.py = y; u.anim = 'idle'; u.at = 0;
      u.dir = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
      units.push(u);
    });
    if (r && !b.dead) for (const u of units) Production.sendToRally(world, u, r);
    if (b.owner === 0 && units.length) Game.sfx('ungarrison', b);
    return units.length;
  },
  /* ---------- repairs ---------- */
  repairStep(world, b) {
    const def = CONFIG.buildings[b.type], C = CONFIG.construction, R = CONFIG.repair, pl = world.players[b.owner];
    const n = b.repairers;
    b.repairers = 0;
    if (b.hp >= b.maxHp) return;
    const rate = ((b.maxHp / def.buildSeconds) * R.speed * (n + C.teamwork - 1)) / C.teamwork;
    const gain = Math.min(b.maxHp - b.hp, rate * DT);
    if (!b.debt) b.debt = {};
    const cost = Build.cost(pl, b.type);
    for (const r in cost) {
      const need = (b.debt[r] || 0) + (cost[r] * R.costFactor * gain) / b.maxHp, whole = Math.floor(need);
      if (whole > pl.res[r]) { this.repairBlocked(world, b, r); return; }
    }
    for (const r in cost) {
      const need = (b.debt[r] || 0) + (cost[r] * R.costFactor * gain) / b.maxHp, whole = Math.floor(need);
      pl.res[r] -= whole; b.debt[r] = need - whole;
    }
    b.hp = Math.min(b.maxHp, b.hp + gain);
    if (b.hp >= b.maxHp) {
      b.hp = b.maxHp;
      if (b.owner === 0) { Game.sfx('built', b); UI.msg(`${def.name} repaired.`, 2000); }
      for (const u of world.units) if (u.alive && u.order && u.order.type === 'repair' && u.order.target === b.id) this.afterRepair(world, u);
    }
  },
  repairBlocked(world, b, res) {
    if (b.owner === 0) Game.notify(`Not enough ${res} to go on repairing the ${CONFIG.buildings[b.type].name}.`);
    for (const u of world.units) if (u.alive && u.order && u.order.type === 'repair' && u.order.target === b.id) { Orders.reset(u); Sim.idle(u); }
  },
  afterRepair(world, u) {
    const resume = u.order ? u.order.resume : null;
    Orders.reset(u);
    if (!(resume && Build.resume(world, u, resume))) Sim.idle(u);
  },
  /** A damaged building of yours: fire and smoke below half its hit points. */
  burning(b) { return !b.dead && b.progress >= 1 && b.type !== 'farm' && b.hp < b.maxHp * CONFIG.damage.fire; },
};

/* ---------- soldiers at work: fighting, marching, sheltering, repairing ---------- */
Object.assign(Sim, {
  doAttack(world, u) {
    const o = u.order, t = world.entities[o.target];
    if (!Combat.valid(world, u, t)) { this.attackDone(world, u); return; }
    const def = CONFIG.units[u.type];
    // a defensive soldier does not chase too far from where they were standing
    if (o.auto && o.home && u.stance === 'defensive' && Math.hypot(u.x - o.home.x, u.y - o.home.y) > CONFIG.combat.leash) { this.goBack(world, u, o.home); return; }
    // nor does a soldier standing about follow an enemy it picked by itself (say, a fast rider) right across the map
    if (o.auto && o.home && Math.hypot(u.x - o.home.x, u.y - o.home.y) > CONFIG.combat.chaseLeash) { this.goBack(world, u, o.home); return; }
    const reach = Combat.reach(u, t, world), d = Combat.dist(u, t);
    // catapults and trebuchets cannot hit what is right next to them: back off a little first
    if (def.minRange && d < def.minRange) {
      if (def.packSeconds && this.packStep(world, u, false)) return;
      if (u.state !== 'backoff') {
        if ((o.backed = (o.backed || 0) + 1) > 3) { this.attackDone(world, u); return; }
        this.backOff(world, u, t, def.minRange + 0.6);
      }
      const r = this.follow(world, u);
      if (r === 'done' || r === 'stuck') u.state = 'idle';
      return;
    }
    if (u.state === 'backoff') u.state = 'idle';
    if (def.packSeconds && this.packStep(world, u, d <= reach + (u.state === 'strike' ? 0.25 : 0))) return;
    const fx = t.kind === KIND.BUILDING ? clamp(u.x, t.i, t.i + t.w) : t.x, fy = t.kind === KIND.BUILDING ? clamp(u.y, t.j, t.j + t.h) : t.y;
    const inReach = d <= reach + (u.state === 'strike' ? 0.25 : 0);
    if (inReach) {
      if (u.state !== 'strike') { Paths.cancel(u); u.repaths = 0; }
      u.state = 'strike';
      this.face(u, fx, fy);
      if (u.cool <= 0) {
        this.setAnim(u, 'attack'); u.at = 0;
        u.cool = def.reload; u.strikeAt = def.range > 0 ? 0.42 : def.strikeAt || CONFIG.combat.strikeAt; u.striking = t.id;
      }
      if (u.striking === t.id && u.anim === 'attack' && u.at >= u.strikeAt) {
        u.striking = -1;
        const atk = Stats.attack(world, u);
        if (def.siege && def.range > 0) {
          const m = Stats.mods(world, u.owner), spread = (t.kind === KIND.BUILDING ? 0.45 : 0.85) * (m ? m.siegeAcc : 1);
          world.shots.fire(u, t, atk, def.shot, { z0: def.shot === 'boulder' ? 34 : 22, spread, seed: world.tick });
          Game.sfx('siegeFire', u);
        } else if (def.range > 0) {
          world.shots.fire(u, t, atk, def.shot || 'arrow', { z0: def.shot === 'javelin' ? 20 : def.cavalry ? 26 : 17 });
          Game.sfx(def.shot === 'javelin' ? 'throw' : 'bow', u);
        } else {
          this.damage(world, u, t, atk, 'melee');
          if (def.splash && world.ninja) Ninja.splash(world, u, t, atk);
          Game.sfx(u.type === 'batteringRam' ? 'ram' : t.kind === KIND.BUILDING ? 'hitWood' : u.type === 'militia' || u.type === 'swordsman' ? 'sword' : u.type === 'spearman' || u.type === 'pikeman' ? 'spear' : 'hit', u);
        }
      }
      if (u.anim === 'attack' && u.at > 0.62) this.setAnim(u, 'idle');
      return;
    }
    if (o.auto && u.stance === 'stand') { this.attackDone(world, u); return; }
    u.striking = -1;
    // close in: straight at it when the way is clear, else along a route
    const g = u.goal, moved = t.kind === KIND.UNIT && g && Math.hypot(g.x - t.x, g.y - t.y) > 0.9;
    if (u.state !== 'chase' || (!u.path && !u.waiting) || (moved && (u.retarget -= DT) <= 0)) {
      u.state = 'chase'; u.retarget = 0.5;
      if (t.kind === KIND.UNIT && d < 6 && Nav.los(u.x, u.y, t.x, t.y, u.radius)) {
        u.goal = { kind: 'pt', x: t.x, y: t.y }; u.path = [[u.x, u.y], [t.x, t.y]]; u.pi = 1;
        u.waiting = false; u.partial = false; u.navVer = Nav.ver; u.stuck = 0; u.bestD = 1e9;
      } else Paths.request(u, this.attackGoal(u, t, reach));
      return;
    }
    const r = this.follow(world, u, o.speed ? Math.min(1, o.speed / u.speed) : 1);
    if (r === 'done' || r === 'stuck') {
      if (u.unreachable || u.repaths >= CONFIG.path.repathLimit) { if (u.owner === 0 && !o.auto) Game.notify(u.naval ? 'The ship cannot sail close enough to that target.' : 'A soldier cannot reach that target.'); this.attackDone(world, u); return; }
      u.repaths++;
      Paths.request(u, this.attackGoal(u, t, reach));
    }
  },
  /** Trebuchets: set up (unpack) to shoot, pack up to move. Returns true while busy changing. */
  packStep(world, u, wantShoot) {
    const def = CONFIG.units[u.type];
    if (u.packed === undefined) u.packed = true;
    if (wantShoot !== u.packed) { u.packT = 0; return false; }   // already as needed
    if (u.packT === 0 || u.anim !== 'pack') { Paths.cancel(u); this.setAnim(u, 'pack'); Game.sfx('pack', u); }
    u.packT += DT;
    u.state = 'pack';
    if (u.packT >= def.packSeconds) { u.packed = !u.packed; u.packT = 0; this.setAnim(u, 'idle'); u.state = 'idle'; return false; }
    return true;
  },
  /** Steps away from a target that is too close to shoot. */
  backOff(world, u, t, want) {
    const dx = u.x - t.x, dy = u.y - t.y, d = Math.hypot(dx, dy) || 1, far = want + (t.kind === KIND.BUILDING ? Math.max(t.w, t.h) / 2 : 0);
    const n = Nav.nearest(t.x + (dx / d) * far, t.y + (dy / d) * far, -1, 4);
    u.state = 'backoff';
    if (n) Paths.request(u, { kind: 'pt', x: n.x, y: n.y }); else { u.path = null; u.waiting = false; }
  },
  attackGoal(u, t, reach) {
    if (t.kind === KIND.UNIT) return { kind: 'near', x: t.x, y: t.y, r: Math.max(0.5, reach - 0.25) };
    if (!Combat.isRanged(u)) return { kind: 'rect', i0: t.i, j0: t.j, w: t.w, h: t.h };
    return { kind: 'near', x: t.x, y: t.y, r: Math.max(0.8, reach + Math.min(t.w, t.h) / 2 - 0.3) };
  },
  /** The fight is over: go back to marching or patrolling, or back to where we stood, or wait. */
  attackDone(world, u) {
    const o = u.order;
    Paths.cancel(u); u.striking = -1; u.repaths = 0; u.state = 'idle';
    u.scanT = 0;
    if (o && o.resume) { u.order = o.resume; return; }
    if (o && o.auto && o.home && u.stance !== 'aggressive' && Math.hypot(u.x - o.home.x, u.y - o.home.y) > 1) { this.goBack(world, u, o.home); return; }
    u.order = null; this.idle(u);
  },
  goBack(world, u, home) {
    Paths.cancel(u);
    u.order = { type: 'move', x: home.x, y: home.y, back: true };
    u.state = 'move'; u.repaths = 0; u.striking = -1;
    Paths.request(u, { kind: 'pt', x: home.x, y: home.y });
  },
  /** Attack-move and patrol: march, and fight whatever turns up on the way. */
  doMarch(world, u) {
    const o = u.order, leg = o.type === 'patrol' ? o.leg : 1;
    const tx = o.type === 'patrol' ? (leg ? o.bx : o.ax) : o.x, ty = o.type === 'patrol' ? (leg ? o.by : o.ay) : o.y;
    if (!u.path && !u.waiting) {
      if (Math.hypot(u.x - tx, u.y - ty) < 0.45) { this.marchArrived(u); return; }
      Paths.request(u, { kind: 'pt', x: tx, y: ty });
      return;
    }
    const r = this.follow(world, u, o.speed ? Math.min(1, o.speed / u.speed) : 1);
    if (r === 'done' || r === 'stuck') {
      if (u.partial && r === 'done' && u.repaths < CONFIG.path.repathLimit) { u.repaths++; Paths.request(u, { kind: 'pt', x: tx, y: ty }); return; }
      Paths.cancel(u); u.repaths = 0;
      this.marchArrived(u);
    }
  },
  marchArrived(u) {
    const o = u.order;
    if (o.type === 'patrol') { o.leg = o.leg ? 0 : 1; u.path = null; return; }
    u.order = null; this.idle(u);
  },
  doGarrison(world, u) {
    const b = world.entities[u.order.target];
    if (!b || b.dead || b.kind !== KIND.BUILDING || b.owner !== u.owner || Combat.capacity(b) <= 0) { Orders.reset(u); this.idle(u); return; }
    const goal = () => ({ kind: 'rect', i0: b.i, j0: b.j, w: b.w, h: b.h });
    if (rectDist(u.x, u.y, b.i, b.j, b.w, b.h) <= u.radius + 0.6) {
      if (Combat.room(b) <= 0) {
        if (u.owner === 0) Game.notify(`The ${CONFIG.buildings[b.type].name} is full.`);
        Orders.reset(u); this.idle(u);
        return;
      }
      Combat.enter(world, u, b);
      return;
    }
    if (u.state !== 'toBuild' || (!u.path && !u.waiting)) { u.state = 'toBuild'; Paths.request(u, goal()); return; }
    const r = this.follow(world, u);
    if (r === 'done' || r === 'stuck') {
      if (rectDist(u.x, u.y, b.i, b.j, b.w, b.h) <= u.radius + 1.1) { Combat.enter(world, u, b); return; }
      if (u.repaths < CONFIG.path.repathLimit && !u.unreachable) { u.repaths++; Paths.request(u, goal()); return; }
      Orders.reset(u); this.idle(u);
    }
  },
  doRepair(world, u) {
    const b = world.entities[u.order.target];
    if (!b || b.dead || b.kind !== KIND.BUILDING || b.owner !== u.owner) { Combat.afterRepair(world, u); return; }
    if (b.progress < 1) { u.order = { type: 'build', target: b.id, resume: u.order.resume }; u.state = 'idle'; return; }
    if (b.hp >= b.maxHp) { Combat.afterRepair(world, u); return; }
    const C = CONFIG.construction, reach = C.reach + u.radius + (u.state === 'work' ? 0.5 : 0);
    const goal = () => ({ kind: 'rect', i0: b.i, j0: b.j, w: b.w, h: b.h });
    if (rectDist(u.x, u.y, b.i, b.j, b.w, b.h) <= reach) {
      if (u.state !== 'work') { u.state = 'work'; Paths.cancel(u); u.repaths = 0; }
      const before = u.anim === 'build' ? u.at - DT : -1;
      this.setAnim(u, 'build');
      this.face(u, clamp(u.x, b.i, b.i + b.w), clamp(u.y, b.j, b.j + b.h));
      this.workSound(u, 'build', before);
      b.repairers = (b.repairers || 0) + 1;
      return;
    }
    if (u.state !== 'toBuild' || (!u.path && !u.waiting)) { u.state = 'toBuild'; Paths.request(u, goal()); return; }
    const r = this.follow(world, u);
    if (r === 'done' || r === 'stuck') {
      if (rectDist(u.x, u.y, b.i, b.j, b.w, b.h) <= reach + 0.5) { u.state = 'work'; u.path = null; u.repaths = 0; return; }
      if (u.repaths < CONFIG.path.repathLimit && !u.unreachable) { u.repaths++; Paths.request(u, goal()); return; }
      if (u.owner === 0) Game.notify('A villager cannot reach that building.');
      Orders.reset(u); this.idle(u);
    }
  },
});

/* ---------- orders for soldiers ---------- */
Object.assign(Orders, {
  /** Everyone selected who can fight goes for the target; it is remembered as an order, not a whim. */
  attack(world, units, t) {
    const fighters = units.filter((u) => Combat.canAttack(u) && u.alive && (!t.naval || Combat.canHitShips(u)));
    for (const u of fighters) {
      this.reset(u);
      u.order = { type: 'attack', target: t.id, auto: false, resume: null, home: null };
      u.state = 'idle';
    }
    return fighters;
  },
  /** Attack-move: march to a point in formation, fighting anything met on the way. */
  amove(world, units, x, y) {
    const list = units.filter((u) => Combat.canAttack(u));
    if (!list.length) return 0;
    this.move(world, list, x, y);
    for (const u of list) if (u.order && u.order.type === 'move') u.order = { type: 'amove', x: u.order.x, y: u.order.y, speed: u.order.speed };
    return list.length;
  },
  /** Patrol: walk back and forth between here and the point, fighting anything that comes close. */
  patrol(world, units, x, y) {
    const list = units.filter((u) => Combat.canAttack(u));
    if (!list.length) return 0;
    const from = list.map((u) => [u.x, u.y]);
    this.move(world, list, x, y);
    list.forEach((u, q) => { if (u.order && u.order.type === 'move') u.order = { type: 'patrol', ax: from[q][0], ay: from[q][1], bx: u.order.x, by: u.order.y, leg: 1, speed: u.order.speed }; });
    return list.length;
  },
  garrison(world, units, b) {
    let n = 0;
    for (const u of units) {
      if (u.animal || !u.alive || u.naval) continue;
      this.reset(u);
      u.order = { type: 'garrison', target: b.id };
      n++;
    }
    return n;
  },
  repair(world, units, b) {
    const vills = units.filter((u) => u.type === 'villager' && u.alive);
    for (const u of vills) {
      const o = u.order, prev = o && (o.type === 'gather' || o.type === 'farm') ? o : o && (o.type === 'build' || o.type === 'repair') ? o.resume : null;
      this.reset(u);
      u.order = { type: 'repair', target: b.id, resume: prev };
    }
    return vills.length;
  },
  /** Formation places for a group of soldiers: fighters in front, archers behind them, facing the way they march. */
  formation(units, tx, ty, cx, cy, comp, kind) {
    const n = units.length, C = Nav.components();
    const rad = units.reduce((m, u) => Math.max(m, u.radius), 0);
    const sp = Math.max(CONFIG.timing.spacing, rad * 2.4) * (kind === 'spread' ? 2 : 1);
    let fx = tx - cx, fy = ty - cy;
    const fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;
    const rx = -fy, ry = fx;
    const rows = kind === 'box' ? Math.ceil(Math.sqrt(n)) : n <= 5 ? 1 : n <= 14 ? 2 : Math.ceil(n / 8);
    const cols = Math.ceil(n / rows), out = [];
    for (let row = 0; row < rows; row++) {
      const left = n - out.length, inRow = Math.min(cols, left);
      for (let c = 0; c < inRow; c++) {
        const col = c - (inRow - 1) / 2;
        let x = tx + rx * col * sp - fx * row * sp, y = ty + ry * col * sp - fy * row * sp;
        const k = Math.floor(y) * Nav.N + Math.floor(x);
        if (!Nav.okAt(x, y) || (comp >= 0 && C[k] !== comp)) { const q = Nav.nearest(x, y, comp, 3); if (q) { x = q.x; y = q.y; } else { x = tx; y = ty; } }
        out.push([x, y, row]);
      }
    }
    return out;
  },
});
