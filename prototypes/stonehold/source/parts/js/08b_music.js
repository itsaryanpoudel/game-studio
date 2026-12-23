/* ================================= MUSIC ================================= */
/* Quiet medieval-style music, composed while it plays. Each piece is made up on the
   spot from a church mode, a tempo, a metre and a few phrases, played by a plucked
   lute, a recorder, a low drone, soft drums and, in later ages, a second voice and a
   bell. Peaceful pieces leave a pause after them, so the land can be heard. When your
   people fight, battle music with drums and a reed pipe takes over until it calms down.
   Music has its own volume, separate from the sound effects. It never touches the
   game's own random numbers, so the same map always plays out the same way. */

const MUSIC_MODES = {
  dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10],
  ionian: [0, 2, 4, 5, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10],
};
/* Chord roots for the four bars of a phrase, as steps of the mode (0 = the home note).
   A phrase that ends a section is sent home to 0 at its last bar. */
const MUSIC_CHORDS = {
  dorian: [[0, 3, 0, 4], [0, 6, 3, 0], [0, 3, 6, 4], [0, 0, 6, 4], [3, 3, 0, 6]],
  aeolian: [[0, 5, 6, 0], [0, 3, 4, 0], [0, 6, 5, 4], [0, 5, 3, 4], [5, 6, 0, 4]],
  mixolydian: [[0, 6, 3, 0], [0, 3, 6, 0], [0, 4, 6, 0], [3, 6, 0, 4]],
  ionian: [[0, 3, 4, 0], [0, 4, 5, 3], [0, 5, 3, 4], [3, 4, 0, 4]],
  phrygian: [[0, 1, 0, 6], [0, 6, 5, 1], [0, 5, 6, 0]],
};
/* Note lengths in eighths for one bar, by metre (3 = 3/4, 4 = 4/4, 6 = 6/8). */
const MUSIC_RHYTHMS = {
  3: { mid: [[2, 2, 2], [4, 2], [3, 1, 2], [2, 1, 1, 2], [2, 4], [1, 1, 2, 2], [2, 2, 1, 1]], end: [[4, 2], [6], [2, 4]] },
  4: { mid: [[2, 2, 2, 2], [4, 2, 2], [3, 1, 2, 2], [2, 2, 4], [1, 1, 2, 2, 2], [2, 1, 1, 4], [2, 2, 1, 1, 2]], end: [[4, 4], [8], [2, 2, 4], [6, 2]] },
  6: { mid: [[3, 3], [2, 1, 3], [1, 1, 1, 3], [3, 2, 1], [2, 1, 2, 1], [3, 1, 1, 1]], end: [[3, 3], [6], [2, 1, 3]] },
};
/* What each kind of music is made of. bpm counts quarter notes (dotted quarters in 6/8);
   rest is the pause after a piece, in seconds. */
const MUSIC_MOODS = {
  menu: { modes: ['dorian'], roots: [62], bpm: [66, 72], meters: [3], form: ['AABAAB', 'ABABCA'], rest: [3, 6] },
  peace: { modes: ['dorian', 'mixolydian', 'ionian', 'aeolian', 'dorian'], roots: [62, 67, 64, 69, 60, 65], bpm: [78, 98], meters: [3, 4, 6, 6], form: ['AABACA', 'ABABCB', 'AABBAAB', 'ABCABA', 'AABAAB', 'ABACABA'], rest: [14, 34] },
  war: { modes: ['aeolian', 'phrygian', 'dorian'], roots: [62, 64, 57, 59], bpm: [112, 126], meters: [4], form: ['AABAB', 'ABABCB', 'AABACA'], rest: [0.5, 1.5] },
  win: { modes: ['ionian'], roots: [60, 62], bpm: [92, 98], meters: [4], form: 'AB', rest: [5, 9] },
  lose: { modes: ['aeolian'], roots: [57], bpm: [58, 62], meters: [3], form: 'AB', rest: [24, 40] },
};

const Music = {
  ctx: null, bus: null, vol: 0.5, target: 'off', piece: null, nextAt: 0, heat: 0, heatT: 0, battle: false, calmT: 0,
  pluckBase: [45, 51, 57, 63, 69, 75], pluckBufs: null, breath: null, duckUntil: 0, age: 1,
  seed: (Date.now() ^ 0x5bd1e995) >>> 0,
  /** A small random number source of its own (the game's own one is left alone). */
  rnd() {
    let t = (this.seed = (this.seed + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  },
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; },
  span(r) { return Array.isArray(r) ? r[0] + this.rnd() * (r[1] - r[0]) : r; },
  /** Connects the music to the audio system once sound is allowed: a bus with its own volume and a soft hall echo. */
  attach(ctx) {
    if (this.ctx === ctx) return;
    this.ctx = ctx; this.piece = null; this.nextAt = ctx.currentTime + 0.6;
    this.bus = ctx.createGain(); this.bus.gain.value = this.level();
    this.bus.connect(ctx.destination);
    this.dry = ctx.createGain(); this.dry.gain.value = 0.85; this.dry.connect(this.bus);
    try {
      const rev = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 2.3), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) { const x = i / ctx.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-x * 3.1) * (x < 0.012 ? x / 0.012 : 1); }
      }
      rev.buffer = ir;
      this.wet = ctx.createGain(); this.wet.gain.value = 0.3;
      rev.connect(this.wet); this.wet.connect(this.bus); this.rev = rev;
    } catch (err) { this.rev = null; }
    this.input = ctx.createGain(); this.input.connect(this.dry); if (this.rev) this.input.connect(this.rev);
    this.makePlucks();
    const blen = Math.floor(ctx.sampleRate * 0.5), b = ctx.createBuffer(1, blen, ctx.sampleRate), bd = b.getChannelData(0);
    for (let i = 0; i < blen; i++) bd[i] = Math.random() * 2 - 1;
    this.breath = b;
  },
  /** Plucked strings are made once (Karplus-Strong) at a few pitches and played faster or slower for the notes between. */
  makePlucks() {
    const sr = this.ctx.sampleRate;
    this.pluckBufs = this.pluckBase.map((m) => {
      const f = 440 * 2 ** ((m - 69) / 12), N = Math.max(2, Math.round(sr / f)), len = Math.floor(sr * 1.7);
      const buf = this.ctx.createBuffer(1, len, sr), d = buf.getChannelData(0), ring = new Float32Array(N);
      let prev = 0;
      for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; prev = prev * 0.55 + r * 0.45; ring[i] = prev; }
      const decay = 0.9965 - (m - 45) * 0.00004;
      for (let i = 0, p = 0; i < len; i++) {
        const a = ring[p], q = p + 1 === N ? 0 : p + 1;
        d[i] = a;
        ring[p] = (a + ring[q]) * 0.5 * decay;
        p = q;
      }
      let peak = 0; for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i]));
      if (peak > 0) for (let i = 0; i < len; i++) d[i] /= peak;
      return buf;
    });
  },
  level() { return 0.85 * this.vol ** 1.4; },
  setVolume(v) {
    this.vol = clamp(v, 0, 1);
    if (this.bus) this.bus.gain.setTargetAtTime(this.level() * (this.ctx.currentTime < this.duckUntil ? 0.3 : 1), this.ctx.currentTime, 0.05);
  },
  /** Lowers the music for a few seconds, so the age fanfare or the end of a game can be heard. */
  duck(sec) {
    if (!this.bus) return;
    const t = this.ctx.currentTime, g = this.bus.gain;
    this.duckUntil = t + sec;
    g.cancelScheduledValues(t); g.setTargetAtTime(this.level() * 0.3, t, 0.12);
    g.setTargetAtTime(this.level(), t + sec, 0.8);
  },
  /** What should be playing: 'menu', 'peace', 'win', 'lose' or 'off'. Battle music comes on by itself during play. */
  want(mood) {
    if (this.target === mood) return;
    this.target = mood;
    if (mood !== 'peace') { this.battle = false; this.heat = 0; }
    if (this.piece && this.ctx && this.piece.mood !== this.moodNow()) {
      this.fadeOut(this.piece, mood === 'win' || mood === 'lose' ? 1.2 : 2.5);
      // after a win or a loss, the music waits for the end-of-game call to finish
      this.nextAt = this.ctx.currentTime + (mood === 'win' || mood === 'lose' ? 3.4 : mood === 'off' ? 1e9 : 3);
    }
    if (mood === 'off') this.nextAt = 1e12;
    else if (!this.piece && this.ctx) {
      const t = this.ctx.currentTime;
      this.nextAt = mood === 'win' || mood === 'lose' ? t + 3.4 : Math.min(this.nextAt, t + (mood === 'peace' ? 6 : 1));
    }
  },
  /** Called for every blow struck between your people and an enemy's. */
  fight() {
    const now = performance.now();
    this.heat = this.heat * 0.5 ** ((now - this.heatT) / 9000) + 1;
    this.heatT = now;
  },
  moodNow() { return this.target === 'peace' && this.battle ? 'war' : this.target; },
  /** Runs every frame: keeps a little music scheduled ahead, and starts the next piece when it is time. */
  pump() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const now = c.currentTime;
    if (this.target === 'peace') {
      const heat = this.heat * 0.5 ** ((performance.now() - this.heatT) / 9000);
      if (!this.battle && heat >= 7) { this.battle = true; this.calmT = now; }
      if (heat > 1.5) this.calmT = now;
      if (this.battle && now - this.calmT > 16) this.battle = false;
    }
    const mood = this.moodNow();
    const p = this.piece;
    if (p && !p.fading && p.mood !== mood) {
      // into battle quickly; out of it at the end of the current phrase
      if (mood === 'war') { this.fadeOut(p, 1.4); this.nextAt = now + 1.2; }
      else if (now >= p.phraseEnd(now) - 0.05) { this.fadeOut(p, 2.2); this.nextAt = now + 3; }
    }
    if (p && now > p.end) {
      this.piece = null;
      if (!p.fading) this.nextAt = p.end + this.span(MUSIC_MOODS[p.mood].rest);
      // after the victory tune or the lament, the land's own music goes on while you look around
      if ((p.mood === 'win' || p.mood === 'lose') && this.target === p.mood) this.target = 'peace';
    }
    if (!this.piece && mood !== 'off' && now >= this.nextAt && this.vol > 0.001) this.piece = this.compose(mood, now + 0.15);
    const q = this.piece;
    if (q && !q.fading && this.vol > 0.001) this.schedule(q, now, now + 0.6);
  },
  fadeOut(p, sec) {
    if (p.fading) return;
    const t = this.ctx.currentTime;
    p.fading = true;
    p.out.gain.cancelScheduledValues(t); p.out.gain.setValueAtTime(p.out.gain.value, t);
    p.out.gain.linearRampToValueAtTime(0.0001, t + sec);
    p.end = Math.min(p.end, t + sec + 0.1);
    for (const n of p.held) try { n.stop(t + sec + 0.05); } catch (err) { /* already stopped */ }
  },
  /* ------------------------------ composing ------------------------------ */
  /** Makes up a whole piece: mode, home note, tempo, metre, phrases and who plays what. */
  compose(mood, t0) {
    const M = MUSIC_MOODS[mood], age = this.age;
    const modeName = this.pick(M.modes), mode = MUSIC_MODES[modeName];
    const meter = this.pick(M.meters), bar = meter === 4 ? 8 : 6;
    const bpm = this.span(M.bpm), eighth = meter === 6 ? 60 / bpm / 3 : 60 / bpm / 2;
    const root = this.pick(M.roots);
    const form = Array.isArray(M.form) ? this.pick(M.form) : M.form;
    const parts = {
      lute: true, drone: mood !== 'win' && (mood !== 'peace' || age >= 2 || this.rnd() < 0.35),
      flute: mood === 'menu' || mood === 'peace' || mood === 'lose', shawm: mood === 'war', brass: mood === 'win',
      harmony: (mood === 'peace' && age >= 3) || mood === 'menu', drum: mood === 'war' || mood === 'win' || (mood === 'peace' && (age >= 3 || meter === 6)),
      tabor: mood === 'war' || (mood === 'peace' && age >= 4 && meter !== 3), bell: mood === 'menu' || (mood === 'peace' && age >= 4),
    };
    const sections = {};
    const chords = MUSIC_CHORDS[modeName];
    for (const label of new Set(form)) sections[label] = { prog: this.pick(chords).slice(), mel: null };
    const ev = [];
    let at = 0, lastDeg = 4;
    const phraseStarts = [];
    form.split('').forEach((label, n) => {
      const sec = sections[label], last = n === form.length - 1, closes = last || form[n + 1] !== label;
      const prog = sec.prog.slice();
      if (closes) prog[3] = 0;
      // the tune: the first time a section is heard it is made up; when it comes back it is played again,
      // and when it closes a section its last note goes home
      if (!sec.mel) sec.mel = this.melody(mode, meter, bar, sec.prog, lastDeg, mood === 'win');
      const mel = sec.mel.map((m) => Object.assign({}, m));
      if (closes && mel.length) { const e = mel[mel.length - 1]; e.deg = Math.abs(e.deg - 7) < Math.abs(e.deg) ? 7 : 0; }
      phraseStarts.push(at);
      const leadIn = n === 0 && mood !== 'war' && mood !== 'win';
      for (const m of mel) {
        if (leadIn) continue; // the first time round, the lute plays alone
        const inst = parts.brass ? 'brass' : parts.shawm ? 'shawm' : 'flute';
        ev.push({ at: at + m.at, inst, m: this.pitch(root + 12, mode, m.deg), dur: m.dur, v: m.strong ? 1 : 0.82 });
        if (parts.harmony && m.strong && m.dur >= 2 && n > 0) ev.push({ at: at + m.at, inst: 'flute2', m: this.pitch(root + 12, mode, m.deg - 2), dur: m.dur, v: 0.5 });
      }
      lastDeg = mel.length ? mel[mel.length - 1].deg : 0;
      // accompaniment, bar by bar
      for (let b = 0; b < 4; b++) {
        const r = prog[b], b0 = at + b * bar;
        this.lute(ev, b0, meter, bar, root, mode, r, mood, b === 3 && closes);
        if (parts.drum) this.drums(ev, b0, meter, bar, mood, b === 3, last);
        if (parts.tabor) this.taborPart(ev, b0, meter, bar, mood, b === 3);
      }
      if (parts.bell && (n === 0 || closes)) ev.push({ at, inst: 'bell', m: this.pitch(root + 24, mode, n === 0 ? 0 : 4), dur: 8, v: 0.8 });
      at += 4 * bar;
    });
    // a closing chord
    ev.push({ at, inst: 'lute', m: root - 12, dur: 8, v: 1 }, { at: at + 0.15, inst: 'lute', m: root - 5, dur: 8, v: 0.8 }, { at: at + 0.3, inst: 'lute', m: root, dur: 8, v: 0.7 });
    if (parts.flute || parts.brass) ev.push({ at, inst: parts.brass ? 'brass' : 'flute', m: root + 12, dur: 6, v: 0.9 });
    if (parts.drum) ev.push({ at, inst: 'drum', v: 1 });
    ev.sort((a, b) => a.at - b.at);
    const out = this.ctx.createGain();
    out.gain.value = mood === 'war' ? 0.9 : 1;
    out.connect(this.input);
    const total = at * eighth;
    const piece = {
      mood, t0, eighth, ev, idx: 0, out, held: [], fading: false, end: t0 + total + 3.5,
      phraseEnd: (now) => { const k = (now - t0) / eighth; for (const s of phraseStarts) if (s > k) return t0 + s * eighth; return t0 + total; },
    };
    if (parts.drone) this.drone(piece, t0, t0 + total + 2.5, root - 24, mode, mood);
    return piece;
  },
  /** A tune for one four-bar phrase, as steps of the mode: mostly stepwise, landing on chord notes on strong beats. */
  melody(mode, meter, bar, prog, startDeg, fanfare) {
    const R = MUSIC_RHYTHMS[meter], out = [];
    let deg = startDeg;
    for (let b = 0; b < 4; b++) {
      const pat = b === 3 ? this.pick(R.end) : this.pick(R.mid);
      const tones = [prog[b], prog[b] + 2, prog[b] + 4, prog[b] + 7, prog[b] - 3];
      let pos = 0;
      pat.forEach((dur, n) => {
        const strong = pos === 0 || (meter === 4 && pos === 4) || (meter === 6 && pos === 3);
        if (strong || fanfare || (b === 3 && n === pat.length - 1)) {
          deg = this.near(tones, deg + (this.rnd() < 0.5 ? -1 : 1));
        } else {
          const r = this.rnd();
          deg += r < 0.36 ? 1 : r < 0.72 ? -1 : r < 0.84 ? 2 : r < 0.94 ? -2 : 0;
        }
        if (deg > 9) deg -= 2;
        if (deg < -2) deg += 2;
        out.push({ at: b * bar + pos, dur, deg, strong });
        pos += dur;
      });
    }
    return out;
  },
  near(tones, deg) {
    let best = tones[0], bd = 1e9;
    for (const t of tones) for (const o of [-7, 0, 7]) { const c = t + o, d = Math.abs(c - deg) + (c > 9 || c < -2 ? 5 : 0) + this.rnd() * 0.6; if (d < bd) { bd = d; best = c; } }
    return best;
  },
  pitch(base, mode, deg) { const o = Math.floor(deg / 7), i = deg - o * 7; return base + 12 * o + mode[i]; },
  /** The lute plays the chord, broken into single notes. */
  lute(ev, b0, meter, bar, root, mode, r, mood, ending) {
    const lo = root - 12, P = (d) => this.pitch(lo, mode, d);
    if (ending) { ev.push({ at: b0, inst: 'lute', m: P(r), dur: bar, v: 1 }, { at: b0 + 0.25, inst: 'lute', m: P(r + 4), dur: bar, v: 0.75 }, { at: b0 + 0.5, inst: 'lute', m: P(r + 7), dur: bar, v: 0.65 }); return; }
    let pat;
    if (mood === 'war') pat = [[0, r, 1], [1, r, 0.6], [2, r + 7, 0.8], [3, r, 0.6], [4, r + 4, 0.9], [5, r, 0.6], [6, r + 7, 0.8], [7, r + 4, 0.6]];
    else if (meter === 4) pat = this.rnd() < 0.5 ? [[0, r, 1], [2, r + 4, 0.7], [4, r + 7, 0.8], [6, r + 4, 0.7]] : [[0, r, 1], [1, r + 4, 0.6], [2, r + 7, 0.7], [3, r + 9, 0.6], [4, r + 7, 0.8], [6, r + 4, 0.6]];
    else if (meter === 6) pat = [[0, r, 1], [1, r + 4, 0.6], [2, r + 7, 0.65], [3, r + 9, 0.85], [4, r + 7, 0.6], [5, r + 4, 0.6]];
    else pat = this.rnd() < 0.6 ? [[0, r, 1], [2, r + 4, 0.7], [4, r + 7, 0.7]] : [[0, r, 1], [1, r + 4, 0.6], [2, r + 7, 0.7], [3, r + 9, 0.6], [4, r + 7, 0.7], [5, r + 4, 0.6]];
    for (const [at, d, v] of pat) ev.push({ at: b0 + at, inst: 'lute', m: P(d), dur: mood === 'war' ? 1 : 2, v });
  },
  drums(ev, b0, meter, bar, mood, lastBar, finalPhrase) {
    if (mood === 'war') {
      ev.push({ at: b0, inst: 'drum', v: 1 }, { at: b0 + 4, inst: 'drum', v: 0.8 });
      if (this.rnd() < 0.5) ev.push({ at: b0 + 3, inst: 'drum', v: 0.5 });
      if (lastBar) ev.push({ at: b0 + 6, inst: 'drum', v: 0.7 }, { at: b0 + 7, inst: 'drum', v: 0.85 });
    } else if (mood === 'win') {
      ev.push({ at: b0, inst: 'drum', v: 1 }, { at: b0 + 4, inst: 'drum', v: 0.7 });
    } else {
      ev.push({ at: b0, inst: 'drum', v: 0.55 });
      if (meter === 6) ev.push({ at: b0 + 3, inst: 'drum', v: 0.35 });
    }
  },
  taborPart(ev, b0, meter, bar, mood, lastBar) {
    if (mood === 'war') {
      for (const at of [2, 6]) ev.push({ at: b0 + at, inst: 'tabor', v: 0.9 });
      if (lastBar) for (const at of [5, 5.5, 6.5, 7, 7.5]) ev.push({ at: b0 + at, inst: 'tabor', v: 0.6 });
    } else {
      for (let at = 0; at < bar; at += meter === 6 ? 3 : 2) if (at) ev.push({ at: b0 + at, inst: 'tabor', v: 0.45 });
    }
  },
  /* ------------------------------ playing ------------------------------ */
  schedule(p, now, until) {
    while (p.idx < p.ev.length) {
      const e = p.ev[p.idx], t = p.t0 + e.at * p.eighth;
      if (t > until) break;
      p.idx++;
      if (t < now - 0.08) continue; // the page stalled: skip what is already late rather than pile it up
      const tt = Math.max(t, now) + (this.rnd() - 0.5) * 0.012, v = e.v * (0.9 + this.rnd() * 0.2), dur = (e.dur || 1) * p.eighth;
      switch (e.inst) {
        case 'lute': this.pluck(p, tt, e.m, dur, v); break;
        case 'flute': this.pipe(p, tt, e.m, dur, v * 0.11, false); break;
        case 'flute2': this.pipe(p, tt, e.m, dur, v * 0.11, false); break;
        case 'shawm': this.pipe(p, tt, e.m, dur, v * 0.075, true); break;
        case 'brass': this.brass(p, tt, e.m, dur, v * 0.085); break;
        case 'drum': this.drum(p, tt, v); break;
        case 'tabor': this.tabor(p, tt, v); break;
        case 'bell': this.bell(p, tt, e.m, v); break;
      }
    }
  },
  hz(m) { return 440 * 2 ** ((m - 69) / 12); },
  pluck(p, t, m, dur, v) {
    const c = this.ctx;
    let k = 0; for (let i = 1; i < this.pluckBase.length; i++) if (Math.abs(this.pluckBase[i] - m) < Math.abs(this.pluckBase[k] - m)) k = i;
    const rate = 2 ** ((m - this.pluckBase[k]) / 12), s = c.createBufferSource(), g = c.createGain();
    s.buffer = this.pluckBufs[k]; s.playbackRate.value = rate;
    const ring = Math.min(1.7 / rate, Math.max(dur * 1.6, 0.5));
    g.gain.setValueAtTime(0.2 * v, t);
    g.gain.setTargetAtTime(0.0001, t + ring * 0.7, 0.09);
    s.connect(g); g.connect(p.out);
    s.start(t); s.stop(t + ring + 0.5);
  },
  /** A recorder (a soft, breathy whistle with a little vibrato) or a reed pipe (buzzy and bright). */
  pipe(p, t, m, dur, peak, reed) {
    const c = this.ctx, f = this.hz(m), o = c.createOscillator(), g = c.createGain();
    o.type = reed ? 'sawtooth' : 'sine';
    o.frequency.setValueAtTime(f, t);
    const end = t + Math.max(0.12, dur * 0.94), att = reed ? 0.025 : 0.05;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + att);
    g.gain.linearRampToValueAtTime(peak * 0.8, Math.max(t + att + 0.01, end - 0.06));
    g.gain.linearRampToValueAtTime(0.0001, end + 0.1);
    let tail = o;
    if (reed) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1150; bp.Q.value = 0.8; o.connect(bp); tail = bp; }
    else {
      const o2 = c.createOscillator(), g2 = c.createGain();
      o2.type = 'sine'; o2.frequency.setValueAtTime(f * 2, t); g2.gain.value = 0.13;
      o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(end + 0.15);
      const n = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain();
      n.buffer = this.breath; bp.type = 'bandpass'; bp.frequency.value = Math.min(9000, f * 2.2); bp.Q.value = 1.6;
      ng.gain.setValueAtTime(0.0001, t); ng.gain.linearRampToValueAtTime(peak * 0.35, t + 0.025); ng.gain.linearRampToValueAtTime(0.0001, t + 0.14);
      n.connect(bp); bp.connect(ng); ng.connect(p.out); n.start(t, this.rnd() * 0.3); n.stop(t + 0.16);
    }
    if (dur > 0.38) {
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 4.8 + this.rnd(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.45, dur * 0.6));
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(end + 0.15);
    }
    tail.connect(g); g.connect(p.out);
    o.start(t); o.stop(end + 0.15);
  },
  brass(p, t, m, dur, peak) {
    const c = this.ctx, f = this.hz(m), lp = c.createBiquadFilter(), g = c.createGain(), end = t + Math.max(0.15, dur * 0.92);
    lp.type = 'lowpass'; lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(320, t); lp.frequency.linearRampToValueAtTime(2300, t + 0.06); lp.frequency.linearRampToValueAtTime(1300, t + 0.25); lp.frequency.linearRampToValueAtTime(400, end + 0.08);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.04); g.gain.linearRampToValueAtTime(peak * 0.75, Math.max(t + 0.05, end - 0.05)); g.gain.linearRampToValueAtTime(0.0001, end + 0.1);
    for (const d of [1, 1.004]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * d; o.connect(lp); o.start(t); o.stop(end + 0.15); }
    lp.connect(g); g.connect(p.out);
  },
  /** A frame drum: a soft low thump with a little skin noise. */
  drum(p, t, v) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.2);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32 * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(g); g.connect(p.out); o.start(t); o.stop(t + 0.45);
    const n = c.createBufferSource(), lp = c.createBiquadFilter(), ng = c.createGain();
    n.buffer = this.breath; lp.type = 'lowpass'; lp.frequency.value = 900;
    ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.09 * v, t + 0.004); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    n.connect(lp); lp.connect(ng); ng.connect(p.out); n.start(t, this.rnd() * 0.3); n.stop(t + 0.08);
  },
  /** A small snare drum, the kind played with one hand while piping. */
  tabor(p, t, v) {
    const c = this.ctx, n = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.breath; bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1 * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    n.connect(bp); bp.connect(g); g.connect(p.out); n.start(t, this.rnd() * 0.3); n.stop(t + 0.12);
    const o = c.createOscillator(), og = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(210, t + 0.05);
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.05 * v, t + 0.003); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(og); og.connect(p.out); o.start(t); o.stop(t + 0.08);
  },
  bell(p, t, m, v) {
    const c = this.ctx, f = this.hz(m);
    [[1, 1, 2.6], [2, 0.45, 1.8], [2.76, 0.3, 1.2], [5.4, 0.12, 0.6]].forEach(([r, a, d]) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f * r;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.045 * a * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(p.out); o.start(t); o.stop(t + d + 0.05);
    });
  },
  /** A low hum of the home note and its fifth under the whole piece, like a hurdy-gurdy's drone strings. */
  drone(p, t0, t1, m, mode, mood) {
    const c = this.ctx, lp = c.createBiquadFilter(), g = c.createGain(), peak = mood === 'war' ? 0.05 : 0.035;
    lp.type = 'lowpass'; lp.frequency.value = mood === 'war' ? 560 : 420; lp.Q.value = 0.6;
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(peak, t0 + 3); g.gain.setValueAtTime(peak, Math.max(t0 + 3, t1 - 3)); g.gain.linearRampToValueAtTime(0.0001, t1);
    for (const [r, a] of [[1, 1], [1.5, 0.7], [2.003, 0.35]]) {
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = this.hz(m) * r; og.gain.value = a;
      o.connect(og); og.connect(lp); o.start(t0); o.stop(t1 + 0.1); p.held.push(o);
    }
    const lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = 0.11; lg.gain.value = 90; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(t0); lfo.stop(t1 + 0.1); p.held.push(lfo);
    lp.connect(g); g.connect(p.out);
  },
};

/* ============================== NATURE SOUNDS ============================== */
/* Birds where there are trees, water lapping where the shore is in view, and a soft
   wind over open ground: what the land you are looking at sounds like. They follow the
   camera and only count land you have explored. Nature sounds have their own volume. */
const Ambience = {
  ctx: null, out: null, vol: 0.6, on: false, lastLook: 0, nextBird: 0, mix: { water: 0, forest: 0, open: 0 },
  attach(ctx) {
    if (this.ctx === ctx) return;
    this.ctx = ctx;
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(ctx.destination);
    // a few seconds of soft (brown-ish) noise, looped, for wind and water
    const len = Math.floor(ctx.sampleRate * 4), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.035 * (Math.random() * 2 - 1)) / 1.035; d[i] = last * 3.2; }
    const fade = Math.floor(ctx.sampleRate * 0.25);
    for (let i = 0; i < fade; i++) { const k = i / fade; d[len - fade + i] = d[len - fade + i] * (1 - k) + d[i] * k; }
    this.noise = b;
    this.water = this.loop(b, 'bandpass', 520, 0.55, 1);
    this.wind = this.loop(b, 'lowpass', 380, 0.5, 2.1);
    this.nextBird = ctx.currentTime + 2;
  },
  loop(buf, type, f, q, offset) {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; s.loop = true;
    fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    g.gain.value = 0;
    s.connect(fl); fl.connect(g); g.connect(this.out);
    s.start(c.currentTime, offset);
    return { s, f: fl, g };
  },
  setVolume(v) { this.vol = clamp(v, 0, 1); this.apply(); },
  /** Sounds of the land play in the menu and during a game; they stop while the game is away or on the end screen. */
  setOn(on) { this.on = on; this.apply(); },
  apply() { if (this.out) this.out.gain.setTargetAtTime(this.on ? 0.9 * this.vol ** 1.3 : 0, this.ctx.currentTime, 0.6); },
  /** Every second or so, looks at the land in view and sets how much water, wind and birdsong to hear. */
  pump(world, playing) {
    const c = this.ctx;
    if (!c || c.state !== 'running' || !world || !this.on || this.vol < 0.001) return;
    const now = c.currentTime;
    if (now - this.lastLook > 1.1) {
      this.lastLook = now;
      const map = world.map, N = map.N;
      let water = 0, forest = 0, open = 0, n = 0;
      for (let gy = 0; gy < 7; gy++) for (let gx = 0; gx < 9; gx++) {
        const w = Camera.toWorld(((gx + 0.5) / 9) * View.w, ((gy + 0.5) / 7) * View.h);
        const tx = Math.floor((w[0] / 32 + w[1] / 16) / 2), ty = Math.floor((w[1] / 16 - w[0] / 32) / 2);
        if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
        const k = ty * N + tx;
        n++;
        if (playing && !Fog.explored(0, k)) continue;
        const t = map.terrain[k];
        if (t <= T.SHALLOW) water++; else if (t === T.FOREST) forest++; else if (t !== T.FARM) open++;
      }
      const m = this.mix, z = clamp((Camera.zoom - 0.6) / 1.2, 0, 1);
      m.water = n ? water / n : 0; m.forest = n ? forest / n : 0; m.open = n ? open / n : 0;
      const wob = 0.75 + Math.random() * 0.5;
      this.water.g.gain.setTargetAtTime(0.11 * Math.min(1, m.water * 2.2) ** 0.8 * wob * (0.6 + 0.4 * z), now, 0.9);
      this.water.f.frequency.setTargetAtTime(420 + Math.random() * 260, now, 1.4);
      this.wind.g.gain.setTargetAtTime((0.025 + 0.05 * m.open) * (1.25 - 0.5 * z) * (0.7 + Math.random() * 0.6), now, 1.8);
      this.wind.f.frequency.setTargetAtTime(260 + Math.random() * 360, now, 2.2);
    }
    if (now >= this.nextBird) {
      const m = this.mix, rate = 0.04 + 0.75 * m.forest + 0.12 * m.open;
      if (m.forest + m.open > 0.05) this.bird(now + 0.05, Math.floor(Math.random() * 4), (Math.random() * 2 - 1) * 0.7, 0.55 + 0.45 * Math.min(1, m.forest * 2));
      this.nextBird = now + (0.6 + Math.random() * 2.2) / Math.max(0.05, rate);
    }
  },
  /** One bird call: a falling trill, a two-note whistle, a warble or a quick chirp. */
  bird(t, kind, pan, v) {
    const c = this.ctx;
    let dest = this.out;
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; p.connect(this.out); dest = p; }
    const peak = 0.03 * v, base = 2400 + Math.random() * 1600;
    const note = (t0, f0, f1, d, a = 1) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + d);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak * a, t0 + Math.min(0.012, d / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + d + 0.02);
    };
    if (kind === 0) { const k = 4 + Math.floor(Math.random() * 4); for (let i = 0; i < k; i++) note(t + i * 0.065, base * (1.25 - i * 0.05), base * (1.1 - i * 0.05), 0.045, 1 - i * 0.06); }
    else if (kind === 1) { note(t, base * 0.8, base * 0.86, 0.16); note(t + 0.22, base * 0.66, base * 0.62, 0.2, 0.85); }
    else if (kind === 2) {
      const o = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain(), d = 0.32 + Math.random() * 0.2;
      o.type = 'sine'; o.frequency.value = base; mod.frequency.value = 22 + Math.random() * 14; mg.gain.value = base * 0.12;
      mod.connect(mg); mg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * 0.8, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(dest); o.start(t); mod.start(t); o.stop(t + d + 0.02); mod.stop(t + d + 0.02);
    } else { note(t, base * 1.3, base * 0.9, 0.06); note(t + 0.09, base * 1.35, base * 0.95, 0.06, 0.8); }
  },
};
