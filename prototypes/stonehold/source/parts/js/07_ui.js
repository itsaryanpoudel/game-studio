/* ================================== UI ================================== */
const $ = (id) => document.getElementById(id);

/** Button behaviour for fingers: tap to use, press and hold to read what it does.
    Releasing outside the button (or scrolling) cancels. */
function onTap(el, fn, tipKey) {
  let id = null, timer = 0, tipShown = false;
  el.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    e.preventDefault(); e.stopPropagation();
    id = e.pointerId; tipShown = false;
    try { el.setPointerCapture(id); } catch (err) { /* capture is optional */ }
    el.classList.add('pressed');
    const key = tipKey || el.dataset.tip;
    if (key) timer = setTimeout(() => { tipShown = true; el.classList.remove('pressed'); Tooltip.show(key, el); Sound.play('tick'); }, CONFIG.touch.tooltipMs);
  });
  const end = (e, ok) => {
    if (e.pointerId !== id) return;
    clearTimeout(timer); el.classList.remove('pressed'); id = null;
    if (tipShown) { Tooltip.hide(); return; }
    if (!ok) return;
    const r = el.getBoundingClientRect(), m = 12;
    if (e.clientX >= r.left - m && e.clientX <= r.right + m && e.clientY >= r.top - m && e.clientY <= r.bottom + m) { Sound.play('tap'); fn(e); }
  };
  el.addEventListener('pointerup', (e) => end(e, true));
  el.addEventListener('pointercancel', (e) => end(e, false));
}

/** Army buttons: a tap does one thing, holding does another (or shows what the button does). */
function onHold(el, tapFn, holdFn) {
  let id = null, timer = 0, held = false;
  el.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    e.preventDefault(); e.stopPropagation();
    id = e.pointerId; held = false;
    try { el.setPointerCapture(id); } catch (err) { /* capture is optional */ }
    el.classList.add('pressed');
    timer = setTimeout(() => { held = true; el.classList.remove('pressed'); holdFn(); }, CONFIG.touch.tooltipMs);
  });
  const end = (e, ok) => {
    if (e.pointerId !== id) return;
    clearTimeout(timer); el.classList.remove('pressed'); id = null;
    if (held || !ok) return;
    const r = el.getBoundingClientRect(), m = 12;
    if (e.clientX >= r.left - m && e.clientX <= r.right + m && e.clientY >= r.top - m && e.clientY <= r.bottom + m) { Sound.play('tap'); tapFn(e); }
  };
  el.addEventListener('pointerup', (e) => end(e, true));
  el.addEventListener('pointercancel', (e) => end(e, false));
}

const TIPS = {
  food: () => ({ title: 'Food', text: 'Trains villagers and soldiers and pays for new ages. Comes from berry bushes, hunting, fishing and farms.' }),
  wood: () => ({ title: 'Wood', text: 'Pays for most buildings, archers and ships. Villagers chop it from trees.' }),
  gold: () => ({ title: 'Gold', text: 'Pays for strong soldiers, upgrades and later ages. Villagers mine it from gold mines.' }),
  stone: () => ({ title: 'Stone', text: 'Pays for town halls, towers, castles and stone walls. Villagers mine it from stone mines.' }),
  pop: () => ({ title: 'Population', text: `People you have / room you have for them. Your Town Hall and each house give room for 5 more. Most this game allows: ${Game.world ? Game.world.setup.popLimit : CONFIG.population.defaultLimit}.` }),
  age: () => {
    const w = Game.world, pl = w ? w.players[0] : null, a = pl ? pl.age : 1, next = CONFIG.research[`age${a + 1}`];
    const busy = pl && next && pl.researching[`age${a + 1}`] !== undefined;
    return { title: CONFIG.ages[a - 1].name, text: `Age ${a} of 4: Hearth, Banner, Keep and Crown. Each new age unlocks buildings, soldiers and upgrades, and makes your buildings grander.`,
      hint: !next ? 'You are in the last age.' : busy ? `Advancing to the ${CONFIG.ages[a].name} at your Town Hall.` : `Next: ${CONFIG.ages[a].name}. Select your Town Hall to advance.` };
  },
  lock: () => {
    const b = UI.selBuilding();
    return { title: b && b.locked ? 'Unlock gate' : 'Lock gate', text: b && b.locked ? 'The gate is locked: nobody can pass. Tap to unlock it, so it opens for your people again.' : 'The gate opens for your people and stays shut to enemies. Tap to lock it shut for everyone.' };
  },
  page: () => {
    const n = (UI.buildPage + 1) % CONFIG.buildPages.length;
    return { title: `${CONFIG.buildPages[n].name} buildings`, text: `Show the ${CONFIG.buildPages[n].name.toLowerCase()} buildings: ${CONFIG.buildPages[n].list.map((t) => CONFIG.buildings[t].name).join(', ')}.` };
  },
  turn: () => ({ title: 'Turn', text: 'Turn the gate the other way round, to fit your wall.' }),
  clock: () => ({ title: 'Game time', text: 'How long this game has run. It stops while the game is paused.' }),
  pause: () => ({ title: Game.isPaused() ? 'Resume' : 'Pause', text: 'Stops the game. You can still look around the map while paused.' }),
  speed: () => ({ title: 'Game speed', text: 'Tap to switch between 1x, 1.5x and 2x speed.' }),
  menu: () => ({ title: 'Menu', text: 'Settings, help, restart this map, or save and quit.' }),
  home: () => ({ title: 'Town Hall', text: 'Jump to your Town Hall and select it.' }),
  deselect: () => ({ title: 'Deselect', text: 'Clear your selection. With nothing of yours selected, tapping empty ground does the same.' }),
  selmode: () => ({ title: `Select Mode (${Input.selectMode ? 'on' : 'off'})`, text: 'While on, dragging one finger draws a selection box instead of moving the map. Use two fingers to move the map. Tap again to turn it off.' }),
  idle: () => ({ title: 'Idle villager', text: 'Jump to the next villager with nothing to do and select them.' }),
  idleChip: () => ({ title: 'Idle villagers', text: 'How many of your villagers have nothing to do. Tap to jump to the next one.' }),
  kingChip: () => ({ title: 'Your King', text: 'His health. If he dies, you lose. Tap to look at him and select him. Keep him away from fights, or Garrison him in a Town Hall, Watch Tower or Castle.' }),
  army: () => ({ title: 'All military', text: 'Select every soldier and scout you have, wherever they are.' }),
  stop: () => ({ title: 'Stop', text: 'The selected units stop what they are doing and wait.' }),
  return: () => ({ title: 'Return resources', text: 'Villagers carrying food, wood, gold or stone take it to the nearest drop-off, and fishing boats take their fish to a Dock, then they go back to work.' }),
  delete: () => ({ title: 'Delete', text: 'Remove the selection for good. You are asked to confirm first. A building site nobody has started is paid back.' }),
  build: () => ({ title: 'Build', text: 'Choose a building for the selected villagers to put up. Hold a building button to see what it costs and does.' }),
  back: () => ({ title: 'Back', text: 'Back to the villager commands.' }),
  amove: () => ({ title: 'Attack-Move', text: 'Tap this, then tap the map. Your soldiers march there and fight every enemy they meet on the way.' }),
  patrol: () => ({ title: 'Patrol', text: 'Tap this, then tap the map. Your soldiers walk back and forth between here and there, fighting any enemy they see.' }),
  stance: () => {
    const u = UI.selMilitary()[0], s = u ? u.stance : 'aggressive';
    return { title: `Stance: ${CONFIG.stanceNames[s]}`, text: 'How your soldiers react to enemies. Aggressive: attack and chase. Defensive: fight nearby, chase only a little. Stand ground: never move, strike what is in reach. Passive: never fight back. Tap to switch.' };
  },
  formation: () => {
    const u = UI.selMilitary()[0], f = u ? u.formation : 'line';
    return { title: `Formation: ${CONFIG.formationNames[f]}`, text: 'How a group lines up when you move it. Line: wide, fighters in front, archers behind. Box: a tight square. Spread: loose, with gaps. Tap to switch.' };
  },
  garrison: () => ({ title: 'Garrison', text: 'Tap this, then tap a Town Hall, Watch Tower or Castle to send the selected people inside. They are safe there, heal slowly, and each 3 inside add an arrow. Or tap Nearest. You can also tap one of your Transport Ships to send them aboard.' }),
  unload: () => {
    const s = UI.selShips().find((u) => u.cargo && u.cargo.length), n = s ? s.cargo.length : 0;
    return { title: 'Unload', text: `The ship sails to the nearest shore and everyone on board steps off.${n ? ` On board now: ${n} of ${CONFIG.units[s.type].carries}.` : ''}`, hint: 'Or tap the land where you want them put ashore.' };
  },
  ungarrison: () => {
    const b = UI.selBuilding();
    return { title: 'Let everyone out', text: `Everyone inside comes out and goes to the rally point, if there is one.${b ? ` Inside now: ${b.garrison.length} of ${Combat.capacity(b)}.` : ''}` };
  },
  train: () => {
    const w = Game.world, b = UI.selBuilding(), q = b ? b.queue.length : 0, def = CONFIG.units.villager;
    return { title: 'Train villager', costs: costParts(def.cost, w.players[0]), text: `Takes ${def.trainSeconds} seconds. Up to ${CONFIG.production.queueMax} can wait in line${q ? ` (${q} now)` : ''}. Needs room: ${w.players[0].pop}/${w.popCap(0)} people.` };
  },
  rally: () => ({ title: 'Rally point', text: 'Choose where new villagers go when they are trained. Point it at a tree, mine, bush or farm and they start work there.' }),
  reseed: () => ({ title: 'Reseed', costs: costParts(CONFIG.farm.reseedCost, Game.world.players[0]), text: 'Replant this spent farm so it gives another 250 food.' }),
  auto: () => ({ title: `Auto-reseed (${Game.world.players[0].autoReseed ? 'on' : 'off'})`, text: `When on, spent farms are replanted by themselves for ${CONFIG.farm.reseedCost.wood} wood whenever you have it. Tap to switch.` }),
};
/** ' (Steppe Riders)' after a rival's name. */
function facOf(pl) { return pl && CONFIG.factions[pl.faction] ? ` (${CONFIG.factions[pl.faction].name})` : ''; }
/** What a faction is good at, in one or two sentences. */
function factionNote(id) {
  const f = CONFIG.factions[id];
  if (!f) return 'A house is picked for you from the four. Its bonuses show when the game starts.';
  return `${f.eco} ${f.mil} Elite soldier at the Castle: the ${CONFIG.units[f.elite].name}.`;
}
/** A cost as parts, with the ones you can't pay yet marked. */
function costParts(cost, pl) { return Object.entries(cost).map(([r, v]) => ({ text: `${v} ${r}`, no: pl.res[r] < v })); }
for (const type of CONFIG.buildMenu) {
  TIPS[`b_${type}`] = () => {
    const def = CONFIG.buildings[type], w = Game.world, lock = Build.locked(w, 0, type), cost = Build.cost(w.players[0], type);
    const size = def.wall ? `Each piece is 1 tile and costs ${Build.costText(cost)}.` : `${def.size[0]}x${def.size[1]} tiles.`;
    return { title: def.name, costs: costParts(cost, w.players[0]), text: def.desc, hint: lock || `${size} One builder takes ${def.buildSeconds} seconds${def.wall ? ' a piece' : ''}.` };
  };
}
// every kind of person a building can train, including promoted soldiers
const TRAIN_TYPES = [...new Set(['villager', ...Object.values(CONFIG.factions).map((f) => f.elite), ...Object.values(CONFIG.buildings).flatMap((d) => d.trains || []),
  ...Object.values(CONFIG.research).flatMap((r) => (r.promote ? Object.values(r.promote) : []))])];
for (const id of Object.keys(CONFIG.research)) {
  TIPS[`r_${id}`] = () => {
    const r = CONFIG.research[id], w = Game.world, pl = w.players[0], why = Research.why(w, 0, id);
    const busy = pl.researching[id] !== undefined;
    return { title: r.name, costs: costParts(r.cost, pl), text: r.desc, hint: busy ? 'Being researched now. Tap it in the line below to cancel and get the cost back.' : why || `Takes ${r.seconds} seconds.` };
  };
}
const RES_NAME = { food: 'food', wood: 'wood', gold: 'gold', stone: 'stone' };
const UNIT_INFO = {
  villager: 'Gathers food, wood, gold and stone, and carries it home.',
  monk: 'Heals your hurt people and horses. Tap an enemy to win them over to your side: it takes a few seconds of prayer, then the Monk must rest. Kings never change sides.',
  claymore: 'Highland elite. A fierce foot soldier with a great two-handed sword: cuts down other foot soldiers and buildings.',
  riverguard: 'River Kingdom elite. Heavy armour and a tall shield shrug off arrows; the long spear stops riders.',
  lancer: 'Steppe elite. A fast, armoured rider with a lance: runs down archers and siege weapons.',
  arbalester: 'Mountain elite. A heavy crossbow that hits hard and far, good against foot soldiers and riders alike.',
  king: 'The head of your house. If he dies, you lose. He can fight a little, but keep him safe, or garrison him in a Town Hall, Watch Tower or Castle.',
  militia: 'A cheap foot soldier with a sword and shield. Good against buildings.',
  spearman: 'Holds a long spear. Weak alone, but deadly against riders.',
  archer: 'Shoots arrows from a distance. Strong against foot soldiers; keep it behind them.',
  skirmisher: 'Throws javelins. Hard to hurt with arrows and strong against archers.',
  scout: 'A fast rider for exploring. Can hunt animals and lead an angry boar to your villagers.',
  swordsman: 'A tough foot soldier in mail with a broad sword. Strong against other foot soldiers.',
  pikeman: 'Carries a long pike. Tougher than a spearman and deadly against riders.',
  longbowman: 'Shoots a tall bow further and harder than an archer.',
  eliteSkirmisher: 'A tougher skirmisher with a helmet. Strong against archers.',
  lightRider: 'A quicker, tougher scout in leather armour.',
  knight: 'A heavily armoured rider with a lance. Strong and fast; good for raids.',
  paladin: 'The strongest rider, in full plate on an armoured horse.',
  horseArcher: 'Shoots arrows from horseback, and is quick to get away.',
  fishingBoat: 'Sails out to the fish in the water and brings them to a Dock. Tap fish with it selected. Cannot fight.',
  warGalley: 'A fighting ship with oars and a sail. Its archers shoot other ships, people on the shore and buildings by the water.',
  transportShip: 'Carries up to 10 people across the water. Tap it with people selected to send them aboard, then tap land to put them ashore. Cannot fight.',
  batteringRam: 'A roofed ram on wheels. Smashes buildings and gates; arrows barely hurt it. It cannot fight people.',
  catapult: 'Hurls stones over walls. Hurts everyone where the stone lands and is strong against buildings. Cannot shoot what is right next to it.',
  trebuchet: 'A huge siege engine. Must set up before it shoots and pack up before it moves. Wrecks buildings from very far; never shoots at people.',
};
const PROMOTED_FROM = {};
for (const r of Object.values(CONFIG.research)) if (r.promote) for (const k in r.promote) PROMOTED_FROM[r.promote[k]] = k;
for (let n = 1; n <= CONFIG.armies; n++) {
  TIPS[`army${n}`] = () => {
    const k = Game.world ? Game.armyUnits(n - 1).length : 0;
    return { title: `Army ${n}${k ? ` (${k})` : ''}`, text: 'Hold this button to keep the people you have selected as an army. Tap it to select them again; tap twice quickly to look at them.' };
  };
}
for (const r of ['food', 'wood', 'stone']) {
  const M = CONFIG.market;
  TIPS[`m_buy_${r}`] = () => {
    const pl = Game.world.players[0], c = Market.buyCost(pl, r);
    return { title: `Buy ${M.lot} ${r}`, costs: costParts({ gold: c }, pl), text: `Pay ${c} gold for ${M.lot} ${r}.`, hint: `Each purchase raises the price by ${M.step}. Prices drift back towards ${M.start} over time.` };
  };
  TIPS[`m_sell_${r}`] = () => {
    const pl = Game.world.players[0], g = Market.sellGain(pl, r);
    return { title: `Sell ${M.lot} ${r}`, costs: costParts({ [r]: M.lot }, pl), text: `Get ${g} gold for ${M.lot} ${r}.`, hint: `Each sale lowers the price by ${M.step}. A good way to turn spare food, wood or stone into gold.` };
  };
}
for (const type of TRAIN_TYPES) {
  TIPS[`t_${type}`] = () => {
    const w = Game.world, b = UI.selBuilding(), q = b ? b.queue.length : 0, def = CONFIG.units[type];
    const atk = Stats.attack(w, { kind: KIND.UNIT, type, owner: 0 }), rng = Stats.range(w, { kind: KIND.UNIT, type, owner: 0 });
    const stats = type === 'monk' ? `${def.hp} hit points. Wins people over from ${def.convertRange} tiles away, then rests ${def.restSeconds} seconds.` : def.range ? `Range ${rng}, attack ${atk}.` : `Attack ${atk}, ${def.hp} hit points.`;
    return { title: `Train ${def.name.toLowerCase()}`, costs: costParts(def.cost, w.players[0]), text: `${UNIT_INFO[type]} ${stats}`, hint: `Takes ${def.trainSeconds} seconds. Up to ${CONFIG.production.queueMax} can wait in line${q ? ` (${q} now)` : ''}. Needs room: ${w.players[0].pop}/${w.popCap(0)}.` };
  };
}
/** A small picture of a unit type in a team colour, for buttons and the training line. */
/** The cost under a button's picture: each resource icon with its amount. Long costs stack on two lines
    (and the picture shrinks a little) so they never spill into the next button. */
function costLabel(cost, btn) {
  const c = document.createElement('span'); c.className = 'c';
  const list = Object.entries(cost), digits = list.reduce((n, [, v]) => n + String(v).length, 0);
  // three costs of the same size (a Wonder): the icons side by side and the number once below
  if (list.length >= 3 && list.every(([, v]) => v === list[0][1])) {
    const icons = document.createElement('b');
    for (const [r] of list) { const ri = document.createElement('i'); ri.className = 'ico'; ri.style.backgroundImage = `url(${Art.icons[r]})`; icons.appendChild(ri); }
    const num = document.createElement('b'); num.textContent = `${list[0][1]} each`;
    c.appendChild(icons); c.appendChild(num); c.classList.add('stack');
    if (btn) btn.classList.add('tight');
    return c;
  }
  for (const [r, v] of list) {
    const pair = document.createElement('b'), ri = document.createElement('i');
    ri.className = 'ico'; ri.style.backgroundImage = `url(${Art.icons[r]})`;
    pair.appendChild(ri); pair.appendChild(document.createTextNode(String(v))); c.appendChild(pair);
  }
  if (list.length >= 3 || digits >= 5) { c.classList.add('stack'); if (btn) btn.classList.add('tight'); }
  return c;
}
const UnitIcons = {
  cache: {}, canvases: {},
  get(type, col, size = 64) {
    const key = `${type}|${col}|${size}`;
    return this.cache[key] || (this.cache[key] = this.canvas(type, col, size).toDataURL());
  },
  canvas(type, col, size = 64) {
    const key = `${type}|${col}|${size}`;
    if (this.canvases[key]) return this.canvases[key];
    const c = mkCanvas(size, size), g = c.getContext('2d');
    const def = CONFIG.units[type];
    if (def && def.naval) { const k = size / (type === 'fishingBoat' ? 50 : 76); g.setTransform(k, 0, 0, k, 0, 0); drawShip(g, size / k / 2, size / k * 0.76, { type, color: col, anim: 'idle', frame: 0, dir: 1, load: 0 }); }
    else if (def && def.siege) { const k = size / (type === 'trebuchet' ? 37 : 30) / SIEGE_SCALE[type]; g.setTransform(k, 0, 0, k, 0, 0); drawSiege(g, size / k / 2, size / k * 0.8, { type, color: col, anim: 'idle', frame: 0, dir: 2, packed: true }); }
    else if (def && def.cavalry) { const k = size / 44; g.setTransform(k, 0, 0, k, 0, 0); drawRider(g, size / k / 2, size / k * 0.94, { color: col, look: 1, anim: 'idle', frame: 0, dir: 2, kit: RIDER_KITS[type] || '' }); }
    else { const k = size / 40; g.setTransform(k, 0, 0, k, 0, 0); drawHuman(g, size / k / 2, size / k * 0.93, { color: col, sex: 0, look: 1, anim: 'idle', frame: 0, dir: 1, tool: '', carry: '', kit: KITS[type] || '' }); }
    return (this.canvases[key] = c);
  },
};

const Tooltip = {
  el: null, hideTimer: 0,
  render(info) {
    const el = this.el || (this.el = $('tooltip'));
    el.innerHTML = '';
    const b = document.createElement('b'); b.textContent = info.title; el.appendChild(b);
    if (info.cost) { const c = document.createElement('div'); c.className = 'cost'; c.textContent = info.cost; el.appendChild(c); }
    if (info.costs) {
      const c = document.createElement('div'); c.className = 'cost';
      info.costs.forEach((part, k) => {
        const sp = document.createElement('span'); sp.textContent = (k ? ', ' : 'Cost: ') + part.text + (part.no ? ' (not enough)' : '');
        if (part.no) sp.className = 'no';
        c.appendChild(sp);
      });
      el.appendChild(c);
    }
    const t = document.createElement('div'); t.textContent = info.text; el.appendChild(t);
    if (info.hint) { const h = document.createElement('div'); h.className = 'hint'; h.textContent = info.hint; el.appendChild(h); }
    el.hidden = false;
    return el;
  },
  place(el, x, y, prefer) {
    const W = window.innerWidth, H = window.innerHeight, w = el.offsetWidth, h = el.offsetHeight, m = 10;
    let left, top;
    if (prefer === 'right') { left = x; top = y - h / 2; }
    else if (prefer === 'below') { left = x - w / 2; top = y; }
    else { left = x - w / 2; top = y - h; }
    el.style.left = `${clamp(left, m, Math.max(m, W - w - m))}px`;
    el.style.top = `${clamp(top, m, Math.max(m, H - h - m))}px`;
  },
  show(key, anchor) {
    const f = TIPS[key];
    if (!f) return;
    clearTimeout(this.hideTimer);
    const el = this.render(f()), r = anchor.getBoundingClientRect();
    if (r.left < 140 && r.top > 60) this.place(el, r.right + 12, r.top + r.height / 2, 'right');
    else if (r.top < window.innerHeight / 2) this.place(el, r.left + r.width / 2, r.bottom + 10, 'below');
    else this.place(el, r.left + r.width / 2, r.top - 10, 'above');
  },
  showAt(info, x, y) {
    clearTimeout(this.hideTimer);
    const el = this.render(info);
    if (y - el.offsetHeight - 40 > 10) this.place(el, x, y - 40, 'above');
    else this.place(el, x, y + 40, 'below');
  },
  flash(key, anchor, ms = 2400) { this.show(key, anchor); this.hideTimer = setTimeout(() => this.hide(), ms); },
  hide() { clearTimeout(this.hideTimer); if (this.el) this.el.hidden = true; },
};

const UI = {
  last: {}, nextUpdate: 0, screenStack: [], cmdMode: '', bbKey: '', buildPage: 0,
  init() {
    // Chips are not buttons: a tap or a hold shows what they mean.
    for (const chip of document.querySelectorAll('#topbar .chip:not(.tap)')) {
      let timer = 0, held = false, pid = null;
      chip.addEventListener('pointerdown', (e) => {
        e.preventDefault(); pid = e.pointerId; held = false;
        timer = setTimeout(() => { held = true; Tooltip.show(chip.dataset.tip, chip); Sound.play('tick'); }, CONFIG.touch.tooltipMs);
      });
      const end = (e) => {
        if (e.pointerId !== pid) return;
        pid = null; clearTimeout(timer);
        if (held) Tooltip.hide(); else if (e.type === 'pointerup') { Tooltip.flash(chip.dataset.tip, chip); Sound.play('tick'); }
      };
      chip.addEventListener('pointerup', end);
      chip.addEventListener('pointercancel', end);
    }
    onTap($('pauseBtn'), () => Game.togglePause());
    onTap($('speedBtn'), () => Game.cycleSpeed());
    onTap($('menuBtn'), () => Game.openGameMenu());
    onTap($('homeBtn'), () => Game.goHome());
    onTap($('deselBtn'), () => { if (Game.world && Game.world.selection.length) { Game.select([]); Sound.play('deselect'); } });
    onTap($('selModeBtn'), () => { Input.setSelectMode(!Input.selectMode); UI.msg(Input.selectMode ? 'Select Mode on: drag one finger to draw a box. Two fingers move the map.' : 'Select Mode off: one finger moves the map again.', 2200); });
    onTap($('idleBtn'), () => Game.nextIdle());
    onTap($('cIdle'), () => Game.nextIdle());
    onTap($('cKing'), () => Game.findKing());
    onTap($('armyBtn'), () => Game.selectArmy());
    onTap($('stopBtn'), () => Game.stopSelected());
    onTap($('returnBtn'), () => Game.returnSelected());
    onTap($('deleteBtn'), () => Game.deleteSelected());
    onTap($('buildBtn'), () => { this.cmdMode = 'build'; this.buildPage = 0; this.showInfo(true); Tutorial.event('buildMenu'); });
    onTap($('pageBtn'), () => { this.buildPage = (this.buildPage + 1) % CONFIG.buildPages.length; Sound.play('tick'); this.showInfo(true); });
    onTap($('lockBtn'), () => Game.toggleGate(this.selBuilding()));
    onTap($('placeTurn'), () => Game.turnPlacement());
    onTap($('backBtn'), () => { this.cmdMode = ''; this.showInfo(true); });
    onTap($('rallyBtn'), () => { const b = this.selBuilding(); if (b) Game.startRally(b); });
    onTap($('ungarrisonBtn'), () => { const b = this.selBuilding(); if (b) Game.ungarrison(b); });
    onTap($('amoveBtn'), () => Game.startAim('amove'));
    onTap($('patrolBtn'), () => Game.startAim('patrol'));
    onTap($('stanceBtn'), () => Game.cycleStance());
    onTap($('formationBtn'), () => Game.cycleFormation());
    onTap($('garrisonBtn'), () => Game.startAim('garrison'));
    onTap($('unloadBtn'), () => Game.unloadSelected());
    onTap($('aimAlt'), () => Game.garrisonNearest());
    for (let n = 0; n < CONFIG.armies; n++) onHold($(`army${n + 1}`), () => Game.tapArmy(n), () => Game.saveArmy(n));
    onTap($('reseedBtn'), () => { const b = this.selBuilding(); if (b) Game.reseed(b); });
    onTap($('autoBtn'), () => Game.toggleAutoReseed());
    onTap($('placeYes'), () => Game.confirmPlacement());
    onTap($('placeNo'), () => Game.cancelPlacement());
    onTap($('aimNo'), () => { if (this.cmdMode === 'rally') Game.endRally(); else Game.endAim(); });
    onTap($('resumeBtn'), () => Game.resume('user'));
    onTap($('tutSkip'), () => Tutorial.finish(true));

    onTap($('mContinue'), () => Game.continueGame());
    onTap($('mNew'), () => this.openSetup());
    onTap($('mLoad'), () => this.openSaves('load'));
    onTap($('gmSave'), () => this.openSaves('save'));
    onTap($('gmLoad'), () => this.openSaves('load'));
    onTap($('svBack'), () => this.closeScreen());
    onTap($('mSettings'), () => this.openScreen('settings'));
    onTap($('mHowto'), () => this.openScreen('howto'));
    onTap($('setupBack'), () => this.closeScreen());
    onTap($('setupStart'), () => { this.closeAll(); Game.startGame(this.readSetup()); });
    onTap($('seedBtn'), () => { this.setup.seed = randomSeed(); this.renderSetup(); });
    onTap($('seedSameBtn'), () => { const last = Store.get('lastSetup', null); if (last) { this.setup.seed = last.seed; this.renderSetup(); } });
    onTap($('settingsClose'), () => this.closeScreen());
    onTap($('howtoClose'), () => this.closeScreen());
    onTap($('gmResume'), () => Game.closeGameMenu());
    onTap($('gmSettings'), () => this.openScreen('settings'));
    onTap($('gmVoice'), () => { NinjaVoice.set(!NinjaVoice.on); $('gmVoice').textContent = `Ninja voice: ${NinjaVoice.on ? 'On' : 'Off'}`; });
    onTap($('gmHowto'), () => this.openScreen('howto'));
    onTap($('gmRestart'), () => this.confirm('Restart this map?', 'You start again on the same map from the beginning. Progress in this game is lost.', 'Restart', () => {
      this.closeAll(); Game.startGame(Object.assign({}, Game.world.setup));
    }));
    onTap($('gmQuit'), () => { this.closeAll(); Game.quitToMenu(); });
    onTap($('gmResults'), () => this.showEnd());
    onTap($('endKeep'), () => this.closeScreen());
    onTap($('endMenu'), () => { this.closeAll(); Game.quitToMenu(); });
    onTap($('endNew'), () => { this.closeAll(); Game.quitToMenu(); this.openSetup(); });
    onTap($('wonderBar'), () => { const b = Game.world && Game.world.entities[+$('wonderBar').dataset.id]; if (b && !b.dead) { Game.lookAt(b.x, b.y); Sound.play('tap'); } });
    // touching the graph shows the numbers at that moment
    const chart = $('endChart');
    // a tap leaves the numbers showing; dragging moves them; tapping the same place again hides them
    const atX = (e) => e.clientX - chart.getBoundingClientRect().left;
    let down = null;
    chart.addEventListener('pointerdown', (e) => {
      chart.setPointerCapture(e.pointerId);
      down = { x: atX(e), had: this.chartX, moved: false };
      this.chartX = down.x; this.drawChart();
    });
    chart.addEventListener('pointermove', (e) => {
      if (!down) { if (e.pointerType === 'mouse') { this.chartX = atX(e); this.drawChart(); } return; }
      if (Math.abs(atX(e) - down.x) > 6) down.moved = true;
      this.chartX = atX(e); this.drawChart();
    });
    chart.addEventListener('pointerup', (e) => {
      if (down && !down.moved && down.had !== undefined && Math.abs(down.had - down.x) < 14) { this.chartX = undefined; this.drawChart(); }
      down = null;
    });
    chart.addEventListener('pointercancel', () => { down = null; });
    chart.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !down) { this.chartX = undefined; this.drawChart(); } });
    onTap($('cfNo'), () => this.closeScreen());
    onTap($('cfYes'), () => { const fn = this.confirmFn; this.closeScreen(); if (fn) fn(); });

    // settings
    onTap($('sSaver'), () => { Game.setSetting('saver', !Game.settings.saver); this.msg(Game.settings.saver ? 'Battery Saver on: 30 frames a second, fewer effects.' : 'Battery Saver off.'); });
    onTap($('sFps'), () => Game.setSetting('fps', !Game.settings.fps));
    onTap($('sFull'), () => Game.toggleFullscreen());
    onTap($('sTut'), () => { Store.set('tutorialDone', false); this.msg(Game.state === 'play' ? 'The tutorial will start when you close this menu.' : 'The tutorial will start with your next game.'); Tutorial.pending = true; });
    const vol = $('sVol');
    vol.addEventListener('input', () => { Game.setSetting('vol', +vol.value); });
    vol.addEventListener('change', () => Sound.play('tap'));
    for (const [id, k] of [['sMusic', 'music'], ['sNature', 'nature']]) { const r = $(id); r.addEventListener('input', () => Game.setSetting(k, +r.value)); }
  },
  /** Paints the generated icons and materials into the interface. */
  applyArt() {
    const root = document.documentElement.style;
    root.setProperty('--wood', `url(${Art.materials.wood})`);
    root.setProperty('--stone', `url(${Art.materials.stone})`);
    root.setProperty('--parch', `url(${Art.materials.parch})`);
    root.setProperty('--armyico', `url(${Art.icons.army})`);
    for (const el of document.querySelectorAll('.ico[data-icon]')) el.style.backgroundImage = `url(${Art.icons[el.dataset.icon]})`;
  },
  setIcon(el, name) { const i = el.querySelector('.ico'); if (i && i.dataset.icon !== name) { i.dataset.icon = name; i.style.backgroundImage = `url(${Art.icons[name]})`; } },
  setText(el, text) { if (el.textContent !== text) el.textContent = text; },
  update(now, force) {
    if (!force && now < this.nextUpdate) return;
    this.nextUpdate = now + 200;
    const w = Game.world, pl = w.players[0];
    this.setText($('cFood').lastElementChild, String(Math.floor(pl.res.food)));
    this.setText($('cWood').lastElementChild, String(Math.floor(pl.res.wood)));
    this.setText($('cGold').lastElementChild, String(Math.floor(pl.res.gold)));
    this.setText($('cStone').lastElementChild, String(Math.floor(pl.res.stone)));
    this.setText($('cPop').lastElementChild, `${pl.pop}/${w.popCap(0)}`);
    this.setText($('clock').firstElementChild, fmtTime(w.tick / CONFIG.sim.ticksPerSecond));
    this.setText($('speedBtn'), `${CONFIG.sim.speeds[Game.speedIdx]}x`);
    this.setIcon($('pauseBtn'), Game.paused.has('user') ? 'play' : 'pause');
    $('pauseBtn').setAttribute('aria-label', Game.paused.has('user') ? 'Resume' : 'Pause');
    $('deselBtn').classList.toggle('dim', !w.selection.length);
    const idle = Game.idleVillagers().length, ic = $('cIdle');
    this.setText(ic.lastElementChild, String(idle));
    ic.classList.toggle('zero', !idle); ic.classList.toggle('alert', idle > 0);
    $('idleBtn').classList.toggle('dim', !idle);
    const kc = $('cKing'), kingGame = Victory.kingOn(w);
    if (kc.hidden === kingGame) kc.hidden = !kingGame;
    if (kingGame) {
      const k = Victory.king(w, 0), pct = k ? Math.max(1, Math.round((100 * k.hp) / k.maxHp)) : 0;
      this.setText(kc.lastElementChild, !k ? 'Fallen' : k.inside >= 0 ? `${pct}% inside` : `${pct}%`);
      kc.classList.toggle('hurt', !!k && pct < 50); kc.classList.toggle('inside', !!k && k.inside >= 0);
    }
    let army = false;
    for (const u of w.units) if (u.owner === 0 && u.alive && isMilitaryType(u.type) && u.type !== 'king') { army = true; break; }
    $('armyBtn').classList.toggle('dim', !army);
    for (let n = 0; n < CONFIG.armies; n++) {
      const el = $(`army${n + 1}`), k = Game.armyUnits(n).length, badge = el.lastElementChild;
      el.classList.toggle('empty', !k);
      if (badge.hidden === (k > 0)) badge.hidden = k <= 0;
      this.setText(badge, String(k));
    }
    const pop = $('cPop');
    pop.classList.toggle('warn', pl.pop >= w.popCap(0));
    // the age, and how far an advance has got
    const nextId = `age${pl.age + 1}`, at = pl.researching[nextId] !== undefined ? w.entities[pl.researching[nextId]] : null;
    const ageText = at && at.queue[0] === nextId ? `${CONFIG.ages[pl.age - 1].name} → ${Math.floor((100 * at.trainT) / CONFIG.research[nextId].seconds)}%` : CONFIG.ages[pl.age - 1].name;
    this.setText($('ageChip').lastElementChild, ageText);
    // a standing Wonder's countdown
    const wb = $('wonderBar'), lead = w.over ? null : Victory.leading(w);
    if (!lead) { if (!wb.hidden) wb.hidden = true; }
    else {
      const o = w.players[lead.owner];
      this.setText(wb.lastElementChild, `${lead.owner === 0 ? 'Your Wonder' : `${o.name}'s Wonder`} ${fmtTime(Math.max(0, Victory.left(w, lead)))}`);
      if (wb.dataset.id !== String(lead.id)) {
        wb.dataset.id = String(lead.id);
        wb.style.borderColor = o.color.main;
        wb.firstElementChild.src = BuildArt.icon('wonder', o.style, 4);
        wb.setAttribute('aria-label', `${lead.owner === 0 ? 'Your' : `${o.name}'s`} Wonder: tap to look at it`);
      }
      if (wb.hidden) wb.hidden = false;
    }
    if (w.selection.length) this.showInfo(false);
    const fps = $('fps');
    fps.hidden = !Game.settings.fps;
    if (Game.settings.fps) this.setText(fps, `${Game.fps} FPS · ${View.dpr}x · ${Game.terr.liveCount()} chunks`);
  },
  /** Shows what is selected in the bottom panel; hides the panel when nothing is.
      Called again every few frames while something is selected, to keep it current. */
  showInfo(force) {
    const w = Game.world, box = $('info');
    const ents = w.selection.map((id) => w.entities[id]).filter((e) => e && !e.gone && !(e.dead && e.kind !== KIND.UNIT));
    this.renderCmds(ents);
    if (!ents.length) { box.hidden = true; this.infoSig = ''; return; }
    const e = ents[0], n = ents.length;
    box.hidden = false;
    let name, sub, stats = [], bar = null;
    if (n > 1) {
      const counts = {};
      let hp = 0, max = 0, carry = {};
      for (const u of ents) {
        const nm = this.nameOf(u);
        counts[nm] = (counts[nm] || 0) + 1;
        if (u.kind === KIND.UNIT) { hp += Math.max(0, u.hp); max += u.maxHp; if (u.carry) carry[u.carryRes] = (carry[u.carryRes] || 0) + u.carry; }
      }
      name = `${n} selected`;
      sub = Object.entries(counts).map(([k, v]) => `${v} ${v > 1 && !/(Sheep|Deer)$/.test(k) ? `${k}s` : k}`).join(' · ');
      bar = max ? { v: hp, max, cls: '', label: `${Math.ceil(hp)} / ${max}` } : null;
      const c = Object.entries(carry).map(([r, v]) => `${v} ${r}`).join(', ');
      if (c) stats.push(['Carrying', c]);
    } else if (e.kind === KIND.BUILDING) {
      const def = CONFIG.buildings[e.type], pl = w.players[e.owner], mine = e.owner === 0;
      name = def.name;
      const hp = Math.round(e.hp);
      bar = { v: hp, max: e.maxHp, cls: '', label: `${hp} / ${e.maxHp}` };
      if (e.progress < 1) {
        name = `${def.name} (building site)`;
        let n = 0;
        for (const u of w.units) if (u.alive && u.order && u.order.type === 'build' && u.order.target === e.id) n++;
        sub = !mine ? `Belongs to ${pl.name}${facOf(pl)}` : n ? `${n === 1 ? 'One villager is' : `${n} villagers are`} building it. More builders finish sooner.` : 'Nobody is building it. Select villagers, then tap it.';
        bar = { v: e.progress, max: 1, cls: 'res', label: `${Math.floor(e.progress * 100)}% built` };
        stats = [['Builders', n]];
      } else if (e.type === 'farm') {
        const F = CONFIG.farm, farmer = Build.farmerOk(w, e);
        sub = e.dry ? (mine ? `Spent: dry soil. Reseed it for ${F.reseedCost.wood} wood.` : 'Spent.')
          : !farmer ? 'Nobody is farming it. Select a villager, then tap it.'
            : e.grow >= 1 ? 'Ripe: the farmer is harvesting the wheat.' : e.grow >= 0.65 ? 'Growing well: the farmer tends the crop.' : e.grow >= 0.3 ? 'Sprouting: the farmer tends the rows.' : 'Bare soil: the farmer is planting.';
        bar = { v: e.amount, max: e.maxAmount, cls: 'res', label: `${Math.floor(e.amount)} food left` };
        stats = [['Farmer', farmer ? 'yes' : 'none'], ['Ripe crop', e.grow >= 1 ? `${e.batch} food` : `${Math.floor(e.grow * 100)}% grown`]];
        if (mine) stats.push(['Auto-reseed', pl.autoReseed ? 'on' : 'off']);
      } else {
        const what = {
          townHall: 'Trains villagers. Villagers drop off everything here.',
          house: 'Gives room for 5 more people.',
        }[e.type] || def.desc;
        sub = mine ? what : `Belongs to ${pl.name}${facOf(pl)}`;
        stats = [['Attack', def.attack ? Stats.attack(w, e) : undefined], ['Range', def.range ? Stats.range(w, e) : undefined], ['Armour', def.armor ? `${Stats.armor(w, e, 'melee')} / ${Stats.armor(w, e, 'pierce')}` : undefined], ['Housing', def.housing ? `+${def.housing}` : undefined], ['Inside', def.garrison ? `${e.garrison.length}/${Combat.capacity(e)}` : undefined]].filter((q) => q[1] !== undefined);
        if (def.gate) stats.push(['Gate', e.locked ? 'locked' : 'opens for you']);
        if (e.queue.length && CONFIG.research[e.queue[0]] && mine) sub = `Researching ${CONFIG.research[e.queue[0]].name}.`;
        if (def.dropoff) stats.unshift(['Takes', def.dropoff.join(', ')]);
        if (def.market && mine && e.progress >= 1) {
          sub = `Buy or sell ${CONFIG.market.lot} at a time. Gold price to buy now:`;
          stats = ['food', 'wood', 'stone'].map((r) => [r[0].toUpperCase() + r.slice(1), `${Market.buyCost(pl, r)} gold`]);
        }
      }
    } else if (e.kind === KIND.UNIT) {
      name = this.nameOf(e);
      sub = this.unitStatus(e, w);
      if (e.carcass) bar = { v: e.amount, max: e.maxAmount, cls: 'res', label: `${e.amount} food` };
      else bar = { v: Math.max(0, e.hp), max: e.maxHp, cls: '', label: `${Math.ceil(Math.max(0, e.hp))} / ${e.maxHp}` };
      if (!e.carcass) {
        const def = e.animal ? CONFIG.animals[e.type] : CONFIG.units[e.type];
        if (e.animal) stats = [['Food', def.food], ['Speed', def.speed]];
        else {
          const bonus = def.bonus ? ` +${Object.entries(def.bonus).map(([k, v]) => `${v} vs ${k === 'building' ? 'buildings' : k}`).join(', ')}` : '';
          stats = [['Attack', `${Stats.attack(w, e)}${bonus}`], ['Range', def.range ? Stats.range(w, e) : undefined], ['Armour', `${Stats.armor(w, e, 'melee')} / ${Stats.armor(w, e, 'pierce')}`], ['Speed', +e.speed.toFixed(2)]].filter((q) => q[1] !== undefined);
          if (def.packSeconds) stats.push(['Set up', e.packed === false ? 'yes' : 'packed']);
          if (e.type === 'monk') stats = [['Faith', (e.faith ?? 1) >= 1 ? 'ready' : `${Math.floor(e.faith * 100)}%`], ['Range', def.convertRange], ['Armour', `${Stats.armor(w, e, 'melee')} / ${Stats.armor(w, e, 'pierce')}`], ['Speed', +e.speed.toFixed(2)]];
          if (isMilitaryType(e.type) && e.owner === 0) stats.push(['Stance', CONFIG.stanceNames[e.stance]]);
        }
        if (e.type === 'boar') stats.splice(1, 0, ['Attack', def.attack]);
        if (e.type === 'villager') { const cap = Stats.carry(w, e.owner); stats.push(['Carry', e.carry ? `${e.carry}/${cap} ${e.carryRes}` : `0/${cap}`]); }
      }
    } else {
      const res = RES_OF[e.type];
      const species = ['Oak Tree', 'Pine Tree', 'Birch Tree', 'Snowy Pine', 'Dead Tree', 'Swamp Willow', 'Ashen Tree'];
      name = e.type === 'tree' ? (e.felled ? `Felled ${species[(e.variant >> 3) % 7].split(' ')[0].toLowerCase()}` : species[(e.variant >> 3) % 7]) : CONFIG.resources[e.type].name;
      sub = {
        tree: 'Villagers chop wood here. A Lumber Camp nearby saves walking.',
        gold: 'Villagers mine gold here. A Mining Camp nearby saves walking.',
        stone: 'Villagers mine stone here. A Mining Camp nearby saves walking.',
        berry: 'Villagers pick berries by hand. A Mill nearby saves walking.',
        fish: 'Villagers can fish here from the shore. Fishing boats come later.',
      }[e.type];
      bar = { v: e.amount, max: e.maxAmount, cls: 'res', label: `${e.amount} ${res}` };
    }
    this.setText($('iname'), name);
    this.setText($('isub'), sub);
    const hp = $('ihp');
    hp.hidden = !bar;
    if (bar) {
      const cls = `hp ${bar.cls}`;
      if (hp.className !== cls) hp.className = cls;
      hp.firstElementChild.style.width = `${(100 * bar.v) / Math.max(1, bar.max)}%`;
      this.setText(hp.lastElementChild, bar.label);
    }
    const st = $('istats'), sig = stats.map((q) => q.join(':')).join('|');
    if (st.dataset.sig !== sig) {
      st.dataset.sig = sig;
      st.innerHTML = '';
      for (const [k, v] of stats) { const sp = document.createElement('span'); sp.textContent = `${k} `; const b = document.createElement('b'); b.textContent = v; sp.appendChild(b); st.appendChild(sp); }
    }
    this.renderQueue(n === 1 && e.kind === KIND.BUILDING && e.owner === 0 ? e : null);
    const stage = e.kind === KIND.BUILDING ? (e.progress >= 1 ? `f${e.dry}${e.grow >= 1}` : e.progress < CONFIG.construction.stages[0] ? 'a' : 'b') : '';
    const pk = `${ents.map((q) => q.id).join('.')}|${e.kind === KIND.UNIT ? `${e.carcass}${e.owner}` : `${e.felled}${e.amount > 0}${stage}`}`;
    if (force || pk !== this.infoSig) {
      this.infoSig = pk;
      this.drawPortrait(e);
      this.renderGroup(n > 1 ? ents : []);
    } else if (n > 1) this.updateGroup(ents);
  },
  /** The people waiting to be trained: tap one to take it out of the line and get its cost back. */
  renderQueue(b) {
    const box = $('iqueue'), q = b ? b.queue : [];
    const sig = b ? `${b.id}|${q.length}|${b.housed ? 1 : 0}` : '';
    if (box.dataset.sig !== sig) {
      box.dataset.sig = sig;
      box.innerHTML = '';
      box.hidden = !q.length;
      if (!q.length) return;
      q.forEach((type, k) => {
        const bt = document.createElement('button');
        bt.style.backgroundImage = `url(${CONFIG.research[type] ? this.researchIcon(type, Game.world.players[0].color) : this.queueThumb(type)})`;
        bt.setAttribute('aria-label', `Cancel ${CONFIG.research[type] ? CONFIG.research[type].name : CONFIG.units[type].name} ${k + 1}`);
        if (k === 0) { bt.appendChild(document.createElement('i')); bt.appendChild(document.createElement('b')); }
        onTap(bt, () => Game.cancelTrain(b, k));
        box.appendChild(bt);
      });
      if (b.housed) { const n = document.createElement('div'); n.className = 'note'; n.textContent = 'Waiting for room: build a House.'; box.appendChild(n); }
    }
    if (q.length) {
      const first = box.firstElementChild, f = b.trainT / Production.seconds(q[0]);
      first.firstElementChild.style.width = `${Math.round(f * 34)}px`;
      this.setText(first.lastElementChild, `${Math.ceil(Production.left(b))}s`);
    }
  },
  queueThumb(type = 'villager') { return UnitIcons.get(type, Game.world.players[0].color.id, 60); },
  /** Your soldiers among the selection. */
  selMilitary() {
    const w = Game.world;
    if (!w) return [];
    return w.selection.map((id) => w.entities[id]).filter((u) => u && u.kind === KIND.UNIT && u.alive && u.owner === 0 && isMilitaryType(u.type));
  },
  /** Your selected ships. */
  selShips() {
    const w = Game.world;
    if (!w) return [];
    return w.selection.map((id) => w.entities[id]).filter((u) => u && u.kind === KIND.UNIT && u.alive && u.owner === 0 && u.naval);
  },
  nameOf(e) {
    if (e.kind === KIND.BUILDING) return CONFIG.buildings[e.type].name;
    if (e.kind !== KIND.UNIT) return e.type === 'tree' ? 'Tree' : CONFIG.resources[e.type].name;
    const def = e.animal ? CONFIG.animals[e.type] : CONFIG.units[e.type];
    return e.carcass ? `${def.name} carcass` : def.name;
  },
  unitStatus(u, w) {
    if (u.carcass) return 'Villagers can butcher it for food.';
    if (u.state === 'dying' || u.dead) return 'Fallen.';
    if (u.animal) {
      const mine = u.owner === 0, theirs = u.owner > 0;
      if (u.type === 'sheep') return mine ? 'Your sheep. Move it home, then tap it with villagers selected to butcher it.' : theirs ? `Belongs to ${w.players[u.owner].name}.` : 'Wild. Bring one of your people close to claim it.';
      if (u.type === 'deer') return u.state === 'flee' ? 'Running for its life!' : 'Runs away when hunted. Villagers throw spears from a distance.';
      return u.angry >= 0 ? 'Angry and charging!' : 'Fights back! Hunt it with several villagers, or lure it home with your scout.';
    }
    if (u.owner !== 0) return `Belongs to ${w.players[u.owner].name}${facOf(w.players[u.owner])}.`;
    const o = u.order, c = u.carry ? ` (carrying ${u.carry} ${u.carryRes})` : '';
    if (u.naval) {
      const n = u.cargo ? u.cargo.length : 0, cap = CONFIG.units[u.type].carries;
      if (o && o.type === 'unload') return `Sailing to the shore to land ${n} ${n === 1 ? 'person' : 'people'}.`;
      if (o && o.type === 'gather') return u.state === 'toDrop' ? `Taking ${u.carry} fish to the Dock.` : u.state === 'work' ? `Fishing (${u.carry} of ${CONFIG.units[u.type].carry} fish in the hold).` : `Sailing to the fish${u.carry ? ` with ${u.carry} fish` : ''}.`;
      if (o && (o.type === 'drop' || u.state === 'toDrop')) return `Taking ${u.carry} fish to the Dock.`;
      if (cap && !o) return n ? `Carrying ${n} of ${cap}. Tap land to put them ashore, or tap Unload.` : `Empty: carries up to ${cap}. Select people and tap this ship to send them aboard.`;
      if (o && o.type === 'move') return o.pickup ? 'Sailing to the shore to take people on board.' : cap && n ? `Sailing with ${n} of ${cap} on board.` : 'Sailing.';
      if (!o) return u.type === 'fishingBoat' && u.carry ? `Idle, with ${u.carry} fish in the hold.` : UNIT_INFO[u.type];
    }
    if (o && o.type === 'board') { const s = w.entities[o.target]; return `Going aboard the ${s ? CONFIG.units[s.type].name : 'ship'}.`; }
    if (!o) return u.type === 'villager' ? (u.carry ? `Idle, carrying ${u.carry} ${u.carryRes}.` : 'Idle. Tap a resource to put them to work.') : UNIT_INFO[u.type] || 'Waiting for orders.';
    if (o.type === 'move') return 'Walking.';
    if (o.type === 'attack') {
      const t = w.entities[o.target];
      const nm = !t ? 'the enemy' : t.kind === KIND.BUILDING ? `a ${CONFIG.buildings[t.type].name}` : t.animal ? `a ${CONFIG.animals[t.type].name.toLowerCase()}` : `a ${CONFIG.units[t.type].name.toLowerCase()}`;
      return u.state === 'strike' || u.state === 'aim' ? `Fighting ${nm}.` : `Going to attack ${nm}.`;
    }
    if (o.type === 'heal' || o.type === 'convert') {
      const t = w.entities[o.target], nm = t && CONFIG.units[t.type] ? `${o.type === 'heal' && t.owner === u.owner ? 'your' : 'a'} ${CONFIG.units[t.type].name.toLowerCase()}` : 'someone';
      if (o.type === 'heal') return u.state === 'pray' ? `Healing ${nm}${t ? ` (${Math.floor((t.hp / t.maxHp) * 100)}%)` : ''}.` : `Walking to heal ${nm}.`;
      if (u.state === 'rest') return `Resting before winning over ${nm}: ${Math.floor((u.faith || 0) * 100)}% ready.`;
      return u.state === 'pray' ? `Praying to win over ${nm}...` : `Walking to win over ${nm}.`;
    }
    if (o.type === 'amove') return 'Marching, ready to fight anyone on the way.';
    if (o.type === 'patrol') return 'On patrol, watching for enemies.';
    if (o.type === 'garrison') { const b = w.entities[o.target]; return `Going inside the ${b ? CONFIG.buildings[b.type].name : 'building'}.`; }
    if (o.type === 'repair') {
      const b = w.entities[o.target], nm = b ? CONFIG.buildings[b.type].name.toLowerCase() : 'building';
      if (u.state === 'work') return Combat.repairBlocked(w, u.owner, b) ? `Waiting for wood or stone to repair the ${nm}.` : `Repairing the ${nm}${b ? ` (${Math.floor((b.hp / b.maxHp) * 100)}%)` : ''}.`;
      return `Walking to repair the ${nm}.`;
    }
    if (o.type === 'drop' || u.state === 'toDrop') return `Taking ${u.carry} ${u.carryRes} to the drop-off.`;
    if (o.type === 'hunt' || u.job === 'hunt') {
      const t = w.entities[o.target];
      return t && t.alive ? `Hunting a ${CONFIG.animals[t.type].name.toLowerCase()}${c}.` : `Hunting${c}.`;
    }
    if (o.type === 'build') {
      const b = w.entities[o.target];
      const nm = b ? CONFIG.buildings[b.type].name.toLowerCase() : 'building';
      return u.state === 'work' ? `Building a ${nm}${b ? ` (${Math.floor(b.progress * 100)}%)` : ''}.` : `Walking to build a ${nm}.`;
    }
    if (o.type === 'farm') {
      const f = w.entities[o.target];
      if (u.state === 'toDrop') return `Taking ${u.carry} food to the drop-off.`;
      if (u.state !== 'work' && u.state !== 'farmStep') return `Walking to the farm${c}.`;
      if (f && f.dry) return 'Waiting for the farm to be replanted.';
      return f && f.grow >= 1 ? `Harvesting wheat${c}.` : `Tending the crop${c}.`;
    }
    if (o.type === 'gather') {
      if (u.state === 'work') {
        const t = w.entities[o.target];
        const what = { chop: 'Chopping wood', mine: t && t.type === 'gold' ? 'Mining gold' : 'Mining stone', forage: 'Picking berries', fish: 'Fishing from the shore', butcher: 'Butchering' }[u.job] || 'Working';
        return `${what}${c}.`;
      }
      return `Walking to work${c}.`;
    }
    return 'Busy.';
  },
  /** The one building of yours that is selected, if that is the selection. */
  selBuilding() {
    const w = Game.world;
    if (!w || w.selection.length !== 1) return null;
    const b = w.entities[w.selection[0]];
    return b && b.kind === KIND.BUILDING && b.owner === 0 && !b.dead ? b : null;
  },
  /** One training button per kind of person, drawn in the player's colour. */
  makeTrainButtons() {
    const w = Game.world, col = w.players[0].color, cm = $('cmds');
    if (this.tbKey === col.id) return;
    this.tbKey = col.id;
    for (const old of cm.querySelectorAll('.tbtn,.rbtn,.xbtn')) old.remove();
    for (const kind of ['buy', 'sell']) for (const r of ['food', 'wood', 'stone']) {
      const b = document.createElement('button');
      b.className = 'btn cost xbtn'; b.id = `m_${kind}_${r}`; b.dataset.tip = `m_${kind}_${r}`; b.setAttribute('aria-label', `${kind === 'buy' ? 'Buy' : 'Sell'} ${CONFIG.market.lot} ${r}`);
      const ic = document.createElement('i'); ic.className = 'ico'; ic.style.backgroundImage = `url(${Art.icons[`${kind}_${r}`]})`; b.appendChild(ic);
      const c = document.createElement('span'), pair = document.createElement('b'), gi = document.createElement('i'), num = document.createElement('span');
      c.className = 'c';
      gi.className = 'ico'; gi.style.backgroundImage = `url(${Art.icons.gold})`; pair.append(gi, num); c.appendChild(pair); b.appendChild(c);
      b.hidden = true;
      onTap(b, () => Game.trade(kind, r));
      cm.insertBefore(b, $('rallyBtn'));
    }
    for (const id of Object.keys(CONFIG.research)) {
      const r = CONFIG.research[id], b = document.createElement('button');
      b.className = 'btn cost rbtn'; b.id = `r_${id}`; b.dataset.tip = `r_${id}`; b.setAttribute('aria-label', r.name);
      const ic = document.createElement('i'); ic.className = 'ico'; ic.style.backgroundImage = `url(${this.researchIcon(id, col)})`; b.appendChild(ic);
      b.appendChild(costLabel(r.cost, b));
      b.hidden = true;
      onTap(b, () => { const s = this.selBuilding(); if (s) Game.train(s, id); });
      cm.insertBefore(b, $('rallyBtn'));
    }
    for (const type of TRAIN_TYPES) {
      const def = CONFIG.units[type], b = document.createElement('button');
      b.className = 'btn cost tbtn'; b.id = `t_${type}`; b.dataset.tip = `t_${type}`; b.setAttribute('aria-label', `Train ${def.name.toLowerCase()}`);
      const ic = document.createElement('i'); ic.className = 'ico'; ic.style.backgroundImage = `url(${UnitIcons.get(type, col.id)})`; b.appendChild(ic);
      b.appendChild(costLabel(def.cost, b));
      const badge = document.createElement('em'); badge.hidden = true; b.appendChild(badge);
      b.hidden = true;
      onTap(b, () => { const s = this.selBuilding(); if (s) Game.train(s, type); });
      cm.insertBefore(b, $('rallyBtn'));
    }
  },
  /** The picture on a research button: a promotion shows the new soldier with a gold chevron. */
  researchIcon(id, col) {
    const r = CONFIG.research[id];
    if (!r.promote) return Art.researchIcon(r.icon || 'promote');
    const key = `promo|${id}|${col.id}`;
    if (this.iconCache[key]) return this.iconCache[key];
    const to = Object.values(r.promote)[0], c = mkCanvas(64, 64), g = c.getContext('2d');
    const img = UnitIcons.canvas(to, col.id, 64);
    g.drawImage(img, 0, 0);
    g.fillStyle = '#e2b84a'; g.strokeStyle = '#3a2410'; g.lineWidth = 2;
    for (let q = 0; q < 2; q++) {
      const y = 22 - q * 8;
      g.beginPath(); g.moveTo(44, y + 10); g.lineTo(53, y); g.lineTo(62, y + 10); g.lineTo(62, y + 15); g.lineTo(53, y + 5); g.lineTo(44, y + 15); g.closePath(); g.fill(); g.stroke();
    }
    return (this.iconCache[key] = c.toDataURL());
  },
  iconCache: {},
  /** One button per building in the build menu, drawn in the player's colour (and the look of your age). */
  makeBuildButtons() {
    const w = Game.world, pl0 = w.players[0], col = pl0.style, age = pl0.age, key = `${col.id}|${age}`, cm = $('cmds');
    if (this.bbKey === key) return;
    this.bbKey = key;
    for (const old of cm.querySelectorAll('.bbtn')) old.remove();
    for (const type of CONFIG.buildMenu) {
      const def = CONFIG.buildings[type], b = document.createElement('button');
      b.className = 'btn bbtn'; b.id = `b_${type}`; b.dataset.tip = `b_${type}`; b.setAttribute('aria-label', `Build ${def.name}`);
      const ic = document.createElement('i'); ic.className = 'ico'; b.appendChild(ic);
      let url = BuildArt.iconIfReady(type, col, age);
      if (!url) {
        // an older age's picture stands in for a moment while the new one is drawn between frames
        for (let a = age - 1; a >= 1 && !url; a--) url = BuildArt.iconIfReady(type, col, a);
        if (url) ArtPrep.add(`i|${type}|${col.id}|${age}`, () => { const u = BuildArt.icon(type, col, age); if (this.bbKey === key) ic.style.backgroundImage = `url(${u})`; });
        else url = BuildArt.icon(type, col, age);
      }
      ic.style.backgroundImage = `url(${url})`;
      b.appendChild(costLabel(Build.cost(pl0, type), b));
      b.hidden = true;
      onTap(b, () => Game.startPlacement(type));
      cm.insertBefore(b, $('backBtn'));
    }
  },
  /** Command buttons at the bottom right; only the ones that can do something are shown. */
  renderCmds(ents) {
    const w = Game.world, pl = w.players[0];
    const own = ents.filter((e) => e.owner === 0 && (e.kind === KIND.UNIT ? e.alive : !e.dead));
    const units = own.filter((e) => e.kind === KIND.UNIT);
    const vills = units.filter((u) => u.type === 'villager'), boats = units.filter((u) => u.type === 'fishingBoat');
    const walkers = units.filter((u) => !u.naval), loaded = units.filter((u) => u.cargo && u.cargo.length);
    const b = own.length === 1 && own[0].kind === KIND.BUILDING ? own[0] : null, done = b && b.progress >= 1;
    const mil = units.filter((u) => isMilitaryType(u.type));
    if (this.cmdMode === 'build' && !vills.length) this.cmdMode = '';
    if ((this.cmdMode === 'amove' || this.cmdMode === 'patrol') && !mil.length) this.cmdMode = '';
    if (this.cmdMode === 'garrison' && !walkers.length) this.cmdMode = '';
    const mode = this.cmdMode;
    this.makeBuildButtons();
    this.makeTrainButtons();
    const list = [];
    const page = CONFIG.buildPages[this.buildPage] || CONFIG.buildPages[0];
    const trains = done && CONFIG.buildings[b.type].trains ? Research.trains(w, b) : null, studies = done ? Research.list(w, b) : [];
    const pageList = page.list.filter((t) => t !== 'wonder' || Victory.wonderOn(w));
    if (mode === 'build') { for (const type of pageList) list.push(`b_${type}`); list.push('pageBtn', 'backBtn'); }
    else if (mode === '') {
      if (vills.length) list.push('buildBtn');
      if (trains) for (const t of trains) list.push(`t_${t}`);
      for (const id of studies) list.push(`r_${id}`);
      if (done && CONFIG.buildings[b.type].market) for (const kind of ['buy', 'sell']) for (const r of ['food', 'wood', 'stone']) list.push(`m_${kind}_${r}`);
      if (trains) list.push('rallyBtn');
      if (done && CONFIG.buildings[b.type].gate) list.push('lockBtn');
      if (done && b.garrison.length) list.push('ungarrisonBtn');
      if (done && b.type === 'farm') { if (b.dry) list.push('reseedBtn'); list.push('autoBtn'); }
      if (mil.length) list.push('amoveBtn', 'patrolBtn', 'stanceBtn', 'formationBtn');
      if (walkers.length) list.push('garrisonBtn');
      if (loaded.length) list.push('unloadBtn');
      if (units.length) list.push('stopBtn');
      if (vills.length || boats.length) list.push('returnBtn');
      // your King cannot be deleted: that would lose the game at a tap
      if (own.length && !own.some((e) => e.type === 'king')) list.push('deleteBtn');
    }
    const cm = $('cmds'), on = new Set(list);
    for (const el of cm.children) { const show = on.has(el.id); if (el.hidden === show) el.hidden = !show; }
    list.forEach((id, k) => { const el = $(id); if (el.style.order !== String(k)) el.style.order = String(k); });
    const any = list.length > 0;
    if (cm.hidden === any) cm.hidden = !any;
    $('hud').classList.toggle('cmds', any);
    const cc = Math.max(1, Math.min(window.innerWidth <= 420 ? 1 : window.innerWidth <= 820 ? 2 : 3, list.length));
    if (this.cc !== cc) { this.cc = cc; document.documentElement.style.setProperty('--cc', String(cc)); }
    // states of the buttons that are showing
    if (on.has('returnBtn')) $('returnBtn').classList.toggle('dim', !vills.some((u) => u.carry > 0) && !boats.some((u) => u.carry > 0));
    if (on.has('unloadBtn')) { const badge = $('unloadBtn').lastElementChild; badge.hidden = false; this.setText(badge, String(loaded.reduce((n, s) => n + s.cargo.length, 0))); }
    if (mode === 'build') {
      for (const type of pageList) {
        const el = $(`b_${type}`), lock = !!Build.locked(w, 0, type), short = !lock && !!Build.missing(pl, Build.cost(pl, type));
        el.classList.toggle('locked', lock); el.classList.toggle('short', short);
      }
      this.setText($('pageBtn').lastElementChild, CONFIG.buildPages[(this.buildPage + 1) % CONFIG.buildPages.length].name.toUpperCase());
    }
    if (trains) {
      for (const type of trains) {
        const t = $(`t_${type}`), q = b.queue.filter((x) => x === type).length, badge = t.lastElementChild, d = CONFIG.units[type];
        t.classList.toggle('short', !!Build.missing(pl, d.cost));
        if (badge.hidden === (q > 0)) badge.hidden = q <= 0;
        this.setText(badge, String(q));
      }
      $('rallyBtn').classList.toggle('on', !!b.rally);
    }
    for (const id of studies) {
      const el = $(`r_${id}`), r = CONFIG.research[id], busy = pl.researching[id] !== undefined, why = !busy && !!Research.why(w, 0, id);
      el.classList.toggle('busy', busy); el.classList.toggle('locked', why);
      el.classList.toggle('short', !busy && !why && !!Build.missing(pl, r.cost));
    }
    if (on.has('m_buy_food')) {
      for (const r of ['food', 'wood', 'stone']) {
        const bb = $(`m_buy_${r}`), sb = $(`m_sell_${r}`), bc = Market.buyCost(pl, r), sg = Market.sellGain(pl, r);
        this.setText(bb.querySelector('.c span'), String(bc)); this.setText(sb.querySelector('.c span'), `+${sg}`);
        bb.classList.toggle('short', pl.res.gold < bc); sb.classList.toggle('short', pl.res[r] < CONFIG.market.lot);
      }
    }
    if (on.has('lockBtn')) {
      this.setIcon($('lockBtn'), b.locked ? 'lock' : 'unlock');
      this.setText($('lockBtn').lastElementChild, b.locked ? 'SHUT' : 'OPEN');
      $('lockBtn').classList.toggle('on', !!b.locked);
    }
    if (on.has('ungarrisonBtn')) { const badge = $('ungarrisonBtn').lastElementChild; badge.hidden = false; this.setText(badge, String(b.garrison.length)); }
    if (on.has('stanceBtn')) {
      const s = mil[0].stance, f = mil[0].formation;
      this.setText($('stanceBtn').lastElementChild, { aggressive: 'AGGR', defensive: 'DEF', stand: 'HOLD', passive: 'PASS' }[s]);
      $('stanceBtn').classList.toggle('on', s !== 'aggressive');
      this.setText($('formationBtn').lastElementChild, f.toUpperCase());
    }
    if (on.has('garrisonBtn')) $('garrisonBtn').classList.toggle('dim', !w.buildings.some((q) => !q.dead && q.owner === 0 && Combat.room(q) > 0));
    if (on.has('reseedBtn')) $('reseedBtn').classList.toggle('short', !!Build.missing(pl, CONFIG.farm.reseedCost));
    if (on.has('autoBtn')) { $('autoBtn').classList.toggle('on', pl.autoReseed); $('autoBtn').setAttribute('aria-pressed', pl.autoReseed ? 'true' : 'false'); }
    const pb = $('placeBar'), rb = $('aimBar'), aim = mode === 'rally' || mode === 'amove' || mode === 'patrol' || mode === 'garrison';
    $('hud').classList.toggle('placing', mode === 'place' || aim);
    const barsBefore = pb.hidden + rb.hidden * 2;
    if (pb.hidden === (mode === 'place')) pb.hidden = mode !== 'place';
    if (rb.hidden === aim) rb.hidden = !aim;
    if (barsBefore !== pb.hidden + rb.hidden * 2) Game.fitLeftbar();
    if (aim) {
      const rb2 = mode === 'rally' ? w.entities[Game.rallying] : null;
      const who = rb2 && rb2.kind === KIND.BUILDING && CONFIG.buildings[rb2.type].trains[0] !== 'villager' ? 'soldiers' : 'villagers';
      this.setText($('aimText'), { rally: `Tap where new ${who} should go.`, amove: 'Tap where to march. They fight anyone on the way.', patrol: 'Tap the far end of the patrol.', garrison: 'Tap a building to go inside, or tap Nearest.' }[mode]);
      const alt = $('aimAlt');
      if (alt.hidden === (mode === 'garrison')) alt.hidden = mode !== 'garrison';
    }
    if (mode === 'place') this.renderPlaceBar();
  },
  renderPlaceBar() {
    const P = Game.placing;
    if (!P) return;
    const def = CONFIG.buildings[P.type], t = $('placeText');
    let text;
    if (P.wall) {
      const n = P.okTiles, cost = {}, one = Build.cost(Game.world.players[0], P.type);
      for (const k in one) cost[k] = one[k] * n;
      text = P.why ? `${def.name}: ${P.why}` : P.tiles.length < 2 && !P.dragged
        ? `${def.name}: drag one finger from where the wall starts to where it ends. Use two fingers to move the map.`
        : `${def.name}: ${n} piece${n === 1 ? '' : 's'}, total cost ${Build.costText(cost)}.${P.note ? ` Red pieces are left out: ${P.note}` : ''} Tap Build here.`;
    } else text = P.why ? `${def.name}: ${P.why}` : `${def.name}: drag it, or tap the ground, then tap Build here.`;
    this.setText(t, text);
    t.classList.toggle('bad', !!P.why);
    $('placeYes').classList.toggle('dim', !!P.why);
    const turn = $('placeTurn');
    if (turn.hidden === !!def.turn) { turn.hidden = !def.turn; Game.fitLeftbar(); }
  },
  renderGroup(ents) {
    const box = $('igroup');
    box.innerHTML = '';
    box.hidden = !ents.length;
    if (!ents.length) return;
    const max = ents.length > 8 ? 7 : 8;
    for (const e of ents.slice(0, max)) {
      const b = document.createElement('button'), c = document.createElement('canvas'), bar = document.createElement('i');
      c.width = 72; c.height = 72;
      b.appendChild(c); b.appendChild(bar); b.dataset.id = e.id;
      b.setAttribute('aria-label', this.nameOf(e));
      this.paintThumb(c, e);
      onTap(b, () => { Game.select([e.id]); });
      box.appendChild(b);
    }
    if (ents.length > max) { const m = document.createElement('div'); m.className = 'more'; m.textContent = `+${ents.length - max}`; box.appendChild(m); }
    this.updateGroup(ents);
  },
  updateGroup(ents) {
    for (const b of $('igroup').children) {
      if (!b.dataset.id) continue;
      const e = Game.world.entities[+b.dataset.id], f = e && e.maxHp ? clamp(e.hp / e.maxHp, 0, 1) : 1;
      const bar = b.lastElementChild, wv = `${Math.round(f * 100)}%`;
      if (bar.style.width !== wv) { bar.style.width = wv; bar.style.right = 'auto'; bar.style.background = f > 0.5 ? '#6ad84e' : f > 0.25 ? '#e8c43a' : '#e0452c'; }
    }
  },
  paintThumb(c, e) {
    const g = c.getContext('2d');
    g.fillStyle = '#3a4a22'; g.fillRect(0, 0, c.width, c.height);
    if (e.kind === KIND.UNIT) UnitArt.portrait(g, e, Game.world, c.width, c.height);
    else this.drawSprite(g, e, c.width, c.height);
  },
  drawPortrait(e) {
    const cv = $('portrait'), g = cv.getContext('2d'), W = cv.width, H = cv.height, w = Game.world;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    const bg = g.createRadialGradient(W / 2, H * 0.4, 10, W / 2, H / 2, W * 0.75);
    if (e.kind === KIND.FISH) { bg.addColorStop(0, '#5d9aa6'); bg.addColorStop(1, '#173a4e'); }
    else { bg.addColorStop(0, '#8fb35a'); bg.addColorStop(1, '#2c3f1a'); }
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (e.kind === KIND.UNIT) { UnitArt.portrait(g, e, w, W, H); return; }
    this.drawSprite(g, e, W, H);
  },
  drawSprite(g, e, W, H) {
    const w = Game.world;
    if (e.type === 'farm') {
      const src = BuildArt.icon('farm', w.players[e.owner].style), im = new Image();
      im.onload = () => g.drawImage(im, W * 0.05, H * 0.05, W * 0.9, H * 0.9);
      im.src = src;
      return;
    }
    const sp = Art.spriteFor(e, w);
    const s = Math.min((W * 0.9) / sp.w, (H * 0.9) / sp.h) * (e.kind === KIND.FISH ? 1.1 : 1);
    const ox = (W - sp.w * s) / 2, oy = (H - sp.h * s) / 2 + (e.kind === KIND.BUILDING ? H * 0.06 : 0);
    g.drawImage(sp.c, ox, oy, sp.w * s, sp.h * s);
    if (e.kind === KIND.BUILDING && sp.banners) {
      const bn = Art.bannersFor(w.players[e.owner].style);
      for (const b of sp.banners) {
        const f = bn[b.kind][0];
        g.drawImage(f.c, ox + (sp.ax + b.x * sp.s - f.ax) * s, oy + (sp.ay + b.y * sp.s - f.ay) * s, f.w * s, f.h * s);
      }
    }
  },
  /** The big banner when you reach a new age, with what it unlocks. */
  ageBanner(age) {
    const box = $('ageBanner'), A = CONFIG.ages[age - 1];
    this.setText($('ageName'), A.name);
    const blds = CONFIG.buildMenu.filter((t) => CONFIG.buildings[t].age === age).map((t) => CONFIG.buildings[t].name);
    const trainable = new Set();
    for (const d of Object.values(CONFIG.buildings)) for (const t of d.trains || []) trainable.add(t);
    const units = [...trainable].filter((t) => CONFIG.units[t].age === age).map((t) => CONFIG.units[t].name);
    const promos = [];
    for (const r of Object.values(CONFIG.research)) if (r.promote && r.age === age) for (const [f, t] of Object.entries(r.promote)) promos.push(`${CONFIG.units[f].name} to ${CONFIG.units[t].name}`);
    const parts = [];
    if (blds.length) parts.push(`New buildings: ${blds.join(', ')}.`);
    if (units.length) parts.push(`New soldiers: ${units.join(', ')}.`);
    if (promos.length) parts.push(`Promotions: ${promos.join(', ')}.`);
    parts.push('New upgrades are ready in your buildings.');
    this.setText($('ageNew'), parts.join(' '));
    const cv = $('ageCrest'), g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(Art.ageCrest(age, Game.world.players[0].color), 0, 0, cv.width, cv.height);
    box.classList.remove('out'); box.hidden = false;
    clearTimeout(this.ageT1); clearTimeout(this.ageT2);
    this.ageT1 = setTimeout(() => box.classList.add('out'), CONFIG.ageBanner.seconds * 1000);
    this.ageT2 = setTimeout(() => { box.hidden = true; box.classList.remove('out'); }, CONFIG.ageBanner.seconds * 1000 + 650);
  },
  /** A short message at the top. With onTap it can be tapped (for example to look at an attack). */
  msg(text, ms = 2600, tap) {
    const box = $('messages');
    // the same words already showing: keep that one up a little longer instead of stacking another
    for (const o of box.children) if (o.textContent === text && o.style.opacity !== '0' && !tap) { clearTimeout(o._t); o._t = setTimeout(() => { o.style.opacity = '0'; setTimeout(() => o.remove(), 450); }, ms); return; }
    const m = document.createElement('div');
    m.className = tap ? 'msg link alarm' : 'msg'; m.textContent = text;
    if (tap) onTap(m, () => { tap(); m.remove(); });
    box.appendChild(m);
    while (box.children.length > 3) box.firstElementChild.remove();
    m._t = setTimeout(() => { m.style.opacity = '0'; setTimeout(() => m.remove(), 450); }, ms);
  },
  /* ---------- screens ---------- */
  openScreen(id) {
    const top = this.screenStack[this.screenStack.length - 1];
    if (top) $(top).hidden = true;
    this.screenStack.push(id);
    $(id).hidden = false;
    if (id === 'settings') this.renderSettings();
    if (id === 'saves') this.renderSaves();
    Tooltip.hide();
  },
  /* ---------- saved games ---------- */
  openSaves(mode) { this.saveMode = mode; this.saveDone(''); this.openScreen('saves'); },
  saveDone(text, bad) { const el = $('svDone'); el.textContent = text; el.hidden = !text; el.classList.toggle('bad', !!bad); },
  /** The list of saved games: in load mode every saved game, newest first; in save mode the six slots. */
  renderSaves() {
    const save = this.saveMode === 'save', list = $('svList');
    $('svTitle').textContent = save ? 'Save game' : 'Load a game';
    const infos = save ? Save.SLOTS.map((k) => Save.info(k) || { key: k, name: Save.slotName(k), empty: true }) : Save.all();
    let note = save ? 'Tap Save here to keep this game in a slot. Your latest game is also saved by itself every minute.'
      : infos.length ? 'Tap Load to go back to a saved game.' : 'There are no saved games yet. While you play, your game is saved by itself every minute, and you can save it in a slot from the menu.';
    if (Store.state === 'blocked') note = 'This browser is not letting the game save (some private windows do this). Saved games are kept only until this page is closed.';
    $('svNote').textContent = note;
    list.textContent = '';
    for (const s of infos) {
      const row = document.createElement('div');
      row.className = `slot${s.empty ? ' empty' : ''}${s.key === 'save' ? ' auto' : ''}`;
      const st = document.createElement('div');
      st.className = 'st';
      const line = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; st.appendChild(e); };
      line('b', s.name);
      if (s.empty) line('span', 'Empty');
      else {
        line('span', [s.house, s.age, `${s.time} played`].filter(Boolean).join(' · ') + (s.result ? ` · ${s.result === 'won' ? 'won' : 'lost'}` : ''));
        line('small', `${s.map}, ${s.rivals} · saved ${Save.when(s.at)}`);
        if (!s.kept) line('small', 'Kept only until this page is closed', 'warn');
      }
      row.appendChild(st);
      const sb = document.createElement('div');
      sb.className = 'sb';
      const btn = (label, cls, fn, aria) => { const b = document.createElement('button'); b.className = `btn ${cls}`; b.textContent = label; if (aria) b.setAttribute('aria-label', aria); onTap(b, fn); sb.appendChild(b); return b; };
      if (save) btn('Save here', 'gold', () => this.saveSlot(s.key));
      else btn('Load', 'gold', () => this.loadSlot(s.key));
      if (!s.empty) btn('Delete', 'del red', () => this.deleteSlot(s.key), `Delete ${s.name}`);
      row.appendChild(sb);
      list.appendChild(row);
    }
  },
  saveSlot(key) {
    const name = Save.slotName(key);
    const go = () => {
      const r = Save.write(key);
      if (r === 'ok') { this.saveDone(`Your game is saved in ${name}.`); Sound.play('researched'); }
      else if (r === 'mem') { this.saveDone(`Saved in ${name} for now, but this browser will forget it when the page is closed.`, true); Sound.play('researched'); }
      else if (r === 'full') { this.saveDone('There is not enough room to save here. Delete an old saved game, then try again.', true); Sound.play('denied'); }
      else { this.saveDone('There is no game to save.', true); Sound.play('denied'); }
      this.renderSaves();
    };
    if (Save.info(key)) this.confirm(`Replace ${name}?`, `The game saved in ${name} will be replaced by this one.`, 'Replace', go);
    else go();
  },
  loadSlot(key) {
    const d = Save.load(key);
    if (!d) { this.saveDone('That saved game could not be read.', true); Sound.play('denied'); this.renderSaves(); return; }
    const go = () => { this.closeAll(); Game.loadGame(key); };
    const auto = Save.load('save');
    if (Game.state === 'play') this.confirm('Load this game?', 'Your current game will be replaced. Save it in a slot first if you want to keep it.', 'Load', go);
    else if (key !== 'save' && auto && !auto.over && auto.savedAt !== d.savedAt) this.confirm('Load this game?', 'It replaces your unfinished game (the one Continue opens). To keep that game, continue it and save it in a slot first.', 'Load', go);
    else go();
  },
  deleteSlot(key) {
    const name = Save.slotName(key);
    this.confirm(`Delete ${name}?`, key === 'save' ? 'Your autosaved game will be gone for good, and Continue will have nothing to open.' : `The game saved in ${name} will be gone for good.`, 'Delete', () => {
      Store.del(key);
      if (key === 'save') { $('mContinue').hidden = true; Game.bgIsSave = false; }
      this.saveDone(`${name} was deleted.`);
      Sound.play('delete');
      this.renderSaves();
    });
  },
  closeScreen() {
    const id = this.screenStack.pop();
    if (id) $(id).hidden = true;
    const top = this.screenStack[this.screenStack.length - 1];
    if (top) $(top).hidden = false;
    else Game.screensClosed();
  },
  closeAll() {
    while (this.screenStack.length) $(this.screenStack.pop()).hidden = true;
  },
  confirm(title, text, yes, fn) {
    $('cfTitle').textContent = title; $('cfText').textContent = text; $('cfYes').textContent = yes;
    this.confirmFn = fn;
    this.openScreen('confirm');
  },
  loadProgress(f) { $('loadBar').style.width = `${Math.round(clamp(f, 0, 1) * 100)}%`; },
  /* ---------- the end of the game ---------- */
  showEnd() {
    const w = Game.world, o = w && w.over;
    if (!o) return;
    this.chartX = undefined;
    const t = $('endTitle');
    t.textContent = o.win ? 'Victory!' : 'Defeat';
    t.className = o.win ? 'win' : 'lose';
    $('endWhy').textContent = this.endWhy(w, o);
    this.endTable(w, o);
    this.endKind = this.endKind || 'g';
    this.endSeg();
    $('endKeep').textContent = o.win ? 'Keep playing' : 'Watch the realm';
    $('gmResults').hidden = false;
    if (this.screenStack[this.screenStack.length - 1] !== 'endScreen') this.openScreen('endScreen');
    requestAnimationFrame(() => this.drawChart());
  },
  endWhy(w, o) {
    const time = fmtTime(o.t / CONFIG.sim.ticksPerSecond);
    if (o.why === 'wonder') return o.win ? `Your Wonder stood for ten minutes. The realm is yours after ${time}.` : `${w.players[o.by].name} kept a Wonder standing for ten minutes. Their realm rules after ${time}.`;
    if (o.why === 'king') return o.win ? `Every rival King has fallen. Yours is the last crown standing after ${time}.` : `Your King has been killed. Your house fell after ${time}.`;
    return o.win ? `Every rival house has fallen. You won by conquest after ${time}.` : `You have no soldiers and no buildings that train people left. Your realm fell after ${time}.`;
  },
  endTable(w, o) {
    const head = ['Player', ['food', 'Food gathered'], ['wood', 'Wood gathered'], ['gold', 'Gold gathered'], ['stone', 'Stone gathered'], 'Villagers', 'Soldiers', 'Kills', 'Losses', 'Razed', 'Age'];
    const tb = $('endTable');
    tb.innerHTML = '';
    const tr = document.createElement('tr');
    for (const h of head) {
      const th = document.createElement('th');
      if (Array.isArray(h)) { const i = document.createElement('i'); i.className = 'ico'; i.style.backgroundImage = `url(${Art.icons[h[0]]})`; i.title = h[1]; i.setAttribute('aria-label', h[1]); th.appendChild(i); }
      else th.textContent = h;
      tr.appendChild(th);
    }
    tb.appendChild(tr);
    const winner = o.why === 'wonder' ? (o.win ? 0 : o.by) : o.win ? 0 : -1;
    for (const pl of w.players) {
      const row = document.createElement('tr'), s = pl.stats, g = s.gathered;
      const who = document.createElement('td'), box = document.createElement('div');
      box.className = 'who';
      const dot = document.createElement('i'); dot.className = 'dot'; dot.style.background = pl.color.main;
      const nm = document.createElement('span'); nm.textContent = pl.name;
      const fc = document.createElement('small'); fc.className = 'fac'; fc.textContent = CONFIG.factions[pl.faction] ? CONFIG.factions[pl.faction].name.split(' ')[0] : '';
      box.append(dot, nm, fc);
      const tagText = pl.id === winner ? 'Winner' : pl.defeated ? 'Defeated' : '';
      if (tagText) { const tag = document.createElement('span'); tag.className = `tag${pl.id === winner ? ' win' : ''}`; tag.textContent = tagText; box.appendChild(tag); }
      who.appendChild(box);
      row.appendChild(who);
      const cells = [g.food, g.wood, g.gold, g.stone, s.villagers, s.trained, pl.kills, pl.losses, s.razed, CONFIG.ages[pl.age - 1].name.split(' ')[0]];
      for (const v of cells) { const td = document.createElement('td'); td.textContent = typeof v === 'number' ? String(Math.round(v)) : v; row.appendChild(td); }
      tb.appendChild(row);
    }
  },
  endSeg() {
    const box = $('endSeg');
    box.innerHTML = '';
    for (const [k, label] of [['g', 'Resources gathered'], ['v', 'Villagers'], ['m', 'Soldiers']]) {
      const b = document.createElement('button');
      b.className = `btn${this.endKind === k ? ' on' : ''}`;
      b.textContent = label;
      onTap(b, () => { this.endKind = k; this.endSeg(); this.drawChart(); Sound.play('tick'); });
      box.appendChild(b);
    }
  },
  /** The economy graph: one line per player over the game. Each line has its own dash and end
      marker and is named at its end, so it never depends on colour alone. hx: a touched point. */
  drawChart(hx = this.chartX) {
    const w = Game.world, cv = $('endChart');
    if (!w || !w.hist || $('endScreen').hidden) return;
    const W = cv.clientWidth, Hh = cv.clientHeight;
    if (!W || !Hh) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(Hh * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, Hh);
    const H = w.hist, ts = H.t, data = H[this.endKind], P = w.players.length;
    const ink = '#3b2510', soft = '#6a4a24';
    const L = 46, R = 124, T = 12, B = 24, pw = Math.max(40, W - L - R), ph = Math.max(30, Hh - T - B);
    const tMax = Math.max(60, ts[ts.length - 1] || 0);
    let vMax = 1;
    for (const s of data) for (const v of s) if (v > vMax) vMax = v;
    // everything counted here is a whole number, so the scale never steps by less than one
    const step = Math.max(1, niceStep(vMax / 4)), top = Math.max(step, Math.ceil(vMax / step) * step);
    const X = (t) => L + (t / tMax) * pw, Y = (v) => T + ph - (v / top) * ph;
    g.font = '12px system-ui, sans-serif'; g.textBaseline = 'middle';
    // hairline grid and the scale
    g.lineWidth = 1; g.strokeStyle = 'rgba(80,50,20,0.18)'; g.fillStyle = soft; g.textAlign = 'right';
    for (let k = 0; k * step <= top + 1e-6; k++) {
      const v = k * step, y = Math.round(Y(v)) + 0.5;
      g.beginPath(); g.moveTo(L, y); g.lineTo(L + pw, y); g.stroke();
      g.fillText(v >= 10000 ? `${Math.round(v / 1000)}k` : String(Math.round(v)), L - 6, y);
    }
    // time marks every half minute, minute, 2, 5, 10... minutes, whichever gives about six
    const marks = [0.5, 1, 2, 5, 10, 15, 20, 30, 60], mStep = marks.find((m) => tMax / 60 / m <= 6) || 60;
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (let k = 0; k * mStep * 60 <= tMax + 1e-6; k++) {
      const m = k * mStep;
      g.fillText(m === 0 ? '0' : m < 1 ? `${Math.round(m * 60)} s` : `${+m.toFixed(1)} min`, X(m * 60), T + ph + 6);
    }
    const dashes = [[], [9, 4], [2.5, 3.5], [12, 4, 3, 4]];
    const ends = [];
    for (let p = 0; p < P; p++) {
      const s = data[p], col = w.players[p].color.main;
      if (!s || !s.length) continue;
      g.lineJoin = 'round'; g.lineCap = 'round';
      const path = () => { g.beginPath(); s.forEach((v, n) => { const x = X(ts[n]), y = Y(v); if (n) g.lineTo(x, y); else g.moveTo(x, y); }); };
      g.setLineDash(dashes[p % 4]);
      path(); g.strokeStyle = 'rgba(36,22,10,0.85)'; g.lineWidth = 4.5; g.stroke();
      path(); g.strokeStyle = col; g.lineWidth = 2.5; g.stroke();
      g.setLineDash([]);
      const ex = X(ts[s.length - 1]), ey = Y(s[s.length - 1]);
      this.chartMark(g, p, ex, ey, col);
      ends.push({ p, x: ex, y: ey, v: s[s.length - 1] });
    }
    // names at the line ends, nudged apart, with a leader line when moved
    ends.sort((a, b) => a.y - b.y || a.p - b.p);
    const gap = 16, yLo = T + 6, yHi = T + ph + 4;
    for (const e of ends) e.ly = clamp(e.y, yLo, yHi);
    for (let k = 1; k < ends.length; k++) if (ends[k].ly < ends[k - 1].ly + gap) ends[k].ly = ends[k - 1].ly + gap;
    // if that pushed the last names off the bottom, slide the whole stack up
    if (ends.length && ends[ends.length - 1].ly > yHi) {
      ends[ends.length - 1].ly = yHi;
      for (let k = ends.length - 2; k >= 0; k--) if (ends[k].ly > ends[k + 1].ly - gap) ends[k].ly = ends[k + 1].ly - gap;
    }
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = 'bold 12px system-ui, sans-serif';
    for (const e of ends) {
      const ly = e.ly, lx = L + pw + 12;
      if (Math.abs(ly - e.y) > 2 || lx - e.x > 14) { g.strokeStyle = 'rgba(59,37,16,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(e.x + 6, e.y); g.lineTo(lx - 3, ly); g.stroke(); }
      g.fillStyle = ink;
      g.fillText(`${this.shortName(w.players[e.p])} ${Math.round(e.v)}`, lx, ly);
    }
    // a touched moment: a line through it and everyone's numbers then
    if (hx !== undefined && ts.length) {
      const tAt = clamp(((hx - L) / pw) * tMax, 0, tMax);
      let n = 0;
      for (let k = 0; k < ts.length; k++) if (Math.abs(ts[k] - tAt) < Math.abs(ts[n] - tAt)) n = k;
      const x = Math.round(X(ts[n])) + 0.5;
      g.strokeStyle = 'rgba(59,37,16,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, T); g.lineTo(x, T + ph); g.stroke();
      const rows = w.players.map((pl, p) => ({ p, name: this.shortName(pl), v: data[p] ? data[p][n] : 0 })).sort((a, b) => b.v - a.v);
      g.font = '12px system-ui, sans-serif';
      const bw = 150, bh = 22 + rows.length * 17, bx = x + 10 + bw > L + pw ? x - 10 - bw : x + 10, by = T + 4;
      g.fillStyle = 'rgba(253,246,228,0.96)'; g.strokeStyle = 'rgba(59,37,16,0.7)';
      g.beginPath(); g.roundRect ? g.roundRect(bx, by, bw, bh, 6) : g.rect(bx, by, bw, bh); g.fill(); g.stroke();
      g.fillStyle = ink; g.textAlign = 'left'; g.font = 'bold 12px system-ui, sans-serif';
      g.fillText(fmtTime(ts[n]), bx + 10, by + 11);
      g.font = '12px system-ui, sans-serif';
      rows.forEach((r, k) => {
        const yy = by + 28 + k * 17;
        this.chartMark(g, r.p, bx + 14, yy, w.players[r.p].color.main);
        g.fillStyle = ink; g.textAlign = 'left'; g.fillText(r.name, bx + 26, yy);
        g.textAlign = 'right'; g.fillText(String(Math.round(r.v)), bx + bw - 10, yy);
      });
    }
  },
  /** A different shape for each player: circle, square, triangle, diamond. */
  chartMark(g, p, x, y, col) {
    g.fillStyle = col; g.strokeStyle = 'rgba(36,22,10,0.9)'; g.lineWidth = 1.5;
    g.beginPath();
    const r = 5, k = p % 4;
    if (k === 0) g.arc(x, y, r, 0, TAU);
    else if (k === 1) g.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
    else if (k === 2) { g.moveTo(x, y - r * 1.1); g.lineTo(x + r, y + r * 0.8); g.lineTo(x - r, y + r * 0.8); g.closePath(); }
    else { g.moveTo(x, y - r * 1.15); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.15); g.lineTo(x - r, y); g.closePath(); }
    g.fill(); g.stroke();
  },
  shortName(pl) { return pl.id === 0 ? 'You' : pl.name.replace(/^House /, ''); },
  /* ---------- new game setup ---------- */
  openSetup() {
    const last = Store.get('lastSetup', null);
    this.setup = Object.assign(defaultSetup(), last || {}, { seed: randomSeed() });
    $('seedSameBtn').hidden = !last;
    this.renderSetup();
    this.openScreen('setup');
  },
  renderSetup() {
    const s = this.setup;
    const seg = (id, items, key) => {
      const box = $(id);
      box.innerHTML = '';
      for (const [value, label] of items) {
        const b = document.createElement('button');
        b.className = `btn${s[key] === value ? ' on' : ''}`;
        b.textContent = label;
        onTap(b, () => { s[key] = value; this.renderSetup(); });
        box.appendChild(b);
      }
    };
    seg('optFaction', CONFIG.factionOrder.map((k) => [k, CONFIG.factions[k].name]).concat([['random', 'Random']]), 'faction');
    $('optFactionNote').textContent = factionNote(s.faction);
    seg('optSize', Object.entries(CONFIG.map.sizeNames).map(([k, v]) => [k, `${v} ${CONFIG.map.sizes[k]}`]), 'size');
    seg('optType', Object.entries(CONFIG.map.typeNames), 'mapType');
    seg('optOpp', [[1, '1'], [2, '2'], [3, '3']], 'opponents');
    seg('optDiff', Object.entries(CONFIG.difficulties), 'difficulty');
    seg('optWin', Object.entries(CONFIG.victoryTypes), 'victory');
    seg('optReveal', Object.entries(CONFIG.revealModes), 'reveal');
    $('optWinNote').textContent = CONFIG.victoryNotes[s.victory] || '';
    $('optRevealNote').textContent = CONFIG.revealNotes[s.reveal] || '';
    seg('optRes', Object.entries(CONFIG.startResources).map(([k, v]) => [k, v.name]), 'startRes');
    seg('optPop', CONFIG.population.limits.map((n) => [n, String(n)]), 'popLimit');
    const col = $('optColor');
    col.innerHTML = '';
    for (const c of CONFIG.players.colors) {
      const b = document.createElement('button');
      b.className = `sw${s.colorId === c.id ? ' on' : ''}`;
      b.style.background = `radial-gradient(circle at 35% 30%, ${c.light}, ${c.main} 55%, ${c.dark})`;
      b.setAttribute('aria-label', c.name);
      onTap(b, () => { s.colorId = c.id; this.renderSetup(); });
      col.appendChild(b);
    }
    $('seedOut').textContent = String(s.seed);
  },
  readSetup() { const s = Object.assign({}, this.setup); Store.set('lastSetup', s); return s; },
  renderSettings() {
    const st = Game.settings;
    const tog = (id, on) => { const b = $(id); b.textContent = on ? 'On' : 'Off'; b.classList.toggle('on', on); };
    tog('sSaver', st.saver); tog('sFps', st.fps);
    $('sVol').value = st.vol; $('sVolOut').textContent = String(st.vol);
    $('sMusic').value = st.music; $('sMusicOut').textContent = String(st.music);
    $('sNature').value = st.nature; $('sNatureOut').textContent = String(st.nature);
    const canFull = Game.canFullscreen();
    $('sFullRow').hidden = !canFull;
    if (canFull) tog('sFull', Game.isFullscreen());
  },
};

/** A round step (1, 2 or 5 times a power of ten) near v, for chart scales. */
function niceStep(v) {
  if (!(v > 0)) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e;
}
function randomSeed() { return 100000 + Math.floor(Math.random() * 900000); }
function defaultSetup() {
  return { faction: 'highland', size: 'small', mapType: 'river', opponents: 1, difficulty: 'normal', victory: 'wonder', reveal: 'hidden', colorId: 'blue', startRes: 'standard', popLimit: CONFIG.population.defaultLimit, seed: randomSeed() };
}

/* ----------------------------- touch tutorial ----------------------------- */
const Tutorial = {
  steps: [
    { id: 'pan', need: 160, title: 'Move the camera', text: 'Drag one finger across the map. Flick it and the view glides on.' },
    { id: 'zoom', need: 0.2, title: 'Zoom', text: 'Pinch two fingers apart to zoom in, or together to zoom out.' },
    { id: 'minimap', need: 0, title: 'Minimap', text: 'Tap or drag on the minimap in the bottom-left corner to jump across the land.' },
    { id: 'home', need: 0, title: 'Back home', text: 'Tap the Town Hall button on the left edge to fly back to your Town Hall.' },
    { id: 'selectUnit', need: 0, title: 'Select', text: 'Tap one of your villagers. To pick several, hold a finger still for a moment, then drag a box around them.' },
    { id: 'move', need: 0, title: 'Move', text: 'With villagers selected, tap open ground to send them there.' },
    { id: 'gatherCmd', need: 0, title: 'Gather', text: 'With villagers selected, tap a tree, berry bush or mine. They work until their hands are full.' },
    { id: 'gather', need: 0, title: 'Drop off', text: 'Full villagers carry their load to the Town Hall by themselves, then go back to work. Wait for the first delivery.' },
    { id: 'placed', need: 0, title: 'Build', text: 'Select a villager and tap the hammer button (bottom right). Pick the House, drag it to a green spot, then tap Build here.' },
    { id: 'train', need: 0, title: 'Train', text: 'Tap your Town Hall, then the villager button to train a new villager for 50 food.' },
  ],
  i: -1, active: false, progress: 0, pending: false,
  maybeStart() {
    if (Store.get('tutorialDone', false)) return;
    this.pending = false; this.active = true; this.i = 0; this.progress = 0; this.show();
  },
  show() {
    const s = this.steps[this.i];
    $('tutorial').hidden = false; $('hud').classList.add('tut');
    $('tutTitle').textContent = `${s.title}  (${this.i + 1}/${this.steps.length})`;
    $('tutText').textContent = s.text;
    const dots = $('tutDots');
    dots.innerHTML = '';
    this.steps.forEach((_, k) => { const d = document.createElement('i'); if (k <= this.i) d.className = 'on'; dots.appendChild(d); });
  },
  event(kind, amount = 0) {
    if (!this.active) return;
    const s = this.steps[this.i];
    if (s.id !== kind) return;
    this.progress += amount;
    if (this.progress < s.need) return;
    this.progress = 0; this.i++;
    Sound.play('step');
    if (this.i >= this.steps.length) this.finish(false);
    else this.show();
  },
  finish(skipped) {
    this.active = false;
    $('tutorial').hidden = true; $('hud').classList.remove('tut');
    Store.set('tutorialDone', true);
    UI.msg(skipped ? 'Tutorial skipped. You can turn it back on in Settings.' : 'Tutorial complete. The realm is yours to explore!', 3200);
  },
  hide() { this.active = false; $('tutorial').hidden = true; $('hud').classList.remove('tut'); },
};
