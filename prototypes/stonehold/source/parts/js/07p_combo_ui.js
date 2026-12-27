'use strict';
/* =====================================================================
   Combo arts, on screen: the shout and the blue close-up when a combo lands, the glowing
   button of a known combo's second art, and the Combo Book (opened from the list of arts).
   ===================================================================== */
const ComboUI = {
  ready: false,
  init() {
    if (this.ready || !$('nCombo')) return;
    this.ready = true;
    onTap($('nComboBtn'), () => this.open());
    onTap($('nComboClose'), () => this.close());
  },
  /** A combo has just been made. */
  made(w, c, isNew) {
    const N = w.ninja;
    N.say = { k: c.call[0], r: c.call[2], at: performance.now(), seed: (Math.random() * 1000) | 0 };
    if (!Game.isPaused()) this.cut(c, isNew);
    Sound.play('combo');
    const n = Combos.found().length;
    NinjaUI.tip(isNew ? `New combo art: ${c.name}! ${n} of ${COMBOS.length} in your Combo Book.` : `Combo art: ${c.name}!`, isNew ? 3400 : 1800);
  },
  /** The close-up, in the colours of a combo. */
  cut(c, isNew) {
    NinjaCall.endCut();
    const now = performance.now();
    NinjaCall.lastCut = now; NinjaCall.cutUntil = now + 1300;
    const el = $('nCut');
    el.classList.add('combo'); el.classList.toggle('new', !!isNew);
    $('nCutK').textContent = c.call[0]; $('nCutR').textContent = c.call[2];
    $('nCutE').textContent = `${isNew ? 'New combo art!' : 'Combo art'} \u00b7 ${c.name}`;
    const fc = $('nCutFace'), g = fc.getContext('2d');
    g.clearRect(0, 0, fc.width, fc.height);
    if (NinjaUI.cutFace) g.drawImage(NinjaUI.cutFace, 0, 0, fc.width, fc.height);
    el.hidden = false; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
    Game.slowMo = 0.18;
  },
  /** Every few frames: the second art of a known combo glows while the first is fresh. */
  glow(w) {
    const N = w.ninja; if (!N || !NinjaUI.slotsEl) return;
    const r = Combos.ready(w), want = new Set(r ? r.map((c) => c.b) : []);
    N.slots.forEach((id, k) => { const b = NinjaUI.slotsEl[k]; if (b) b.classList.toggle('combo', want.has(id)); });
  },

  /* ---------------------------------------------------------------- the Combo Book */
  open() {
    this.init();
    const found = Combos.found();
    Game.pause('combo');
    Sound.play('open');
    $('nComboSub').textContent = `${found.length} of ${COMBOS.length} found. Use the first art, then the second within ${COMBO_WINDOW} seconds. Combos you have found make the second art's button glow.`;
    const box = $('nComboList'); box.innerHTML = '';
    for (const c of COMBOS) {
      const has = found.includes(c.id), A = NinjaSkills.byId[c.a], B = NinjaSkills.byId[c.b];
      const card = document.createElement('div');
      card.className = `cCard${has ? ' got' : ''}`;
      const pair = document.createElement('div'); pair.className = 'pair';
      const ia = document.createElement('div'); ia.className = 'ic'; ia.appendChild(skillIcon(c.a, 96));
      const ar = document.createElement('span'); ar.className = 'ar'; ar.textContent = '\u2192';
      const ib = document.createElement('div'); ib.className = 'ic'; if (has) ib.appendChild(skillIcon(c.b, 96)); else { ib.classList.add('q'); ib.textContent = '?'; }
      pair.append(ia, ar, ib);
      const tx = document.createElement('div'); tx.className = 'tx';
      const b = document.createElement('b'), k = document.createElement('span'), d = document.createElement('span');
      k.className = 'kj'; d.className = 'desc';
      if (has) { b.textContent = c.name; k.textContent = `${c.call[0]} \u00b7 ${c.call[2]} \u00b7 ${A.name} \u2192 ${B.name}`; d.textContent = c.desc; }
      else { b.textContent = '???'; k.textContent = 'Not found yet'; d.textContent = `Hint: ${c.hint}`; }
      tx.append(b, k, d);
      card.append(pair, tx);
      card.style.setProperty('--cc', c.color);
      box.appendChild(card);
    }
    $('nCombo').hidden = false;
  },
  close() { if ($('nCombo').hidden) return; $('nCombo').hidden = true; Game.resume('combo'); Sound.play('select'); },
};

(() => {
  // the close-up goes back to its own colours for the ordinary arts
  const endCut = NinjaCall.endCut, cut = NinjaCall.cut;
  NinjaCall.endCut = function () { const r = endCut.apply(this, arguments); const el = $('nCut'); if (el) el.classList.remove('combo', 'new'); return r; };
  NinjaCall.cut = function () { const el = $('nCut'); if (el) el.classList.remove('combo', 'new'); return cut.apply(this, arguments); };
  // the glowing buttons, and how many combos the art list says you have found
  const update = NinjaUI.update;
  NinjaUI.update = function (w, h) { const r = update.apply(this, arguments); ComboUI.init(); ComboUI.glow(w); return r; };
  const openPicker = NinjaUI.openPicker;
  NinjaUI.openPicker = function () {
    const r = openPicker.apply(this, arguments);
    ComboUI.init();
    const b = $('nComboBtn'); if (b) b.textContent = `\ud83d\udcd6 Combo Book ${Combos.found().length}/${COMBOS.length}`;
    return r;
  };
  // the end of a game of Ninja Survival counts the combos too
  const showEnd = NinjaUI.showEnd;
  NinjaUI.showEnd = function (win) {
    const r = showEnd.apply(this, arguments);
    const N = Game.world && Game.world.ninja, t = $('nEndTable');
    if (N && t) { const tr = document.createElement('tr'), a = document.createElement('td'), b = document.createElement('td'); a.textContent = 'Combo arts'; b.textContent = N.combos || 0; tr.append(a, b); t.appendChild(tr); }
    return r;
  };
  // a leaving game closes the book
  const enter = NinjaUI.enter;
  if (enter) NinjaUI.enter = function () { if ($('nCombo') && !$('nCombo').hidden) ComboUI.close(); return enter.apply(this, arguments); };

})();

// How to Play (Ninja Quest's library)
if (typeof SLIB !== 'undefined') SLIB.push(
  { ch: 'Learning', t: 'Combo arts', p: `Some pairs of arts make a secret third art when you use them one after the other, in the right order, within ${COMBO_WINDOW} seconds: Blazing Sun then Gale Sphere makes a Fire Whirl, for example. There are ${COMBOS.length} to find. Each one you find goes into the Combo Book for good (in every mode, and the first time in Ninja Quest it gives XP). To open the book, hold any art button for the list of arts and tap Combo Book. Once you know a combo, the second art's button glows while the first is still fresh.` },
);
