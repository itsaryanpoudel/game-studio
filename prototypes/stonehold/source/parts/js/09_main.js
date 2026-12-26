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
function sameSetup(a, b) { return !!a && !!b && ['size', 'mapType', 'opponents', 'colorId', 'startRes', 'popLimit', 'seed', 'difficulty', 'victory', 'reveal', 'faction'].every((k) => (a[k] || '') === (b[k] || '')); }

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

/** The main menu's coat of arms: a gold tower and banner on a blue shield. */
function makeCrest() {
  const W = 168, H = 196, c = mkCanvas(W, H), g = c.getContext('2d'), mid = W / 2;
  const shield = (k) => {
    const l = 8 + k, r = W - 8 - k, t = 10 + k;
    g.beginPath(); g.moveTo(l, t); g.quadraticCurveTo(mid, t + 14, r, t); g.lineTo(r, 96);
    g.bezierCurveTo(r, 142, mid + 34, 166 - k * 0.5, mid, H - 8 - k); g.bezierCurveTo(mid - 34, 166 - k * 0.5, l, 142, l, 96); g.closePath();
  };
  shield(0);
  const rim = g.createLinearGradient(0, 0, W, H); rim.addColorStop(0, '#fbe39a'); rim.addColorStop(0.5, '#c8922e'); rim.addColorStop(1, '#6e440e');
  g.fillStyle = rim; g.fill(); g.lineWidth = 3; g.strokeStyle = '#3a2208'; g.stroke();
  shield(10);
  const field = g.createLinearGradient(0, 20, 0, H); field.addColorStop(0, '#3164b4'); field.addColorStop(1, '#142c58');
  g.fillStyle = field; g.fill();
  g.save(); shield(10); g.clip();
  const sun = g.createRadialGradient(W * 0.28, H * 0.18, 4, W * 0.28, H * 0.18, W); sun.addColorStop(0, 'rgba(255,255,255,0.28)'); sun.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = sun; g.fillRect(0, 0, W, H);
  // the tower, in gold, with its stones, door and window
  const gold = g.createLinearGradient(56, 0, 112, 0); gold.addColorStop(0, '#ffe9a6'); gold.addColorStop(0.55, '#e0aa3e'); gold.addColorStop(1, '#9a6618');
  g.fillStyle = gold; g.strokeStyle = '#4a2c0a'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(56, 156); g.lineTo(60, 78); for (let k = 0; k < 4; k++) { const x = 58 + k * 14; g.lineTo(x, 64); g.lineTo(x + 8, 64); g.lineTo(x + 8, 76); g.lineTo(x + 14, 76); } g.lineTo(108, 78); g.lineTo(112, 156); g.closePath();
  g.fill(); g.stroke();
  g.strokeStyle = 'rgba(74,44,10,0.55)'; g.lineWidth = 1.5;
  for (let y = 92, row = 0; y < 154; y += 13, row++) { g.beginPath(); g.moveTo(59, y); g.lineTo(109, y); g.stroke(); for (let x = 66 + (row % 2) * 8; x < 106; x += 16) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 13); g.stroke(); } }
  g.fillStyle = '#2a1606'; g.beginPath(); g.moveTo(74, 156); g.lineTo(74, 134); g.arc(84, 134, 10, Math.PI, 0); g.lineTo(94, 156); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(80, 104); g.lineTo(80, 96); g.arc(84, 96, 4, Math.PI, 0); g.lineTo(88, 104); g.closePath(); g.fill();
  // the banner on its pole
  g.strokeStyle = '#4a2c0a'; g.lineWidth = 3; g.beginPath(); g.moveTo(84, 64); g.lineTo(84, 30); g.stroke();
  g.fillStyle = '#c7362a'; g.beginPath(); g.moveTo(86, 31); g.quadraticCurveTo(104, 26, 120, 36); g.quadraticCurveTo(104, 44, 86, 48); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(60,10,5,0.7)'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = '#ffd86a'; g.beginPath(); g.arc(84, 28, 3.5, 0, TAU); g.fill();
  g.restore();
  shield(10); g.lineWidth = 2; g.strokeStyle = 'rgba(40,20,5,0.85)'; g.stroke();
  return c.toDataURL();
}

const Game = {
  state: 'boot', world: null, terr: null, mini: null, inGame: false, bgIsSave: false, busy: false,
  paused: new Set(), speedIdx: 0, slowMo: 1, acc: 0, alpha: 0, visTime: 0, last: 0, lastDrawn: 0, lastSave: 0,
  fps: 60, fFrames: 0, fStart: 0, fWork: false, drawKey: '', driftA: 0, drawGen: 0, markers: [], idleIdx: 0,
  sfxAt: {}, noteAt: {}, placing: null, rallying: -1, housedAt: -1e9, alerts: [], lastAlert: null, armyTap: {},
  settings: { saver: false, fps: false, vol: 70, music: 50, nature: 60 },

  async boot(hot) {
    this.canvas = $('game');
    Renderer.init(this.canvas);
    Store.probe();
    this.settings = Object.assign({ saver: false, fps: false, vol: 70, music: 50, nature: 60 }, Store.get('settings', {}));
    Sound.setVolume(this.settings.vol / 100);
    Music.setVolume(this.settings.music / 100);
    Ambience.setVolume(this.settings.nature / 100);
    UI.init();
    NinjaUI.init(); NinjaVoice.init(); NinjaTalk.init(); QuestUI.init(); QuestUI2.init();
    Input.init(this.canvas, $('minimap'));
    this.listen();
    $('loadTitle').textContent = 'Preparing the land…';
    $('loading').hidden = false;
    this.resize();
    this.frameBound = (t) => this.frame(t);
    requestAnimationFrame(this.frameBound);
    await Art.init((f) => UI.loadProgress(f * 0.55));
    UI.applyArt();
    $('crest').src = makeCrest();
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
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) { this.onHidden(); Sound.sleep(); } else Sound.unlock(); });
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
      const fit = new ResizeObserver(() => this.fitLeftbar());
      for (const id of ['info', 'placeBar', 'aimBar']) fit.observe($(id));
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
    for (const el of [info, $('placeBar'), $('aimBar')]) {
      if (el.hidden) continue;
      const r = el.getBoundingClientRect();
      if (r.left < right && r.height) limit = Math.min(limit, r.top);
    }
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
    const { map, objects } = await (setup.quest ? generateQuestMap : generateMap)(setup, progress);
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
    if (this.world && this.world.fogLayer) this.world.fogLayer.dispose();
    if (this.mini && this.mini.base) this.mini.base.width = this.mini.base.height = 0;
    this.terr = null; this.mini = null; this.world = null;
  },
  showMainMenu() {
    this.state = 'menu';
    Fog.on = false;
    $('loading').hidden = true; $('hud').hidden = true;
    $('mainMenu').hidden = false;
    const auto = Save.info('save');
    $('mContinue').hidden = !auto;
    if (auto) $('mContinueInfo').textContent = [auto.house, auto.age, auto.time].filter(Boolean).join(' · ');
    this.driftA = Math.random() * TAU;
    Music.want('menu'); Ambience.setOn(true);
    this.paused.delete('user'); this.paused.delete('menu');
    this.refreshPause();
    this.checkOrientation();
  },
  async startGame(setup, saved) {
    if (this.busy) return;
    // only a game saved before houses existed keeps everyone in the River Kingdom look; a new game picks again
    if (!saved && setup && setup.allFaction) { setup = Object.assign({}, setup); delete setup.allFaction; }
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
  /** Ninja Survival: checks that 3D drawing works here before making the map. */
  async startNinja(setup) {
    if (!N3.init()) {
      UI.msg('Ninja Survival needs 3D drawing (WebGL), and this browser has it switched off. In Safari, check Settings › Safari › Advanced › Feature Flags, or try another browser.', 9000);
      return;
    }
    await this.startGame(setup);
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
      // Ninja Quest: a saved journey is put back into the freshly built world
      if (w.quest && this.questSave) { Quest.apply(w, this.questSave); this.questSave = null; }
      const th = w.ninja ? Ninja.hero(w) : w.entities[w.players[0].townHall];
      Camera.zoom = w.ninja ? 1.25 : CONFIG.camera.zoomStart;
      Camera.centerOn(th.x, th.y, map.heightAt(th.x, th.y) + 3);
      this.speedIdx = 0;
    }
    Camera.clamp();
    this.alerts.length = 0; this.lastAlert = null; this.kingAlertT = undefined;
    $('messages').textContent = '';          // nothing said in an earlier game carries over
    if (!$('endScreen').hidden) { UI.screenStack = UI.screenStack.filter((s) => s !== 'endScreen'); $('endScreen').hidden = true; }
    Fog.on = true; Fog.update(w);
    if (!w.fogLayer && Fog.mode !== 'visible') w.fogLayer = new FogLayer(w);
    ArtPrep.clear();
    w.players.forEach((pl, p) => { for (const id in pl.researching) { const r = Research.def(id); if (r && r.ageUp) ArtPrep.age(w, p, r.ageUp); } });
    UI.loadProgress(0.95);
    await nextFrame();
    const hw = View.w / 2 / Camera.zoom, hh = View.h / 2 / Camera.zoom;
    this.terr.prepare(Camera.x - hw, Camera.y - hh, Camera.x + hw, Camera.y + hh);
    UnitArt.prewarm(w);
    if (w.ninja) { $('loadTitle').textContent = 'Calling the ninja…'; await NinjaUI.prepare(w, (f) => UI.loadProgress(0.95 + f * 0.05)); }
    UI.loadProgress(1);
    if (!w.ninja) NinjaUI.leave();
    $('loading').hidden = true; $('mainMenu').hidden = true; $('hud').hidden = false;
    this.state = 'play'; this.inGame = true;
    // the rivals start thinking; a world that has been played is never reused as a fresh one
    w.aiOn = true; w.played = true;
    this.layout();
    this.mini.resize();
    UI.showInfo();
    UI.update(performance.now(), true);
    this.checkOrientation();
    this.lastSave = performance.now();
    Save.warn(Save.write());
    Sound.play('start');
    Music.age = w.players[0].age;
    Music.want('peace'); Ambience.setOn(true);
    if (w.ninja) { NinjaUI.enter(w); return; }
    const s = w.setup;
    $('gmResults').hidden = !w.over;
    const rivals = `${s.opponents | 0 || 1} ${CONFIG.difficulties[s.difficulty] || 'Normal'} ${(s.opponents | 0) > 1 ? 'rivals' : 'rival'}`;
    const mode = s.victory === 'king' ? ' · Kill the King' : s.victory === 'conquest' ? ' · Conquest only' : '';
    UI.msg(saved ? 'Welcome back to your realm.' : `${CONFIG.map.sizeNames[s.size]} ${CONFIG.map.typeNames[s.mapType]} map · ${rivals}${mode} · seed ${s.seed}`, 3000);
    if (!saved) {
      const f = CONFIG.factions[w.players[0].faction];
      UI.msg(`You lead the ${f.name}. ${f.eco} ${f.mil}`, 6000);
    }
    if (!saved && s.victory === 'king') UI.msg('Keep your King alive! Tap the crown at the top to find him.', 5200);
    Tutorial.maybeStart();
  },
  continueGame() { this.loadGame('save'); },
  /** Opens a saved game: the autosave ('save') or one of the slots. */
  loadGame(key = 'save') {
    const save = Save.load(key);
    if (!save) { if (key === 'save') $('mContinue').hidden = true; UI.msg('There is no saved game yet.'); return; }
    if (this.state === 'menu' && this.world && this.bgIsSave && !this.world.played && sameSetup(this.world.setup, save.setup)) {
      $('mainMenu').hidden = true;
      this.bgIsSave = false;
      this.enterPlay(save);
    } else this.startGame(save.setup, save);
  },
  quitToMenu() {
    Save.write();
    if (this.world && this.world.quest) Quest.save(this.world);
    if (this.world && this.world.ninja) NinjaUI.leave();
    this.inGame = false; this.bgIsSave = true;
    if (this.world) { this.world.selection.length = 0; this.world.aiOn = false; }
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
  openGameMenu() {
    const nin = !!(this.world && this.world.ninja);
    $('gmSave').hidden = $('gmLoad').hidden = nin;
    $('gmVoice').hidden = true; $('gmVoice').textContent = `Ninja voice: ${NinjaVoice.on ? 'On' : 'Off'}`;
    const quest = !!(this.world && this.world.quest);
    $('gmQuit').textContent = nin && !quest ? 'Quit to menu' : 'Save and quit';
    $('gmRestart').textContent = nin ? 'Start again' : 'Restart this map';
    $('gmRestart').hidden = quest;
    this.pause('menu'); Input.reset(); UI.openScreen('gameMenu'); Sound.play('open'); },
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
    if (k === 'music') { Music.setVolume(v / 100); $('sMusicOut').textContent = String(v); }
    if (k === 'nature') { Ambience.setVolume(v / 100); $('sNatureOut').textContent = String(v); }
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
    ids = ids.filter((id) => { const e = w.entities[id]; return e && !(e.kind === KIND.UNIT && e.inside >= 0); });
    w.selection = ids;
    this.drawGen++;
    UI.showInfo(true);
    UI.update(performance.now(), true);
    if (!ids.length || quiet) return;
    const e = w.entities[ids[0]];
    if (e.kind === KIND.UNIT) Sound.play(e.carcass ? 'selectFood' : e.animal ? (e.type === 'sheep' ? 'bleat' : e.type === 'boar' ? 'grunt' : 'selectDeer') : CONFIG.units[e.type] && CONFIG.units[e.type].cavalry ? 'selectScout' : CONFIG.units[e.type] && CONFIG.units[e.type].siege ? 'selectSiege' : CONFIG.units[e.type] && CONFIG.units[e.type].naval ? 'selectShip' : e.type === 'villager' ? 'selectVillager' : e.type === 'monk' ? 'selectMonk' : 'selectSoldier');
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
    if (UI.cmdMode === 'amove' || UI.cmdMode === 'patrol' || UI.cmdMode === 'garrison') { this.aimAt(x, y); return -3; }
    const w = this.world, units = this.ownUnits();
    let e = Renderer.pick(x, y, w);
    // fishers and fishing boats mean the fish, even under one of your own ships or a Dock
    if (e && e.owner === 0 && (e.naval || e.type === 'dock') && units.some((u) => u.type === 'fishingBoat' || u.type === 'villager')) {
      const f = Renderer.pick(x, y, w, (o) => o.kind === KIND.FISH);
      if (f) e = f;
    }
    if (e && prevId === e.id && e.kind === KIND.UNIT && e.owner === 0 && e.alive) { this.selectAllOfType(e); return -3; }
    if (units.length && this.commandAt(e, x, y, units)) return e ? e.id : -1;
    if (e) this.select([e.id]);
    else if (w.selection.length) { this.select([]); Sound.play('deselect'); }
    return e ? e.id : -1;
  },
  mark(target, x, y, color) { this.markers.push({ target: target ? target.id : -1, x, y, color, t0: this.visTime }); this.drawGen++; },
  commandAt(e, x, y, units) {
    const w = this.world, vills = units.filter((u) => u.type === 'villager'), others = units.filter((u) => u.type !== 'villager');
    if (e) {
      // your own Transport Ship, with people selected: they go aboard
      if (e.kind === KIND.UNIT && e.owner === 0 && e.alive && Ships.isTransport(e) && !w.selection.includes(e.id) && units.some((u) => !u.naval)) {
        this.boardInto(e, units.filter((u) => !u.naval));
        return true;
      }
      const monks = units.filter((u) => u.type === 'monk');
      // monks heal one of your own who is hurt (tap someone who is not in the selection)
      if (monks.length && e.kind === KIND.UNIT && !e.animal && e.owner === 0 && e.alive && !w.selection.includes(e.id) && Monks.canHeal(w, monks[0], e)) {
        Orders.heal(w, monks, e);
        this.mark(e, 0, 0, '#9fe08a');
        Sound.play('selectMonk');
        return true;
      }
      if (e.kind === KIND.UNIT && !e.animal && e.owner === 0) return false;
      // an enemy person or building: everyone who can fight goes for it, and monks try to win people over
      if ((e.kind === KIND.UNIT && !e.animal && e.alive && Combat.enemies(0, e.owner)) || (e.kind === KIND.BUILDING && !e.dead && Combat.enemies(0, e.owner))) {
        const fighters = Orders.attack(w, units, e);
        if (e.naval && units.some((u) => Combat.canAttack(u) && !Combat.canHitShips(u))) UI.msg(fighters.length ? 'Only archers and ships can hit a ship: foot soldiers and riders stay back.' : 'Foot soldiers and riders cannot reach ships on the water. Use archers or War Galleys.', 2600);
        const praying = e.kind === KIND.UNIT && monks.length ? Orders.convert(w, monks, e) : [];
        if (praying.length && CONFIG.units[e.type].king) UI.msg('A King can never be won over.', 2400);
        const rest = units.filter((u) => !fighters.includes(u) && !praying.includes(u));
        if (rest.length) { const p = this.besideTarget(e, rest); Orders.move(w, rest, p[0], p[1]); }
        this.mark(e, 0, 0, '#ff5a40');
        Sound.play(fighters.length ? 'attackCmd' : praying.length ? 'selectMonk' : 'move');
        return true;
      }
      if (e.kind === KIND.UNIT && e.animal && !e.carcass && e.type === 'sheep' && e.owner === 0 && !vills.length) return false;
      if (e.kind === KIND.UNIT && e.animal && (e.alive || e.carcass)) {
        if (vills.length) Orders.gather(w, vills, e);
        const fighters = e.alive ? Orders.attack(w, others, e) : [];
        const rest = others.filter((u) => !fighters.includes(u));
        if (rest.length) Orders.move(w, rest, e.x, e.y);
        const hunting = e.alive && (vills.length || fighters.length);
        this.mark(e, 0, 0, hunting ? '#ff8a66' : '#ffd36a');
        Sound.play(hunting ? 'hunt' : 'gatherFood');
        if (vills.length) Tutorial.event('gatherCmd');
        return true;
      }
      if (RES_TYPES[e.type] && e.kind !== KIND.BUILDING && e.kind !== KIND.UNIT) {
        const boats = e.type === 'fish' ? others.filter((u) => u.type === 'fishingBoat') : [];
        // a loaded transport puts its people ashore by a tree or mine on land
        const landing = e.type !== 'fish' ? others.filter((u) => u.cargo && u.cargo.length) : [];
        const rest = others.filter((u) => !boats.includes(u) && !landing.includes(u));
        if (vills.length) Orders.gather(w, vills, e);
        if (boats.length) Orders.gather(w, boats, e);
        if (landing.length) Orders.unload(w, landing, e.x, e.y);
        if (rest.length) { const p = this.besideTarget(e, rest); Orders.move(w, rest, p[0], p[1]); }
        this.mark(e, 0, 0, '#ffd36a');
        if (boats.length && !w.buildings.some((b) => !b.dead && b.owner === 0 && b.type === 'dock' && b.progress >= 1 && Ships.dockReach(w, boats[0], b))) UI.msg('Your fishing boats need a finished Dock on this water to take their fish to.', 2600);
        Sound.play(vills.length || boats.length ? { tree: 'gatherWood', gold: 'gatherRock', stone: 'gatherRock', berry: 'gatherFood', fish: 'gatherWater' }[e.type] : 'move');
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
      if (e.kind === KIND.BUILDING && e.owner === 0 && vills.length && e.type !== 'farm' && e.hp < e.maxHp) {
        Orders.repair(w, vills, e);
        if (others.length) { const p = this.besideTarget(e, others); Orders.move(w, others, p[0], p[1]); }
        this.mark(e, 0, 0, '#ffd36a');
        Sound.play('buildCmd');
        UI.msg(`Repairing the ${CONFIG.buildings[e.type].name}. Repairs cost a little ${Object.keys(Build.cost(this.world.players[0], e.type)).join(' and ')}.`, 2200);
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
        const carriers = units.filter((u) => (u.type === 'villager' || u.type === 'fishingBoat') && u.carry > 0 && w.accepts(e, u.carryRes) && (!u.naval || Ships.dockReach(w, u, e)));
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
    // a loaded transport and a tap on dry land: sail to the shore there and put everyone ashore
    const dry = map.terrain[Math.floor(gy) * map.N + Math.floor(gx)] > T.SHALLOW;
    const landing = dry ? units.filter((u) => u.cargo && u.cargo.length) : [];
    if (landing.length) {
      const n = Orders.unload(w, landing, gx, gy);
      const rest = units.filter((u) => !landing.includes(u));
      if (rest.length) Orders.move(w, rest, gx, gy);
      this.mark(null, gx, gy, n ? '#ffd36a' : '#a6f08c');
      Sound.play('move');
      return true;
    }
    const ships = units.filter((u) => u.naval);
    if (dry && ships.length === units.length) {
      UI.msg(ships.length === 1 ? 'Ships stay on the water. The ship sails as close as it can.' : 'Ships stay on the water. They sail as close as they can.', 2000);
    }
    Orders.move(w, units, gx, gy);
    this.mark(null, gx, gy, '#a6f08c');
    Sound.play('move');
    Tutorial.event('move');
    return true;
  },
  /** People go aboard a transport; as many as there is room for. */
  boardInto(s, people) {
    const w = this.world, room = Ships.room(s);
    if (room <= 0) { UI.msg(`The ${CONFIG.units[s.type].name} is full.`); Sound.play('denied'); return; }
    if (Ships.patch(Nav.land, people[0].x, people[0].y) < 0) { Sound.play('denied'); return; }
    const go = people.slice().sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y)).slice(0, room);
    Orders.board(w, go, s);
    this.mark(s, 0, 0, '#9fe08a');
    Sound.play('board');
    if (go.length < people.length) UI.msg(`Only ${room} more can fit on the ${CONFIG.units[s.type].name}.`, 2400);
    else UI.msg(go.length === 1 ? 'Going aboard. The ship comes to the shore to pick them up.' : `${go.length} going aboard. The ship comes to the shore to pick them up.`, 2200);
  },
  unloadSelected() {
    const ships = UI.selShips().filter((s) => s.cargo && s.cargo.length);
    if (!ships.length) return;
    const n = Orders.unload(this.world, ships);
    Sound.play(n ? 'move' : 'denied');
    if (n) UI.msg('Sailing to the nearest shore to put everyone ashore.', 2000);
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
    for (const u of this.world.units) if (u.owner === 0 && u.type === 'villager' && u.alive && !u.order && u.inside < 0) out.push(u);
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
    for (const u of this.world.units) if (u.owner === 0 && u.alive && u.inside < 0 && isMilitaryType(u.type) && u.type !== 'king') ids.push(u.id);
    if (!ids.length) { UI.msg('You have no soldiers yet.'); Sound.play('deselect'); return; }
    this.select(ids);
  },
  /** Look at your King and select him; if he is inside a building, select that building. */
  findKing() {
    const w = this.world, k = Victory.king(w, 0);
    if (!k) { UI.msg('Your King has fallen.'); Sound.play('deselect'); return; }
    const at = k.inside >= 0 ? w.entities[k.inside] : k;
    Camera.centerOn(at.x, at.y, w.map.heightAt(at.x, at.y) + 1);
    this.select([at.id]);
    if (k.inside >= 0) UI.msg(at.kind === KIND.UNIT ? `Your King is on board the ${CONFIG.units[at.type].name}.` : `Your King is safe inside the ${CONFIG.buildings[at.type].name}.`, 2400);
    Sound.play('tap');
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
    if (n) { Sound.play('move'); UI.msg(n === 1 ? 'Taking the load to the nearest drop-off.' : `${n} are taking their loads to the nearest drop-off.`, 1800); }
  },
  deleteSelected() {
    const w = this.world, ids = w.selection.slice(), ents = ids.map((id) => w.entities[id]).filter((e) => e && e.owner === 0 && (e.kind === KIND.BUILDING ? !e.dead : e.alive));
    if (!ents.length) return;
    const n = ents.length, e0 = ents[0];
    const what = e0.kind === KIND.BUILDING ? CONFIG.buildings[e0.type].name : (CONFIG.units[e0.type] || CONFIG.animals[e0.type]).name;
    const site = e0.kind === KIND.BUILDING && e0.progress < 1;
    const label = n === 1 ? `this ${what}${site ? ' site' : ''}` : `these ${n}`;
    const aboard = ents.reduce((k, e) => k + (e.cargo ? e.cargo.length : 0), 0);
    const text = e0.kind !== KIND.BUILDING ? (n === 1 ? 'It is lost for good.' : 'They are lost for good.') + (aboard ? ` ${aboard === 1 ? 'The person' : `All ${aboard} people`} on board ${aboard === 1 ? 'goes' : 'go'} down with it.` : '')
      : site && e0.progress <= 0 ? `Nobody has started on it yet, so you get the ${Build.costText(Build.cost(w.players[0], e0.type))} back.`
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
    const miss = Build.missing(pl, Build.cost(pl, type));
    if (miss) { UI.msg(`Not enough ${Object.entries(miss).map(([r, v]) => `${r}: ${v} more needed`).join(', ')} for a ${def.name}.`); Sound.play('denied'); return; }
    this.placing = { type, i: 0, j: 0, bad: new Uint8Array(def.size[0] * def.size[1]), why: '', wall: !!def.wall, tiles: null, okTiles: 0 };
    if (def.wall) this.wallLine(View.w / 2, View.h * 0.45, View.w / 2, View.h * 0.45);
    else this.movePlacement(View.w / 2, View.h * 0.45);
    UI.cmdMode = 'place';
    UI.showInfo(true);
    Sound.play('place');
    Tutorial.event('buildMenu');
  },
  /** The tile under a screen point. */
  tileAt(sx, sy) {
    const map = this.world.map, wp = Camera.toWorld(sx, sy), g = pickGround(map, wp[0], wp[1]);
    return [clamp(Math.floor(g.x), 0, map.N - 1), clamp(Math.floor(g.y), 0, map.N - 1)];
  },
  /** A wall is drawn as a line of pieces from where the finger went down to where it is now. */
  wallLine(sx0, sy0, sx1, sy1) {
    const P = this.placing;
    if (!P || !P.wall) return;
    const a = this.tileAt(sx0, sy0), b = this.tileAt(sx1, sy1);
    if (P.tiles && P.a && P.a[0] === a[0] && P.a[1] === a[1] && P.b[0] === b[0] && P.b[1] === b[1]) return;
    P.a = a; P.b = b;
    this.checkWall();
  },
  checkWall() {
    const P = this.placing, w = this.world, pl = w.players[0], def = CONFIG.buildings[P.type];
    P.tiles = Build.lineTiles(P.a[0], P.a[1], P.b[0], P.b[1]);
    P.bad = new Uint8Array(P.tiles.length);
    const one = new Uint8Array(1);
    let ok = 0, why = '';
    const left = Object.assign({}, pl.res), cost = Build.cost(pl, P.type);
    P.tiles.forEach(([i, j], q) => {
      const r = Build.check(w, P.type, i, j, one, 0);
      if (r) { P.bad[q] = 1; if (!why) why = r; return; }
      for (const k in cost) if (left[k] < cost[k]) { P.bad[q] = 2; if (!why) why = 'Not enough stone or wood for every piece.'; return; }
      for (const k in cost) left[k] -= cost[k];
      ok++;
    });
    P.okTiles = ok;
    P.i = P.tiles[0][0]; P.j = P.tiles[0][1];
    P.why = ok ? '' : why || 'It cannot go there.';
    P.note = ok && why ? why : '';
    P.checked = true;
    this.drawGen++;
    UI.renderPlaceBar();
  },
  /** Turns a gate the other way round. */
  turnPlacement() {
    const P = this.placing, def = P ? CONFIG.buildings[P.type] : null;
    if (!def || !def.turn) return;
    const c = this.placementScreen();
    P.type = def.turn;
    P.bad = new Uint8Array(CONFIG.buildings[P.type].size[0] * CONFIG.buildings[P.type].size[1]);
    P.checked = false;
    this.movePlacement(c[0], c[1]);
    Sound.play('tick');
  },
  /** Puts the preview's centre under a screen point (snapped to the tiles). */
  movePlacement(sx, sy) {
    const P = this.placing;
    if (!P) return;
    if (P.wall) { this.wallLine(sx, sy, sx, sy); return; }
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
    if (P.wall) { this.confirmWall(); return; }
    P.why = Build.check(w, P.type, P.i, P.j, P.bad);
    if (P.why) { UI.msg(P.why); Sound.play('denied'); this.drawGen++; return; }
    const b = Build.place(w, P.type, P.i, P.j, 0);
    if (!b) { const miss = Build.missing(w.players[0], Build.cost(w.players[0], P.type)); UI.msg(miss ? 'Not enough resources any more.' : 'It cannot go there.'); Sound.play('denied'); return; }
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
  confirmWall() {
    const P = this.placing, w = this.world;
    this.checkWall();
    if (!P.okTiles) { UI.msg(P.why); Sound.play('denied'); return; }
    const tiles = P.tiles.filter((t, q) => !P.bad[q]);
    const made = Build.placeLine(w, P.type, tiles, 0);
    if (!made.length) { UI.msg('It cannot go there.'); Sound.play('denied'); return; }
    this.placing = null;
    UI.cmdMode = '';
    // the builders start at the end nearest them and work along the line
    const vills = this.ownUnits().filter((u) => u.type === 'villager');
    if (vills.length) {
      let cx = 0, cy = 0;
      for (const u of vills) { cx += u.x; cy += u.y; }
      cx /= vills.length; cy /= vills.length;
      const first = Math.hypot(made[0].x - cx, made[0].y - cy) <= Math.hypot(made[made.length - 1].x - cx, made[made.length - 1].y - cy) ? made[0] : made[made.length - 1];
      Orders.build(w, vills, first);
    }
    for (const b of made) this.mark(b, 0, 0, '#ffd36a');
    UI.msg(`${made.length} ${CONFIG.buildings[made[0].type].name.toLowerCase()} piece${made.length > 1 ? 's' : ''} laid out.${vills.length ? ' Your villagers build them one after another.' : ' Select villagers and tap a piece to build it.'}`, 3200);
    Sound.play('build');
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
  /** A player reached a new age: fanfare and a banner for you, a message about a rival. */
  ageUp(owner) {
    const w = this.world, pl = w.players[owner], A = CONFIG.ages[pl.age - 1];
    for (const b of w.buildings) if (b.owner === owner) b.firePts = null;
    pl.ageT = w.tick;
    BuildArt.forgetOlder(pl.style, pl.age);
    if (owner !== 0) { UI.msg(`${pl.name} has reached the ${A.name}.`, 3600); Sound.play('rivalAge'); return; }
    UI.ageBanner(pl.age);
    Sound.play('fanfare');
    Music.duck(4.5); Music.age = pl.age;
    UI.bbKey = ''; UI.tbKey = '';
    UI.update(performance.now(), true);
    UI.showInfo(true);
    this.drawGen++;
  },
  /** Locks a gate shut for everyone, or opens it again for your people. */
  toggleGate(b) {
    if (!b || !CONFIG.buildings[b.type].gate || b.progress < 1) return;
    b.locked = !b.locked;
    Nav.setGate(b);
    // anyone of yours standing in the gateway steps out of it
    for (const u of this.world.units) if (u.alive && b.locked && u.x >= b.i && u.x < b.i + b.w && u.y >= b.j && u.y < b.j + b.h) {
      const n = Nav.nearest(u.x, u.y, -1, 3); if (n) { u.x = n.x; u.y = n.y; }
    }
    Sound.play(b.locked ? 'gateLock' : 'gateOpen');
    UI.msg(b.locked ? 'Gate locked: nobody can pass, not even your own people.' : 'Gate unlocked: it opens for your people and stays shut to enemies.', 2600);
    UI.showInfo(true);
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
    UI.msg(`Population limit reached (${w.players[0].pop}/${w.popCap(0)}). Build a House to make room for more people.`, 3600);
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
  /** A trade at the Market: buy or sell 100 of a resource. */
  trade(kind, res) {
    const w = this.world, why = kind === 'buy' ? Market.buy(w, 0, res) : Market.sell(w, 0, res);
    if (why) { UI.msg(why, 2400); Sound.play('denied'); return false; }
    Sound.play('trade');
    UI.showInfo(true);
    return true;
  },
  /** A sound from the world, only when it happens on screen. */
  sfx(name, u) {
    if (this.state !== 'play' || !Sound.ready()) return;
    // things happening in the fog stay silent, so sounds never give away where an enemy is
    if (Fog.on && Fog.w === this.world && u.owner !== 0 && !(u.kind === KIND.BUILDING ? Fog.seen(0, u) : Fog.sees(0, u.x, u.y))) return;
    const sx = u.sx ?? (u.x - u.y) * 32, sy = u.sy ?? (u.x + u.y) * 16;
    const p = Camera.toScreen(sx, sy);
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
  unitLost(u) { if (u.d3) return; this.notify(u.type === 'villager' ? 'One of your villagers has died.' : `Your ${CONFIG.units[u.type].name.toLowerCase()} has died.`); },
  /** Something of yours is being hit: one message and horn per place and time, a ping on the minimap,
      and the message can be tapped to look. */
  underAttack(e, src) {
    if (this.state !== 'play' || this.world !== Fog.w) return;
    if (this.world.ninja) { if (e.type !== 'ninja' && !e.d3) Ninja.alert(this.world, e); return; }
    const now = this.world.tick / TPS, C = CONFIG.combat;
    // the King always gets his own warning (once in a while), even where others are already being warned about
    if (e.type === 'king') { if (now - (this.kingAlertT ?? -1e9) < C.alertSeconds) return; this.kingAlertT = now; }
    else for (const a of this.alerts) if (now - a.t < C.alertSeconds && Math.hypot(a.x - e.x, a.y - e.y) < C.alertRadius) return;
    this.alerts = this.alerts.filter((a) => now - a.t < C.alertSeconds);
    this.alerts.push({ x: e.x, y: e.y, t: now });
    this.lastAlert = { x: e.x, y: e.y };
    const text = e.kind === KIND.BUILDING ? `Your ${CONFIG.buildings[e.type].name} is under attack!` : e.type === 'king' ? 'Your King is under attack!' : e.type === 'villager' ? 'Your villagers are under attack!' : 'Your soldiers are under attack!';
    const x = e.x, y = e.y;
    UI.msg(`${text} Tap here to look.`, 4200, () => this.lookAt(x, y));
    Sound.play('alarm');
    if (this.mini) this.mini.ping(x, y);
  },
  /** On Easy: a rival army has set out for your town. One message and horn, a ping where it is now on the
      minimap, and a tap on the message looks at your Town Hall, where it is heading. */
  rivalArmy(world, p, units) {
    if (this.state !== 'play' || this.world !== world || !units.length) return;
    let x = 0, y = 0;
    for (const u of units) { x += u.x; y += u.y; }
    x /= units.length; y /= units.length;
    const th = world.entities[world.players[0].townHall], name = world.players[p].name;
    const n = units.length, look = th && !th.dead ? () => this.lookAt(th.x, th.y) : () => this.lookAt(x, y);
    UI.msg(`${name} is sending ${n} soldier${n === 1 ? '' : 's'} against your town! Gather your soldiers, or select villagers and tap Garrison to keep them safe in the Town Hall. Tap here to look.`, 9000, look);
    Sound.play('alarm');
    if (this.mini) this.mini.ping(x, y);
  },
  /** The game is won or lost: the end screen, with the numbers. The world can still be watched afterwards. */
  gameOver(win, why, by = -1) {
    const w = this.world;
    if (!w || w.over) return;
    Victory.record(w);
    w.over = { win, why, by, t: w.tick };
    if (this.placing) this.cancelPlacement(true);
    if (this.rallying >= 0) this.endRally(true);
    if (UI.cmdMode) this.endAim(true);
    Input.reset(); Tooltip.hide(); Tutorial.hide();
    Save.write();
    this.pause('menu');
    UI.showEnd();
    Sound.play(win ? 'victory' : 'defeat');
    Music.want(win ? 'win' : 'lose');
  },
  buildingLost(b) {
    UI.msg(`Your ${CONFIG.buildings[b.type].name} has been destroyed.`, 3200);
    Sound.play('collapse');
  },
  lookAt(x, y) {
    const w = this.world;
    if (!w) return;
    Camera.centerOn(x, y, w.map.heightAt(x, y));
    this.drawGen++;
    Sound.play('tick');
  },
  /* ------------------------------ soldiers ------------------------------ */
  /** Attack-Move, Patrol and Garrison wait for a tap on the map. */
  startAim(mode) {
    const units = this.ownUnits();
    if (!units.length) return;
    if (mode === 'garrison' && !this.world.buildings.some((b) => !b.dead && b.owner === 0 && Combat.capacity(b) > 0)) { UI.msg('You have no building that people can shelter in.'); Sound.play('denied'); return; }
    UI.cmdMode = mode;
    UI.showInfo(true);
    Sound.play('tap');
  },
  aimAt(x, y) {
    const w = this.world, mode = UI.cmdMode, units = this.ownUnits();
    if (!units.length) { this.endAim(true); return; }
    if (mode === 'garrison') {
      const people = units.filter((u) => !u.naval);
      const b = Renderer.pick(x, y, w, (o) => (o.kind === KIND.BUILDING && o.owner === 0 && Combat.capacity(o) > 0) || (o.kind === KIND.UNIT && o.owner === 0 && o.alive && Ships.isTransport(o)));
      if (!b || !people.length) { UI.msg('Tap one of your buildings that people can shelter in, such as the Town Hall, or one of your Transport Ships.'); Sound.play('denied'); return; }
      if (b.kind === KIND.UNIT) { this.boardInto(b, people); this.endAim(true); return; }
      this.garrisonInto(b, people);
      return;
    }
    const wp = Camera.toWorld(x, y), g = pickGround(w.map, wp[0], wp[1]);
    const gx = clamp(g.x, 0.5, w.map.N - 0.5), gy = clamp(g.y, 0.5, w.map.N - 0.5);
    const n = mode === 'amove' ? Orders.amove(w, units, gx, gy) : Orders.patrol(w, units, gx, gy);
    if (!n) { UI.msg('Only people who can fight can do that.'); Sound.play('denied'); this.endAim(true); return; }
    this.mark(null, gx, gy, mode === 'amove' ? '#ff7a52' : '#7ac8ff');
    Sound.play(mode === 'amove' ? 'attackCmd' : 'move');
    this.endAim(true);
  },
  garrisonNearest() {
    const units = this.ownUnits().filter((u) => !u.naval);
    if (!units.length) { this.endAim(true); return; }
    let cx = 0, cy = 0;
    for (const u of units) { cx += u.x; cy += u.y; }
    const b = Combat.shelterFor(this.world, 0, cx / units.length, cy / units.length);
    if (!b) { UI.msg('Every building that people can shelter in is full.'); Sound.play('denied'); return; }
    this.garrisonInto(b, units);
  },
  garrisonInto(b, units) {
    const room = Combat.room(b);
    if (room <= 0) { UI.msg(`The ${CONFIG.buildings[b.type].name} is full.`); Sound.play('denied'); return; }
    const go = units.slice().sort((a, c) => rectDist(a.x, a.y, b.i, b.j, b.w, b.h) - rectDist(c.x, c.y, b.i, b.j, b.w, b.h)).slice(0, room);
    Orders.garrison(this.world, go, b);
    this.mark(b, 0, 0, '#9fe08a');
    Sound.play('move');
    if (go.length < units.length) UI.msg(`Only ${room} more can fit in the ${CONFIG.buildings[b.type].name}.`, 2400);
    this.endAim(true);
  },
  endAim(quiet) {
    UI.cmdMode = '';
    this.drawGen++;
    if (!quiet) Sound.play('cancel');
    UI.showInfo(true);
  },
  ungarrison(b) {
    const n = Combat.ungarrison(this.world, b);
    if (n) UI.showInfo(true);
  },
  cycleStance() {
    const units = this.ownUnits().filter((u) => isMilitaryType(u.type));
    if (!units.length) return;
    const S = CONFIG.stances, next = S[(S.indexOf(units[0].stance) + 1) % S.length];
    for (const u of units) { u.stance = next; u.scanT = 0; if (u.order && u.order.auto) { Orders.reset(u); Sim.idle(u); } }
    const why = { aggressive: 'they attack any enemy they see and chase it.', defensive: 'they fight enemies close by, but do not chase far.', stand: 'they hold their place and only strike what is in reach.', passive: 'they never fight back. Use it to run away.' }[next];
    UI.msg(`${CONFIG.stanceNames[next]}: ${why}`, 2600);
    UI.showInfo(true);
  },
  cycleFormation() {
    const units = this.ownUnits().filter((u) => isMilitaryType(u.type));
    if (!units.length) return;
    const F = CONFIG.formations, next = F[(F.indexOf(units[0].formation) + 1) % F.length];
    for (const u of units) u.formation = next;
    const why = { line: 'a wide line, fighters in front and archers behind.', box: 'a tight square, archers in the back half.', spread: 'a loose line with gaps, safer against catapults and arrows.' }[next];
    UI.msg(`${CONFIG.formationNames[next]} formation: ${why} Used on the next move.`, 2600);
    UI.showInfo(true);
  },
  /** Army buttons: hold to keep the selected people as army n, tap to select them, tap twice quickly to look at them. */
  saveArmy(n) {
    const units = this.ownUnits();
    if (!units.length) { Tooltip.flash(`army${n + 1}`, $(`army${n + 1}`)); return; }
    this.world.players[0].armies[n] = units.map((u) => u.id);
    UI.msg(`Army ${n + 1} saved: ${units.length} ${units.length === 1 ? 'unit' : 'units'}. Tap the button to select them again.`, 2400);
    Sound.play('rally');
    UI.update(performance.now(), true);
  },
  armyUnits(n) {
    const w = this.world, ids = w.players[0].armies[n] || [];
    return ids.map((id) => w.entities[id]).filter((u) => u && u.kind === KIND.UNIT && u.alive && u.owner === 0);
  },
  tapArmy(n) {
    const list = this.armyUnits(n).filter((u) => u.inside < 0);
    if (!list.length) { UI.msg(`Army ${n + 1} is empty. Select some people, then hold this button to save them.`, 2600); Sound.play('deselect'); return; }
    const now = performance.now(), last = this.armyTap[n] || -1e9;
    this.armyTap[n] = now;
    this.select(list.map((u) => u.id));
    if (now - last < CONFIG.touch.doubleTapMs + 80) {
      let cx = 0, cy = 0;
      for (const u of list) { cx += u.x; cy += u.y; }
      cx /= list.length; cy /= list.length;
      Camera.centerOn(cx, cy, this.world.map.heightAt(cx, cy));
      this.drawGen++;
    }
  },
  terrainChanged(e) {
    if (this.terr && this.world && this.terr.world === this.world) this.terr.invalidateAround(e);
    if (this.mini) this.mini.dirty = true;
    this.drawGen++;
  },
  /** A blow lands where you can see it: sparks fly off armour, otherwise a little dust and earth.
      Only for the eye (the game itself is not changed), a few per step at most, and none in Battery Saver. */
  hitFx(w, t, from, kind) {
    if (this.settings.saver || this.state !== 'play' || (this.fxN = (this.fxN || 0) + 1) > 6) return;
    const N = w.map.N, k = clamp(Math.floor(t.y), 0, N - 1) * N + clamp(Math.floor(t.x), 0, N - 1);
    if (Fog.on && Fog.w === w && !Fog.vis[0][k]) return;
    const gx = (t.x - t.y) * 32, gy = (t.x + t.y) * 16 - w.map.heightAt(t.x, t.y) * 16;
    if (Math.abs(gx - Camera.x) > View.w / Camera.zoom / 2 + 60 || Math.abs(gy - Camera.y) > View.h / Camera.zoom / 2 + 90) return;
    const def = t.animal ? null : CONFIG.units[t.type], P = w.particles, R = Math.random;
    const tall = def && def.siege ? 24 : def && def.naval ? 18 : def && def.cavalry ? 21 : t.animal ? 8 : 15;
    const side = from ? Math.sign((from.x - from.y) - (t.x - t.y)) || 1 : 1;
    if (kind === 'melee' && def && (def.cavalry || def.siege || def.naval || def.armor.melee >= 1 || def.king)) {
      for (let q = 0; q < 5; q++) P.spawn(gx + side * 3, gy - tall + R() * 4, side * (8 + R() * 40) + (R() - 0.5) * 30, -35 - R() * 40, 0.22 + R() * 0.16, 1.8, 2);
    } else {
      P.spawn(gx + (R() - 0.5) * 4, gy - 2, (R() - 0.5) * 6, -5, 0.55, 7 + R() * 3, 0);
      for (let q = 0; q < 2; q++) P.spawn(gx + (R() - 0.5) * 5, gy - tall * 0.4, (R() - 0.5) * 36, -22 - R() * 22, 0.3 + R() * 0.15, 1.5, 3);
    }
  },
  /* ------------------------------ simulation ------------------------------ */
  tick() {
    const w = this.world;
    w.tick++;
    this.fxN = 0;
    Sim.step(w);
    const k = this.settings.saver ? 0.5 : 1;
    // smoke from burning buildings; more of it when badly hurt
    if (w.tick % 2 === 0) for (const b of w.buildings) {
      if (!Combat.burning(b) || !Fog.shows(b, 0)) continue;
      const heavy = b.hp < b.maxHp * CONFIG.damage.heavyFire, pts = Renderer.firePoints(b, w);
      const n = Math.random() < (heavy ? 0.9 : 0.45) * k ? 1 : 0;
      for (let q = 0; q < n; q++) {
        const p = pts[Math.floor(Math.random() * pts.length)];
        w.particles.spawn(b.sx + p[0] + (Math.random() - 0.5) * 4, b.sy + p[1] - 14, (Math.random() - 0.5) * 4, -16 - Math.random() * 8, 3 + Math.random() * 1.2, (heavy ? 24 : 17) + Math.random() * 6, 1);
      }
    }
    // galloping horses kick up dust behind them
    if (!this.settings.saver && this.state === 'play' && w.tick % 2 === 0) for (const u of Renderer.shown) {
      if (!u.alive || u.naval || u.speedNow < 0.85 || Math.random() > 0.4) continue;
      const def = CONFIG.units[u.type];
      if (!def || !def.cavalry) continue;
      const dx = u.x - u.px, dy = u.y - u.py, sx = (dx - dy) * 32, sy = (dx + dy) * 16, L = Math.hypot(sx, sy);
      if (L < 0.01) continue;
      w.particles.spawn(u.sx - (sx / L) * 9 + (Math.random() - 0.5) * 4, u.sy - 1 - (sy / L) * 4, (-sx / L) * 7 + (Math.random() - 0.5) * 4, -4 - Math.random() * 4, 0.6 + Math.random() * 0.3, 6 + Math.random() * 3, 0);
    }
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
    Music.pump(); // the music carries on while a map is being made
    const w = this.world;
    if (!w || !this.terr || this.state === 'loading') return;
    const step = 1000 / CONFIG.sim.ticksPerSecond;
    const running = this.state === 'menu' || (this.state === 'play' && !this.isPaused());
    if (running) {
      const sp = (this.state === 'play' ? CONFIG.sim.speeds[this.speedIdx] : 1) * (this.slowMo || 1);
      this.acc += dt * sp;
      let n = 0;
      while (this.acc >= step && n < 8) { this.tick(); this.acc -= step; n++; }
      if (n >= 8) this.acc = 0;
      this.alpha = this.acc / step;
      this.visTime += (dt / 1000) * sp;
      w.particles.update((dt / 1000) * sp);
    }
    if (this.state === 'menu') this.menuDrift(dt);
    if (w.ninja && this.state === 'play') NinjaUI.frame(dt, now);
    Ambience.pump(w, this.state === 'play');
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
      if (ArtPrep.q.length && now - (this.prepAt || 0) > 50) { this.prepAt = now; ArtPrep.work(4); }
      this.mini.draw(false, now);
      UI.update(now);
      if (this.inGame && !this.isPaused() && now - this.lastSave > CONFIG.autosaveSeconds * 1000) {
        this.lastSave = now;
        const r = Save.write();
        if (r === 'ok') UI.msg('Game saved', 1400); else Save.warn(r);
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
