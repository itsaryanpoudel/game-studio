'use strict';
/* The sound of a combo art (Sound is made in 08_audio_save.js, so this comes after it). */
(() => {
  // the sound of a combo: a rushing rise into a bright double strike
  const play = Sound.play;
  Sound.play = function (name, vol) {
    if (name !== 'combo') return play.apply(this, arguments);
    if (!this.ready()) return;
    const t = this.ctx.currentTime + 0.005;
    this.k = clamp(vol ?? 1, 0.05, 1); this.pv = 1;
    this.hiss(t, 0.28, 0.08, 'bandpass', 600, 6000, 2);
    for (const [f, d] of [[523, 0], [784, 0.02], [1046, 0.04]]) this.tone('triangle', f, f, t + 0.26 + d, 0.7, 0.06);
    this.tone('sine', 196, 98, t + 0.26, 0.5, 0.16);
    for (const [f, d] of [[659, 0], [988, 0.02], [1318, 0.04]]) this.tone('triangle', f, f, t + 0.44 + d, 0.8, 0.05);
    this.hiss(t + 0.26, 0.4, 0.05, 'highpass', 5000, 3000, 1);
  };
})();
