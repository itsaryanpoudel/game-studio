'use strict';
/* =====================================================================
   STONEHOLD — an original medieval real-time strategy game for iPad.
   Sections: Config · Util · Map · Camera · Input · Entities ·
             Pathfinding · Renderer (art, terrain, frame) · UI · Audio ·
             Save · Main
   ===================================================================== */

/* =============================== CONFIG ============================== */
const CONFIG = {
  saveVersion: 4,
  sim: { ticksPerSecond: 20, speeds: [1, 1.5, 2] },
  tile: { w: 64, h: 32, elevationPx: 16 },
  camera: { zoomMin: 0.6, zoomMax: 1.8, zoomStart: 1, friction: 0.9, minSpeed: 0.015, menuDriftPxPerSec: 16 },
  touch: { tapSlop: 10, longPressMs: 300, doubleTapMs: 320, pickRadius: 24, tooltipMs: 450 },
  render: {
    chunkPx: 256, chunkPad: 2, chunkBudgetMs: 6, maxChunks: 150,
    dprMax: 2, dprReduced: 1.5, lowFps: 40, saverFps: 30, spriteScale: 2, overviewScale: 8,
  },
  autosaveSeconds: 60,
  map: {
    sizes: { small: 80, medium: 120, large: 160 },
    sizeNames: { small: 'Small', medium: 'Medium', large: 'Large' },
    typeNames: { river: 'River', plains: 'Plains', lakes: 'Lakes', forest: 'Forest' },
    maxElevation: 3,
    startRadius: 0.36,            // fraction of map size from the centre
    startFlatRadius: 8,           // flat ground around each Town Hall
    startClearRadius: 7,          // no forest this close to a Town Hall
    river: { minWidth: 3, maxWidth: 6, minCrossings: 2, fordHalfLength: 2.5, avoidStart: 15, meander: 0.12 },
    forestCover: { river: 0.20, plains: 0.12, lakes: 0.16, forest: 0.42 },
    hills: { river: 0.9, plains: 0.65, lakes: 0.85, forest: 1.0 },
    lakes: { river: 1, plains: 2, lakes: 0, forest: 2 },   // 0 = scale with map area
    lakeTilesPerLake: 1500,
    neutral: { goldTilesPer: 2100, stoneTilesPer: 2900, berryTilesPer: 3200, minStartDist: 18 },
    // Every player gets the same resources at the same distances.
    // angle = degrees from the direction that points at the map centre.
    startLayout: [
      { res: 'berry', tiles: 6, dist: 7, angle: 55 },
      { res: 'gold', tiles: 7, dist: 8.5, angle: -40 },
      { res: 'stone', tiles: 5, dist: 9.5, angle: 135 },
      { res: 'gold', tiles: 4, dist: 15, angle: -115 },
      { res: 'stone', tiles: 4, dist: 16, angle: 100 },
      { res: 'woodline', trees: 32, dist: 11.5, angle: 180 },
      { res: 'straggler', trees: 3, dist: 5.5, angle: 0 },
      { res: 'pond', radius: 3.4, dist: 17, angle: -165, mapType: 'lakes' },
    ],
    // Animals near every start, placed the same way for each player.
    animalLayout: [
      { animal: 'sheep', count: 2, dist: 7.5, angle: 95 },
      { animal: 'sheep', count: 2, dist: 8, angle: -95 },
      { animal: 'sheep', count: 2, dist: 18, angle: 40 },
      { animal: 'sheep', count: 2, dist: 18.5, angle: -60 },
      { animal: 'deer', count: 3, dist: 15.5, angle: 155 },
      { animal: 'deer', count: 3, dist: 19, angle: -140 },
      { animal: 'boar', count: 1, dist: 13.5, angle: -20 },
      { animal: 'boar', count: 1, dist: 17, angle: 70 },
    ],
    neutralAnimals: { deerHerdTilesPer: 1800, sheepPairTilesPer: 2600, minStartDist: 22 },
  },
  resources: {
    berry: { name: 'Berry Bush', food: 125 },
    sheep: { name: 'Sheep', food: 100 },
    deer: { name: 'Deer', food: 140 },
    boar: { name: 'Wild Boar', food: 340 },
    fish: { name: 'Fish', food: 200 },
    tree: { name: 'Tree', wood: 100 },
    gold: { name: 'Gold Mine', gold: 800 },
    stone: { name: 'Stone Mine', stone: 350 },
  },
  startResources: {
    standard: { name: 'Standard', food: 200, wood: 200, gold: 100, stone: 200 },
    high: { name: 'High', food: 500, wood: 500, gold: 300, stone: 300 },
    veryhigh: { name: 'Very high', food: 1000, wood: 1000, gold: 1000, stone: 1000 },
  },
  startUnits: { villagers: 3, scouts: 1 },
  population: { limits: [50, 75, 100, 150, 200], defaultLimit: 100 },
  combat: {
    highGroundBonus: 0.25, minDamage: 1,
    scanSeconds: 0.5,             // how often idle soldiers look around for enemies
    leash: 7,                     // defensive units chase this far from where they stood, then go back
    strikeAt: 0.32,               // seconds into a swing when the blow lands
    alertSeconds: 12, alertRadius: 12,   // one "under attack" message per place and time
    garrisonHeal: 0.5,            // hit points a second for people inside a building
    arrowsPerGarrison: 3,         // one more Town Hall arrow for every 3 people inside (5 more at most)
  },
  projectiles: {
    arrow: { speed: 10, arc: 0.55, hitRadius: 0.5 },
    javelin: { speed: 8, arc: 0.4, hitRadius: 0.5 },
    spear: { speed: 9, arc: 0.6, hitRadius: 0.6 },
    stuckSeconds: 3,              // a missed arrow stays in the ground this long
  },
  fog: { updateTicks: 5, exploredAlpha: 0.5 },
  // Repairs cost half the building's price for all the hit points, and go at half its build speed.
  repair: { costFactor: 0.5, speed: 0.5 },
  damage: { fire: 0.5, heavyFire: 0.25 },
  stances: ['aggressive', 'defensive', 'stand', 'passive'],
  stanceNames: { aggressive: 'Aggressive', defensive: 'Defensive', stand: 'Stand ground', passive: 'Passive' },
  formations: ['line', 'box', 'spread'],
  formationNames: { line: 'Line', box: 'Box', spread: 'Spread' },
  armies: 4,
  ages: [
    { id: 1, name: 'Hearth Age' },
    { id: 2, name: 'Banner Age', cost: { food: 500 }, seconds: 130 },
    { id: 3, name: 'Keep Age', cost: { food: 800, gold: 200 }, seconds: 160 },
    { id: 4, name: 'Crown Age', cost: { food: 1000, gold: 800 }, seconds: 190 },
  ],
  ageAdvanceNeedsBuildings: 2,
  buildings: {
    townHall: { name: 'Town Hall', age: 1, size: [4, 4], cost: { wood: 275, stone: 100 }, hp: 2400, garrison: 15, housing: 5, buildSeconds: 150, trains: ['villager'],
      attack: 5, range: 6, reload: 2, sight: 8, armor: { melee: 3, pierce: 5 }, extraNeedsAge: 3,
      desc: 'Trains villagers, accepts all resources, advances ages and fires arrows at enemies.' },
    house: { name: 'House', age: 1, size: [2, 2], cost: { wood: 25 }, hp: 550, housing: 5, buildSeconds: 25, sight: 2, armor: { melee: 0, pierce: 7 },
      desc: 'Gives room for 5 more people.' },
    mill: { name: 'Mill', age: 1, size: [2, 2], cost: { wood: 100 }, hp: 600, dropoff: ['food'], buildSeconds: 35, armor: { melee: 1, pierce: 7 },
      desc: 'Villagers drop off food here. Unlocks farms. Build it near berry bushes or farms.' },
    lumberCamp: { name: 'Lumber Camp', age: 1, size: [2, 2], cost: { wood: 100 }, hp: 600, dropoff: ['wood'], buildSeconds: 35, armor: { melee: 1, pierce: 7 },
      desc: 'Villagers drop off wood here. Build it next to a forest.' },
    miningCamp: { name: 'Mining Camp', age: 1, size: [2, 2], cost: { wood: 100 }, hp: 600, dropoff: ['gold', 'stone'], buildSeconds: 35, armor: { melee: 1, pierce: 7 },
      desc: 'Villagers drop off gold and stone here. Build it next to a mine.' },
    barracks: { name: 'Barracks', age: 1, size: [3, 3], cost: { wood: 175 }, hp: 1200, buildSeconds: 50, sight: 5, armor: { melee: 0, pierce: 7 }, trains: ['militia', 'spearman'],
      desc: 'Trains foot soldiers: Militia, who are good against buildings, and Spearmen, who beat horsemen.' },
    dock: { name: 'Dock', age: 1, size: [3, 3], cost: { wood: 150 }, hp: 1500, onShore: true, dropoff: ['food'], desc: 'Builds boats; fish drop-off.' },
    palisade: { name: 'Palisade', age: 1, size: [1, 1], cost: { wood: 2 }, hp: 250, desc: 'Cheap wall.' },
    farm: { name: 'Farm', age: 1, needs: 'mill', size: [3, 3], cost: { wood: 60 }, hp: 480, food: 250, buildSeconds: 15, walkable: true, armor: { melee: 0, pierce: 0 },
      desc: 'One farmer grows and harvests 250 food. Put it next to a Mill or the Town Hall for short walks.' },
    archeryRange: { name: 'Archery Range', age: 1, size: [3, 3], cost: { wood: 175 }, hp: 1200, buildSeconds: 50, sight: 5, armor: { melee: 0, pierce: 7 }, trains: ['archer', 'skirmisher'],
      desc: 'Trains Archers, who shoot foot soldiers from afar, and Skirmishers, who beat archers.' },
    stable: { name: 'Stable', age: 1, size: [3, 3], cost: { wood: 175 }, hp: 1200, buildSeconds: 50, sight: 5, armor: { melee: 0, pierce: 7 }, trains: ['scout'],
      desc: 'Trains Scouts: fast riders for exploring, raiding and running down archers.' },
    blacksmith: { name: 'Blacksmith', age: 2, size: [3, 3], cost: { wood: 150 }, hp: 1500, desc: 'Attack and armour upgrades.' },
    market: { name: 'Market', age: 2, size: [4, 4], cost: { wood: 175 }, hp: 1800, desc: 'Buy and sell resources.' },
    watchTower: { name: 'Watch Tower', age: 2, size: [1, 1], cost: { wood: 25, stone: 125 }, hp: 1000, attack: 5, range: 8, desc: 'Fires arrows.' },
    stoneWall: { name: 'Stone Wall', age: 2, size: [1, 1], cost: { stone: 5 }, hp: 1800, desc: 'Strong wall.' },
    gate: { name: 'Gate', age: 2, size: [1, 4], cost: { stone: 30 }, hp: 2700, desc: 'Opens for its owner; can be locked.' },
    castle: { name: 'Castle', age: 3, size: [4, 4], cost: { stone: 650 }, hp: 4800, garrison: 20, attack: 11, range: 8, desc: 'Strong arrows; trains the elite unit.' },
    monastery: { name: 'Monastery', age: 3, size: [3, 3], cost: { wood: 175 }, hp: 2100, desc: 'Trains monks.' },
    siegeWorkshop: { name: 'Siege Workshop', age: 3, size: [4, 4], cost: { wood: 200 }, hp: 1500, desc: 'Builds siege weapons.' },
    university: { name: 'University', age: 3, size: [4, 4], cost: { wood: 200 }, hp: 2100, desc: 'Building and siege upgrades.' },
    wonder: { name: 'Wonder', age: 4, size: [5, 5], cost: { wood: 1000, gold: 1000, stone: 1000 }, hp: 4800, victorySeconds: 600, desc: 'Defend it for 10 minutes to win.' },
  },
  units: {
    // cls: what a unit counts as for bonus damage (bonus: { class: extra damage })
    villager: { name: 'Villager', cost: { food: 50 }, trainSeconds: 25, hp: 25, attack: 3, range: 0, speed: 0.8, armor: { melee: 0, pierce: 0 }, carry: 10,
      radius: 0.2, huntDamage: 4, huntRange: 3, huntReload: 1.4, reload: 2, sight: 4, cls: ['villager'] },
    militia: { name: 'Militia', cost: { food: 60, gold: 20 }, trainSeconds: 21, hp: 45, attack: 5, range: 0, speed: 0.9, armor: { melee: 0, pierce: 1 }, bonus: { building: 3 },
      reload: 2, sight: 4, radius: 0.22, cls: ['infantry'] },
    spearman: { name: 'Spearman', cost: { food: 35, wood: 25 }, trainSeconds: 22, hp: 45, attack: 3, range: 0, speed: 1.0, armor: { melee: 0, pierce: 0 }, bonus: { cavalry: 15 },
      reload: 3, sight: 4, radius: 0.22, cls: ['infantry', 'spear'] },
    swordsman: { name: 'Swordsman', age: 3, cost: { food: 60, gold: 20 }, hp: 60, attack: 9, range: 0, speed: 0.9, armor: { melee: 1, pierce: 1 }, bonus: { infantry: 3 } },
    archer: { name: 'Archer', cost: { wood: 25, gold: 45 }, trainSeconds: 35, hp: 30, attack: 4, range: 4, speed: 0.96, armor: { melee: 0, pierce: 0 }, bonus: { infantry: 2 },
      reload: 2, sight: 6, radius: 0.22, cls: ['archer'], shot: 'arrow' },
    skirmisher: { name: 'Skirmisher', cost: { food: 25, wood: 35 }, trainSeconds: 22, hp: 30, attack: 2, range: 4, speed: 0.96, armor: { melee: 0, pierce: 3 }, bonus: { archer: 4 },
      reload: 3, sight: 6, radius: 0.22, cls: ['archer'], shot: 'javelin' },
    scout: { name: 'Scout', cost: { food: 80 }, trainSeconds: 30, hp: 45, attack: 3, range: 0, speed: 1.5, armor: { melee: 0, pierce: 2 }, radius: 0.3, reload: 2, sight: 7, cavalry: true, cls: ['cavalry'] },
    knight: { name: 'Knight', age: 3, cost: { food: 60, gold: 75 }, hp: 100, attack: 10, range: 0, speed: 1.35, armor: { melee: 2, pierce: 2 }, bonus: { archer: 4 } },
    horseArcher: { name: 'Horse Archer', age: 3, cost: { wood: 40, gold: 60 }, hp: 50, attack: 6, range: 4, speed: 1.4, armor: { melee: 1, pierce: 0 } },
    monk: { name: 'Monk', age: 3, cost: { gold: 100 }, hp: 30, attack: 0, range: 9, speed: 0.7, armor: { melee: 0, pierce: 0 } },
    batteringRam: { name: 'Battering Ram', age: 3, cost: { wood: 160, gold: 75 }, hp: 175, attack: 4, range: 0, speed: 0.5, armor: { melee: 0, pierce: 0 }, bonus: { building: 125 }, arrowResist: 0.9 },
    catapult: { name: 'Catapult', age: 3, cost: { wood: 160, gold: 135 }, hp: 50, attack: 40, range: 7, speed: 0.6, armor: { melee: 0, pierce: 6 }, splash: 1 },
    trebuchet: { name: 'Trebuchet', age: 4, cost: { wood: 200, gold: 200 }, hp: 150, attack: 200, range: 16, speed: 0.8, armor: { melee: 2, pierce: 8 }, buildingsOnly: true },
    fishingBoat: { name: 'Fishing Boat', cost: { wood: 75 }, hp: 60, attack: 0, range: 0, speed: 1.2, armor: { melee: 0, pierce: 4 } },
    warGalley: { name: 'War Galley', cost: { wood: 90, gold: 30 }, hp: 120, attack: 6, range: 5, speed: 1.4, armor: { melee: 0, pierce: 6 } },
    transportShip: { name: 'Transport Ship', cost: { wood: 125 }, hp: 100, attack: 0, range: 0, speed: 1.4, armor: { melee: 4, pierce: 8 }, carries: 10 },
  },
  // Wild animals. Sheep can be claimed: they join whoever has a unit nearby.
  animals: {
    sheep: { name: 'Sheep', food: 100, hp: 7, speed: 0.6, radius: 0.2, armor: { melee: 0, pierce: 0 }, claimRadius: 3.5, wander: 1.5 },
    deer: { name: 'Deer', food: 140, hp: 10, speed: 0.7, fleeSpeed: 1.7, fleeSeconds: 3.5, radius: 0.22, armor: { melee: 0, pierce: 0 }, wander: 3.5 },
    boar: { name: 'Wild Boar', food: 340, hp: 50, speed: 0.55, chargeSpeed: 1.1, attack: 4, reload: 1.5, radius: 0.27, armor: { melee: 0, pierce: 1 }, wander: 1.5, calmSeconds: 8, leash: 14 },
  },
  // Gathering rates are resource units per second for one villager.
  gather: {
    rates: { forage: 0.32, chop: 0.4, gold: 0.38, stone: 0.36, butcher: 0.42, fish: 0.43, farm: 0.45 },
    reach: 0.45, searchRadius: 10, fishReach: 2.2, dropReach: 0.4,
  },
  path: { nodesPerTick: 6000, maxNodes: 3500, shallowCost: 1.6, shallowSpeed: 0.75, repathLimit: 3, stuckSeconds: 1.5 },
  timing: { spacing: 0.62, corpseSeconds: 14, stumpSeconds: 30, dyingSeconds: 1.2 },
  // The buildings a villager can put up in this version, in build-menu order.
  buildMenu: ['house', 'mill', 'lumberCamp', 'miningCamp', 'farm', 'barracks', 'archeryRange', 'stable'],
  construction: {
    // n builders finish in buildSeconds x 3 / (n + 2): 1 = 100%, 2 = 75%, 3 = 60%, 4 = 50% of the time
    teamwork: 3, reach: 0.5, helpRadius: 10, afterRadius: 10,
    stages: [0.4],                  // foundation until 40% done, then scaffolding, then finished
    rubbleSeconds: 40, maxSlope: 1, // corner heights under a building may differ by one level at most
  },
  farm: { batchFood: 50, growSeconds: 12, reseedCost: { wood: 60 }, rows: 9, spotSeconds: 4 },
  production: { queueMax: 15, spawnGap: 0.3 },
  players: {
    colors: [
      { id: 'blue', name: 'Blue', main: '#2d64d8', light: '#86adff', dark: '#163985' },
      { id: 'red', name: 'Red', main: '#cf2f2a', light: '#ff8b7c', dark: '#721411' },
      { id: 'green', name: 'Green', main: '#2e9a3c', light: '#8fe386', dark: '#14561f' },
      { id: 'yellow', name: 'Yellow', main: '#e2b31d', light: '#ffe58a', dark: '#83640a' },
      { id: 'purple', name: 'Purple', main: '#8246cf', light: '#c7a1ff', dark: '#46207e' },
      { id: 'orange', name: 'Orange', main: '#e2731f', light: '#ffb57a', dark: '#83400c' },
    ],
    rivalNames: ['House Varn', 'House Ostrel', 'House Merrow', 'House Calder', 'House Thane'],
  },
};

/* ================================ UTIL =============================== */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => t * t * (3 - 2 * t);
const TAU = Math.PI * 2;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
class RNG {
  constructor(seed) { this.f = mulberry32(seed); }
  next() { return this.f(); }
  range(a, b) { return a + (b - a) * this.f(); }
  int(a, b) { return a + Math.floor(this.f() * (b - a + 1)); }
  pick(arr) { return arr[Math.floor(this.f() * arr.length)]; }
  chance(p) { return this.f() < p; }
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.f() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
}
function hash2(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** Smooth 2D value noise in [0,1]. */
function makeNoise(seed) {
  return function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
function fbm(noise, x, y, octaves) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let o = 0; o < octaves; o++) { sum += amp * noise(x * f + o * 17.3, y * f - o * 9.1); norm += amp; amp *= 0.5; f *= 2.03; }
  return sum / norm;
}
/** Tileable value noise on a size×size grid with `cells` lattice cells. */
function periodicNoise(size, cells, rng) {
  const g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = rng.next();
  const out = new Float32Array(size * size), cs = size / cells;
  for (let y = 0; y < size; y++) {
    const gy = y / cs, y0 = Math.floor(gy), fy = smoothstep(gy - y0);
    const r0 = (y0 % cells) * cells, r1 = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < size; x++) {
      const gx = x / cs, x0 = Math.floor(gx), fx = smoothstep(gx - x0);
      const c0 = x0 % cells, c1 = (x0 + 1) % cells;
      const a = g[r0 + c0], b = g[r0 + c1], c = g[r1 + c0], d = g[r1 + c1];
      out[y * size + x] = a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    }
  }
  return out;
}
function periodicFbm(size, cells, octaves, rng) {
  const out = new Float32Array(size * size);
  let amp = 1, norm = 0, c = cells;
  for (let o = 0; o < octaves && c <= size; o++, c *= 2) {
    const n = periodicNoise(size, c, rng);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    norm += amp; amp *= 0.5;
  }
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < out.length; i++) { const v = out[i] / norm; out[i] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
  const span = hi - lo || 1;
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / span;
  return out;
}
/** Value below which `frac` of the given samples fall. */
function quantile(values, frac) {
  const a = Float32Array.from(values).sort();
  return a[clamp(Math.floor(frac * (a.length - 1)), 0, a.length - 1)];
}
function fmtTime(seconds) {
  const s = Math.floor(seconds), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(2, '0'), ss = String(r).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
/** Yield to the browser so it can paint (used between loading steps). */
const nextFrame = () => new Promise((r) => setTimeout(r, 12));
/** True for fighting units (everything except villagers, boats that don't fight, and animals). */
function isMilitaryType(type) { return !!CONFIG.units[type] && type !== 'villager' && type !== 'fishingBoat' && type !== 'transportShip'; }
const RES_OF = { tree: 'wood', gold: 'gold', stone: 'stone', berry: 'food', fish: 'food', carcass: 'food' };
