/* ============================== NINJA QUEST · THE STORY, VILLAGE QUESTS AND TREASURE ============================== */
/* Five chapters lead from the valley to the Shadow Lands, each ending with a great beast in
   its den. A ninja waits in every village with a task; do it and they join your team. And the
   lands are full of chests, golden chests sealed by four stone torches, and treasure maps torn
   into three pieces. */
const QSTORY = {
  chapters: [
    null,
    { name: 'The Waking Lairs', land: 0 },
    { name: 'The Mire Mother', land: 1, warden: { type: 'bigSlime', name: 'The Mire Mother', scale: 2.5, hp: 14, dmg: 1.7, escort: ['bigSlime', 'slime', 'slime'] } },
    { name: 'Redfang', land: 2, warden: { type: 'alphaWolf', name: 'Redfang', scale: 2.3, hp: 13, dmg: 1.6, escort: ['wolf', 'wolf', 'alphaWolf'] } },
    { name: 'The Rime Giant', land: 3, warden: { type: 'ancientGolem', name: 'The Rime Giant', scale: 1.5, hp: 2.2, dmg: 1.2, escort: ['alphaWolf', 'wolf', 'wolf'] } },
    { name: 'The Shade Colossus', land: 4, warden: { type: 'ancientGolem', name: 'The Shade Colossus', scale: 1.7, hp: 2.6, dmg: 1.3, escort: ['golem', 'alphaWolf', 'bigSlime'] } },
  ],
  items: ['a silver hair comb', 'a bundle of letters', 'a carved bamboo flute', 'a jade charm', 'an old family sword', 'a little wooden horse', 'a prayer bell',
    'a copper kettle', 'a painted fan', 'a bag of seed rice', 'a lucky river stone', 'a blue silk scarf', 'a brass compass', 'a book of poems', 'a pair of new sandals', 'a clay teapot'],
  huntN: (lvl) => 8 + 3 * lvl,
  talkR: 2.4,
};

const Story = {
  who: null, lines: null, tipAt: {},

  /* ---------------------------------------------------------------- a new journey */
  init(world) {
    const W = world.quest, Q = world.map.quest, N = world.ninja, rng = new RNG(((world.setup.seed >>> 0) ^ 0x51a7e) >>> 0);
    // who waits where: shuffled from the seed, so a journey always has the same people in the same places
    const pool = [];
    for (let k = 0; k < 20; k++) if (k !== N.look) pool.push(k);
    for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(rng.next() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    const assign = { ch1: pool.shift(), vill: {}, warden: { 2: [], 3: [], 4: [] } };
    const others = Q.villages.map((v, n) => n).filter((n) => !Q.villages[n].start);
    for (const n of others) if (pool.length > 3) assign.vill[n] = pool.shift();
    let k = 0;
    while (pool.length) { assign.warden[2 + (k % 3)].push(pool.shift()); k++; }
    // what each village asks for
    const vq = {};
    for (const n of others) {
      const v = Q.villages[n], lvl = QUEST.lands[v.land].lvl, r = hash2(n, world.setup.seed & 0xffff, 77);
      let kind = r < 0.34 ? 'lair' : r < 0.67 ? 'hunt' : 'find';
      let lair = -1;
      if (kind === 'lair') {
        let bd = 90;
        for (const L of Q.lairs) { if (L.land !== v.land || L.den) continue; const d = Math.hypot(L.x - v.x, L.y - v.y); if (d < bd && !Object.values(vq).some((q) => q.lair === L.id)) { bd = d; lair = L.id; } }
        if (lair < 0) kind = 'hunt';
      }
      if (kind === 'find' && !Q.ruins[n]) kind = 'hunt';
      vq[n] = { s: 0, k: kind, lair, need: kind === 'hunt' ? QSTORY.huntN(lvl) : 1, got: 0, item: QSTORY.items[n % QSTORY.items.length], look: assign.vill[n] };
    }
    Object.assign(W, {
      ch: 1, c1: { lairs: 0 }, wardens: [false, false, false, false, false], assign, vq, seenWarden: {},
      opened: {}, goldOpen: {}, torches: {}, guards: {}, pieces: [0, 0, 0, 0, 0], digOpen: {}, digT: 0, teaCap: QSHOP.teaMax,
      wardenId: -1, escort: [], npcs: [],
    });
    this.people(world);
  },
  /** The village ninjas who have not joined yet, and the old teacher in Hearthvale. */
  people(world) {
    const W = world.quest, Q = world.map.quest;
    for (const id of W.npcs) { const u = world.entities[id]; if (u && u.alive) Quest.vanish(world, u); }
    W.npcs = [];
    const put = (v, look, props) => {
      const p = Ninja.spotNear(v.x - 2.2, v.y + 2.2, 6); if (!p) return null;
      const u = world.addUnit('ninja', 0, p.x, p.y, Object.assign({ d3: 'ninja', variant: `L${look}`, dir: 1, ang: Math.PI / 4, act: null, combo: 0, comboT: 0, runPh: 0, down: 0, safe: 0, npc: true, look }, props));
      u.stance = 'passive'; u.hp = u.maxHp = 9999;
      W.npcs.push(u.id);
      return u;
    };
    const start = Q.villages.findIndex((v) => v.start);
    if (start >= 0) put(Q.villages[start], 20, { master: true });
    for (const n in W.vq) { const q = W.vq[n]; if (q.s < 3 && q.look !== undefined) put(Q.villages[n], q.look, { vq: +n }); }
  },
  npc(world, pred) { for (const id of world.quest.npcs) { const u = world.entities[id]; if (u && u.alive && pred(u)) return u; } return null; },

  /* ---------------------------------------------------------------- talking */
  /** What the speech mark over a village ninja says: ! a task for you, ? come and tell me, … still waiting. */
  mark(world, u) {
    const W = world.quest;
    if (u.master) return W.ch === 1 && this.ch1Ready(world) ? '?' : null;
    const q = W.vq[u.vq]; if (!q) return null;
    return q.s === 0 ? '!' : q.s === 2 ? '?' : q.s === 1 ? '\u2026' : null;
  },
  talk(world, lines, who, then) {
    this.who = who || null;
    this.lines = lines;
    if (NinjaTalk.play(world, 'story')) NinjaTalk.done = () => { this.who = null; if (then) then(); };
    else { this.who = null; if (then) then(); }
  },
  tip(key, text, ms = 2600, every = 12) {
    const now = performance.now();
    if (now - (this.tipAt[key] || -1e9) < every * 1000) return;
    this.tipAt[key] = now;
    if (typeof NinjaUI !== 'undefined') NinjaUI.tip(text, ms);
  },
  /** Which way something lies on the screen, in plain words. */
  dirWord(dx, dy) {
    const sx = dx - dy, sy = dx + dy, a = Math.atan2(sy, sx), k = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
    return ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][k];
  },
  meet(world, u) {
    const W = world.quest, Q = world.map.quest, N = world.ninja;
    const name = N3.LOOKS[u.look].name, who = { npc: { name, look: u.look } };
    if (u.master) {
      if (W.ch === 1 && this.ch1Ready(world)) this.endChapter(world, 1);
      return;
    }
    const q = W.vq[u.vq], v = Q.villages[u.vq], land = QUEST.lands[v.land];
    if (q.s === 0) {
      q.s = 1;
      let ask;
      if (q.k === 'lair') { const L = Q.lairs[q.lair]; ask = `A monster lair has opened to the ${this.dirWord(L.x - v.x, L.y - v.y)} of ${v.name}. Clear it out, and I will fight at your side.`; }
      else if (q.k === 'hunt') ask = `The ${land.name} is crawling with monsters. Beat ${q.need} of them, and I will know you are the real thing.`;
      else { const r = Q.ruins[u.vq]; ask = `I lost ${q.item} at the old ruins to the ${this.dirWord(r.x - v.x, r.y - v.y)}. Monsters guard the place now. Bring it back to me?`; }
      this.talk(world, [
        ['npc', `You must be ${N.name}, Master Hōzan's student. I am ${name} of ${v.name}.`],
        ['npc', ask],
        ['hero', 'Leave it to me.'],
      ], who, () => { this.show(world, this.goal(world, u.vq)); Quest.save(world); });
      Sound.play('scroll');
    } else if (q.s === 2) {
      const sig = NinjaSkills.byId[(QROSTER[u.look] || QROSTER[0]).art];
      this.talk(world, [
        ['npc', q.k === 'find' ? `My ${q.item.replace(/^an? /, '')}! I never thought I would see it again.` : 'You did it! The roads round here feel safer already.'],
        ['hero', 'The Hollow Mask is behind all this. Will you come with us?'],
        ['npc', `Gladly. My art is ${sig ? sig.name : 'my own'}. Watch closely, and it is yours to use too.`],
      ], who, () => {
        q.s = 3;
        Party.coins(world, 80 * land.lvl);
        Party.gainXp(world, 120 * land.lvl);
        this.join(world, u.look, u);
      });
    } else if (q.s === 1) this.tip('npc' + u.vq, `${name}: ${this.goal(world, u.vq).text}`, 3200, 20);
  },
  /** A ninja joins: they can be brought along, and their own art can be learned. */
  join(world, look, from) {
    const W = world.quest, N = world.ninja;
    if (!W.unlocked.includes(look)) W.unlocked.push(look);
    if (from) { N.fx.push({ kind: 'smoke', x: from.x, y: from.y, t: 0, life: 0.6, r: 1 }); Quest.vanish(world, from); W.npcs = W.npcs.filter((id) => id !== from.id); }
    if (W.team.length < 2) Party.setTeam(world, W.team.concat([look]));
    Sound.play('fanfare');
    if (typeof NinjaUI !== 'undefined') NinjaUI.banner(`${N3.LOOKS[look].name} joins you!`, W.team.includes(look) ? 'Tap a partner\u2019s face to play as them' : 'Tap Team to bring them along');
    const art = (QROSTER[look] || QROSTER[0]).art;
    if (!N.known.includes(art)) setTimeout(() => { if (Game.world === world) Quest.learn(world, art, `${N3.LOOKS[look].name} showed you their art.`); }, 1600);
    Quest.save(world);
  },

  /* ---------------------------------------------------------------- goals */
  ch1Ready(world) { return this.ch1Shrine(world) && world.quest.c1.lairs >= 3; },
  ch1Shrine(world) { const Q = world.map.quest; return world.quest.shrines.some((b, n) => b && Q.shrines[n].land === 0); },
  /** The chapter's goal, in words, and where it is. */
  chapterGoal(world) {
    const W = world.quest, Q = world.map.quest;
    if (W.ch === 1) {
      const start = Q.villages.find((v) => v.start) || Q.start;
      if (!this.ch1Shrine(world)) { const s = this.nearestShrine(world, 0); return { text: 'Light a shrine in Green Valley.', at: s ? { x: s.x, y: s.y } : null }; }
      if (W.c1.lairs < 3) return { text: `Clear lairs in Green Valley (${W.c1.lairs}/3).`, at: this.nearestLair(world, 0) };
      return { text: `Go back to Master Hōzan in ${start.name}.`, at: { x: start.x, y: start.y } };
    }
    const C = QSTORY.chapters[W.ch];
    if (!C) return { text: 'The Hollow Mask has fled to his tower. (The story continues in the next update.)', at: null };
    const den = Q.lairs[Q.dens[C.land]];
    return { text: `Defeat ${C.warden.name} in the ${QUEST.lands[C.land].name}.`, at: den ? { x: den.x, y: den.y } : null };
  },
  goal(world, n) {
    const W = world.quest, Q = world.map.quest, q = W.vq[n], v = Q.villages[n];
    if (q.s === 2) return { text: `Go back to ${v.name}.`, at: { x: v.x, y: v.y } };
    if (q.k === 'lair') { const L = Q.lairs[q.lair]; return { text: `Clear the lair ${this.dirWord(L.x - v.x, L.y - v.y)} of ${v.name}.`, at: { x: L.x, y: L.y } }; }
    if (q.k === 'hunt') return { text: `Beat monsters in the ${QUEST.lands[v.land].name} (${q.got}/${q.need}).`, at: null };
    const r = Q.ruins[n];
    return { text: `Find ${q.item} at the old ruins ${this.dirWord(r.x - v.x, r.y - v.y)} of ${v.name}.`, at: { x: r.x, y: r.y } };
  },
  /** Everything you are doing now, for the quest log. */
  goals(world) {
    const W = world.quest, Q = world.map.quest, out = [];
    const C = QSTORY.chapters[W.ch];
    out.push(Object.assign({ head: C ? `Chapter ${W.ch}: ${C.name}` : 'To be continued', main: true }, this.chapterGoal(world)));
    for (const n in W.vq) { const q = W.vq[n]; if (q.s === 1 || q.s === 2) out.push(Object.assign({ head: `${Q.villages[n].name}: ${N3.LOOKS[q.look].name}` }, this.goal(world, +n))); }
    for (let L = 0; L < 5; L++) if (W.pieces[L] >= 3 && !W.digOpen[L]) { const d = Q.digs.find((o) => o.land === L); if (d) out.push({ head: `Treasure map of the ${QUEST.lands[L].name}`, text: 'Dig where the X is marked.', at: { x: d.x, y: d.y } }); }
    return out;
  },
  show(world, g) { if (g && g.text) this.tip('goal', g.text, 3600, 0); },
  nearestShrine(world, land) {
    const h = Ninja.hero(world), Q = world.map.quest; let best = null, bd = 1e9;
    Q.shrines.forEach((s, n) => { if (s.land !== land || world.quest.shrines[n]) return; const d = Math.hypot(s.x - h.x, s.y - h.y); if (d < bd) { bd = d; best = s; } });
    return best;
  },
  nearestLair(world, land) {
    const h = Ninja.hero(world), Q = world.map.quest; let best = null, bd = 1e9;
    Q.lairs.forEach((L, n) => { if (L.land !== land || L.den || world.quest.lairs[n].cleared) return; const d = Math.hypot(L.x - h.x, L.y - h.y); if (d < bd) { bd = d; best = L; } });
    return best ? { x: best.x, y: best.y } : null;
  },

  /* ---------------------------------------------------------------- chapters and the great beasts */
  chapterCard(world) {
    const C = QSTORY.chapters[world.quest.ch];
    if (C && typeof QuestUI !== 'undefined') QuestUI.bigCard(`Chapter ${world.quest.ch}`, C.name);
    setTimeout(() => { if (Game.world === world) this.show(world, this.chapterGoal(world)); }, 3000);
  },
  endChapter(world, ch) {
    const W = world.quest, N = world.ninja, Q = world.map.quest;
    const scenes = {
      1: [
        ['elder', `You lit the shrine and broke three lairs. Well done, ${N.name}.`],
        ['elder', 'But the Mask is not idle. In the Misty Swamp, a giant bog slime he calls the Mire Mother has made her den. She feeds the swamp with slimes.'],
        ['elder', `And you will not go alone. ${N3.LOOKS[W.assign.ch1].name} trained with me for years. Take them with you.`],
        ['hero', 'Thank you, Master. To the swamp, then.'],
      ],
      2: [
        ['mask', 'My Mire Mother\u2026 melted like snow. You are more trouble than you look, little ninja.'],
        ['mask', 'Let us see how you like the Red Canyon. Redfang has not eaten in a week.'],
      ],
      3: [
        ['mask', 'Redfang, beaten? No matter. The Rime Giant sleeps in the Snowy Peaks. Wake him, if you dare.'],
      ],
      4: [
        ['mask', 'The Giant has fallen\u2026 Then come to the Shadow Lands, and meet my own Shade.'],
      ],
      5: [
        ['mask', 'Impossible! My Shade, broken by children!'],
        ['hero', 'It is over, Mask. Take off that mask and face us.'],
        ['mask', 'Over? This was only the beginning. Come and find me in my tower\u2026 if you can!'],
        ['elder', `He has fled, ${N.name}. But the five lands are free again, thanks to you and your friends.`],
      ],
    };
    const freed = ch >= 2 && ch <= 4 ? W.assign.warden[ch] || [] : ch === 1 ? [W.assign.ch1] : [];
    const lines = scenes[ch].slice();
    for (const look of ch >= 2 ? freed : []) lines.push(['npc' + look, `I was trapped in that den! Thank you. I am ${N3.LOOKS[look].name}. Let me fight with you.`]);
    const who = {};
    for (const look of freed) who['npc' + look] = { name: N3.LOOKS[look].name, look };
    this.talk(world, lines, who, () => {
      W.ch = ch + 1;
      Party.gainXp(world, 300 * ch);
      Party.coins(world, 150 * ch);
      freed.forEach((look, k) => setTimeout(() => { if (Game.world === world) this.join(world, look, null); }, k * 2200));
      setTimeout(() => {
        if (Game.world !== world) return;
        if (ch >= 2) { const id = Quest.pickScroll(world, true); if (id) Quest.learn(world, id, 'A great scroll lay in the beast\u2019s den.'); }
        if (W.ch <= 5) this.chapterCard(world);
        else if (typeof QuestUI !== 'undefined') QuestUI.placeCard('The End\u2026 for now', 'The Hollow Mask has fled to his tower. The story continues in the next update.');
      }, freed.length * 2200 + 400);
      Quest.save(world);
    });
  },
  /** Near the den of this chapter's beast: it rises, with a few of its brood. */
  wakeWarden(world, n) {
    const W = world.quest, Q = world.map.quest, L = Q.lairs[n], C = QSTORY.chapters[W.ch];
    if (!C || !C.warden || W.wardenId >= 0) return;
    const def = C.warden, at = { x: L.x, y: L.y, land: L.land, lvl: L.lvl };
    const u = Quest.spawn(world, def.type, at, { warden: W.ch, wname: def.name, scale: (CONFIG.units[def.type].scale || 1) * def.scale });
    if (!u) return;
    u.hp = u.maxHp = Math.round(u.maxHp * def.hp); u.atkMul *= def.dmg;
    u.radius = CONFIG.units[def.type].radius * Math.min(2, def.scale);
    W.wardenId = u.id;
    W.escort = def.escort.map((t) => Quest.spawn(world, t, at, { lair: undefined })).filter(Boolean).map((e) => e.id);
    world.ninja.fx.push({ kind: 'rise', x: L.x, y: L.y, t: 0, life: 1.2, big: 3 });
    Sound.play('horn');
    if (!W.seenWarden[W.ch]) {
      W.seenWarden[W.ch] = true;
      const say = {
        2: 'Here she is: my Mire Mother. Swallow them whole, my dear!',
        3: 'Redfang! Fresh meat has come to your canyon!',
        4: 'Wake, Rime Giant! Freeze these pests where they stand!',
        5: 'My Shade, made of my own darkness. You cannot win here, little ninja.',
      };
      setTimeout(() => { if (Game.world === world) this.talk(world, [['mask', say[W.ch]]], null); }, 500);
    }
  },
  wardenStep(world, hero) {
    const W = world.quest, Q = world.map.quest, C = QSTORY.chapters[W.ch];
    if (!C || !C.warden) return;
    const n = Q.dens[C.land], L = Q.lairs[n]; if (!L) return;
    const d = Math.hypot(L.x - hero.x, L.y - hero.y);
    if (W.wardenId < 0) { if (d < 17 && hero.down <= 0) this.wakeWarden(world, n); return; }
    const u = world.entities[W.wardenId];
    // walked away, or the whole team fell: the beast goes back to sleep, healed
    if (!u || u.gone || ((d > 50 || hero.down > 0) && u.alive)) {
      if (u && u.alive) Quest.vanish(world, u);
      for (const id of W.escort) { const e = world.entities[id]; if (e && e.alive) Quest.vanish(world, e); }
      W.wardenId = -1; W.escort = [];
    }
  },

  /* ---------------------------------------------------------------- every few ticks */
  step(world, hero) {
    if (world.tick % 4) return;
    const W = world.quest, Q = world.map.quest;
    if (!hero || hero.down > 0 || NinjaTalk.open()) return;
    // guards left far behind go back into the ground (and wait there for your return)
    if (world.tick % 100 === 0) for (const u of world.units) {
      if (!u.guard || u.owner !== 1 || !u.alive || Math.hypot(u.x - hero.x, u.y - hero.y) < 70) continue;
      Quest.vanish(world, u); delete W.guards[u.guard];
    }
    this.wardenStep(world, hero);
    // someone to talk to
    for (const id of W.npcs) {
      const u = world.entities[id]; if (!u || !u.alive) continue;
      if (Math.abs(u.x - hero.x) > 3 || Math.abs(u.y - hero.y) > 3) continue;
      if (Math.hypot(u.x - hero.x, u.y - hero.y) < QSTORY.talkR && !Quest.foesNear(world, hero, 8)) {
        const m = this.mark(world, u);
        if (m === '!' || m === '?') { this.meet(world, u); return; }
        if (m === '\u2026') this.meet(world, u);
      }
    }
    // lost things at the ruins
    for (const n in W.vq) {
      const q = W.vq[n]; if (q.s !== 1 || q.k !== 'find') continue;
      const r = Q.ruins[n], d = Math.hypot(r.x - hero.x, r.y - hero.y);
      if (d < 15 && !W.guards['r' + n]) {
        W.guards['r' + n] = 1;
        const v = Q.villages[n], land = QUEST.lands[v.land], at = { x: r.x, y: r.y, land: v.land, lvl: land.lvl };
        for (let k = 0; k < 2 + land.lvl; k++) Quest.spawn(world, k === 0 ? land.big[0] : land.mons[k % land.mons.length], at, { guard: 'r' + n });
      }
      if (d < 2.6) {
        if (Quest.foesNear(world, hero, 7)) this.tip('ruin', 'Beat the monsters guarding the ruins first.');
        else {
          q.s = 2;
          Sound.play('scroll');
          if (typeof NinjaUI !== 'undefined') NinjaUI.banner(`Found ${q.item}!`, `Take it back to ${Q.villages[n].name}`);
          Quest.save(world);
        }
      }
    }
    this.treasureStep(world, hero);
  },

  /* ---------------------------------------------------------------- treasure */
  treasureStep(world, hero) {
    const W = world.quest, Q = world.map.quest, hx = hero.x, hy = hero.y;
    // plain chests
    for (const c of Q.chests) {
      if (Math.abs(c.x - hx) > 2.2 || Math.abs(c.y - hy) > 2.2 || W.opened[c.id]) continue;
      if (Math.hypot(c.x - hx, c.y - hy) > 1.9) continue;
      if (Quest.foesNear(world, hero, 6)) { this.tip('chest', 'Beat the monsters nearby before you open the chest.'); continue; }
      this.openChest(world, c);
    }
    // golden chests and their torches
    for (const g of Q.golds) {
      if (Math.abs(g.x - hx) > 16 || Math.abs(g.y - hy) > 16 || W.goldOpen[g.id] === 2) continue;
      const lit = W.torches[g.id] || (W.torches[g.id] = [0, 0, 0, 0]);
      if (!W.goldOpen[g.id]) {
        g.torches.forEach((t, q) => {
          if (Math.hypot(t.x - hx, t.y - hy) > 1.9) return;
          if (lit[q] > world.tick) return;
          const first = !lit.some((v) => v > world.tick);
          lit[q] = world.tick + 20 * TPS;
          Sound.play('fireball', 0.6);
          if (first && !W.guards['g' + g.id]) {
            W.guards['g' + g.id] = 1;
            const land = QUEST.lands[g.land], at = { x: g.x, y: g.y, land: g.land, lvl: land.lvl };
            for (let k = 0; k < 3 + land.lvl; k++) Quest.spawn(world, k === 0 ? land.big[0] : land.mons[k % land.mons.length], at, { guard: 'g' + g.id });
            this.tip('torch1', 'Guardians wake! Light all four torches before the first one burns out.', 3600, 0);
          } else this.tip('torchN', `Torch lit (${lit.filter((v) => v > world.tick).length}/4). Hurry, it burns for 20 seconds.`, 2000, 0);
          if (lit.every((v) => v > world.tick)) {
            W.goldOpen[g.id] = 1;
            Sound.play('seal');
            world.ninja.fx.push({ kind: 'flare', x: g.x, y: g.y, t: 0, life: 1.2, r: 3, color: '#ffe08a' });
            if (typeof NinjaUI !== 'undefined') NinjaUI.banner('The seal breaks!', 'Open the golden chest');
            Quest.save(world);
          }
        });
        if (Math.hypot(g.x - hx, g.y - hy) < 2.4) this.tip('gold', 'A golden chest, sealed. Light the four stone torches around it at the same time.', 3600, 20);
      } else if (Math.hypot(g.x - hx, g.y - hy) < 1.9) {
        if (Quest.foesNear(world, hero, 6)) this.tip('chest', 'Beat the monsters nearby before you open the chest.');
        else this.openGold(world, g);
      }
    }
    // the X of a finished treasure map
    for (const d of Q.digs) {
      if (W.pieces[d.land] < 3 || W.digOpen[d.land]) continue;
      if (Math.hypot(d.x - hx, d.y - hy) > 1.8) { if (W.digAt === d.land) { W.digT = 0; W.digAt = -1; } continue; }
      if (Quest.foesNear(world, hero, 8)) { this.tip('dig', 'Monsters are too close to dig.'); W.digT = 0; continue; }
      W.digAt = d.land; W.digT += 4 * DT;
      Sound.play('mine', 0.5);
      this.tip('digging', `Digging\u2026 ${Math.min(100, Math.round((W.digT / 2) * 100))}%`, 600, 0);
      if (W.digT >= 2) { W.digT = 0; W.digAt = -1; this.dig(world, d); }
    }
  },
  openChest(world, c) {
    const W = world.quest, N = world.ninja, lvl = QUEST.lands[c.land].lvl;
    W.opened[c.id] = 1;
    const r = hash2(c.id, W.day, 5), coins = Math.round((10 + hash2(c.id, 3, 6) * 20) * lvl);
    Party.coins(world, coins, c);
    Party.gainXp(world, 5 * lvl);
    Sound.play('trade');
    N.fx.push({ kind: 'flare', x: c.x, y: c.y, t: 0, life: 0.6, r: 1.2, color: '#ffd23a' });
    let extra = '';
    if (c.piece >= 0) {
      W.pieces[c.piece]++;
      if (W.pieces[c.piece] >= 3) {
        if (typeof NinjaUI !== 'undefined') NinjaUI.banner('Treasure map complete!', `An X is marked in the ${QUEST.lands[c.piece].name}. Look on your map.`);
        Sound.play('fanfare');
      } else extra = ` and a piece of a treasure map (${W.pieces[c.piece]}/3)`;
    } else if (r < 0.25) {
      if (W.tea < W.teaCap) { W.tea++; extra = ' and a pot of healing tea'; } else Party.coins(world, 20 * lvl);
    } else if (r < 0.33) {
      const id = Quest.pickScroll(world, false);
      if (id) setTimeout(() => { if (Game.world === world) Quest.learn(world, id, 'The chest held an old scroll.'); }, 900);
    }
    this.tip('opened', `A chest! ${coins} coins${extra}.`, 2600, 0);
    Quest.save(world);
  },
  openGold(world, g) {
    const W = world.quest, lvl = QUEST.lands[g.land].lvl;
    W.goldOpen[g.id] = 2;
    Party.coins(world, 200 * lvl, g);
    Party.gainXp(world, 60 * lvl);
    Sound.play('fanfare');
    world.ninja.fx.push({ kind: 'flare', x: g.x, y: g.y, t: 0, life: 1, r: 2.4, color: '#ffe08a' });
    const id = Quest.pickScroll(world, true);
    if (typeof NinjaUI !== 'undefined') NinjaUI.banner('Golden chest!', `${200 * lvl} coins${id ? ' and a golden scroll' : ''}`);
    if (id) setTimeout(() => { if (Game.world === world) Quest.learn(world, id, 'A golden scroll, sealed for a hundred years.'); }, 1500);
    else Party.coins(world, 300 * lvl);
    Quest.save(world);
  },
  dig(world, d) {
    const W = world.quest, lvl = QUEST.lands[d.land].lvl;
    W.digOpen[d.land] = 1;
    W.teaCap++; W.tea = W.teaCap;
    Party.coins(world, 500 * lvl, d);
    Party.gainXp(world, 150 * lvl);
    Sound.play('fanfare');
    world.ninja.fx.push({ kind: 'flare', x: d.x, y: d.y, t: 0, life: 1.2, r: 2.8, color: '#ffe08a' });
    if (typeof NinjaUI !== 'undefined') NinjaUI.banner('Buried treasure!', `${500 * lvl} coins, and your tea pouch holds ${W.teaCap} now`);
    const id = Quest.pickScroll(world, true);
    if (id) setTimeout(() => { if (Game.world === world) Quest.learn(world, id, 'The buried chest held a golden scroll.'); }, 1600);
    if (W.marker && Math.hypot(W.marker.x - d.x, W.marker.y - d.y) < 4) W.marker = null;
    Quest.save(world);
  },

  /* ---------------------------------------------------------------- what happened */
  killed(world, u) {
    const W = world.quest, Q = world.map.quest, N = world.map.N;
    if (u.owner !== 1) return;
    Party.onKill(world, u);
    if (u.warden && u.warden === W.ch && u.id === W.wardenId) {
      W.wardens[QSTORY.chapters[W.ch].land] = true;
      W.wardenId = -1;
      if (typeof NinjaUI !== 'undefined') NinjaUI.banner(`${u.wname} is beaten!`, QSTORY.chapters[W.ch].name);
      const ch = W.ch;
      setTimeout(() => { if (Game.world === world) this.endChapter(world, ch); }, 1800);
      return;
    }
    const L = Q.land[clamp(Math.floor(u.y), 0, N - 1) * N + clamp(Math.floor(u.x), 0, N - 1)];
    for (const n in W.vq) {
      const q = W.vq[n]; if (q.s !== 1 || q.k !== 'hunt' || Q.villages[n].land !== L) continue;
      q.got++;
      if (q.got >= q.need) { q.s = 2; if (typeof NinjaUI !== 'undefined') NinjaUI.banner('Task done!', `Go back to ${Q.villages[n].name}`); }
    }
  },
  clearedLair(world, n) {
    const W = world.quest, Q = world.map.quest, L = Q.lairs[n], lvl = L.lvl;
    Party.gainXp(world, 30 * lvl);
    Party.coins(world, 25 * lvl, L);
    if (W.ch === 1 && L.land === 0 && W.c1.lairs < 3) { W.c1.lairs++; setTimeout(() => { if (Game.world === world) this.show(world, this.chapterGoal(world)); }, 2400); }
    for (const k in W.vq) { const q = W.vq[k]; if (q.s === 1 && q.k === 'lair' && q.lair === n) { q.s = 2; setTimeout(() => { if (Game.world === world && typeof NinjaUI !== 'undefined') NinjaUI.banner('Task done!', `Go back to ${Q.villages[k].name}`); }, 2600); } }
  },

  /* ---------------------------------------------------------------- saving */
  save(world, d) {
    const W = world.quest;
    const keys = (o) => Object.keys(o).filter((k) => o[k]).map(Number);
    d.party = { lvl: W.lvl, xp: W.xp, coins: W.coins, tea: W.tea, teaCap: W.teaCap, sword: W.sword, armour: W.armour, unlocked: W.unlocked, team: W.team, lead: world.ninja.look };
    d.story = {
      ch: W.ch, c1: W.c1, wardens: W.wardens, seen: W.seenWarden,
      vq: Object.keys(W.vq).map((n) => [+n, W.vq[n].s, W.vq[n].got]),
      opened: keys(W.opened), gold: Object.keys(W.goldOpen).map((k) => [+k, W.goldOpen[k]]), pieces: W.pieces, dug: keys(W.digOpen),
    };
  },
  apply(world, d) {
    const W = world.quest, N = world.ninja;
    const P = d.party, S = d.story;
    if (S) {
      W.ch = clamp(S.ch | 0 || 1, 1, 6); W.c1 = { lairs: (S.c1 && S.c1.lairs) | 0 };
      if (Array.isArray(S.wardens)) W.wardens = W.wardens.map((b, k) => !!S.wardens[k]);
      W.seenWarden = S.seen || {};
      for (const [n, s, got] of S.vq || []) if (W.vq[n]) { W.vq[n].s = clamp(s | 0, 0, 3); W.vq[n].got = got | 0; }
      for (const k of S.opened || []) W.opened[k] = 1;
      for (const [k, v] of S.gold || []) W.goldOpen[k] = v;
      if (Array.isArray(S.pieces)) W.pieces = W.pieces.map((v, k) => clamp(S.pieces[k] | 0, 0, 3));
      for (const k of S.dug || []) W.digOpen[k] = 1;
    }
    if (P) {
      Object.assign(W, { lvl: clamp(P.lvl | 0 || 1, 1, QLEVEL.cap), xp: Math.max(0, P.xp | 0), coins: Math.max(0, P.coins | 0), sword: clamp(P.sword | 0, 0, QSHOP.sword.length), armour: clamp(P.armour | 0, 0, QSHOP.armour.length) });
      W.teaCap = Math.max(QSHOP.teaMax, P.teaCap | 0); W.tea = clamp(P.tea | 0, 0, W.teaCap);
      W.unlocked = Array.from(new Set([N.look].concat((P.unlocked || []).filter((k) => k >= 0 && k < 20))));
      // the ninja you were playing as when you saved leads again
      if (P.lead !== undefined && P.lead !== N.look && W.unlocked.includes(P.lead)) {
        const h = Ninja.hero(world);
        h.look = P.lead; h.variant = P.lead ? `L${P.lead}` : '';
        N.look = P.lead; N.base = h.variant; N.name = N3.LOOKS[P.lead].name;
      }
      Party.refresh(world);
      const hp = clamp(d.hp | 0, 1, Ninja.hero(world).maxHp); Ninja.hero(world).hp = hp;
      N.ki = clamp(d.ki | 0, 0, CONFIG.ninja.kiMax);
      Party.setTeam(world, (P.team || []).filter((k) => W.unlocked.includes(k)));
    }
    this.people(world);
  },
};
{
  const clear = Quest.clearLair, wake = Quest.wakeLair, shrine = Quest.touchShrine, killed = Quest.killed;
  Quest.clearLair = function (world, n) { clear.call(this, world, n); Story.clearedLair(world, n); };
  // a beast's den stays quiet until you have beaten its beast
  Quest.wakeLair = function (world, n) { const L = world.map.quest.lairs[n]; if (L.den && !world.quest.wardens[L.den]) return; wake.call(this, world, n); };
  Quest.touchShrine = function (world, n) {
    const first = !world.quest.shrines[n];
    shrine.call(this, world, n);
    if (first) {
      Party.gainXp(world, 25 * QUEST.lands[world.map.quest.shrines[n].land].lvl);
      if (world.quest.ch === 1) setTimeout(() => { if (Game.world === world) Story.show(world, Story.chapterGoal(world)); }, 3600);
    }
  };
  Quest.killed = function (world, u) { killed.call(this, world, u); Story.killed(world, u); };
  Quest.ext.push({ init: (w) => Story.init(w), step: (w, h) => Story.step(w, h), save: (w, d) => Story.save(w, d), apply: (w, d) => Story.apply(w, d) });
}
