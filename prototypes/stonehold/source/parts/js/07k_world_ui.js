/* ============================== NINJA QUEST · WORLD SCREENS ============================== */
/* Season, heavy-load and companion chips, the teacher's lesson card, taming, and the Bag's
   Team, Skills and Market sections, plus their library pages. */
{
  const UIx = SurvivalUI;
  // practice makes the timing games easier
  const mini = UIx.mini;
  UIx.mini = function (kind, name, cb) {
    const w = Game.world, base = MINI[kind], k = w && w.quest && Survival.on(w) ? WorldS.ease(w, kind) : 1;
    if (k > 1 && base) MINI[kind] = Object.assign({}, base, { zone: Math.min(0.6, base.zone * k) });
    const r = mini.call(this, kind, name, cb);
    if (base) MINI[kind] = base;
    return r;
  };
  const init = UIx.init;
  UIx.init = function () {
    if (this.built) return;
    init.call(this);
    onTap($('sLessonSkip'), () => UI.confirm('Skip the teacher\u2019s lessons?', 'You can read everything in the Book later.', () => { const w = Game.world; if (Survival.on(w)) WorldS.X(w).lesson = 99; }));
  };
  const up = UIx.update;
  UIx.update = function (w, h) {
    up.call(this, w, h);
    const on = Survival.on(w) && h, X = on ? WorldS.X(w) : null;
    if (!on) { for (const id of ['sSeason', 'sHeavy', 'sPet', 'sLesson']) this.set(id, 'hidden', true); return; }
    const se = SEASONS[WorldS.season(w)];
    this.set('sSeason', 'hidden', false); this.set('sSeason', 'text', `${se[1]} ${se[0]}`);
    this.set('sHeavy', 'hidden', !h.heavy); if (h.heavy) this.set('sHeavy', 'text', `Heavy ${Math.round(WorldS.load(w))}/${WorldS.cap()}`);
    const p = X.pet;
    this.set('sPet', 'hidden', !(p && p.kind === 'dog' && p.prey));
    if (p && p.kind === 'dog' && p.prey) { const a = Math.atan2((Math.sin(p.prey.a) + Math.cos(p.prey.a)) * 16, (Math.cos(p.prey.a) - Math.sin(p.prey.a)) * 32); this.set('sPetA', 'transform', `rotate(${a.toFixed(2)}rad)`); this.set('sPetT', 'text', `${p.prey.name} ${p.prey.d}`); }
    const L = X.lesson < LESSONS.length ? LESSONS[X.lesson] : null;
    this.set('sLesson', 'hidden', !L || !!Survival.S(w).sleeping);
    if (L) { this.set('sLessonH', 'text', `Teacher Oren \u00b7 lesson ${X.lesson + 1} of ${LESSONS.length}`); this.set('sLessonT', 'text', `${L[0]}: ${L[1]}`); }
    // taming a calm wild dog
    const S = Survival.S(w);
    if (h.down > 0 || S.sleeping || X.pet || Hunt.carcass(w, h) || Camp.nearest(w, h, 1.7)) return;
    const dog = WorldS.tameNear(w, h);
    if (dog && S.bag.a_meat > 0) { this.act = () => WorldS.tame(w, dog); this.set('sGather', 'hidden', false); this.set('sGatherTxt', 'text', 'Tame dog'); }
  };
  // the Bag: team, skills and the village market
  (UIx.bagParts || (UIx.bagParts = [])).push(function (w, row, head) {
    const S = Survival.S(w), X = WorldS.X(w), W = w.quest;
    const ps = Party.partners(w);
    if (ps.length) {
      head('Team');
      for (const p of ps) { const v = Math.round(X.ph[p.look] ?? 100); row(`${N3.LOOKS[p.look].name} \u00b7 food ${v}%`, v < 15 ? 'Starving: fights badly.' : v < WCFG.partnerEatAt ? 'Hungry.' : 'Fed.', [['Feed', v < 95, () => WorldS.feedPartner(w, p.look)]]); }
      row('Partners eat by themselves', X.autoFeed ? 'On: they take cooked, preserved or safe food from your bag when hungry.' : 'Off: feed them yourself.', [[X.autoFeed ? 'Turn off' : 'Turn on', true, () => { X.autoFeed = !X.autoFeed; return true; }, 'plain']]);
    }
    if (S.bag.salt > 0) row(`Salt \u00d7 ${S.bag.salt}`, 'Salt all raw meat and fish: it keeps for ever.', [['Salt', true, () => WorldS.salt(w)]]);
    head('Skills');
    for (const k in SKILLS) { const l = WorldS.level(w, k), xp = X.xp[k] || 0, nx = SKILL_XP[l]; row(`${SKILLS[k]} \u00b7 level ${l}`, nx !== undefined ? `${xp}/${nx} to level ${l + 1}. ${WorldS.perk(k, l)}` : `Mastered. ${WorldS.perk(k, l)}`, []); }
    if (X.pet) row(`${X.pet.name} the ${X.pet.kind}`, X.pet.kind === 'dog' ? 'Points to prey (paw chip), warns of predators and helps bring animals down.' : 'Circles above and marks ripe plants and animals near you.', []);
    if (W.village < 0) return;
    head('Village market: sell');
    const sell = Object.keys(SELL).filter((id) => S.bag['a_' + id] > 0);
    if (!sell.length) row('Nothing to sell', 'Villages buy meat, furs, hides, feathers, antlers, honey and more.', []);
    for (const id of sell) { const n = S.bag['a_' + id]; row(`${PARTS[id][0]} \u00d7 ${n}`, `${SELL[id]} coins each.`, [['Sell 1', true, () => WorldS.sell(w, 'a_' + id, 1), 'plain'], [`All \u00b7 ${SELL[id] * n}`, true, () => WorldS.sell(w, 'a_' + id, n)]]); }
    head('Village market: buy');
    for (const id in BUY) { const B = BUY[id]; if ((id === 'dog' || id === 'hawk') && X.pet) continue; if (id === 'cloak' && X.cloak) continue; row(B[0], B[2], [[`Buy \u00b7 ${B[1]}`, (W.coins || 0) >= B[1], () => WorldS.buy(w, id)]]); }
  });
  // the Bag shows how heavy it is
  const ob = UIx.openBag;
  UIx.openBag = function () { ob.call(this); const w = Game.world; if (Survival.on(w)) $('sBagSub').textContent += ` \u00b7 Load ${WorldS.load(w)}/${WorldS.cap()}`; };
}
SLIB.push(
  { ch: 'World', t: 'Teacher Oren\u2019s lessons', p: 'On your first night an old teacher shows you the basics, one lesson at a time (the card on the left): gather a plant, chop a tree, gather stones, build a fire pit, light it, cook, and sleep safely. Each lesson gives 5 coins. You can skip them.', tip: '' },
  { ch: 'World', t: 'Skills', p: 'Hunting, Herbalism, Cooking, Medicine and Crafting grow with practice, up to level 5. Higher levels make their timing games easier. Hunting 3: one more meat when butchering. Herbalism 4: perfect picks give one more. Cooking: stews fill more. Medicine: stronger cures. Crafting: tools last longer. See them in the Bag.', tip: '' },
  { ch: 'World', t: 'Carry weight', p: `You can carry ${WCFG.cap} weight without trouble. Wood weighs 1, stone 1.5, furs and hides 1, meat 0.6, plants 0.2. Above that you slow down, a lot when very heavy. The Bag shows your load. Keep things in a storage box at your camp.`, tip: 'A "Heavy" chip appears when you carry too much.' },
  { ch: 'World', t: 'Seasons', p: 'Each season lasts three days: Spring (plants grow back fast, more animals), Summer (warm days, the canyon is scorching), Autumn (harvest: every plant gives one more) and Winter (most food plants stop growing, fewer animals, and the cold bites hard outside). The chip on the left shows the season.', tip: 'Dry, smoke or salt meat in autumn for the winter.' },
  { ch: 'World', t: 'Trading', p: 'In a village, the Bag has a market. Sell meat, furs, hides, feathers, antlers, honey and other parts for coins. Buy salt, seeds, a warm cloak, iron tools, arrows, a needle, a hunting dog or a hawk.', tip: 'Spirit antlers and storm feathers sell for a lot.' },
  { ch: 'World', t: 'Salt', p: 'Buy salt in a village. In the Bag, tap Salt: all your raw meat and fish become salted, and never rot. Salty food makes you thirsty.', tip: '' },
  { ch: 'World', t: 'Warm cloak and iron tools', p: 'A warm cloak (40 coins) is worn for good: cold nights and winter take much less of your warmth. An iron knife or axe lasts three times as long as a stone one; the iron axe also cuts one more wood.', tip: '' },
  { ch: 'World', t: 'Animal tracks', p: 'Animals leave footprints as they go: hooves for deer and boars, paws for dogs, wolves and bears, little forks for birds, wavy lines for snakes. Dark red tracks belong to predators. Follow fresh tracks to find prey; turn back from red ones.', tip: 'Tracks fade after a couple of minutes.' },
  { ch: 'World', t: 'Partners eat', p: 'Your partners get hungry too. They eat cooked or preserved meat, shop food, or plants you know are safe from your bag when they are hungry (you can turn this off and feed them yourself in the Bag). A starving partner fights badly.', tip: '' },
  { ch: 'World', t: 'Ninja arts for survival', p: 'Fire arts light a nearby fire pit without tinder. Water arts fill your gourd with clean water. Wind arts dry the meat on a nearby rack at once. Stone Wall raises a shelter where you stand: safe for half a day. Healing Lotus mends a cut, sprain, burn, rash or stomach ache. The Spirit Fox brings down a small animal for you.', tip: '' },
  { ch: 'World', t: 'Hunting dog', p: 'Buy a hunting dog in a village, or tame a wild dog: when a calm one is near and you carry raw meat, tap Tame dog (it may take a few tries). Your dog follows you, the paw chip points to the nearest prey, it growls when predators are close, and it bites what you hunt.', tip: '' },
  { ch: 'World', t: 'Hawk', p: 'Buy a hawk in a village. It circles above you and marks ripe plants near you with golden rings, and the nearest animal with a "!".', tip: 'You can have one companion: a dog or a hawk.' },
);
