/* ============================== NINJA QUEST · FORAGING SCREEN ============================== */
/* The Gather button, the one-thumb timing games, the survival journal, the fuller Bag (plants,
   gourd, nutrients, sickness) and the library pages for water, food and all fifty plants. */

/** The timing games: a marker sweeps a bar; tap when it is inside the green. */
const MINI = {
  climb: { title: 'Climb', how: 'Tap when the marker is in the green to find a grip. Miss and you may fall.', hits: 3, miss: 2, speed: 1.15, zone: 0.2, icon: '\ud83c\udf33' },
  dig: { title: 'Dig', how: 'Tap in the green to dig deeper.', hits: 4, miss: 3, speed: 0.9, zone: 0.24, icon: '\u26cf\ufe0f' },
  wade: { title: 'Wade and pull', how: 'Tap in the green to pull it free. Leeches bite when you miss.', hits: 3, miss: 3, speed: 1.0, zone: 0.2, icon: '\ud83c\udf0a' },
  thorn: { title: 'Pick carefully', how: 'Tap in the green to reach between the thorns. Each miss cuts.', hits: 3, miss: 3, speed: 1.3, zone: 0.16, icon: '\ud83c\udf35' },
  bees: { title: 'Mind the bees', how: 'Tap in the green while the bees look away. Each miss stings.', hits: 3, miss: 3, speed: 1.4, zone: 0.17, icon: '\ud83d\udc1d' },
  crack: { title: 'Crack the shell', how: 'Two clean strikes in the green. Miss and you crush the nut.', hits: 2, miss: 1, speed: 1.6, zone: 0.14, icon: '\ud83e\udea8' },
};
/** Every timing game is a little gentler than its numbers above: a wider green, a slower marker,
   one more miss allowed, a smaller speed-up after each hit, and a little grace for the marker's width. */
const MINI_EASE = { zone: 1.3, speed: 0.85, miss: 1, ramp: 0.05, grace: 0.015, maxZone: 0.6 };

{
  const UIx = SurvivalUI;
  /* ---------------------------------------------------------------- the timing game */
  UIx.mini = function (kind, name, cb) {
    const M0 = MINI[kind], E = MINI_EASE, el = $('sMini'), bar = $('sMiniBar'), mk = $('sMiniMk'), zone = $('sMiniZone'), perf = $('sMiniPerf');
    const gw = Game.world, DK = gw && gw.quest && Survival.on(gw) ? Survival.D(gw).mini : 1;
    const M = Object.assign({}, M0, { zone: Math.min(E.maxZone, M0.zone * E.zone * DK), speed: M0.speed * E.speed, miss: M0.miss + E.miss });
    const st = { hits: 0, miss: 0, x: 0, dir: 1, z: 0.5, last: performance.now(), done: false, perfect: 0 };
    const place = () => { st.z = 0.15 + Math.random() * 0.7; const w = M.zone; zone.style.left = `${(st.z - w / 2) * 100}%`; zone.style.width = `${w * 100}%`; perf.style.left = `${(st.z - w / 6) * 100}%`; perf.style.width = `${(w / 3) * 100}%`; };
    $('sMiniT').textContent = `${M.icon} ${M.title}: ${name}`; $('sMiniHow').textContent = M.how;
    const dots = () => { $('sMiniDots').textContent = '\u25cf'.repeat(st.hits) + '\u25cb'.repeat(M.hits - st.hits) + (st.miss ? `   misses ${st.miss}/${M.miss}` : ''); };
    place(); dots();
    el.hidden = false; Game.pause('mini');
    const end = (ok) => {
      st.done = true; el.hidden = true; Game.resume('mini');
      const grade = !ok ? 0 : st.miss === 0 ? (st.perfect >= M.hits - 1 ? 3 : 2) : st.miss === 1 ? 2 : 1;
      cb(grade, st.miss);
    };
    // moves the marker up to this moment (also called at the tap itself, so a tap is judged where the marker really is)
    const move = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - st.last) / 1000)); st.last = now;
      st.x += st.dir * dt * M.speed * (1 + st.hits * E.ramp);
      if (st.x > 1) { st.x = 1; st.dir = -1; } if (st.x < 0) { st.x = 0; st.dir = 1; }
    };
    const tick = (now) => {
      if (st.done) return;
      move(now);
      mk.style.left = `${st.x * 100}%`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    UIx.miniTap = () => {
      if (st.done) return;
      move(performance.now());
      const d = Math.abs(st.x - st.z);
      if (d <= M.zone / 2 + E.grace) {
        st.hits++; if (d <= M.zone / 6) st.perfect++;
        Sound.play(kind === 'dig' ? 'mine' : kind === 'crack' ? 'hitWood' : 'tap');
        bar.classList.remove('bad'); bar.classList.add('good'); setTimeout(() => bar.classList.remove('good'), 160);
        if (st.hits >= M.hits) return end(true);
        place();
      } else {
        st.miss++; Sound.play('denied');
        bar.classList.add('bad'); setTimeout(() => bar.classList.remove('bad'), 200);
        if (st.miss >= M.miss) return end(false);
      }
      dots();
    };
    UIx.miniQuit = () => { if (!st.done) end(false); };
  };

  /* ---------------------------------------------------------------- the Gather button and its own frame work */
  const up = UIx.update, init = UIx.init;
  UIx.init = function () {
    if (this.built) return;
    init.call(this);
    onTap($('sGather'), () => { const w = Game.world, s = this.gatherSpot; if (this.act) this.res(this.act()); else if (s) this.res(Forage.gather(w, s)); });
    // the timing tap counts the moment a finger touches (not when it lifts), anywhere on the game but Give up
    $('sMini').addEventListener('pointerdown', (e) => {
      if (e.target.closest('#sMiniQuit')) return;
      e.preventDefault(); e.stopPropagation();
      const b = $('sMiniTap'); b.classList.add('pressed'); setTimeout(() => b.classList.remove('pressed'), 110);
      if (this.miniTap) this.miniTap();
    });
    onTap($('sMiniQuit'), () => this.miniQuit && this.miniQuit());
    onTap($('sJourBtn'), () => this.openJournal());
    onTap($('sJourClose'), () => this.close('sJour'));
  };
  UIx.update = function (w, h) {
    up.call(this, w, h);
    const on = Survival.on(w), S = Survival.S(w);
    const s = on && h && !(h.down > 0) && !S.sleeping ? Forage.near(w, h) : null;
    this.gatherSpot = s; this.act = null;
    this.set('sGather', 'hidden', !s);
    if (s) {
      const p = PLANTS[s.p], verb = { pick: 'Pick', climb: 'Climb', dig: 'Dig', wade: 'Wade', thorn: 'Pick', bees: 'Take', crack: 'Crack' }[p.get];
      this.set('sGatherTxt', 'text', `${verb} ${p.name}`);
      if (!S.tips.gather) { S.tips.gather = 1; NinjaUI.tip('A plant! Tap Gather. Some need a timing game: tap when the marker is in the green. Taste plants in the Bag to learn about them.', 5200); }
    }
    if (on) {
      const F = Forage.F(w);
      this.set('sSick', 'hidden', !(F.sick.gut > 0 || F.sick.pois > 0));
      this.set('sSick', 'text', F.sick.pois > 0 ? '\u2620 Poisoned' : '\ud83e\udd22 Upset stomach');
      this.set('sFed', 'hidden', !h || !h.wellFed);
    }
  };
  // the Bag opens with every part of it: food, plants, the gourd, nutrients and sickness
  UIx.openBag = function () {
    const w = Game.world, S = Survival.S(w); if (!S || !S.on) return;
    const F = Forage.F(w), W = w.quest, h = Ninja.hero(w), list = $('sBagList');
    list.replaceChildren();
    const head = (t) => { const e = document.createElement('h4'); e.className = 'sBagH'; e.textContent = t; list.appendChild(e); };
    const row = (title, sub, btns, icon) => {
      const r = document.createElement('div'); r.className = 'qsRow';
      if (icon) { icon.classList.add('sIco'); r.appendChild(icon); }
      const t = document.createElement('div'); t.className = 'sTx'; t.innerHTML = '<b></b><span></span>';
      t.querySelector('b').textContent = title; t.querySelector('span').textContent = sub;
      r.appendChild(t);
      const bx = document.createElement('div'); bx.className = 'sBtns';
      for (const [label, can, fn, cls] of btns) {
        const b = document.createElement('button'); b.className = 'btn ' + (cls || 'gold'); b.textContent = label; b.disabled = !can;
        onTap(b, () => { this.res(fn()); if (!$('sBag').hidden) this.openBag(); });
        bx.appendChild(b);
      }
      r.appendChild(bx); list.appendChild(r);
    };
    // nutrients
    const nut = document.createElement('div'); nut.className = 'sNut';
    for (const k of NUTS) {
      const v = F.nut[k], d = document.createElement('div'); d.className = 'sNutR' + (F.lack[k] > FCFG.lackAfter ? ' lack' : v < 20 ? ' low' : '');
      d.innerHTML = `<span>${k[0].toUpperCase() + k.slice(1)}</span><b><i style="width:${v.toFixed(0)}%"></i></b>`;
      nut.appendChild(d);
    }
    list.appendChild(nut);
    const sick = [F.sick.pois > 0 ? `Poisoned (${Math.ceil(F.sick.pois)} s)` : '', F.sick.gut > 0 ? `Upset stomach (${Math.ceil(F.sick.gut)} s)` : ''].filter(Boolean).join(' \u00b7 ');
    if (sick) { const e = document.createElement('p'); e.className = 'sSickP'; e.textContent = `${sick}. A Cleansing plant helps; rest and water help.`; list.appendChild(e); }
    head('Food');
    for (const id in SCFG.food) {
      const Fd = SCFG.food[id], n = S.bag[id] || 0;
      const btns = [['Eat', n > 0, () => Survival.eat(w, id)]];
      if (W.village >= 0) btns.push([`Buy \u00b7 ${Fd.cost}`, W.coins >= Fd.cost, () => Survival.buyFood(w, id), 'plain']);
      if (n > 0 || W.village >= 0) row(`${Fd.name} \u00d7 ${n}`, `${Fd.say} Hunger +${Fd.hunger}.`, btns);
    }
    const plants = Object.keys(S.bag).filter((k) => k[0] === 'p' && S.bag[k] > 0).map((k) => +k.slice(1));
    if (plants.length) head('Plants');
    for (const id of plants) {
      const p = PLANTS[id], j = Forage.jr(w, id), n = S.bag['p' + id], fr = F.fresh['p' + id];
      const left = fr && fr.length ? Math.max(0, (FCFG.shelf[p.rot] * QCFG.dayLen - (W.time - fr[0])) / QCFG.dayLen) : null;
      const know = this.knows(w, id);
      row(`${p.name} \u00d7 ${n}`, `${know}${left !== null ? ` \u00b7 oldest rots in ${left < 1 ? Math.max(1, Math.round(left * 24)) + ' h' : left.toFixed(1) + ' days'}` : ''}`,
        [['Eat', true, () => Survival.eat(w, 'p' + id)], ['Taste', true, () => Forage.taste(w, id), 'plain']], PlantDraw.icon(id, 40));
      void j;
    }
    for (const f of this.bagParts || []) f.call(this, w, row, head);
    head('Water');
    const g = F.gourd;
    row('Drink here', Survival.canDrink(w, h) ? (W.village >= 0 ? 'A clean village well.' : 'River or lake water: it may make you sick.') : 'Stand by a river, lake or village well.', [['Drink', Survival.canDrink(w, h), () => Survival.drink(w)]]);
    if (g.has) row(`Gourd (${g.n}/${Camp.gourdCap(w)})`, g.n ? (g.raw ? 'River water: it may upset your stomach.' : 'Clean water.') : 'Empty. Fill it at water.', [['Drink', g.n > 0, () => Forage.sip(w)], ['Fill', Survival.canDrink(w, h), () => Forage.fill(w), 'plain']]);
    else if (W.village >= 0) row('Gourd', `Carries ${FCFG.gourd} drinks. ${FCFG.gourdCost} coins.`, [[`Buy \u00b7 ${FCFG.gourdCost}`, W.coins >= FCFG.gourdCost, () => Forage.buyGourd(w)]]);
    head('Rest');
    row('Sleep', W.village >= 0 || W.shrine >= 0 ? 'A safe place to rest.' : 'Out in the open: monsters may find you.', [['Sleep', true, () => { const r = Survival.sleep(w); if (r === true) this.close('sBag'); return r; }]]);
    $('sBagSub').textContent = `Hunger ${Math.round(S.hunger)} \u00b7 Thirst ${Math.round(S.thirst)} \u00b7 Sleep ${Math.round(S.sleep)} \u00b7 Warmth ${Math.round(S.warmth)} \u00b7 Coins ${W.coins}`;
    this.open('sBag');
  };
  /** What the player has learned about a plant, in a few words. */
  UIx.knows = function (w, id) {
    const p = PLANTS[id], j = Forage.jr(w, id), bits = [];
    if (j.safe === -1) bits.push('POISONOUS');
    else if (j.safe === 1) bits.push(Forage.real(w, id) === 'med' ? 'safe' : 'safe to eat');
    if (j.props.length) bits.push(j.props.map((k) => PROPS[k]).join(', '));
    if (p.kind === 'useful') bits.push('not food');
    return bits.length ? bits.join(' \u00b7 ') : 'Unknown: taste it to learn more';
  };
  /* ---------------------------------------------------------------- the journal */
  UIx.openJournal = function () {
    const w = Game.world, list = $('sJourList'); list.replaceChildren();
    let seen = 0;
    const groups = [['Food plants', 'food'], ['Medicine plants', 'med'], ['Look-alikes', 'twin'], ['Useful plants', 'useful']];
    for (const [title, kind] of groups) {
      const h = document.createElement('h4'); h.textContent = title; list.appendChild(h);
      const grid = document.createElement('div'); grid.className = 'sJGrid'; list.appendChild(grid);
      for (const p of PLANTS.filter((q) => q.kind === kind)) {
        const j = Forage.jr(w, p.id), card = document.createElement('div');
        card.className = 'sJCard' + (j.seen ? '' : ' unseen') + (j.safe === -1 ? ' bad' : '');
        if (j.seen) seen++;
        const ic = PlantDraw.icon(p.id, 44); if (!j.seen) ic.style.filter = 'brightness(0) opacity(.35)';
        card.appendChild(ic);
        const t = document.createElement('div'); t.innerHTML = '<b></b><span></span><small></small>';
        t.querySelector('b').textContent = j.seen ? p.name : '???';
        t.querySelector('span').textContent = j.seen ? this.knows(w, p.id) : 'Not found yet';
        t.querySelector('small').textContent = j.seen ? (j.from.length ? `Learned by: ${j.from.join(', ')}` : p.where.split('. ')[0] + '.') : `Grows in: ${p.lands.map((L) => QUEST.lands[L].name).join(', ')}`;
        card.appendChild(t); grid.appendChild(card);
      }
    }
    $('sJourSub').textContent = `${seen} of ${PLANTS.length} plants found. What plants do changes every journey.`;
    this.open('sJour');
  };
  const open = UIx.open, close = UIx.close;
  UIx.open = function (id) { $('sJour').hidden = id !== 'sJour'; open.call(this, id); };
  UIx.close = function (id) { $(id).hidden = true; if ($('sBag').hidden && $('sBook').hidden && $('sJour').hidden) Game.resume('surv'); };
  // the library page shows what you have learned about a plant (never more)
  const page = UIx.page;
  UIx.page = function (n) {
    page.call(this, n);
    const pg = SLIB[n], w = Game.world;
    const pic = $('sPgPic'); pic.replaceChildren();
    if (pg && pg.plant !== undefined) {
      pic.appendChild(PlantDraw.icon(pg.plant, 72));
      if (w && Survival.on(w)) $('sPgTip').textContent = `What you know this journey: ${this.knows(w, pg.plant)}.`;
    }
  };
}

/* ---------------------------------------------------------------- library pages for phase 2 */
SLIB.push(
  { ch: 'Food and nutrition', t: 'The five nutrients', p: 'Your body needs protein, fat, energy, vitamins and minerals. Each store falls by half every day. The Bag shows all five. A store below 20 for half a day starts to hurt you.', tip: 'Mix your food: fruit and greens for vitamins, nuts and fish for protein and fat, roots and rice for energy.' },
  { ch: 'Food and nutrition', t: 'Lacking a nutrient', p: 'No protein: weaker strikes and slow healing. No fat: you get cold quickly. No energy: sprinting tires you fast. No vitamins: wounds heal slowly and spirits sink. No minerals: cramps and slow Ki.', tip: 'Check the five bars in the Bag every morning.' },
  { ch: 'Food and nutrition', t: 'Well fed', p: 'When all five nutrients are at half or more, you are Well Fed: you heal faster and your Ki returns faster. A small green "Well fed" badge appears under your bars.', tip: '' },
  { ch: 'Food and nutrition', t: 'Rotting', p: 'Fresh plants rot: mushrooms in about a day, fruit, greens and roots in about two, medicine herbs in about three. The Bag shows when the oldest will rot. Rice balls, dried fish and pickled plums keep. Useful plants never rot.', tip: 'Eat the freshest finds first, and do not gather more than you can eat.' },
  { ch: 'Water', t: 'Clean and dirty water', p: 'Village wells are clean. River, lake and pond water may give you an upset stomach (about one drink in three). Boiling makes it safe: that comes with your camp fire.', tip: 'Fill your gourd at village wells.' },
  { ch: 'Water', t: 'The gourd', p: 'The gourd carries three drinks. You start with one. Tap Fill when you stand by water, and Drink from it anywhere through the Bag. If you fill it with river water the whole gourd is unsafe until you empty it.', tip: 'Lost it? Villages sell new ones.' },
  { ch: 'Plants', t: 'Gathering plants', p: 'Fifty kinds of plants grow across the five lands, in small patches. Walk up to one and tap the green Gather button. Herbs are picked by hand; fruit trees need climbing, roots need digging, and some plants have thorns, bees or leeches. A picked plant grows back after two or three days.', tip: 'Ripe plants glint now and then. Some only appear at certain times.' },
  { ch: 'Plants', t: 'The timing games', p: 'Climbing, digging, wading, picking among thorns or bees, and cracking shells are one-thumb timing games. A marker sweeps across a bar: tap anywhere on the big pad when it is inside the green. Gold in the middle is perfect. A perfect run gives three plants; a clumsy one gives one. Missing too often fails, and some misses hurt.', tip: 'Watch the marker\u2019s speed: it gets faster as you go.' },
  { ch: 'Plants', t: 'Plants change every journey', p: 'The names and looks of the plants never change, but what each medicine plant does, and which plant of each look-alike pair is poisonous, is different in every journey. What you learned last time may be wrong now.', tip: 'Start each journey by tasting carefully.' },
  { ch: 'Plants', t: 'Tasting', p: 'In the Bag, tap Taste to take a tiny bite. It uses one plant and tells you one thing: whether a food plant is safe or poisonous, or one property of a medicine plant (Binding, Cooling, Warming, Cleansing, Numbing, Soothing, Strengthening or Toxic). Tasting a poison makes you a little sick, never as sick as eating it.', tip: 'Taste before you eat anything you are not sure of.' },
  { ch: 'Plants', t: 'Look-alikes and poison', p: 'Ten pairs of plants look almost the same: Moonpear and False Moonpear, Rain Morel and Gravecap, Ember Plum and Bloodplum, Valley Cress and Wolfcress, Bog Lotus Root and Mire Lotus, Sunfig and Snakefig, Snowberry and Shadeberry, Cloudroot and Hollowroot, Ghostbell and Mourningbell, Glowgrape and Witchgrape. In each pair one is poisonous, and which one changes every journey. Look closely: each look-alike has one small difference (a blush, darker cap, extra thorns, jagged leaves, a purple stem, stripes, a blue tint or a dark rim).', tip: 'Taste one first. Once you know, your journal remembers.' },
  { ch: 'Plants', t: 'Medicine plants', p: 'Fifteen plants carry hidden properties. Eaten raw, some show at once: Warming warms you, Cooling cools, Soothing lifts your mood, Strengthening refills stamina, Cleansing settles a sick stomach, Toxic poisons. Their real use, mixing cures for wounds and illness, comes with the body chart.', tip: 'Learn which plant is Cleansing early: it helps with bad water and poison.' },
  { ch: 'Plants', t: 'Useful plants', p: 'Ten plants are not food but make things: rope, resin, soap, dye, tinder, paper, wax, needles, bamboo flasks and soft lining. Gather them now: you will need them to build your camp.', tip: '' },
  { ch: 'Sickness', t: 'Upset stomach', p: 'From bad water or raw yam. For a while you get hungry and thirsty faster, tire quickly and feel low. It passes with time. A Cleansing plant shortens it.', tip: 'Drink clean water and rest.' },
  { ch: 'Sickness', t: 'Poisoned', p: 'From eating a poisonous plant. You lose health for about two minutes and cannot heal, and you lose water and food when you are sick. It can kill a weak ninja. A Cleansing plant shortens it.', tip: 'Never eat an unknown look-alike when your health is low.' },
  { ch: 'Learning', t: 'The journal', p: 'Tap Journal in the Bag. It shows every plant you have found, with a picture, what you know about it in this journey, and how you learned it. Unfound plants show only which lands they grow in.', tip: '' },
  { ch: 'Learning', t: 'Notes in chests', p: 'Old chests sometimes hold a torn note with one plant\u2019s secret for this journey: whether it is poisonous, or one of its properties. It goes straight into your journal.', tip: 'Open every chest you find.' },
);
for (const p of PLANTS) {
  const how = { pick: 'Picked by hand.', climb: 'Climb the tree (timing game).', dig: 'Dig it up (timing game).', wade: 'Wade in and pull (timing game; leeches).', thorn: 'Pick between the thorns (timing game; cuts).', bees: 'Take it while the bees look away (timing game; stings).', crack: 'Crack the shell (timing game).' }[p.get];
  const kind = { food: 'Food plant.', med: 'Medicine plant: what it does changes every journey.', twin: `Look-alike of ${p.twin !== undefined ? PLANTS[p.twin].name : ''}: one of the two is poisonous this journey.`, useful: 'Useful plant (not food).' }[p.kind];
  const twin = p.kind !== 'twin' && p.twin !== undefined ? ` Its look-alike is ${PLANTS[p.twin].name}: one of the two is poisonous this journey.` : '';
  SLIB.push({ ch: 'Plants A\u2013Z', t: p.name, plant: p.id, p: `${kind} Lands: ${p.lands.map((L) => QUEST.lands[L].name).join(', ')}. ${p.where} ${how}${twin}`, tip: '' });
}
// the A to Z chapter in alphabetical order
{
  const az = SLIB.filter((pg) => pg.ch === 'Plants A\u2013Z').sort((a, b) => a.t.localeCompare(b.t));
  const rest = SLIB.filter((pg) => pg.ch !== 'Plants A\u2013Z');
  SLIB.length = 0; SLIB.push(...rest, ...az);
}
{
  const enter = NinjaUI.enter;
  NinjaUI.enter = function (w) { for (const p of ['sJour', 'sMini', 'sGather', 'sSick', 'sFed', 'sCamp', 'sCampBtn', 'sBody', 'sMix', 'sBodyBtn', 'sSeason', 'sHeavy', 'sPet', 'sLesson']) $(p).hidden = true; $('game').style.filter = ''; Game.resume('mini'); return enter.call(this, w); };
}
