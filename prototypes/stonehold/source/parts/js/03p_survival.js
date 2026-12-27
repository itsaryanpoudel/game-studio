/* ============================== NINJA QUEST · REAL SURVIVAL ============================== */
/* Phase 1, the body: the ninja must eat, drink, sleep and keep warm, runs at a normal pace
   with a sprint that tires him, and has one life: partners take over when he falls, every
   death is for good, and when the whole team is gone the journey ends and its save is
   deleted. A day lasts about twelve minutes. Ninja Survival (the waves) is untouched.
   The full plan is design/gdd/stonehold-survival.md in the game-studio repository. */

const SCFG = {
  clock: { dayLen: 720, dawn: 60, dusk: 540, night: 600, startAt: 90 },
  heroSpeed: 3.1, sprint: 1.6,
  // seconds (of game time) for a full bar to empty
  empty: { hunger: 720, thirst: 432, sleep: 1080 },
  stamina: { use: 8, back: 10 },          // seconds of sprint from full, seconds to refill
  sleepFill: 180,                          // seconds asleep to go from empty to rested
  sleepSpeed: 8,                           // time runs this many times faster while asleep
  drink: 35,
  // what starving, thirst and cold take from health, as a share of full health a second
  starve: 1 / 240, parched: 1 / 140, freeze: 1 / 170,
  // warmth gained (or lost) a second, by land, day and night: Green Valley, Misty Swamp, Red Canyon, Snowy Peaks, Shadow Lands
  warm: { day: [0.3, 0, 0.5, -0.33, -0.05], night: [-0.17, -0.25, -0.2, -0.8, -0.3], home: 3 },
  food: {
    riceBall: { name: 'Rice ball', hunger: 35, cost: 8, say: 'Plain and filling.' },
    driedFish: { name: 'Dried fish', hunger: 25, thirst: -6, cost: 12, say: 'Salty: you will want water after.' },
    plum: { name: 'Pickled plum', hunger: 8, morale: 8, cost: 6, say: 'Sour, but it lifts the spirit.' },
  },
  startBag: { riceBall: 3, driedFish: 1 },
};
const SOLD = { clock: { dayLen: QCFG.dayLen, dawn: QCFG.dawn, dusk: QCFG.dusk, night: QCFG.night, startAt: QCFG.startAt }, heroSpeed: CONFIG.ninja.heroSpeed };

/** How hard survival is, chosen apart from the monsters and changeable at any time in the Bag:
   how fast the bars fall, what hunger, thirst and cold take from health, how fast you lose warmth,
   the size of the green in timing games, how sharp animals' senses are, and how strong a cure must be. */
const SDIFF = {
  gentle: { name: 'Gentle', drain: 0.7, harm: 0.6, cold: 0.7, mini: 1.15, sense: 0.9, cure: 0.88, say: 'Bars fall slowly, hunger and cold hurt less, timing games are wider, animals are easier to reach and cures need less.' },
  normal: { name: 'Normal', drain: 1, harm: 1, cold: 1, mini: 1, sense: 1, cure: 1, say: 'The journey as it is meant to be.' },
  harsh: { name: 'Harsh', drain: 1.25, harm: 1.3, cold: 1.2, mini: 0.88, sense: 1.1, cure: 1.18, say: 'Bars fall fast, hunger and cold hurt more, timing games are tighter, animals are warier and cures must be full strength.' },
};

const Survival = {
  /** The survival difficulty in play: chosen in the Bag, else it follows the journey's difficulty. */
  diffKey(world) { const S = this.S(world); return (S && SDIFF[S.diff] && S.diff) || ({ easy: 'gentle', hard: 'harsh' }[world && world.setup && world.setup.difficulty] || 'normal'); },
  D(world) { return SDIFF[this.diffKey(world)]; },
  /** True when this journey plays by the survival rules. */
  on(world) { return !!(world && world.quest && world.quest.surv && world.quest.surv.on); },
  S(world) { return world && world.quest && world.quest.surv; },
  /** The length of the day and the ninja's pace follow the rules in play. */
  clock(on) {
    Object.assign(QCFG, on ? SCFG.clock : SOLD.clock);
    CONFIG.ninja.heroSpeed = on ? SCFG.heroSpeed : SOLD.heroSpeed;
  },
  fresh() {
    return { on: true, hunger: 100, thirst: 100, sleep: 100, warmth: 100, stamina: 100, morale: 80, bag: Object.assign({}, SCFG.startBag), fallen: [], over: false, tips: {} };
  },
  init(world) {
    world.quest.surv = this.fresh();
    world.quest.surv.diff = this.diffKey(world);
    world.quest.time = SCFG.clock.startAt;
    this.clock(true);
  },
  save(world, d) {
    const S = this.S(world);
    if (!S) return;
    d.surv = S.on ? { on: true, hunger: +S.hunger.toFixed(1), thirst: +S.thirst.toFixed(1), sleep: +S.sleep.toFixed(1), warmth: +S.warmth.toFixed(1), stamina: Math.round(S.stamina), morale: +S.morale.toFixed(1), bag: S.bag, fallen: S.fallen, tips: S.tips, diff: S.diff, camp: S.camp, hunt: S.hunt, med: S.med, stews: S.stews, world: S.world } : { on: false };
  },
  apply(world, d) {
    const S = this.S(world);
    if (d.surv && d.surv.on) {
      Object.assign(S, this.fresh(), d.surv, { on: true, sleeping: null });
      // anyone who fell for good stays gone
      const W = world.quest;
      W.unlocked = (W.unlocked || []).filter((l) => !S.fallen.includes(l));
    } else {
      S.on = false;
      S.ask = !d.surv;          // a journey from before survival: asked once which rules to play by
    }
    this.clock(S.on);
  },
  /** An old journey switches to the survival rules. */
  adopt(world) {
    const W = world.quest, S = this.S(world);
    const frac = (W.time % SOLD.clock.dayLen) / SOLD.clock.dayLen, day = Math.floor(W.time / SOLD.clock.dayLen);
    Object.assign(S, this.fresh());
    W.time = (day + frac) * SCFG.clock.dayLen;      // the same hour of the same day on the new clock
    this.clock(true);
    Quest.save(world);
  },
  keepOld(world) { const S = this.S(world); S.ask = false; S.on = false; Quest.save(world); },

  /* ---------------------------------------------------------------- every tick */
  step(world, h) {
    const S = this.S(world);
    if (!S || !S.on || !h || S.over) return;
    const W = world.quest, N = world.ninja, I = Ninja.input, sky = Quest.sky(world);
    if (h.down > 0) { h.survSpd = 1; h.sleepy = false; return; }
    const home = W.village >= 0 || W.shrine >= 0;
    const moving = Math.hypot(I.mx, I.my) > 0.12;
    // sprinting: only while moving and with breath left
    const sprint = !!I.sprint && moving && S.stamina > 0 && !S.sleeping && !h.ride;
    if (I.sprint && S.stamina <= 0) I.sprint = false;
    const Dk = this.D(world), sleepK = (S.sleeping ? 0.6 : 1) * Dk.drain;
    S.hunger -= (100 / SCFG.empty.hunger) * DT * sleepK * (sprint ? 1.5 : 1);
    S.thirst -= (100 / SCFG.empty.thirst) * DT * sleepK * (sprint ? 1.6 : 1) * (W.land === 2 && !sky.night ? 1.5 : 1);
    if (S.sleeping) S.sleep += (100 / SCFG.sleepFill) * DT;
    else S.sleep -= (100 / SCFG.empty.sleep) * DT * (sprint ? 1.3 : 1) * Dk.drain;
    const wr = (home ? SCFG.warm.home : (sky.night ? SCFG.warm.night : SCFG.warm.day)[W.land] || 0) - (S.sleeping && !home ? 0.1 : 0);
    S.warmth += wr * DT * (wr < 0 ? Dk.cold : 1);
    S.stamina += sprint ? -(100 / SCFG.stamina.use) * DT : (100 / SCFG.stamina.back) * DT * (S.hunger < 25 || S.thirst < 25 ? 0.5 : 1) * (S.warmth < 25 ? 0.5 : 1);
    // morale drifts: high at home, lower alone in the wild, lowest out in the dark
    const want = (home ? 90 : sky.night ? 35 : 62) - (S.hunger < 25 ? 15 : 0) - (S.thirst < 25 ? 15 : 0) - (S.warmth < 25 ? 15 : 0);
    S.morale += clamp(want - S.morale, -1, 1) * DT * 0.35;
    for (const k of ['hunger', 'thirst', 'sleep', 'warmth', 'stamina', 'morale']) S[k] = clamp(S[k], 0, 100);
    // what the body's state does to the ninja
    const low = S.hunger < 25 || S.thirst < 25;
    h.sprinting = sprint; h.sleepy = !!S.sleeping;
    h.survSpd = (low ? 0.8 : 1) * (S.warmth < 25 ? 0.9 : 1) * (S.sleep < 15 ? 0.9 : 1) * (sprint ? SCFG.sprint : 1) * (S.sleeping ? 0 : 1);
    h.regenK = S.hunger > 40 && S.thirst > 40 ? 0.35 : 0;
    h.moraleK = S.morale < 20 ? 0.85 : 1;
    if (low) N.ki = Math.max(0, N.ki - CONFIG.ninja.kiRegen * DT * (h.kiBoost > 0 ? 2 : 1));     // no Ki comes back on an empty stomach
    const bleed = ((S.hunger <= 0 ? SCFG.starve : 0) + (S.thirst <= 0 ? SCFG.parched : 0) + (S.warmth <= 0 ? SCFG.freeze : 0)) * Dk.harm;
    if (bleed > 0) {
      for (const u of [h, ...Party.partners(world)]) {
        if (!u.alive || u.down > 0) continue;
        u.hp -= u.maxHp * bleed * DT; u.hurtAt = world.tick;
        if (u.hp <= 0) { u.hp = 0; Ninja.heroDown(world, u); }
      }
    }
    // worn out: the ninja drops where he stands
    if (S.sleep <= 0 && !S.sleeping) { this.sleep(world, true); }
    if (S.sleeping) this.sleepStep(world, h, home);
    this.warn(world, S);
  },
  /** A word the first time a bar runs low. */
  warn(world, S) {
    if (typeof NinjaUI === 'undefined') return;
    const say = (k, cond, text) => { if (cond && !S.tips[k]) { S.tips[k] = 1; NinjaUI.tip(text, 4200); } if (!cond && S.tips[k] && S[k.slice(0, -1)] > 60) S.tips[k] = 0; };
    say('hungerL', S.hunger < 25, 'You are hungry. Open your Bag and eat, or buy food in a village. Starving costs health.');
    say('thirstL', S.thirst < 25, 'You are thirsty. Stand by a river, lake or village well and tap Drink.');
    say('sleepL', S.sleep < 20, 'You are worn out. Sleep (in the Bag), safest in a village, before you collapse.');
    say('warmthL', S.warmth < 25, 'You are cold. Get to a village or shrine to warm up. Freezing costs health.');
  },

  /* ---------------------------------------------------------------- eating, drinking, sleeping */
  /** Water close enough to drink from: a river or lake, or a village well. */
  canDrink(world, h) {
    if (!h) return false;
    if (world.quest.village >= 0) return true;
    const N = world.map.N;
    for (let j = Math.floor(h.y - 1.6); j <= h.y + 1.6; j++) for (let i = Math.floor(h.x - 1.6); i <= h.x + 1.6; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      if (world.map.terrain[j * N + i] <= T.SHALLOW) return true;
    }
    return false;
  },
  drink(world) {
    const S = this.S(world), h = Ninja.hero(world);
    if (!S || !S.on || !h || h.down > 0) return 'You can\u2019t drink now.';
    if (!this.canDrink(world, h)) return 'No water here. Find a river, a lake or a village well.';
    if (S.thirst >= 99) return 'You are not thirsty.';
    S.thirst = Math.min(100, S.thirst + SCFG.drink);
    Sound.play('heal');
    world.ninja.fx.push({ kind: 'ring', x: h.x, y: h.y, t: 0, life: 0.4, r: 0.8, color: '#9fd8ff' });
    return true;
  },
  eat(world, id) {
    const S = this.S(world), F = SCFG.food[id];
    if (!S || !S.on || !F) return 'Nothing to eat.';
    if (!(S.bag[id] > 0)) return `You have no ${F.name.toLowerCase()} left.`;
    if (S.hunger >= 98 && !F.morale) return 'You are full.';
    S.bag[id]--;
    S.hunger = clamp(S.hunger + (F.hunger || 0), 0, 100);
    S.thirst = clamp(S.thirst + (F.thirst || 0), 0, 100);
    S.morale = clamp(S.morale + (F.morale || 0) + 3, 0, 100);
    Sound.play('heal');
    return true;
  },
  buyFood(world, id) {
    const W = world.quest, S = this.S(world), F = SCFG.food[id];
    if (!F || W.village < 0) return 'Food is sold in villages.';
    if (W.coins < F.cost) return `You need ${F.cost - W.coins} more coins.`;
    W.coins -= F.cost; S.bag[id] = (S.bag[id] || 0) + 1;
    Sound.play('select');
    return true;
  },
  /** Lie down: safe in a village or at a shrine, a risk anywhere else. */
  sleep(world, collapse) {
    const S = this.S(world), h = Ninja.hero(world), W = world.quest;
    if (!S || !S.on || !h || h.down > 0) return 'You can\u2019t sleep now.';
    if (!collapse) {
      if (S.sleep >= 90) return 'You are not tired.';
      if (Quest.foesNear(world, h, 9)) return 'Monsters are too close to sleep.';
    }
    S.sleeping = { safe: W.village >= 0 || W.shrine >= 0, collapse: !!collapse };
    h.act = null; h.vx = h.vy = 0; Ninja.input.sprint = false;
    if (collapse && typeof NinjaUI !== 'undefined') NinjaUI.tip('You collapse from exhaustion\u2026', 3000);
    return true;
  },
  wake(world, why) {
    const S = this.S(world);
    if (!S || !S.sleeping) return;
    S.sleeping = null;
    Game.slowMo = 1;
    const h = Ninja.hero(world); if (h) h.sleepy = false;
    if (why && typeof NinjaUI !== 'undefined') NinjaUI.tip(why, 2600);
  },
  sleepStep(world, h, home) {
    const S = this.S(world), sky = Quest.sky(world);
    Game.slowMo = SCFG.sleepSpeed;
    Ninja.input.mx = Ninja.input.my = 0;
    if (Quest.foesNear(world, h, home ? 5 : 8)) { this.wake(world, 'Something is coming! You wake with a start.'); h.flinch = 0.6; return; }
    if (S.sleep >= 100 && !sky.night) this.wake(world, 'You wake up rested.');
  },

  /* ---------------------------------------------------------------- one life */
  /** A member of the team has fallen for good. */
  lose(world, u) {
    const N = world.ninja, W = world.quest, S = this.S(world), k = N.party.indexOf(u.id);
    if (k >= 0) N.party.splice(k, 1);
    W.team = Party.partners(world).map((p) => p.look);
    if (!S.fallen.includes(u.look)) S.fallen.push(u.look);
    W.unlocked = (W.unlocked || []).filter((l) => l !== u.look);
    N.fx.push({ kind: 'smoke', x: u.x, y: u.y, t: 0, life: 0.9, r: 1.2 });
    Quest.vanish(world, u);
    UI.msg(`${N3.LOOKS[u.look].name} has fallen, and is gone for good.`, 4200);
    Quest.save(world);           // saved at once: a page reload cannot undo a death
  },
  /** The whole team is gone: the journey is over and its save is deleted. */
  over(world, u) {
    const S = this.S(world);
    if (u && u.look !== undefined && !S.fallen.includes(u.look)) S.fallen.push(u.look);
    S.over = true;
    this.wake(world);
    Store.del(Quest.key);
    if (typeof SurvivalUI !== 'undefined') SurvivalUI.journeyOver(world);
  },
};

/* ---------------------------------------------------------------- hooks */
{
  Quest.ext.push({ init: (w) => Survival.init(w), step: (w, h) => Survival.step(w, h), save: (w, d) => Survival.save(w, d), apply: (w, d) => Survival.apply(w, d) });
  // every new game starts on the old clock; a survival journey switches it when it begins
  const setup = Ninja.setup;
  Ninja.setup = function (world) { Survival.clock(false); return setup.call(this, world); };
  // a fallen partner is gone for good
  const pdown = Party.down, take = Party.takeOver, qdown = Quest.heroDown, qsave = Quest.save, mul = Ninja.heroMul;
  Party.down = function (world, u) { if (!Survival.on(world)) return pdown.call(this, world, u); Survival.lose(world, u); };
  // the leader falls: the next partner takes over, and the fallen leader is gone for good
  Party.takeOver = function (world, fallen) {
    const ok = take.call(this, world, fallen);
    if (ok && Survival.on(world)) Survival.lose(world, fallen);
    return ok;
  };
  // nobody left: the journey ends
  Quest.heroDown = function (world, u) { if (!Survival.on(world)) return qdown.call(this, world, u); Survival.over(world, u); };
  Quest.save = function (world) { if (world && Survival.on(world) && world.quest.surv.over) return false; return qsave.call(this, world); };
  Ninja.heroMul = function (u) { return mul.call(this, u) * (u.moraleK || 1); };
}
