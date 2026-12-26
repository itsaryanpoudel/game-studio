'use strict';
/* =====================================================================
   Ninja Survival, the drama: the ninja calls out every art by name (a shout bubble over the head
   and the iPad's own voice), the big arts get a close-up across the screen in slow motion, and
   the people of the story speak in boxes with their faces: the old teacher before the first
   wave, the masked stranger before the stone giants. Every name here is this game's own.
   ===================================================================== */

/** What the ninja shouts for each art: written name, how it is read (for the voice), in Latin letters. */
const ART_CALLS = {
  blazingSun: ['炎陽砲', 'えんようほう', "En'yōhō"],
  shadowTwins: ['双影法師', 'そうかげぼうし', 'Sō Kagebōshi'],
  dreamMist: ['夢幻の霧', 'むげんのきり', 'Mugen no Kiri'],
  spiritColossus: ['霊鎧巨神', 'れいがいきょしん', 'Reigai Kyoshin'],
  thousandArm: ['千腕大樹', 'せんわんたいじゅ', 'Senwan Taiju'],
  shadowStep: ['影走り', 'かげばしり', 'Kagebashiri'],
  shurikenFan: ['扇手裏剣', 'おうぎしゅりけん', 'Ōgi Shuriken'],
  bladeStorm: ['刃嵐', 'じんらん', 'Jinran'],
  thunderPalm: ['雷掌', 'らいしょう', 'Raishō'],
  chainLightning: ['連雷', 'れんらい', 'Renrai'],
  galeSphere: ['風玉', 'かぜだま', 'Kazedama'],
  windBlades: ['風の刃', 'かぜのやいば', 'Kaze no Yaiba'],
  waterDragon: ['蛟', 'みずち', 'Mizuchi'],
  fallingStar: ['流星落とし', 'りゅうせいおとし', 'Ryūsei Otoshi'],
  explodingTags: ['爆札', 'ばくさつ', 'Bakusatsu'],
  icePrison: ['氷牢', 'ひょうろう', 'Hyōrō'],
  swampPit: ['泥沼', 'どろぬま', 'Doronuma'],
  shadowBind: ['影縫い', 'かげぬい', 'Kagenui'],
  smokeBomb: ['煙玉', 'けむりだま', 'Kemuridama'],
  substitution: ['身代わり丸太', 'みがわりまるた', 'Migawari Maruta'],
  stoneWall: ['岩屏風', 'いわびょうぶ', 'Iwabyōbu'],
  guardianDome: ['守護結界', 'しゅごけっかい', 'Shugo Kekkai'],
  healingLotus: ['癒し蓮華', 'いやしれんげ', 'Iyashi Renge'],
  scarecrow: ['囮人形', 'おとりにんぎょう', 'Otori Ningyō'],
  summonHawk: ['鷹呼び', 'たかよび', 'Takayobi'],
  mindLift: ['念力', 'ねんりき', 'Nenriki'],
  foxSummon: ['霊狐召喚', 'れいこしょうかん', 'Reiko Shōkan'],
};
/** The arts big enough for a close-up across the screen. */
const BIG_CALLS = new Set(['shadowTwins', 'dreamMist', 'spiritColossus', 'thousandArm', 'waterDragon', 'fallingStar', 'guardianDome', 'mindLift', 'foxSummon']);
const CALL_FONT = '"Hiragino Mincho ProN","Yu Mincho","YuMincho","Noto Serif JP","IPAMincho","IPAGothic",serif';

/** The ninja's voice: the iPad's own speech, in Japanese where the iPad has a Japanese voice. */
const NinjaVoice = {
  on: true, voices: [], unlocked: false, lastT: 0,
  init() {
    this.on = Store.get('ninjaVoice', true) !== false;
    if (!this.can()) return;
    const load = () => { try { this.voices = speechSynthesis.getVoices() || []; } catch (e) { this.voices = []; } };
    load();
    try { speechSynthesis.addEventListener('voiceschanged', load); } catch (e) { speechSynthesis.onvoiceschanged = load; }
  },
  can() { return typeof window !== 'undefined' && !!window.speechSynthesis && typeof SpeechSynthesisUtterance !== 'undefined'; },
  set(on) { this.on = !!on; Store.set('ninjaVoice', this.on); if (!this.on) this.stop(); },
  /** Safari on the iPad only lets a page speak after a tap: say nothing, silently, during one. */
  unlock() {
    if (this.unlocked || !this.can()) return;
    this.unlocked = true;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { /* no voice here */ }
  },
  /** A Japanese voice if there is one; a woman's for a girl, a man's for a boy where the iPad has both. */
  pick(girl) {
    const ja = this.voices.filter((v) => /^ja/i.test(v.lang || ''));
    const F = /kyoko|o-ren|sakura|ayumi|haruka|sayaka|nanami|mizuki|female|女性/i, M = /otoya|hattori|ichiro|keita|\bmale|男性/i;
    const want = girl ? F : M, not = girl ? M : F;
    const match = ja.find((v) => want.test(v.name) && !not.test(v.name));
    if (match) return { voice: match, ja: true, matched: true };
    if (ja.length) return { voice: ja[0], ja: true, matched: false };
    return { voice: null, ja: false, matched: false };
  },
  say(call, girl) {
    if (!this.on || !this.can() || !call) return;
    const { voice, ja, matched } = this.pick(girl);
    const plain = call[2].normalize('NFD').replace(/[\u0300-\u036f']/g, '');
    try {
      const u = new SpeechSynthesisUtterance(ja ? `${call[1]}！` : `${plain}!`);
      if (voice) u.voice = voice;
      u.lang = ja ? 'ja-JP' : (voice && voice.lang) || 'en-US';
      u.rate = 1.12;
      u.pitch = matched ? (girl ? 1.2 : 0.85) : girl ? 1.5 : 0.65;
      u.volume = clamp((Game.settings.vol ?? 70) / 100, 0, 1);
      const S = speechSynthesis;
      if (S.speaking || S.pending) { S.cancel(); setTimeout(() => { try { S.speak(u); } catch (e) { /* gone */ } }, 40); } else S.speak(u);
    } catch (e) { /* this browser cannot speak */ }
  },
  stop() { try { if (this.can()) speechSynthesis.cancel(); } catch (e) { /* nothing to stop */ } },
};

/** The call itself: the shout bubble (drawn over the ninja), the voice, and for the big arts the close-up. */
const NinjaCall = {
  cutUntil: 0, lastCut: -1e9,
  /** An art has just been used. */
  art(world, def) {
    const N = world.ninja, h = Ninja.hero(world), call = def.id === 'foxSummon' && h && h.ride === 'kitsune' ? ['狐玉', 'きつねだま', 'Kitsunedama'] : ART_CALLS[def.id];
    if (!N || !call) return;
    const now = performance.now(), girl = !!(N3.LOOKS[N.look] || {}).girl;
    N.say = { k: call[0], r: call[2], at: now, seed: (Math.random() * 1000) | 0 };
    NinjaVoice.say(call, girl);
    if (BIG_CALLS.has(def.id) && now - this.lastCut > 6000 && !Game.isPaused()) this.cut(def, call, now);
  },
  /** The close-up: the ninja's face and the art's name across the screen, the world in slow motion. */
  cut(def, call, now) {
    this.lastCut = now; this.cutUntil = now + 1150;
    const el = $('nCut');
    $('nCutK').textContent = call[0]; $('nCutR').textContent = call[2]; $('nCutE').textContent = def.name;
    const fc = $('nCutFace'), g = fc.getContext('2d');
    g.clearRect(0, 0, fc.width, fc.height);
    if (NinjaUI.cutFace) g.drawImage(NinjaUI.cutFace, 0, 0, fc.width, fc.height);
    el.hidden = false; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
    Game.slowMo = 0.18;
    Sound.play('cutin');
  },
  /** Every frame: end the close-up and the slow motion on time. */
  frame(now) {
    if (this.cutUntil && now >= this.cutUntil) this.endCut();
  },
  endCut() { this.cutUntil = 0; Game.slowMo = 1; const el = $('nCut'); if (el) { el.hidden = true; el.classList.remove('go'); } },
  /** The shout bubble over the ninja's head (world drawing space). */
  draw(ctx, world, x, y) {
    const S = world.ninja && world.ninja.say;
    if (!S) return;
    const age = performance.now() - S.at, life = 1500;
    if (age > life) { world.ninja.say = null; return; }
    const pop = age < 140 ? 0.6 + 0.4 * (age / 140) + Math.sin((age / 140) * Math.PI) * 0.18 : 1;
    const fade = age > life - 260 ? (life - age) / 260 : 1;
    ctx.save();
    ctx.translate(x, y - 84 - Math.min(10, age / 40));
    ctx.scale(pop, pop);
    ctx.globalAlpha = fade;
    ctx.font = `900 22px ${CALL_FONT}`;
    const tw = ctx.measureText(S.k).width;
    ctx.font = 'bold 10px Georgia,serif';
    const rw = ctx.measureText(S.r).width;
    const rx = Math.max(tw, rw) / 2 + 22, ry = 30;
    // a spiky shout bubble with a tail down to the ninja
    ctx.beginPath();
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, j = hash2(S.seed, i, 7);
      const r = i % 2 ? 0.8 + j * 0.06 : 1.05 + j * 0.12;
      const px = Math.cos(a) * rx * r, py = Math.sin(a) * ry * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#fffdf4'; ctx.strokeStyle = '#1a0e06'; ctx.lineWidth = 3; ctx.lineJoin = 'miter';
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, ry * 0.7); ctx.lineTo(4, ry + 22); ctx.lineTo(10, ry * 0.68); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, ry * 0.78); ctx.lineTo(4, ry + 22); ctx.lineTo(10, ry * 0.76); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 22px ${CALL_FONT}`;
    ctx.lineWidth = 4; ctx.strokeStyle = '#fffdf4'; ctx.strokeText(S.k, 0, -4);
    ctx.fillStyle = '#b3141c'; ctx.fillText(S.k, 0, -4);
    ctx.font = 'bold 10px Georgia,serif'; ctx.fillStyle = '#2b1806'; ctx.fillText(S.r, 0, 14);
    ctx.restore();
  },
};

/** People of the story speak in a box with their face, a few words at a time. Tap to go on. */
const NinjaTalk = {
  off: false, seen: false, queue: [], full: '', shown: 0, timer: 0, done: null, faces: {}, sceneOf: {},
  people(N) {
    return {
      elder: { name: 'Master Hōzan', look: 20 },
      mask: { name: 'The Hollow Mask', look: 21 },
      hero: { name: N.name, look: N.look },
    };
  },
  scenes: {
    opening: (N) => [
      ['elder', `So you came, ${N.name}. Good. Something old is stirring beneath the mountain, and three dark lairs have opened around our village.`],
      ['elder', 'Monsters will pour out of them in waves. The villagers will not leave their fields. They are trusting you to keep them safe.'],
      ['elder', 'Remember what I taught you: call each art by its name, and put your whole heart into it.'],
      ['hero', 'I won\u2019t let a single villager fall, Master.'],
      ['elder', 'Then go. And if the stone giants come\u2026 strike hard, and keep moving.'],
    ],
    firstBoss: (N) => [
      ['mask', 'So this is the little guardian of the village\u2026 how sweet.'],
      ['mask', 'Beneath the mountain, my stone children are waking. Here is the first of them. Let us see how long your tricks last.'],
      ['hero', 'Who are you? Show your face!'],
      ['mask', `Survive twenty waves, ${N.name}, and perhaps I will.`],
    ],
    lastBoss: (N) => [
      ['mask', 'Enough games. Old Cairn, wake! Crush them all!'],
      ['elder', `${N.name}! This is the one I feared. Give it everything you have!`],
      ['hero', 'Everything I have\u2026 and then some!'],
    ],
  },
  init() {
    onTap($('nTalk'), () => this.tap());
    onTap($('nTalkSkip'), (e) => { if (e && e.stopPropagation) e.stopPropagation(); this.end(); });
  },
  /** The story's moments in a game of Ninja Survival. */
  onWave(world, n) {
    if (n === 5) this.play(world, 'firstBoss');
    else if (n === CONFIG.ninja.waves) this.play(world, 'lastBoss');
  },
  face(look) {
    if (!this.faces[look] && N3.init()) this.faces[look] = N3.portrait(160, look ? `L${look}` : '');
    return this.faces[look];
  },
  play(world, key) {
    const N = world && world.ninja;
    if (this.off || !N || N.over || !this.scenes[key]) return false;
    this.queue = this.scenes[key](N).slice(); this.who = this.people(N); this.done = null;
    N.say = null; NinjaCall.endCut(); Game.drawGen = (Game.drawGen || 0) + 1;   // no shout left frozen behind the box
    Game.pause('talk');
    Ninja.input.mx = Ninja.input.my = 0; Ninja.input.strike = false;
    $('nTalk').hidden = false;
    this.next();
    return true;
  },
  next() {
    if (!this.queue.length) { this.end(); return; }
    const [who, text] = this.queue.shift(), P = this.who[who];
    $('nTalkName').textContent = P.name;
    $('nTalkBox').className = `parch who-${who}`;
    const fc = $('nTalkFace'), g = fc.getContext('2d'), f = this.face(P.look);
    g.clearRect(0, 0, fc.width, fc.height);
    if (f) g.drawImage(f, 0, 0, fc.width, fc.height);
    this.full = text; this.shown = 0;
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      this.shown = Math.min(this.full.length, this.shown + 2);
      $('nTalkText').textContent = this.full.slice(0, this.shown);
      if (this.shown % 6 === 0) Sound.play('tick', 0.25);
      if (this.shown >= this.full.length) clearInterval(this.timer);
    }, 30);
    $('nTalkText').textContent = '';
  },
  tap() {
    if (this.shown < this.full.length) { clearInterval(this.timer); this.shown = this.full.length; $('nTalkText').textContent = this.full; return; }
    this.next();
  },
  end() {
    clearInterval(this.timer); this.queue = [];
    if (!$('nTalk').hidden) { $('nTalk').hidden = true; Game.resume('talk'); }
    if (this.done) { const d = this.done; this.done = null; d(); }
  },
  open() { return !$('nTalk').hidden; },
};
