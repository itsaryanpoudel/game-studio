/* ============================== NINJA QUEST · BODY AND MEDICINE SCREENS ============================== */
/* The Body button (with a red count), the body chart with every problem, splints, stitches and the
   village healer, the mixing screen for cures, and the medicine pages of the library. */
MINI.stitch = { title: 'Stitch', how: 'Tap in the green for each stitch. Steady hands!', hits: 4, miss: 2, speed: 1.15, zone: 0.2, icon: '\ud83e\udea1' };
const CAUGHT = {
  cut: 'Hits in a fight; a slipping blade when chopping.', deep: 'Heavy hits and bites, mostly from wolves, bears and tigers.', armBreak: 'Crushing blows.', legBreak: 'Crushing blows; falling from a tree.',
  sprain: 'Landing badly when a climb goes wrong.', burn: 'Fire attacks; a cooking game gone wrong.', frost: 'Staying cold in the Snowy Peaks.', fever: 'An infected wound, a spider bite or a cough left too long.',
  infected: 'A cut, burn or rash left untreated.', ache: 'Bad water, raw Bitter Yam, raw meat.', foodPois: 'Poisonous plants; too much poison in a mix.', venom: 'Snake bites (and sometimes salamanders).',
  spider: 'Sleeping in the open in the valley or the swamp.', headHurt: 'Heavy blows; falling from a tree.', eye: 'Thunderbird talons; thorns.', cough: 'Sleeping in the cold without shelter.',
  chill: 'Being freezing (warmth near zero) for a minute.', heat: 'The Red Canyon sun by day when you are thirsty.', worms: 'Eating raw meat or fish.', rash: 'Thorny, stinging plants when a gathering game goes wrong.',
};
{
  const UIx = SurvivalUI;
  const hrs = (s) => { const h = s / (QCFG.dayLen / 24); return h >= 24 ? `${(h / 24).toFixed(1)} days` : `${Math.max(1, Math.round(h))} h`; };
  const needTxt = (I) => `${Object.entries(I[3]).map(([n, v]) => `${n} ${v}`).join(' + ')}, ${I[2] === 'on' ? 'put on the place (paste or salve)' : 'eaten (tea, broth...)'}${I[4].length ? `. Never ${I[4].join(' or ')}` : ''}`;
  const init = UIx.init;
  UIx.init = function () {
    if (this.built) return;
    init.call(this);
    onTap($('sBodyBtn'), () => this.openBody());
    onTap($('sBodyClose'), () => this.close('sBody'));
    onTap($('sMixClose'), () => { this.close('sMix'); this.openBody(); });
    onTap($('sMixGo'), () => this.mixGo());
  };
  const open = UIx.open;
  UIx.open = function (id) { for (const p of ['sBody', 'sMix']) $(p).hidden = p !== id; open.call(this, id); };
  const close = UIx.close;
  UIx.close = function (id) { $(id).hidden = true; if (['sBag', 'sBook', 'sJour', 'sCamp', 'sBody', 'sMix'].every((p) => $(p).hidden)) Game.resume('surv'); };
  const up = UIx.update;
  UIx.update = function (w, h) {
    up.call(this, w, h);
    const on = Survival.on(w), n = on ? Medicine.M(w).list.length : 0;
    this.set('sBodyBtn', 'hidden', !on);
    this.set('sBodyN', 'text', n ? String(n) : '');
    this.set('sBodyN', 'hidden', !n);
    this.set('game', 'filter', on && h && h.blur ? `blur(${h.blur}px)` : 'none');
    if (on && n && !Survival.S(w).tips.body) { Survival.S(w).tips.body = 1; NinjaUI.tip('You are hurt or sick: the Body button shows what is wrong and how to treat it.', 4200); }
  };

  /* ---------------------------------------------------------------- the body chart */
  UIx.drawBody = function (cv, list) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, t = performance.now() / 1000;
    g.clearRect(0, 0, W, H);
    const hit = {}; for (const p of list) hit[p.area] = (hit[p.area] || 0) + 1;
    const cx = W / 2, s = H / 400;
    const shape = {
      head: (c) => { c.beginPath(); c.ellipse(cx, 48 * s, 26 * s, 31 * s, 0, 0, TAU); },
      neck: (c) => { c.beginPath(); c.rect(cx - 11 * s, 76 * s, 22 * s, 18 * s); },
      chest: (c) => { c.beginPath(); c.moveTo(cx - 46 * s, 98 * s); c.lineTo(cx + 46 * s, 98 * s); c.lineTo(cx + 40 * s, 168 * s); c.lineTo(cx - 40 * s, 168 * s); c.closePath(); },
      stomach: (c) => { c.beginPath(); c.moveTo(cx - 40 * s, 170 * s); c.lineTo(cx + 40 * s, 170 * s); c.lineTo(cx + 36 * s, 222 * s); c.lineTo(cx - 36 * s, 222 * s); c.closePath(); },
      armR: (c) => { c.beginPath(); c.moveTo(cx - 48 * s, 100 * s); c.lineTo(cx - 66 * s, 104 * s); c.lineTo(cx - 84 * s, 226 * s); c.lineTo(cx - 80 * s, 262 * s); c.lineTo(cx - 64 * s, 262 * s); c.lineTo(cx - 62 * s, 228 * s); c.lineTo(cx - 46 * s, 140 * s); c.closePath(); },
      armL: (c) => { c.beginPath(); c.moveTo(cx + 48 * s, 100 * s); c.lineTo(cx + 66 * s, 104 * s); c.lineTo(cx + 84 * s, 226 * s); c.lineTo(cx + 80 * s, 262 * s); c.lineTo(cx + 64 * s, 262 * s); c.lineTo(cx + 62 * s, 228 * s); c.lineTo(cx + 46 * s, 140 * s); c.closePath(); },
      legR: (c) => { c.beginPath(); c.moveTo(cx - 36 * s, 224 * s); c.lineTo(cx - 2 * s, 224 * s); c.lineTo(cx - 8 * s, 362 * s); c.lineTo(cx - 4 * s, 388 * s); c.lineTo(cx - 34 * s, 388 * s); c.lineTo(cx - 28 * s, 362 * s); c.closePath(); },
      legL: (c) => { c.beginPath(); c.moveTo(cx + 36 * s, 224 * s); c.lineTo(cx + 2 * s, 224 * s); c.lineTo(cx + 8 * s, 362 * s); c.lineTo(cx + 4 * s, 388 * s); c.lineTo(cx + 34 * s, 388 * s); c.lineTo(cx + 28 * s, 362 * s); c.closePath(); },
    };
    const whole = hit.body > 0, pulse = 0.55 + 0.35 * Math.sin(t * 4);
    if (whole) { g.save(); g.shadowColor = `rgba(220,40,30,${pulse})`; g.shadowBlur = 22 * s; }
    for (const k in shape) { shape[k](g); g.fillStyle = hit[k] ? `rgba(200,50,40,${0.45 + 0.35 * pulse})` : '#d9c39a'; g.fill(); g.strokeStyle = '#6a4a28'; g.lineWidth = 2 * s; g.stroke(); }
    if (whole) g.restore();
    // eyes
    for (const dx of [-10, 10]) { g.beginPath(); g.ellipse(cx + dx * s, 44 * s, 5 * s, 3.4 * s, 0, 0, TAU); g.fillStyle = hit.eyes ? `rgba(220,30,30,${0.6 + 0.4 * pulse})` : '#3a2a1a'; g.fill(); }
    // little counts
    g.font = `bold ${14 * s}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const at = { head: [cx, 20 * s], eyes: [cx + 40 * s, 40 * s], neck: [cx + 30 * s, 84 * s], chest: [cx, 132 * s], stomach: [cx, 196 * s], armR: [cx - 92 * s, 180 * s], armL: [cx + 92 * s, 180 * s], legR: [cx - 46 * s, 320 * s], legL: [cx + 46 * s, 320 * s], body: [cx, 396 * s] };
    for (const k in hit) { const [x, y] = at[k]; g.fillStyle = '#b8241c'; g.beginPath(); g.arc(x, y, 10 * s, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.fillText(String(hit[k]), x, y + 0.5); }
  };
  UIx.openBody = function () {
    const w = Game.world; if (!Survival.on(w)) return;
    const M = Medicine.M(w), W = w.quest, list = $('sBodyList'); list.replaceChildren();
    $('sBodySub').textContent = M.list.length ? `${M.list.length} problem${M.list.length > 1 ? 's' : ''}. Untreated problems get worse.` : 'You are healthy.';
    const head = (t) => { const e = document.createElement('h4'); e.className = 'sBagH'; e.textContent = t; list.appendChild(e); };
    const row = (t1, t2, btns, cls) => {
      const r = document.createElement('div'); r.className = 'qsRow' + (cls ? ' ' + cls : '');
      const t = document.createElement('div'); t.className = 'sTx'; t.innerHTML = '<b></b><span></span>';
      t.querySelector('b').textContent = t1; t.querySelector('span').textContent = t2; r.appendChild(t);
      const bx = document.createElement('div'); bx.className = 'sBtns';
      for (const [label, can, fn, c2] of btns) { const b = document.createElement('button'); b.className = 'btn ' + (c2 || 'gold'); b.textContent = label; b.disabled = !can; onTap(b, () => { const r2 = fn(); this.res(r2); if (r2 === true && !$('sBody').hidden) this.openBody(); }); bx.appendChild(b); }
      r.appendChild(bx); list.appendChild(r);
    };
    if (M.list.length) head('What is wrong');
    for (const p of M.list) {
      const I = ILLS[p.k], left = Medicine.left(w, p);
      const when = p.worse ? 'Getting worse now!' : I[6][0] ? (I[6][1] === 'worse' ? `Worse in ${hrs(left)}.` : I[6][1] === 'lost' ? `Lost for good in ${hrs(left)}.` : `Becomes ${ILLS[I[6][1]][0].toLowerCase()} in ${hrs(left)}.`) : I[7] ? `Heals by itself in ${hrs(I[7] - (W.time - p.t))}.` : '';
      const btns = [];
      if (p.k === 'armBreak' || p.k === 'legBreak') { if (!p.set) btns.push(['Splint', true, () => Medicine.splint(w, p), 'plain']); else btns.push(['Treat', true, () => { this.openMix(p); return null; }]); }
      else btns.push(['Treat', true, () => { this.openMix(p); return null; }]);
      if (p.k === 'deep') btns.push(['Stitch', true, () => { const r = Medicine.stitch(w, p); if (r === true) this.close('sBody'); return r; }, 'plain']);
      if (W.village >= 0) btns.push([`Healer ${Medicine.healerCost(w, p)}c`, (W.coins || 0) >= Medicine.healerCost(w, p), () => Medicine.heal(w, p), 'plain']);
      row(`${I[0]} \u00b7 ${AREAS[p.area]}${p.set ? ' (in a splint)' : ''}`, `${I[5]} ${when} Needs: ${needTxt(I)}.`, btns, p.worse ? 'sBad' : '');
    }
    if (W.village >= 0) {
      head('Village healer');
      const S = Survival.S(w), ids = Object.keys(S.bag).filter((k) => k[0] === 'p' && S.bag[k] > 0 && PLANTS[+k.slice(1)].kind !== 'useful').map((k) => +k.slice(1)).filter((id) => { const j = Forage.jr(w, id); return !j.safe || (w.forage.props[id] || []).some((k) => !j.props.includes(k)); });
      if (!ids.length) row('Ask about a plant', 'Bring plants you do not fully know: the healer tells you one secret each for 10 coins.', []);
      for (const id of ids) row(`Ask about ${PLANTS[id].name}`, 'The healer tells you one thing about it.', [['Ask 10c', (W.coins || 0) >= 10, () => Medicine.ask(w, id), 'plain']]);
    }
    if (M.recipes.length) { head('Cures that worked'); for (const r of M.recipes.slice(0, 6)) row(ILLS[r.k][0], `${r.keys.map((k) => Forage.item(k).name).join(' + ')} \u00b7 ${METHODS[r.m][0]}`, []); }
    if (M.perm.frost) row('Lost to frostbite', `${M.perm.frost} finger${M.perm.frost > 1 ? 's or toes' : ' or toe'}: your strikes are a little weaker for good.`, []);
    this.drawBody($('sBodyFig'), M.list);
    this.open('sBody');
    const anim = () => { if ($('sBody').hidden) return; this.drawBody($('sBodyFig'), Medicine.M(w).list); requestAnimationFrame(anim); };
    requestAnimationFrame(anim);
  };

  /* ---------------------------------------------------------------- mixing a cure */
  const icon = (key, size) => {
    if (key[0] === 'p') return PlantDraw.icon(+key.slice(1), size);
    const c = document.createElement('div'); c.className = 'sPartIc'; c.textContent = { fatMeat: '\ud83e\udd69', bearFat: '\ud83e\uddc8', cookedFat: '\ud83e\udd53', bones: '\ud83e\uddb4', bile: '\ud83e\uddea', venom: '\ud83d\udc0d', liver: '\ud83e\udec0', slime: '\ud83d\udca7', frogskin: '\ud83d\udc38', honey: '\ud83c\udf6f', spiritAntler: '\ud83e\udd8c', snakeskin: '\ud83e\udde3' }[key.slice(2)] || '\u2022'; return c;
  };
  UIx.openMix = function (p) {
    const w = Game.world, I = ILLS[p.k];
    const m0 = I[2] === 'on' ? 'crushed' : Medicine.canMethod(w, 'boiled') === true ? 'boiled' : 'raw';
    this.mix = { p, keys: [], m: m0, out: '' };
    $('sMixT').textContent = `Treat: ${I[0]}`;
    $('sMixNeed').textContent = `${AREAS[p.area]}. Needs ${needTxt(I)}.`;
    this.mixDraw();
    this.open('sMix');
  };
  UIx.mixDraw = function () {
    const w = Game.world, X = this.mix, S = Survival.S(w), I = ILLS[X.p.k];
    // the slots
    const sl = $('sMixSlots'); sl.replaceChildren();
    for (let k = 0; k < MCFG.slots; k++) {
      const b = document.createElement('button'); b.className = 'sSlot'; const key = X.keys[k];
      if (key) { b.appendChild(icon(key, 40)); const t = document.createElement('small'); t.textContent = Forage.item(key).name; b.appendChild(t); onTap(b, () => { X.keys.splice(k, 1); this.mixDraw(); }); }
      else { b.classList.add('empty'); b.textContent = '+'; }
      sl.appendChild(b);
    }
    // the ingredients
    const it = $('sMixItems'); it.replaceChildren();
    const ings = Medicine.ingredients(w);
    if (!ings.length) { const e = document.createElement('p'); e.className = 'sNone'; e.textContent = 'You carry nothing to mix. Gather medicine plants, or hunt for fat, bones, bile and more.'; it.appendChild(e); }
    for (const key of ings) {
      const used = X.keys.filter((k) => k === key).length, left = (S.bag[key] || 0) - used, kn = Medicine.known(w, key);
      const b = document.createElement('button'); b.className = 'sIng'; b.disabled = left <= 0 || X.keys.length >= MCFG.slots;
      b.appendChild(icon(key, 36));
      const t = document.createElement('div'); t.innerHTML = '<b></b><span></span>';
      t.querySelector('b').textContent = `${Forage.item(key).name} \u00d7${left}`;
      const helps = kn.props.filter((n) => I[3][n]), hurts = kn.props.filter((n) => I[4].includes(n) || n === 'Toxic');
      t.querySelector('span').textContent = (kn.props.length ? kn.props.join(', ') : 'Unknown') + (kn.all ? '' : kn.props.length ? ', ?' : '');
      if (helps.length) b.classList.add('good'); if (hurts.length) b.classList.add('warn');
      b.appendChild(t);
      onTap(b, () => { if (X.keys.length < MCFG.slots) { X.keys.push(key); this.mixDraw(); } });
      it.appendChild(b);
    }
    // the methods
    const mt = $('sMixMeth'); mt.replaceChildren();
    for (const m in METHODS) {
      const M = METHODS[m], can = Medicine.canMethod(w, m);
      const b = document.createElement('button'); b.className = 'btn ' + (X.m === m ? 'gold' : 'plain'); b.textContent = M[0];
      if (can !== true) { b.disabled = true; b.title = can; }
      onTap(b, () => { X.m = m; this.mixDraw(); });
      mt.appendChild(b);
    }
    const M = METHODS[X.m];
    $('sMixHow').textContent = `${M[0]}: ${M[4]} Strength \u00d7${M[2]}${M[1] !== I[2] ? ' (half, because this problem needs a medicine ' + (I[2] === 'on' ? 'put on the place' : 'that is eaten') + ')' : ''}.`;
    // what you know the mix holds
    const sum = {}; let unknown = false;
    for (const key of X.keys) { const kn = Medicine.known(w, key); for (const n of kn.props) sum[n] = (sum[n] || 0) + (key.startsWith('a_') ? (PART_PROPS[key.slice(2)][n] || 1) : 1); if (!kn.all) unknown = true; }
    $('sMixSum').textContent = X.keys.length ? `What you know is in it: ${Object.entries(sum).map(([n, v]) => `${n} ${v}`).join(', ') || 'nothing yet'}${unknown ? ' (and things you do not know)' : ''}.` : 'Tap ingredients to put them in.';
    $('sMixOut').textContent = X.out || '';
    $('sMixGo').disabled = !X.keys.length;
  };
  UIx.mixGo = function () {
    const w = Game.world, X = this.mix;
    const r = Medicine.treat(w, X.p, X.keys, X.m);
    if (r === true) { this.close('sMix'); this.openBody(); return; }
    // ingredients may be used up; keep only what is still there
    const S = Survival.S(w), cnt = {}; X.keys = X.keys.filter((k) => { cnt[k] = (cnt[k] || 0) + 1; return (S.bag[k] || 0) >= cnt[k]; });
    X.out = r; if (!Medicine.M(w).list.includes(X.p)) { this.close('sMix'); this.openBody(); return; }
    this.mixDraw();
  };
  // the timing games can hurt you when they go wrong, and frostbite or a rash makes them harder
  const mini2 = UIx.mini;
  UIx.mini = function (kind, name, cb) {
    const w = Game.world, h = w && Ninja.hero(w), base = MINI[kind], k = h && Survival.on(w) ? (h.clumsy || 1) : 1;
    if (k < 1 && base) MINI[kind] = Object.assign({}, base, { zone: base.zone * k });
    const r = mini2.call(this, kind, name, (g, m) => {
      if (w && Survival.on(w)) {
        const roll = Math.random();
        if (kind === 'climb' && !g) { if (roll < 0.12) Medicine.catch(w, 'legBreak', null, 'You fall from the tree!'); else if (roll < 0.24) Medicine.catch(w, 'headHurt', 'head', 'You fall and hit your head!'); else if (roll < 0.5) Medicine.catch(w, 'sprain', null, 'You land badly.'); }
        if (kind === 'thorn' && m) { if (roll < 0.06) Medicine.catch(w, 'eye', 'eyes', 'A thorn catches your eye!'); else if (roll < 0.3) Medicine.catch(w, 'rash', null, 'The leaves sting your skin.'); }
        if (kind === 'cook' && !g && roll < 0.4) Medicine.catch(w, 'burn', 'armR', 'You burn your hand!');
        if ((kind === 'chop' || kind === 'chopAxe' || kind === 'crack') && m >= 2 && roll < 0.2) Medicine.catch(w, 'cut', 'armL', 'The blade slips.');
      }
      cb(g, m);
    });
    if (base) MINI[kind] = base;
    return r;
  };
  // "I'm stuck" knows about wounds
  const stuck = UIx.stuck;
  UIx.stuck = function () {
    stuck.call(this);
    const w = Game.world; if (!Survival.on(w)) return;
    const M = Medicine.M(w); if (!M.list.length) return;
    const worst = M.list.slice().sort((a, b) => Medicine.left(w, a) - Medicine.left(w, b))[0], I = ILLS[worst.k];
    const n = SLIB.findIndex((p) => p.t === I[0]); if (n >= 0) this.page(n);
    $('sPgTip').textContent = `Right now: you have a ${I[0].toLowerCase()}. It needs ${needTxt(I)}. Open Body and tap Treat${w.quest.village >= 0 ? ', or pay the healer' : ''}.`;
  };
}
SLIB.push(
  { ch: 'Body', t: 'The Body chart', p: 'Tap Body (top bar; a red number shows how many problems you have). The chart marks each hurt place in red. Every problem says what it does to you, when it gets worse, and which properties cure it.', tip: 'Treat problems early: most turn into something worse.' },
  { ch: 'Body', t: 'Mixing a cure', p: 'In Body, tap Treat. Put up to four ingredients in the slots (medicine plants, food plants, and animal parts like fat, bones, bile, liver, venom, slime, frog skin, snake skin and honey), choose a method, then Make and use. The ingredients are used up even if it fails. The cure works if the needed properties are strong enough; a wrong property (Warming on a fever) or too much Toxic makes things worse.', tip: 'Two of the same plant count twice.' },
  { ch: 'Body', t: 'Strength', p: 'Each property on a plant counts 1, multiplied by the method: raw 0.7, crushed 1, boiled 1.2, roasted 0.9, smoked 0.8, dried 0.8, fermented 1.4, salve 1.5. A medicine used the wrong way (eaten when it should go on the place, or the other way round) has half strength.', tip: 'Salve is strongest for wounds; boiled tea for sickness.' },
  { ch: 'Body', t: 'The eight methods', p: 'Raw: eaten as it is. Crushed paste: on the place. Boiled tea: eaten, needs a fire, halves Toxic. Roasted: eaten, needs a fire, halves Toxic. Smoked: eaten, needs a fire, removes Toxic. Dried powder: eaten, needs a drying rack or a village; dried snake venom is antivenom. Fermented: eaten, needs honey in the mix, doubles Strengthening. Salve: on the place, needs fat in the mix.', tip: '' },
  { ch: 'Body', t: 'Animal parts as medicine', p: 'These never change: fat is Warming (bear fat twice) and makes salves; bones are Strengthening; liver is Strengthening; bile is Cleansing 3 but Toxic 1; snake venom is Toxic 2, but dried it becomes antivenom; salamander slime is Cooling and Soothing; frog skin is Numbing; snake skin is Binding; honey is Soothing and Cleansing; spirit antler is Strengthening 2.', tip: 'Butcher with a knife to get the useful parts.' },
  { ch: 'Body', t: 'Splints', p: 'A broken bone must be set first: in Body tap Splint (2 wood, 1 rope). It mends in a day, or at once with a Strengthening medicine (eaten).', tip: '' },
  { ch: 'Body', t: 'Stitching', p: 'A deep bleeding wound loses health fast. Craft a thorn needle (Camp, Tools: 1 Iron Thorn) and carry thread (sinew or Hempvine). In Body tap Stitch: a timing game. It turns the wound into a cut, which still needs Binding.', tip: 'If you cannot stitch, a Binding 2 paste or salve closes it.' },
  { ch: 'Body', t: 'The healer', p: 'Every village has a healer. In Body, while in a village, each problem has a Healer button: they treat it for coins. For 10 coins they also tell you one secret about a plant you carry.', tip: 'Cheap for small things, costly for broken bones and venom.' },
  { ch: 'Body', t: 'Rest heals', p: 'Sleeping somewhere safe (a village, a shrine, a hut or cabin, or by a lit fire) mends cuts, sprains, head knocks, aches and coughs. Chill goes away when you are warm again; heatstroke passes with water and shade.', tip: '' },
  { ch: 'Camp', t: 'Stew', p: 'At a lit fire, tap the fire and Cook a stew: it uses one meat or fish, one drink of water from your gourd, and up to two food plants you know are safe. A stew fills you more than anything else, warms you through and lifts your spirits. It keeps for a day.', tip: '' },
  ...Object.keys(ILLS).map((k) => { const I = ILLS[k]; return { ch: 'Body', t: I[0], p: `Where: ${I[1].map((a) => AREAS[a].toLowerCase()).join(', ')}. What it does: ${I[5]} How you get it: ${CAUGHT[k]} ${I[6][0] ? (I[6][1] === 'worse' ? 'Left alone it gets worse.' : I[6][1] === 'lost' ? 'Left a day, you lose a finger or toe for good.' : `Left alone it becomes ${ILLS[I[6][1]][0].toLowerCase()}.`) : I[7] ? 'It heals by itself in time.' : ''} Cure: ${Object.entries(I[3]).map(([n, v]) => `${n} ${v}`).join(' + ')}, ${I[2] === 'on' ? 'put on the place (paste or salve)' : 'eaten'}.${I[4].length ? ` Never use ${I[4].join(' or ')}.` : ''}`, tip: `A healer treats it for ${I[8]} coins.`, ill: k }; }),
);
