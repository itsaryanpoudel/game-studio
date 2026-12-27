/* ============================== NINJA QUEST · CAMP SCREEN ============================== */
/* The Camp panel (materials, building, crafting and repairing tools), the panel for each camp
   building, the action button for chopping, stones and shooting, and the camp library pages. */
Object.assign(MINI, {
  chop: { title: 'Chop', how: 'Tap in the green, in rhythm, to cut the tree.', hits: 3, miss: 3, speed: 1.0, zone: 0.24, icon: '\ud83e\ude93' },
  chopAxe: { title: 'Chop with your axe', how: 'Tap in the green, in rhythm.', hits: 3, miss: 3, speed: 0.9, zone: 0.32, icon: '\ud83e\ude93' },
  cook: { title: 'Cook', how: 'Take it off the fire at the right moment: tap in the green (gold is perfect). Miss and some burns.', hits: 1, miss: 1, speed: 0.6, zone: 0.22, icon: '\ud83c\udf56' },
  throw: { title: 'Shoot', how: 'Hold steady: tap when the marker is in the green to hit.', hits: 1, miss: 1, speed: 1.5, zone: 0.16, icon: '\ud83c\udff9' },
});
{
  const UIx = SurvivalUI;
  // tools make the timing games easier (and wear)
  const mini = UIx.mini;
  UIx.mini = function (kind, name, cb) {
    const w = Game.world, base = MINI[kind];
    const tool = kind === 'dig' ? 'stick' : kind === 'fish' ? 'rod' : null;
    if (tool && w && Survival.on(w) && Camp.tool(w, tool)) {
      MINI[kind] = Object.assign({}, base, { zone: base.zone * (tool === 'rod' ? 1.6 : 1.4), title: base.title + (tool === 'rod' ? ' (rod)' : ' (digging stick)') });
      mini.call(this, kind, name, (g, m) => { if (g) Camp.wear(w, tool); if (tool === 'rod' && g) Hunt.give(w, 'fish', 1); cb(g, m); });
      MINI[kind] = base;
      return;
    }
    return mini.call(this, kind, name, cb);
  };
  const init = UIx.init;
  UIx.init = function () {
    if (this.built) return;
    init.call(this);
    onTap($('sCampBtn'), () => this.openCamp());
    onTap($('sCampClose'), () => this.close('sCamp'));
  };
  const open = UIx.open, close = UIx.close;
  UIx.open = function (id) { $('sCamp').hidden = id !== 'sCamp'; open.call(this, id); };
  UIx.close = function (id) { $(id).hidden = true; if ($('sBag').hidden && $('sBook').hidden && $('sJour').hidden && $('sCamp').hidden) Game.resume('surv'); };
  /** A list panel: rows of text with buttons that act and then redraw the panel. */
  UIx.panel = function (title, sub, fill) {
    const list = $('sCampList'); list.replaceChildren();
    $('sCampT').textContent = title; $('sCampSub').textContent = typeof sub === 'function' ? sub() : sub;
    const redraw = () => { if (!$('sCamp').hidden) this.panel(title, sub, fill); };
    const head = (t) => { const e = document.createElement('h4'); e.className = 'sBagH'; e.textContent = t; list.appendChild(e); };
    const row = (t1, t2, btns) => {
      const r = document.createElement('div'); r.className = 'qsRow';
      const t = document.createElement('div'); t.className = 'sTx'; t.innerHTML = '<b></b><span></span>';
      t.querySelector('b').textContent = t1; t.querySelector('span').textContent = t2; r.appendChild(t);
      const bx = document.createElement('div'); bx.className = 'sBtns';
      for (const [label, can, fn, cls] of btns) { const b = document.createElement('button'); b.className = 'btn ' + (cls || 'gold'); b.textContent = label; b.disabled = !can; onTap(b, () => { const r2 = fn(); this.res(r2); if (r2 === true && $('sMini').hidden) redraw(); else if (r2 === true) this.close('sCamp'); }); bx.appendChild(b); }
      r.appendChild(bx); list.appendChild(r);
    };
    fill(row, head);
    this.open('sCamp');
  };
  const cost = (c) => c.map(([k, n]) => `${n} ${Forage.item(k).name.toLowerCase()}`).join(', ');
  UIx.openCamp = function () {
    const w = Game.world; if (!Survival.on(w)) return;
    const S = Survival.S(w), C = Camp.C(w);
    const mats = () => `Wood ${S.bag.m_wood || 0} \u00b7 Stone ${S.bag.m_stone || 0} \u00b7 Rope ${S.bag.m_rope || 0} \u00b7 Resin ${S.bag.m_resin || 0}`;
    this.panel('Camp', mats(), (row, head) => {
      head('Make materials');
      row('Twist rope', '2 Hempvine make 1 rope.', [['Make', Camp.has(w, 'p' + PIDX['Hempvine'], 2), () => Camp.twist(w)]]);
      row('Gather resin', '1 Pitch Pine gives 2 resin.', [['Make', Camp.has(w, 'p' + PIDX['Pitch Pine'], 1), () => Camp.render(w)]]);
      head('Build (out in the wild, in front of you)');
      for (const id in CAMP) { const B = CAMP[id]; row(B[0], `${B[2]} Needs: ${cost(B[1])}.`, [[B[3] ? 'Upgrade' : 'Build', Camp.canPay(w, B[1]), () => { const r = Camp.build(w, id); if (r === true) this.close('sCamp'); return r === true ? 'Built.' : r; }]]); }
      head('Tools');
      for (const id in TOOLS) {
        const T = TOOLS[id], have = C.tools[id] || 0;
        const state = id === 'arrows' ? `You have ${have}.` : id === 'torch' ? `You have ${have}.` : have > 0 ? (T[1] ? `Wear: ${have}/${T[1]} uses left.` : 'You have one.') : 'You have none.';
        const btns = [['Craft', Camp.canPay(w, T[2]), () => Camp.craft(w, id)]];
        if (T[1] && id !== 'arrows' && id !== 'torch' && have > 0 && have < T[1]) btns.push(['Repair', true, () => Camp.repair(w, id), 'plain']);
        row(T[0], `${T[3]} ${state} Needs: ${cost(T[2])}.`, btns);
      }
    });
  };
  /** The panel for one camp building. */
  UIx.openThing = function (c) {
    const w = Game.world, B = CAMP[c.type];
    this.panel(B[0], B[2], (row, head) => {
      if (c.type === 'fire') {
        row(`Wood in the fire: ${Math.ceil(c.wood)}/${CCFG.fireWood}`, c.lit ? 'Burning. Each piece lasts about a quarter of a day.' : 'Not lit.', [['Add wood', Camp.has(w, 'm_wood', 1), () => Camp.feed(w, c)], [c.lit ? 'Burning' : 'Light', !c.lit, () => Camp.light(w, c), 'plain']]);
        row('Cook', 'Cook all raw meat, fish and Bitter Yam (a timing game).', [['Cook', c.lit, () => Camp.cook(w, c)]]);
        row('Boil water', 'Make the water in your gourd safe.', [['Boil', c.lit, () => Camp.boil(w, c)]]);
        row('Cook a stew', 'Meat or fish, one drink of water and up to two safe food plants: filling and warming.', [['Cook', c.lit, () => Medicine.stew(w)]]);
      } else if (c.type === 'dryrack' || c.type === 'smokerack') {
        const ready = c.hang.filter((x) => x.done).length;
        row(`Hanging: ${c.hang.length} (ready ${ready})`, c.type === 'smokerack' ? 'Needs a lit fire right beside it.' : 'Dries in half a day.', [['Hang meat', true, () => Camp.hang(w, c)], ['Take', ready > 0, () => Camp.takeRack(w, c), 'plain']]);
      } else if (c.type === 'garden') {
        if (c.plant >= 0) { const left = CCFG.gardenTime * QCFG.dayLen - (w.quest.time - c.at); row(`Growing: ${PLANTS[c.plant].name}`, left > 0 ? `Ripe in ${(left / QCFG.dayLen).toFixed(1)} days.` : 'Ripe!', [['Harvest', left <= 0, () => Camp.harvest(w, c)]]); }
        else { const S = Survival.S(w); const seeds = Object.keys(S.bag).filter((k) => k[0] === 'p' && S.bag[k] > 0 && Forage.real(w, +k.slice(1)) !== 'poison' && PLANTS[+k.slice(1)].kind !== 'useful').map((k) => +k.slice(1)); if (!seeds.length) row('Nothing to plant', 'Bring food or medicine plants from your journeys.', []); for (const id of seeds) row(PLANTS[id].name, 'Plant one; in two days it gives three.', [['Plant', true, () => Camp.plantSeed(w, c, id)]]); }
      } else if (c.type === 'hive') row(`Honey: ${c.honey}`, 'The bees make honey every day (up to 3).', [['Take honey', c.honey > 0, () => Camp.takeHoney(w, c)]]);
      else if (c.type === 'box' || c.type === 'cabin') { const C = Camp.C(w), n = Object.values(C.box).reduce((a, b) => a + b, 0); row(`Stored: ${n} things`, 'Materials, parts and food that keeps. Fresh food cannot be stored.', [['Store all', true, () => Camp.store(w)], ['Take all', n > 0, () => Camp.takeAll(w), 'plain']]); }
      if (c.type === 'leanto' || c.type === 'hut' || c.type === 'cabin' || c.type === 'bed') row('Sleep here', c.type === 'leanto' ? 'Warmer, but not fully safe.' : 'Safe sleep.', [['Sleep', true, () => { const r = Survival.sleep(w); if (r === true) this.close('sCamp'); return r; }]]);
      if (c.type === 'leanto' || c.type === 'hut') { const up = c.type === 'leanto' ? 'hut' : 'cabin'; row(`Upgrade to ${CAMP[up][0].toLowerCase()}`, `Needs: ${cost(CAMP[up][1])}.`, [['Upgrade', Camp.canPay(w, CAMP[up][1]), () => Camp.build(w, up)]]); }
    });
  };
  // the action button: carcass first, then camp, plants, shooting, fishing, chopping, stones
  const up = UIx.update;
  UIx.update = function (w, h) {
    up.call(this, w, h);
    const S = Survival.S(w), on = Survival.on(w);
    this.set('sCampBtn', 'hidden', !on);
    if (!on || !h || h.down > 0 || S.sleeping) return;
    const btn = (label, fn) => { this.act = fn; this.set('sGather', 'hidden', false); this.set('sGatherTxt', 'text', label); };
    if (Hunt.carcass(w, h)) return;
    const c = Camp.nearest(w, h, 1.7);
    if (c) return btn(CAMP[c.type][0], () => { this.openThing(c); return true; });
    if (this.gatherSpot) return;
    const C = Camp.C(w);
    if (C.tools.bow > 0 && C.tools.arrows > 0 && !h.noBow) {
      let tgt = null, bd = 10; for (const u of w.units) if (u.wild && u.alive && !u.lurk && u.alt < 1) { const d = Math.hypot(u.x - h.x, u.y - h.y); if (d < bd && d > 1.5) { bd = d; tgt = u; } }
      if (tgt) return btn(`Shoot ${tgt.wd.name}`, () => this.shoot(w, tgt));
    }
    if (this.act) return;            // fishing
    const tree = Camp.treeNear(w, h);
    if (tree) return btn('Chop tree', () => Camp.chop(w, tree));
    if (Camp.stoneGround(w, h) && w.quest.village < 0 && C.stoneT <= 0) return btn('Gather stones', () => Camp.stones(w));
    if (!S.tips.campHint && S.bag.m_wood >= 2) { S.tips.campHint = 1; NinjaUI.tip('You have wood. Tap Camp (top) to craft tools and build a camp.', 4200); }
  };
  UIx.shoot = function (w, u) {
    const C = Camp.C(w), h = Ninja.hero(w);
    this.mini('throw', u.wd.name, (grade) => {
      C.tools.arrows = Math.max(0, C.tools.arrows - 1); Camp.wear(w, 'bow');
      h.ang = Math.atan2(u.y - h.y, u.x - h.x);
      w.ninja.fx.push({ kind: 'slash', x: h.x, y: h.y, ang: h.ang, n: 's1', t: 0, life: 0.2, r: 1.2 });
      if (!grade || !u.alive) { NinjaUI.tip('Missed! The arrow flies wide.', 1600); u.ws = 'flee'; u.wt = 6; return; }
      Ninja.hurt(w, h, u, grade === 3 ? 140 : 85, 'pierce');
      Sound.play('arrowHit');
      if (grade === 3) UI.msg('A perfect shot!', 1400);
    });
    return true;
  };
}
SLIB.push(
  { ch: 'Camp', t: 'Wood and stone', p: 'Stand next to a tree and tap Chop tree: a rhythm game gives wood. A tree can be chopped once a day. Stones lie on river banks, sandy, muddy, red and ashen ground and near rocks: tap Gather stones.', tip: 'An axe makes chopping easier and gives more wood.' },
  { ch: 'Camp', t: 'Rope and resin', p: 'Open Camp (top bar). Twist 2 Hempvine into rope; 1 Pitch Pine gives 2 resin. Rope ties shelters, tools and racks; resin makes torches.', tip: 'Hempvine grows in Green Valley and the Misty Swamp.' },
  { ch: 'Camp', t: 'Crafting tools', p: 'In Camp, under Tools: stone knife (proper butchering), stone axe (chopping), digging stick (roots), spear (much harder blows against animals), bow and arrows (shoot from afar), fishing rod (bigger catches), bamboo flask (six drinks) and torches.', tip: 'Make a stone knife first: 1 wood and 2 stones.' },
  { ch: 'Camp', t: 'Tools wear out', p: 'Every use wears a tool. You are warned when it is nearly worn out, and it breaks at zero. Repair it in Camp for half the materials.', tip: '' },
  { ch: 'Camp', t: 'The fire pit', p: 'Build a fire pit out in the wild (4 stones, 2 wood). Walk to it and tap it: add wood (up to 4; each burns about a quarter of a day) and light it with tinder (Flintgrass). A lit fire warms you, lifts your spirits, cooks, boils water, and keeps monsters from attacking you while you stay close, even at night.', tip: 'Keep wood in your bag for the night.' },
  { ch: 'Camp', t: 'Cooking at the fire', p: 'At a lit fire, tap Cook: everything raw (meat, fish, Bitter Yam) cooks in one timing game. Gold is perfect (and lifts your spirits); missing burns some of it.', tip: 'Roast yam is safe; raw yam upsets your stomach.' },
  { ch: 'Camp', t: 'Boiling water', p: 'At a lit fire, tap Boil water to make river water in your gourd safe.', tip: '' },
  { ch: 'Camp', t: 'Shelters', p: 'A lean-to (5 wood, 1 rope) keeps you warmer at night. Upgrade it to a hut (10 wood, 2 hides, 2 rope) for sleep as safe as a village, then to a cabin (18 wood, 8 stones, 2 furs): the warmest, with a storage box inside.', tip: 'Sleep in your hut or by a lit fire, never alone in the open.' },
  { ch: 'Camp', t: 'Bed and storage', p: 'A bed (3 wood, 2 Cotton Puff) makes sleep restore you half again as fast. A storage box (6 wood) holds materials, parts and food that keeps; fresh food cannot be stored.', tip: '' },
  { ch: 'Camp', t: 'Drying and smoking', p: 'Hang raw meat and fish on a drying rack: in half a day they are dried and never rot. A smoking rack beside a lit fire makes smoked meat and fish, which keep for ever and fill you more.', tip: 'Hunt big, then preserve: one deer feeds you for days.' },
  { ch: 'Camp', t: 'Garden', p: 'Build a garden (4 wood) and plant a food or medicine plant from your Bag. In two days it gives three.', tip: 'Plant Bitter Yam near your fire: food and safety in one place.' },
  { ch: 'Camp', t: 'Beehive', p: 'A beehive (6 wood, 1 Honeyreed) gives honey every day, up to 3. Taking it is a timing game; the bees sting when you miss. Honey never spoils.', tip: '' },
  { ch: 'Camp', t: 'Bow and arrows', p: 'With a bow and arrows, a Shoot button appears when an animal is within ten paces. A timing game: hit and the arrow wounds it badly; a perfect shot can kill. Missing scares it off. Each shot uses an arrow.', tip: 'Arrows need feathers: hunt pheasants and cranes.' },
  { ch: 'Camp', t: 'Torches', p: 'Craft torches from wood and resin. One lights itself when night falls out in the wild, lighting the darkness around you and keeping you a little warmer, until dawn.', tip: '' },
  { ch: 'Camp', t: 'Butchering with a knife', p: 'Without a knife you only tear off some meat. With a stone knife you get every part, and extra meat. The knife wears with each carcass.', tip: '' },
);
