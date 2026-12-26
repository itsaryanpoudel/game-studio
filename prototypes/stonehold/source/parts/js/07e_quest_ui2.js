/* ============================== NINJA QUEST · TEAM, QUEST LOG AND SHOP SCREENS ============================== */
/* The level badge and experience bar, coins, the partners' faces (tap one to play as them),
   healing tea, the goal of the moment, and three panels: the quest log, the team of twenty
   ninjas, and the village shop. Speech marks float over the village ninjas who have a task. */
const QuestUI2 = {
  faces: {}, last: {},

  init() {
    onTap($('qLogBtn'), () => this.openLog());
    onTap($('qTeamBtn'), () => this.openTeam());
    onTap($('qShopBtn'), () => this.openShop());
    onTap($('qGoal'), () => this.openLog());
    onTap($('qTea'), () => { const w = Game.world; if (!w || !w.quest) return; const r = Party.drink(w); if (r !== true) NinjaUI.tip(r, 2200); });
    for (let k = 0; k < 2; k++) onTap($('qMate' + k), () => this.tapMate(k));
    for (const id of ['qLogClose', 'qTeamClose', 'qShopClose']) onTap($(id), () => this.close());
  },
  W() { const w = Game.world; return w && w.quest && w.quest.lvl ? w.quest : null; },
  face(look) { return NinjaTalk.face(look); },
  enter(world) {
    $('qTeam').hidden = false; $('qGoal').hidden = false; $('qLogBtn').hidden = false; $('qTeamBtn').hidden = false;
    $('qLv').hidden = false; $('qXp').hidden = false; $('qCoins').hidden = false;
    this.last = {};
    this.swapped(world, true);
  },
  leave() {
    for (const id of ['qTeam', 'qGoal', 'qLogBtn', 'qTeamBtn', 'qShopBtn', 'qLv', 'qXp', 'qCoins', 'qLog', 'qTeamP', 'qShop']) $(id).hidden = true;
    Game.resume('panel');
  },
  /** After a swap (or loading a journey with another leader): the big portrait, the name and the close-up face. */
  swapped(world, quiet) {
    const N = world.ninja, f = this.faces[N.look] || (this.faces[N.look] = { p: N3.portrait(128, N.base), c: N3.portrait(256, N.base) });
    NinjaUI.portrait = f.p; NinjaUI.cutFace = f.c;
    const pc = $('nPortrait'), g = pc.getContext('2d');
    g.clearRect(0, 0, pc.width, pc.height); g.drawImage(f.p, 0, 0, pc.width, pc.height);
    $('nName').textContent = N.name; $('nDownName').textContent = N.name;
    this.last = {};
    if (!quiet) NinjaUI.tip(`You are playing as ${N.name}.`, 1800);
  },
  tapMate(k) {
    const w = Game.world; if (!w || !w.quest) return;
    const p = Party.partners(w)[k];
    if (!p) { this.openTeam(); return; }
    if (p.down > 0) { NinjaUI.tip(`${N3.LOOKS[p.look].name} is down. Back in ${Math.ceil(p.down)} seconds.`, 2000); return; }
    const h = Ninja.hero(w);
    if (h && h.act && h.act.lock) return;
    Party.swap(w, p.id);
  },

  /* ---------------------------------------------------------------- every few frames */
  update(w, h) {
    const W = this.W(); if (!W) return;
    const set = (id, prop, v) => NinjaUI.set(id, prop, v);
    set('qLv', 'text', String(W.lvl));
    const need = QLEVEL.need(W.lvl);
    set('qXpFill', '--f', W.lvl >= QLEVEL.cap ? '1' : (W.xp / need).toFixed(3));
    set('qCoinsN', 'text', String(W.coins));
    set('qTeaN', 'text', `${W.tea}`);
    set('qShopBtn', 'hidden', !(W.village >= 0));
    // the partners' faces
    const mates = Party.partners(w);
    for (let k = 0; k < 2; k++) {
      const p = mates[k], key = p ? `${p.look}` : '-';
      const b = $('qMate' + k);
      if (this.last['m' + k] !== key) {
        this.last['m' + k] = key;
        const cv = b.querySelector('canvas'), g = cv.getContext('2d');
        g.clearRect(0, 0, cv.width, cv.height);
        if (p) { const f = this.face(p.look); if (f) g.drawImage(f, 0, 0, cv.width, cv.height); }
        b.classList.toggle('empty', !p);
        b.setAttribute('aria-label', p ? `Play as ${N3.LOOKS[p.look].name}` : 'Choose a partner');
      }
      set(`qMateHp${k}`, '--f', p ? (p.down > 0 ? '0' : (p.hp / p.maxHp).toFixed(3)) : '0');
      const dn = p && p.down > 0 ? String(Math.ceil(p.down)) : '';
      set(`qMateDn${k}`, 'text', dn);
    }
    // the goal of the moment
    if (!this.goalAt || performance.now() - this.goalAt > 700) {
      this.goalAt = performance.now();
      const g = Story.chapterGoal(w);
      set('qGoalT', 'text', g.text);
      set('qGoalH', 'text', QSTORY.chapters[W.ch] ? `Chapter ${W.ch} \u00b7 ${QSTORY.chapters[W.ch].name}` : 'To be continued');
    }
  },

  /* ---------------------------------------------------------------- panels */
  open(id) {
    for (const p of ['qLog', 'qTeamP', 'qShop']) $(p).hidden = p !== id;
    Game.pause('panel');
    Ninja.input.mx = Ninja.input.my = 0; Ninja.input.strike = false;
    Sound.play('open');
  },
  close() {
    for (const p of ['qLog', 'qTeamP', 'qShop']) $(p).hidden = true;
    Game.resume('panel');
  },
  openLog() {
    const w = Game.world, W = this.W(); if (!W) return;
    const Q = w.map.quest, list = $('qLogList');
    list.replaceChildren();
    for (const g of Story.goals(w)) {
      const row = document.createElement('div'); row.className = 'qlRow' + (g.main ? ' main' : '');
      const t = document.createElement('div');
      t.innerHTML = `<b></b><span></span>`;
      t.querySelector('b').textContent = g.head; t.querySelector('span').textContent = g.text;
      row.appendChild(t);
      if (g.at) {
        const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Show the way';
        onTap(b, () => { W.marker = { x: +g.at.x.toFixed(1), y: +g.at.y.toFixed(1) }; this.close(); NinjaUI.tip('Follow the gold arrow.', 2200); });
        row.appendChild(b);
      }
      list.appendChild(row);
    }
    const opened = Object.keys(W.opened).length, golds = Object.values(W.goldOpen).filter((v) => v === 2).length;
    const maps = W.pieces.map((n, L) => `${QUEST.lands[L].name}: ${W.digOpen[L] ? 'dug up' : `${n}/3`}`).join(' \u00b7 ');
    $('qLogStats').textContent = `Level ${W.lvl} \u00b7 ${W.coins} coins \u00b7 Team: ${W.unlocked.length} of 20 ninjas \u00b7 Chests ${opened}/${Q.chests.length} \u00b7 Golden chests ${golds}/${Q.golds.length} \u00b7 Arts ${w.ninja.known.length}/${NinjaSkills.list.length}`;
    $('qLogMaps').textContent = `Treasure map pieces \u2014 ${maps}`;
    this.open('qLog');
  },
  /** Where a ninja who has not joined yet can be found. */
  hint(w, look) {
    const W = w.quest, Q = w.map.quest, A = W.assign;
    if (A.ch1 === look) return 'Finish Chapter 1';
    for (const n in A.vill) if (A.vill[n] === look) return W.villages[n] ? `Waiting in ${Q.villages[n].name}` : `Lives in a village of the ${QUEST.lands[Q.villages[n].land].name}`;
    for (const ch in A.warden) if (A.warden[ch].includes(look)) return `Trapped in ${QSTORY.chapters[ch].warden.name}\u2019s den`;
    return 'Somewhere far away';
  },
  openTeam() {
    const w = Game.world, W = this.W(); if (!W) return;
    const N = w.ninja, list = $('qTeamList');
    list.replaceChildren();
    const lead = N.look, near = Quest.foesNear(w, Ninja.hero(w), 12);
    $('qTeamSub').textContent = near ? 'Monsters are close: you can look, but change your team when it is safe.' : `Choose up to two partners to run with ${N.name}. Tap a face in the corner to play as that partner.`;
    for (let look = 0; look < 20; look++) {
      const L = N3.LOOKS[look], R = QROSTER[look], P = QPERK[R.perk], art = NinjaSkills.byId[R.art];
      const have = W.unlocked.includes(look), inTeam = W.team.includes(look);
      const card = document.createElement('button');
      card.className = 'qtCard' + (have ? '' : ' locked') + (look === lead ? ' lead' : inTeam ? ' in' : '');
      const cv = document.createElement('canvas'); cv.width = cv.height = 96;
      const f = this.face(look), g = cv.getContext('2d');
      if (f) g.drawImage(f, 0, 0, 96, 96);
      if (!have) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(20,12,30,0.92)'; g.fillRect(0, 0, 96, 96); }
      card.appendChild(cv);
      const t = document.createElement('div'); t.className = 'tx';
      t.innerHTML = '<b></b><span></span><small></small>';
      t.querySelector('b').textContent = have ? L.name : '???';
      t.querySelector('span').textContent = have ? `${P.name} \u00b7 ${art ? art.name : ''}` : this.hint(w, look);
      t.querySelector('small').textContent = look === lead ? 'Leading' : inTeam ? 'In your team' : have ? 'Tap to bring along' : '';
      card.appendChild(t);
      if (have && look !== lead) onTap(card, () => {
        if (Quest.foesNear(w, Ninja.hero(w), 12)) { NinjaUI.tip('Not while monsters are close.', 2000); Sound.play('denied'); return; }
        let team = W.team.slice();
        if (team.includes(look)) team = team.filter((k) => k !== look);
        else { if (team.length >= 2) team.shift(); team.push(look); }
        Party.setTeam(w, team);
        Sound.play('select');
        this.openTeam();
      });
      list.appendChild(card);
    }
    this.open('qTeamP');
  },
  openShop() {
    const w = Game.world, W = this.W(); if (!W) return;
    const list = $('qShopList');
    list.replaceChildren();
    $('qShopSub').textContent = `${w.map.quest.villages[W.village] ? w.map.quest.villages[W.village].name : 'Village'} shop \u00b7 you have ${W.coins} coins`;
    const row = (what, title, sub, cost, can) => {
      const r = document.createElement('div'); r.className = 'qsRow';
      const t = document.createElement('div'); t.innerHTML = '<b></b><span></span>';
      t.querySelector('b').textContent = title; t.querySelector('span').textContent = sub;
      r.appendChild(t);
      const b = document.createElement('button'); b.className = 'btn gold';
      b.textContent = cost === null ? 'Sold out' : `Buy \u00b7 ${cost}`;
      b.disabled = cost === null || !can;
      onTap(b, () => { const res = Party.buy(w, what); if (res !== true) { NinjaUI.tip(res, 2200); Sound.play('denied'); } this.openShop(); });
      r.appendChild(b);
      list.appendChild(r);
    };
    const cap = W.teaCap || QSHOP.teaMax;
    row('tea', `Healing tea (${W.tea}/${cap})`, 'Tap the teapot to drink: half your health back, and some for your partners.', W.tea >= cap ? null : QSHOP.tea, W.coins >= QSHOP.tea);
    const sc = QSHOP.sword[W.sword], ac = QSHOP.armour[W.armour];
    row('sword', sc ? QSHOP.swordNames[W.sword + 1] : QSHOP.swordNames[W.sword], sc ? `Your whole team hits ${Math.round(QSHOP.swordStep * 100)}% harder. (Now: ${QSHOP.swordNames[W.sword]})` : 'The finest sword there is.', sc ?? null, sc !== undefined && W.coins >= sc);
    row('armour', ac ? QSHOP.armourNames[W.armour + 1] : QSHOP.armourNames[W.armour], ac ? `Your whole team takes ${Math.round(QSHOP.armourStep * 100)}% less damage. (Now: ${QSHOP.armourNames[W.armour]})` : 'The finest armour there is.', ac ?? null, ac !== undefined && W.coins >= ac);
    this.open('qShop');
  },

  /* ---------------------------------------------------------------- the world map */
  mapIcons(g, w, S, s) {
    const W = w.quest, Q = w.map.quest; if (!W.opened) return;
    const UI1 = QuestUI;
    for (const c of Q.chests) {
      if (!Quest.explored(w, c.x, c.y)) continue;
      const p = UI1.mapAt(c.x, c.y, S), open = W.opened[c.id];
      g.fillStyle = open ? '#6a6258' : '#e8b440'; g.strokeStyle = '#2a1a08'; g.lineWidth = 1.5;
      g.fillRect(p[0] - 4 * s, p[1] - 3 * s, 8 * s, 6 * s); g.strokeRect(p[0] - 4 * s, p[1] - 3 * s, 8 * s, 6 * s);
    }
    for (const c of Q.golds) {
      if (!Quest.explored(w, c.x, c.y)) continue;
      const p = UI1.mapAt(c.x, c.y, S), st = W.goldOpen[c.id] || 0;
      g.fillStyle = st === 2 ? '#7a7062' : '#ffd84a'; g.strokeStyle = '#3a2408'; g.lineWidth = 2;
      g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = (k % 2 ? 4 : 9) * s; g.lineTo(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
    }
    for (const d of Q.digs) {
      if (W.pieces[d.land] < 3 || W.digOpen[d.land]) continue;
      const p = UI1.mapAt(d.x, d.y, S), r = 9 * s;
      g.strokeStyle = '#2a0a04'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(p[0] - r, p[1] - r); g.lineTo(p[0] + r, p[1] + r); g.moveTo(p[0] + r, p[1] - r); g.lineTo(p[0] - r, p[1] + r); g.stroke();
      g.strokeStyle = '#e02a1a'; g.lineWidth = 3.5 * s; g.stroke();
    }
    // the beast's den of this chapter, and village ninjas waiting with a task
    const C = QSTORY.chapters[W.ch];
    if (C && C.warden) {
      const L = Q.lairs[Q.dens[C.land]];
      if (L) { const p = UI1.mapAt(L.x, L.y, S); g.font = `bold ${Math.round(22 * s)}px Georgia, serif`; g.lineWidth = 4; g.strokeStyle = '#1a0406'; g.strokeText('\u2620', p[0], p[1] - 2); g.fillStyle = '#ff5a4a'; g.fillText('\u2620', p[0], p[1] - 2); }
    }
    g.font = `bold ${Math.round(18 * s)}px Georgia, serif`;
    for (const id of W.npcs) {
      const u = w.entities[id]; if (!u || !u.alive) continue;
      const m = Story.mark(w, u); if (!m || m === '\u2026') continue;
      if (!Quest.explored(w, u.x, u.y)) continue;
      const p = UI1.mapAt(u.x, u.y, S);
      g.lineWidth = 4; g.strokeStyle = '#2a1404'; g.strokeText(m, p[0] + 12 * s, p[1] - 16 * s);
      g.fillStyle = '#ffd84a'; g.fillText(m, p[0] + 12 * s, p[1] - 16 * s);
    }
  },
};

/* ---------------------------------------------------------------- hooks */
NinjaTalk.scenes.story = () => Story.lines || [];
{
  const ppl = NinjaTalk.people;
  NinjaTalk.people = function (N) { const o = ppl.call(this, N); if (Story.who) Object.assign(o, Story.who); return o; };
}
NinjaUI.swapped = function (world) { QuestUI2.swapped(world); };
/** A gold ! or ? over a village ninja who has something to say, and the dig mark of a finished treasure map. */
NinjaDraw.questMarks = function (ctx, w, time) {
  const W = w.quest; if (!W || !W.npcs) return;
  for (const id of W.npcs) {
    const u = w.entities[id]; if (!u || !u.alive || u.sx === undefined) continue;
    const m = Story.mark(w, u); if (!m || m === '\u2026') continue;   // only ! and ? float over people
    const y = u.sy - 64 + Math.sin(time * 3 + u.id) * 3;
    ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = '#2a1404'; ctx.strokeText(m, u.sx, y);
    ctx.fillStyle = '#ffd84a'; ctx.fillText(m, u.sx, y);
  }
  const Q = w.map.quest;
  for (const d of Q.digs) {
    if (W.pieces[d.land] < 3 || W.digOpen[d.land]) continue;
    const sx = (d.x - d.y) * 32, sy = (d.x + d.y) * 16 - w.map.heightAt(d.x, d.y) * 16;
    if (Math.abs(sx - Camera.x) > View.w / Camera.zoom || Math.abs(sy - Camera.y) > View.h / Camera.zoom) continue;
    ctx.strokeStyle = 'rgba(40,10,4,0.7)'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(sx - 18, sy - 9); ctx.lineTo(sx + 18, sy + 9); ctx.moveTo(sx + 18, sy - 9); ctx.lineTo(sx - 18, sy + 9); ctx.stroke();
    ctx.strokeStyle = '#d82a1a'; ctx.lineWidth = 5; ctx.stroke();
    if (W.digAt === d.land && W.digT > 0) {
      ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sx, sy - 40, 14, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, W.digT / 2)); ctx.stroke();
    }
  }
};
