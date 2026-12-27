/* ============================== NINJA SURVIVAL · DRAWING ============================== */
/* Ren and the monsters are drawn from their 3D pictures; the arts (fire, lightning, water,
   smoke, the wooden giant's hands) are painted straight onto the map each frame. */
const NinjaDraw = (() => {
  const D = {};
  const scr = (w, x, y, h = 0) => [(x - y) * 32, (x + y) * 16 - (w.map.heightAt(x, y) + h) * 16];
  const lerp = (a, b, t) => a + (b - a) * t;
  const idx = (ang, n) => { const th = Math.PI / 2 - ang; return ((Math.round(th / (TAU / n)) % n) + n) % n; };
  const now = () => Game.visTime;
  let lairCache = new Map();

  /* ---------------------------------------------------------------- which picture */
  /** A ninja on a giant beast: the beast and its rider are one picture. */
  D.ridePose = function (u, w) {
    const a = u.act, ang = u.ang ?? Math.PI / 4;
    if (u.ride === 'kitsune') {
      const P = { kind: 'kitsune', variant: `white.${u.variant || 'L0'}`, scale: 1, anim: 'idle', frame: 0, dir: idx(ang, 16) };
      if (a && a.kind === 'strike') { P.anim = 'attack'; P.frame = Math.min(3, Math.floor((a.t / a.dur) * 4)); }
      else if (a) { P.anim = 'attack'; P.frame = a.t < a.at ? 0 : 1; }
      else if (u.anim === 'run') { P.anim = 'run'; P.frame = Math.floor(u.runPh * 8) % 8; }
      else P.frame = Math.floor((now() + u.id * 0.31) * 2) % 4;
      return P;
    }
    const P = { kind: 'beast', variant: `${u.ride}.${u.variant || 'L0'}`, scale: 1, anim: 'idle', frame: 0, dir: idx(ang, 16) };
    if (a && (a.kind === 'bite' || a.kind === 'strike')) { P.anim = 'attack'; P.frame = a.t < a.dur * 0.4 ? 0 : 1; }
    else if (u.anim === 'run') { P.anim = 'walk'; P.frame = Math.floor(u.runPh * 4) % 4; }
    else P.frame = Math.floor((now() + u.id * 0.31) * 1.2) % 2;
    return P;
  };
  /** A beast on its own (following its ninja, or asleep). */
  D.beastPose = function (u, w) {
    const P = { kind: 'beast', variant: u.variant || 'lion', scale: 1, anim: 'idle', frame: 0, dir: idx(u.ang ?? Math.PI / 4, 16) };
    if (u.sleep || u.state === 'dying' || u.state === 'corpse') P.anim = 'sleep';
    else if (u.anim === 'attack') { P.anim = 'attack'; P.frame = u.at < 0.25 ? 0 : 1; }
    else if (u.anim === 'run' || u.anim === 'walk') { P.anim = 'walk'; P.frame = Math.floor((u.runPh || 0) * 4) % 4; }
    else P.frame = Math.floor((now() + u.id * 0.37) * 1.2) % 2;
    return P;
  };
  D.heroPose = function (u, w) {
    if (u.ride && !(u.down > 0)) return this.ridePose(u, w);
    const a = u.act, ang = u.ang ?? Math.PI / 4, variant = u.variant || '';
    const P = { kind: 'ninja', variant, scale: 1, anim: 'idle', frame: 0, dir: idx(ang, 16) };
    const set = (anim, frame, dirs) => { P.anim = anim; P.frame = frame; P.dir = idx(ang, dirs); };
    if (u.sleepy) { set('death', 2, 8); return P; }      // asleep on the ground
    if (u.down > 0 || u.state === 'dying' || u.state === 'corpse') {
      const t = u.down > 0 ? (u.downMax || CONFIG.ninja.respawnSeconds) - u.down : u.at;
      set('death', clamp(Math.floor((t / 0.5) * 3), 0, 2), 8);
      return P;
    }
    if (a) {
      if (a.kind === 'strike') { set(a.anim, Math.min(2, Math.floor((a.t / a.dur) * 3)), 16); return P; }
      if (a.anim === 'spin') { set('s2', 1, 16); P.dir = (P.dir + Math.floor(a.t * 30)) % 16; return P; }
      if (a.anim === 'dash') { set('dash', 0, 16); return P; }
      if (a.anim === 'throw') { set('throw', a.t < a.at ? 0 : 1, 16); return P; }
      set('cast', a.t < a.at * 0.5 ? 0 : a.t < a.at + 0.08 ? 1 : 2, 8);
      return P;
    }
    if (u.flinch > 0) { set('hurt', 0, 8); return P; }
    if (u.anim === 'run') { set('run', Math.floor(u.runPh * 6) % 6, 16); return P; }
    set('idle', Math.floor((now() + u.id * 0.31) * 1.3) % 2, 16);
    return P;
  };
  /** The spirit fox: howls as it rises out of the foxfire, runs, bites. */
  D.foxPose = function (u, w) {
    const a = u.act, P = { kind: 'kitsune', variant: u.variant || 'white', scale: 1, anim: 'idle', frame: 0, dir: idx(u.ang ?? Math.PI / 4, 16) };
    if (u.state === 'dying' || u.state === 'corpse') P.anim = 'death';
    else if (u.rise > 0) P.anim = 'howl';
    else if (a) { P.anim = 'attack'; P.frame = Math.min(3, Math.floor((a.t / 0.55) * 4)); }
    else if (u.anim === 'run') { P.anim = 'run'; P.frame = Math.floor(u.runPh * 8) % 8; }
    else P.frame = Math.floor((now() + u.id * 0.3) * 2) % 4;
    return P;
  };
  D.pose = function (u, w) {
    if (u.d3 === 'kitsune') return this.foxPose(u, w);
    if (u.d3 === 'ninja') return this.heroPose(u, w);
    if (u.d3 === 'beast') return this.beastPose(u, w);
    const def = CONFIG.units[u.type], kind = u.d3, A = N3.ANIMS[kind].anims;
    const P = { kind, variant: u.variant || '', scale: u.scale || 1, anim: 'idle', frame: 0, dir: ((2 - u.dir) % 8 + 8) % 8 };
    if (u.state === 'dying' || u.state === 'corpse') {
      const n = A.death.n;
      P.anim = 'death'; P.frame = u.state === 'corpse' ? n - 1 : Math.min(n - 1, Math.floor((u.at / 0.55) * n));
    } else if (u.anim === 'attack') {
      const n = A.attack.n, sa = def.strikeAt || CONFIG.combat.strikeAt;
      P.anim = 'attack'; P.frame = u.at < sa ? Math.min(n - 2, Math.floor((u.at / sa) * (n - 1))) : n - 1;
    } else if (u.anim === 'walk' || u.x !== u.px || u.y !== u.py) {
      P.anim = 'walk'; P.frame = Math.floor(Math.max(0, u.at) * (def.fps || 6)) % A.walk.n;
    } else P.frame = Math.floor((now() + u.id * 0.37) * 1.5) % A.idle.n;
    return P;
  };
  function blit(ctx, s, x, y, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(s.c, x - s.ox / s.b, y - s.oy / s.b, s.c.width / s.b, s.c.height / s.b);
    ctx.globalAlpha = 1;
  }
  D.bucket = () => N3.bucket(Math.min(View.dpr * Camera.zoom, 2.25));
  /** A see-through blue copy of a picture, for the Spirit Colossus (kept as long as the picture is). */
  const tints = new WeakMap();
  function tint(s) {
    let c = tints.get(s.c);
    if (!c) {
      c = mkCanvas(s.c.width, s.c.height);
      const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, c.height);
      g.drawImage(s.c, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      gr.addColorStop(0, 'rgba(150,215,255,0.7)'); gr.addColorStop(0.6, 'rgba(70,140,255,0.72)'); gr.addColorStop(1, 'rgba(40,80,220,0.8)');
      g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
      tints.set(s.c, c);
    }
    return { c, ox: s.ox, oy: s.oy, b: s.b };
  }

  /* ---------------------------------------------------------------- a figure */
  D.unit = function (ctx, u, w) {
    if (u.wild) { AnimalDraw.unit(ctx, u, w); return; }
    if (!N3.ok) return;
    const def = CONFIG.units[u.type], lh = u.st && u.st.lh > 0 ? u.st.lh * 16 : 0;   // Mind Lift holds monsters up in the air
    const sx = u.sx, gy = u.sy, sy = gy - lh;
    if (u.d3 === 'decoy') { this.decoy(ctx, u, w, sx, sy); return; }
    if (u.carried) return;
    const P = this.pose(u, w), b = this.bucket(), t = now();
    let alpha = 1;
    if (u.state === 'corpse') alpha = clamp(u.timer / 3, 0, 1);
    if (u.down > 0) alpha = clamp((u.down - (CONFIG.ninja.respawnSeconds - 2.2)) / 0.8, 0, 1);
    if (u.hidden > 0) alpha *= 0.42;
    if (u.rise > 0) alpha *= clamp(1.2 - u.rise / 0.9, 0.2, 1);
    if (u.safe > 0 && Math.floor(t * 12) % 2) alpha *= 0.55;
    if (alpha <= 0.01) return;
    // the shadow, and a ring under Ren so he is easy to find
    const sh = UnitArt.shadow, big = N3.shadowOf(P.kind) * P.scale * (1 - Math.min(0.45, lh / 90));
    if (u.state !== 'corpse') { ctx.globalAlpha = alpha * (u.state === 'dying' ? 0.6 : 1) * (1 - Math.min(0.4, lh / 100)); ctx.drawImage(sh.c, sx - sh.ox * big + 2, gy - sh.oy * big + 1, sh.c.width * big, sh.c.height * big); ctx.globalAlpha = 1; }
    if (lh > 0 && u.alive) glow(ctx, sx, sy - 16, 34, 'rgba(90,255,230,0.55)', Math.min(1, lh / 12));
    if (u.type === 'ninja' && u.down <= 0 && !u.npc) {
      ctx.beginPath(); ctx.ellipse(sx, sy, 13, 6.5, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = w.ninja && u.id !== w.ninja.hero ? 'rgba(120,205,255,0.85)' : 'rgba(255,214,90,0.9)'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    // the Spirit Colossus stands round Ren, moving as he moves
    if (u.colossus > 0) {
      const fade = Math.min(1, (12 - u.colossus) / 0.5, u.colossus / 0.8);
      const g = ctx.createRadialGradient(sx, sy - 40, 4, sx, sy - 40, 90);
      g.addColorStop(0, `rgba(140,200,255,${0.32 * fade})`); g.addColorStop(1, 'rgba(140,200,255,0)');
      ctx.fillStyle = g; ctx.fillRect(sx - 100, sy - 140, 200, 170);
      const s0 = N3.get('ninja', Ninja.variant(w, 'spirit'), P.anim, P.frame, P.dir, 1, 3, false);
      if (s0) {
        const s = tint(s0), pulse = 0.85 + 0.15 * Math.sin(t * 6);
        blit(ctx, s, sx, sy + 4, 0.62 * fade);
        ctx.globalCompositeOperation = 'lighter'; blit(ctx, s, sx, sy + 4, 0.22 * fade * pulse); ctx.globalCompositeOperation = 'source-over';
      }
    }
    const s = N3.get(P.kind, P.variant, P.anim, P.frame, P.dir, b, P.scale, false);
    if (!s) return;
    const frozen = u.st && u.st.freeze > 0;
    blit(ctx, s, sx, sy, alpha * (u.type === 'shade' ? 0.92 : 1));
    if (u.alive && w.tick - (u.hurtAt ?? -99) < 2) { ctx.globalCompositeOperation = 'lighter'; blit(ctx, s, sx, sy, 0.45); ctx.globalCompositeOperation = 'source-over'; }
    const top = sy - (s.oy / s.b) * 0.78;
    if (u.sleepy) { ctx.font = 'bold 13px system-ui,sans-serif'; ctx.fillStyle = '#e8f0ff'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 3; for (let k = 0; k < 3; k++) { const ph = (t * 0.6 + k / 3) % 1, x = sx + 8 + ph * 14, y = sy - 18 - ph * 26; ctx.globalAlpha = 1 - ph; ctx.strokeText('z', x, y); ctx.fillText('z', x, y); } ctx.globalAlpha = 1; }
    if (u.st && u.alive) this.status(ctx, u, sx, sy, top, t, s);
    if (frozen) {
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#bfefff';
      const hw = (s.c.width / s.b) * 0.3, hh = (s.oy / s.b) * 0.8;
      ctx.beginPath(); ctx.moveTo(sx - hw, sy + 2); ctx.lineTo(sx - hw * 1.1, sy - hh * 0.6); ctx.lineTo(sx - hw * 0.4, sy - hh); ctx.lineTo(sx + hw * 0.6, sy - hh * 0.9); ctx.lineTo(sx + hw * 1.1, sy - hh * 0.4); ctx.lineTo(sx + hw, sy + 2); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.8; ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (u.owner === 1 && u.alive && !def.boss && w.tick - (u.hurtAt ?? -999) < 80 && u.hp < u.maxHp) Renderer.hpBar(ctx, sx, sy + UNIT_HIT[u.type][1] - 5, u.hp / u.maxHp);
    if (u.type === 'shade' && u.alive && u.life < 2 && Math.floor(t * 8) % 2) { ctx.globalAlpha = 0.4; ctx.fillStyle = '#2a1a50'; ctx.beginPath(); ctx.ellipse(sx, sy - 22, 12, 22, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  };
  /** Little signs over a monster's head: stars when stunned, swirls when dazed, chains of shadow, flames. */
  D.status = function (ctx, u, sx, sy, top, t, s) {
    const st = u.st;
    if (st.stun > 0 && !st.lifted) {
      for (let k = 0; k < 3; k++) {
        const a = t * 5 + (k * TAU) / 3, x = sx + Math.cos(a) * 9, y = top - 6 + Math.sin(a) * 3;
        star(ctx, x, y, 3, '#ffe95a');
      }
    }
    if (st.daze > 0) {
      ctx.strokeStyle = '#ff8fd8'; ctx.lineWidth = 1.4; ctx.beginPath();
      for (let k = 0; k < 22; k++) { const a = k * 0.5 + t * 4, r = 1 + k * 0.4; ctx.lineTo(sx + Math.cos(a) * r, top - 8 + Math.sin(a) * r * 0.5); }
      ctx.stroke();
      ctx.fillStyle = '#ff9fe0'; heart(ctx, sx + 9, top - 12 + Math.sin(t * 5) * 2, 3);
    }
    if (st.root > 0 && st.bind > 0) {
      ctx.strokeStyle = 'rgba(40,20,70,0.85)'; ctx.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.4;
        ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * 12, sy + Math.sin(a) * 6);
        ctx.quadraticCurveTo(sx + Math.cos(a) * 4, sy - 10 + Math.sin(t * 4 + k) * 3, sx + Math.cos(a + 2) * 4, sy - 16 - k * 3);
        ctx.stroke();
      }
    }
    if (st.burn > 0) {
      for (let k = 0; k < 3; k++) {
        const ph = (t * 3 + k / 3) % 1, x = sx + (k - 1) * 6, y = sy - 6 - ph * 18;
        ctx.globalAlpha = 1 - ph; flame(ctx, x, y, 4 * (1 - ph * 0.5)); ctx.globalAlpha = 1;
      }
    }
    if ((st.mud > 0 || st.slowT > 0) && !(st.freeze > 0)) {
      ctx.fillStyle = st.mud > 0 ? 'rgba(80,60,30,0.6)' : 'rgba(90,170,255,0.5)';
      ctx.beginPath(); ctx.ellipse(sx, sy + 1, 11, 4.5, 0, 0, TAU); ctx.fill();
    }
    if (st.taunt > 0) { ctx.fillStyle = '#ff4a2a'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', sx, top - 6); }
  };
  /** The straw scarecrow decoy. */
  D.decoy = function (ctx, u, w, sx, sy) {
    const t = now(), wob = Math.sin(t * 7) * (w.tick - (u.hurtAt ?? -99) < 6 ? 0.12 : 0.02);
    const sh = UnitArt.shadow; ctx.drawImage(sh.c, sx - sh.ox + 2, sy - sh.oy + 1);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(wob);
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -40); ctx.moveTo(-15, -28); ctx.lineTo(15, -30); ctx.stroke();
    ctx.fillStyle = '#c94a2a'; ctx.beginPath(); ctx.moveTo(-9, -30); ctx.lineTo(9, -31); ctx.lineTo(7, -10); ctx.lineTo(-7, -10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8c060'; ctx.lineWidth = 1.2;
    for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(-6 + k * 2.4, -10); ctx.lineTo(-8 + k * 3, -2 + (k % 2) * 2); ctx.stroke(); }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(s * 15, -30 + k); ctx.lineTo(s * 19, -27 + k * 2); ctx.stroke(); }
    ctx.fillStyle = '#e8c87a'; ctx.beginPath(); ctx.arc(0, -40, 6.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a2410'; ctx.fillRect(-3, -42, 1.6, 1.6); ctx.fillRect(1.6, -42, 1.6, 1.6);
    ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-2.5, -37.5); ctx.lineTo(2.5, -37.5); ctx.stroke();
    ctx.fillStyle = '#8a6a3a'; ctx.beginPath(); ctx.moveTo(-11, -44); ctx.lineTo(11, -44); ctx.lineTo(0, -54); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (u.alive && u.hp < u.maxHp) Renderer.hpBar(ctx, sx, sy - 60, u.hp / u.maxHp);
  };

  /* ---------------------------------------------------------------- small shapes */
  function star(ctx, x, y, r, c) {
    ctx.fillStyle = c; ctx.beginPath();
    for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }
  function heart(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.4, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.6, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r); ctx.fill(); }
  function flame(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.6);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.4, '#ffb030'); g.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y - r * 2); ctx.quadraticCurveTo(x + r * 1.3, y, x, y + r); ctx.quadraticCurveTo(x - r * 1.3, y, x, y - r * 2); ctx.fill();
  }
  function glow(ctx, x, y, r, c, a = 1) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  function ell(ctx, x, y, rx, fill, stroke, lw = 1) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.5, 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }
  function zig(ctx, x0, y0, x1, y1, n, amp, seed) {
    ctx.beginPath(); ctx.moveTo(x0, y0);
    for (let k = 1; k < n; k++) { const t = k / n, off = (hash2(seed, k, 3) - 0.5) * amp; ctx.lineTo(lerp(x0, x1, t) - (y1 - y0) / Math.hypot(x1 - x0, y1 - y0 || 1) * off, lerp(y0, y1, t) + (x1 - x0) / Math.hypot(x1 - x0 || 1, y1 - y0) * off); }
    ctx.lineTo(x1, y1);
  }
  function puff(ctx, x, y, r, c, a) { glow(ctx, x, y, r, c, a); }
  /** A tile-space point and direction drawn as a screen vector. */
  const sdir = (dx, dy) => [(dx - dy) * 32, (dx + dy) * 16];

  /* ---------------------------------------------------------------- lairs */
  function lairSprite(L) {
    if (lairCache.has(L)) return lairCache.get(L);
    const c = mkCanvas(160, 96), g = c.getContext('2d'), cx = 80, cy = 48;
    const gr = g.createRadialGradient(cx, cy, 4, cx, cy, 66);
    gr.addColorStop(0, 'rgba(8,0,14,0.95)'); gr.addColorStop(0.55, 'rgba(40,10,50,0.75)'); gr.addColorStop(1, 'rgba(40,10,50,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, 70, 36, 0, 0, TAU); g.fill();
    // jagged stones round the rift
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * TAU + L.seed * 3, r = 46 + hash2(k, L.n, 4) * 8, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.5, h = 8 + hash2(k, L.n, 5) * 14;
      g.fillStyle = '#3a3440'; g.beginPath(); g.moveTo(x - 6, y + 3); g.lineTo(x - 2, y - h); g.lineTo(x + 3, y - h * 0.7); g.lineTo(x + 6, y + 3); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(x - 2, y - h); g.lineTo(x + 3, y - h * 0.7); g.lineTo(x + 1, y); g.closePath(); g.fill();
    }
    // cracks
    g.strokeStyle = 'rgba(190,80,255,0.55)'; g.lineWidth = 1.4;
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU + 0.3; g.beginPath(); g.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 9); g.lineTo(cx + Math.cos(a + 0.2) * 40, cy + Math.sin(a + 0.2) * 20); g.lineTo(cx + Math.cos(a - 0.1) * 58, cy + Math.sin(a - 0.1) * 29); g.stroke(); }
    lairCache.set(L, c);
    return c;
  }
  function drawLair(ctx, w, L, t, hot) {
    const [x, y] = scr(w, L.x, L.y), c = lairSprite(L);
    ctx.drawImage(c, x - 80, y - 48);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5);
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = `rgba(200,110,255,${(hot ? 0.55 : 0.28) - k * 0.1})`; ctx.lineWidth = 2.2 - k * 0.5;
      ctx.beginPath(); ctx.arc(0, 0, 14 + k * 9, t * (1.5 + k * 0.4) + k, t * (1.5 + k * 0.4) + k + 3.6); ctx.stroke();
    }
    ctx.restore();
    glow(ctx, x, y - 4, hot ? 34 : 24, 'rgba(170,60,255,0.55)', hot ? 0.8 + 0.2 * Math.sin(t * 5) : 0.5);
  }

  /* ---------------------------------------------------------------- on the ground (under the figures) */
  D.ground = function (ctx, w, alpha) {
    const N = w.ninja; if (!N) return;
    const t = now(), hot = N.phase === 'fight';
    for (const L of N.lairs) drawLair(ctx, w, L, t, hot);
    for (const o of N.sk) {
      const x = lerp(o.px ?? o.x, o.x, alpha), y = lerp(o.py ?? o.y, o.y, alpha), [X, Y] = scr(w, x, y), life = o.t / o.life;
      const fade = Math.min(1, o.t / 0.3, (o.life - o.t) / 0.5);
      switch (o.kind) {
        case 'burn':
          ctx.globalAlpha = fade * 0.75; ell(ctx, X, Y, o.r * 36, 'rgba(60,20,5,0.55)'); ctx.globalAlpha = 1;
          for (let k = 0; k < 7; k++) { const a = k * 2.4 + o.x, r = (k / 7) * o.r * 30, ph = (t * 2.2 + k * 0.37) % 1; ctx.globalAlpha = fade * (1 - ph); flame(ctx, X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.5 - ph * 10, 5 - ph * 2); }
          ctx.globalAlpha = 1; break;
        case 'swamp': {
          ctx.globalAlpha = fade; ell(ctx, X, Y, o.r * 40, 'rgba(70,58,24,0.85)', 'rgba(30,24,8,0.7)', 2);
          ell(ctx, X - 6, Y - 2, o.r * 26, 'rgba(96,84,36,0.7)');
          for (let k = 0; k < 6; k++) { const ph = (t * 0.9 + k * 0.19) % 1, a = k * 1.9 + o.y, r = o.r * 24 * hash2(k, 2, 3); ctx.strokeStyle = `rgba(150,140,80,${(1 - ph) * 0.8})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.5, 2 + ph * 5, 1 + ph * 2.5, 0, 0, TAU); ctx.stroke(); }
          ctx.globalAlpha = 1; break;
        }
        case 'tag': {
          const blink = o.arm <= 0 && Math.floor(t * 4) % 2;
          ctx.save(); ctx.translate(X, Y - 1); ctx.rotate(0.3 + o.x);
          ctx.fillStyle = '#f2e6c4'; ctx.fillRect(-4, -7, 8, 14);
          ctx.strokeStyle = '#b4281e'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-2, -4); ctx.lineTo(2, -1); ctx.lineTo(-2, 2); ctx.lineTo(2, 5); ctx.stroke();
          ctx.restore();
          if (blink) glow(ctx, X, Y - 2, 10, 'rgba(255,90,40,0.8)');
          break;
        }
        case 'lotus': {
          ctx.globalAlpha = fade; ell(ctx, X, Y, o.r * 38, 'rgba(255,170,210,0.16)', 'rgba(255,180,220,0.7)', 1.5);
          for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + t * 0.4; ctx.fillStyle = k % 2 ? '#ffb4d6' : '#ff8fc0'; ctx.beginPath(); ctx.ellipse(X + Math.cos(a) * 8, Y + Math.sin(a) * 4, 7, 3, a, 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(X, Y, 3, 0, TAU); ctx.fill();
          ctx.globalAlpha = 1; break;
        }
        case 'dome': ctx.globalAlpha = fade; ell(ctx, X, Y, o.r * 40, 'rgba(255,220,120,0.12)', 'rgba(255,226,140,0.9)', 2); ctx.globalAlpha = 1; break;
        case 'wall': {
          const rise = Math.min(1, o.t / 0.25), sink = Math.min(1, (o.life - o.t) / 0.4);
          const segs = o.segs.map((s) => { const [sx, sy] = scr(w, s.x, s.y); return { sx, sy, s }; }).sort((a, b) => a.sy - b.sy);
          for (const p of segs) {
            const h = 30 * rise * sink, k = hash2(Math.round(p.s.x * 10), Math.round(p.s.y * 10), 3);
            ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(p.sx + 3, p.sy + 1, 14, 7, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#8f877a'; ctx.beginPath(); ctx.moveTo(p.sx - 12, p.sy); ctx.lineTo(p.sx - 10, p.sy - h); ctx.lineTo(p.sx - 2, p.sy - h - 6 - k * 6); ctx.lineTo(p.sx + 9, p.sy - h + 2); ctx.lineTo(p.sx + 12, p.sy); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#b3aa98'; ctx.beginPath(); ctx.moveTo(p.sx - 10, p.sy - h); ctx.lineTo(p.sx - 2, p.sy - h - 6 - k * 6); ctx.lineTo(p.sx + 1, p.sy); ctx.lineTo(p.sx - 12, p.sy); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(40,30,20,0.6)'; ctx.lineWidth = 1; ctx.stroke();
          }
          break;
        }
        case 'meteor': { const k = Math.min(1, o.t / 0.95); ell(ctx, X, Y, o.r * 32 * (0.4 + 0.6 * k), 'rgba(255,60,20,0.12)', `rgba(255,90,40,${0.4 + 0.5 * k})`, 2); break; }
        case 'bind': {
          const h = Ninja.hero(w);
          if (!h || !h.alive) break;
          const [hx, hy] = scr(w, h.x, h.y);
          ctx.strokeStyle = `rgba(30,12,50,${0.8 * fade})`; ctx.lineWidth = 3;
          for (const id of o.ids) { const v = w.entities[id]; if (!v || !v.alive || !(v.st && v.st.root > 0)) continue; const [vx, vy] = scr(w, v.x, v.y); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo((hx + vx) / 2 + Math.sin(t * 5 + id) * 8, (hy + vy) / 2 + 6, vx, vy); ctx.stroke(); }
          break;
        }
        case 'grove': ctx.globalAlpha = fade * 0.9; ell(ctx, X, Y, o.r * 40, 'rgba(60,40,15,0.25)', 'rgba(120,90,40,0.6)', 2); ctx.globalAlpha = 1; break;
        case 'foxCircle': {
          // the summoning ring: two gold circles, nine turning marks, foxfire all round
          const k = Math.min(1, o.t / 0.35), R = 80 * k, fd = Math.min(1, (o.life - o.t) / 0.5);
          glow(ctx, X, Y, R * 1.2, 'rgba(255,190,90,0.55)', fd);
          ctx.save(); ctx.translate(X, Y); ctx.scale(1, 0.5); ctx.globalAlpha = fd;
          ctx.strokeStyle = '#ffd77a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
          ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, R * 0.78, 0, TAU); ctx.stroke();
          ctx.rotate(t * 1.6);
          for (let q = 0; q < 9; q++) { ctx.rotate(TAU / 9); ctx.beginPath(); ctx.moveTo(R * 0.8, 0); ctx.quadraticCurveTo(R * 0.92, R * 0.12, R * 0.98, 0); ctx.quadraticCurveTo(R * 0.9, -R * 0.1, R * 0.8, 0); ctx.stroke(); }
          ctx.restore();
          for (let q = 0; q < 9; q++) { const a = (q / 9) * TAU - t * 2.2, fx = X + Math.cos(a) * R, fy = Y + Math.sin(a) * R * 0.5; glow(ctx, fx, fy - 10, 13, 'rgba(120,210,255,0.95)', fd); flame(ctx, fx, fy - 6, 4); }
          if (o.t > 0.55 && o.t < 1.2) glow(ctx, X, Y - 60, 90, 'rgba(255,240,200,0.8)', Math.sin(((o.t - 0.55) / 0.65) * Math.PI));
          ctx.globalAlpha = 1; break;
        }
        case 'palm': { const k = Math.min(1, o.t / o.at); ell(ctx, X, Y, 10 + k * 22, `rgba(20,10,0,${0.15 + 0.35 * k})`); break; }
        default: break;
      }
    }
    for (const f of N.fx) {
      const [X, Y] = scr(w, f.x, f.y), k = f.t / f.life;
      if (f.kind === 'quake') { ell(ctx, X, Y, f.r * 40 * (0.3 + k), null, `rgba(120,90,60,${1 - k})`, 3); ell(ctx, X, Y, f.r * 26 * (0.3 + k), null, `rgba(255,240,200,${0.5 * (1 - k)})`, 1.5); }
      else if (f.kind === 'rise') { ell(ctx, X, Y, 14 * f.big * (0.5 + k), `rgba(60,20,80,${0.5 * (1 - k)})`); }
      else if (f.kind === 'ice') { ctx.globalAlpha = 1 - k; ell(ctx, X, Y, f.r * 40 * Math.min(1, k * 3), 'rgba(190,240,255,0.35)', '#e8fbff', 1.5); ctx.globalAlpha = 1; }
    }
  };

  /* ---------------------------------------------------------------- above the figures */
  D.over = function (ctx, w, alpha) {
    const N = w.ninja; if (!N) return;
    const t = now();
    for (const o of N.sk) {
      const x = lerp(o.px ?? o.x, o.x, alpha), y = lerp(o.py ?? o.y, o.y, alpha), [X, Y] = scr(w, x, y);
      const fade = Math.min(1, o.t / 0.3, (o.life - o.t) / 0.5);
      switch (o.kind) {
        case 'fireball': {
          const [ex, ey] = sdir(o.dx, o.dy), L = Math.hypot(ex, ey) || 1;
          for (let k = 6; k >= 0; k--) glow(ctx, X - (ex / L) * k * 5, Y - 22 - (ey / L) * k * 5, 12 - k, `rgba(255,${120 + k * 12},30,0.8)`, 0.5);
          glow(ctx, X, Y - 22, 18, 'rgba(255,200,80,0.9)');
          ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(X, Y - 22, 5, 0, TAU); ctx.fill();
          break;
        }
        case 'star': {
          ctx.save(); ctx.translate(X, Y - 14); ctx.rotate(o.spin);
          ctx.fillStyle = '#d8e0ea'; ctx.strokeStyle = '#2a2a30'; ctx.lineWidth = 0.8; ctx.beginPath();
          for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, r = k % 2 ? 1.6 : 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
          ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
          break;
        }
        case 'blade': {
          if (o.delay > 0) break;
          const [ex, ey] = sdir(o.dx, o.dy), a = Math.atan2(ey, ex);
          ctx.save(); ctx.translate(X, Y - 14); ctx.rotate(a);
          ctx.fillStyle = 'rgba(210,255,240,0.8)'; ctx.beginPath(); ctx.arc(-6, 0, 14, -1.1, 1.1); ctx.arc(-14, 0, 14, 0.9, -0.9, true); ctx.closePath(); ctx.fill();
          ctx.restore();
          break;
        }
        case 'gale': {
          glow(ctx, X, Y - 16, 30, 'rgba(200,255,235,0.6)', fade);
          ctx.strokeStyle = 'rgba(240,255,250,0.85)'; ctx.lineWidth = 1.6;
          for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(X, Y - 16, 18 - k * 3, 10 - k * 2, t * 6 + k, t * 9 + k, t * 9 + k + 3.4); ctx.stroke(); }
          break;
        }
        case 'dragon': this.dragon(ctx, w, o, t); break;
        case 'meteor': {
          const k = Math.min(1, o.t / 0.95);
          if (k >= 1) break;
          const hx = X - 160 * (1 - k), hy = Y - 260 * (1 - k) - 10;
          for (let q = 8; q >= 0; q--) glow(ctx, hx - 8 * q * 0.6, hy - 13 * q * 0.6, 16 - q, `rgba(255,${90 + q * 15},20,0.7)`, 0.6);
          ctx.fillStyle = '#4a3020'; ctx.beginPath(); ctx.arc(hx, hy, 9, 0, TAU); ctx.fill();
          glow(ctx, hx, hy, 22, 'rgba(255,170,60,0.9)', 0.8);
          break;
        }
        case 'mist':
          for (let k = 0; k < 9; k++) { const a = k * 0.7 + t * 0.3, r = o.r * 24 * (0.3 + hash2(k, 1, 2) * 0.7); puff(ctx, X + Math.cos(a) * r, Y - 12 + Math.sin(a) * r * 0.5, 30, 'rgba(255,150,220,0.5)', fade * 0.7); }
          break;
        case 'smoke':
          for (let k = 0; k < 10; k++) { const a = k * 0.63 + t * 0.2, r = o.r * 22 * (0.2 + hash2(k, 3, 2) * 0.8); puff(ctx, X + Math.cos(a) * r, Y - 14 + Math.sin(a) * r * 0.5 - (t * 3 % 6), 26, 'rgba(200,200,200,0.75)', fade * 0.85); }
          break;
        case 'dome': {
          const R = o.r * 40, pulse = 0.85 + 0.15 * Math.sin(t * 4);
          ctx.save(); ctx.globalAlpha = fade * 0.35 * pulse;
          const g = ctx.createRadialGradient(X, Y - R * 0.35, R * 0.2, X, Y - R * 0.2, R);
          g.addColorStop(0, 'rgba(255,240,180,0.1)'); g.addColorStop(1, 'rgba(255,210,100,0.9)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(X, Y, R, R * 0.5, 0, Math.PI, TAU); ctx.ellipse(X, Y - 0.01, R, R * 0.85, 0, 0, Math.PI, true); ctx.fill();
          ctx.globalAlpha = fade * 0.7; ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 1.2;
          for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.ellipse(X, Y - R * 0.85 * (k / 4) * 0.9, R * Math.sqrt(1 - (k / 4) ** 2), R * 0.5 * Math.sqrt(1 - (k / 4) ** 2), 0, Math.PI, TAU); ctx.stroke(); }
          ctx.beginPath(); ctx.ellipse(X, Y, R, R * 0.85, 0, Math.PI, TAU); ctx.stroke();
          ctx.restore();
          break;
        }
        case 'lotus':
          for (let k = 0; k < 6; k++) { const ph = (t * 0.8 + k / 6) % 1, a = k * 1.3; ctx.globalAlpha = (1 - ph) * fade; ctx.fillStyle = '#ffd0e6'; ctx.beginPath(); ctx.arc(X + Math.cos(a) * 18, Y - 4 - ph * 34 + Math.sin(a) * 6, 1.8, 0, TAU); ctx.fill(); }
          ctx.globalAlpha = 1; break;
        case 'grove': this.grove(ctx, w, o, X, Y, t); break;
        case 'palm': this.palm(ctx, w, o, X, Y); break;
        case 'hawk': this.hawk(ctx, o, X, Y, t); break;
        case 'foxOrb': {
          if (o.boom >= 0) {
            // the blast: a dome of gold light that swells and fades
            const k = o.boom / 0.7, R = 40 + k * 150;
            ctx.globalCompositeOperation = 'lighter';
            glow(ctx, X, Y - 20, R, 'rgba(255,230,160,1)', 1 - k);
            glow(ctx, X, Y - 20, R * 0.55, 'rgba(255,255,240,1)', Math.max(0, 1 - k * 1.6));
            glow(ctx, X, Y - 20, R * 0.8, 'rgba(255,110,30,0.9)', (1 - k) * 0.8);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1 - k; ell(ctx, X, Y, R * 0.9, null, '#fff3c0', 3); ctx.globalAlpha = 1;
            break;
          }
          const r = 15 + Math.sin(t * 30) * 2, Y2 = Y - 40;
          glow(ctx, X, Y2, r * 3.2, 'rgba(255,150,40,0.7)');
          for (let q = 0; q < 6; q++) { const a = t * 9 + q; ctx.strokeStyle = 'rgba(255,220,140,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Y2, r * 1.4, a, a + 0.9); ctx.stroke(); }
          const g = ctx.createRadialGradient(X - 4, Y2 - 4, 2, X, Y2, r);
          g.addColorStop(0, '#fff6d0'); g.addColorStop(0.35, '#ffb040'); g.addColorStop(0.75, '#b8200c'); g.addColorStop(1, '#2a0606');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y2, r, 0, TAU); ctx.fill();
          break;
        }
        case 'lift': {
          // threads of teal light from Ren's raised hand to everything he holds
          const h = Ninja.hero(w);
          if (!h || o.t > 0.95 || h.sx === undefined) break;
          const hx = h.sx + Math.cos(h.ang - Math.PI / 4) * 6, hy = h.sy - 34, a = Math.min(1, o.t / 0.15) * Math.min(1, (0.95 - o.t) / 0.2);
          glow(ctx, hx, hy, 16, 'rgba(120,255,235,0.9)', a);
          ctx.lineCap = 'round';
          for (const it of o.items) {
            const v = w.entities[it.id];
            if (!v || !v.alive || v.sx === undefined) continue;
            const vx = v.sx, vy = v.sy - (v.st && v.st.lh ? v.st.lh * 16 : 0) - 14;
            for (const [lw, c] of [[5, 'rgba(60,220,200,0.35)'], [1.6, 'rgba(210,255,250,0.95)']]) {
              ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(hx, hy);
              const mx = (hx + vx) / 2 + Math.sin(t * 13 + it.id) * 6, my = (hy + vy) / 2 - 10 + Math.cos(t * 11 + it.id) * 5;
              ctx.quadraticCurveTo(mx, my, vx, vy); ctx.stroke();
            }
          }
          ctx.globalAlpha = 1;
          break;
        }
        default: break;
      }
    }
    for (const f of N.fx) this.fx(ctx, w, f, t);
    if (w.quest && NinjaDraw.questMarks) NinjaDraw.questMarks(ctx, w, t);
    // floating numbers
    ctx.textAlign = 'center';
    for (const n of N.nums) {
      const [X, Y] = scr(w, n.x, n.y), k = n.t / 0.9;
      ctx.globalAlpha = 1 - k * k;
      ctx.font = `bold ${n.big ? 15 : 11}px system-ui, sans-serif`;
      const yy = Y - 44 - k * 22, xx = X + (n.seed - 0.5) * 16;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,10,4,0.85)'; ctx.strokeText(String(n.v), xx, yy);
      ctx.fillStyle = n.coin ? '#ffd23a' : n.xp ? '#9fe8ff' : n.hero ? '#ff6a50' : n.big ? '#ffd84a' : '#ffffff'; ctx.fillText(String(n.v), xx, yy);
    }
    ctx.globalAlpha = 1;
    // the ninja shouting the art's name
    const h = N.say && N.say.u !== undefined ? w.entities[N.say.u] : Ninja.hero(w);   // a partner can shout too
    if (N.say && h && h.sx !== undefined) NinjaCall.draw(ctx, w, h.sx, h.sy);
  };
  /** Quick effects: blows, bursts, puffs. */
  D.fx = function (ctx, w, f, t) {
    const [X, Y] = scr(w, f.x, f.y), k = f.t / f.life;
    switch (f.kind) {
      case 'slash': {
        const [ex, ey] = sdir(Math.cos(f.ang), Math.sin(f.ang)), a = Math.atan2(ey, ex), R = f.r * 34 * (f.big ? 1.15 : 1);
        const sweep = f.n === 's3' ? 2.6 : 2.0, start = f.n === 's2' ? a + sweep / 2 : a - sweep / 2, dirn = f.n === 's2' ? -1 : 1;
        const e = start + dirn * sweep * Math.min(1, k * 1.6);
        ctx.save(); ctx.translate(X, Y - 16); ctx.scale(1, 0.62);
        ctx.globalAlpha = 1 - k;
        ctx.lineCap = 'round';
        ctx.strokeStyle = f.big ? 'rgba(150,210,255,0.8)' : f.shade ? 'rgba(150,110,255,0.75)' : 'rgba(170,220,255,0.6)'; ctx.lineWidth = f.big ? 14 : 8;
        ctx.beginPath(); ctx.arc(0, 0, R * 0.82, Math.min(start, e), Math.max(start, e)); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = f.big ? 4 : 2.2;
        ctx.beginPath(); ctx.arc(0, 0, R * 0.86, Math.min(start, e), Math.max(start, e)); ctx.stroke();
        ctx.restore(); ctx.globalAlpha = 1;
        break;
      }
      case 'boom': {
        const R = f.r * 34 * (0.4 + k * 0.8);
        glow(ctx, X, Y - 10, R * 1.3, 'rgba(255,170,60,0.9)', 1 - k);
        glow(ctx, X, Y - 14 - k * 16, R * 0.7, 'rgba(255,240,180,0.9)', (1 - k) * 0.9);
        ell(ctx, X, Y, R, null, `rgba(255,200,120,${1 - k})`, 3);
        for (let q = 0; q < 6; q++) { const a = q * 1.05 + f.x, r = R * 0.6 + k * 20; puff(ctx, X + Math.cos(a) * r, Y - 8 + Math.sin(a) * r * 0.5 - k * 18, 14, 'rgba(70,60,55,0.6)', (1 - k) * 0.7); }
        break;
      }
      case 'bolt': {
        ctx.strokeStyle = `rgba(255,250,170,${1 - k})`; ctx.lineWidth = 3; zig(ctx, X + 10, Y - 200, X, Y - 8, 8, 26, Math.floor(t * 20)); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 1.2; ctx.stroke();
        glow(ctx, X, Y - 8, f.r * 36, 'rgba(255,240,120,0.85)', 1 - k);
        ell(ctx, X, Y, f.r * 36 * (0.5 + k), null, `rgba(255,240,140,${1 - k})`, 2);
        break;
      }
      case 'chain': {
        const pts = f.pts.map((p) => scr(w, p.x, p.y, 1));
        for (let q = 1; q < pts.length; q++) {
          ctx.strokeStyle = `rgba(150,230,255,${1 - k})`; ctx.lineWidth = 3.2; zig(ctx, pts[q - 1][0], pts[q - 1][1], pts[q][0], pts[q][1], 7, 14, q * 13 + Math.floor(t * 24)); ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 1.2; ctx.stroke();
          glow(ctx, pts[q][0], pts[q][1], 16, 'rgba(160,230,255,0.9)', 1 - k);
        }
        break;
      }
      case 'smoke': for (let q = 0; q < 7; q++) { const a = q * 0.9, r = f.r * 18 * (0.3 + k); puff(ctx, X + Math.cos(a) * r, Y - 12 + Math.sin(a) * r * 0.5 - k * 10, 16, 'rgba(225,225,225,0.85)', 1 - k); } break;
      case 'flare': glow(ctx, X, Y - 20, f.r * 34 * (0.4 + k), f.color || '#ffffff', 1 - k); break;
      case 'ring': ell(ctx, X, Y - 4, f.r * 36 * (0.6 + k * 0.5), null, (f.color || '#ffffff'), 2 * (1 - k) + 0.3); break;
      case 'dust': for (let q = 0; q < 6; q++) { const a = q * 1.05, r = f.r * 22 * (0.4 + k); puff(ctx, X + Math.cos(a) * r, Y - 4 + Math.sin(a) * r * 0.5 - k * 6, 13, 'rgba(150,120,80,0.7)', 1 - k); } break;
      case 'ice': {
        for (let q = 0; q < 9; q++) {
          const a = q * 0.7 + f.x, r = f.r * 30 * hash2(q, 4, 2), x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r * 0.5, h = 14 + hash2(q, 5, 2) * 18;
          ctx.globalAlpha = 1 - k * k; ctx.fillStyle = q % 2 ? '#d8f6ff' : '#a8e4ff';
          ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x, y - h * Math.min(1, k * 4)); ctx.lineTo(x + 4, y); ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = 1; break;
      }
      case 'after': {
        const s = N3.get('ninja', 'shade', 'dash', 0, idx(f.ang, 16), this.bucket(), 1, false);
        if (s) { ctx.globalCompositeOperation = 'lighter'; blit(ctx, s, X, Y, 0.45 * (1 - k)); ctx.globalCompositeOperation = 'source-over'; }
        break;
      }
      case 'log': {
        ctx.globalAlpha = Math.min(1, (1 - k) * 3);
        ctx.save(); ctx.translate(X, Y - 6); ctx.rotate(-0.4 + (k > 0.1 ? 1.2 : 0));
        ctx.fillStyle = '#8a5a2e'; ctx.fillRect(-12, -5, 24, 10); ctx.fillStyle = '#c99a5e'; ctx.beginPath(); ctx.ellipse(12, 0, 3, 5, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#5a3818'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-10, -2); ctx.lineTo(8, -2); ctx.moveTo(-8, 2); ctx.lineTo(10, 2); ctx.stroke();
        ctx.restore(); ctx.globalAlpha = 1; break;
      }
      case 'straw': case 'feathers':
        for (let q = 0; q < 9; q++) { const a = q * 0.7 + f.x, r = 6 + k * 26; ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.kind === 'straw' ? '#e8c060' : '#d8c0a0'; ctx.lineWidth = 1.4; const x = X + Math.cos(a) * r, y = Y - 20 + Math.sin(a) * r * 0.6 + k * 14; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a + k * 4) * 4, y + Math.sin(a + k * 4) * 4); ctx.stroke(); }
        ctx.globalAlpha = 1; break;
      case 'rise': for (let q = 0; q < 5; q++) puff(ctx, X + (q - 2) * 6 * f.big, Y - 8 - k * 20, 12 * f.big, 'rgba(120,60,170,0.7)', 1 - k); break;
      case 'bossDown': for (let q = 0; q < 12; q++) { const a = q * 0.52, r = 10 + k * 60; ctx.globalAlpha = 1 - k; ctx.fillStyle = q % 2 ? '#8f877a' : '#6f685e'; ctx.fillRect(X + Math.cos(a) * r - 3, Y - 30 + Math.sin(a) * r * 0.5 + k * k * 40 - 3, 6, 6); } ctx.globalAlpha = 1; break;
      default: break;
    }
  };
  D.dragon = function (ctx, w, o, t) {
    const head = Math.min(1, o.t / 0.55) * o.len, fade = Math.min(1, (o.life - o.t) / 0.35);
    const seg = Math.max(2, Math.floor(head * 4)), wid = o.wid * 13;
    const pts = [];
    for (let k = 0; k <= seg; k++) {
      const d = (k / seg) * head, wave = Math.sin(d * 1.6 - t * 10) * 0.45 * (k / seg);
      const x = o.x + o.dx * d - o.dy * wave, y = o.y + o.dy * d + o.dx * wave, [X, Y] = scr(w, x, y, 1.2 + Math.sin(d * 1.1 + t * 6) * 0.3);
      pts.push([X, Y]);
    }
    ctx.globalAlpha = fade;
    for (let k = 0; k < pts.length; k++) {
      const r = wid * (0.45 + 0.55 * (k / pts.length));
      glow(ctx, pts[k][0], pts[k][1], r * 1.6, 'rgba(80,170,255,0.55)', fade);
      ctx.fillStyle = k % 2 ? 'rgba(90,180,255,0.85)' : 'rgba(150,215,255,0.85)'; ctx.beginPath(); ctx.arc(pts[k][0], pts[k][1], r, 0, TAU); ctx.fill();
    }
    const [hx, hy] = pts[pts.length - 1], [ex, ey] = sdir(o.dx, o.dy), a = Math.atan2(ey, ex);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(a);
    ctx.fillStyle = '#bfe6ff'; ctx.beginPath(); ctx.moveTo(wid * 1.9, 0); ctx.lineTo(0, -wid * 0.9); ctx.lineTo(-wid * 0.6, 0); ctx.lineTo(0, wid * 0.9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-wid * 0.2, -wid * 0.6); ctx.lineTo(-wid * 1.2, -wid * 1.3); ctx.moveTo(-wid * 0.2, wid * 0.6); ctx.lineTo(-wid * 1.2, wid * 1.3); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(wid * 0.5, -wid * 0.35, 2.2, 0, TAU); ctx.arc(wid * 0.5, wid * 0.35, 2.2, 0, TAU); ctx.fill();
    ctx.restore();
    for (let k = 0; k < 8; k++) { const p = pts[Math.floor(hash2(k, Math.floor(t * 10), 2) * pts.length)]; ctx.fillStyle = 'rgba(230,248,255,0.9)'; ctx.beginPath(); ctx.arc(p[0] + (hash2(k, 3, Math.floor(t * 10)) - 0.5) * 20, p[1] + (hash2(k, 4, Math.floor(t * 10)) - 0.5) * 14, 1.6, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  };
  D.grove = function (ctx, w, o, X, Y, t) {
    const up = Math.min(1, o.t / 0.8), down = Math.min(1, (o.life - o.t) / 0.6);
    const s = N3.get('grove', '', 'idle', Math.floor(t * 3) % 2, 0, Math.min(1.5, this.bucket()), 1, false);
    if (!s) return;
    const h = s.c.height / s.b;
    ctx.save();
    ctx.beginPath(); ctx.rect(X - 400, Y - 1000, 800, 1000 + 40); ctx.clip();
    glow(ctx, X, Y - h * 0.35, h * 0.6, 'rgba(160,255,120,0.35)', down);
    blit(ctx, s, X, Y + (1 - up) * h * 0.9, 0.95 * down);
    ctx.restore();
    if (up < 1) for (let q = 0; q < 8; q++) { const a = q * 0.8; puff(ctx, X + Math.cos(a) * 60, Y + Math.sin(a) * 24, 22, 'rgba(120,95,60,0.7)', 1 - up); }
  };
  /** One of the giant's carved hands coming down. */
  D.palm = function (ctx, w, o, X, Y) {
    const k = Math.min(1, o.t / o.at), after = o.t > o.at ? (o.t - o.at) / (o.life - o.at) : 0;
    const hY = Y - (1 - k * k) * 220, sc = 1.2 + (1 - k) * 0.5;
    ctx.save(); ctx.translate(X, hY - 10); ctx.rotate(Math.sin(o.rot) * 0.25); ctx.scale(sc, sc);
    ctx.globalAlpha = 1 - after;
    const g = ctx.createLinearGradient(-14, -30, 14, 10); g.addColorStop(0, '#c99a5e'); g.addColorStop(1, '#7a4e24');
    ctx.fillStyle = g; ctx.strokeStyle = '#4a2c10'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-13, -14, 26, 22, 5) : ctx.rect(-13, -14, 26, 22); ctx.fill(); ctx.stroke();
    for (let f = 0; f < 4; f++) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-12 + f * 6.4, -34, 5.2, 22, 2.6) : ctx.rect(-12 + f * 6.4, -34, 5.2, 22); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(16, -4, 4, 9, -0.6, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(-10, -12, 8, 18);
    ctx.restore(); ctx.globalAlpha = 1;
  };
  D.hawk = function (ctx, o, X, Y, t) {
    const z = o.z * 16, flap = Math.sin(t * (o.mode === 'dive' ? 4 : 12)) * (o.mode === 'dive' ? 0.3 : 1);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(X, Y, 8, 3, 0, 0, TAU); ctx.fill();
    const [ex, ey] = sdir(Math.cos(o.ang), Math.sin(o.ang)), a = Math.atan2(ey, ex);
    ctx.save(); ctx.translate(X, Y - z - 10); ctx.rotate(a);
    ctx.fillStyle = '#6a4a2a';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(2, 0); ctx.quadraticCurveTo(-2, s * (10 + flap * 4), -8, s * (14 + flap * 6)); ctx.quadraticCurveTo(-4, s * 4, -6, 0); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#8a6a44'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 2.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8d8b0'; ctx.beginPath(); ctx.arc(6, 0, 2.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f0b030'; ctx.beginPath(); ctx.moveTo(8, -1); ctx.lineTo(10.5, 0); ctx.lineTo(8, 1); ctx.fill();
    ctx.fillStyle = '#5a3a1a'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-11, -3); ctx.lineTo(-11, 3); ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  D.reset = function () { lairCache = new Map(); };
  return D;
})();
