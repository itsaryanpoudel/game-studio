/* ============================== NINJA QUEST · LEVELS, COINS AND THE TEAM ============================== */
/* The team grows stronger together: every monster, lair and quest gives experience, and
   each level brings more health, harder blows and more Ki. Coins buy healing tea and better
   swords and armour in any village. Up to two partner ninjas run with you, fight on their own
   and use their own art; tap a partner's face to take control of them. */

/** Each ninja's own art (used by them as a partner, and learned when they join) and their build. */
const QROSTER = [
  { art: 'fallingStar', perk: 'fierce' },   // Ren
  { art: 'swampPit', perk: 'tough' },       // Daichi
  { art: 'waterDragon', perk: 'balanced' }, // Kaito
  { art: 'galeSphere', perk: 'swift' },     // Sora
  { art: 'explodingTags', perk: 'balanced' }, // Jiro
  { art: 'shadowBind', perk: 'swift' },     // Haru
  { art: 'thunderPalm', perk: 'fierce' },   // Tetsu
  { art: 'mindLift', perk: 'balanced' },    // Riku
  { art: 'blazingSun', perk: 'tough' },     // Goro
  { art: 'icePrison', perk: 'balanced' },   // Kenta
  { art: 'bladeStorm', perk: 'fierce' },    // Aiko
  { art: 'windBlades', perk: 'swift' },     // Yuki
  { art: 'chainLightning', perk: 'fierce' }, // Kaede
  { art: 'healingLotus', perk: 'balanced' }, // Mei
  { art: 'dreamMist', perk: 'swift' },      // Emi
  { art: 'summonHawk', perk: 'balanced' },  // Hana
  { art: 'shurikenFan', perk: 'swift' },    // Suzu
  { art: 'scarecrow', perk: 'tough' },      // Nami
  { art: 'guardianDome', perk: 'tough' },   // Akane
  { art: 'shadowStep', perk: 'fierce' },    // Chiyo
];
const QPERK = {
  balanced: { name: 'Balanced', hp: 1, dmg: 1, spd: 1, say: 'Good at everything' },
  tough: { name: 'Tough', hp: 1.2, dmg: 0.92, spd: 1, say: 'More health' },
  fierce: { name: 'Fierce', hp: 0.9, dmg: 1.15, spd: 1, say: 'Harder blows' },
  swift: { name: 'Swift', hp: 0.95, dmg: 1, spd: 1.12, say: 'Runs faster' },
};
const QLEVEL = {
  cap: 30,
  need: (L) => Math.round(80 * Math.pow(L, 1.65)),     // experience from this level to the next
  hp: (L) => 1 + 0.08 * (L - 1), dmg: (L) => 1 + 0.07 * (L - 1), ki: (L) => 100 + 2 * (L - 1),
};
const QSHOP = { tea: 30, teaMax: 3, sword: [150, 400, 900, 1800, 3500], armour: [150, 400, 900, 1800, 3500], swordStep: 0.12, armourStep: 0.08,
  swordNames: ['Plain blade', 'Tempered blade', 'Folded steel', 'Moonlit edge', 'Dragonbone sword', 'Heaven-cutter'],
  armourNames: ['Cloth wraps', 'Padded jacket', 'Leather plates', 'Chain under-shirt', 'Lacquered armour', 'Spirit-woven armour'] };
const QXP = { slime: 5, bigSlime: 14, wolf: 8, alphaWolf: 20, golem: 70, ancientGolem: 160 };
const QCOIN = { slime: 1, bigSlime: 4, wolf: 2, alphaWolf: 5, golem: 25, ancientGolem: 60 };

const Party = {
  /* ---------------------------------------------------------------- a new journey */
  init(world) {
    const W = world.quest, N = world.ninja, hero = Ninja.hero(world);
    Object.assign(W, { lvl: 1, xp: 0, coins: 0, tea: 1, sword: 0, armour: 0, unlocked: [N.look], team: [], teaT: 0 });
    hero.look = N.look; hero.party = true;
    N.party = [];
    this.refresh(world);
  },
  perk(look) { return QPERK[(QROSTER[look] || QROSTER[0]).perk]; },
  /** Health, speed and toughness for everyone in the team after a level, a new sword or new armour. */
  refresh(world) {
    const W = world.quest, base = QCFG.heroHp[world.setup.difficulty] || QCFG.heroHp.normal;
    CONFIG.ninja.kiMax = QLEVEL.ki(W.lvl);
    for (const u of this.members(world, true)) {
      const P = this.perk(u.look), max = Math.round(base * QLEVEL.hp(W.lvl) * P.hp), f = u.maxHp ? u.hp / u.maxHp : 1;
      u.maxHp = max; u.hp = u.down > 0 ? 0 : Math.max(1, Math.round(max * f));
      u.spd = P.spd; u.dmgTaken = 1 - QSHOP.armourStep * W.armour;
    }
  },
  /** How hard a member of the team hits (on top of the arts' own power). */
  dmgMul(world, u) {
    const W = world.quest, N = world.ninja;
    const P = this.perk(u && u.look !== undefined ? u.look : N.look);
    return QLEVEL.dmg(W.lvl) * (1 + QSHOP.swordStep * W.sword) * P.dmg * (u && u.id !== N.hero && u.party ? 0.8 : 1);
  },
  /** The leader and the partners (standing or down). */
  members(world, all) {
    const N = world.ninja, out = [], h = Ninja.hero(world);
    if (h) out.push(h);
    for (const id of N.party || []) { const u = world.entities[id]; if (u && (all || (u.alive && u.down <= 0))) out.push(u); }
    return all ? out : out.filter((u) => u.alive && u.down <= 0);
  },
  partners(world) { return (world.ninja.party || []).map((id) => world.entities[id]).filter(Boolean); },

  /* ---------------------------------------------------------------- experience and coins */
  gainXp(world, n, at) {
    const W = world.quest;
    if (W.lvl >= QLEVEL.cap || n <= 0) return;
    W.xp += Math.round(n);
    if (at) world.ninja.nums.push({ x: at.x, y: at.y, v: `+${Math.round(n)} XP`, t: 0, xp: true, seed: Math.random() });
    let up = false;
    while (W.lvl < QLEVEL.cap && W.xp >= QLEVEL.need(W.lvl)) { W.xp -= QLEVEL.need(W.lvl); W.lvl++; up = true; }
    if (W.lvl >= QLEVEL.cap) W.xp = 0;
    if (up) this.levelUp(world);
  },
  levelUp(world) {
    const W = world.quest, N = world.ninja;
    this.refresh(world);
    for (const u of this.members(world)) { u.hp = u.maxHp; N.fx.push({ kind: 'flare', x: u.x, y: u.y, t: 0, life: 0.9, r: 2.2, color: '#ffe08a' }); }
    N.ki = CONFIG.ninja.kiMax;
    Sound.play('fanfare');
    if (typeof NinjaUI !== 'undefined') NinjaUI.banner(`Level ${W.lvl}!`, `More health, harder blows, ${CONFIG.ninja.kiMax} Ki`);
  },
  coins(world, n, at) {
    const W = world.quest;
    n = Math.round(n); if (n <= 0) return;
    W.coins += n;
    if (at) world.ninja.nums.push({ x: at.x, y: at.y, v: `+${n}`, t: 0, coin: true, seed: Math.random() });
  },
  /** A monster has been beaten: experience and a few coins for the team. */
  onKill(world, u) {
    const def = CONFIG.units[u.type];
    if (!def || !def.monster || u.owner !== 1) return;
    const k = 1 + 0.6 * ((u.qlvl || 1) - 1);
    this.gainXp(world, (QXP[u.type] || 6) * k * (u.warden ? 6 : 1));
    this.coins(world, (QCOIN[u.type] || 1) * (0.6 + 0.4 * (u.qlvl || 1)) * (u.warden ? 10 : 1), u);
  },

  /* ---------------------------------------------------------------- the village shop */
  buy(world, what) {
    const W = world.quest;
    if (W.village < 0) return 'Shops are only in villages.';
    let cost = 0;
    if (what === 'tea') { if (W.tea >= (W.teaCap || QSHOP.teaMax)) return 'Your tea pouch is full.'; cost = QSHOP.tea; }
    else if (what === 'sword') { if (W.sword >= QSHOP.sword.length) return 'You have the finest sword already.'; cost = QSHOP.sword[W.sword]; }
    else if (what === 'armour') { if (W.armour >= QSHOP.armour.length) return 'You have the finest armour already.'; cost = QSHOP.armour[W.armour]; }
    else return 'Nothing to buy.';
    if (W.coins < cost) return `You need ${cost - W.coins} more coins.`;
    W.coins -= cost;
    if (what === 'tea') W.tea++; else if (what === 'sword') W.sword++; else W.armour++;
    this.refresh(world);
    Sound.play('select');
    Quest.save(world);
    return true;
  },
  /** Drinking healing tea: half the leader's health back, and some for the partners. */
  drink(world) {
    const W = world.quest, N = world.ninja, h = Ninja.hero(world);
    if (!h || h.down > 0) return 'You can\u2019t drink tea while you are down.';
    if (W.tea <= 0) return 'No tea left. Buy more in a village.';
    if (world.tick < (W.teaT || 0)) return 'Wait a moment.';
    W.tea--; W.teaT = world.tick + Math.round(1.5 * TPS);
    h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.5);
    for (const p of this.partners(world)) if (p.alive && p.down <= 0) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3);
    N.fx.push({ kind: 'flare', x: h.x, y: h.y, t: 0, life: 0.7, r: 1.6, color: '#9fe88a' });
    Sound.play('heal');
    return true;
  },

  /* ---------------------------------------------------------------- who runs with you */
  /** Brings these ninjas along as partners (and sends the others home). */
  setTeam(world, looks) {
    const N = world.ninja, W = world.quest, lead = Ninja.hero(world);
    looks = looks.filter((l, q) => l !== lead.look && W.unlocked.includes(l) && looks.indexOf(l) === q).slice(0, 2);
    for (const id of N.party.slice()) {
      const u = world.entities[id];
      if (!u || !looks.includes(u.look)) { if (u) { N.fx.push({ kind: 'smoke', x: u.x, y: u.y, t: 0, life: 0.6, r: 1 }); Quest.vanish(world, u); } N.party.splice(N.party.indexOf(id), 1); }
    }
    for (const look of looks) if (!this.partners(world).some((u) => u.look === look)) this.addMember(world, look);
    W.team = this.partners(world).map((u) => u.look);
    this.refresh(world);
  },
  addMember(world, look) {
    const N = world.ninja, lead = Ninja.hero(world);
    const p = Ninja.spotNear(lead.x - 1.2, lead.y - 1.2, 6) || { x: lead.x, y: lead.y };
    const u = world.addUnit('ninja', 0, p.x, p.y, { d3: 'ninja', variant: look ? `L${look}` : '', dir: 1, ang: Math.PI / 4, act: null, combo: 0, comboT: 0, runPh: 0, down: 0, safe: 1, party: true, look, sigCd: 3, stuckT: 0 });
    u.stance = 'passive';
    u.hp = u.maxHp = 100;
    N.party.push(u.id);
    N.fx.push({ kind: 'smoke', x: p.x, y: p.y, t: 0, life: 0.6, r: 1 });
    return u;
  },
  /** Take control of a partner: they become the leader, and the leader runs alongside. */
  swap(world, id) {
    const N = world.ninja, k = N.party.indexOf(id), u = world.entities[id], old = Ninja.hero(world);
    if (k < 0 || !u || !u.alive || u.down > 0 || !old) return false;
    N.party[k] = old.id; N.hero = id;
    N.look = u.look; N.base = u.variant; N.name = N3.LOOKS[u.look].name;
    const I = Ninja.input; I.taps = 0; I.cast = -1; I.strike = false;
    old.sigCd = Math.max(old.sigCd || 0, 2);
    world.quest.team = this.partners(world).map((p) => p.look);
    if (typeof NinjaUI !== 'undefined') NinjaUI.swapped(world);
    Sound.play('select');
    return true;
  },
  /** The leader has fallen: a partner who is still standing takes over. */
  takeOver(world, fallen) {
    const next = this.partners(world).find((p) => p.alive && p.down <= 0);
    if (!next) return false;
    this.swap(world, next.id);
    fallen.down = fallen.downMax = 12;
    UI.msg(`${N3.LOOKS[fallen.look].name} is down! ${N3.LOOKS[next.look].name} takes over.`, 3200);
    return true;
  },
  /** A partner falls: out of the fight for a while, then back beside the leader. */
  down(world, u) {
    u.hp = 0; u.down = u.downMax = 12; u.dead = true; u.state = 'down'; u.act = null;
    u.order = null; u.path = null; u.anim = 'death'; u.at = 0; u.vx = u.vy = 0;
    Sound.play('dieSoldier');
    if (typeof NinjaUI !== 'undefined') NinjaUI.tip(`${N3.LOOKS[u.look].name} is down, and will be back in 12 seconds.`, 2600);
  },
  rise(world, u, at, full) {
    const lead = Ninja.hero(world), c = at || lead;
    const p = Ninja.spotNear(c.x - 1, c.y - 1, 8) || { x: c.x, y: c.y };
    Object.assign(u, { x: p.x, y: p.y, px: p.x, py: p.y, dead: false, state: 'idle', hp: Math.round(u.maxHp * (full ? 1 : 0.5)), down: 0, safe: 2.5, act: null, anim: 'idle', at: 0 });
    world.ninja.fx.push({ kind: 'smoke', x: p.x, y: p.y, t: 0, life: 0.6, r: 1 });
  },

  /* ---------------------------------------------------------------- a partner's own mind */
  think(world, u) {
    const N = world.ninja, C = CONFIG.ninja, lead = Ninja.hero(world);
    if (u.npc) { this.idle(world, u, lead); return true; }
    if (u.safe > 0) u.safe -= DT;
    if (u.comboT > 0) u.comboT -= DT;
    if (u.flinch > 0) u.flinch -= DT;
    for (const k of ['colossus', 'sub', 'hidden']) if (u[k] > 0) u[k] = Math.max(0, u[k] - DT);
    u.sigCd = (u.sigCd || 0) - DT;
    if (u.down > 0) {
      u.vx = u.vy = 0; u.down -= DT;
      if (u.down <= 0) { if (lead && lead.down <= 0) this.rise(world, u); else u.down = 0.5; }
      return true;
    }
    if (world.tick - (u.hurtAt ?? -1e9) > 5 * TPS && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.03 * DT * (Ninja.hero(world)?.regenK ?? 1));
    if (u.act) Ninja.actStep(world, u);
    const a = u.act;
    if (a && a.lock) { u.dir = ((Math.round(u.ang / (Math.PI / 4)) % 8) + 8) % 8; return true; }
    if (!lead || lead.down > 0) { if (!a) Sim.setAnim(u, 'idle'); return true; }
    const dl = Math.hypot(lead.x - u.x, lead.y - u.y);
    // left far behind (or stuck behind trees): a puff of smoke and back by the leader
    if (dl > 24 || (u.stuckT || 0) > 2.5) { u.stuckT = 0; this.rise(world, u, lead, true); u.hp = Math.max(u.hp, 1); return true; }
    let foe = null;
    if (dl < 12) {
      const f = Ninja.nearestFoe(world, u, 7);
      if (f && Math.hypot(f.x - lead.x, f.y - lead.y) < 11) foe = f;
    }
    if (foe) {
      const d = Math.hypot(foe.x - u.x, foe.y - u.y) - foe.radius - u.radius;
      const sig = (QROSTER[u.look] || QROSTER[0]).art, def = NinjaSkills.byId[sig];
      if (u.sigCd <= 0 && !a && def) {
        let crowd = 0; Sim.near(world, foe.x, foe.y, 3, (v) => { if (v.owner === 1 && v.alive && !v.animal) crowd++; });
        const range = def.need || 5, heal = sig === 'healingLotus';
        if (d < range && (heal ? u.hp < u.maxHp * 0.6 || (lead.hp < lead.maxHp * 0.5 && dl < 3) : crowd >= 2 || CONFIG.units[foe.type].boss || foe.warden)) {
          u.ang = Math.atan2(foe.y - u.y, foe.x - u.x);
          this.cast(world, u, sig);
          u.sigCd = def.cd * 1.5 + 4;
          return true;
        }
      }
      if (d <= 1.3) { u.ang = Math.atan2(foe.y - u.y, foe.x - u.x); if (Ninja.canStrike(u)) this.strike(world, u, foe); }
      else this.move(world, u, foe.x, foe.y, 1, a);
      u.stuckT = 0;
    } else {
      // keep to one side behind the leader
      const side = N.party.indexOf(u.id) === 0 ? 1 : -1, ba = (lead.ang ?? Math.PI / 4) + Math.PI + side * 0.8;
      const tx = lead.x + Math.cos(ba) * 1.8, ty = lead.y + Math.sin(ba) * 1.8, ds = Math.hypot(tx - u.x, ty - u.y);
      if (ds > 0.5) {
        this.move(world, u, tx, ty, clamp(ds / 2, 0.35, 1.18), a);
        // no closer than a moment ago while far off: stuck
        if (dl > 5 && dl >= (u.lastDl ?? 1e9) - 0.02) u.stuckT = (u.stuckT || 0) + DT; else u.stuckT = Math.max(0, (u.stuckT || 0) - DT);
      } else { u.stuckT = 0; if (!a) { Sim.setAnim(u, 'idle'); u.ang = lead.ang ?? u.ang; } }
    }
    u.lastDl = dl;
    u.dir = ((Math.round(u.ang / (Math.PI / 4)) % 8) + 8) % 8;
    return true;
  },
  move(world, u, tx, ty, f, a) {
    const dx = tx - u.x, dy = ty - u.y, l = Math.hypot(dx, dy) || 1;
    const k = CONFIG.ninja.heroSpeed * f * (u.spd || 1) * (a ? a.move ?? 0.25 : 1) * (u.haste > 0 ? 1.35 : 1) * DT;
    u.vx += (dx / l) * k; u.vy += (dy / l) * k;
    if (!a) { u.ang = Math.atan2(dy, dx); Sim.setAnim(u, 'run'); }
    u.runPh = (u.runPh + k / 2.2) % 1;
  },
  /** People in the villages who are waiting to join (and the old teacher) stand and watch you. */
  idle(world, u, lead) {
    u.vx = u.vy = 0;
    if (lead && Math.hypot(lead.x - u.x, lead.y - u.y) < 6) u.ang = Math.atan2(lead.y - u.y, lead.x - u.x);
    Sim.setAnim(u, 'idle');
    u.dir = ((Math.round(u.ang / (Math.PI / 4)) % 8) + 8) % 8;
  },
  strike(world, u, foe) {
    const C = CONFIG.ninja, n = u.comboT > 0 || (u.act && u.act.kind === 'strike') ? (u.combo + 1) % 3 : 0, def = C.combo[n];
    const d = Math.hypot(foe.x - u.x, foe.y - u.y) - foe.radius - u.radius;
    const lunge = d > def.reach * 0.55 ? Math.min(1.1, d - def.reach * 0.45) : 0;
    u.act = { kind: 'strike', n, t: 0, dur: def.dur * 1.15, hit: false, lunge: lunge + (n === 2 ? 0.35 : 0.1), move: 0.2, anim: def.anim };
    u.combo = n;
    Sim.setAnim(u, def.anim); u.at = 0;
    Game.sfx('swish', u);
  },
  /** A partner uses their own art (it costs them no Ki). */
  cast(world, u, id) {
    const def = NinjaSkills.byId[id]; if (!def) return;
    const a = { kind: 'cast', id, t: 0, dur: def.dur, at: def.at, fired: false, lock: def.lock !== false, move: def.move ?? 0, anim: def.anim || 'cast' };
    u.act = a;
    Sim.setAnim(u, a.anim); u.at = 0;
    if (def.start) def.start(world, u, a);
    if (def.at === 0 && def.fire) { a.fired = true; def.fire(world, u, a); }
    const call = ART_CALLS[id], N = world.ninja;
    if (call && world === Fog.w) {
      N.say = { k: call[0], r: call[2], at: performance.now(), seed: (Math.random() * 1000) | 0, u: u.id };
    }
  },
  /** Every tick: partners rest in villages too. */
  step(world) {
    const W = world.quest;
    if (W.village < 0) return;
    const h = Ninja.hero(world);
    if (!h || Quest.foesNear(world, h, 9)) return;
    const k = h.regenK === 0 ? 0 : 1;      // nobody heals while the team starves (survival)
    for (const p of this.partners(world)) if (p.alive && p.down <= 0) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.08 * DT * k);
  },
};

/* ---------------------------------------------------------------- hooks */
{
  const hm = Ninja.heroMul, ns = Ninja.setup;
  Ninja.heroMul = function (u) { const w = Game.world, b = hm.call(this, u); return w && w.quest && w.quest.lvl ? b * Party.dmgMul(w, u) : b; };
  Ninja.setup = function (world) { CONFIG.ninja.kiMax = 100; return ns.call(this, world); };
}
