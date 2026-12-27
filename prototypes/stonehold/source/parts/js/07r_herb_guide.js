/* ============================== NINJA QUEST · HERB GUIDE ============================== */
/* What heals what, for the problem you have right now: the properties it needs, the herbs and
   animal parts you know carry them (in your bag, or where they grow, with a pin on the map),
   a ready cure made from what you carry ("Suggest a cure"), the best method, and other ways
   out (splint, stitches, rest, warmth, the healer). It only names what you have learned this
   journey; on Gentle the herbalist also names the herbs you have not studied yet. */

const HERB_DO = {
  Binding: 'Closes wounds and stops bleeding.',
  Cooling: 'Draws out heat: fevers, burns, heatstroke.',
  Warming: 'Warms you: chills, frostbite, coughs.',
  Cleansing: 'Cleans out dirt and poison: infections, bad stomachs, venom.',
  Numbing: 'Takes away pain: sprains, bites, venom.',
  Soothing: 'Calms: burns, coughs, aches, rashes.',
  Strengthening: 'Builds you up: broken bones, head injuries.',
};
const HERB_PROPS = Object.keys(HERB_DO);
// other ways out of each problem (besides a medicine)
const HERB_OTHER = {
  cut: ['Sleep somewhere safe (village, shrine, hut or by a fire): rest heals it.'],
  deep: ['Stitch it (thorn needle + sinew or Hempvine): it becomes a cut.', 'A Binding 2 paste or salve closes it without stitches.'],
  armBreak: ['Set it in a splint first (2 wood, 1 rope). In a splint it mends in a day by itself.'],
  legBreak: ['Set it in a splint first (2 wood, 1 rope). In a splint it mends in a day by itself.'],
  sprain: ['It heals by itself in half a day (slower if you keep sprinting).', 'Safe sleep heals it too.'],
  burn: ['Never use anything Warming on a burn: it makes it worse.'],
  frost: ['Get warm at a fire or in a house to stop more frostbite. Never use anything Cooling.'],
  fever: ['Never use anything Warming on a fever.'],
  infected: ['Treat it soon: left alone it turns into a fever.'],
  ache: ['Safe sleep settles it. Boil water and cook your food to avoid it.'],
  foodPois: ['Do not eat plants you have not tasted first.'],
  venom: ['Dried snake venom (drying rack or village) is antivenom: it counts as Cleansing 2 and Numbing 1.', 'Hurry: venom gets worse fast.'],
  spider: ['Sleep in a shelter or by a fire to avoid bites.'],
  headHurt: ['Safe sleep heals it.'],
  eye: ['Treat it soon: it gets worse.'],
  cough: ['Safe sleep heals it. Sleep in a shelter when it is cold.'],
  chill: ['Get warm: a fire, a warm house, a stew or warm clothes cure it too. Never use anything Cooling.'],
  heat: ['Drink water and get into shade (or wait for night): it passes. Never use anything Warming.'],
  worms: ['This one needs a little Toxic: the poison kills the worms. Not too much!', 'Cook meat and fish to avoid worms.'],
  rash: ['Treat it soon: scratched, it gets infected.'],
};
const HERB_HOW = { pick: 'picked by hand', climb: 'climb the tree', dig: 'dig it up', wade: 'wade in and pull', thorn: 'pick between thorns', bees: 'take it from the bees', crack: 'crack it open' };

const HerbGuide = {
  /* ---------------------------------------------------------------- what you know */
  /** What you know an ingredient carries, counted as a cure counts it (never more than you have learned). */
  knownProps(w, key) {
    if (key.startsWith('a_')) return Object.assign({}, PART_PROPS[key.slice(2)] || {});
    const id = +key.slice(1), j = Forage.jr(w, id), out = {};
    if (j.safe === -1) return { Toxic: 2 };
    for (const k of j.props) out[PROPS[k]] = (out[PROPS[k]] || 0) + 1;
    return out;
  },
  sure(w, key) { return Medicine.known(w, key).all; },
  /** The same sums as Medicine.evaluate, but only with what you know. */
  evalKnown(w, k, keys, m) {
    const I = ILLS[k], meth = METHODS[m], sum = {};
    for (const key of keys) { const pr = this.knownProps(w, key); for (const n in pr) sum[n] = (sum[n] || 0) + pr[n]; }
    if (m === 'dried' && keys.includes('a_venom')) { sum.Toxic = Math.max(0, (sum.Toxic || 0) - 2); sum.Cleansing = (sum.Cleansing || 0) + 2; sum.Numbing = (sum.Numbing || 0) + 1; }
    if (m === 'boiled' || m === 'roasted') sum.Toxic = (sum.Toxic || 0) / 2;
    if (m === 'smoked') sum.Toxic = 0;
    if (m === 'fermented') sum.Strengthening = (sum.Strengthening || 0) * 2;
    let f = meth[2]; if (meth[1] !== I[2]) f *= 0.5;
    const got = {}; for (const n in sum) got[n] = n === 'Toxic' ? sum[n] : sum[n] * f;
    const tox = (got.Toxic || 0) >= 2 + (I[3].Toxic || 0);
    const bad = I[4].find((n) => (got[n] || 0) >= 0.5) || null;
    const need = MCFG.need * Survival.D(w).cure;
    let margin = Infinity;
    for (const [n, v] of Object.entries(I[3])) margin = Math.min(margin, (got[n] || 0) - v * need);
    return { ok: !tox && !bad && margin >= -1e-6, got, margin };
  },
  /** A cure made from what you carry and know, or null. Fewest, cheapest, surest ingredients first. */
  best(w, p) {
    const I = ILLS[p.k], S = Survival.S(w);
    const useful = (key) => {
      const pr = this.knownProps(w, key), part = key.slice(2);
      if (I[4].some((n) => pr[n])) return false;
      return Object.keys(I[3]).some((n) => pr[n]) || FATS.includes(part) || part === 'honey' || (p.k === 'venom' && part === 'venom');
    };
    let cands = Medicine.ingredients(w).filter(useful);
    const rare = (key) => ({ a_spiritAntler: 40, a_bearFat: 6, a_honey: 5, a_bile: 4 }[key] || 1);
    cands.sort((a, b) => rare(a) - rare(b));
    cands = cands.slice(0, 12);
    const meths = Object.keys(METHODS).filter((m) => Medicine.canMethod(w, m) === true);
    let win = null, winScore = Infinity;
    const cnt = {};
    const tryMix = (keys) => {
      for (const m of meths) {
        if (m === 'salve' && !keys.some((k) => FATS.includes(k.slice(2)))) continue;
        if (m === 'fermented' && !keys.includes('a_honey')) continue;
        const ev = this.evalKnown(w, p.k, keys, m);
        if (!ev.ok) continue;
        const risky = keys.some((k) => !this.sure(w, k));
        const score = (risky ? 1000 : 0) + keys.length * 100 + keys.reduce((s, k) => s + rare(k), 0) * 3 - Math.min(ev.margin, 3) * 5 + (METHODS[m][3] ? 2 : 0);
        if (score < winScore) { winScore = score; win = { keys: keys.slice(), m, got: ev.got, risky }; }
      }
    };
    const walk = (start, keys) => {
      if (keys.length) tryMix(keys);
      if (keys.length >= MCFG.slots) return;
      for (let i = start; i < cands.length; i++) {
        const k = cands[i];
        if ((cnt[k] || 0) >= (S.bag[k] || 0)) continue;
        cnt[k] = (cnt[k] || 0) + 1; keys.push(k);
        walk(i, keys);
        keys.pop(); cnt[k]--;
      }
    };
    walk(0, []);
    return win;
  },
  /** Herbs and parts that carry a property: the ones you know, and how many you have not found out yet. */
  carriers(w, prop) {
    const S = Survival.S(w), P = PROPS.indexOf(prop), known = [], hidden = [];
    for (const pl of PLANTS) {
      const real = (w.forage.props[pl.id] || []).includes(P) && !Forage.isPoison(w, pl.id);
      const j = Forage.jr(w, pl.id), knows = j.props.includes(P) && j.safe !== -1;
      if (knows) known.push({ key: 'p' + pl.id, plant: pl, n: S.bag['p' + pl.id] || 0 });
      else if (real) hidden.push({ key: 'p' + pl.id, plant: pl, n: S.bag['p' + pl.id] || 0 });
    }
    for (const part in PART_PROPS) if (PART_PROPS[part][prop]) known.push({ key: 'a_' + part, part, n: S.bag['a_' + part] || 0 });
    known.sort((a, b) => b.n - a.n);
    return { known, hidden };
  },
  /** Where an animal part comes from. */
  partFrom(part) {
    if (part === 'honey') return 'A beehive at your camp (Camp, Build).';
    if (part === 'bones') return 'Butcher an animal well.';
    if (part === 'cookedFat') return 'Cook fatty meat at a fire.';
    const who = WILD.filter((d) => (d.parts || []).some((q) => q[0] === part));
    if (!who.length) return '';
    return 'From ' + who.map((d) => `${d.name.toLowerCase()} (${d.lands.map((L) => QUEST.lands[L].name).join(', ')})`).join(', ') + '.';
  },
  plantWhere(pl) {
    const when = { morning: ' Early morning only.', noon: ' Before noon.', dusk: ' Around dusk.', night: ' At night only.', alt: ' Every other day.' }[pl.when] || '';
    return `${pl.lands.map((L) => QUEST.lands[L].name).join(', ')} \u00b7 ${HERB_HOW[pl.get] || 'picked'}.${when}`;
  },
  /** Puts the gold pin on the nearest place this plant grows (a ripe one if there is one close). */
  pin(w, id) {
    const h = Ninja.hero(w); if (!h) return 'No one to guide.';
    let best = null, bd = Infinity, ripe = null, rd = Infinity;
    for (const s of w.plants || []) {
      if (s.p !== id) continue;
      const d = Math.hypot(s.x - h.x, s.y - h.y);
      if (d < bd) { bd = d; best = s; }
      if (d < rd && Forage.ripe(w, s)) { rd = d; ripe = s; }
    }
    const s = ripe && rd < bd + 60 ? ripe : best;
    if (!s) return `${PLANTS[id].name} does not grow in this world.`;
    w.quest.marker = { x: +s.x.toFixed(1), y: +s.y.toFixed(1), label: PLANTS[id].name, herb: id };
    return s;
  },
  gentle(w) { return Survival.diffKey(w) === 'gentle'; },
  /** The nearest place a plant grows (a ripe one if it is not much further), or null. */
  spot(w, id) {
    const h = Ninja.hero(w); if (!h) return null;
    let best = null, bd = Infinity, ripe = null, rd = Infinity;
    for (const s of w.plants || []) {
      if (s.p !== id) continue;
      const d = Math.hypot(s.x - h.x, s.y - h.y);
      if (d < bd) { bd = d; best = s; }
      if (d < rd && Forage.ripe(w, s)) { rd = d; ripe = s; }
    }
    if (!best) return null;
    return ripe && rd < bd + 60 ? { s: ripe, d: rd } : { s: best, d: bd };
  },
  /** Points the gold arrow at the nearest herb that helps this problem. Herbs you know come first;
      if you know none, the arrow leads to one anyway and the guide tells you what it carries. */
  lead(w, p) {
    const I = ILLS[p.k], props = Object.keys(I[3]).filter((n) => n !== 'Toxic');
    let pick = null;
    for (const pass of ['known', 'hidden']) {
      for (const prop of props) {
        for (const c of this.carriers(w, prop)[pass]) {
          if (!c.plant) continue;
          const at = this.spot(w, c.plant.id);
          if (!at) continue;
          // a herb that is also Toxic only if there is nothing else
          const toxic = (w.forage.props[c.plant.id] || []).includes(PROPS.indexOf('Toxic')), cost = at.d + (toxic ? 1e5 : 0);
          if (!pick || cost < pick.cost) pick = { id: c.plant.id, prop, s: at.s, d: at.d, cost, toxic, teach: pass === 'hidden' };
        }
      }
      if (pick) break;
    }
    if (!pick) return null;
    const pl = PLANTS[pick.id];
    if (pick.teach) { Forage.learn(w, pick.id, PROPS.indexOf(pick.prop), 'guide'); if (pick.toxic) Forage.learn(w, pick.id, PROPS.indexOf('Toxic'), 'guide'); Forage.see(w, pick.id, pl.lands[0]); }
    w.quest.marker = { x: +pick.s.x.toFixed(1), y: +pick.s.y.toFixed(1), label: pl.name, herb: pick.id };
    return { name: pl.name, prop: pick.prop, d: Math.round(pick.d), teach: pick.teach, toxic: pick.toxic };
  },
};

{
  const UIx = SurvivalUI;
  const needTxt = (I) => `${Object.entries(I[3]).map(([n, v]) => `${n} ${v}`).join(' + ')}, ${I[2] === 'on' ? 'put on the hurt place' : 'eaten or drunk'}`;
  const icon = (key, size) => {
    if (key[0] === 'p') return PlantDraw.icon(+key.slice(1), size);
    const c = document.createElement('div'); c.className = 'sPartIc';
    c.textContent = { fatMeat: '\ud83e\udd69', bearFat: '\ud83e\uddc8', cookedFat: '\ud83e\udd53', bones: '\ud83e\uddb4', bile: '\ud83e\uddea', venom: '\ud83d\udc0d', liver: '\ud83e\udec0', slime: '\ud83d\udca7', frogskin: '\ud83d\udc38', honey: '\ud83c\udf6f', spiritAntler: '\ud83e\udd8c', snakeskin: '\ud83e\udea2' }[key.slice(2)] || '\u2022';
    return c;
  };
  const mixName = (b) => `${b.keys.map((k) => Forage.item(k).name).join(' + ')} \u00b7 ${METHODS[b.m][0]}`;

  const init = UIx.init;
  UIx.init = function () {
    if (this.built) return;
    init.call(this);
    onTap($('sHerbClose'), () => this.herbBack());
    onTap($('sHerbAll'), () => this.openHerb(null, this.herbFrom));
    onTap($('sBodyHerb'), () => this.openHerb(null, 'sBody'));
    onTap($('sMixGuide'), () => { if (this.mix) this.openHerb(this.mix.p, 'sMix'); });
    onTap($('sMixSuggest'), () => this.suggest());
  };
  const open = UIx.open;
  UIx.open = function (id) { $('sHerb').hidden = id !== 'sHerb'; open.call(this, id); };
  const close = UIx.close;
  UIx.close = function (id) { $(id).hidden = true; if (['sBag', 'sBook', 'sJour', 'sCamp', 'sBody', 'sMix', 'sHerb'].every((p) => $(p).hidden)) Game.resume('surv'); };

  /* ---------------------------------------------------------------- the guide */
  UIx.herbBack = function () {
    const from = this.herbFrom, w = Game.world;
    if (from === 'sMix' && this.mix && Medicine.M(w).list.includes(this.mix.p)) { this.mixDraw(); this.open('sMix'); return; }
    if (from === 'sBody' || from === 'sMix') { this.openBody(); return; }
    this.close('sHerb');
  };
  UIx.openHerb = function (p, from) {
    const w = Game.world; if (!Survival.on(w)) return;
    this.herbFrom = from || null; this.herbP = p || null;
    const list = $('sHerbList'); list.replaceChildren(); list.scrollTop = 0;
    const M = Medicine.M(w), W = w.quest, gentle = HerbGuide.gentle(w);
    if (p && !M.list.includes(p)) p = this.herbP = null;
    const head = (t) => { const e = document.createElement('h4'); e.className = 'sBagH'; e.textContent = t; list.appendChild(e); };
    const note = (t, cls) => { const e = document.createElement('p'); e.className = 'sHerbNote' + (cls ? ' ' + cls : ''); e.textContent = t; list.appendChild(e); };
    const row = (key, t1, t2, btns, cls) => {
      const r = document.createElement('div'); r.className = 'qsRow' + (cls ? ' ' + cls : '');
      if (key) { const ic = icon(key, 40); ic.classList.add('sIco'); r.appendChild(ic); }
      const t = document.createElement('div'); t.className = 'sTx'; t.innerHTML = '<b></b><span></span>';
      t.querySelector('b').textContent = t1; t.querySelector('span').textContent = t2; r.appendChild(t);
      const bx = document.createElement('div'); bx.className = 'sBtns';
      for (const [label, can, fn, c2] of btns || []) { const b = document.createElement('button'); b.className = 'btn ' + (c2 || 'gold'); b.textContent = label; b.disabled = !can; onTap(b, () => { const r2 = fn(); if (r2 !== null && r2 !== undefined) this.res(r2); }); bx.appendChild(b); }
      r.appendChild(bx); list.appendChild(r);
      return r;
    };
    const herbRow = (c, need) => {
      const S = Survival.S(w);
      if (c.part) return row(c.key, `${Forage.item(c.key).name}${c.n ? ` \u00b7 ${c.n} in your bag` : ''}`, `${Object.entries(PART_PROPS[c.part]).map(([n, v]) => `${n} ${v}`).join(', ')}. ${HerbGuide.partFrom(c.part)}`, [], c.n ? 'sHave' : '');
      const pl = c.plant, j = Forage.jr(w, pl.id), kn = Medicine.known(w, c.key);
      const what = kn.props.length ? kn.props.join(', ') + (kn.all ? '' : ', and maybe more') : 'Not studied yet';
      const btns = [];
      if (j.seen || gentle) btns.push(['Show on map', true, () => { const s = HerbGuide.pin(w, pl.id); if (typeof s === 'string') return s; for (const id of ['sHerb', 'sMix', 'sBody']) $(id).hidden = true; this.close('sHerb'); NinjaUI.tip(`The nearest ${pl.name}: follow the gold arrow.`, 2600); return null; }, 'plain']);
      if (c.n && need && !kn.all) btns.push(['Taste', (S.bag[c.key] || 0) > 0, () => { const r = Forage.taste(w, pl.id); if (r === true) this.openHerb(this.herbP, this.herbFrom); return r; }, 'plain']);
      return row(c.key, `${j.seen || gentle ? pl.name : '??? (not found yet)'}${c.n ? ` \u00b7 ${c.n} in your bag` : ''}`, `${what}. ${HerbGuide.plantWhere(pl)}`, btns, c.n ? 'sHave' : '');
    };

    if (p) {
      /* ---------- one problem */
      const I = ILLS[p.k];
      $('sHerbT').textContent = `Herb guide: ${I[0]}`;
      $('sHerbSub').textContent = `${AREAS[p.area]}. Needs ${needTxt(I)}${I[4].length ? `. Never ${I[4].join(' or ')}` : ''}.`;
      $('sHerbAll').hidden = false;
      row(null, '\ud83e\udded Lead me to a herb', 'A gold arrow points to the nearest herb that heals this. Walk there and pick it.', [['Lead me', true, () => this.leadTo(p), 'gold']], 'sLead');
      head('A cure from what you carry');
      const b = HerbGuide.best(w, p);
      if ((p.k === 'armBreak' || p.k === 'legBreak') && !p.set) note('First set the bone in a splint (Body, Splint). Then an eaten Strengthening medicine mends it at once.', 'sWarn');
      if (b) {
        const got = Object.entries(I[3]).map(([n, v]) => `${n} ${(Math.floor((b.got[n] || 0) * 10) / 10)} of ${v}`).join(', ');
        row(null, mixName(b), `What you know is in it: ${got}.${b.risky ? ' Some of it holds things you have not learned yet, so it might not work.' : ' Enough to cure it.'}`, [
          ['Make and use', !((p.k === 'armBreak' || p.k === 'legBreak') && !p.set), () => { const r = Medicine.treat(w, p, b.keys, b.m); if (r === true) { this.openBody(); return null; } this.openHerb(p, this.herbFrom); return r; }],
          ['Change it', true, () => { this.openMix(p); this.mix.keys = b.keys.slice(); this.mix.m = b.m; this.mixDraw(); return null; }, 'plain'],
        ], b.risky ? 'sMaybe' : 'sGood');
      } else {
        const why = [];
        if (!Medicine.ingredients(w).length) why.push('Your bag has no medicine plants or animal parts.');
        else why.push('Nothing you carry is known to be strong enough.');
        if (I[2] === 'eat' && Medicine.canMethod(w, 'boiled') !== true) why.push('A fire (for tea) makes eaten medicines stronger.');
        if (I[2] === 'on') why.push('Fat (from hunting) turns a paste into a much stronger salve.');
        note(why.join(' '), 'sWarn');
      }
      for (const [prop, v] of Object.entries(I[3])) {
        const c = HerbGuide.carriers(w, prop);
        head(`${prop} \u00b7 needs ${v} \u00b7 ${HERB_DO[prop] || ''}`);
        if (!c.known.length) note(`You do not know any herb with ${prop} yet.`);
        for (const x of c.known) herbRow(x, true);
        if (c.hidden.length) {
          if (gentle) { note(`Herbalist's tip (Gentle): these also carry ${prop}.`, 'sTip'); for (const x of c.hidden) herbRow(x, true); }
          else note(`${c.hidden.length} more herb${c.hidden.length > 1 ? 's carry' : ' carries'} ${prop} that you have not found out yet. Taste medicine plants (Bag, Taste) or ask a village healer (10 coins).`, 'sTip');
        }
      }
      head('How to make it');
      if (I[2] === 'on') note('Put it on the hurt place: Salve (with fat) is strongest \u00d71.5; Crushed paste \u00d71 needs nothing. Eating it instead counts only half.');
      else note('Eat or drink it: Fermented with honey \u00d71.4 (doubles Strengthening); Boiled tea at a fire \u00d71.2; Roasted \u00d70.9; Smoked or Dried \u00d70.8; Raw \u00d70.7. A paste on the skin counts only half.');
      if (I[4].length) note(`Never put ${I[4].join(' or ')} in it: that makes the ${I[0].toLowerCase()} worse.`, 'sWarn');
      head('Other ways');
      for (const t of HERB_OTHER[p.k] || []) note(t);
      if (W.village >= 0) note(`The village healer treats it for ${Medicine.healerCost(w, p)} coins (Body, Healer).`);
      else note(`A village healer treats it for ${Medicine.healerCost(w, p)} coins.`);
      if (M.recipes.some((r) => r.k === p.k)) { head('Cures that worked before'); for (const r of M.recipes.filter((q) => q.k === p.k).slice(0, 3)) note(mixName(r)); }
    } else {
      /* ---------- every herb, by what it does */
      $('sHerbT').textContent = 'Herb guide';
      $('sHerbSub').textContent = `What heals what, from all you have learned this journey.${gentle ? ' On Gentle the herbalist also names herbs you have not studied.' : ' What herbs do changes every journey.'}`;
      $('sHerbAll').hidden = true;
      if (M.list.length) {
        head('What is wrong now');
        for (const q of M.list) {
          const I = ILLS[q.k], b = HerbGuide.best(w, q);
          row(null, `${I[0]} \u00b7 ${AREAS[q.area]}`, `Needs ${needTxt(I)}. ${b ? `You can make: ${mixName(b)}.` : 'Nothing you carry is known to cure it yet.'}`, [['Guide', true, () => { this.openHerb(q, this.herbFrom || 'sBody'); return null; }], ['Lead me', true, () => this.leadTo(q), 'plain']], b ? 'sGood' : '');
        }
      } else note('You are healthy. When you get hurt, Body shows each problem with a Guide button.');
      for (const prop of HERB_PROPS) {
        const c = HerbGuide.carriers(w, prop);
        const treats = Object.keys(ILLS).filter((k) => ILLS[k][3][prop]).map((k) => ILLS[k][0].toLowerCase());
        head(`${prop}: ${HERB_DO[prop]}`);
        note(`Cures: ${treats.join(', ')}.`, 'sSmall');
        for (const x of c.known) herbRow(x, false);
        if (c.hidden.length) {
          if (gentle) for (const x of c.hidden) herbRow(x, false);
          else note(`${c.hidden.length} more herb${c.hidden.length > 1 ? 's' : ''} you have not found out yet.`, 'sTip');
        }
      }
      head('Poison');
      note('Toxic herbs make you sick. Too much Toxic in a mix (2 or more) poisons you; boiling or roasting halves it, smoking removes it. Worms are the one problem that needs a little Toxic.', 'sWarn');
    }
    this.open('sHerb');
  };

  /** Sets the arrow, closes the panels and says where it leads. */
  UIx.leadTo = function (p) {
    const w = Game.world, r = HerbGuide.lead(w, p);
    if (!r) return 'No herb that heals this grows anywhere you can reach. Try the healer.';
    for (const id of ['sHerb', 'sMix', 'sBody']) $(id).hidden = true;
    this.close('sHerb');
    NinjaUI.tip(`Follow the gold arrow to ${r.name} (${r.d} steps)${r.teach ? `: the guide says it carries ${r.prop}` : ''}.${r.toxic ? ' Careful: it is also Toxic, so use only one at a time.' : ''} Pick it, then open Body and Treat.`, 4600);
    Sound.play('chime');
    return null;
  };

  /* ---------------------------------------------------------------- "Suggest a cure" in the mixing screen */
  UIx.suggest = function () {
    const w = Game.world, X = this.mix; if (!X) return;
    const b = HerbGuide.best(w, X.p);
    if (!b) { X.out = 'Nothing you carry is known to cure this yet. Tap Herb guide to see which herbs help and where they grow.'; this.mixDraw(); Sound.play('denied'); return; }
    X.keys = b.keys.slice(); X.m = b.m;
    X.out = '';
    this.mixDraw();
    $('sMixOut').textContent = `Suggested: ${mixName(b)}.${b.risky ? ' (Some of it holds things you have not learned yet.)' : ''} Tap Make and use.`;
    $('sMixOut').classList.add('ok');
    Sound.play('tap');
  };
  const mixDraw = UIx.mixDraw;
  UIx.mixDraw = function () { mixDraw.call(this); $('sMixOut').classList.remove('ok'); };

  /* ---------------------------------------------------------------- the Body list gets a Guide button on each problem */
  const openBody = UIx.openBody;
  UIx.openBody = function () {
    openBody.call(this);
    const w = Game.world; if (!w || !Survival.on(w)) return;
    const M = Medicine.M(w), rows = [...$('sBodyList').querySelectorAll('.qsRow')];
    M.list.forEach((p, n) => {
      const r = rows[n]; if (!r) return;
      const bx = r.querySelector('.sBtns'); if (!bx || bx.querySelector('.herbBtn')) return;
      const b = document.createElement('button'); b.className = 'btn plain herbBtn'; b.textContent = '\ud83c\udf3f Guide';
      onTap(b, () => this.openHerb(p, 'sBody'));
      bx.appendChild(b);
      const s = r.querySelector('.sTx span');
      if (HerbGuide.best(w, p)) { if (s) s.textContent += ' You carry a cure: tap Guide or Treat.'; }
      else if (Object.keys(ILLS[p.k][3]).some((n) => n !== 'Toxic')) {
        const l = document.createElement('button'); l.className = 'btn gold herbBtn leadBtn'; l.textContent = '\ud83e\udded Lead me';
        onTap(l, () => { const r2 = this.leadTo(p); if (r2) this.res(r2); });
        bx.insertBefore(l, bx.firstChild);
        if (s) s.textContent += ' No cure in your bag: tap Lead me and follow the gold arrow to a herb.';
      }
    });
  };

  /* ---------------------------------------------------------------- when you get hurt: say if you already carry a cure */
  const caught = Medicine.catch;
  Medicine.catch = function (world, k, area, why) {
    const p = caught.call(this, world, k, area, why);
    if (p && Game.world === world) {
      const b = HerbGuide.best(world, p), I = ILLS[k];
      if (b && !((k === 'armBreak' || k === 'legBreak') && !p.set)) NinjaUI.tip(`${why ? why + ' ' : ''}${I[0]} (${AREAS[p.area].toLowerCase()}). You carry a cure: ${mixName(b)}. Open Body.`, 4200);
      else NinjaUI.tip(`${why ? why + ' ' : ''}${I[0]} (${AREAS[p.area].toLowerCase()}). Open Body and tap Lead me: a gold arrow takes you to a herb that heals it.`, 4400);
    }
    return p;
  };

  // the gold arrow names the herb it leads to, and says so when you arrive
  const arrow = QuestUI.arrow;
  QuestUI.arrow = function (w, h) {
    const M = w.quest.marker, near = M && h && M.label && Math.hypot(M.x - h.x, M.y - h.y) < 3;
    const r = arrow.call(this, w, h);
    if (near && !w.quest.marker) NinjaUI.tip(`${M.label} is right here: tap it to pick it.`, 3200);
    else if (w.quest.marker && w.quest.marker.label && !$('qArrow').hidden) $('qArrowD').textContent = `\ud83c\udf3f ${w.quest.marker.label} \u00b7 ${$('qArrowD').textContent}`;
    return r;
  };
  // on screen, a bouncing gold arrow stands over the pin, so you can see exactly which plant it is
  const over = NinjaDraw.over;
  NinjaDraw.over = function (ctx, w, alpha) {
    const M = w.quest && w.quest.marker;
    if (M) {
      const t = Game.visTime || 0, X = (M.x - M.y) * 32, Y = (M.x + M.y) * 16 - w.map.heightAt(M.x, M.y) * 16, bob = Math.sin(t * 5) * 6;
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 4);
      ctx.strokeStyle = '#ffd34a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(X, Y, 22 + 4 * Math.sin(t * 4), 11 + 2 * Math.sin(t * 4), 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      const top = Y - 74 + bob;
      ctx.fillStyle = '#ffcf3a'; ctx.strokeStyle = '#4a2a00'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(X - 9, top); ctx.lineTo(X + 9, top); ctx.lineTo(X + 9, top + 18); ctx.lineTo(X + 18, top + 18); ctx.lineTo(X, top + 36); ctx.lineTo(X - 18, top + 18); ctx.lineTo(X - 9, top + 18); ctx.closePath();
      ctx.stroke(); ctx.fill();
      if (M.label) {
        ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(M.label, X, top - 4);
        ctx.fillStyle = '#fff3c4'; ctx.fillText(M.label, X, top - 4);
      }
      ctx.restore();
    }
    return over.call(this, ctx, w, alpha);
  };

  // "I'm stuck" points at the guide too
  const stuck = UIx.stuck;
  UIx.stuck = function () {
    stuck.call(this);
    const w = Game.world; if (!w || !Survival.on(w)) return;
    const M = Medicine.M(w); if (!M.list.length) return;
    const worst = M.list.slice().sort((a, b) => Medicine.left(w, a) - Medicine.left(w, b))[0], b = HerbGuide.best(w, worst);
    const el = $('sPgTip'); if (el && b) el.textContent += ` You already carry a cure: ${mixName(b)}.`;
    else if (el) el.textContent += ' Tap Guide next to it in Body to see which herbs heal it and where they grow.';
  };
}

SLIB.push(
  { ch: 'Body', t: 'The herb guide', p: 'Hurt or sick? Open Body and tap Guide next to the problem (or Herb guide at the top for every herb). It shows what the problem needs, a cure you can make right now from your bag (tap Make and use), which herbs and animal parts you know carry each property, where they grow (Show on map puts a gold pin on the nearest one), the best way to make it, and other ways out like splints, rest or the healer. In the mixing screen, Suggest a cure fills the slots for you. No cure in your bag? Tap Lead me (in Body or the guide): a gold arrow points to the nearest herb that heals it, with its name and how many steps; on screen a bouncing arrow stands over the exact plant.', tip: 'The guide only names what you have learned this journey; on Gentle the herbalist also names herbs you have not studied yet.' },
);
