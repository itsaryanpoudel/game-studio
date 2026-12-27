/* ============================== NINJA QUEST · SURVIVAL SCREEN ============================== */
/* The six bars under the ninja's portrait, the Sprint and Drink buttons, the Bag (food,
   sleep, water), the sleeping screen, the end of a journey, the question old journeys are
   asked once, and the How to Play library (with an "I'm stuck" button). */

/** The library: every page has a chapter, a title, plain words and a "Try this" tip. Each phase adds pages. */
const SLIB = [
  { ch: 'First steps', t: 'Real survival', p: 'Your ninja must eat, drink, sleep and keep warm, as well as fight. Watch the six small bars under your portrait. If any of hunger, thirst or warmth runs out, you start losing health.', tip: 'Open the Bag to see your food. Villages sell more.' },
  { ch: 'First steps', t: 'One life', p: 'There is no coming back. When your ninja falls, a partner who is still standing takes over. Every fallen ninja is gone for good from this journey. When your whole team has fallen, the journey ends and its save is deleted.', tip: 'Keep partners fed and out of the worst fights: they are your extra lives.' },
  { ch: 'First steps', t: 'Moving and sprinting', p: 'Your ninja runs at a normal pace. Tap Sprint (above the thumb stick) to run much faster for a while. Sprinting uses stamina (the yellow bar), and makes you hungry and thirsty faster. Stamina comes back when you stop sprinting.', tip: 'Save your stamina for escaping danger.' },
  { ch: 'First steps', t: 'Day and night', p: 'A whole day lasts about 12 minutes. Night is dark, cold and full of hunters. Villages and shrines are safe and warm.', tip: 'Plan to reach a village before dusk.' },
  { ch: 'Bars and needs', t: 'Hunger', p: 'The meat icon. It empties in about one day. Below a quarter you move slower and your Ki stops coming back. When it is empty you lose health until you eat.', tip: 'Eat from the Bag. A rice ball fills about a third.' },
  { ch: 'Bars and needs', t: 'Thirst', p: 'The water drop. It empties faster than hunger: in a little over half a day. Red Canyon\u2019s sun makes you thirstier. When empty you lose health quickly.', tip: 'Stand next to a river, lake or a village well, then tap Drink.' },
  { ch: 'Bars and needs', t: 'Sleep', p: 'The moon. It empties in about a day and a half. When it runs out you collapse wherever you are. Sleep from the Bag: time passes quickly while you sleep, and you wake when rested in daylight or when monsters come near.', tip: 'Sleep in a village or at a shrine: out in the wild you may wake to an attack.' },
  { ch: 'Bars and needs', t: 'Warmth', p: 'The flame. Nights are cold everywhere, and Snowy Peaks are cold even by day. Villages and shrines warm you quickly. When warmth runs out you lose health.', tip: 'Do not cross Snowy Peaks at night without a place to warm up.' },
  { ch: 'Bars and needs', t: 'Stamina', p: 'The lightning bolt. Sprinting uses it. It refills by itself, more slowly when you are hungry, thirsty or cold.', tip: 'Stop sprinting a moment before it runs out.' },
  { ch: 'Bars and needs', t: 'Morale', p: 'The smile. It is high in villages, lower out in the wild, and lowest alone in the dark. Hunger, thirst and cold pull it down. When morale is very low your blows are weaker.', tip: 'A pickled plum, or a night in a village, lifts your spirit.' },
  { ch: 'Food and water', t: 'The Bag', p: 'Tap Bag (top right) to see your food. Tap Eat to eat. The Bag also has Sleep and Drink. The game pauses while the Bag is open.', tip: 'You start with three rice balls and one dried fish.' },
  { ch: 'Food and water', t: 'Buying food', p: 'Every village shop sells rice balls, dried fish and pickled plums for coins. You earn coins by defeating monsters.', tip: 'Dried fish is salty: drink after eating it.' },
  { ch: 'Food and water', t: 'Drinking', p: 'A Drink button appears when you stand next to a river, lake or pond, or anywhere in a village. Each drink fills about a third of the bar.', tip: 'Coming soon: river water can make you sick unless you boil it.' },
  { ch: 'Partners', t: 'Partners are extra lives', p: 'Your partners fight beside you. If your ninja falls, the next partner takes over and you carry on as them. A partner who falls is gone for good. Hunger, thirst and cold hurt partners too when the bars are empty.', tip: 'Recruit partners: each one is another chance.' },
  { ch: 'Old journeys', t: 'Journeys from before survival', p: 'A journey started before the survival rules asks once which rules to use. Switching gives full bars and a starting bag. Keeping the old rules means no hunger and coming back after falling, as before.', tip: 'New journeys always use the survival rules.' },
];

const SurvivalUI = {
  built: false, last: {},
  init() {
    if (this.built) return;
    this.built = true;
    const I = Ninja.input;
    onTap($('sSprint'), () => { if (Ninja.active() && Survival.on(Game.world)) { I.sprint = !I.sprint; Sound.play('select'); } });
    onTap($('sDrink'), () => this.res(Survival.drink(Game.world)));
    onTap($('sBagBtn'), () => this.openBag());
    onTap($('sBookBtn'), () => this.openBook());
    onTap($('sBagClose'), () => this.close('sBag'));
    onTap($('sBookClose'), () => this.close('sBook'));
    onTap($('sWake'), () => Survival.wake(Game.world, 'You get up.'));
    onTap($('sStuck'), () => this.stuck());
    $('sSearch').addEventListener('input', () => this.bookList($('sSearch').value));
  },
  res(r) { if (r !== true) { NinjaUI.tip(r, 2400); Sound.play('denied'); } },
  set(id, prop, v) { const key = id + prop; if (this.last[key] === v) return; this.last[key] = v; const el = $(id); if (prop === 'text') el.textContent = v; else if (prop === 'hidden') el.hidden = v; else if (prop === 'cls') el.classList.toggle(v[0], v[1]); else el.style.setProperty(prop, v); },
  /** Every frame of a Ninja Quest game. */
  update(w, h) {
    this.init();
    const S = Survival.S(w), on = Survival.on(w);
    this.set('sBars', 'hidden', !on); this.set('sSprint', 'hidden', !on); this.set('sBagBtn', 'hidden', !on);
    $('nHud').classList.toggle('surv', on);
    this.set('sBookBtn', 'hidden', !w.quest);
    if (!on) { this.set('sDrink', 'hidden', true); this.set('sSleepy', 'hidden', true); this.askOld(w); return; }
    for (const k of ['hunger', 'thirst', 'sleep', 'warmth', 'stamina', 'morale']) {
      this.set(`sB_${k}`, '--f', (S[k] / 100).toFixed(3));
      this.set(`sR_${k}`, 'cls', ['low', S[k] < 25]);
    }
    this.set('sSprint', 'cls', ['on', !!Ninja.input.sprint]);
    this.set('sDrink', 'hidden', !(h && !(h.down > 0) && S.thirst < 99 && Survival.canDrink(w, h)));
    this.set('sSleepy', 'hidden', !S.sleeping);
    if (S.sleeping) this.set('sSleepTxt', 'text', S.sleeping.collapse ? 'Collapsed from exhaustion\u2026' : S.sleeping.safe ? 'Sleeping safely\u2026' : 'Sleeping in the open\u2026');
    if (!this.welcomed && !S.tips.welcome) { this.welcomed = true; S.tips.welcome = 1; NinjaUI.tip('Real survival: eat, drink, sleep and keep warm (the six bars). One life: if your whole team falls, the journey ends. Tap Book for help.', 7000); }
  },
  /** A journey from before survival: asked once. */
  askOld(w) {
    const S = Survival.S(w);
    if (!S || !S.ask || this.asking) return;
    this.asking = true; S.ask = false;
    setTimeout(() => {
      UI.confirm('New: real survival', 'This journey began before the survival rules. Switch to them? You will need to eat, drink, sleep and keep warm, and you will have one life (partners take over when you fall). Choose No to keep playing by the old rules.', 'Switch to survival', () => { Survival.adopt(Game.world); NinjaUI.tip('Survival rules on. Good luck!', 3000); });
      // choosing No keeps the old rules; it is remembered with the next save
      Survival.keepOld(w);
      this.asking = false;
    }, 800);
  },

  /* ---------------------------------------------------------------- panels */
  open(id) {
    for (const p of ['sBag', 'sBook']) $(p).hidden = p !== id;
    Game.pause('surv');
    Ninja.input.mx = Ninja.input.my = 0; Ninja.input.strike = false;
    Sound.play('open');
  },
  close(id) { $(id).hidden = true; if ($('sBag').hidden && $('sBook').hidden) Game.resume('surv'); },
  openBag() {
    const w = Game.world, S = Survival.S(w); if (!S || !S.on) return;
    const list = $('sBagList'); list.replaceChildren();
    const row = (title, sub, label, can, fn) => {
      const r = document.createElement('div'); r.className = 'qsRow';
      const t = document.createElement('div'); t.innerHTML = '<b></b><span></span>';
      t.querySelector('b').textContent = title; t.querySelector('span').textContent = sub;
      const b = document.createElement('button'); b.className = 'btn gold'; b.textContent = label; b.disabled = !can;
      onTap(b, () => { this.res(fn()); this.openBag(); });
      r.append(t, b); list.appendChild(r);
    };
    const W = w.quest, h = Ninja.hero(w);
    for (const id in SCFG.food) {
      const F = SCFG.food[id], n = S.bag[id] || 0;
      row(`${F.name} \u00d7 ${n}`, `${F.say} Hunger +${F.hunger}${F.morale ? `, morale +${F.morale}` : ''}.`, 'Eat', n > 0, () => Survival.eat(w, id));
      if (W.village >= 0) row(`Buy ${F.name.toLowerCase()}`, `${F.cost} coins (you have ${W.coins}).`, `Buy \u00b7 ${F.cost}`, W.coins >= F.cost, () => Survival.buyFood(w, id));
    }
    row('Drink', Survival.canDrink(w, h) ? 'There is water here.' : 'Stand by a river, lake or village well.', 'Drink', Survival.canDrink(w, h), () => Survival.drink(w));
    row('Sleep', W.village >= 0 || W.shrine >= 0 ? 'A safe place to rest.' : 'Out in the open: monsters may find you.', 'Sleep', true, () => { const r = Survival.sleep(w); if (r === true) this.close('sBag'); return r; });
    $('sBagSub').textContent = `Hunger ${Math.round(S.hunger)} \u00b7 Thirst ${Math.round(S.thirst)} \u00b7 Sleep ${Math.round(S.sleep)} \u00b7 Warmth ${Math.round(S.warmth)}`;
    this.open('sBag');
  },

  /* ---------------------------------------------------------------- the library */
  openBook(page) {
    $('sSearch').value = '';
    this.bookList('');
    this.page(page ?? 0);
    this.open('sBook');
  },
  bookList(q) {
    const el = $('sBookList'); el.replaceChildren();
    q = (q || '').trim().toLowerCase();
    let ch = '';
    SLIB.forEach((pg, n) => {
      if (q && !(`${pg.t} ${pg.p} ${pg.ch}`.toLowerCase().includes(q))) return;
      if (pg.ch !== ch) { ch = pg.ch; const h = document.createElement('h4'); h.textContent = ch; el.appendChild(h); }
      const b = document.createElement('button'); b.className = 'sPg'; b.textContent = pg.t;
      onTap(b, () => this.page(n));
      el.appendChild(b);
    });
    if (!el.children.length) { const p = document.createElement('p'); p.textContent = 'Nothing found. Try another word.'; el.appendChild(p); }
  },
  page(n) {
    const pg = SLIB[n]; if (!pg) return;
    $('sPgCh').textContent = pg.ch; $('sPgT').textContent = pg.t; $('sPgP').textContent = pg.p; $('sPgTip').textContent = pg.tip || '';
  },
  /** "I'm stuck": looks at the situation and opens the page with the next step. */
  stuck() {
    const w = Game.world, S = Survival.S(w), h = w && Ninja.hero(w);
    const find = (t) => SLIB.findIndex((p) => p.t === t);
    let t = 'Real survival', extra = '';
    if (S && S.on) {
      const W = w.quest, food = Object.values(S.bag).reduce((a, b) => a + b, 0);
      if (S.thirst < 30) { t = 'Drinking'; extra = Survival.canDrink(w, h) ? 'There is water right here: tap Drink.' : 'Look on the map for blue water, or go to a village.'; }
      else if (S.hunger < 30 && food > 0) { t = 'The Bag'; extra = 'You have food in your Bag: open it and tap Eat.'; }
      else if (S.hunger < 30) { t = 'Buying food'; extra = W.village >= 0 ? 'You are in a village: buy food in the Bag or the shop.' : 'Your Bag is empty. Head for the nearest village (open the map).'; }
      else if (S.warmth < 30) { t = 'Warmth'; extra = 'Get to a village or a shrine to warm up.'; }
      else if (S.sleep < 30) { t = 'Sleep'; extra = 'Find a safe place and sleep from the Bag.'; }
      else if (Quest.sky(w).night && !(W.village >= 0)) { t = 'Day and night'; extra = 'It is night: the safest thing is to reach a village.'; }
      else { t = 'Real survival'; extra = 'You are doing fine. Follow your goal (the note under your team).'; }
    }
    const n = Math.max(0, find(t));
    this.page(n);
    if (extra) $('sPgTip').textContent = `Right now: ${extra}`;
  },

  /* ---------------------------------------------------------------- the end of a journey */
  journeyOver(w) {
    const N = w.ninja, W = w.quest;
    Game.pause('over');
    $('nEndTitle').textContent = 'Your journey has ended';
    $('nEndWhy').textContent = 'Your whole team has fallen. This journey\u2019s save is gone.';
    $('nEnd').classList.remove('win');
    const rows = [['Days survived', W.day], ['Level', W.lvl || 1], ['Monsters slain', N.kills], ['Lands seen', `${W.landsSeen.filter(Boolean).length} of 5`], ['Fallen', (W.surv.fallen || []).map((l) => N3.LOOKS[l].name).join(', ')]];
    const t = $('nEndTable'); t.innerHTML = '';
    for (const [k, v] of rows) { const tr = document.createElement('tr'); const a = document.createElement('td'), b = document.createElement('td'); a.textContent = k; b.textContent = v; tr.append(a, b); t.appendChild(tr); }
    $('nEndAgain').hidden = true;
    $('nEnd').hidden = false;
  },
};

/* ---------------------------------------------------------------- hooks */
{
  const up = NinjaUI.update, enter = NinjaUI.enter;
  NinjaUI.update = function (w, h) { up.call(this, w, h); if (w.quest) SurvivalUI.update(w, h); else { $('sBookBtn').hidden = true; $('sBars').hidden = true; $('sSprint').hidden = true; $('sBagBtn').hidden = true; $('sDrink').hidden = true; $('nHud').classList.remove('surv'); } };
  NinjaUI.enter = function (w) { $('nEndAgain').hidden = false; SurvivalUI.last = {}; SurvivalUI.welcomed = false; for (const p of ['sBag', 'sBook', 'sSleepy']) $(p).hidden = true; Game.resume('surv'); return enter.call(this, w); };
}
