/* ============================== NINJA QUEST · SURVIVAL: BODY AND MEDICINE ============================== */
/* Phase 5. Twenty problems on ten body areas, caught from fights, falls, cold, heat, bad food and
   the wild; each is felt in play and gets worse if left. Cures are mixed from up to four plants and
   animal parts with one of eight methods: each problem needs certain hidden properties, strong enough.
   Splints for broken bones, stitches for deep wounds, a village healer for coins, and a stew pot. */

const AREAS = { head: 'Head', eyes: 'Eyes', neck: 'Neck', chest: 'Chest', stomach: 'Stomach', armL: 'Left arm and hand', armR: 'Right arm and hand', legL: 'Left leg and foot', legR: 'Right leg and foot', body: 'Whole body' };
const P_ = (n) => PROPS.indexOf(n);
// key: name, areas, use ('on' the area or 'eat'), needs {prop: n}, bad props, signs, if left [secs, becomes|'worse'], heals alone in secs, healer coins
const ILLS = {
  cut: ['Cut', ['armL', 'armR', 'legL', 'legR', 'chest', 'head'], 'on', { Binding: 1 }, [], 'Slow loss of health.', [360, 'infected'], 0, 10],
  deep: ['Deep bleeding wound', ['armL', 'armR', 'legL', 'legR', 'chest'], 'on', { Binding: 2 }, [], 'Fast loss of health and a trail of blood. Stitching it makes it a cut.', [0, null], 0, 30],
  armBreak: ['Broken arm', ['armL', 'armR'], 'eat', { Strengthening: 2 }, [], 'Weak strikes, no bow. Set it in a splint first.', [0, null], 0, 45],
  legBreak: ['Broken leg', ['legL', 'legR'], 'eat', { Strengthening: 2 }, [], 'Limping, no sprinting. Set it in a splint first.', [0, null], 0, 45],
  sprain: ['Sprained ankle', ['legL', 'legR'], 'on', { Cooling: 1, Numbing: 1 }, [], 'Slower running. Heals by itself in half a day.', [0, null], 360, 8],
  burn: ['Burn', ['armL', 'armR', 'legL', 'legR', 'chest'], 'on', { Cooling: 1, Soothing: 1 }, ['Warming'], 'Pain: you heal slowly.', [360, 'infected'], 0, 12],
  frost: ['Frostbite', ['armL', 'armR', 'legL', 'legR'], 'on', { Warming: 2 }, ['Cooling'], 'Clumsy hands and feet: the timing games are harder.', [720, 'lost'], 0, 25],
  fever: ['Fever', ['body'], 'eat', { Cooling: 2 }, ['Warming'], 'Shaking, losing health.', [720, 'worse'], 0, 30],
  infected: ['Infected wound', ['armL', 'armR', 'legL', 'legR', 'chest', 'head'], 'on', { Cleansing: 2, Cooling: 1 }, [], 'Pain; a fever is coming.', [360, 'fever'], 0, 30],
  ache: ['Stomach ache', ['stomach'], 'eat', { Soothing: 1 }, [], 'Food fills you less; you tire and thirst faster.', [0, null], 0, 8],
  foodPois: ['Food poisoning', ['stomach'], 'eat', { Cleansing: 2 }, [], 'Vomiting: health, thirst and hunger drop.', [0, null], 0, 20],
  venom: ['Snake venom', ['legL', 'legR', 'armL', 'armR'], 'eat', { Cleansing: 2, Numbing: 1 }, [], 'Swelling, slow movement, health loss. Antivenom: dried snake venom.', [150, 'worse'], 0, 40],
  spider: ['Spider bite', ['armL', 'armR', 'legL', 'legR', 'neck'], 'on', { Numbing: 1, Cleansing: 1 }, [], 'A numb, swollen bite.', [360, 'fever'], 0, 12],
  headHurt: ['Head injury', ['head'], 'eat', { Soothing: 1, Strengthening: 1 }, [], 'Dizzy: you stumble. Safe sleep helps.', [540, 'worse'], 0, 30],
  eye: ['Eye injury', ['eyes'], 'on', { Cleansing: 1, Cooling: 1 }, [], 'Blurred sight.', [720, 'worse'], 0, 25],
  cough: ['Chest cough', ['chest'], 'eat', { Warming: 1, Soothing: 1 }, [], 'Short of breath: stamina is capped.', [720, 'fever'], 0, 15],
  chill: ['Chill', ['body'], 'eat', { Warming: 2 }, ['Cooling'], 'Shivering and slow. A fire or a warm house cures it too.', [240, 'worse'], 0, 15],
  heat: ['Heatstroke', ['head'], 'eat', { Cooling: 2 }, ['Warming'], 'Blurred sight, thirst drops fast. Water and shade cure it too.', [300, 'worse'], 0, 15],
  worms: ['Worms', ['stomach'], 'eat', { Cleansing: 1, Toxic: 1 }, [], 'Food fills you less; you weaken. A little poison kills them.', [0, null], 0, 15],
  rash: ['Poison-leaf rash', ['armL', 'armR', 'legL', 'legR'], 'on', { Soothing: 1, Cooling: 1 }, [], 'Itching: the timing games are harder.', [720, 'infected'], 0, 8],
};
// animal parts and honey: fixed properties
const PART_PROPS = { fatMeat: { Warming: 1 }, bearFat: { Warming: 2 }, cookedFat: { Warming: 1 }, bones: { Strengthening: 1 }, bile: { Cleansing: 3, Toxic: 1 }, venom: { Toxic: 2 }, liver: { Strengthening: 1 }, slime: { Cooling: 1, Soothing: 1 }, frogskin: { Numbing: 1 }, honey: { Soothing: 1, Cleansing: 1 }, spiritAntler: { Strengthening: 2 }, snakeskin: { Binding: 1 } };
const FATS = ['fatMeat', 'bearFat', 'cookedFat'];
// method: name, how used, strength, needs, what it does
const METHODS = {
  raw: ['Raw', 'eat', 0.7, null, 'Eat it as it is. Weak.'],
  crushed: ['Crushed paste', 'on', 1.0, null, 'Crush and press it onto the hurt place.'],
  boiled: ['Boiled tea', 'eat', 1.2, 'fire', 'Boil into a tea or broth (fire). Halves Toxic.'],
  roasted: ['Roasted', 'eat', 0.9, 'fire', 'Roast it (fire). Halves Toxic.'],
  smoked: ['Smoked', 'eat', 0.8, 'fire', 'Smoke it (fire). Removes Toxic.'],
  dried: ['Dried powder', 'eat', 0.8, 'rack', 'Dry into a powder (drying rack or village). Dried snake venom is antivenom.'],
  fermented: ['Fermented', 'eat', 1.4, 'honey', 'Ferment with honey: strong, and doubles Strengthening.'],
  salve: ['Salve', 'on', 1.5, 'fat', 'Mix with fat into a salve for the hurt place: the strongest.'],
};
const MCFG = { bleedCut: 0.0005, bleedDeep: 0.0035, fever: 0.0007, venom: 0.0025, infected: 0.0006, chillHp: 0.0012, slots: 4, need: 0.85, learn: 0.75 };
Object.assign(TOOLS, { needle: ['Thorn needle', 15, [['p' + PIDX['Iron Thorn'], 1]], 'Stitch deep wounds (needs sinew or Hempvine as thread).'] });
Object.assign(PARTS, { stew: ['Stew', [48, 0, 0, 0, 0, 0, 12], 1, 'Hot and filling: warms you through.'] });

const Medicine = {
  M(world) { const S = Survival.S(world); return S && (S.med || (S.med = { list: [], perm: {}, recipes: [], cold: 0, heatT: 0, nextId: 1 })); },
  has(world, k) { return this.M(world).list.some((p) => p.k === k); },
  /** Catch a problem (not twice the same in one place). */
  catch(world, k, area, why) {
    const M = this.M(world), I = ILLS[k];
    if (!Survival.on(world) || Survival.S(world).over) return null;
    area = area || I[1][Math.floor(Math.random() * I[1].length)];
    if (M.list.some((p) => p.k === k && p.area === area)) return null;
    const p = { id: M.nextId++, k, area, t: world.quest.time, set: false };
    M.list.push(p);
    NinjaUI.tip(`${why ? why + ' ' : ''}${I[0]} (${AREAS[area].toLowerCase()}). Open Body to treat it.`, 3600);
    Sound.play('hit');
    return p;
  },
  cure(world, p, text) {
    const M = this.M(world), F = Forage.F(world);
    M.list = M.list.filter((q) => q !== p);
    if (p.k === 'ache') F.sick.gut = 0;
    if (p.k === 'foodPois') F.sick.pois = 0;
    if (text) NinjaUI.tip(text, 3000);
  },
  /** Stomach troubles from the food system show up here too. */
  sync(world) {
    const F = Forage.F(world), M = this.M(world);
    const tie = (k, on) => { const p = M.list.find((q) => q.k === k); if (on && !p) M.list.push({ id: M.nextId++, k, area: 'stomach', t: world.quest.time, tied: 1 }); if (!on && p && p.tied) M.list = M.list.filter((q) => q !== p); };
    tie('ache', F.sick.gut > 0); tie('foodPois', F.sick.pois > 0);
  },
  left(world, p) { const w = ILLS[p.k][6]; return w[0] ? w[0] - (world.quest.time - p.t) : Infinity; },

  /* ---------------------------------------------------------------- what an ingredient carries */
  propsOf(world, key) {
    const out = {};
    if (key[0] === 'p') { const id = +key.slice(1); for (const k of world.forage.props[id] || []) out[PROPS[k]] = (out[PROPS[k]] || 0) + 1; if (Forage.real(world, id) === 'poison') out.Toxic = 2; }
    else if (key.startsWith('a_')) Object.assign(out, PART_PROPS[key.slice(2)] || {});
    return out;
  },
  /** What the player knows an ingredient carries (journal), with '?' for the rest. */
  known(world, key) {
    if (key.startsWith('a_')) return { props: Object.keys(PART_PROPS[key.slice(2)] || {}), all: true };
    const id = +key.slice(1), j = Forage.jr(world, id), real = world.forage.props[id] || [];
    if (j.safe === -1) return { props: ['Toxic'], all: true };
    const props = j.props.map((k) => PROPS[k]);
    return { props, all: props.length >= real.length && (PLANTS[id].kind === 'med' || j.safe === 1) };
  },
  /** Ingredients you could put in a cure. */
  ingredients(world) {
    const S = Survival.S(world), out = [];
    for (const key of Object.keys(S.bag)) {
      if (!(S.bag[key] > 0)) continue;
      if (key[0] === 'p') { const p = PLANTS[+key.slice(1)]; if (p.kind === 'useful') continue; out.push(key); }
      else if (key.startsWith('a_') && PART_PROPS[key.slice(2)]) out.push(key);
    }
    return out;
  },
  canMethod(world, m) {
    const need = METHODS[m][3], h = Ninja.hero(world), W = world.quest;
    if (!need) return true;
    if (need === 'fire') return W.village >= 0 || !!Camp.lit(world, h, 3.5) || 'Needs a lit fire (or a village kitchen).';
    if (need === 'rack') return W.village >= 0 || !!Camp.at(world, 'dryrack', h, 3.5) || 'Needs a drying rack (or a village).';
    return true;
  },
  /** What a mix does for a problem, without using anything up. */
  evaluate(world, k, keys, m) {
    const I = ILLS[k], meth = METHODS[m], sum = {};
    for (const key of keys) { const pr = this.propsOf(world, key); for (const n in pr) sum[n] = (sum[n] || 0) + pr[n]; }
    const anti = m === 'dried' && keys.includes('a_venom');
    if (anti) { sum.Toxic = Math.max(0, (sum.Toxic || 0) - 2); sum.Cleansing = (sum.Cleansing || 0) + 2; sum.Numbing = (sum.Numbing || 0) + 1; }
    if (m === 'boiled' || m === 'roasted') sum.Toxic = (sum.Toxic || 0) / 2;
    if (m === 'smoked') sum.Toxic = 0;
    if (m === 'fermented') sum.Strengthening = (sum.Strengthening || 0) * 2;
    let f = meth[2]; if (meth[1] !== I[2]) f *= 0.5;     // eaten when it should go on the wound, or the other way round
    const got = {}; for (const n in sum) got[n] = n === 'Toxic' ? sum[n] : sum[n] * f;
    const tox = (got.Toxic || 0) >= 2 + (I[3].Toxic || 0);
    const bad = I[4].find((n) => (got[n] || 0) >= 0.5) || null;
    const ok = !tox && !bad && Object.entries(I[3]).every(([n, v]) => (got[n] || 0) + 1e-6 >= v * MCFG.need * Survival.D(world).cure);
    return { ok, got, tox, bad, anti };
  },
  /** Mix and use: returns a message, or true if it cured. */
  treat(world, p, keys, m) {
    const I = ILLS[p.k], M = this.M(world), S = Survival.S(world), meth = METHODS[m];
    if (!keys.length) return 'Choose what to put in it.';
    const can = this.canMethod(world, m); if (can !== true) return can;
    if (m === 'salve' && !keys.some((k) => FATS.includes(k.slice(2)))) return 'A salve needs fat (fatty meat, bear fat).';
    if (m === 'fermented' && !keys.includes('a_honey')) return 'Fermenting needs honey.';
    if ((p.k === 'armBreak' || p.k === 'legBreak') && !p.set) return 'Set the bone in a splint first.';
    // count what is there, and use it up
    const cnt = {}; for (const k of keys) cnt[k] = (cnt[k] || 0) + 1;
    for (const k in cnt) if ((S.bag[k] || 0) < cnt[k]) return `You do not have enough ${Forage.item(k).name}.`;
    const ev = this.evaluate(world, p.k, keys, m), got = ev.got, anti = ev.anti;
    for (const k of keys) Forage.take1(world, k);
    // learning by doing: you may notice what helped
    for (const key of keys) if (key[0] === 'p') { const id = +key.slice(1); for (const n of Object.keys(I[3])) if ((world.forage.props[id] || []).includes(P_(n)) && Math.random() < MCFG.learn) Forage.learn(world, id, P_(n), 'cure'); }
    Sound.play('heal');
    // too much poison, or the wrong thing
    if (ev.tox) { Forage.poison(world, 60, 'Too much poison in the mix! You are sick.'); return 'It made you sick.'; }
    if (ev.bad) { p.t -= Math.max(60, (I[6][0] || 0) * 0.25); return `The ${ev.bad} made the ${I[0].toLowerCase()} worse!`; }
    if (!ev.ok) return `Not strong enough. ${Object.entries(I[3]).map(([n, v]) => `${n} ${(Math.floor((got[n] || 0) * 10) / 10)} of ${v}`).join(', ')}.${meth[1] !== I[2] ? ` (A ${I[2] === 'on' ? 'paste or salve on the place' : 'medicine to eat'} works better for this.)` : ''}`;
    M.recipes.unshift({ k: p.k, keys: keys.slice(), m }); M.recipes.length = Math.min(M.recipes.length, 20);
    this.cure(world, p, `It works! Your ${I[0].toLowerCase()} is treated.`);
    S.morale = clamp(S.morale + 6, 0, 100);
    return true;
  },
  splint(world, p) {
    if (p.set) return 'It is already in a splint.';
    if (!Camp.canPay(world, [['m_wood', 2], ['m_rope', 1]])) return 'A splint needs 2 wood and 1 rope.';
    Camp.pay(world, [['m_wood', 2], ['m_rope', 1]]); p.set = true; p.setT = world.quest.time;
    Sound.play('build'); NinjaUI.tip('Bone set in a splint. It mends in a day, or at once with a Strengthening medicine.', 3400);
    return true;
  },
  stitch(world, p) {
    if (!Camp.tool(world, 'needle')) return 'You need a thorn needle (Camp, Tools).';
    const thread = Camp.has(world, 'a_sinew', 1) ? 'a_sinew' : Camp.has(world, 'p' + PIDX['Hempvine'], 1) ? 'p' + PIDX['Hempvine'] : null;
    if (!thread) return 'You need thread: sinew or Hempvine.';
    SurvivalUI.mini('stitch', 'the wound', (grade, misses) => {
      Forage.take1(world, thread); Camp.wear(world, 'needle');
      const h = Ninja.hero(world); if (misses && h) { h.hp = Math.max(1, h.hp - h.maxHp * 0.02 * misses); h.hurtAt = world.tick; }
      if (!grade) return NinjaUI.tip('Your hands shake: the stitches do not hold. Try again.', 2400);
      p.k = 'cut'; p.t = world.quest.time;
      NinjaUI.tip('Stitched! It is only a cut now: bind it (Binding) before it goes bad.', 3200);
    });
    return true;
  },
  /** The healer in a village treats anything for coins. */
  healerCost(world, p) { return ILLS[p.k][8]; },
  heal(world, p) {
    const W = world.quest, cost = this.healerCost(world, p);
    if (W.village < 0) return 'Healers live in villages.';
    if ((W.coins || 0) < cost) return `The healer asks ${cost} coins.`;
    W.coins -= cost; this.cure(world, p, `The healer treats your ${ILLS[p.k][0].toLowerCase()}.`);
    if (p.k === 'armBreak' || p.k === 'legBreak') NinjaUI.tip('The healer sets and binds the bone with herbs: it is mended.', 3000);
    Sound.play('trade');
    return true;
  },
  /** For coins the healer tells you one thing about a plant you carry. */
  ask(world, id) {
    const W = world.quest, cost = 10, j = Forage.jr(world, id), props = world.forage.props[id] || [];
    if (W.village < 0) return 'Healers live in villages.';
    if ((W.coins || 0) < cost) return `The healer asks ${cost} coins.`;
    const real = Forage.real(world, id);
    if (real === 'poison') { if (j.safe === -1) return 'You already know it is poison.'; W.coins -= cost; Forage.learn(world, id, 'poison', 'healer'); NinjaUI.tip(`The healer frowns: "${PLANTS[id].name} is poison this year. Throw it away."`, 3600); Sound.play('trade'); return true; }
    const unknown = props.filter((k) => !j.props.includes(k));
    if (!unknown.length && j.safe) return 'The healer says you know all there is to know about it.';
    W.coins -= cost; Sound.play('trade');
    if (!j.safe) Forage.learn(world, id, 'safe', 'healer');
    if (unknown.length) { const k = unknown[0]; Forage.learn(world, id, k, 'healer'); NinjaUI.tip(`The healer says: "${PLANTS[id].name} is ${PROPS[k]}. ${TASTE[PROPS[k]] || ''}"`, 3800); }
    else NinjaUI.tip(`The healer says: "${PLANTS[id].name} is good, safe food."`, 3000);
    return true;
  },
  /** A stew at a lit fire: water, meat or fish, and up to two safe food plants. */
  stew(world) {
    const S = Survival.S(world), F = Forage.F(world), h = Ninja.hero(world);
    if (!Camp.lit(world, h, 3.5)) return 'Light the fire first.';
    if (!F.gourd.has || F.gourd.n <= 0) return 'You need water in your gourd for a stew.';
    const meat = ['meat', 'fatMeat', 'fish', 'cookedMeat', 'cookedFish'].map((k) => 'a_' + k).find((k) => S.bag[k] > 0);
    if (!meat) return 'A stew needs meat or fish.';
    const plants = Object.keys(S.bag).filter((k) => k[0] === 'p' && S.bag[k] > 0 && Forage.real(world, +k.slice(1)) === 'food' && Forage.jr(world, +k.slice(1)).safe === 1).slice(0, 2);
    Forage.take1(world, meat); F.gourd.n--; for (const k of plants) Forage.take1(world, k);
    const nut = { protein: 25, fat: 8, energy: 6, vitamins: 4, minerals: 6 };
    for (const k of plants) { const f = PLANTS[+k.slice(1)].food || PLANTS[PLANTS[+k.slice(1)].twin].food; nut.energy += f[3]; nut.vitamins += f[4] + 4; nut.minerals += f[5]; }
    (S.stews || (S.stews = [])).push(nut);
    Hunt.give(world, 'stew', 1);
    Sound.play('water'); NinjaUI.tip(`A hot stew${plants.length ? ' with ' + plants.map((k) => PLANTS[+k.slice(1)].name).join(' and ') : ''}. Eat it while it is good (one day).`, 3000);
    return true;
  },

  /* ---------------------------------------------------------------- every tick */
  step(world, h) {
    if (!Survival.on(world) || !h) return;
    const S = Survival.S(world), M = this.M(world), W = world.quest, sky = Quest.sky(world), N = world.ninja;
    if (S.over) return;
    this.sync(world);
    const home = W.village >= 0 || W.shrine >= 0, safe = home || Camp.safe(world, h);
    // catching: cold, heat
    if (S.warmth < 8 && !home) { M.cold += DT; if (M.cold > 60 && !this.has(world, 'chill')) this.catch(world, 'chill', 'body', 'You are freezing.'); } else M.cold = Math.max(0, M.cold - DT * 2);
    if (W.land === 3 && S.warmth < 15 && !home) { M.frostT = (M.frostT || 0) + DT; if (M.frostT > 120) { M.frostT = 0; this.catch(world, 'frost', null, 'The cold bites your fingers and toes.'); } } else M.frostT = 0;
    if (W.land === 2 && !sky.night && !home && S.thirst < 30) { M.heatT += DT; if (M.heatT > 40) { M.heatT = 0; if (Math.random() < 0.4) this.catch(world, 'heat', 'head', 'The sun pounds on your head.'); } } else M.heatT = 0;
    // what the problems do, and their getting better or worse
    let spd = 1, str = 1, noSprint = false, cap = 100, blur = 0, shake = 0, clumsy = 1, bleed = 0, drip = false;
    for (const p of M.list.slice()) {
      const I = ILLS[p.k], age = W.time - p.t, worse = I[6];
      if (worse[0] && age > worse[0] && !p.worse) {
        if (worse[1] === 'worse') { p.worse = 1; NinjaUI.tip(`Your ${I[0].toLowerCase()} is getting worse!`, 3000); }
        else if (worse[1] === 'lost') { M.perm.frost = (M.perm.frost || 0) + 1; this.cure(world, p, 'Frostbite took a finger or toe. You will always be a little weaker.'); continue; }
        else { const area = ILLS[worse[1]][1].includes(p.area) ? p.area : null; M.list = M.list.filter((q) => q !== p); const q = this.catch(world, worse[1], area, `Your ${I[0].toLowerCase()} went bad:`); if (!q) continue; continue; }
      }
      if (I[7] && age > I[7] * (h.sprinting ? 1.5 : 1)) { this.cure(world, p, `Your ${I[0].toLowerCase()} has healed.`); continue; }
      const wk = p.worse ? 2 : 1;
      switch (p.k) {
        case 'cut': bleed += MCFG.bleedCut; break;
        case 'deep': bleed += MCFG.bleedDeep; drip = true; break;
        case 'armBreak': str *= p.set ? 0.8 : 0.6; if (p.set && W.time - p.setT > QCFG.dayLen) { this.cure(world, p, 'Your arm has mended.'); continue; } break;
        case 'legBreak': spd *= p.set ? 0.8 : 0.6; noSprint = true; if (p.set && W.time - p.setT > QCFG.dayLen) { this.cure(world, p, 'Your leg has mended.'); continue; } break;
        case 'sprain': spd *= 0.82; break;
        case 'burn': h.regenK *= 0.5; break;
        case 'frost': clumsy *= 0.75; str *= 0.92; break;
        case 'fever': bleed += MCFG.fever * wk; shake = Math.max(shake, 1.2 * wk); h.regenK = 0; break;
        case 'infected': bleed += MCFG.infected; h.regenK *= 0.5; break;
        case 'venom': bleed += MCFG.venom * wk; spd *= p.worse ? 0.5 : 0.72; break;
        case 'spider': spd *= 0.95; break;
        case 'headHurt': if (Math.random() < DT / (p.worse ? 6 : 12)) { h.stumble = 0.6; } break;
        case 'eye': blur = Math.max(blur, p.worse ? 2.6 : 1.4); break;
        case 'cough': cap = Math.min(cap, p.worse ? 30 : 50); break;
        case 'chill': spd *= 0.85; bleed += p.worse ? MCFG.chillHp : 0; if (S.warmth > 60) { M.warmT = (M.warmT || 0) + DT; if (M.warmT > 20) { M.warmT = 0; this.cure(world, p, 'You are warm again: the chill is gone.'); continue; } } break;
        case 'heat': blur = Math.max(blur, 1.2); S.thirst = Math.max(0, S.thirst - 0.12 * DT * wk); if ((home || sky.night) && S.thirst > 60) { this.cure(world, p, 'Water and shade: the heatstroke passes.'); continue; } break;
        case 'worms': h.regenK *= 0.7; break;
        case 'rash': clumsy *= 0.8; break;
      }
    }
    if (M.perm.frost) str *= Math.pow(0.96, M.perm.frost);
    if (h.stumble > 0) { h.stumble -= DT; spd *= 0.25; if (!h.stumbled) { h.stumbled = 1; N.shake = Math.max(N.shake, 2); } } else h.stumbled = 0;
    h.survSpd = (h.survSpd ?? 1) * spd;
    if (noSprint && h.sprinting) { h.survSpd /= SCFG.sprint; Ninja.input.sprint = false; }
    h.medStr = str; h.clumsy = clumsy; h.noBow = this.has(world, 'armBreak');
    if (S.stamina > cap) S.stamina = cap;
    if (shake && Math.random() < DT * 2) N.shake = Math.max(N.shake, shake);
    h.blur = blur;
    if (bleed > 0 && !S.sleeping) {
      h.hp -= h.maxHp * bleed * DT * Survival.D(world).harm; h.hurtAt = world.tick;
      if (h.hp <= 0) { h.hp = 0; Ninja.heroDown(world, h); }
    }
    if (drip && (world.tick + h.id) % 12 === 0) (world.blood || (world.blood = [])).push({ x: h.x + (Math.random() - 0.5) * 0.3, y: h.y + (Math.random() - 0.5) * 0.3, t: 90, r: 0.5 + Math.random() * 0.5 });
    // safe sleep mends cuts, sprains, head knocks and aches
    if (S.sleeping && safe && (world.tick % 20 === 0)) for (const p of M.list.slice()) if (['cut', 'sprain', 'headHurt', 'ache', 'cough'].includes(p.k) && W.time - p.t > 120) this.cure(world, p, `Rest has healed your ${ILLS[p.k][0].toLowerCase()}.`);
  },
};

/* ---------------------------------------------------------------- hooks */
{
  Quest.ext.push({ step: (w, h) => Medicine.step(w, h) });
  // getting hurt in a fight can wound
  const dmg = Sim.damage;
  Sim.damage = function (world, from, t, amount, kind) {
    const before = t ? t.hp : 0;
    const r = dmg.call(this, world, from, t, amount, kind);
    if (world.quest && t && t.d3 && Survival.on(world) && t === Ninja.hero(world) && from && from !== t) {
      const lost = before - Math.max(0, t.hp), k = lost / t.maxHp, wd = from.wd, key = wd && wd.key;
      if (lost > 0 && t.alive !== false) {
        const roll = Math.random();
        if (key === 'snake' || key === 'salamander' && roll < 0.3) Medicine.catch(world, 'venom', null, `The ${wd.name.toLowerCase()} bit you!`);
        else if (key === 'thunderbird' && roll < 0.25) Medicine.catch(world, 'eye', 'eyes', 'Talons rake your face!');
        else if (kind === 'fire' && roll < 0.3) Medicine.catch(world, 'burn', null, 'Flames sear you!');
        else if (k > 0.16 && roll < 0.12) Medicine.catch(world, roll < 0.06 ? 'armBreak' : 'legBreak', null, 'A crushing blow!');
        else if (k > 0.14 && roll < 0.2) Medicine.catch(world, 'headHurt', 'head', 'A blow to the head!');
        else if (k > 0.08 && roll < (PREDATOR.has(key) ? 0.35 : 0.2)) Medicine.catch(world, 'deep', null, 'A deep wound!');
        else if (k > 0.03 && roll < 0.14) Medicine.catch(world, 'cut', null, 'You are cut.');
      }
    }
    return r;
  };
  // eating raw meat can give you worms; a stew warms you
  const eat = Survival.eat;
  Survival.eat = function (world, id) {
    const r = eat.call(this, world, id);
    if (r === true && Survival.on(world)) {
      if ((id === 'a_meat' || id === 'a_fatMeat' || id === 'a_fish') && Math.random() < 0.2) Medicine.catch(world, 'worms', 'stomach', 'Raw meat:');
      if (id === 'a_stew') { const S = Survival.S(world); S.warmth = clamp(S.warmth + 25, 0, 100); S.morale = clamp(S.morale + 6, 0, 100); const n = (S.stews || []).shift(); if (n) { const F = Forage.F(world); for (const k of NUTS) F.nut[k] = clamp(F.nut[k] + (n[k] || 0), 0, 100); } }
    }
    return r;
  };
  // a sore stomach or worms take more of your food
  const feed = Forage.feed;
  Forage.feed = function (world, food, nut) {
    if (Survival.on(world) && (Medicine.has(world, 'worms') || Forage.F(world).sick.gut > 0)) food = [food[0] * 0.6, ...food.slice(1)];
    return feed.call(this, world, food, nut);
  };
  // sleeping out in the open: spiders and coughs
  const sleep = Survival.sleep;
  Survival.sleep = function (world, collapse) {
    const r = sleep.call(this, world, collapse);
    if (r === true && Survival.on(world)) {
      const h = Ninja.hero(world), W = world.quest, S = Survival.S(world);
      if (W.village < 0 && W.shrine < 0 && !Camp.safe(world, h) && !Camp.shelter(world, h)) {
        if ((W.land === 0 || W.land === 1) && Math.random() < 0.3) setTimeout(() => Medicine.catch(world, 'spider', null, 'Something bit you in your sleep!'), 1500);
        else if (S.warmth < 35 && Math.random() < 0.4) setTimeout(() => Medicine.catch(world, 'cough', 'chest', 'Sleeping in the cold:'), 1500);
      }
    }
    return r;
  };
  // strikes are weaker with a broken arm or lost fingers
  const mul = Ninja.heroMul;
  Ninja.heroMul = function (u) { return mul.call(this, u) * (u.medStr || 1); };
}
