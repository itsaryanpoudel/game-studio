/* ============================== NINJA QUEST · SNARES, FISH TRAPS AND WEATHER ============================== */
/* Snares and fish traps catch food while you are away or asleep. The weather changes through the
   day by land and season: rain (fills your gourd, burns fires faster), fog (animals see less),
   snow (cold) and storms (cold, fast-burning fires, thunder). Survival difficulty lives in 03p. */

Object.assign(CAMP, {
  snare: ['Snare', [['m_wood', 1], ['m_rope', 1]], 'Set in the wild: by morning it may hold a hare or a bird. Check it every day, or a fox takes the catch.'],
  fishtrap: ['Fish trap', [['m_wood', 3], ['m_rope', 1]], 'Set at the edge of shallow water: by morning it may hold a fish or two.'],
});
const TCFG = { every: 0.3, snare: 0.5, fish: 0.55, uses: 6, steal: 1, villageR: 12, fireR: 4 };

const Traps = {
  isTrap(c) { return c.type === 'snare' || c.type === 'fishtrap'; },
  /** Shallow water next to the ninja, for a fish trap. */
  waterNear(world, h) {
    const N = world.map.N; let best = null, bd = 1.9;
    for (let j = Math.floor(h.y) - 2; j <= Math.floor(h.y) + 2; j++) for (let i = Math.floor(h.x) - 2; i <= Math.floor(h.x) + 2; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const t = world.map.terrain[j * N + i]; if (t !== T.SHALLOW) continue;
      const d = Math.hypot(i + 0.5 - h.x, j + 0.5 - h.y); if (d < bd) { bd = d; best = { x: i + 0.5, y: j + 0.5 }; }
    }
    return best;
  },
  /** The chance a trap holds something at its next check. */
  chance(world, c) {
    const W = world.quest, se = WorldS.season(world);
    let p = c.type === 'snare' ? TCFG.snare : TCFG.fish;
    p *= [1.2, 1, 1.05, 0.6][se] || 1;
    if (c.type === 'snare' && W.land === 4) p *= 0.6;
    if (c.type === 'snare' && Camp.lit(world, c, TCFG.fireR)) p *= 0.5;          // animals keep away from smoke
    const Q = world.map.quest;
    if (Q && Q.villages && Q.villages.some((v) => Math.hypot(v.x - c.x, v.y - c.y) < TCFG.villageR)) p *= 0.2;
    return Math.min(0.85, p);
  },
  step(world, h) {
    if (!Survival.on(world)) return;
    const W = world.quest, C = Camp.C(world), dl = QCFG.dayLen;
    for (const c of C.list) {
      if (!this.isTrap(c)) continue;
      if (c.next === undefined) c.next = W.time + TCFG.every * dl;
      if (c.caught && W.time - c.at > TCFG.steal * dl) {             // left too long: something takes it
        c.caught = null; c.stolen = 1;
        if (h && Math.hypot(c.x - h.x, c.y - h.y) < 14) NinjaUI.tip(c.type === 'snare' ? 'A fox has stolen the catch from your snare.' : 'An otter has robbed your fish trap.', 2600);
      }
      if (W.time < c.next) continue;
      c.next = W.time + TCFG.every * dl;
      if (c.caught) continue;
      if (Math.random() < this.chance(world, c)) {
        c.caught = c.type === 'fishtrap' ? (Math.random() < 0.35 ? 'fish2' : 'fish') : Math.random() < 0.55 ? 'hare' : 'bird';
        c.at = W.time;
      }
    }
  },
  catchName(k) { return { hare: 'a hare', bird: 'a bird', fish: 'a fish', fish2: 'two fish' }[k] || 'something'; },
  /** Takes what the trap holds. */
  take(world, c) {
    if (!c.caught) return 'Nothing in it yet. Traps are checked a few times a day.';
    const k = c.caught, got = [];
    const give = (id, n) => { Hunt.give(world, id, n); got.push(`${n} ${PARTS[id][0].toLowerCase()}`); };
    if (k === 'hare') { give('meat', 1); give('fur', 1); } else if (k === 'bird') { give('meat', 1); give('feathers', 2); } else give('fish', k === 'fish2' ? 2 : 1);
    c.caught = null; c.used = (c.used || 0) + 1;
    WorldS.gain(world, 'hunt', 2);
    Sound.play(c.type === 'snare' ? 'butcher' : 'water');
    let msg = `You take ${this.catchName(k)}: ${got.join(', ')}.`;
    if (c.used >= TCFG.uses) {
      const C = Camp.C(world); C.list.splice(C.list.indexOf(c), 1); Camp.refresh(world);
      msg += ` The ${c.type === 'snare' ? 'snare' : 'trap'} is worn out: build a new one.`;
    }
    NinjaUI.tip(msg, 3200); Quest.save(world);
    return true;
  },
};

/* ---------------------------------------------------------------- weather */
const WEATHER = {
  clear: ['Clear', '\u2600\ufe0f'],
  rain: ['Rain', '\ud83c\udf27\ufe0f'],
  fog: ['Fog', '\ud83c\udf2b\ufe0f'],
  snow: ['Snow', '\u2744\ufe0f'],
  storm: ['Storm', '\u26c8\ufe0f'],
};
// chances by land: Green Valley, Misty Swamp, Red Canyon, Snowy Peaks, Shadow Lands
const WX_ODDS = [
  { clear: 55, rain: 25, fog: 10, storm: 10 },
  { clear: 30, rain: 35, fog: 30, storm: 5 },
  { clear: 85, rain: 5, storm: 10 },
  { clear: 40, snow: 45, fog: 10, storm: 5 },
  { clear: 45, fog: 35, rain: 15, storm: 5 },
];
const WXCFG = { min: 0.15, max: 0.35, rainCold: 0.12, snowCold: 0.2, stormCold: 0.25, gourdEvery: 40, fireRain: 1.6, fireStorm: 3 };

const Weather = {
  X(world) { const S = Survival.S(world); return S && (S.wx || (S.wx = { k: 'clear', until: 0, land: -1, g: 0 })); },
  now(world) { const X = world && world.quest && Survival.on(world) ? this.X(world) : null; return X ? X.k : 'clear'; },
  /** Rolls the next weather for this land and season. */
  roll(world) {
    const W = world.quest, se = WorldS.season(world), odds = Object.assign({}, WX_ODDS[W.land] || WX_ODDS[0]);
    if (odds.rain) odds.rain *= [1.4, 0.6, 1.1, 1][se];
    if (se === 3 && W.land !== 2 && odds.rain) { odds.snow = (odds.snow || 0) + odds.rain; delete odds.rain; }
    let tot = 0; for (const k in odds) tot += odds[k];
    let r = Math.random() * tot, k = 'clear';
    for (const q in odds) { r -= odds[q]; if (r <= 0) { k = q; break; } }
    return k;
  },
  step(world, h) {
    if (!Survival.on(world) || !h) return;
    const W = world.quest, S = Survival.S(world), X = this.X(world), dl = QCFG.dayLen;
    if (W.time >= X.until || X.land !== W.land) {
      const was = X.k;
      X.k = X.land === -1 ? 'clear' : this.roll(world);
      X.until = W.time + (WXCFG.min + Math.random() * (WXCFG.max - WXCFG.min)) * dl; X.land = W.land;
      if (X.k !== was && X.k !== 'clear') {
        const say = { rain: 'It starts to rain. Your gourd catches clean rainwater; fires burn faster.', fog: 'Fog rolls in. Animals see less: a good time to stalk.', snow: 'Snow begins to fall. Stay warm.', storm: 'A storm! Cold rain, wind and thunder: find shelter or a fire.' }[X.k];
        if (!S.tips['wx_' + X.k]) { S.tips['wx_' + X.k] = 1; NinjaUI.tip(say, 4200); } else UI.msg(`${WEATHER[X.k][1]} ${WEATHER[X.k][0]}`, 1600);
        if (X.k === 'storm') Sound.play('thunder');
      }
    }
    if (S.over) return;
    const home = W.village >= 0 || W.shrine >= 0, covered = home || Camp.shelter(world, h) || Camp.lit(world, h, CCFG.fireR);
    const cold = { rain: WXCFG.rainCold, snow: WXCFG.snowCold, storm: WXCFG.stormCold }[X.k] || 0;
    if (cold && !covered) S.warmth = Math.max(0, S.warmth - cold * DT * Survival.D(world).cold * (WorldS.X(world).cloak ? 0.5 : 1));
    // rain fills the gourd with clean water
    if ((X.k === 'rain' || X.k === 'storm') && !home) {
      const g = Forage.F(world).gourd;
      if (g.has && g.n < Camp.gourdCap(world) && (X.g += DT) >= WXCFG.gourdEvery) { X.g = 0; if (g.n === 0) g.raw = false; g.n++; UI.msg('\ud83d\udca7 Rain fills your gourd', 1400); }
    }
    // rain and storms burn camp fires faster
    const fk = X.k === 'storm' ? WXCFG.fireStorm : X.k === 'rain' ? WXCFG.fireRain : 1;
    if (fk > 1) for (const c of Camp.C(world).list) if (c.type === 'fire' && c.lit && !Camp.shelter(world, c)) c.wood -= (fk - 1) * DT / (dl * CCFG.woodBurn);
    if (X.k === 'storm' && Math.random() < DT / 14) { X.flash = Game.visTime; setTimeout(() => Sound.play('thunder'), 300 + Math.random() * 900); }
  },
  /** How much the weather dulls animals' senses. */
  senseK(world) { return { fog: 0.7, rain: 0.85, storm: 0.75, snow: 0.9 }[this.now(world)] || 1; },
  left(world) { const X = this.X(world); return Math.max(0, X.until - world.quest.time); },
};

/* ---------------------------------------------------------------- hooks */
{
  Quest.ext.push({ step: (w, h) => { Traps.step(w, h); Weather.step(w, h); } });
  // the weather is kept with the journey
  const sv = Survival.save;
  Survival.save = function (world, d) { sv.call(this, world, d); const S = this.S(world); if (d.surv && S && S.wx) d.surv.wx = S.wx; };
  // a fish trap goes into the water, not in front of the ninja
  const build = Camp.build;
  Camp.build = function (world, type) {
    let spot = null;
    if (type === 'fishtrap') { spot = Traps.waterNear(world, Ninja.hero(world)); if (!spot) return 'Stand at the edge of shallow water to set a fish trap.'; }
    const r = build.call(this, world, type);
    if (r === true && spot) { const C = this.C(world), c = C.list[C.list.length - 1]; c.x = spot.x; c.y = spot.y; this.refresh(world); }
    if (r === true && Traps.isTrap({ type })) NinjaUI.tip(type === 'snare' ? 'Snare set. Come back in a few hours: tap it to take what it caught.' : 'Fish trap set. Come back in a few hours to see what swam in.', 3200);
    return r;
  };
}
