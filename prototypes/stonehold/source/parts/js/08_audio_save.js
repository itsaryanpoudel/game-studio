/* ================================= AUDIO ================================= */
/* All sounds are made with Web Audio when they play. iPad Safari only allows sound
   after a tap, so the audio system starts on the first touch, and is resumed after
   a phone call, Siri or locking the screen interrupts it. */
const Sound = {
  ctx: null, master: null, noise: null, vol: 0.7,
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      try { this.ctx = new AC(); } catch (err) { return; }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.vol;
      this.master.connect(this.ctx.destination);
      const len = Math.floor(this.ctx.sampleRate * 0.6), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
      const silent = this.ctx.createBufferSource();
      silent.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      silent.connect(this.ctx.destination); silent.start(0);
    }
    Music.attach(this.ctx); Ambience.attach(this.ctx);
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  },
  /** Silences everything while the game is in the background; the next touch or return wakes it. */
  sleep() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); },
  setVolume(v) { this.vol = clamp(v, 0, 1) * 0.9; if (this.master) this.master.gain.value = this.vol; },
  ready() { return this.ctx && this.ctx.state === 'running' && this.vol > 0.001; },
  tone(type, f0, f1, t0, dur, peak, dest) {
    peak *= this.k; f0 *= this.pv; f1 *= this.pv;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.012, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  },
  hiss(t0, dur, peak, type, f0, f1, q = 1) {
    peak *= this.k; f0 *= this.pv; f1 *= this.pv;
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.02, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t0, Math.random() * 0.3); s.stop(t0 + dur + 0.02);
  },
  k: 1, pv: 1,
  /** Work and fight sounds (chopping, mining, blows, arrows, steps) change pitch a little each time, so they never sound mechanical. */
  VARY: new Set(['chop', 'mine', 'mineGold', 'forage', 'butcher', 'throw', 'hit', 'gore', 'thud', 'die', 'build', 'sword', 'spear', 'hitWood', 'bow', 'arrowHit', 'arrowMiss', 'dieSoldier', 'step', 'siegeHit', 'siegeThud', 'ram', 'bleat', 'grunt', 'wallPiece', 'swish', 'pound', 'poof', 'explode']),
  play(name, vol = 1) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + 0.005;
    this.k = clamp(vol, 0.05, 1);
    this.pv = this.VARY.has(name) ? 0.94 + Math.random() * 0.12 : 1;
    switch (name) {
      case 'selectVillager': // a short, friendly two-note call
        this.tone('triangle', 392, 392, t, 0.12, 0.16);
        this.tone('triangle', 523, 523, t + 0.08, 0.16, 0.14);
        this.hiss(t, 0.05, 0.03, 'bandpass', 1800, 1800, 3);
        break;
      case 'selectScout': // hoof clops and a snort
        for (let q = 0; q < 3; q++) { this.tone('square', 210, 120, t + q * 0.075, 0.05, 0.06); this.hiss(t + q * 0.075, 0.04, 0.1, 'bandpass', 1400, 900, 2); }
        this.hiss(t + 0.24, 0.16, 0.09, 'bandpass', 900, 500, 1.2);
        break;
      case 'selectMonk': // a low hummed chant
        this.tone('sine', 196, 196, t, 0.5, 0.12); this.tone('sine', 294, 294, t + 0.02, 0.48, 0.07);
        break;
      case 'convert': // a rising chord of three voices and a soft bell
        for (const [f, d] of [[262, 0], [330, 0.12], [392, 0.24]]) this.tone('sine', f, f, t + d, 0.7, 0.1);
        this.tone('triangle', 1046, 1040, t + 0.36, 0.6, 0.06);
        break;
      case 'trade': // coins counted onto a table
        for (let q = 0; q < 4; q++) { this.tone('triangle', 1900 + q * 120, 1500, t + q * 0.06, 0.05, 0.06); this.hiss(t + q * 0.06, 0.03, 0.04, 'highpass', 5000, 5000); }
        break;
      case 'selectDeer':
        this.hiss(t, 0.12, 0.08, 'bandpass', 2200, 1400, 2);
        this.tone('sine', 880, 700, t + 0.04, 0.1, 0.05);
        break;
      case 'selectFood':
        this.tone('triangle', 330, 260, t, 0.1, 0.18);
        this.hiss(t, 0.07, 0.07, 'lowpass', 1200, 500);
        break;
      case 'bleat': { // a wobbling nasal note
        const c = this.ctx, o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain(), f = c.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(440, t + 0.42);
        lfo.frequency.value = 16; lg.gain.value = 26; lfo.connect(lg); lg.connect(o.frequency);
        f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 2.5;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 * this.k, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        o.connect(f); f.connect(g); g.connect(this.master);
        o.start(t); lfo.start(t); o.stop(t + 0.47); lfo.stop(t + 0.47);
        break;
      }
      case 'grunt':
        this.tone('sawtooth', 120, 70, t, 0.22, 0.12);
        this.hiss(t, 0.2, 0.1, 'lowpass', 700, 260, 1.5);
        break;
      case 'move': // two quick, rising wooden notes
        this.tone('triangle', 440, 440, t, 0.07, 0.2);
        this.tone('triangle', 660, 660, t + 0.06, 0.09, 0.18);
        break;
      case 'stop':
        this.tone('triangle', 520, 300, t, 0.12, 0.2);
        break;
      case 'hunt':
        this.hiss(t, 0.14, 0.12, 'bandpass', 900, 2400, 1.5);
        this.tone('triangle', 494, 494, t + 0.05, 0.1, 0.16);
        break;
      case 'gatherWood':
        this.tone('triangle', 260, 170, t, 0.09, 0.3);
        this.tone('triangle', 420, 420, t + 0.07, 0.1, 0.14);
        break;
      case 'gatherRock':
        this.hiss(t, 0.06, 0.18, 'bandpass', 3600, 3000, 4);
        this.tone('triangle', 520, 520, t + 0.06, 0.1, 0.14);
        break;
      case 'gatherFood':
        this.hiss(t, 0.12, 0.07, 'highpass', 2500, 4000, 1);
        this.tone('triangle', 440, 440, t + 0.05, 0.1, 0.15);
        break;
      case 'gatherWater':
        this.tone('sine', 300, 720, t, 0.14, 0.15);
        this.tone('triangle', 494, 494, t + 0.08, 0.1, 0.12);
        break;
      case 'chop': // an axe biting into wood
        this.tone('triangle', 210, 95, t, 0.09, 0.32);
        this.hiss(t, 0.06, 0.2, 'bandpass', 1500, 700, 2.2);
        break;
      case 'mine': // a pick on stone
        this.tone('square', 1350, 1150, t, 0.05, 0.05);
        this.hiss(t, 0.07, 0.22, 'bandpass', 4200, 3200, 5);
        break;
      case 'mineGold':
        this.tone('sine', 1760, 1700, t, 0.18, 0.07);
        this.hiss(t, 0.06, 0.2, 'bandpass', 4600, 3600, 5);
        break;
      case 'forage':
        this.hiss(t, 0.16, 0.08, 'highpass', 3000, 5000, 0.8);
        break;
      case 'butcher':
        this.hiss(t, 0.07, 0.12, 'bandpass', 1100, 600, 1.5);
        this.tone('sine', 160, 110, t, 0.06, 0.12);
        break;
      case 'throw':
        this.hiss(t, 0.18, 0.13, 'bandpass', 600, 2600, 2);
        break;
      case 'hit':
        this.tone('triangle', 180, 90, t, 0.07, 0.24);
        this.hiss(t, 0.05, 0.12, 'lowpass', 1500, 400);
        break;
      case 'gore':
        this.tone('sawtooth', 150, 80, t, 0.14, 0.1);
        this.hiss(t, 0.08, 0.16, 'lowpass', 1600, 400);
        break;
      case 'thud':
        this.tone('sine', 120, 55, t, 0.22, 0.32);
        this.hiss(t, 0.14, 0.12, 'lowpass', 600, 150);
        break;
      case 'die':
        this.tone('triangle', 330, 196, t, 0.35, 0.16);
        this.tone('triangle', 262, 147, t + 0.12, 0.45, 0.12);
        break;
      case 'drop': // goods set down at the Town Hall
        this.tone('triangle', 180, 120, t, 0.08, 0.22);
        this.tone('sine', 988, 988, t + 0.05, 0.16, 0.06);
        this.tone('sine', 1319, 1319, t + 0.1, 0.2, 0.05);
        break;
      case 'delete':
        this.tone('sawtooth', 220, 80, t, 0.3, 0.08);
        this.hiss(t, 0.3, 0.14, 'lowpass', 1800, 200);
        break;
      case 'tap': // a small wooden knock
        this.tone('triangle', 520, 190, t, 0.07, 0.35);
        this.hiss(t, 0.03, 0.12, 'bandpass', 2400, 1800, 2);
        break;
      case 'tick':
        this.tone('sine', 1250, 1100, t, 0.05, 0.12);
        break;
      case 'select':
        this.tone('sine', 660, 660, t, 0.22, 0.16);
        this.tone('sine', 990, 990, t + 0.04, 0.22, 0.09);
        break;
      case 'selectWood':
        this.tone('triangle', 300, 220, t, 0.12, 0.26);
        this.hiss(t, 0.09, 0.08, 'lowpass', 1600, 700);
        break;
      case 'selectRock':
        this.tone('square', 180, 150, t, 0.06, 0.05);
        this.hiss(t, 0.08, 0.16, 'bandpass', 3200, 2600, 3);
        break;
      case 'selectWater':
        this.tone('sine', 380, 760, t, 0.16, 0.14);
        this.tone('sine', 520, 900, t + 0.07, 0.12, 0.08);
        break;
      case 'selectBuilding': // a low bell
        this.tone('sine', 196, 196, t, 0.9, 0.22);
        this.tone('sine', 392, 392, t, 0.6, 0.1);
        this.tone('sine', 588, 588, t, 0.4, 0.05);
        break;
      case 'deselect':
        this.tone('sine', 520, 330, t, 0.11, 0.12);
        break;
      case 'jump':
        this.hiss(t, 0.22, 0.12, 'bandpass', 500, 2600, 1.4);
        break;
      case 'open':
        this.tone('triangle', 330, 330, t, 0.08, 0.25);
        this.tone('triangle', 495, 495, t + 0.06, 0.1, 0.22);
        break;
      case 'step':
        this.tone('sine', 523, 523, t, 0.18, 0.14);
        this.tone('sine', 784, 784, t + 0.09, 0.3, 0.14);
        break;
      case 'start':
        [392, 523, 659, 784].forEach((f, k) => this.tone('triangle', f, f, t + k * 0.11, 0.5, 0.15));
        break;
      case 'place': // picking a building to place: a light wooden knock
        this.tone('triangle', 300, 240, t, 0.07, 0.22);
        this.tone('triangle', 450, 450, t + 0.06, 0.08, 0.12);
        break;
      case 'build': // a foundation laid: two hammer taps
        for (let q = 0; q < 2; q++) { this.tone('triangle', 240, 120, t + q * 0.13, 0.07, 0.28); this.hiss(t + q * 0.13, 0.05, 0.14, 'bandpass', 2400, 1400, 3); }
        break;
      case 'buildCmd': // villagers sent to build: one tap and a rising note
        this.tone('triangle', 240, 120, t, 0.07, 0.26);
        this.hiss(t, 0.05, 0.12, 'bandpass', 2400, 1400, 3);
        this.tone('sine', 523, 659, t + 0.08, 0.14, 0.1);
        break;
      case 'built': // a building finished: a short horn call
        [392, 523, 659].forEach((f, k) => this.tone('sawtooth', f, f, t + k * 0.12, k === 2 ? 0.45 : 0.16, 0.06));
        [392, 523, 659].forEach((f, k) => this.tone('triangle', f, f, t + k * 0.12, k === 2 ? 0.5 : 0.18, 0.12));
        break;
      case 'ready': // a villager trained
        this.tone('triangle', 523, 523, t, 0.12, 0.16);
        this.tone('triangle', 784, 784, t + 0.1, 0.22, 0.15);
        break;
      case 'queue':
        this.tone('sine', 700, 880, t, 0.09, 0.14);
        this.hiss(t, 0.04, 0.05, 'bandpass', 2600, 2600, 3);
        break;
      case 'cancel':
        this.tone('sine', 620, 420, t, 0.12, 0.13);
        break;
      case 'denied': // can't do that: two low buzzes
        this.tone('square', 196, 180, t, 0.09, 0.07);
        this.tone('square', 165, 150, t + 0.11, 0.12, 0.07);
        break;
      case 'housing': // a warning bell
        this.tone('sine', 880, 860, t, 0.5, 0.12);
        this.tone('sine', 1320, 1300, t, 0.35, 0.05);
        this.tone('sine', 880, 860, t + 0.32, 0.5, 0.1);
        break;
      case 'rally': // a flag planted
        this.hiss(t, 0.12, 0.1, 'bandpass', 900, 1800, 1.5);
        this.tone('triangle', 330, 494, t + 0.04, 0.16, 0.14);
        break;
      case 'reseed': // seed scattered on soil
        for (let q = 0; q < 4; q++) this.hiss(t + q * 0.05, 0.06, 0.07, 'highpass', 3500, 4500, 0.8);
        this.tone('sine', 440, 550, t + 0.05, 0.14, 0.06);
        break;
      case 'selectSoldier': // a short, firm call and the clink of gear
        this.tone('triangle', 294, 294, t, 0.1, 0.17);
        this.tone('triangle', 392, 392, t + 0.08, 0.14, 0.15);
        this.hiss(t + 0.02, 0.06, 0.06, 'bandpass', 5200, 4400, 6);
        break;
      case 'attackCmd': // a low two-note horn call
        this.tone('sawtooth', 196, 196, t, 0.12, 0.08);
        this.tone('sawtooth', 262, 262, t + 0.1, 0.16, 0.08);
        this.tone('triangle', 262, 262, t + 0.1, 0.16, 0.12);
        break;
      case 'sword': // steel on steel
        this.tone('square', 2100, 1900, t, 0.06, 0.04);
        this.tone('sine', 3300, 3150, t, 0.22, 0.05);
        this.hiss(t, 0.08, 0.16, 'bandpass', 5200, 3600, 5);
        break;
      case 'spear': // a thrust: wood knocks, a short swish
        this.hiss(t, 0.09, 0.1, 'bandpass', 900, 2400, 1.8);
        this.tone('triangle', 230, 140, t + 0.06, 0.07, 0.2);
        break;
      case 'hitWood': // striking a building
        this.tone('triangle', 150, 80, t, 0.11, 0.3);
        this.hiss(t, 0.08, 0.14, 'bandpass', 800, 400, 1.6);
        break;
      case 'bow': // a string twang
        this.tone('triangle', 330, 196, t, 0.16, 0.18);
        this.hiss(t + 0.01, 0.12, 0.07, 'bandpass', 2600, 1200, 2);
        break;
      case 'arrowHit':
        this.hiss(t, 0.05, 0.14, 'bandpass', 1800, 900, 2);
        this.tone('triangle', 240, 150, t, 0.05, 0.12);
        break;
      case 'arrowMiss': // into the turf
        this.hiss(t, 0.06, 0.07, 'lowpass', 1400, 500, 1);
        break;
      case 'alarm': { // a warning horn: two long notes
        for (const [d, f] of [[0, 233], [0.34, 233]]) {
          this.tone('sawtooth', f, f * 0.98, t + d, 0.3, 0.08);
          this.tone('triangle', f * 2, f * 2, t + d, 0.3, 0.06);
        }
        break;
      }
      case 'collapse': // timbers falling and a dull rumble
        this.hiss(t, 0.9, 0.22, 'lowpass', 900, 160, 1);
        for (let q = 0; q < 5; q++) this.tone('triangle', 140 - q * 14, 60, t + q * 0.11, 0.16, 0.2);
        break;
      case 'garrison': // a door shuts
        this.tone('triangle', 180, 110, t, 0.08, 0.26);
        this.hiss(t, 0.05, 0.1, 'lowpass', 1200, 400);
        this.tone('square', 900, 900, t + 0.09, 0.03, 0.04);
        break;
      case 'ungarrison': // a door opens and feet hurry out
        this.tone('triangle', 330, 520, t, 0.12, 0.12);
        for (let q = 0; q < 4; q++) this.hiss(t + 0.1 + q * 0.06, 0.04, 0.07, 'bandpass', 700, 500, 2);
        break;
      case 'readySoldier': // a soldier is ready: a short fanfare
        this.tone('triangle', 392, 392, t, 0.1, 0.16);
        this.tone('triangle', 523, 523, t + 0.09, 0.1, 0.16);
        this.tone('triangle', 659, 659, t + 0.18, 0.22, 0.15);
        break;
      case 'dieSoldier':
        this.tone('sawtooth', 220, 110, t, 0.3, 0.08);
        this.hiss(t + 0.05, 0.2, 0.1, 'lowpass', 900, 200);
        this.tone('square', 1400, 1200, t + 0.12, 0.04, 0.03);
        break;
      case 'selectShip': // a ship's bell and the slap of water on the hull
        this.tone('sine', 880, 870, t, 0.5, 0.09);
        this.tone('sine', 1320, 1310, t, 0.35, 0.04);
        this.hiss(t + 0.05, 0.25, 0.06, 'lowpass', 700, 300, 1);
        break;
      case 'readyShip': // launched: a bell rung twice over a splash
        this.tone('sine', 784, 780, t, 0.3, 0.1);
        this.tone('sine', 784, 780, t + 0.22, 0.4, 0.1);
        this.hiss(t, 0.35, 0.1, 'lowpass', 1600, 300, 1);
        break;
      case 'sink': // timbers crack, then the water closes over
        this.tone('sawtooth', 160, 70, t, 0.35, 0.08);
        this.hiss(t + 0.05, 0.9, 0.16, 'lowpass', 1200, 150, 1);
        for (let q = 0; q < 4; q++) this.tone('sine', 420 - q * 60, 180, t + 0.3 + q * 0.14, 0.12, 0.06);
        break;
      case 'board': // feet on a gangplank
        for (let q = 0; q < 3; q++) this.tone('triangle', 200 - q * 15, 140, t + q * 0.08, 0.05, 0.14);
        this.hiss(t, 0.2, 0.05, 'bandpass', 700, 500, 2);
        break;
      case 'unload': // a splash and feet on the shore
        this.hiss(t, 0.25, 0.1, 'lowpass', 1400, 300, 1);
        for (let q = 0; q < 4; q++) this.hiss(t + 0.15 + q * 0.06, 0.04, 0.07, 'bandpass', 700, 500, 2);
        break;
      case 'selectSiege': // timbers creak and an axle groans
        this.tone('sawtooth', 110, 90, t, 0.22, 0.05);
        this.hiss(t, 0.18, 0.07, 'bandpass', 600, 400, 1.5);
        this.tone('square', 220, 200, t + 0.12, 0.06, 0.03);
        break;
      case 'fanfare': { // a new age: a rising brass call over a drum roll
        const notes = [[392, 0, 0.16], [392, 0.16, 0.1], [523, 0.28, 0.18], [659, 0.48, 0.18], [784, 0.7, 0.55]];
        for (const [f, d, len] of notes) { this.tone('sawtooth', f, f, t + d, len, 0.07); this.tone('triangle', f * 2, f * 2, t + d, len, 0.05); this.tone('triangle', f / 2, f / 2, t + d, len, 0.06); }
        for (let q = 0; q < 10; q++) this.hiss(t + q * 0.07, 0.06, 0.06 + q * 0.004, 'bandpass', 220, 160, 1.4);
        this.tone('sine', 98, 82, t + 0.7, 0.6, 0.16);
        break;
      }
      case 'rivalFallen': // a rival house falls: a low horn falling away over a rumble
        this.tone('sawtooth', 220, 147, t, 0.7, 0.07);
        this.tone('triangle', 330, 220, t, 0.7, 0.06);
        this.hiss(t + 0.1, 0.8, 0.1, 'lowpass', 500, 120);
        this.tone('sine', 73, 55, t + 0.15, 0.8, 0.16);
        break;
      case 'wonder': { // your Wonder stands: bells over a held chord
        for (const [f, d] of [[523, 0], [659, 0.18], [784, 0.36], [1047, 0.54]]) { this.tone('sine', f, f, t + d, 0.9, 0.08); this.tone('triangle', f * 2, f * 2, t + d, 0.25, 0.03); }
        for (const f of [262, 330, 392]) this.tone('triangle', f, f, t + 0.5, 1.2, 0.05);
        break;
      }
      case 'victory': { // a long rising brass call, drums, and a held major chord
        const notes = [[392, 0, 0.18], [523, 0.2, 0.18], [659, 0.4, 0.18], [784, 0.6, 0.3], [659, 0.92, 0.14], [784, 1.08, 0.9]];
        for (const [f, d, len] of notes) { this.tone('sawtooth', f, f, t + d, len, 0.07); this.tone('triangle', f / 2, f / 2, t + d, len, 0.06); }
        for (const f of [392, 494, 587]) this.tone('triangle', f, f, t + 1.08, 1.1, 0.045);
        for (let q = 0; q < 14; q++) this.hiss(t + q * 0.075, 0.06, 0.06 + q * 0.003, 'bandpass', 220, 160, 1.4);
        this.tone('sine', 98, 82, t + 1.08, 0.9, 0.16);
        break;
      }
      case 'defeat': { // a slow falling call in a minor key, and a last drum beat
        for (const [f, d, len] of [[440, 0, 0.45], [392, 0.45, 0.45], [349, 0.9, 0.45], [294, 1.35, 1.1]]) { this.tone('triangle', f, f, t + d, len, 0.08); this.tone('sawtooth', f / 2, f / 2, t + d, len, 0.035); }
        this.tone('sine', 82, 55, t + 1.35, 1.0, 0.18);
        this.hiss(t + 1.35, 0.6, 0.08, 'lowpass', 400, 100);
        break;
      }
      case 'rivalAge': // a far-off horn: a rival moved on
        this.tone('triangle', 294, 294, t, 0.22, 0.08);
        this.tone('triangle', 440, 440, t + 0.2, 0.4, 0.07);
        break;
      case 'researched': // a short bright chime
        this.tone('triangle', 659, 659, t, 0.1, 0.12);
        this.tone('triangle', 880, 880, t + 0.08, 0.1, 0.11);
        this.tone('sine', 1319, 1319, t + 0.16, 0.3, 0.07);
        break;
      case 'siegeFire': // a creaking arm and a whump
        this.tone('sawtooth', 120, 70, t, 0.18, 0.08);
        this.hiss(t, 0.18, 0.12, 'lowpass', 700, 200);
        this.hiss(t + 0.05, 0.25, 0.08, 'bandpass', 500, 300, 0.8);
        break;
      /* ---- Ninja Survival ---- */
      case 'swish': // a sword cutting the air
        this.hiss(t, 0.13, 0.14, 'bandpass', 1400, 4200, 2.2);
        break;
      case 'horn': // a low war horn: a wave is coming
        this.tone('sawtooth', 147, 147, t, 0.9, 0.07); this.tone('sawtooth', 220, 220, t + 0.02, 0.85, 0.04);
        this.hiss(t, 0.9, 0.03, 'lowpass', 500, 300);
        break;
      case 'rumble': // the ground shakes
        this.tone('sine', 55, 32, t, 0.9, 0.3); this.hiss(t, 0.9, 0.22, 'lowpass', 320, 90);
        break;
      case 'chime': // a shrine's bell
        for (let q = 0; q < 3; q++) this.tone('sine', [1320, 1760, 2640][q], [1320, 1760, 2640][q], t + q * 0.09, 0.9, 0.05);
        break;
      case 'scroll': // a scroll unrolls: paper, then a bright rising call
        this.hiss(t, 0.3, 0.08, 'bandpass', 2600, 1200, 1.2);
        for (let q = 0; q < 4; q++) this.tone('triangle', [523, 659, 784, 1047][q], [523, 659, 784, 1047][q], t + 0.2 + q * 0.1, 0.5, 0.07);
        break;
      case 'poof': // a puff of smoke
        this.hiss(t, 0.28, 0.2, 'lowpass', 2400, 400); this.tone('sine', 420, 160, t, 0.12, 0.08);
        break;
      case 'fireball': // a roaring ball of fire
        this.hiss(t, 0.45, 0.22, 'bandpass', 600, 1600, 0.8); this.tone('sawtooth', 110, 70, t, 0.4, 0.06);
        break;
      case 'orbCharge': // the Fox Orb: air rushing in towards the fox's jaws
        for (let q = 0; q < 9; q++) { this.hiss(t + q * 0.07, 0.11, 0.03 + q * 0.025, 'bandpass', 5000 - q * 500, 4000 - q * 420, 1.5); this.tone('sine', 900 - q * 80, 820 - q * 80, t + q * 0.07, 0.1, 0.015 + q * 0.01); }
        break;
      case 'orbBoom': // the Fox Orb lands: a huge, long blast
        this.tone('sine', 52, 18, t, 2.2, 0.65); this.tone('square', 85, 28, t, 0.5, 0.12);
        this.hiss(t, 2.2, 0.5, 'lowpass', 5000, 50); this.hiss(t + 0.05, 0.4, 0.25, 'highpass', 2000, 400);
        break;
      case 'explode': // a burst
        this.tone('sine', 90, 30, t, 0.6, 0.32); this.hiss(t, 0.55, 0.3, 'lowpass', 2600, 200);
        break;
      case 'mist': // a soft, dreamy shimmer
        for (let q = 0; q < 5; q++) this.tone('sine', 880 * [1, 1.25, 1.5, 1.875, 2][q], 880 * [1, 1.25, 1.5, 1.875, 2][q], t + q * 0.07, 0.6, 0.035);
        this.hiss(t, 0.8, 0.05, 'highpass', 3000, 5000);
        break;
      case 'colossus': // a deep choir of light
        for (const f of [110, 165, 220, 277]) this.tone('triangle', f, f * 1.01, t, 1.4, 0.07);
        this.hiss(t, 1.2, 0.06, 'bandpass', 1800, 900, 1.5);
        break;
      case 'dash': // a quick blur
        this.hiss(t, 0.18, 0.18, 'bandpass', 3000, 800, 1.5); this.tone('sine', 900, 300, t, 0.12, 0.05);
        break;
      case 'whirl': // spinning steel
        for (let q = 0; q < 6; q++) this.hiss(t + q * 0.13, 0.12, 0.1, 'bandpass', 1800, 3600, 2);
        break;
      case 'thunder': // a crack of lightning
        this.hiss(t, 0.08, 0.35, 'highpass', 2500, 2500); this.tone('square', 70, 40, t + 0.03, 0.45, 0.12); this.hiss(t + 0.05, 0.6, 0.2, 'lowpass', 900, 120);
        break;
      case 'wind': // a gust
        this.hiss(t, 0.6, 0.16, 'bandpass', 500, 1500, 1.2);
        break;
      case 'water': // a rushing wave
        this.hiss(t, 0.9, 0.22, 'bandpass', 700, 300, 0.7); this.hiss(t + 0.1, 0.7, 0.1, 'highpass', 3000, 2000);
        break;
      case 'meteorCall': // a rising whistle from the sky
        this.tone('sine', 300, 1200, t, 0.9, 0.05); this.hiss(t, 0.9, 0.08, 'bandpass', 800, 3000, 2);
        break;
      case 'ice': // cracking ice
        for (let q = 0; q < 5; q++) this.tone('square', 2400 + q * 300, 1800, t + q * 0.04, 0.05, 0.03);
        this.hiss(t, 0.3, 0.12, 'highpass', 4000, 6000);
        break;
      case 'mud': // a deep bubbling
        for (let q = 0; q < 4; q++) this.tone('sine', 120 + q * 30, 60, t + q * 0.09, 0.12, 0.12);
        break;
      case 'shadow': // a dark hum
        this.tone('sawtooth', 70, 60, t, 0.6, 0.08); this.tone('sine', 140, 120, t, 0.6, 0.06);
        break;
      case 'seal': // hands together: a short chime
        this.tone('sine', 1320, 1320, t, 0.3, 0.06); this.tone('sine', 1980, 1980, t + 0.05, 0.25, 0.04);
        break;
      case 'stone': // stone bursting from the ground
        this.tone('sine', 80, 50, t, 0.4, 0.25); for (let q = 0; q < 5; q++) this.hiss(t + q * 0.04, 0.06, 0.08, 'bandpass', 1800, 900, 3);
        break;
      case 'dome': // a warm, bright hum
        for (const f of [392, 494, 587]) this.tone('sine', f, f, t, 1.0, 0.05);
        break;
      case 'heal': // a rising, gentle chime
        for (let q = 0; q < 4; q++) this.tone('sine', 660 * Math.pow(1.26, q), 660 * Math.pow(1.26, q), t + q * 0.08, 0.4, 0.05);
        break;
      case 'hawk': // a hawk's cry
        this.tone('sawtooth', 2400, 1500, t, 0.35, 0.035); this.tone('sine', 2600, 1700, t, 0.35, 0.04);
        break;
      case 'cutin': // the close-up: a rushing rise and a heavy hit
        this.hiss(t, 0.3, 0.07, 'bandpass', 700, 5200, 2);
        this.tone('sawtooth', 160, 60, t + 0.26, 0.4, 0.07); this.tone('sine', 110, 38, t + 0.26, 0.6, 0.2);
        this.hiss(t + 0.26, 0.35, 0.06, 'lowpass', 2400, 300, 1);
        break;
      case 'mind': // a shimmering rise: Mind Lift
        this.tone('sine', 300, 900, t, 0.7, 0.06); this.tone('triangle', 450, 1350, t + 0.04, 0.65, 0.03);
        this.hiss(t, 0.7, 0.05, 'bandpass', 1200, 3200, 3);
        break;
      case 'pound': // a great wooden hand lands
        this.tone('sine', 70, 40, t, 0.3, 0.26); this.hiss(t, 0.18, 0.14, 'lowpass', 900, 200);
        break;
      case 'siegeHit': // stone on stone and splinters
        this.tone('sine', 90, 45, t, 0.35, 0.2);
        this.hiss(t, 0.3, 0.18, 'lowpass', 1600, 300);
        for (let q = 0; q < 4; q++) this.hiss(t + 0.05 + q * 0.05, 0.05, 0.06, 'bandpass', 2400, 1400, 3);
        break;
      case 'siegeThud': // a stone lands on the ground
        this.tone('sine', 80, 50, t, 0.25, 0.14);
        this.hiss(t, 0.22, 0.1, 'lowpass', 900, 200);
        break;
      case 'ram': // a heavy log against a door
        this.tone('sine', 70, 48, t, 0.3, 0.22);
        this.hiss(t, 0.18, 0.12, 'lowpass', 600, 150);
        this.tone('square', 140, 90, t, 0.08, 0.05);
        break;
      case 'pack': // ropes and timber being moved
        for (let q = 0; q < 3; q++) { this.tone('sawtooth', 180 - q * 20, 130 - q * 15, t + q * 0.12, 0.1, 0.04); this.hiss(t + q * 0.12, 0.08, 0.05, 'bandpass', 900, 600, 2); }
        break;
      case 'gateLock': // a bar dropping into place
        this.tone('square', 220, 150, t, 0.06, 0.08);
        this.tone('sine', 110, 80, t + 0.05, 0.25, 0.14);
        this.hiss(t, 0.06, 0.08, 'bandpass', 2500, 1800, 3);
        break;
      case 'gateOpen': // hinges creak
        this.tone('sawtooth', 300, 420, t, 0.25, 0.04);
        this.tone('sine', 120, 90, t + 0.2, 0.2, 0.08);
        break;
      case 'wallPiece': // a piece of wall is ready
        this.hiss(t, 0.08, 0.06, 'bandpass', 900, 700, 2);
        this.tone('sine', 160, 140, t, 0.08, 0.06);
        break;
      default:
        this.tone('square', 160, 120, t, 0.12, 0.05);
    }
  },
};

/* ================================== SAVE ================================== */
/** Local storage that never throws. If the browser blocks storage (some private windows do), things are
    kept in memory for as long as the page is open, and the game says so. A write that does not fit is reported. */
const Store = {
  mem: {}, kept: new Set(), state: 'unknown', // 'ok', or 'blocked' when this browser will not keep anything
  probe() {
    try { localStorage.setItem('stonehold.probe', '1'); localStorage.removeItem('stonehold.probe'); this.state = 'ok'; } catch (err) { this.state = 'blocked'; }
    return this.state;
  },
  get(k, d) {
    if (k in this.mem) return this.mem[k];
    try {
      const v = localStorage.getItem(`stonehold.${k}`);
      if (v != null) { this.kept.add(k); return (this.mem[k] = JSON.parse(v)); }
    } catch (err) { /* storage unavailable, or a damaged entry */ }
    return d;
  },
  /** Returns 'ok' when it was stored, 'full' when there was no room, 'blocked' when the browser keeps nothing. */
  set(k, v) {
    this.mem[k] = v;
    try { localStorage.setItem(`stonehold.${k}`, JSON.stringify(v)); this.kept.add(k); return 'ok'; } catch (err) {
      this.kept.delete(k);
      const full = err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err.code === 22 || err.code === 1014);
      if (!full) this.state = 'blocked';
      return full && this.state !== 'blocked' ? 'full' : 'blocked';
    }
  },
  del(k) { delete this.mem[k]; this.kept.delete(k); try { localStorage.removeItem(`stonehold.${k}`); } catch (err) { /* storage unavailable */ } },
  /** True if this entry is really stored, not only held in memory. */
  persisted(k) { return this.kept.has(k); },
};

/** The map is rebuilt from its seed, so a save only needs the setup and what changed:
    resources that were used up, and every unit with what it was doing. */
const Save = {
  data() {
    const w = Game.world;
    // a Ninja Survival game is never saved, so it can never replace your kingdom's save
    if (!w || !Game.inGame || w.ninja) return null;
    const units = w.units.filter((u) => !u.gone && u.state !== 'corpse' && !(u.dead && !u.animal));
    const index = new Map(units.map((u, n) => [u.id, n]));
    const res = [];
    for (let id = 0; id < w.staticCount; id++) {
      const e = w.entities[id];
      if (e.kind === KIND.BUILDING || (e.amount === e.maxAmount && !e.dead && !e.felled)) continue;
      res.push([id, e.amount, (e.felled ? 1 : 0) | (e.dead ? 2 : 0), e.stumpT | 0]);
    }
    const built = w.buildings.filter((b) => b.id >= w.staticCount && !b.dead);
    const bindex = new Map(built.map((b, n) => [b.id, n]));
    const ref = (id) => (id < 0 ? null : id < w.staticCount ? { s: id } : index.has(id) ? { u: index.get(id) } : bindex.has(id) ? { b: bindex.get(id) } : null);
    const order = (u) => {
      const o = u.order;
      if (!o) return null;
      if (o.type === 'move') return { m: [+o.x.toFixed(2), +o.y.toFixed(2)] };
      if (o.type === 'gather' || o.type === 'hunt' || o.type === 'farm') { const r = ref(o.target); return r ? Object.assign({ t: o.type }, r) : null; }
      if (o.type === 'build') { const r = ref(o.target); return r ? Object.assign({ t: 'build', rs: o.resume ? { t: o.resume.type, r: ref(o.resume.target) } : null }, r) : null; }
      if (o.type === 'drop') return { t: 'drop', r: o.resume ? ref(o.resume.target) : null };
      if (o.type === 'board') { const r = ref(o.target); return r ? Object.assign({ t: 'board' }, r) : null; }
      if (o.type === 'unload') return { t: 'unload', p: o.tx == null ? null : [+o.tx.toFixed(2), +o.ty.toFixed(2)] };
      if (o.type === 'attack' || o.type === 'garrison' || o.type === 'heal' || o.type === 'convert') { const r = ref(o.target); return r ? Object.assign({ t: o.type, ...(o.type === 'convert' ? { ct: +o.t.toFixed(2), cn: +(o.need || 0).toFixed(2) } : {}) }, r) : null; }
      if (o.type === 'repair') { const r = ref(o.target); return r ? Object.assign({ t: 'repair', rs: o.resume ? { t: o.resume.type, r: ref(o.resume.target) } : null }, r) : null; }
      if (o.type === 'amove') return { t: 'amove', p: [+o.x.toFixed(2), +o.y.toFixed(2)] };
      if (o.type === 'patrol') return { t: 'patrol', a: [+o.ax.toFixed(2), +o.ay.toFixed(2)], b: [+o.bx.toFixed(2), +o.by.toFixed(2)], leg: o.leg };
      return null;
    };
    const bstate = (b) => {
      const o = { hp: Math.round(b.hp), q: b.queue.slice(), tt: +b.trainT.toFixed(2), r: b.rally ? { x: +b.rally.x.toFixed(2), y: +b.rally.y.toFixed(2), t: ref(b.rally.target) } : null };
      if (b.type === 'farm') Object.assign(o, { a: b.amount, g: +b.grow.toFixed(3), ba: b.batch, dry: b.dry ? 1 : 0, sp: 0 });
      if (b.seen) o.sn = b.seen;
      if (b.debt) o.db = b.debt;
      if (b.locked) o.lk = 1;
      if (b.wonderT !== undefined) o.wt = b.wonderT;
      return o;
    };
    return {
      v: CONFIG.saveVersion, savedAt: Date.now(), setup: w.setup, tick: w.tick, speedIdx: Game.speedIdx,
      cam: { x: Camera.x, y: Camera.y, zoom: Camera.zoom },
      players: w.players.map((p) => ({
        res: Object.assign({}, p.res), age: p.age, ar: p.autoReseed ? 1 : 0, k: p.kills | 0, ls: p.losses | 0, lb: p.lostBuildings | 0,
        am: p.armies.map((list) => list.filter((id) => index.has(id)).map((id) => index.get(id))),
        // research done, the soldiers promoted, and what all that adds up to
        dn: Object.keys(p.done), pr: Object.assign({}, p.promoted), md: JSON.parse(JSON.stringify(p.mods)),
        // out of the game, and the numbers for the end screen
        df: p.defeated ? 1 : 0, da: p.defeatedAt, sx: JSON.parse(JSON.stringify(p.stats)),
        pc: p.prices ? Object.assign({}, p.prices) : undefined,
      })),
      // the rival stewards' plans, the economy graph so far, and how the game ended (if it has)
      ai: AI.pack(w, ref), hist: w.hist, over: w.over,
      // what each player has explored, and the enemy buildings remembered in the fog
      fog: Fog.w === w ? Fog.exp.map((a) => Fog.pack(a)) : null,
      ghosts: w.ghosts.map((g) => ({ t: g.type, o: g.owner, i: g.i, j: g.j, sn: g.seen, p: +g.progress.toFixed(3), hp: Math.round(g.hp) })),
      res,
      // the buildings the map started with (Town Halls), then the ones put up since
      start: w.buildings.filter((b) => b.id < w.staticCount).map((b) => (b.dead ? { dead: 1 } : bstate(b))),
      built: built.map((b) => Object.assign({ t: b.type, o: b.owner, i: b.i, j: b.j, p: +b.progress.toFixed(4) }, bstate(b))),
      units: units.map((u) => ({
        t: u.type, o: u.owner, x: +u.x.toFixed(3), y: +u.y.toFixed(3), d: u.dir, hp: +u.hp.toFixed(2), s: u.sex, l: u.look, v: u.variant,
        c: u.carry, cr: u.carryRes, j: u.job, cc: u.carcass ? 1 : 0, a: u.amount, h: u.home ? [+u.home.x.toFixed(2), +u.home.y.toFixed(2)] : null,
        st: u.state === 'dying' ? 'dying' : u.state === 'flee' ? 'flee' : '', last: u.last, ord: order(u), sp: u.spot | 0,
        sn: u.stance !== 'aggressive' ? u.stance : undefined, fm: u.formation !== 'line' ? u.formation : undefined, in: u.inside >= 0 ? ref(u.inside) : undefined,
        pk: u.type === 'trebuchet' ? (u.packed ? 1 : 0) : undefined,
        fa: u.type === 'monk' && u.faith !== undefined && u.faith < 1 ? +u.faith.toFixed(3) : undefined,
      })),
    };
  },
  /** The autosave ('save') holds the game in progress; slot1 to slot6 are the games you saved yourself. */
  SLOTS: ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6'],
  slotName(key) { return key === 'save' ? 'Autosave' : `Slot ${key.slice(4)}`; },
  /** Saves the game: 'ok', 'mem' (kept only while the page is open), 'full' (no room), or null (no game to save).
      A slot that did not fit keeps what it held before. */
  write(key = 'save') {
    const d = this.data();
    if (!d) return null;
    const before = key !== 'save' && key in Store.mem ? Store.mem[key] : undefined;
    const r = Store.set(key, d);
    if (r === 'full' && key !== 'save') { if (before === undefined) delete Store.mem[key]; else Store.mem[key] = before; }
    return r === 'ok' ? 'ok' : r === 'full' ? 'full' : 'mem';
  },
  load(key = 'save') {
    const d = Store.get(key, null);
    if (!(d && d.v >= 1 && d.v <= CONFIG.saveVersion && d.setup && Array.isArray(d.players))) return null;
    if (d.v < 7 && !d.setup.faction) d.setup = Object.assign({}, d.setup, { faction: 'river', allFaction: 'river' });
    return d;
  },
  /** A short description of a saved game for the Load screen, without loading it. */
  info(key) {
    const d = this.load(key);
    if (!d) return null;
    const s = d.setup, me = d.players[0] || {};
    let fac = '';
    try { const f = factionsFor(s, d.players.length)[0]; fac = (CONFIG.factions[f] || {}).name || ''; } catch (err) { fac = ''; }
    const age = (CONFIG.ages[(me.age || 1) - 1] || CONFIG.ages[0]).name;
    const map = `${CONFIG.map.sizeNames[s.size] || ''} ${(CONFIG.map.typeNames[s.mapType] || '').toLowerCase()} map`.trim();
    const rivals = `${s.opponents} ${s.opponents === 1 ? 'rival' : 'rivals'}, ${(CONFIG.difficulties[s.difficulty] || '').toLowerCase()}`;
    const result = d.over ? (d.over.win ? 'won' : 'lost') : me.df ? 'lost' : '';
    return { key, name: this.slotName(key), at: d.savedAt || 0, house: fac, age, time: fmtTime((d.tick || 0) / TPS), map, rivals, result, kept: Store.persisted(key) };
  },
  /** Every saved game, newest first. */
  all() { return ['save', ...this.SLOTS].map((k) => this.info(k)).filter(Boolean).sort((a, b) => b.at - a.at); },
  /** A friendly date: "today 14:05", "yesterday 09:12" or "3 Dec 18:40". */
  when(ms) {
    if (!ms) return '';
    const d = new Date(ms), now = new Date(), hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), diff = Math.round((day(now) - day(d)) / 864e5);
    if (diff === 0) return `today ${hm}`;
    if (diff === 1) return `yesterday ${hm}`;
    const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
    return `${d.getDate()} ${mon}${d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : ''} ${hm}`;
  },
  /** Tells you once when saving does not work, and why (shown again after a while if it keeps failing). */
  warnAt: {},
  warn(r) {
    if (r === 'ok' || r == null) return;
    const now = performance.now();
    if (now - (this.warnAt[r] ?? -1e9) < (r === 'full' ? 180000 : 1e9)) return;
    this.warnAt[r] = now;
    UI.msg(r === 'full'
      ? 'Your game could not be saved: the storage for this page is full. Open the menu, tap Save game and delete an old save.'
      : 'This browser is not letting the game save, so your game is kept only while this page stays open.', 7000);
  },
  apply(world, d) {
    world.tick = d.tick | 0;
    d.players.forEach((p, i) => {
      const pl = world.players[i];
      if (!pl) return;
      Object.assign(pl.res, p.res); pl.age = p.age || 1;
      if (p.ar !== undefined) pl.autoReseed = !!p.ar;
      if (p.pc) for (const r in pl.prices) if (typeof p.pc[r] === 'number') pl.prices[r] = clamp(p.pc[r], CONFIG.market.min, CONFIG.market.max);
      if (p.dn) for (const id of p.dn) if (CONFIG.research[id]) pl.done[id] = true;
      if (p.pr) for (const from in p.pr) if (CONFIG.units[from] && CONFIG.units[p.pr[from]]) pl.promoted[from] = p.pr[from];
      if (p.md) {
        // keep the shape of a fresh player's numbers, take the saved values where they are numbers
        const m = pl.mods;
        for (const k in m) {
          if (typeof m[k] === 'number' && typeof p.md[k] === 'number') m[k] = p.md[k];
          else if (k === 'gather' && p.md.gather) for (const r in m.gather) { if (typeof p.md.gather[r] === 'number') m.gather[r] = p.md.gather[r]; }
          else if (k === 'armor' && Array.isArray(p.md.armor)) m.armor = [+p.md.armor[0] || 0, +p.md.armor[1] || 0];
        }
      }
      pl.kills = p.k | 0; pl.losses = p.ls | 0; pl.lostBuildings = p.lb | 0;
      pl.defeated = !!p.df; pl.defeatedAt = typeof p.da === 'number' ? p.da : -1;
      if (p.sx) {
        const s = pl.stats;
        for (const k of ['villagers', 'trained', 'built', 'razed', 'peakPop', 'converted']) if (typeof p.sx[k] === 'number') s[k] = p.sx[k];
        if (p.sx.gathered) for (const r in s.gathered) if (typeof p.sx.gathered[r] === 'number') s.gathered[r] = p.sx.gathered[r];
      }
    });
    const P = world.players.length;
    if (d.hist && Array.isArray(d.hist.t) && ['g', 'v', 'm'].every((k) => Array.isArray(d.hist[k]) && d.hist[k].length === P)) world.hist = d.hist;
    world.over = d.over && typeof d.over === 'object' ? d.over : null;
    if (d.fog) d.fog.forEach((runs, p) => { if (Fog.exp[p]) Fog.unpack(runs, Fog.exp[p]); });
    for (const g of d.ghosts || []) {
      const def = CONFIG.buildings[g.t];
      if (!def) continue;
      const [gw, gh] = def.size, x = g.i + gw / 2, y = g.j + gh / 2, baseH = world.footprintLow(g.i, g.j, gw, gh), p = isoProject(x, y, baseH);
      world.ghosts.push({ ghost: true, kind: KIND.BUILDING, id: -1, type: g.t, owner: g.o, i: g.i, j: g.j, w: gw, h: gh, x, y, sx: p[0], sy: p[1], baseH, depth: x + y, progress: g.p, hp: g.hp, maxHp: def.hp, dead: false, seen: g.sn });
    }
    for (const [id, amount, flags, stumpT] of d.res || []) {
      const e = world.entities[id];
      if (!e || e.kind === KIND.BUILDING || e.kind === KIND.UNIT) continue;
      e.amount = amount;
      if (flags & 1) e.felled = true;
      if (amount <= 0 || flags & 2) {
        world.depleted(e);
        if (e.type === 'tree') { if (flags & 2) { e.dead = true; world.stumps = world.stumps.filter((q) => q !== e); } else e.stumpT = stumpT || 1; }
      }
    }
    // buildings: the starting ones keep their state; the rest are put back up
    const startB = world.buildings.filter((b) => b.id < world.staticCount);
    const builtB = [];
    for (const s of d.built || []) {
      const b = world.addBuilding(s.t, s.i, s.j, s.o, { progress: s.p });
      const N = world.map.N;
      for (let y = b.j; y < b.j + b.h; y++) for (let x = b.i; x < b.i + b.w; x++) Nav.refresh(y * N + x);
      world.setGround(b, s.t === 'farm' && s.p >= 1 ? T.FARM : T.DIRT);
      builtB.push(b);
    }
    (d.start || []).forEach((s, n) => { const b = startB[n]; if (b && s.dead) world.removeBuilding(b); });
    if (!d.units) return;     // a save from before units existed keeps the fresh start
    for (const u of world.units) { u.gone = true; if (!u.animal && u.owner >= 0 && !CONFIG.units[u.type].noPop) world.players[u.owner].pop--; }
    world.units = [];
    Paths.reset();
    const made = d.units.map((s) => {
      const u = world.addUnit(s.t, s.o, s.x, s.y, { dir: s.d | 0, sex: s.s | 0, look: s.l | 0, variant: s.v | 0, carry: s.c | 0, carryRes: s.cr || '', job: s.j || '', last: s.last || null });
      u.hp = s.hp;
      if (s.h) u.home = { x: s.h[0], y: s.h[1] };
      if (s.cc) { u.carcass = true; u.state = 'carcass'; u.anim = 'dead'; u.amount = s.a; u.maxAmount = CONFIG.animals[u.type].food; u.owner = -1; }
      else if (s.st === 'dying' || u.hp <= 0) { u.hp = Math.max(0.01, u.hp); Sim.kill(world, u); }
      return u;
    });
    const resolve = (r) => (!r ? null : r.s !== undefined ? world.entities[r.s] : r.b !== undefined ? builtB[r.b] : made[r.u]);
    const restore = (b, s) => {
      if (!b || b.dead || !s || s.dead) return;
      b.hp = Math.min(b.maxHp, s.hp); b.queue = (s.q || []).filter((t) => CONFIG.units[t] || (CONFIG.research[t] && CONFIG.research[t].at === b.type)); b.trainT = s.tt || 0;
      // research waiting in a queue is marked as under way (each at most once)
      const pl = world.players[b.owner];
      b.queue = b.queue.filter((t) => { if (!CONFIG.research[t]) return true; if (pl.done[t] || pl.researching[t] !== undefined) return false; pl.researching[t] = b.id; return true; });
      if (s.lk && CONFIG.buildings[b.type].gate) b.locked = true;
      if (CONFIG.buildings[b.type].gate) Nav.setGate(b);
      if (s.r) { const t = resolve(s.r.t); b.rally = { x: s.r.x, y: s.r.y, target: t ? t.id : -1 }; }
      if (b.type === 'farm' && s.a !== undefined) { b.amount = s.a; b.grow = s.g || 0; b.batch = s.ba || 0; b.dry = !!s.dry; }
      if (s.sn) b.seen = s.sn;
      if (s.db) b.debt = s.db;
      if (typeof s.wt === 'number' && b.type === 'wonder') b.wonderT = s.wt;
    };
    (d.start || []).forEach((s, n) => restore(startB[n], s));
    (d.built || []).forEach((s, n) => restore(builtB[n], s));
    d.players.forEach((p, i) => { const pl = world.players[i]; if (pl && p.am) pl.armies = p.am.map((list) => list.map((k) => made[k]).filter((u) => u && u.alive).map((u) => u.id)); });
    d.units.forEach((s, n) => {
      const u = made[n];
      if (s.sn && CONFIG.stances.includes(s.sn)) u.stance = s.sn;
      if (s.fm && CONFIG.formations.includes(s.fm)) u.formation = s.fm;
      if (u.type === 'trebuchet' && s.pk !== undefined) u.packed = !!s.pk;
      if (u.type === 'monk') u.faith = typeof s.fa === 'number' ? clamp(s.fa, 0, 1) : 1;
      if (s.in && u.alive) {
        // back inside the building they sheltered in
        const b = resolve(s.in);
        if (b && b.kind === KIND.BUILDING && !b.dead) { u.inside = b.id; u.state = 'inside'; u.order = null; b.garrison.push(u.id); }
        // or back on board their ship
        else if (b && b.kind === KIND.UNIT && b.alive && Ships.isTransport(b) && Ships.room(b) > 0 && !u.naval) { u.inside = b.id; u.state = 'inside'; u.order = null; u.x = u.px = b.x; u.y = u.py = b.y; b.cargo.push(u.id); }
      }
    });
    AI.unpack(world, d.ai, resolve);
    d.units.forEach((s, n) => {
      const u = made[n], o = s.ord;
      if (!o || !u.alive || u.inside >= 0) return;
      if (o.m) Orders.move(world, [u], o.m[0], o.m[1]);
      else if (o.t === 'attack') { const t = resolve(o); if (t && (t.kind === KIND.BUILDING ? !t.dead : t.alive)) Orders.attack(world, [u], t); }
      else if (o.t === 'garrison') { const t = resolve(o); if (t && !t.dead) Orders.garrison(world, [u], t); }
      else if (o.t === 'board') { const t = resolve(o); if (t && t.alive && Ships.isTransport(t)) Orders.board(world, [u], t); }
      else if (o.t === 'unload') { if (u.cargo && u.cargo.length) Orders.unload(world, [u], o.p ? o.p[0] : null, o.p ? o.p[1] : null); }
      else if (o.t === 'heal' || o.t === 'convert') {
        const t = resolve(o);
        if (!t || !t.alive) return;
        if (o.t === 'heal') Orders.heal(world, [u], t);
        else { Orders.convert(world, [u], t); if (u.order) { u.order.t = +o.ct || 0; u.order.need = +o.cn || 0; } }
      }
      else if (o.t === 'repair') {
        const t = resolve(o);
        if (!t || t.dead) return;
        Orders.repair(world, [u], t);
        const rt = o.rs ? resolve(o.rs.r) : null;
        if (rt) u.order.resume = { type: o.rs.t, target: rt.id };
        u.carry = s.c | 0; u.carryRes = s.cr || '';
      } else if (o.t === 'amove') Orders.amove(world, [u], o.p[0], o.p[1]);
      else if (o.t === 'patrol') {
        if (!Orders.patrol(world, [u], o.leg === 1 ? o.b[0] : o.a[0], o.leg === 1 ? o.b[1] : o.a[1]) || !u.order) return;
        Object.assign(u.order, { ax: o.a[0], ay: o.a[1], bx: o.b[0], by: o.b[1], leg: o.leg });
      }
      else if (o.t === 'gather' || o.t === 'hunt') {
        const t = resolve(o);
        if (!t) return;
        if (o.t === 'gather') { Orders.gather(world, [u], t); u.carry = s.c | 0; u.carryRes = s.cr || ''; u.last = s.last || u.last; }
        else Orders.hunt(world, [u], t);
      } else if (o.t === 'drop') {
        const t = resolve(o.r);
        if (t && t.type === 'farm') Build.claimFarm(u, t); else if (t) Orders.gather(world, [u], t);
        u.carry = s.c | 0; u.carryRes = s.cr || '';
        Orders.drop(world, [u]);
      } else if (o.t === 'build') {
        const t = resolve(o);
        if (!t || t.dead) return;
        Orders.build(world, [u], t);
        const rt = o.rs ? resolve(o.rs.r) : null;
        if (rt) u.order.resume = { type: o.rs.t, target: rt.id };
        u.carry = s.c | 0; u.carryRes = s.cr || '';
      } else if (o.t === 'farm') {
        const t = resolve(o);
        if (!t || t.dead) return;
        Build.claimFarm(u, t);
        u.spot = s.sp | 0; u.carry = s.c | 0; u.carryRes = s.cr || '';
      }
    });
  },
};
