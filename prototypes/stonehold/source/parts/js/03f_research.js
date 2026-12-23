/* ============================ SIM · RESEARCH ============================ */
/* Ages and upgrades. Research waits in a building's queue like training does,
   is paid when queued and paid back if cancelled. Its effects are kept in each
   player's mods and read through Stats, so units and buildings never store them. */

const Stats = {
  mods(world, owner) { const p = world.players[owner]; return p ? p.mods : null; },
  fac(world, owner) { const p = world.players[owner]; return p && p.faction ? CONFIG.factions[p.faction] : null; },
  /** The groups a unit type belongs to for faction bonuses. */
  groupsOf(type) {
    const d = CONFIG.units[type], out = [];
    if (!d) return out;
    if (d.naval) out.push('ship');
    else if (d.cavalry) out.push('cavalry');
    else if (!d.siege && type !== 'villager' && type !== 'monk' && type !== 'king') {
      out.push(d.range > 0 ? 'footArcher' : 'infantry');
    }
    return out;
  },
  factionBonus(world, owner, type, key, base) {
    const f = this.fac(world, owner), tab = f && f[key];
    if (!tab) return base;
    let v = base;
    for (const g of this.groupsOf(type)) if (tab[g] !== undefined) v = key === 'hp' || key === 'speed' ? v * tab[g] : v + tab[g];
    return v;
  },
  /** Hit points and speed a new unit of this type gets for its owner. */
  unitHp(world, owner, type) {
    const d = CONFIG.units[type];
    return owner >= 0 && world.players[owner] ? Math.round(this.factionBonus(world, owner, type, 'hp', d.hp)) : d.hp;
  },
  unitSpeed(world, owner, type) {
    const d = CONFIG.units[type], m = owner >= 0 ? this.mods(world, owner) : null;
    const v = d.speed * (type === 'villager' && m ? m.vSpeed : 1);
    return owner >= 0 && world.players[owner] ? this.factionBonus(world, owner, type, 'speed', v) : v;
  },
  isRanged(def) { return !!def && def.range > 0 && !def.siege; },
  /** Attack after Blacksmith upgrades. Villagers and siege are not upgraded; arrows from buildings are. */
  attack(world, e) {
    const m = this.mods(world, e.owner);
    if (e.kind === KIND.BUILDING) { const d = CONFIG.buildings[e.type]; return (d.attack || 0) + (m ? m.ranged : 0); }
    const d = CONFIG.units[e.type];
    if (!d) return 0;
    if (!m || e.type === 'villager' || d.siege || !d.attack) return d.attack;
    if (d.naval) return this.factionBonus(world, e.owner, e.type, 'attack', d.attack);
    return d.attack + (this.isRanged(d) ? m.ranged : m.melee);
  },
  /** Armour after upgrades: soldiers from the Blacksmith, buildings from Masonry. */
  armor(world, e, kind) {
    const animal = e.kind === KIND.UNIT && e.animal;
    const d = e.kind === KIND.BUILDING ? CONFIG.buildings[e.type] : animal ? CONFIG.animals[e.type] : CONFIG.units[e.type];
    const base = d && d.armor ? d.armor[kind] || 0 : 0;
    const m = e.owner >= 0 ? this.mods(world, e.owner) : null;
    if (!m) return base;
    if (e.kind === KIND.BUILDING) return base + m.bArmor;
    if (!animal && isMilitaryType(e.type) && !d.siege && !d.naval) return base + m.armor[kind === 'melee' ? 0 : 1];
    return base;
  },
  /** Reach in tiles: towers get Arrow Slits, catapults and trebuchets Siege Engineering. */
  range(world, e) {
    const m = this.mods(world, e.owner);
    if (e.kind === KIND.BUILDING) return (CONFIG.buildings[e.type].range || 0) + (m ? m.towerRange : 0);
    const d = CONFIG.units[e.type];
    const r = (d.range || 0) + (m && d.siege && d.range ? m.siegeRange : 0);
    return d.range ? this.factionBonus(world, e.owner, e.type, 'range', r) : r;
  },
  carry(world, owner) { const m = this.mods(world, owner); return CONFIG.units.villager.carry + (m ? m.carry : 0); },
  rate(world, owner, key) {
    const base = CONFIG.gather.rates[key], m = this.mods(world, owner);
    if (!m) return base;
    const res = key === 'chop' ? 'wood' : key === 'gold' ? 'gold' : key === 'stone' ? 'stone' : key === 'farm' ? 'farm' : '';
    const f = this.fac(world, owner), fx = f && f.gather && f.gather[key] ? f.gather[key] : 1;
    return base * (res ? m.gather[res] : 1) * fx;
  },
  farmFood(world, owner) { const m = this.mods(world, owner); return CONFIG.buildings.farm.food + (m ? m.farmFood : 0); },
  /** Hit points a finished building of this type has for this player. */
  buildingHp(world, owner, type) {
    const d = CONFIG.buildings[type], m = this.mods(world, owner);
    if (!m) return d.hp;
    const wallish = d.wall || d.gate || type === 'watchTower';
    return Math.round(d.hp * m.bHp * (wallish ? m.wallHp : 1));
  },
};

const Research = {
  def(id) { return CONFIG.research[id]; },
  has(pl, id) { return !!pl.done[id]; },
  /** Buildings of the age you are in that count towards the next age (different kinds, finished). */
  ageBuildings(world, owner) {
    const pl = world.players[owner], kinds = new Set();
    for (const b of world.buildings) {
      if (b.dead || b.owner !== owner || b.progress < 1) continue;
      const d = CONFIG.buildings[b.type];
      if (d.age === pl.age && d.ageCounts !== false) kinds.add(d.name);
    }
    return [...kinds];
  },
  /** Why this research cannot be queued now ('' if it can, apart from its cost). */
  why(world, owner, id) {
    const r = this.def(id), pl = world.players[owner];
    if (!r) return 'Unknown research.';
    if (pl.done[id]) return 'Already done.';
    if (pl.researching[id] !== undefined) return 'Already being researched.';
    if (r.age > pl.age) return `Needs the ${CONFIG.ages[r.age - 1].name}.`;
    if (r.needs && !pl.done[r.needs]) return `Research ${this.def(r.needs).name} first.`;
    if (r.ageUp) {
      if (r.ageUp !== pl.age + 1) return 'Not the next age.';
      const have = this.ageBuildings(world, owner), need = CONFIG.ageAdvanceNeedsBuildings;
      if (have.length < need) {
        const opts = Object.values(CONFIG.buildings).filter((d) => d.age === pl.age && d.ageCounts !== false && !d.hidden && CONFIG.buildMenu.some((t) => CONFIG.buildings[t] === d)).map((d) => d.name);
        return `Needs ${need} different finished buildings of the ${CONFIG.ages[pl.age - 1].name} (you have ${have.length}${have.length ? `: ${have.join(', ')}` : ''}). Choose from: ${opts.join(', ')}.`;
      }
    }
    return '';
  },
  /** The research a building can offer now: not done, and not more than one age ahead. */
  list(world, b) {
    const pl = world.players[b.owner], out = [];
    for (const [id, r] of Object.entries(CONFIG.research)) {
      if (r.at !== b.type || pl.done[id]) continue;
      if (r.ageUp && r.ageUp !== pl.age + 1) continue;
      if (r.needs && !pl.done[r.needs] && pl.researching[r.needs] === undefined) continue;
      if (r.age > pl.age + 1) continue;
      if (!r.ageUp && r.age > pl.age) continue;
      out.push(id);
    }
    return out;
  },
  /** Units this building trains for its owner now: promoted types replace the old ones; later-age units wait. */
  trains(world, b) {
    const pl = world.players[b.owner], def = CONFIG.buildings[b.type];
    let list = def.trains || [];
    // the Castle trains the owner's own elite soldier first
    if (def.trainsElite && pl.faction && CONFIG.factions[pl.faction]) list = [CONFIG.factions[pl.faction].elite].concat(list);
    const out = [];
    for (const t of list) {
      const u = pl.promoted[t] || t, d = CONFIG.units[u];
      if ((d.age && d.age > pl.age) || out.includes(u)) continue;
      out.push(u);
    }
    return out;
  },
  enqueue(world, b, id) {
    const pl = world.players[b.owner], r = this.def(id);
    if (b.dead || b.progress < 1) return 'The building is not finished yet.';
    if (!r || r.at !== b.type) return 'This building cannot research that.';
    const why = this.why(world, b.owner, id);
    if (why) return why;
    if (b.queue.length >= CONFIG.production.queueMax) return `The queue is full: ${CONFIG.production.queueMax} at most.`;
    const miss = Build.missing(pl, r.cost);
    if (miss) return `Not enough ${Object.entries(miss).map(([k, v]) => `${k} (${v} more needed)`).join(' or ')}.`;
    Build.pay(pl, r.cost);
    pl.researching[id] = b.id;
    b.queue.push(id);
    if (r.ageUp && world === Fog.w) ArtPrep.age(world, b.owner, r.ageUp);
    return '';
  },
  /** The research finished: apply it, and tell the player. */
  complete(world, owner, id) {
    const pl = world.players[owner], r = this.def(id), m = pl.mods;
    delete pl.researching[id];
    pl.done[id] = true;
    if (r.vSpeed) { m.vSpeed += r.vSpeed; for (const u of world.units) if (u.owner === owner && u.type === 'villager') u.speed = Stats.unitSpeed(world, owner, 'villager'); }
    if (r.carry) m.carry += r.carry;
    if (r.gather) for (const k in r.gather) m.gather[k] += r.gather[k];
    if (r.farmFood) {
      m.farmFood += r.farmFood;
      for (const f of world.buildings) if (f.owner === owner && f.type === 'farm' && !f.dead) { f.maxAmount += r.farmFood; if (!f.dry && f.progress >= 1) f.amount += r.farmFood; }
    }
    if (r.melee) m.melee += r.melee;
    if (r.ranged) m.ranged += r.ranged;
    if (r.armor) { m.armor[0] += r.armor[0]; m.armor[1] += r.armor[1]; }
    if (r.towerRange) m.towerRange += r.towerRange;
    if (r.siegeAcc) m.siegeAcc *= r.siegeAcc;
    if (r.siegeRange) m.siegeRange += r.siegeRange;
    if (r.bArmor) m.bArmor += r.bArmor;
    if (r.bHp || r.wallHp) {
      if (r.bHp) m.bHp += r.bHp;
      if (r.wallHp) m.wallHp += r.wallHp;
      this.rescaleBuildings(world, owner);
    }
    if (r.promote) for (const from in r.promote) this.promote(world, owner, from, r.promote[from]);
    if (r.ageUp) {
      pl.age = r.ageUp;
      Game.ageUp(owner);
    } else if (owner === 0) {
      UI.msg(`${r.name} researched. ${r.desc}`, 3600);
      Sound.play('researched');
    }
  },
  /** Buildings keep their share of damage when their maximum hit points go up. */
  rescaleBuildings(world, owner) {
    for (const b of world.buildings) {
      if (b.dead || b.owner !== owner) continue;
      const max = Stats.buildingHp(world, owner, b.type);
      if (max === b.maxHp) continue;
      const f = b.hp / b.maxHp;
      b.maxHp = max; b.hp = Math.max(1, f * max);
    }
  },
  /** Every unit of the old type becomes the new type, keeping its share of health. */
  promote(world, owner, from, to) {
    const pl = world.players[owner], d = CONFIG.units[to];
    pl.promoted[from] = to;
    for (const b of world.buildings) if (b.owner === owner && !b.dead) b.queue = b.queue.map((t) => (t === from ? to : t));
    for (const u of world.units) {
      if (u.owner !== owner || u.type !== from || !u.alive) continue;
      const f = u.hp / u.maxHp;
      const hp = Stats.unitHp(world, owner, to);
      u.type = to; u.maxHp = hp; u.hp = Math.max(1, f * hp); u.speed = Stats.unitSpeed(world, owner, to); u.radius = d.radius || u.radius;
    }
  },
  /** For the save file and for cancelling: take one research out of a queue and give its cost back. */
  cancel(world, b, id) {
    const pl = world.players[b.owner];
    delete pl.researching[id];
    Build.refund(pl, this.def(id).cost);
  },
};
