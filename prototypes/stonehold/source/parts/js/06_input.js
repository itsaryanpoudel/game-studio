/* ================================ INPUT ================================ */
/* Fingers only. One finger: tap to select or command, drag to pan (with a little glide).
   Two fingers: pinch to zoom around the pinch centre, move together to pan.
   Hold one finger still for 300 ms, then drag: a selection box. Keep holding: what the ground is.
   Select Mode: every one-finger drag draws a box. A drag of more than 10 px is never a tap,
   and a second finger always cancels a tap or a box.
   Placing a building: drag the preview to move it (a drag anywhere else moves the map),
   or tap the ground to put it there. */
const Input = {
  ptrs: new Map(), mode: 'idle', canvas: null, longTimer: 0, infoTimer: 0, samples: [], lastTap: null, pinch: null,
  mmId: null, selectMode: false, boxEl: null,
  init(canvas, mini) {
    this.canvas = canvas;
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e, false));
    canvas.addEventListener('pointercancel', (e) => this.up(e, true));
    mini.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!Game.playing() || this.mmId !== null || (Game.world && Game.world.ninja)) return;
      this.mmId = e.pointerId;
      try { mini.setPointerCapture(e.pointerId); } catch (err) { /* capture is optional */ }
      Sound.play('jump');
      this.mmJump(e);
    });
    mini.addEventListener('pointermove', (e) => { if (e.pointerId === this.mmId) this.mmJump(e); });
    const mmEnd = (e) => { if (e.pointerId === this.mmId) this.mmId = null; };
    mini.addEventListener('pointerup', mmEnd);
    mini.addEventListener('pointercancel', mmEnd);
  },
  reset() {
    clearTimeout(this.longTimer); clearTimeout(this.infoTimer);
    this.ptrs.clear(); this.mode = 'idle'; this.pinch = null; this.mmId = null; this.lastTap = null;
    this.hideBox();
    Tooltip.hide();
  },
  setSelectMode(on) {
    this.selectMode = on;
    $('selModeBtn').classList.toggle('on', on);
    $('selModeBtn').setAttribute('aria-pressed', on ? 'true' : 'false');
  },
  showBox(x0, y0, x1, y1, armed) {
    const b = this.boxEl || (this.boxEl = $('selBox'));
    b.hidden = false;
    b.classList.toggle('armed', !!armed);
    if (armed) { b.style.left = `${x0 - 14}px`; b.style.top = `${y0 - 14}px`; b.style.width = '28px'; b.style.height = '28px'; return; }
    b.style.left = `${Math.min(x0, x1)}px`; b.style.top = `${Math.min(y0, y1)}px`;
    b.style.width = `${Math.abs(x1 - x0)}px`; b.style.height = `${Math.abs(y1 - y0)}px`;
  },
  hideBox() { if (this.boxEl || $('selBox')) (this.boxEl || (this.boxEl = $('selBox'))).hidden = true; },
  mmJump(e) {
    const r = this.canvasRect(e.currentTarget);
    const w = Game.mini.miniToWorld(clamp(e.clientX - r.left, 0, r.width), clamp(e.clientY - r.top, 0, r.height));
    Camera.x = w[0]; Camera.y = w[1]; Camera.vx = Camera.vy = 0; Camera.clamp();
    Tutorial.event('minimap');
  },
  canvasRect(el) { return el.getBoundingClientRect(); },
  down(e) {
    e.preventDefault();
    if (!Game.playing()) return;
    try { this.canvas.setPointerCapture(e.pointerId); } catch (err) { /* capture is optional */ }
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY };
    this.ptrs.set(e.pointerId, p);
    // in Ninja Survival one finger on the map does nothing (Ren has his own stick); two fingers still zoom
    if (this.ptrs.size === 1 && Game.world && Game.world.ninja) { this.mode = 'ninja'; return; }
    if (this.ptrs.size === 1) {
      this.mode = 'press';
      Camera.vx = Camera.vy = 0;
      // walls: one finger draws the line from where it touches to where it lifts (two fingers still move the map)
      if (Game.placing && Game.placing.wall) { this.mode = 'wallPress'; return; }
      if (Game.placing) {
        const c = Game.placementScreen(), [bw, bh] = CONFIG.buildings[Game.placing.type].size;
        const R = Math.max(54, (bw + bh) * 18 * Camera.zoom);
        if (Math.abs(p.x - c[0]) < R && Math.abs(p.y - c[1]) < R * 0.75) { this.mode = 'place'; p.ox = c[0] - p.x; p.oy = c[1] - p.y; return; }
      }
      this.samples.length = 0;
      clearTimeout(this.longTimer); clearTimeout(this.infoTimer);
      this.longTimer = setTimeout(() => this.longPress(p), CONFIG.touch.longPressMs);
    } else if (this.ptrs.size === 2) {
      clearTimeout(this.longTimer); clearTimeout(this.infoTimer);
      Tooltip.hide();
      this.hideBox();
      this.startPinch();
    }
  },
  move(e) {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (this.mode === 'place') { if (this.ptrs.size === 1) Game.movePlacement(p.x + p.ox, p.y + p.oy); p.lx = p.x; p.ly = p.y; return; }
    if (this.mode === 'wallPress' && this.ptrs.size === 1 && Math.hypot(p.x - p.sx, p.y - p.sy) > CONFIG.touch.tapSlop) { this.mode = 'wall'; Sound.play('tick'); }
    if (this.mode === 'wall') {
      if (this.ptrs.size === 1 && Game.placing) { Game.placing.dragged = true; Game.wallLine(p.sx, p.sy, p.x, p.y); }
      p.lx = p.x; p.ly = p.y; return;
    }
    if (this.mode === 'press' || this.mode === 'hold') {
      if (Math.hypot(p.x - p.sx, p.y - p.sy) > CONFIG.touch.tapSlop) {
        clearTimeout(this.longTimer); clearTimeout(this.infoTimer);
        Tooltip.hide();
        if ((this.mode === 'hold' || this.selectMode) && !Game.placing && Game.rallying < 0) { this.mode = 'box'; Sound.play('tick'); }
        else {
          this.mode = 'pan';
          p.lx = p.sx; p.ly = p.sy;     // the map sticks to the finger from where it touched
        }
      }
    }
    if (this.mode === 'box') {
      this.showBox(p.sx, p.sy, p.x, p.y, false);
    } else if (this.mode === 'pan') {
      const dx = p.x - p.lx, dy = p.y - p.ly;
      Camera.x -= dx / Camera.zoom; Camera.y -= dy / Camera.zoom; Camera.clamp();
      Tutorial.event('pan', Math.hypot(dx, dy));
      const now = performance.now();
      this.samples.push({ t: now, x: p.x, y: p.y });
      while (this.samples.length > 2 && now - this.samples[0].t > 100) this.samples.shift();
    } else if (this.mode === 'pinch' && this.pinch) {
      this.updatePinch();
    }
    p.lx = p.x; p.ly = p.y;
  },
  up(e, cancelled) {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    this.ptrs.delete(e.pointerId);
    clearTimeout(this.longTimer); clearTimeout(this.infoTimer);
    if (this.mode === 'press' && !cancelled) this.tap(p.x, p.y);
    else if (this.mode === 'wallPress' && !cancelled && Game.placing) { Game.wallLine(p.x, p.y, p.x, p.y); Sound.play('tick'); }
    else if (this.mode === 'hold') { Tooltip.hide(); this.hideBox(); }
    else if (this.mode === 'box') { this.hideBox(); if (!cancelled) Game.boxSelect(p.sx, p.sy, p.x, p.y); }
    else if (this.mode === 'pan' && !cancelled) this.fling();
    if (this.mode === 'pinch') {
      if (this.ptrs.size === 1) {
        const rest = this.ptrs.values().next().value;
        rest.lx = rest.x; rest.ly = rest.y;
        this.mode = Game.world && Game.world.ninja ? 'ninja' : 'pan'; this.samples.length = 0; this.pinch = null;
      } else if (this.ptrs.size >= 2) this.startPinch();
    }
    if (this.ptrs.size === 0) { this.mode = 'idle'; this.pinch = null; }
  },
  fling() {
    const s = this.samples, now = performance.now();
    if (s.length < 2 || now - s[s.length - 1].t > 60) return;
    const a = s[0], b = s[s.length - 1], dt = Math.max(16, b.t - a.t);
    Camera.vx = -((b.x - a.x) / dt) / Camera.zoom;
    Camera.vy = -((b.y - a.y) / dt) / Camera.zoom;
    const max = 3 / Camera.zoom, sp = Math.hypot(Camera.vx, Camera.vy);
    if (sp > max) { Camera.vx *= max / sp; Camera.vy *= max / sp; }
  },
  startPinch() {
    const [a, b] = [...this.ptrs.values()];
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    this.mode = 'pinch';
    Camera.vx = Camera.vy = 0;
    this.pinch = { d0: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), z0: Camera.zoom, w: Camera.toWorld(cx, cy), a: a.id, b: b.id };
  },
  updatePinch() {
    const P = this.pinch, a = this.ptrs.get(P.a), b = this.ptrs.get(P.b);
    if (!a || !b) return;
    const d = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    const before = Camera.zoom;
    Camera.zoom = clamp((P.z0 * d) / P.d0, CONFIG.camera.zoomMin, CONFIG.camera.zoomMax);
    Camera.x = P.w[0] - (cx - View.w / 2) / Camera.zoom;
    Camera.y = P.w[1] - (cy - View.h / 2) / Camera.zoom;
    Camera.clamp();
    Tutorial.event('zoom', Math.abs(Camera.zoom - before));
  },
  /** Holding still arms the selection box; holding a little longer tells you about the ground. */
  longPress(p) {
    if (this.mode !== 'press' || this.ptrs.size !== 1 || Game.placing || Game.rallying >= 0) return;
    this.mode = 'hold';
    this.showBox(p.x, p.y, 0, 0, true);
    Sound.play('tick');
    this.infoTimer = setTimeout(() => this.groundInfo(p), 450);
  },
  groundInfo(p) {
    if (this.mode !== 'hold' || this.ptrs.size !== 1) return;
    this.hideBox();
    const map = Game.world.map, w = Camera.toWorld(p.x, p.y), g = pickGround(map, w[0], w[1]);
    const i = Math.floor(g.x), j = Math.floor(g.y);
    if (!map.inside(i, j)) return;
    const k = j * map.N + i, t = map.terrain[k], lvl = map.tileElevation(i, j);
    let title = TERRAIN[t].name, text;
    if (t === T.DEEP) text = 'Too deep to wade. Land units must go round or use a shallow crossing.';
    else if (t === T.SHALLOW) text = map.ford[k] ? 'A shallow crossing. Land units can wade across the river here.' : 'Shallow water. Land units can wade through it slowly.';
    else text = lvl > 0 ? `Hill, height ${lvl} of ${CONFIG.map.maxElevation}. Soldiers on higher ground deal ${Math.round(CONFIG.combat.highGroundBonus * 100)}% more damage.` : 'Low, flat ground.';
    if (t === T.SHALLOW && map.ford[k]) title = 'Shallow crossing';
    Tooltip.showAt({ title, text }, p.x, p.y);
  },
  tap(x, y) {
    const now = performance.now(), L = this.lastTap;
    const id = Game.tapAt(x, y, L && now - L.t < CONFIG.touch.doubleTapMs && Math.hypot(x - L.x, y - L.y) < 40 ? L.id : -2);
    this.lastTap = id === -3 ? null : { t: now, x, y, id };
  },
};
