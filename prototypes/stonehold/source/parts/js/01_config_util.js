'use strict';
/* =====================================================================
   STONEHOLD — an original medieval real-time strategy game for iPad.
   Sections: Config · Util · Map · Camera · Input · Entities ·
             Pathfinding · Renderer (art, terrain, frame) · UI · Audio ·
             Save · Main
   ===================================================================== */

/* =============================== CONFIG ============================== */
const CONFIG = {
  saveVersion: 8,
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
    sizes: { small: 80, medium: 120, large: 160, quest: 800 },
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
    chaseLeash: 16,               // aggressive units chase an enemy they picked themselves this far, then give up
    strikeAt: 0.32,               // seconds into a swing when the blow lands
    alertSeconds: 12, alertRadius: 12,   // one "under attack" message per place and time
    garrisonHeal: 0.5,            // hit points a second for people inside a building
    arrowsPerGarrison: 3,         // one more Town Hall arrow for every 3 people inside (5 more at most)
  },
  projectiles: {
    arrow: { speed: 10, arc: 0.55, hitRadius: 0.5 },
    javelin: { speed: 8, arc: 0.4, hitRadius: 0.5 },
    spear: { speed: 9, arc: 0.6, hitRadius: 0.6 },
    stone: { speed: 7, arc: 1.6, hitRadius: 1.0 },
    boulder: { speed: 8, arc: 2.2, hitRadius: 0.9 },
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
    townHall: { name: 'Town Hall', age: 1, ageCounts: false, size: [4, 4], cost: { wood: 275, stone: 100 }, hp: 2400, garrison: 15, housing: 5, buildSeconds: 150, trains: ['villager'],
      attack: 5, range: 6, reload: 2, sight: 8, armor: { melee: 3, pierce: 5 }, extraNeedsAge: 3,
      desc: 'Trains villagers, accepts all resources, advances ages and fires arrows at enemies.' },
    house: { name: 'House', age: 1, ageCounts: false, size: [2, 2], cost: { wood: 25 }, hp: 550, housing: 5, buildSeconds: 25, sight: 2, armor: { melee: 0, pierce: 7 },
      desc: 'Gives room for 5 more people.' },
    mill: { name: 'Mill', age: 1, size: [2, 2], cost: { wood: 100 }, hp: 600, dropoff: ['food'], buildSeconds: 35, armor: { melee: 1, pierce: 7 },
      desc: 'Villagers drop off food here. Unlocks farms. Build it near berry bushes or farms.' },
    lumberCamp: { name: 'Lumber Camp', age: 1, size: [2, 2], cost: { wood: 100 }, hp: 600, dropoff: ['wood'], buildSeconds: 35, armor: { melee: 1, pierce: 7 },
      desc: 'Villagers drop off wood here. Build it next to a forest.' },
    miningCamp: { name: 'Mining Camp', age: 1, size: [2, 2], cost: { wood: 100 }, hp: 600, dropoff: ['gold', 'stone'], buildSeconds: 35, armor: { melee: 1, pierce: 7 },
      desc: 'Villagers drop off gold and stone here. Build it next to a mine.' },
    barracks: { name: 'Barracks', age: 1, size: [3, 3], cost: { wood: 175 }, hp: 1200, buildSeconds: 50, sight: 5, armor: { melee: 0, pierce: 7 }, trains: ['militia', 'spearman', 'swordsman'],
      desc: 'Trains foot soldiers: Militia, who are good against buildings, and Spearmen, who beat horsemen.' },
    // a Dock stands in the water next to the shore (onWater): villagers build it from land, boats come and go on the water side
    dock: { name: 'Dock', age: 1, size: [3, 3], cost: { wood: 150 }, hp: 1500, onWater: true, dropoff: ['food'], buildSeconds: 35, sight: 5, armor: { melee: 1, pierce: 7 },
      trains: ['fishingBoat', 'transportShip', 'warGalley'],
      desc: 'Stands in the water by the shore. Builds Fishing Boats, Transport Ships and War Galleys, and takes in fish.' },
    palisade: { name: 'Palisade', age: 1, ageCounts: false, wall: true, size: [1, 1], cost: { wood: 2 }, hp: 250, buildSeconds: 5, armor: { melee: 2, pierce: 5 },
      desc: 'A cheap wall of sharpened logs. Drag from one end to the other to build a whole line.' },
    farm: { name: 'Farm', age: 1, ageCounts: false, needs: 'mill', size: [3, 3], cost: { wood: 60 }, hp: 480, food: 250, buildSeconds: 15, walkable: true, armor: { melee: 0, pierce: 0 },
      desc: 'One farmer grows and harvests 250 food. Put it next to a Mill or the Town Hall for short walks.' },
    archeryRange: { name: 'Archery Range', age: 2, size: [3, 3], cost: { wood: 175 }, hp: 1200, buildSeconds: 50, sight: 5, armor: { melee: 0, pierce: 7 }, trains: ['archer', 'skirmisher', 'horseArcher'],
      desc: 'Trains Archers, who shoot foot soldiers from afar, and Skirmishers, who beat archers.' },
    stable: { name: 'Stable', age: 2, size: [3, 3], cost: { wood: 175 }, hp: 1200, buildSeconds: 50, sight: 5, armor: { melee: 0, pierce: 7 }, trains: ['scout', 'knight'],
      desc: 'Trains Scouts, fast riders for exploring and running down archers, and later Knights.' },
    blacksmith: { name: 'Blacksmith', age: 2, size: [3, 3], cost: { wood: 150 }, hp: 1500, buildSeconds: 45, sight: 4, armor: { melee: 1, pierce: 7 },
      desc: 'Researches better weapons and armour for your soldiers.' },
    market: { name: 'Market', age: 2, size: [4, 4], cost: { wood: 175 }, hp: 1800, buildSeconds: 60, sight: 4, armor: { melee: 0, pierce: 7 }, market: true,
      desc: 'Buy and sell food, wood and stone for gold. Prices go up as you buy and down as you sell, and drift back over time.' },
    watchTower: { name: 'Watch Tower', age: 2, ageCounts: false, size: [1, 1], cost: { wood: 25, stone: 125 }, hp: 1000, attack: 5, range: 7, reload: 2, sight: 9, garrison: 5,
      buildSeconds: 40, armor: { melee: 1, pierce: 7 }, desc: 'A tall tower that shoots arrows at enemies. Up to 5 people can shelter inside for more arrows.' },
    stoneWall: { name: 'Stone Wall', age: 2, ageCounts: false, wall: true, size: [1, 1], cost: { stone: 5 }, hp: 1800, buildSeconds: 8, armor: { melee: 8, pierce: 10 },
      desc: 'A strong stone wall. Drag from one end to the other to build a whole line.' },
    gate: { name: 'Gate', age: 2, ageCounts: false, gate: true, turn: 'gateB', size: [1, 4], cost: { stone: 30 }, hp: 2700, buildSeconds: 30, armor: { melee: 6, pierce: 8 },
      desc: 'Opens for your own people and stays shut to enemies. Can be locked shut. Put it in a wall line.' },
    gateB: { name: 'Gate', age: 2, ageCounts: false, gate: true, turn: 'gate', hidden: true, size: [4, 1], cost: { stone: 30 }, hp: 2700, buildSeconds: 30, armor: { melee: 6, pierce: 8 },
      desc: 'Opens for your own people and stays shut to enemies. Can be locked shut. Put it in a wall line.' },
    castle: { name: 'Castle', age: 3, size: [4, 4], cost: { stone: 650 }, hp: 4800, garrison: 20, attack: 11, range: 8, reload: 2, sight: 11, buildSeconds: 180,
      armor: { melee: 8, pierce: 11 }, trains: ['trebuchet'], trainsElite: true, desc: 'A stone fortress that shoots strong arrows. 20 people can shelter inside. Trains your house\'s elite soldier, and Trebuchets in the Crown Age.' },
    monastery: { name: 'Monastery', age: 3, size: [3, 3], cost: { wood: 175 }, hp: 2100, buildSeconds: 50, sight: 5, armor: { melee: 1, pierce: 7 }, trains: ['monk'],
      desc: 'Trains Monks, who heal your people and win enemy soldiers over to your side.' },
    siegeWorkshop: { name: 'Siege Workshop', age: 3, size: [4, 4], cost: { wood: 200 }, hp: 1500, buildSeconds: 60, sight: 5, armor: { melee: 1, pierce: 7 },
      trains: ['batteringRam', 'catapult'], desc: 'Builds Battering Rams that smash buildings and Catapults that hurl stones over walls.' },
    university: { name: 'University', age: 3, size: [4, 4], cost: { wood: 200 }, hp: 2100, buildSeconds: 60, sight: 5, armor: { melee: 1, pierce: 8 },
      desc: 'Researches stronger buildings and walls, longer tower range and better siege aim.' },
    wonder: { name: 'Wonder', age: 4, ageCounts: false, size: [5, 5], cost: { wood: 1000, gold: 1000, stone: 1000 }, hp: 4800, buildSeconds: 420, sight: 8, armor: { melee: 4, pierce: 8 },
      victorySeconds: 600, desc: 'A great monument. Once it is finished, keep it standing for 10 minutes to win the game. Every player is told where it is.' },
  },
  units: {
    // cls: what a unit counts as for bonus damage (bonus: { class: extra damage })
    villager: { name: 'Villager', cost: { food: 50 }, trainSeconds: 25, hp: 25, attack: 3, range: 0, speed: 0.8, armor: { melee: 0, pierce: 0 }, carry: 10,
      radius: 0.2, huntDamage: 4, huntRange: 3, huntReload: 1.4, reload: 2, sight: 4, cls: ['villager'] },
    // the King of each house in a Kill the King game: never trained, takes no room, and his fall ends his house
    king: { name: 'King', cost: {}, trainSeconds: 0, hp: 220, attack: 6, range: 0, speed: 0.8, armor: { melee: 2, pierce: 3 }, reload: 2, sight: 7, radius: 0.24, cls: ['infantry'], king: true, noPop: true },
    militia: { name: 'Militia', cost: { food: 60, gold: 20 }, trainSeconds: 21, hp: 45, attack: 5, range: 0, speed: 0.9, armor: { melee: 0, pierce: 1 }, bonus: { building: 3 },
      reload: 2, sight: 4, radius: 0.22, cls: ['infantry'] },
    spearman: { name: 'Spearman', cost: { food: 35, wood: 25 }, trainSeconds: 22, hp: 45, attack: 3, range: 0, speed: 1.0, armor: { melee: 0, pierce: 0 }, bonus: { cavalry: 15 },
      reload: 3, sight: 4, radius: 0.22, cls: ['infantry', 'spear'] },
    swordsman: { name: 'Swordsman', age: 3, promoted: true, cost: { food: 60, gold: 20 }, trainSeconds: 21, hp: 60, attack: 9, range: 0, speed: 0.9, armor: { melee: 1, pierce: 1 }, bonus: { infantry: 3, building: 3 },
      reload: 2, sight: 5, radius: 0.22, cls: ['infantry'] },
    pikeman: { name: 'Pikeman', age: 3, promoted: true, cost: { food: 35, wood: 25 }, trainSeconds: 22, hp: 55, attack: 4, range: 0, speed: 1.0, armor: { melee: 0, pierce: 0 }, bonus: { cavalry: 22 },
      reload: 3, sight: 4, radius: 0.22, cls: ['infantry', 'spear'] },
    longbowman: { name: 'Longbowman', age: 3, promoted: true, cost: { wood: 25, gold: 45 }, trainSeconds: 27, hp: 35, attack: 5, range: 5, speed: 0.96, armor: { melee: 0, pierce: 0 }, bonus: { infantry: 3 },
      reload: 2, sight: 7, radius: 0.22, cls: ['archer'], shot: 'arrow' },
    eliteSkirmisher: { name: 'Elite Skirmisher', age: 3, promoted: true, cost: { food: 25, wood: 35 }, trainSeconds: 22, hp: 35, attack: 3, range: 5, speed: 0.96, armor: { melee: 0, pierce: 4 }, bonus: { archer: 5 },
      reload: 3, sight: 7, radius: 0.22, cls: ['archer'], shot: 'javelin' },
    lightRider: { name: 'Light Rider', age: 3, promoted: true, cost: { food: 80 }, trainSeconds: 30, hp: 60, attack: 7, range: 0, speed: 1.5, armor: { melee: 0, pierce: 2 }, bonus: { archer: 2 },
      radius: 0.3, reload: 2, sight: 8, cavalry: true, cls: ['cavalry'] },
    paladin: { name: 'Paladin', age: 4, promoted: true, cost: { food: 60, gold: 75 }, trainSeconds: 30, hp: 140, attack: 13, range: 0, speed: 1.35, armor: { melee: 3, pierce: 4 }, bonus: { archer: 4 },
      radius: 0.3, reload: 1.9, sight: 5, cavalry: true, cls: ['cavalry'] },
    archer: { name: 'Archer', cost: { wood: 25, gold: 45 }, trainSeconds: 35, hp: 30, attack: 4, range: 4, speed: 0.96, armor: { melee: 0, pierce: 0 }, bonus: { infantry: 2 },
      reload: 2, sight: 6, radius: 0.22, cls: ['archer'], shot: 'arrow' },
    skirmisher: { name: 'Skirmisher', cost: { food: 25, wood: 35 }, trainSeconds: 22, hp: 30, attack: 2, range: 4, speed: 0.96, armor: { melee: 0, pierce: 3 }, bonus: { archer: 4 },
      reload: 3, sight: 6, radius: 0.22, cls: ['archer'], shot: 'javelin' },
    scout: { name: 'Scout', cost: { food: 80 }, trainSeconds: 30, hp: 45, attack: 3, range: 0, speed: 1.5, armor: { melee: 0, pierce: 2 }, radius: 0.3, reload: 2, sight: 7, cavalry: true, cls: ['cavalry'] },
    knight: { name: 'Knight', age: 3, cost: { food: 60, gold: 75 }, trainSeconds: 30, hp: 100, attack: 10, range: 0, speed: 1.35, armor: { melee: 2, pierce: 2 }, bonus: { archer: 4 },
      radius: 0.3, reload: 1.8, sight: 4, cavalry: true, cls: ['cavalry'] },
    horseArcher: { name: 'Horse Archer', age: 3, cost: { wood: 40, gold: 60 }, trainSeconds: 34, hp: 50, attack: 6, range: 4, speed: 1.4, armor: { melee: 1, pierce: 0 },
      radius: 0.3, reload: 2, sight: 6, cavalry: true, cls: ['cavalry', 'archer'], shot: 'arrow' },
    // monks heal (healRate hit points a second, from healRange tiles) and convert: winning an enemy over takes convertMin to
    // convertMax seconds from up to convertRange tiles, then the monk rests for restSeconds before the next one
    monk: { name: 'Monk', age: 3, cost: { gold: 100 }, trainSeconds: 45, hp: 30, attack: 0, range: 9, speed: 0.7, armor: { melee: 0, pierce: 0 }, radius: 0.2, sight: 10, cls: ['monk'],
      healRate: 1.6, healRange: 3.5, convertRange: 9, convertMin: 4, convertMax: 10, restSeconds: 30 },
    // siege: arrowResist cuts arrow and javelin damage (a ram takes 90% less); buildingsOnly units never attack people
    batteringRam: { name: 'Battering Ram', age: 3, cost: { wood: 160, gold: 75 }, trainSeconds: 36, hp: 175, attack: 4, range: 0, speed: 0.5, armor: { melee: 0, pierce: 0 }, bonus: { building: 125 },
      arrowResist: 0.9, buildingsOnly: true, radius: 0.42, reload: 4, sight: 3, siege: true, cls: ['siege'] },
    catapult: { name: 'Catapult', age: 3, cost: { wood: 160, gold: 135 }, trainSeconds: 40, hp: 50, attack: 40, range: 7, minRange: 2, speed: 0.6, armor: { melee: 0, pierce: 6 }, bonus: { building: 40 },
      splash: 1, radius: 0.42, reload: 6, sight: 9, siege: true, cls: ['siege'], shot: 'stone' },
    trebuchet: { name: 'Trebuchet', age: 4, cost: { wood: 200, gold: 200 }, trainSeconds: 50, hp: 150, attack: 200, range: 16, minRange: 4, speed: 0.8, armor: { melee: 2, pierce: 8 },
      buildingsOnly: true, packSeconds: 4, radius: 0.5, reload: 10, sight: 10, siege: true, cls: ['siege'], shot: 'boulder' },
    // elite soldiers: each faction trains its own at the Castle from the Keep Age
    claymore: { name: 'Claymore Guard', age: 3, elite: 'highland', cost: { food: 65, gold: 30 }, trainSeconds: 24, hp: 70, attack: 12, range: 0, speed: 1.0, armor: { melee: 1, pierce: 1 },
      bonus: { infantry: 4, building: 2 }, reload: 2, sight: 5, radius: 0.23, cls: ['infantry'] },
    riverguard: { name: 'Riverguard', age: 3, elite: 'river', cost: { food: 55, gold: 40 }, trainSeconds: 26, hp: 80, attack: 7, range: 0, speed: 0.85, armor: { melee: 2, pierce: 6 },
      bonus: { cavalry: 10 }, reload: 2.2, sight: 5, radius: 0.24, cls: ['infantry', 'spear'] },
    lancer: { name: 'Steppe Lancer', age: 3, elite: 'steppe', cost: { food: 70, gold: 55 }, trainSeconds: 28, hp: 95, attack: 12, range: 0, speed: 1.45, armor: { melee: 1, pierce: 2 },
      bonus: { archer: 4, siege: 8 }, radius: 0.3, reload: 2, sight: 6, cavalry: true, cls: ['cavalry'] },
    arbalester: { name: 'Arbalester', age: 3, elite: 'mountain', cost: { wood: 35, gold: 50 }, trainSeconds: 28, hp: 40, attack: 8, range: 5, speed: 0.9, armor: { melee: 0, pierce: 2 },
      bonus: { infantry: 3, cavalry: 3 }, reload: 2.3, sight: 7, radius: 0.22, cls: ['archer'], shot: 'arrow' },
    // ships (naval) sail on water only. A fishing boat holds carry fish; a transport carries people on board
    fishingBoat: { name: 'Fishing Boat', cost: { wood: 75 }, trainSeconds: 30, hp: 60, attack: 0, range: 0, speed: 1.2, armor: { melee: 0, pierce: 1 }, carry: 15,
      radius: 0.42, sight: 5, naval: true, cls: ['ship'] },
    warGalley: { name: 'War Galley', age: 2, cost: { wood: 90, gold: 30 }, trainSeconds: 36, hp: 120, attack: 6, range: 5, speed: 1.4, armor: { melee: 0, pierce: 1 },
      bonus: { ship: 4, building: 3 }, reload: 3, radius: 0.5, sight: 7, naval: true, cls: ['ship'], shot: 'arrow' },
    transportShip: { name: 'Transport Ship', age: 2, cost: { wood: 125 }, trainSeconds: 40, hp: 100, attack: 0, range: 0, speed: 1.4, armor: { melee: 2, pierce: 3 }, carries: 10,
      radius: 0.55, sight: 5, naval: true, cls: ['ship'] },
  },
  // Wild animals. Sheep can be claimed: they join whoever has a unit nearby.
  animals: {
    sheep: { name: 'Sheep', food: 100, hp: 7, speed: 0.6, radius: 0.2, armor: { melee: 0, pierce: 0 }, claimRadius: 3.5, wander: 1.5 },
    deer: { name: 'Deer', food: 140, hp: 10, speed: 0.7, fleeSpeed: 1.7, fleeSeconds: 3.5, radius: 0.22, armor: { melee: 0, pierce: 0 }, wander: 3.5 },
    boar: { name: 'Wild Boar', food: 340, hp: 50, speed: 0.55, chargeSpeed: 1.1, attack: 4, reload: 1.5, radius: 0.27, armor: { melee: 0, pierce: 1 }, wander: 1.5, calmSeconds: 8, leash: 14 },
  },
  // Gathering rates are resource units per second for one villager.
  gather: {
    rates: { forage: 0.32, chop: 0.4, gold: 0.38, stone: 0.36, butcher: 0.42, fish: 0.43, farm: 0.45, boatFish: 0.5 },
    reach: 0.45, searchRadius: 10, fishReach: 2.2, boatReach: 0.95, dropReach: 0.4,
  },
  path: { nodesPerTick: 6000, maxNodes: 3500, shallowCost: 1.6, shallowSpeed: 0.75, repathLimit: 3, stuckSeconds: 1.5 },
  timing: { spacing: 0.62, corpseSeconds: 14, stumpSeconds: 30, dyingSeconds: 1.2 },
  // The buildings a villager can put up in this version, in build-menu order.
  buildMenu: ['house', 'mill', 'lumberCamp', 'miningCamp', 'farm', 'dock', 'market', 'barracks', 'archeryRange', 'stable', 'siegeWorkshop', 'monastery', 'blacksmith', 'university',
    'palisade', 'stoneWall', 'gate', 'watchTower', 'castle', 'townHall', 'wonder'],
  // the build menu in three pages of seven, so it always fits in three rows of buttons
  buildPages: [
    { name: 'Village', list: ['house', 'mill', 'lumberCamp', 'miningCamp', 'farm', 'dock', 'market'] },
    { name: 'Army', list: ['barracks', 'archeryRange', 'stable', 'siegeWorkshop', 'monastery', 'blacksmith', 'university'] },
    { name: 'Defence', list: ['palisade', 'stoneWall', 'gate', 'watchTower', 'castle', 'townHall', 'wonder'] },
  ],
  // the Market: 100 at a time; buying costs price x buy gold, selling gives price x sell; each trade moves the price by step
  market: { lot: 100, start: 100, min: 20, max: 400, step: 4, buy: 1.0, sell: 0.7, driftSeconds: 8 },
  walls: { maxLength: 40 },
  gates: { openRadius: 2.2 },
  ageBanner: { seconds: 4 },
  // Research: done once by a player, in a building's queue (like training). 'needs' is an earlier research.
  // Effects: ageUp, vSpeed (villager speed x), carry (+), gather {res: x}, farmFood (+ per farm), melee/ranged (+ attack),
  // armor (+ melee and pierce for soldiers), promote {from: to}, bHp (buildings hp x), bArmor (+), wallHp (x), towerRange (+), siegeAcc (less spread)
  research: {
    age2: { name: 'Advance to the Banner Age', at: 'townHall', age: 1, cost: { food: 500 }, seconds: 130, ageUp: 2, icon: 'age2',
      desc: 'Unlocks the Archery Range, Stable, Blacksmith, Watch Tower, Stone Wall, Gate and many upgrades.' },
    age3: { name: 'Advance to the Keep Age', at: 'townHall', age: 2, cost: { food: 800, gold: 200 }, seconds: 160, ageUp: 3, icon: 'age3',
      desc: 'Unlocks the Castle, Siege Workshop, University, Knights, Horse Archers, promotions and more Town Halls.' },
    age4: { name: 'Advance to the Crown Age', at: 'townHall', age: 3, cost: { food: 1000, gold: 800 }, seconds: 190, ageUp: 4, icon: 'age4',
      desc: 'Unlocks Trebuchets, Paladins and the strongest upgrades.' },
    wheelbarrow: { name: 'Wheelbarrow', at: 'townHall', age: 2, cost: { food: 175, wood: 50 }, seconds: 75, vSpeed: 0.1, carry: 3, icon: 'cart', desc: 'Villagers walk 10% faster and carry 3 more.' },
    handcart: { name: 'Handcart', at: 'townHall', age: 3, needs: 'wheelbarrow', cost: { food: 300, wood: 200 }, seconds: 55, vSpeed: 0.1, carry: 7, icon: 'cart', desc: 'Villagers walk another 10% faster and carry 7 more.' },
    wood1: { name: 'Sharpened Axes', at: 'lumberCamp', age: 2, cost: { food: 100, wood: 50 }, seconds: 25, gather: { wood: 0.2 }, icon: 'axe', desc: 'Villagers chop wood 20% faster.' },
    wood2: { name: 'Frame Saw', at: 'lumberCamp', age: 3, needs: 'wood1', cost: { food: 150, wood: 100 }, seconds: 50, gather: { wood: 0.2 }, icon: 'axe', desc: 'Villagers chop wood another 20% faster.' },
    wood3: { name: 'Crosscut Saw', at: 'lumberCamp', age: 4, needs: 'wood2', cost: { food: 300, wood: 200 }, seconds: 100, gather: { wood: 0.1 }, icon: 'axe', desc: 'Villagers chop wood another 10% faster.' },
    gold1: { name: 'Gold Prospecting', at: 'miningCamp', age: 2, cost: { food: 100, wood: 75 }, seconds: 30, gather: { gold: 0.15 }, icon: 'pickGold', desc: 'Villagers mine gold 15% faster.' },
    gold2: { name: 'Gold Sluices', at: 'miningCamp', age: 3, needs: 'gold1', cost: { food: 200, wood: 150 }, seconds: 75, gather: { gold: 0.15 }, icon: 'pickGold', desc: 'Villagers mine gold another 15% faster.' },
    gold3: { name: 'Deep Gold Shafts', at: 'miningCamp', age: 4, needs: 'gold2', cost: { food: 300, wood: 200 }, seconds: 90, gather: { gold: 0.15 }, icon: 'pickGold', desc: 'Villagers mine gold another 15% faster.' },
    stone1: { name: 'Stone Wedges', at: 'miningCamp', age: 2, cost: { food: 100, wood: 75 }, seconds: 30, gather: { stone: 0.15 }, icon: 'pickStone', desc: 'Villagers mine stone 15% faster.' },
    stone2: { name: 'Stone Sledges', at: 'miningCamp', age: 3, needs: 'stone1', cost: { food: 200, wood: 150 }, seconds: 75, gather: { stone: 0.15 }, icon: 'pickStone', desc: 'Villagers mine stone another 15% faster.' },
    stone3: { name: 'Quarry Cranes', at: 'miningCamp', age: 4, needs: 'stone2', cost: { food: 300, wood: 200 }, seconds: 90, gather: { stone: 0.15 }, icon: 'pickStone', desc: 'Villagers mine stone another 15% faster.' },
    farm1: { name: 'Ox Yoke', at: 'mill', age: 2, cost: { food: 75, wood: 75 }, seconds: 20, farmFood: 75, gather: { farm: 0.1 }, icon: 'plough', desc: 'Each farm gives 75 more food and is worked 10% faster.' },
    farm2: { name: 'Iron Plough', at: 'mill', age: 3, needs: 'farm1', cost: { food: 125, wood: 125 }, seconds: 40, farmFood: 125, gather: { farm: 0.1 }, icon: 'plough', desc: 'Each farm gives 125 more food and is worked another 10% faster.' },
    farm3: { name: 'Three-Field System', at: 'mill', age: 4, needs: 'farm2', cost: { food: 250, wood: 250 }, seconds: 70, farmFood: 175, gather: { farm: 0.1 }, icon: 'plough', desc: 'Each farm gives 175 more food and is worked another 10% faster.' },
    melee1: { name: 'Iron Blades', at: 'blacksmith', age: 2, cost: { food: 150 }, seconds: 50, melee: 1, icon: 'sword', desc: 'Foot soldiers and riders hit 1 harder.' },
    melee2: { name: 'Tempered Blades', at: 'blacksmith', age: 3, needs: 'melee1', cost: { food: 220, gold: 120 }, seconds: 75, melee: 1, icon: 'sword', desc: 'Foot soldiers and riders hit another 1 harder.' },
    melee3: { name: 'Forged Steel', at: 'blacksmith', age: 4, needs: 'melee2', cost: { food: 275, gold: 225 }, seconds: 100, melee: 2, icon: 'sword', desc: 'Foot soldiers and riders hit another 2 harder.' },
    ranged1: { name: 'Fletched Arrows', at: 'blacksmith', age: 2, cost: { food: 100, gold: 50 }, seconds: 30, ranged: 1, icon: 'arrow', desc: 'Archers, skirmishers, towers, castles and Town Halls shoot 1 harder.' },
    ranged2: { name: 'Barbed Heads', at: 'blacksmith', age: 3, needs: 'ranged1', cost: { food: 200, gold: 100 }, seconds: 50, ranged: 1, icon: 'arrow', desc: 'Everything that shoots arrows or javelins hits another 1 harder.' },
    ranged3: { name: 'Steel Points', at: 'blacksmith', age: 4, needs: 'ranged2', cost: { food: 300, gold: 200 }, seconds: 70, ranged: 1, icon: 'arrow', desc: 'Everything that shoots arrows or javelins hits another 1 harder.' },
    armor1: { name: 'Padded Coats', at: 'blacksmith', age: 2, cost: { food: 100 }, seconds: 40, armor: [1, 1], icon: 'shield', desc: 'All soldiers get 1 more melee and pierce armour.' },
    armor2: { name: 'Mail Shirts', at: 'blacksmith', age: 3, needs: 'armor1', cost: { food: 200, gold: 100 }, seconds: 60, armor: [1, 1], icon: 'shield', desc: 'All soldiers get another 1 melee and pierce armour.' },
    armor3: { name: 'Plate Armour', at: 'blacksmith', age: 4, needs: 'armor2', cost: { food: 300, gold: 150 }, seconds: 75, armor: [1, 2], icon: 'shield', desc: 'All soldiers get 1 more melee and 2 more pierce armour.' },
    masonry: { name: 'Masonry', at: 'university', age: 3, cost: { wood: 175, stone: 150 }, seconds: 50, bHp: 0.1, bArmor: 1, icon: 'masonry', desc: 'All buildings get 10% more hit points and 1 more armour.' },
    strongWalls: { name: 'Reinforced Walls', at: 'university', age: 3, cost: { food: 200, stone: 100 }, seconds: 50, wallHp: 0.4, icon: 'wall', desc: 'Walls, gates and towers get 40% more hit points.' },
    towerRange: { name: 'Arrow Slits', at: 'university', age: 3, cost: { food: 200, wood: 100 }, seconds: 40, towerRange: 1, icon: 'tower', desc: 'Towers, castles and Town Halls shoot 1 tile further.' },
    siegeAcc: { name: 'Siege Engineering', at: 'university', age: 3, cost: { food: 300, wood: 200 }, seconds: 45, siegeAcc: 0.6, siegeRange: 1, icon: 'siege', desc: 'Catapults and trebuchets aim far better and reach 1 tile further.' },
    promoteMilitia: { name: 'Swordsmen', at: 'barracks', age: 3, cost: { food: 200, gold: 65 }, seconds: 40, promote: { militia: 'swordsman' }, icon: 'promote', desc: 'Every Militia becomes a Swordsman: tougher, hits much harder. New ones train as Swordsmen.' },
    promoteSpear: { name: 'Pikemen', at: 'barracks', age: 3, cost: { food: 215, gold: 90 }, seconds: 45, promote: { spearman: 'pikeman' }, icon: 'promote', desc: 'Every Spearman becomes a Pikeman: tougher and deadlier against riders.' },
    promoteArcher: { name: 'Longbowmen', at: 'archeryRange', age: 3, cost: { food: 125, gold: 75 }, seconds: 35, promote: { archer: 'longbowman' }, icon: 'promote', desc: 'Every Archer becomes a Longbowman: shoots harder and 1 tile further.' },
    promoteSkirm: { name: 'Elite Skirmishers', at: 'archeryRange', age: 3, cost: { wood: 230, gold: 130 }, seconds: 50, promote: { skirmisher: 'eliteSkirmisher' }, icon: 'promote', desc: 'Every Skirmisher becomes an Elite Skirmisher: tougher, longer range.' },
    promoteScout: { name: 'Light Riders', at: 'stable', age: 3, cost: { food: 150, gold: 50 }, seconds: 45, promote: { scout: 'lightRider' }, icon: 'promote', desc: 'Every Scout becomes a Light Rider: tougher and hits harder.' },
    promoteKnight: { name: 'Paladins', at: 'stable', age: 4, cost: { food: 300, gold: 300 }, seconds: 60, promote: { knight: 'paladin' }, icon: 'promote', desc: 'Every Knight becomes a Paladin: the strongest rider.' },
  },
  // Rival houses. think: seconds between decisions. villagers: how many it keeps in each age.
  // army: most soldiers it keeps; wave: soldiers it needs before marching; firstAttack: seconds into the
  // game when its first army sets out (it arrives about a minute later); waveGap: seconds between attacks;
  // retreat: it pulls back when its side of a fight is weaker than this share of the enemy's.
  // waveGrow: soldiers added to a wave with each age (2 if not given). focusYou: how much nearer your buildings
  // seem than other rivals' when it picks what to attack (0.75 if not given; 1 = no favourite).
  // warn: you are told when one of its armies sets out for your town.
  ai: {
    levels: {
      easy: { name: 'Easy', think: 1.6, villagers: [15, 22, 26, 28], army: 6, wave: 3, waveGrow: 1, firstAttack: 1200, waveGap: 540, maxAge: 3, queue: 1,
        barracksAt: 13, retreat: 0.8, research: 0.35, towers: 0, wonder: false, repair: false, hide: false, rescout: false, focusYou: 1, warn: true },
      normal: { name: 'Normal', think: 1.0, villagers: [20, 30, 38, 42], army: 24, wave: 7, firstAttack: 570, waveGap: 240, maxAge: 4, queue: 2,
        barracksAt: 11, retreat: 0.6, research: 0.7, towers: 1, wonder: true, repair: true, hide: true, rescout: true },
      hard: { name: 'Hard', think: 0.6, villagers: [23, 35, 45, 52], army: 38, wave: 8, firstAttack: 280, waveGap: 170, maxAge: 4, queue: 2,
        barracksAt: 8, earlyWood: 0.46, firstWave: 0.5, retreat: 0.72, research: 1, towers: 2, wonder: true, repair: true, hide: true, rescout: true },
    },
    baseRadius: 15,          // enemy soldiers this close to the Town Hall are a threat
    gatherPoint: 7,          // soldiers wait this many tiles from the Town Hall, towards the middle of the map
    dockRadius: 22,          // a rival builds a Dock only by fish this close to home
    fightRadius: 9,          // how far around its army it weighs up a fight
    wonderAfter: 1800,       // seconds into the game before a rival starts a Wonder
    waypointGap: 11,         // tiles between the places a scout visits
  },
  victory: { checkSeconds: 1, historySeconds: 20, historyMax: 240 },
  // Four houses to play as. Each has one economic bonus, one military bonus, one elite soldier from the
  // Castle, and its own roofs and banners. gather: x per gathering job; cost: x per building (or per
  // resource for every building); hp / speed / range / attack: for the unit groups named.
  factions: {
    highland: { name: 'Highland Clans', eco: 'Villagers mine gold and stone 15% faster.', mil: 'Foot soldiers have 15% more hit points.',
      elite: 'claymore', gather: { gold: 1.15, stone: 1.15 }, hp: { infantry: 1.15 } },
    river: { name: 'River Kingdom', eco: 'Docks cost a third less, and fishing is 20% faster.', mil: 'Ships have 20% more hit points and hit 1 harder.',
      elite: 'riverguard', gather: { fish: 1.2, boatFish: 1.2 }, cost: { dock: 0.67 }, hp: { ship: 1.2 }, attack: { ship: 1 } },
    steppe: { name: 'Steppe Riders', eco: 'Villagers hunt and butcher animals 25% faster.', mil: 'Riders move 15% faster.',
      elite: 'lancer', gather: { butcher: 1.25 }, speed: { cavalry: 1.15 } },
    mountain: { name: 'Mountain Realm', eco: 'Houses cost 40% less, and every building costs 20% less stone.', mil: 'Archers shoot 1 tile further.',
      elite: 'arbalester', cost: { house: 0.6 }, costRes: { stone: 0.8 }, range: { footArcher: 1 } },
  },
  factionOrder: ['highland', 'river', 'steppe', 'mountain'],
  difficulties: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
  victoryTypes: { wonder: 'Conquest or Wonder', conquest: 'Conquest only', king: 'Kill the King' },
  victoryNotes: {
    wonder: "Destroy every rival's soldiers and buildings that train people, or keep a Wonder standing for 10 minutes.",
    conquest: "Destroy every rival's soldiers and buildings that train people. Wonders cannot be built.",
    king: 'Every house starts with a King. When a King dies, his house is out. Keep yours alive and be the last King standing.',
  },
  revealModes: { hidden: 'Hidden', explored: 'Explored', visible: 'All visible' },
  revealNotes: {
    hidden: 'The land is dark until your people explore it.',
    explored: 'The whole land is shown from the start, but you only see enemies near your own people.',
    visible: 'Everything is in view all game long, enemies too. No fog.',
  },
  construction: {
    // n builders finish in buildSeconds x 3 / (n + 2): 1 = 100%, 2 = 75%, 3 = 60%, 4 = 50% of the time
    teamwork: 3, reach: 0.5, helpRadius: 10, afterRadius: 10,
    stages: [0.4],                  // foundation until 40% done, then scaffolding, then finished
    rubbleSeconds: 40, maxSlope: 1, // corner heights under a building may differ by one level at most
  },
  farm: { batchFood: 50, growSeconds: 12, reseedCost: { wood: 60 }, rows: 9, spotSeconds: 4 },
  production: { queueMax: 15, spawnGap: 0.3 },
  // ships: a Dock needs a stretch of at least minWater tiles of water; people step aboard from boardReach tiles away;
  // a transport lands its people on ground within landReach tiles; a sinking ship goes down in sinkSeconds
  naval: { minWater: 30, boardReach: 1.7, landReach: 2.2, shoreSearch: 26, sinkSeconds: 2.6 },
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
/** Each player's faction: yours as chosen (a random choice is fixed by the seed), rivals' picked by the seed,
    all different while there are factions left. */
function factionsFor(setup, n) {
  const order = CONFIG.factionOrder, seed = (setup.seed >>> 0) || 1, out = [];
  // games saved before houses existed: everyone keeps the River Kingdom look they were played with
  if (CONFIG.factions[setup.allFaction]) return Array.from({ length: n }, () => setup.allFaction);
  const pick = (q, taken) => {
    const free = order.filter((f) => !taken.includes(f)), list = free.length ? free : order;
    return list[Math.floor(hash2(seed % 9973, q * 13 + 5, 77) * list.length) % list.length];
  };
  out.push(CONFIG.factions[setup.faction] ? setup.faction : pick(0, []));
  for (let p = 1; p < n; p++) out.push(pick(p, out));
  return out;
}
function isMilitaryType(type) { return !!CONFIG.units[type] && type !== 'villager' && type !== 'monk' && type !== 'fishingBoat' && type !== 'transportShip'; }
const RES_OF = { tree: 'wood', gold: 'gold', stone: 'stone', berry: 'food', fish: 'food', carcass: 'food' };
