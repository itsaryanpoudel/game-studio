/* ============================== NINJA SURVIVAL · SCREEN ============================== */
/* The thumb stick, the Strike button and the five art buttons; Ren's health and Ki; the
   wave, the villagers left and the boss's health; the list of all 26 arts (a long press on
   an art button opens it and pauses the game); the start screen and the end screen. */

/** A round picture for each art, drawn in code. */
function skillIcon(id, size) {
  const def = NinjaSkills.byId[id], c = mkCanvas(size, size), g = c.getContext('2d'), s = size / 64;
  g.scale(s, s);
  const bg = g.createRadialGradient(26, 22, 4, 32, 32, 34);
  bg.addColorStop(0, def.color); bg.addColorStop(1, '#14100c');
  g.fillStyle = bg; g.beginPath(); g.arc(32, 32, 30, 0, TAU); g.fill();
  g.lineWidth = 3; g.strokeStyle = def.ult ? '#f3c95c' : '#3a2a1a'; g.stroke();
  g.fillStyle = '#fff8e8'; g.strokeStyle = '#fff8e8'; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
  const P = (pts, close) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
  const star4 = (x, y, r) => { P([[x, y - r], [x + r * 0.28, y - r * 0.28], [x + r, y], [x + r * 0.28, y + r * 0.28], [x, y + r], [x - r * 0.28, y + r * 0.28], [x - r, y], [x - r * 0.28, y - r * 0.28]], true); g.fill(); };
  const head = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = '#fff8e8'; g.fillRect(x - r * 0.7, y - r * 0.2, r * 1.4, r * 0.35); };
  switch (id) {
    case 'blazingSun': g.fillStyle = '#fff1b0'; g.beginPath(); g.arc(32, 32, 11, 0, TAU); g.fill(); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; P([[32 + Math.cos(a) * 15, 32 + Math.sin(a) * 15], [32 + Math.cos(a) * 23, 32 + Math.sin(a) * 23]]); g.stroke(); } break;
    case 'shadowTwins': head(20, 34, 8, '#3a2a5a'); head(44, 34, 8, '#3a2a5a'); head(32, 28, 10, '#14101e'); break;
    case 'dreamMist': g.lineWidth = 2.5; g.beginPath(); for (let k = 0; k < 40; k++) { const a = k * 0.45, r = 1 + k * 0.5; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.stroke(); break;
    case 'spiritColossus': g.fillStyle = '#d8ecff'; P([[18, 46], [18, 24], [32, 14], [46, 24], [46, 46], [38, 42], [32, 48], [26, 42]], true); g.fill(); g.fillStyle = '#3f86e8'; g.fillRect(22, 28, 20, 5); break;
    case 'thousandArm': for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, x = 32 + Math.cos(a) * 18, y = 32 + Math.sin(a) * 18; g.fillStyle = '#f0d0a0'; g.beginPath(); g.arc(x, y, 4.2, 0, TAU); g.fill(); } g.fillStyle = '#c98a3a'; g.beginPath(); g.arc(32, 32, 8, 0, TAU); g.fill(); break;
    case 'shadowStep': for (let k = 0; k < 3; k++) { P([[12 + k * 4, 22 + k * 8], [30 + k * 4, 22 + k * 8]]); g.stroke(); } P([[34, 44], [52, 18]]); g.lineWidth = 4; g.stroke(); break;
    case 'shurikenFan': star4(20, 38, 9); star4(32, 26, 10); star4(44, 38, 9); break;
    case 'bladeStorm': for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; g.beginPath(); g.arc(32, 32, 16, a, a + 1.0); g.stroke(); } g.beginPath(); g.arc(32, 32, 4, 0, TAU); g.fill(); break;
    case 'thunderPalm': g.fillStyle = '#ffe95a'; P([[34, 10], [22, 34], [31, 34], [26, 54], [42, 26], [33, 26]], true); g.fill(); break;
    case 'chainLightning': P([[12, 20], [24, 30], [20, 36], [34, 40], [30, 46], [52, 48]]); g.stroke(); for (const [x, y] of [[12, 20], [34, 40], [52, 48]]) { g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); } break;
    case 'galeSphere': g.lineWidth = 2.5; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(32, 32, 18 - k * 5, 10 - k * 3, 0.4, k, k + 4.6); g.stroke(); } break;
    case 'windBlades': for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(24 + k * 6, 32, 16 - k * 2, -1, 1); g.stroke(); } break;
    case 'waterDragon': g.lineWidth = 5; g.strokeStyle = '#d8f0ff'; g.beginPath(); g.moveTo(10, 44); g.bezierCurveTo(20, 20, 32, 52, 42, 26); g.stroke(); g.fillStyle = '#d8f0ff'; g.beginPath(); g.arc(46, 22, 6, 0, TAU); g.fill(); break;
    case 'fallingStar': g.lineWidth = 4; P([[14, 14], [36, 36]]); g.stroke(); g.fillStyle = '#ffd08a'; g.beginPath(); g.arc(40, 40, 9, 0, TAU); g.fill(); break;
    case 'explodingTags': g.fillStyle = '#f2e6c4'; g.fillRect(24, 14, 16, 34); g.strokeStyle = '#b4281e'; P([[28, 20], [36, 26], [28, 32], [36, 38]]); g.stroke(); g.fillStyle = '#ffde6a'; star4(44, 14, 6); break;
    case 'icePrison': for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI; P([[32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20], [32 - Math.cos(a) * 20, 32 - Math.sin(a) * 20]]); g.stroke(); } break;
    case 'swampPit': g.fillStyle = '#4a3a18'; g.beginPath(); g.ellipse(32, 40, 22, 10, 0, 0, TAU); g.fill(); g.strokeStyle = '#d8d0a0'; g.lineWidth = 2; for (const [x, y, r] of [[24, 36, 4], [38, 40, 5], [32, 26, 3]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); } break;
    case 'shadowBind': g.strokeStyle = '#d8c8ff'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(32, 50); g.quadraticCurveTo(14 + k * 12, 32, 18 + k * 10, 14); g.stroke(); } break;
    case 'smokeBomb': g.fillStyle = '#e8e8e8'; for (const [x, y, r] of [[22, 26, 9], [34, 20, 10], [44, 30, 9]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(30, 42, 10, 0, TAU); g.fill(); break;
    case 'substitution': g.fillStyle = '#c99a5e'; g.save(); g.translate(32, 32); g.rotate(-0.5); g.fillRect(-18, -7, 36, 14); g.fillStyle = '#7a4e24'; g.beginPath(); g.ellipse(18, 0, 4, 7, 0, 0, TAU); g.fill(); g.restore(); break;
    case 'stoneWall': g.fillStyle = '#d0c8b8'; for (let k = 0; k < 4; k++) { const x = 12 + k * 11, h = 18 + (k % 2) * 8; g.fillRect(x, 48 - h, 9, h); } break;
    case 'guardianDome': g.lineWidth = 3.5; g.beginPath(); g.arc(32, 44, 20, Math.PI, TAU); g.stroke(); P([[10, 44], [54, 44]]); g.stroke(); break;
    case 'healingLotus': g.fillStyle = '#ffd0e6'; for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.55; g.beginPath(); g.ellipse(32 + Math.cos(a) * 10, 36 + Math.sin(a) * 10, 5, 12, a + Math.PI / 2, 0, TAU); g.fill(); } break;
    case 'scarecrow': g.lineWidth = 3; P([[32, 52], [32, 22]]); g.stroke(); P([[16, 30], [48, 30]]); g.stroke(); g.fillStyle = '#e8c87a'; g.beginPath(); g.arc(32, 20, 7, 0, TAU); g.fill(); break;
    case 'mindLift': {
      g.fillStyle = '#f0d8b8'; g.beginPath(); g.ellipse(32, 50, 11, 6, 0, 0, TAU); g.fill();
      for (let k = 0; k < 4; k++) { g.fillRect(23 + k * 5, 38, 3.4, 10); }
      g.strokeStyle = '#d8fff8'; g.lineWidth = 2.2;
      for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(22 + k * 10, 34); g.bezierCurveTo(18 + k * 10, 28, 26 + k * 10, 24, 22 + k * 10, 18); g.stroke(); }
      g.fillStyle = '#8a7a6a'; g.beginPath(); g.moveTo(22, 14); g.lineTo(34, 8); g.lineTo(44, 13); g.lineTo(40, 20); g.lineTo(26, 20); g.closePath(); g.fill();
      break;
    }
    case 'foxSummon': {
      g.strokeStyle = '#ffe6b0'; g.lineWidth = 2.4;
      for (let k = 0; k < 9; k++) { const a = Math.PI + 0.2 + (k / 8) * (Math.PI - 0.4); g.beginPath(); g.moveTo(32, 40); g.quadraticCurveTo(32 + Math.cos(a) * 14, 40 + Math.sin(a) * 14, 32 + Math.cos(a) * 25, 40 + Math.sin(a) * 25); g.stroke(); }
      g.fillStyle = '#fff8e8'; P([[20, 30], [23, 14], [30, 26], [34, 26], [41, 14], [44, 30], [32, 50]], true); g.fill();
      g.fillStyle = '#c0281e'; g.fillRect(26, 33, 4, 2); g.fillRect(34, 33, 4, 2); g.beginPath(); g.arc(32, 48, 2.2, 0, TAU); g.fillStyle = '#1a1010'; g.fill();
      break;
    }
    case 'summonHawk': g.fillStyle = '#f0e0c0'; P([[8, 28], [26, 30], [32, 24], [38, 30], [56, 28], [40, 36], [34, 46], [30, 46], [24, 36]], true); g.fill(); break;
    default: break;
  }
  return c;
}

const NinjaUI = {
  slotsEl: [], slotReset: [], built: false, cx: 0, cy: 0, last: {}, joy: null, pickSlot: -1, bannerT: 0,
  init() {
    if (this.built) return;
    this.built = true;
    const I = Ninja.input;
    // the thumb stick: wherever the left thumb lands in its area
    const zone = $('nJoy'), base = $('nJoyBase'), knob = $('nJoyKnob'), R = 58;
    const place = (x, y) => { base.style.transform = `translate(${x - 70}px,${y - 70}px)`; };
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.joy !== null || !Ninja.active()) return;
      this.joy = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { zone.setPointerCapture(e.pointerId); } catch (err) { /* optional */ }
      const r = zone.getBoundingClientRect();
      place(e.clientX - r.left, e.clientY - r.top);
      base.classList.add('on'); knob.style.transform = 'translate(0px,0px)';
    });
    zone.addEventListener('pointermove', (e) => {
      const j = this.joy; if (!j || e.pointerId !== j.id) return;
      let dx = e.clientX - j.x, dy = e.clientY - j.y;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      I.mx = dx / R; I.my = dy / R;
    });
    const joyEnd = (e) => {
      const j = this.joy; if (!j || e.pointerId !== j.id) return;
      this.joy = null; I.mx = I.my = 0;
      base.classList.remove('on'); knob.style.transform = 'translate(0px,0px)';
      const r = zone.getBoundingClientRect(); place(110, r.height - 120);
    };
    zone.addEventListener('pointerup', joyEnd);
    zone.addEventListener('pointercancel', joyEnd);
    // Strike: tap for one blow, hold to keep cutting
    const st = $('nStrike');
    st.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!Ninja.active()) return; I.taps = Math.min(2, I.taps + 1); I.strike = true; st.classList.add('pressed'); try { st.setPointerCapture(e.pointerId); } catch (err) { /* optional */ } });
    const stEnd = () => { I.strike = false; st.classList.remove('pressed'); };
    onTap($('nRide'), () => { if (Ninja.active() && !Game.isPaused()) I.ride = true; });
    st.addEventListener('pointerup', stEnd); st.addEventListener('pointercancel', stEnd);
    // the art buttons: tap to use, press and hold for the list of all arts
    for (let k = 0; k < 5; k++) {
      const b = $(`nSk${k}`);
      this.slotsEl.push(b);
      let timer = 0, held = false, pid = null;
      this.slotReset.push(() => { if (pid !== null) { try { b.releasePointerCapture(pid); } catch (err) { /* already gone */ } } pid = null; clearTimeout(timer); b.classList.remove('pressed'); });
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        NinjaVoice.unlock();
        if (!Ninja.active()) return;
        clearTimeout(timer);      // a new touch always starts afresh, so a press the browser never finished cannot block the button
        pid = e.pointerId; held = false; b.classList.add('pressed');
        try { b.setPointerCapture(pid); } catch (err) { /* optional */ }
        timer = setTimeout(() => { held = true; b.classList.remove('pressed'); this.openPicker(k); }, 450);
      });
      const end = (e, ok) => {
        if (e.pointerId !== pid) return;
        pid = null; clearTimeout(timer); b.classList.remove('pressed');
        if (!held && ok && Ninja.active() && !Game.isPaused()) I.cast = k;
      };
      b.addEventListener('pointerup', (e) => end(e, true));
      b.addEventListener('pointercancel', (e) => end(e, false));
    }
    onTap($('nStartNow'), () => { if (Game.world) Ninja.startNow(Game.world); });
    onTap($('nPause'), () => Game.togglePause());
    onTap($('nMenu'), () => Game.openGameMenu());
    onTap($('nPickClose'), () => this.closePicker());
    onTap($('nEndAgain'), () => { this.hideEnd(); Game.startNinja(Object.assign({}, Game.world.setup, { seed: (Math.random() * 1e6) | 0 })); });
    onTap($('nEndMenu'), () => { this.hideEnd(); Game.quitToMenu(); });
    // the start screen
    onTap($('mNinja'), () => { this.mode = 'survival'; this.openSetup(); });
    onTap($('nsBack'), () => UI.closeScreen());
    onTap($('nsStart'), () => {
      if (this.mode === 'quest') { QuestUI.start(QuestUI.readSetup(CONFIG.ninja.heroes[this.setup.hero] || 0, this.setup.difficulty)); return; }
      NinjaVoice.unlock(); UI.closeAll(); Game.startNinja(this.readSetup());
    });
    // an optional keyboard: WASD or arrows to run, Space or J to strike, 1 to 5 for the arts
    const keys = new Set();
    const keyVec = () => {
      if (this.joy) return;
      let x = 0, y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x--;
      if (keys.has('d') || keys.has('arrowright')) x++;
      if (keys.has('w') || keys.has('arrowup')) y--;
      if (keys.has('s') || keys.has('arrowdown')) y++;
      const l = Math.hypot(x, y) || 1; I.mx = x / l; I.my = y / l;
    };
    window.addEventListener('keydown', (e) => {
      if (!Ninja.active() || e.repeat && !['w', 'a', 's', 'd'].includes(e.key.toLowerCase())) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) { keys.add(k); keyVec(); e.preventDefault(); }
      else if (k === ' ' || k === 'j') { I.taps = Math.min(2, I.taps + 1); I.strike = true; e.preventDefault(); }
      else if (k >= '1' && k <= '5' && !Game.isPaused()) I.cast = +k - 1;
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (keys.delete(k)) keyVec();
      if (k === ' ' || k === 'j') I.strike = false;
    });
  },

  /* ---------------------------------------------------------------- start screen */
  setup: { difficulty: 'normal', mapType: 'forest', hero: null },   // hero: the last ninja chosen, read when the screen first opens
  /** All the ninjas to choose from, boys and girls in two rows you can swipe along, each with a 3D portrait
      (drawn a few at a time so the screen opens at once; just names where 3D drawing is off). */
  heroCards() {
    const box = $('nsHero'), list = CONFIG.ninja.heroes;
    if (this.setup.hero == null) this.setup.hero = Store.get('ninjaHero', 0);
    if (!(this.setup.hero >= 0 && this.setup.hero < list.length)) this.setup.hero = 0;
    if (!this.heroBtns) {
      this.heroBtns = []; box.innerHTML = '';
      for (const girls of [false, true]) {
        const row = document.createElement('div'); row.className = 'nHeroRow';
        const lab = document.createElement('span'); lab.className = 'nHeroLab'; lab.textContent = girls ? 'Girls' : 'Boys';
        box.append(lab, row);
        list.forEach((look, k) => {
          const L = N3.LOOKS[look]; if (!!L.girl !== girls) return;
          const b = document.createElement('button');
          b.className = 'nHero'; b.setAttribute('aria-label', L.name);
          const c = document.createElement('canvas'); c.width = c.height = 128;
          const n = document.createElement('b'); n.textContent = L.name;
          b.append(c, n);
          onTap(b, () => { this.setup.hero = k; Store.set('ninjaHero', k); this.heroCards(); });
          row.appendChild(b); this.heroBtns[k] = b;
        });
      }
      this.drawPortraits();
    }
    this.heroBtns.forEach((b, k) => b.classList.toggle('on', k === this.setup.hero));
    const L = N3.LOOKS[list[this.setup.hero]];
    $('nsHeroInfo').textContent = `${L.name}: ${L.desc}.`;
    const on = this.heroBtns[this.setup.hero];
    if (on && on.scrollIntoView && !this.heroSeen) { this.heroSeen = true; on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  },
  async drawPortraits() {
    if (!N3.init()) return;
    const list = CONFIG.ninja.heroes;
    // the chosen one first, then the rest
    const order = [this.setup.hero, ...list.map((_, k) => k).filter((k) => k !== this.setup.hero)];
    for (const k of order) {
      const look = list[k], b = this.heroBtns[k]; if (!b) continue;
      b.querySelector('canvas').getContext('2d').drawImage(N3.portrait(128, look ? `L${look}` : ''), 0, 0);
      await nextFrame();
    }
  },
  openSetup() {
    const s = this.setup;
    const seg = (id, items, key) => {
      const box = $(id); box.innerHTML = '';
      for (const [value, label] of items) {
        const b = document.createElement('button');
        b.className = `btn${s[key] === value ? ' on' : ''}`; b.textContent = label;
        onTap(b, () => { s[key] = value; this.openSetup(); });
        box.appendChild(b);
      }
    };
    seg('nsDiff', Object.entries(CONFIG.difficulties), 'difficulty');
    seg('nsType', Object.entries(CONFIG.map.typeNames), 'mapType');
    const d = CONFIG.ninja.diff[s.difficulty];
    $('nsDiffNote').textContent = s.difficulty === 'easy' ? 'Fewer, weaker monsters, and your ninja is tougher.' : s.difficulty === 'hard' ? 'More monsters that hit harder, and your ninja falls sooner.' : 'A fair fight.';
    this.heroCards();
    QuestUI.setupScreen(this.mode === 'quest');
    if (!UI.screenStack.includes('nSetup')) UI.openScreen('nSetup');
    void d;
  },
  readSetup() {
    return Object.assign(defaultSetup(), { mode: 'ninja', hero: CONFIG.ninja.heroes[this.setup.hero] || 0, difficulty: this.setup.difficulty, mapType: this.setup.mapType, size: 'small', opponents: 1, reveal: 'visible', victory: 'conquest', seed: (Math.random() * 1e6) | 0 });
  },

  /* ---------------------------------------------------------------- entering a game */
  /** Gets the 3D figures ready while the loading bar shows. */
  async prepare(world, progress) {
    if (!N3.init()) return false;
    N3.clear(); NinjaDraw.reset();
    const b = NinjaDraw.bucket();
    await N3.prebake([{ kind: 'ninja', variant: Ninja.variant(world), anims: ['idle', 'run'] }, { kind: 'slime', anims: ['walk'] }], b, progress);
    if (N3.ANIMS.kitsune && [...(world.ninja.slots || []), ...(world.ninja.known || [])].includes('foxSummon')) await N3.prebake([{ kind: 'kitsune', variant: 'white', anims: ['howl'] }], b);
    this.portrait = N3.portrait(128, Ninja.variant(world));
    this.cutFace = N3.portrait(256, Ninja.variant(world));
    for (const look of [20, 21, world.ninja.look]) NinjaTalk.face(look);
    return true;
  },
  enter(world) {
    const N = world.ninja;
    $('hud').classList.add('ninja');
    $('nHud').hidden = false; $('nEnd').hidden = true; $('nPicker').hidden = true;
    const pc = $('nPortrait'), g = pc.getContext('2d');
    g.clearRect(0, 0, pc.width, pc.height);
    if (this.portrait) g.drawImage(this.portrait, 0, 0, pc.width, pc.height);
    this.last = {}; this.renderSlots(world);
    $('nName').textContent = N.name; $('nDownName').textContent = N.name;
    const h = Ninja.hero(world), a = world.map.heightAt(h.x, h.y);
    this.cx = (h.x - h.y) * 32; this.cy = (h.x + h.y) * 16 - a * 16 - 18;
    Camera.zoom = 1.25; Camera.x = this.cx; Camera.y = this.cy; Camera.clamp();
    const r = $('nJoy').getBoundingClientRect();
    $('nJoyBase').style.transform = `translate(${110 - 70}px,${r.height - 120 - 70}px)`;
    Music.want('peace');
    if (N.quest) { QuestUI.enter(world); return; }
    const help = () => UI.msg('Protect the villagers! Run with the left thumb, tap Strike to cut, and tap an art button to use it. Hold an art button to swap it for any of the 27 arts.', 9000);
    if (!NinjaTalk.seen && !NinjaTalk.off) {
      // the teacher speaks once the village has come to life for a moment
      NinjaTalk.seen = true;
      setTimeout(() => { if (Game.world !== world || Game.state !== 'play') return; if (NinjaTalk.play(world, 'opening')) NinjaTalk.done = help; else help(); }, 600);
    } else help();
    void N;
  },
  leave() {
    $('hud').classList.remove('ninja');
    QuestUI.leave();
    $('nHud').hidden = true; $('nPicker').hidden = true; $('nEnd').hidden = true;
    NinjaCall.endCut(); NinjaTalk.done = null; NinjaTalk.end(); NinjaVoice.stop();
    Ninja.input.mx = Ninja.input.my = 0; Ninja.input.strike = false; Ninja.input.taps = 0; Ninja.input.cast = -1;
  },
  renderSlots(world) {
    const N = world.ninja;
    N.slots.forEach((id, k) => {
      const b = this.slotsEl[k], def = NinjaSkills.byId[id];
      b.querySelector('.ic').replaceChildren(skillIcon(id, 112));
      b.querySelector('.ki').textContent = def.ki;
      b.dataset.id = id;
      b.setAttribute('aria-label', `${def.name}, ${def.ki} Ki`);
    });
  },

  /* ---------------------------------------------------------------- every frame */
  frame(dt, nowMs) {
    const w = Game.world, N = w.ninja;
    N3.frameStart();
    NinjaCall.frame(nowMs);
    const h = Ninja.hero(w);
    if (h && h.down <= 0) {
      const a = Game.isPaused() ? 1 : Game.alpha, ix = h.px + (h.x - h.px) * a, iy = h.py + (h.y - h.py) * a;
      const gx = (ix - iy) * 32, gy = (ix + iy) * 16 - w.map.heightAt(ix, iy) * 16 - 18;
      const k = 1 - Math.exp((-dt / 1000) * 10);
      this.cx += (gx - this.cx) * k; this.cy += (gy - this.cy) * k;
    }
    const sh = Game.isPaused() ? 0 : N.shake;
    Camera.x = this.cx + (sh ? (Math.random() - 0.5) * sh * 2 : 0); Camera.y = this.cy + (sh ? (Math.random() - 0.5) * sh * 1.4 : 0);
    Camera.vx = Camera.vy = 0; Camera.clamp();
    if (nowMs - (this.uiAt || 0) > 66) { this.uiAt = nowMs; this.update(w, h); }
  },
  /** The camera jumps straight to the ninja (after he travels or gets up again). */
  snap(world) {
    const h = Ninja.hero(world); if (!h) return;
    this.cx = (h.x - h.y) * 32; this.cy = (h.x + h.y) * 16 - world.map.heightAt(h.x, h.y) * 16 - 18;
    Camera.x = this.cx; Camera.y = this.cy; Camera.clamp(); Game.drawGen++;
  },
  set(id, prop, v) { const key = id + prop; if (this.last[key] === v) return; this.last[key] = v; const el = $(id); if (prop === 'text') el.textContent = v; else if (prop === 'hidden') el.hidden = v; else el.style.setProperty(prop, v); },
  update(w, h) {
    const N = w.ninja, C = CONFIG.ninja;
    // Ride / Get off: shown while the spirit fox is out and close
    const fox = NinjaSkills.fox(w), canRide = h.ride === 'kitsune' || (fox && !(fox.rise > 0) && Math.hypot(fox.x - h.x, fox.y - h.y) < 4 && !(h.down > 0));
    this.set('nRide', 'hidden', !canRide);
    this.set('nRideTxt', 'text', h.ride === 'kitsune' ? 'Get off' : 'Ride');
    this.set('nHpFill', '--f', (h.hp / h.maxHp).toFixed(3));
    this.set('nHpTxt', 'text', `${Math.ceil(Math.max(0, h.hp))} / ${h.maxHp}`);
    this.set('nKiFill', '--f', (N.ki / C.kiMax).toFixed(3));
    this.set('nKiTxt', 'text', `${Math.floor(N.ki)} Ki`);
    if (N.quest) QuestUI.update(w, h);
    else {
      this.set('nVill', 'text', String(N.people ?? 0));
      const waveTxt = N.wave ? `Wave ${N.wave} / ${C.waves}` : 'Get ready';
      this.set('nWaveNo', 'text', waveTxt);
      let sub = '';
      if (N.phase === 'prep' || N.phase === 'gap') sub = `${N.wave ? 'Next wave' : 'First wave'} in ${Math.ceil(N.t)} s`;
      else if (N.phase === 'fight') sub = `Monsters left: ${N.alive + N.queue.length}`;
      else if (N.phase === 'won') sub = 'The village is safe!';
      else sub = 'The village has fallen';
      this.set('nWaveSub', 'text', sub);
      this.set('nStartNow', 'hidden', !(N.phase === 'prep' || N.phase === 'gap'));
    }
    // the boss's health
    const boss = N.quest ? QuestUI.boss(w, h) : N.bosses[0];
    this.set('nBoss', 'hidden', !boss);
    if (boss) { this.set('nBossName', 'text', boss.wname || CONFIG.units[boss.type].name); this.set('nBossFill', '--f', (boss.hp / boss.maxHp).toFixed(3)); }
    // the art buttons: Ki and the time left before each can be used again
    N.slots.forEach((id, k) => {
      const def = NinjaSkills.byId[id], cd = N.cd[id] || 0, b = this.slotsEl[k];
      const f = cd > 0 ? (cd / def.cd).toFixed(3) : '0';
      if (this.last['cd' + k] !== f) { this.last['cd' + k] = f; b.style.setProperty('--cd', f); b.querySelector('.cdt').textContent = cd > 0 ? Math.ceil(cd) : ''; }
      const poor = N.ki < def.ki;
      if (this.last['poor' + k] !== poor) { this.last['poor' + k] = poor; b.classList.toggle('poor', poor); }
    });
    // Ren down
    this.set('nDown', 'hidden', !(h.down > 0));
    if (h.down > 0) this.set('nDownT', 'text', String(Math.ceil(h.down)));
    // which way to run when villagers are attacked off screen
    this.arrow(w, N);
    if (this.bannerT && performance.now() > this.bannerT) { this.bannerT = 0; $('nBanner').classList.remove('show'); }
  },
  arrow(w, N) {
    const el = $('nAlert'), A = N.alert;
    if (!A || w.tick - A.t > 4 * TPS) { if (!el.hidden) el.hidden = true; return; }
    const gx = (A.x - A.y) * 32, gy = (A.x + A.y) * 16, sx = (gx - Camera.x) * Camera.zoom + View.w / 2, sy = (gy - Camera.y) * Camera.zoom + View.h / 2;
    const m = 70;
    if (sx > m && sx < View.w - m && sy > m && sy < View.h - m) { if (!el.hidden) el.hidden = true; return; }
    const cx = View.w / 2, cy = View.h / 2, a = Math.atan2(sy - cy, sx - cx);
    const k = Math.min((View.w / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (View.h / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
    el.hidden = false;
    el.style.transform = `translate(${cx + Math.cos(a) * k - 28}px,${cy + Math.sin(a) * k - 28}px) rotate(${a}rad)`;
  },
  banner(big, small) {
    $('nBannerBig').textContent = big; $('nBannerSmall').textContent = small;
    const b = $('nBanner'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    this.bannerT = performance.now() + 2600;
  },
  /** A short line above the art buttons. */
  tip(text, ms = 1800) {
    const t = $('nTip'); t.textContent = text; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(this.tipT); this.tipT = setTimeout(() => t.classList.remove('show'), ms);
  },
  deny(slot, why) {
    const b = this.slotsEl[slot]; if (!b) return;
    b.classList.remove('deny'); void b.offsetWidth; b.classList.add('deny');
    const N = Game.world && Game.world.ninja, def = N && NinjaSkills.byId[N.slots[slot]];
    if (def) this.tip(why === 'ki' ? `${def.name} needs ${def.ki} Ki. You have ${Math.floor(N.ki)}.`
      : why === 'cool' ? `${def.name} is ready again in ${Math.ceil(N.cd[def.id] || 0)} s.`
      : `${def.name}: no monster close enough.`);
    if (why === 'ki') { const k = $('nKi'); k.classList.remove('deny'); void k.offsetWidth; k.classList.add('deny'); }
  },
  cast(slot, def) {
    const b = this.slotsEl[slot]; if (b) { b.classList.remove('cast'); void b.offsetWidth; b.classList.add('cast'); }
    if (def && Game.world) NinjaCall.art(Game.world, def);     // the ninja shouts the art's name
  },

  /* ---------------------------------------------------------------- the list of all arts */
  openPicker(slot) {
    const w = Game.world, N = w && w.ninja;
    if (!N || N.over) return;
    for (const r of this.slotReset) r();      // no art button stays half-pressed behind the list
    this.pickSlot = slot;
    Game.pause('picker');
    Ninja.input.mx = Ninja.input.my = 0; Ninja.input.strike = false;
    Sound.play('open');
    const cur = N.slots[slot];
    // in Ninja Quest only the arts learned from scrolls can be chosen; the rest wait at the bottom of the list
    const known = N.known ? new Set(N.known) : null;
    $('nPickTitle').textContent = `Choose an art for button ${slot + 1}`;
    $('nPickSub').textContent = `Now on this button: ${NinjaSkills.byId[cur].name}. ${known ? `You know ${known.size} of ${NinjaSkills.list.length} arts. ` : ''}The game is paused.`;
    const box = $('nPickList'); box.innerHTML = '';
    const list = known ? [...NinjaSkills.list.filter((d) => known.has(d.id)), ...NinjaSkills.list.filter((d) => !known.has(d.id))] : NinjaSkills.list;
    for (const def of list) {
      const on = N.slots.indexOf(def.id), locked = known && !known.has(def.id);
      const card = document.createElement('button');
      card.className = `nCard${on === slot ? ' cur' : on >= 0 ? ' used' : ''}${def.ult ? ' ult' : ''}${locked ? ' locked' : ''}`;
      const ic = document.createElement('div'); ic.className = 'ic'; ic.appendChild(skillIcon(def.id, 96));
      const tx = document.createElement('div'); tx.className = 'tx';
      tx.innerHTML = `<b></b><span class="meta"></span><span class="desc"></span>`;
      tx.querySelector('b').textContent = def.name;
      tx.querySelector('.meta').textContent = `${def.group} \u00b7 ${def.ki} Ki \u00b7 ready again after ${def.cd} s${def.need ? ' \u00b7 needs a monster close by' : ''}${on >= 0 ? ` \u00b7 on button ${on + 1}` : ''}`;
      tx.querySelector('.desc').textContent = def.desc;
      card.append(ic, tx);
      onTap(card, () => { if (locked) { Sound.play('denied'); this.tip(`${def.name}: not learned yet. Light shrines, clear lairs and outlast a Blood Moon to find scrolls.`, 3600); } else this.choose(def.id); });
      box.appendChild(card);
    }
    $('nPicker').hidden = false;
  },
  choose(id) {
    const N = Game.world.ninja, slot = this.pickSlot, was = N.slots[slot], other = N.slots.indexOf(id);
    if (other >= 0 && other !== slot) N.slots[other] = was;      // already on another button: the two swap
    N.slots[slot] = id;
    this.renderSlots(Game.world); this.last = {};
    Sound.play('select');
    this.closePicker();
    this.cast(slot);
    this.tip(`${NinjaSkills.byId[id].name} is on button ${slot + 1}. Tap it to use it.`, 2600);
  },
  closePicker() {
    $('nPicker').hidden = true; this.pickSlot = -1;
    Game.resume('picker');
  },

  /* ---------------------------------------------------------------- the end */
  showEnd(win) {
    const w = Game.world, N = w.ninja;
    if (!N || Game.world !== w) return;
    Game.pause('over');
    $('nEndTitle').textContent = win ? 'The village is safe!' : 'The village has fallen';
    $('nEndWhy').textContent = win ? `${N.name} held off all ${CONFIG.ninja.waves} waves.` : 'No villager is left.';
    $('nEnd').classList.toggle('win', win);
    const secs = Math.max(0, ((N.endTick ?? w.tick) - N.startTick) / TPS), mm = Math.floor(secs / 60), ss = Math.floor(secs % 60);
    const rows = [
      ['Waves survived', `${win ? N.wave : Math.max(0, N.wave - 1)} of ${CONFIG.ninja.waves}`],
      ['Monsters slain', N.kills], ['Villagers lost', N.lost], ['Arts used', N.used || 0], ['Knocked down', `${N.downs} time${N.downs === 1 ? '' : 's'}`],
      ['Time', `${mm}:${String(ss).padStart(2, '0')}`], ['Difficulty', CONFIG.difficulties[w.setup.difficulty] || 'Normal'],
    ];
    const t = $('nEndTable'); t.innerHTML = '';
    for (const [k, v] of rows) { const tr = document.createElement('tr'); const a = document.createElement('td'), b = document.createElement('td'); a.textContent = k; b.textContent = v; tr.append(a, b); t.appendChild(tr); }
    $('nEnd').hidden = false;
  },
  hideEnd() { $('nEnd').hidden = true; Game.resume('over'); },
};
