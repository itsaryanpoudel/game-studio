/* ================================== MAIN ================================== */
function isStandalone() {
  try { return window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches; } catch (err) { return false; }
}
/** True when the iPad itself is upright (in Split View the window can be tall while the iPad is sideways). */
function isPortraitDevice() {
  const so = window.screen && window.screen.orientation && window.screen.orientation.type;
  if (typeof so === 'string' && so) return so.startsWith('portrait');
  if (typeof window.orientation === 'number') return window.orientation % 180 === 0;
  return window.innerHeight > window.innerWidth * 1.15;
}
function sameSetup(a, b) { return !!a && !!b && ['size', 'mapType', 'opponents', 'colorId', 'startRes', 'popLimit', 'seed'].every((k) => a[k] === b[k]); }

function makeAppIcon() {
  const S = 180, c = mkCanvas(S, S), g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, S); bg.addColorStop(0, '#3b5a86'); bg.addColorStop(0.62, '#a8c0d4'); bg.addColorStop(0.63, '#5d8a3a'); bg.addColorStop(1, '#2f4a1c');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  const wall = g.createLinearGradient(50, 0, 130, 0); wall.addColorStop(0, '#e2dccd'); wall.addColorStop(1, '#8c8578');
  g.fillStyle = wall;
  g.beginPath(); g.moveTo(52, 150); g.lineTo(52, 62); for (let k = 0; k < 5; k++) { const x = 52 + k * 19; g.lineTo(x, 50); g.lineTo(x + 10, 50); g.lineTo(x + 10, 62); g.lineTo(x + 19, 62); } g.lineTo(128, 150); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(40,30,20,0.5)'; g.lineWidth = 2;
  for (let y = 74; y < 150; y += 14) { g.beginPath(); g.moveTo(52, y); g.lineTo(128, y); g.stroke(); }
  g.fillStyle = '#2a1a0c'; g.beginPath(); g.moveTo(78, 150); g.lineTo(78, 118); g.arc(90, 118, 12, Math.PI, 0); g.lineTo(102, 150); g.fill();
  g.strokeStyle = '#2a1a0c'; g.lineWidth = 4; g.beginPath(); g.moveTo(90, 50); g.lineTo(90, 14); g.stroke();
  g.fillStyle = '#2d64d8'; g.beginPath(); g.moveTo(92, 16); g.quadraticCurveTo(112, 12, 128, 22); g.quadraticCurveTo(112, 30, 92, 34); g.fill();
  g.fillStyle = '#f3c95c'; g.beginPath(); g.arc(90, 13, 4, 0, TAU); g.fill();
  return c.toDataURL();
}

const Game = {
  state: 'boot', world: null, terr: null, mini: null, inGame: false, bgIsSave: false, busy: false,
  paused: new Set(), speedIdx: 0, acc: 0, alpha: 0, visTime: 0, last: 0, lastDrawn: 0, lastSave: 0,
  fps: 60, fFrames: 0, fStart: 0, fWork: false, drawKey: '', driftA: 0, drawGen: 0, markers: [], idleIdx: 0,
  sfxAt: {}, noteAt: {}, placing: null, rallying: -1, housedAt: -1e9,
  settings: { saver: false, fps: false, vol: 70 },

  async boot(hot) {
    this.canvas = $('game');
    Renderer.init(this.canvas);
    this.settings = Object.assign({ saver: false, fps: false, vol: 70 }, Store.get('settings', {}));
    Sound.setVolume(this.settings.vol / 100);
    UI.init();
    Input.init(this.canvas, $('minimap'));
    this.listen();
    $('loadTitle').textContent = 'Preparing the land…';
    $('loading').hidden = false;
    this.resize();
    this.frameBound = (t) => this.frame(t);
    requestAnimationFrame(this.frameBound);
    await Art.init((f) => UI.loadProgress(f * 0.55));
    UI.applyArt();
    const icon = makeAppIcon();
    for (const rel of ['apple-touch-icon', 'icon']) { const l = document.createElement('link'); l.rel = rel; l.href = icon; document.head.appendChild(l); }
    const save = (hot && hot.save && hot.save.v === CONFIG.saveVersion) ? hot.save : Save.load();
    if (hot && hot.inGame && save) { await this.startGame(save.setup, save); return; }
    const bgSetup = save ? save.setup : Object.assign(defaultSetup(), { mapType: ['river', 'lakes', 'forest', 'river'][Math.floor(Math.random() * 4)] });
    await this.buildWorld(bgSetup, (f) => UI.loadProgress(0.55 + f * 0.45));
    this.bgIsSave = !!save;
    const c = this.world.map.N / 2;
    Camera.zoom = 1; Camera.centerOn(c, c, 0);
    this.showMainMenu();
  },
  listen() {
    const doc = document;
    doc.addEventListener('gesturestart', (e) => e.preventDefault());
    doc.addEventListener('gesturechange', (e) => e.preventDefault());
    doc.addEventListener('touchmove', (e) => { const t = e.target; if (!(t && t.closest && t.closest('.panel'))) e.preventDefault(); }, { passive: false });
    doc.addEventListener('dblclick', (e) => e.preventDefault());
    doc.addEventListener('contextmenu', (e) => e.preventDefault());
    doc.addEventListener('selectstart', (e) => e.preventDefault());
    doc.addEventListener('pointerdown', () => Sound.unlock(), true);
    doc.addEventListener('touchend', () => Sound.unlock(), true);
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) this.onHidden(); else Sound.unlock(); });
    window.addEventListener('pagehide', () => this.onHidden());
    window.addEventListener('blur', () => { if (this.state === 'play') Save.write(); });
    let queued = false;
    const onResize = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; this.resize(); }); };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => { onResize(); setTimeout(onResize, 350); });
    if (window.screen && window.screen.orientation && window.screen.orientation.addEventListener) window.screen.orientation.addEventListener('change', onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
    doc.addEventListener('fullscreenchange', () => UI.renderSettings());
    doc.addEventListener('webkitfullscreenchange', () => UI.renderSettings());
    if (window.ResizeObserver) {
      new ResizeObserver(() => this.layout()).observe($('topbar'));
      new ResizeObserver(() => this.fitLeftbar()).observe($('info'));
      new ResizeObserver(() => { if (this.mini && !$('hud').hidden) this.mini.resize(); }).observe($('minimap'));
    }
  },
  layout() {
    const tb = $('topbar');
    if (!$('hud').hidden && tb.offsetHeight) document.documentElement.style.setProperty('--top', `${tb.offsetHeight}px`);
    this.fitLeftbar();
    if (this.inGame && this.world) UI.showInfo(true);
  },
  /** The left buttons wrap into a second column when a short or narrow window would push them into the minimap or the info panel. */
  fitLeftbar() {
    const hud = $('hud'), lb = $('leftbar');
    if (hud.hidden) return;
    const n = lb.children.length, root = document.documentElement;
    const top = lb.getBoundingClientRect().top, first = lb.firstElementChild.getBoundingClientRect();
    const btn = first.height || 56, gap = parseFloat(getComputedStyle(lb).rowGap) || 8, right = first.left + btn * 2 + gap;
    let limit = $('mmBox').getBoundingClientRect().top;
    const info = $('info');
    if (!info.hidden) { const r = info.getBoundingClientRect(); if (r.left < right && r.height) limit = Math.min(limit, r.top); }
    const rows = clamp(Math.floor((limit - 8 - top + gap) / (btn + gap)), 2, n);
    if (this.lbRows !== rows) { this.lbRows = rows; root.style.setProperty('--lbrows', rows); }
  },
  resize() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    const cap = this.settings.saver ? Math.min(View.dprCap, CONFIG.render.dprReduced) : View.dprCap;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, cap));
    View.w = w; View.h = h; View.dpr = dpr;
    const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; }
    Camera.clamp();
    this.layout();
    if (this.mini && !$('hud').hidden) this.mini.resize();
    this.checkOrientation();
    this.drawKey = '';
  },
  checkOrientation() {
    const portrait = isPortraitDevice();
    const small = !portrait && (window.innerWidth < 320 || window.innerHeight < 360);
    $('rotate').hidden = !portrait;
    $('small').hidden = !small;
    if (portrait) this.paused.add('rotate'); else this.paused.delete('rotate');
    if (small) this.paused.add('small'); else this.paused.delete('small');
    if (portrait || small) { Input.reset(); }
    this.refreshPause();
  },
  async buildWorld(setup, progress) {
    const { map, objects } = await generateMap(setup, progress);
    Paths.reset();
    const world = new World(setup, map, objects);
    this.terr = new TerrainRenderer(map, world);
    this.mini = new Minimap($('minimap'), world);
    Camera.setMap(map.N);
    this.world = world;
    this.drawKey = '';
  },
  disposeWorld() {
    if (this.terr) this.terr.dispose();
    if (this.mini && this.mini.base) this.mini.base.width = this.mini.base.height = 0;
    this.terr = null; this.mini = null; this.world = null;
  },
  showMainMenu() {
    this.state = 'menu';
    $('loading').hidden = true; $('hud').hidden = true;
    $('mainMenu').hidden = false;
    $('mContinue').hidden = !Save.load();
    this.driftA = Math.random() * TAU;
    this.paused.delete('user'); this.paused.delete('menu');
    this.refreshPause();
    this.checkOrientation();
  },
  async startGame(setup, saved) {
    if (this.busy) return;
    this.busy = true;
    try {
      this.state = 'loading'; this.inGame = false;
      Input.reset(); Tutorial.hide(); Tooltip.hide();
      $('hud').hidden = true; $('mainMenu').hidden = true;
      $('loadTitle').textContent = saved ? 'Returning to your realm…' : 'Shaping the land…';
      UI.loadProgress(0); $('loading').hidden = false;
      this.disposeWorld();
      await nextFrame();
      await this.buildWorld(setup, (f) => UI.loadProgress(f * 0.92));
      this.bgIsSave = false;
      await this.enterPlay(saved);
    } finally { this.busy = false; }
  },
  async enterPlay(saved) {
    const w = this.world, map = w.map;
    w.selection.length = 0;
    this.markers.length = 0;
    Input.setSelectMode(false);
    this.paused.clear(); this.acc = 0;
    if (saved) {
      Save.apply(w, saved);
      Camera.zoom = clamp(saved.cam.zoom || 1, CONFIG.camera.zoomMin, CONFIG.camera.zoomMax);
      Camera.x = saved.cam.x; Camera.y = saved.cam.y; Camera.vx = Camera.vy = 0;
      this.speedIdx = clamp(saved.speedIdx | 0, 0, CONFIG.sim.speeds.length - 1);
    } else {
      const th = w.entities[w.players[0].townHall];
      Camera.zoom = CONFIG.camera.zoomStart;
      Camera.centerOn(th.x, th.y, map.heightAt(th.x, th.y) + 3);
      this.speedIdx = 0;
    }
    Camera.clamp();
    UI.loadProgress(0.95);
    await nextFrame();
    const hw = View.w / 2 / Camera.zoom, hh = View.h / 2 / Camera.zoom;
    this.terr.prepare(Camera.x - hw, Camera.y - hh, Camera.x + hw, Camera.y + hh);
    UnitArt.prewarm(w);
    UI.loadProgress(1);
    $('loading').hidden = true; $('mainMenu').hidden = true; $('hud').hidden = false;
    this.state = 'play'; this.inGame = true;
    this.layout();
    this.mini.resize();
    UI.showInfo();
    UI.update(performance.now(), true);
    this.checkOrientation();
    this.lastSave = performance.now();
    Save.write();
    Sound.play('start');
    const s = w.setup;
    UI.msg(saved ? 'Welcome back to your realm.' : `${CONFIG.map.sizeNames[s.size]} ${CONFIG.map.typeNames[s.mapType]} map · seed ${s.seed}`, 3000);
    Tutorial.maybeStart();
  },
  continueGame() {
    const save = Save.load();
    if (!save) { $('mContinue').hidden = true; UI.msg('There is no saved game yet.'); return; }
    if (this.world && this.bgIsSave && sameSetup(this.world.setup, save.setup)) {
      $('mainMenu').hidden = true;
      this.bgIsSave = false;
      this.enterPlay(save);
    } else this.startGame(save.setup, save);
  },
  quitToMenu() {
    Save.write();
    this.inGame = false; this.bgIsSave = true;
    if (this.world) this.world.selection.length = 0;
    Input.reset(); Tutorial.hide(); Tooltip.hide();
    UI.showInfo();
    this.showMainMenu();
  },
  playing() { return this.state === 'play' && !!this.world && !UI.screenStack.length && !this.paused.has('rotate') && !this.paused.has('small'); },
  isPaused() { return this.paused.size > 0; },
  pause(reason, why) { this.paused.add(reason); if (why) $('pauseWhy').textContent = why; this.refreshPause(); },
  resume(reason) { this.paused.delete(reason); this.refreshPause(); },
  togglePause() { if (this.paused.has('user')) this.resume('user'); else this.pause('user', 'The game is paused. You can still look around.'); },
  refreshPause() {
    $('pauseBanner').hidden = !(this.state === 'play' && this.paused.has('user') && !this.paused.has('menu'));
    if (this.state === 'play' && this.world) UI.update(performance.now(), true);
  },
  cycleSpeed() { this.speedIdx = (this.speedIdx + 1) % CONFIG.sim.speeds.length; UI.update(performance.now(), true); },
  openGameMenu() { this.pause('menu'); Input.reset(); UI.openScreen('gameMenu'); Sound.play('open'); },
  closeGameMenu() { UI.closeScreen(); },
  /** Called when the last open menu screen closes. */
  screensClosed() {
    if (this.state === 'play') {
      this.resume('menu');
      if (Tutorial.pending && !Store.get('tutorialDone', false)) Tutorial.maybeStart();
    } else if (this.state === 'menu') $('mainMenu').hidden = false;
  },
  onHidden() {
    if (this.state === 'play' && this.inGame) {
      if (!this.paused.has('user')) this.pause('user', 'Paused while you were away. Your game was saved.');
      Save.write();
    }
  },
  setSetting(k, v) {
    this.settings[k] = v;
    Store.set('settings', this.settings);
    if (k === 'vol') { Sound.setVolume(v / 100); $('sVolOut').textContent = String(v); }
    if (k === 'saver') this.resize();
    UI.renderSettings();
    if (this.state === 'play') UI.update(performance.now(), true);
  },
  canFullscreen() { return !isStandalone() && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); },
  isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  toggleFullscreen() {
    const el = document.documentElement;
    try {
      if (this.isFullscreen()) { const p = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (p && p.catch) p.catch(() => {}); }
      else { const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (p && p.catch) p.catch(() => UI.msg('Full screen is not allowed here.')); }
    } catch (err) { UI.msg('Full screen is not allowed here.'); }
  },
  select(ids, quiet) {
    const w = this.world;
    if (this.placing) this.cancelPlacement(true);
    if (this.rallying >= 0) this.endRally(true);
    UI.cmdMode = '';
    w.selection = ids;
    this.drawGen++;
    UI.showInfo(true);
    UI.update(performance.now(), true);
    if (!ids.length || quiet) return;
    const e = w.entities[ids[0]];
    if (e.kind === KIND.UNIT) Sound.play(e.carcass ? 'selectFood' : e.animal ? (e.type === 'sheep' ? 'bleat' : e.type === 'boar' ? 'grunt' : 'selectDeer') : e.type === 'scout' ? 'selectScout' : 'selectVillager');
    else Sound.play({ [KIND.TREE]: 'selectWood', [KIND.GOLD]: 'selectRock', [KIND.STONE]: 'selectRock', [KIND.FISH]: 'selectWater', [KIND.BUILDING]: 'selectBuilding' }[e.kind] || 'select');
    Tutorial.event('select');
    if (e.kind === KIND.UNIT && e.owner === 0 && !e.animal) Tutorial.event('selectUnit');
  },
  dropFromSelection(id) {
    const w = this.world;
    if (!w) return;
    const k = w.selection.indexOf(id);
    if (k < 0) return;
    w.selection = w.selection.filter((x) => x !== id);
    this.drawGen++;
    UI.showInfo(true);
  },
  /** Your own people and sheep among the selection, which can take orders. */
  ownUnits() {
    const w = this.world, out = [];
    for (const id of w.selection) { const e = w.entities[id]; if (e && e.kind === KIND.UNIT && e.owner === 0 && e.alive) out.push(e); }
    return out;
  },
  /** Double tap: everything of that type you own that is on screen. */
  selectAllOfType(e) {
    const pool = e.kind === KIND.UNIT ? Renderer.shown : Renderer.list;
    const ids = pool.filter((o) => o.type === e.type && o.owner === e.owner && !o.dead && (o.kind !== KIND.UNIT || o.alive)).map((o) => o.id);
    this.select(ids.length ? ids : [e.id]);
  },
  /** A tap on the map: a command for selected units, or a new selection. Returns what was tapped. */
  tapAt(x, y, prevId) {
    if (this.placing) { this.movePlacement(x, y); Sound.play('tick'); return -3; }
    if (this.rallying >= 0) { this.rallyAt(x, y); return -3; }
    const w = this.world, e = Renderer.pick(x, y, w);
    if (e && prevId === e.id && e.kind === KIND.UNIT && e.owner === 0 && e.alive) { this.selectAllOfType(e); return -3; }
    const units = this.ownUnits();
    if (units.length && this.commandAt(e, x, y, units)) return e ? e.id : -1;
    if (e) this.select([e.id]);
    else if (w.selection.length) { this.select([]); Sound.play('deselect'); }
    return e ? e.id : -1;
  },
  mark(target, x, y, color) { this.markers.push({ target: target ? target.id : -1, x, y, color, t0: this.visTime }); this.drawGen++; },
  commandAt(e, x, y, units) {
    const w = this.world, vills = units.filter((u) => u.type === 'villager'), others = units.filter((u) => u.type !== 'villager');
    if (e) {
      if (e.kind === KIND.UNIT && !e.animal && e.owner === 0) return false;
      if (e.kind === KIND.UNIT && e.animal && !e.carcass && e.type === 'sheep' && e.owner === 0 && !vills.length) return false;
      if (e.kind === KIND.UNIT && e.animal && (e.alive || e.carcass)) {
        if (vills.length) Orders.gather(w, vills, e);
        const fighters = others.filter((u) => !u.animal && e.alive && CONFIG.units[u.type].attack > 0);
        if (fighters.length) Orders.hunt(w, fighters, e);
        const rest = others.filter((u) => !fighters.includes(u));
        if (rest.length) Orders.move(w, rest, e.x, e.y);
        const hunting = e.alive && (vills.length || fighters.length);
        this.mark(e, 0, 0, hunting ? '#ff8a66' : '#ffd36a');
        Sound.play(hunting ? 'hunt' : 'gatherFood');
        if (vills.length) Tutorial.event('gatherCmd');
        return true;
      }
      if (RES_TYPES[e.type] && e.kind !== KIND.BUILDING && e.kind !== KIND.UNIT) {
        if (vills.length) Orders.gather(w, vills, e);
        if (others.length) { const p = this.besideTarget(e, others); Orders.move(w, others, p[0], p[1]); }
        this.mark(e, 0, 0, '#ffd36a');
        Sound.play(vills.length ? { tree: 'gatherWood', gold: 'gatherRock', stone: 'gatherRock', berry: 'gatherFood', fish: 'gatherWater' }[e.type] : 'move');
        if (vills.length) Tutorial.event('gatherCmd');
        return true;
      }
      if (e.kind === KIND.BUILDING && e.owner === 0 && vills.length && e.progress < 1) {
        Orders.build(w, vills, e);
        if (others.length) { const p = this.besideTarget(e, others); Orders.move(w, others, p[0], p[1]); }
        this.mark(e, 0, 0, '#ffd36a');
        Sound.play('buildCmd');
        return true;
      }
      if (e.kind === KIND.BUILDING && e.owner === 0 && vills.length && e.type === 'farm') {
        Orders.farm(w, vills, e);
        if (others.length) { const p = this.besideTarget(e, others); Orders.move(w, others, p[0], p[1]); }
        this.mark(e, 0, 0, '#ffd36a');
        Sound.play('gatherFood');
        return true;
      }
      if (e.kind === KIND.BUILDING && e.owner === 0) {
        const carriers = vills.filter((u) => u.carry > 0 && w.accepts(e, u.carryRes));
        if (!carriers.length) return false;
        Orders.drop(w, carriers, e.id);
        this.mark(e, 0, 0, '#9fe08a');
        Sound.play('move');
        return true;
      }
      return false;
    }
    const map = w.map, wp = Camera.toWorld(x, y), g = pickGround(map, wp[0], wp[1]);
    const gx = clamp(g.x, 0.5, map.N - 0.5), gy = clamp(g.y, 0.5, map.N - 0.5);
    Orders.move(w, units, gx, gy);
    this.mark(null, gx, gy, '#a6f08c');
    Sound.play('move');
    Tutorial.event('move');
    return true;
  },
  /** A point next to a resource, for units that cannot gather it. */
  besideTarget(e, units) {
    const u = units[0], c = [e.x, e.y];
    const n = Nav.nearest(c[0] + Math.sign(u.x - c[0]) * 0.8, c[1] + Math.sign(u.y - c[1]) * 0.8, -1, 4);
    return n ? [n.x, n.y] : c;
  },
  boxSelect(x0, y0, x1, y1) {
    const w = this.world, m = 8;
    const L = Math.min(x0, x1) - m, R = Math.max(x0, x1) + m, Tp = Math.min(y0, y1) - m, B = Math.max(y0, y1) + m;
    const people = [], sheep = [];
    for (const u of Renderer.shown) {
      if (u.owner !== 0 || !u.alive) continue;
      const p = Camera.toScreen(u.sx, u.sy - 10);
      if (p[0] < L || p[0] > R || p[1] < Tp || p[1] > B) continue;
      (u.animal ? sheep : people).push(u.id);
    }
    const ids = people.length ? people : sheep;
    if (ids.length) { this.select(ids); Tutorial.event('box'); }
    else if (w.selection.length) { this.select([]); Sound.play('deselect'); }
  },
  idleVillagers() {
    const out = [];
    for (const u of this.world.units) if (u.owner === 0 && u.type === 'villager' && u.alive && !u.order) out.push(u);
    return out;
  },
  /** Each tap jumps to the next villager with nothing to do. */
  nextIdle() {
    const list = this.idleVillagers();
    if (!list.length) { UI.msg('Every villager is busy.'); Sound.play('deselect'); return; }
    const u = list[this.idleIdx++ % list.length];
    Camera.centerOn(u.x, u.y, this.world.map.heightAt(u.x, u.y) + 1);
    this.select([u.id]);
  },
  selectArmy() {
    const ids = [];
    for (const u of this.world.units) if (u.owner === 0 && u.alive && isMilitaryType(u.type)) ids.push(u.id);
    if (!ids.length) { UI.msg('You have no soldiers yet.'); Sound.play('deselect'); return; }
    this.select(ids);
  },
  stopSelected() {
    const units = this.ownUnits();
    if (!units.length) return;
    Orders.stop(this.world, units);
    Sound.play('stop');
    UI.showInfo(true);
  },
  returnSelected() {
    const n = Orders.drop(this.world, this.ownUnits());
    if (n) { Sound.play('move'); UI.msg(n === 1 ? 'Taking the load to the nearest drop-off.' : `${n} villagers are taking their loads to the nearest drop-off.`, 1800); }
  },
  deleteSelected() {
    const w = this.world, ids = w.selection.slice(), ents = ids.map((id) => w.entities[id]).filter((e) => e && e.owner === 0 && (e.kind === KIND.BUILDING ? !e.dead : e.alive));
    if (!ents.length) return;
    const n = ents.length, e0 = ents[0];
    const what = e0.kind === KIND.BUILDING ? CONFIG.buildings[e0.type].name : (CONFIG.units[e0.type] || CONFIG.animals[e0.type]).name;
    const site = e0.kind === KIND.BUILDING && e0.progress < 1;
    const label = n === 1 ? `this ${what}${site ? ' site' : ''}` : `these ${n}`;
    const text = e0.kind !== KIND.BUILDING ? (n === 1 ? 'It is lost for good.' : 'They are lost for good.')
      : site && e0.progress <= 0 ? `Nobody has started on it yet, so you get the ${Build.costText(CONFIG.buildings[e0.type].cost)} back.`
        : e0.queue.length ? 'The building is torn down for good. People waiting to be trained are paid back.' : 'The building is torn down for good. You get nothing back.';
    UI.confirm(`Delete ${label}?`, text, 'Delete', () => {
      for (const e of ents) {
        if (e.kind === KIND.BUILDING) Build.demolish(w, e);
        else Sim.kill(w, e);
      }
      this.select([]);
      Sound.play('delete');
    });
  },
  /* ------------------------------ building ------------------------------ */
  /** Opens the placement preview for a building, in the middle of the screen. */
  startPlacement(type) {
    const w = this.world, pl = w.players[0], def = CONFIG.buildings[type];
    const lock = Build.locked(w, 0, type);
    if (lock) { UI.msg(`${def.name}: ${lock}`); Sound.play('denied'); return; }
    const miss = Build.missing(pl, def.cost);
    if (miss) { UI.msg(`Not enough ${Object.entries(miss).map(([r, v]) => `${r}: ${v} more needed`).join(', ')} for a ${def.name}.`); Sound.play('denied'); return; }
    this.placing = { type, i: 0, j: 0, bad: new Uint8Array(def.size[0] * def.size[1]), why: '' };
    this.movePlacement(View.w / 2, View.h * 0.45);
    UI.cmdMode = 'place';
    UI.showInfo(true);
    Sound.play('place');
    Tutorial.event('buildMenu');
  },
  /** Puts the preview's centre under a screen point (snapped to the tiles). */
  movePlacement(sx, sy) {
    const P = this.placing;
    if (!P) return;
    const w = this.world, map = w.map, [bw, bh] = CONFIG.buildings[P.type].size;
    const wp = Camera.toWorld(sx, sy), g = pickGround(map, wp[0], wp[1]);
    const i = clamp(Math.round(g.x - bw / 2), 0, map.N - bw), j = clamp(Math.round(g.y - bh / 2), 0, map.N - bh);
    if (i === P.i && j === P.j && P.checked) return;
    P.i = i; P.j = j; P.checked = true;
    P.why = Build.check(w, P.type, i, j, P.bad);
    this.drawGen++;
    UI.renderPlaceBar();
  },
  /** Screen position of the preview's centre (for grabbing it with a finger). */
  placementScreen() {
    const P = this.placing, [bw, bh] = CONFIG.buildings[P.type].size, map = this.world.map;
    const p = isoProject(P.i + bw / 2, P.j + bh / 2, this.world.footprintLow(P.i, P.j, bw, bh));
    return Camera.toScreen(p[0], p[1]);
  },
  confirmPlacement() {
    const P = this.placing, w = this.world;
    if (!P) return;
    P.why = Build.check(w, P.type, P.i, P.j, P.bad);
    if (P.why) { UI.msg(P.why); Sound.play('denied'); this.drawGen++; return; }
    const b = Build.place(w, P.type, P.i, P.j, 0);
    if (!b) { const miss = Build.missing(w.players[0], CONFIG.buildings[P.type].cost); UI.msg(miss ? 'Not enough resources any more.' : 'It cannot go there.'); Sound.play('denied'); return; }
    this.placing = null;
    UI.cmdMode = '';
    const vills = this.ownUnits().filter((u) => u.type === 'villager');
    if (vills.length) Orders.build(w, vills, b);
    this.mark(b, 0, 0, '#ffd36a');
    Sound.play('build');
    Tutorial.event('placed');
    this.drawGen++;
    UI.showInfo(true);
  },
  cancelPlacement(quiet) {
    if (!this.placing) return;
    this.placing = null;
    UI.cmdMode = '';
    this.drawGen++;
    if (!quiet) { Sound.play('cancel'); UI.showInfo(true); }
  },
  /* ------------------------------ training ------------------------------ */
  train(b, type) {
    const why = Production.enqueue(this.world, b, type);
    if (why) { UI.msg(why); Sound.play('denied'); return; }
    Sound.play('queue');
    UI.showInfo(true);
    Tutorial.event('train');
  },
  cancelTrain(b, q) {
    if (Production.cancel(this.world, b, q)) { Sound.play('cancel'); UI.showInfo(true); }
  },
  /** Training is waiting for room: say so now and then. */
  housed(b) {
    const now = performance.now();
    if (now - this.housedAt < 15000) return;
    this.housedAt = now;
    const w = this.world;
    UI.msg(`Population limit reached (${w.players[0].pop}/${w.popCap(0)}). Build a House to train more villagers.`, 3600);
    Sound.play('housing');
  },
  startRally(b) {
    this.rallying = b.id;
    UI.cmdMode = 'rally';
    UI.showInfo(true);
    UI.msg('Tap the map where new villagers should go. Tap a tree, mine, bush or farm to send them to work.', 3000);
  },
  rallyAt(x, y) {
    const w = this.world, b = w.entities[this.rallying];
    if (!b || b.dead) { this.endRally(); return; }
    const e = Renderer.pick(x, y, w, (o) => o.id !== b.id && (o.kind === KIND.BUILDING ? o.owner === 0 && (o.progress < 1 || o.type === 'farm') : o.kind === KIND.UNIT ? o.animal : RES_TYPES[o.type]));
    let rx, ry;
    if (e) { rx = e.x; ry = e.y; } else {
      const wp = Camera.toWorld(x, y), g = pickGround(w.map, wp[0], wp[1]);
      rx = clamp(g.x, 0.5, w.map.N - 0.5); ry = clamp(g.y, 0.5, w.map.N - 0.5);
    }
    b.rally = { x: rx, y: ry, target: e ? e.id : -1 };
    this.mark(e || null, rx, ry, '#ffd36a');
    Sound.play('rally');
    this.endRally(true);
    UI.showInfo(true);
  },
  endRally(quiet) {
    this.rallying = -1;
    UI.cmdMode = '';
    this.drawGen++;
    if (!quiet) { Sound.play('cancel'); UI.showInfo(true); }
  },
  /* ------------------------------ farms ------------------------------ */
  reseed(f) {
    if (Build.reseed(this.world, f, false)) UI.showInfo(true);
  },
  toggleAutoReseed() {
    const pl = this.world.players[0];
    pl.autoReseed = !pl.autoReseed;
    UI.msg(pl.autoReseed ? `Auto-reseed on: spent farms are replanted for ${CONFIG.farm.reseedCost.wood} wood when you have it.` : 'Auto-reseed off: replant spent farms yourself.', 2600);
    UI.showInfo(true);
    if (pl.autoReseed) for (const f of this.world.buildings) if (f.type === 'farm' && f.owner === 0 && f.dry) Build.reseed(this.world, f, true);
  },
  goHome() {
    const w = this.world, th = w.entities[w.players[0].townHall];
    if (!th || th.dead) { UI.msg('You have no Town Hall.'); Sound.play('deselect'); return; }
    Camera.centerOn(th.x, th.y, w.map.heightAt(th.x, th.y) + 3);
    Tutorial.event('home');
    this.select([th.id]);
  },
  /** A sound from the world, only when it happens on screen. */
  sfx(name, u) {
    if (this.state !== 'play' || !Sound.ready()) return;
    const p = Camera.toScreen(u.sx, u.sy);
    if (p[0] < -60 || p[1] < -60 || p[0] > View.w + 60 || p[1] > View.h + 60) return;
    const now = performance.now();
    if (now - (this.sfxAt[name] ?? -1e9) < 70) return;
    this.sfxAt[name] = now;
    Sound.play(name, 0.55 + 0.45 * Math.min(1, Camera.zoom));
  },
  notify(text) {
    const now = performance.now();
    if (this.state !== 'play' || now - (this.noteAt[text] ?? -1e9) < 9000) return;
    this.noteAt[text] = now;
    UI.msg(text, 3200);
  },
  unitLost(u) { this.notify(u.type === 'villager' ? 'One of your villagers has died.' : `Your ${CONFIG.units[u.type].name.toLowerCase()} has died.`); },
  terrainChanged(e) {
    if (this.terr && this.world && this.terr.world === this.world) this.terr.invalidateAround(e);
    if (this.mini) this.mini.dirty = true;
    this.drawGen++;
  },
  /* ------------------------------ simulation ------------------------------ */
  tick() {
    const w = this.world;
    w.tick++;
    Sim.step(w);
    const k = this.settings.saver ? 0.5 : 1;
    for (const em of w.emitters) {
      em.acc += (em.rate / CONFIG.sim.ticksPerSecond) * k;
      while (em.acc >= 1) {
        em.acc -= 1;
        w.particles.spawn(em.x + (Math.random() - 0.5) * 3, em.y, (Math.random() - 0.5) * 3, -11 - Math.random() * 5, 3 + Math.random() * 1.2, 8 + Math.random() * 4);
      }
    }
  },
  /* ------------------------------ frame loop ------------------------------ */
  frame(now) {
    requestAnimationFrame(this.frameBound);
    if (this.settings.saver && now - this.lastDrawn < 1000 / CONFIG.render.saverFps - 4) return;
    const dt = Math.min(250, Math.max(0, now - (this.last || now)));
    this.last = now; this.lastDrawn = now;
    const w = this.world;
    if (!w || !this.terr || this.state === 'loading') return;
    const step = 1000 / CONFIG.sim.ticksPerSecond;
    const running = this.state === 'menu' || (this.state === 'play' && !this.isPaused());
    if (running) {
      const sp = this.state === 'play' ? CONFIG.sim.speeds[this.speedIdx] : 1;
      this.acc += dt * sp;
      let n = 0;
      while (this.acc >= step && n < 8) { this.tick(); this.acc -= step; n++; }
      if (n >= 8) this.acc = 0;
      this.alpha = this.acc / step;
      this.visTime += (dt / 1000) * sp;
      w.particles.update((dt / 1000) * sp);
    }
    if (this.state === 'menu') this.menuDrift(dt);
    Camera.update(dt);
    const key = `${Camera.x.toFixed(2)},${Camera.y.toFixed(2)},${Camera.zoom.toFixed(4)},${this.visTime.toFixed(3)},${this.drawGen},${w.selection.length},${w.selection[0]},${View.w},${View.h},${View.dpr}`;
    let worked = 0;
    if (key !== this.drawKey || this.terr.need.length) {
      this.drawKey = key;
      Renderer.draw(w, this.terr, this.visTime, this.settings.saver, running ? this.alpha : 1);
      worked = this.terr.work(CONFIG.render.chunkBudgetMs);
      if (worked) this.drawKey = '';
    }
    if (this.state === 'play') {
      this.mini.draw(false, now);
      UI.update(now);
      if (this.inGame && !this.isPaused() && now - this.lastSave > CONFIG.autosaveSeconds * 1000) {
        this.lastSave = now;
        if (Save.write()) UI.msg('Game saved', 1400);
      }
    }
    this.fpsMonitor(now, worked);
  },
  menuDrift(dt) {
    const v = (CONFIG.camera.menuDriftPxPerSec * dt) / 1000;
    Camera.x += Math.cos(this.driftA) * v * 2;
    Camera.y += Math.sin(this.driftA) * v;
    if (Camera.clamp()) this.driftA += Math.PI * (0.6 + Math.random() * 0.8);
  },
  /** If the game runs slowly on this iPad, draw at a slightly lower resolution. */
  fpsMonitor(now, worked) {
    if (!this.fStart) this.fStart = now;
    this.fFrames++;
    if (worked) this.fWork = true;
    const el = now - this.fStart;
    if (el < 2000) return;
    this.fps = Math.round((this.fFrames * 1000) / el);
    const R = CONFIG.render;
    if (this.state === 'play' && !this.fWork && !this.settings.saver && !this.isPaused() && this.fps < R.lowFps && View.dprCap > R.dprReduced && View.dpr > R.dprReduced) {
      View.dprCap = R.dprReduced;
      this.resize();
    }
    this.fFrames = 0; this.fStart = now; this.fWork = false;
  },
};

/* --------------------------------- start --------------------------------- */
function showFatal(err) {
  const t = $('loadTitle');
  if (t) { t.textContent = `Stonehold could not start: ${err && err.message ? err.message : err}`; $('loading').hidden = false; }
}
function start(data) { Game.boot(data || {}).catch((err) => { console.error(err); showFatal(err); }); }
if (window.claude && window.claude.hot && typeof window.claude.hot.snapshot === 'function') {
  window.claude.hot.snapshot(() => ({ save: Save.data(), inGame: Game.inGame }));
}
if (window.claude && window.claude.hot && typeof window.claude.hot.ready === 'function') window.claude.hot.ready(start);
else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
