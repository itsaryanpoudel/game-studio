/* ============================== NINJA QUEST · DIVING AND SPEAR FISHING ============================== */
/* At a river, a lake or from a raft, dive with a fishing spear on a cord. Under the water: tap where
   to throw, aim ahead of moving fish, and come up before your breath runs out. Five kinds of fish
   swim their own ways (and a toothy Snapjaw bites careless divers). Each kind is kept in your fish
   book; the catch turns into raw fish, bones, fat and treasure for the Bag. */
TOOLS.fishSpear = ['Fishing spear', 40, [['m_wood', 2], ['m_rope', 1]], 'A barbed spear on a cord, for diving: tap where to throw it.'];
PARTS.goldScale = ['Golden scale', null, 0, 'A shining scale of the rare Sunscale. Traders pay well for it.'];
SELL.goldScale = 30;
// how each fish looks [back, belly, fin], its size (pixels on an iPad), speed, the way it swims, what it gives
const FISHES = {
  silverfin: { name: 'Silverfin', col: ['#6f8496', '#eef3f7', '#a8c0d0'], w: 32, h: 12, spd: 165, way: 'school', get: [['fish', 1]], say: 'Small and quick, in shining schools that cross the water together.' },
  mudcarp: { name: 'Mudcarp', col: ['#6a5a2a', '#cdb97e', '#8a6a3a'], w: 76, h: 31, spd: 52, way: 'bottom', get: [['fish', 2]], say: 'Big and slow, grubbing along the bottom. An easy, filling catch.' },
  stonebass: { name: 'Stonebass', col: ['#4a5a48', '#bcc4ac', '#6a7a5a'], w: 50, h: 20, spd: 250, way: 'rock', get: [['fish', 2], ['bones', 1]], say: 'Hides behind rocks and darts out for a moment. Throw when it shows itself.' },
  eel: { name: 'Ribbon eel', col: ['#3c4c2a', '#8e9e5c', '#2a3a1a'], w: 96, h: 10, spd: 92, way: 'wave', get: [['fish', 1], ['fatMeat', 1]], say: 'Long and wriggling: a thin, slippery target, but rich and fatty.' },
  sunscale: { name: 'Sunscale', col: ['#e0a020', '#fff2a8', '#ff8a20'], w: 38, h: 15, spd: 265, way: 'zigzag', get: [['fish', 1], ['goldScale', 1]], say: 'Rare and golden, zig-zagging like a spark. Its scale is worth 30 coins.' },
  snapjaw: { name: 'Snapjaw', col: ['#2c4a2c', '#9cab7c', '#1a2a1a'], w: 74, h: 22, spd: 118, way: 'hunt', get: [['fish', 3], ['fang', 1]], say: 'A toothy pike that bites divers. Spear it before it reaches you.', danger: true },
};
const FISH_ORDER = ['silverfin', 'mudcarp', 'stonebass', 'eel', 'sunscale', 'snapjaw'];
// which fish live in each land, and how common they are
const DIVE_MIX = [
  { silverfin: 5, mudcarp: 3, stonebass: 2 },
  { mudcarp: 4, eel: 4, silverfin: 2, snapjaw: 1 },
  { stonebass: 4, silverfin: 3, eel: 2 },
  { silverfin: 4, stonebass: 4, mudcarp: 1 },
  { eel: 4, stonebass: 3, mudcarp: 2, snapjaw: 2 },
];
const DCFG = { air: 25, max: 5, wait: 40, sun: 0.14, sunDeep: 0.24, cold: 14, coldMild: 4, bite: 0.08, biteAir: 0.25, deepK: 1.6 };
const Dive = {
  F(world) { const S = Survival.S(world); return S && (S.fishBook || (S.fishBook = { n: {}, dives: 0, t: 0 })); },
  /** The spear you dive with: a fishing spear, or your hunting spear. */
  spear(world) { return Camp.tool(world, 'fishSpear') ? 'fishSpear' : Camp.tool(world, 'spear') ? 'spear' : null; },
  iron(world) { return !!WorldS.X(world).iron.fishSpear && this.spear(world) === 'fishSpear'; },
  deep(world, h) {
    const N = world.map.N;
    for (let j = Math.floor(h.y) - 2; j <= Math.floor(h.y) + 2; j++) for (let i = Math.floor(h.x) - 2; i <= Math.floor(h.x) + 2; i++)
      if (i >= 0 && j >= 0 && i < N && j < N && world.map.terrain[j * N + i] === T.DEEP) return true;
    return false;
  },
  /** true when you can dive here, or why not. */
  can(world, h) {
    if (!Survival.on(world) || !h || h.down > 0) return 'Not now.';
    const S = Survival.S(world), F = this.F(world);
    if (S.sleeping) return 'You are asleep.';
    if (world.quest.village >= 0) return 'Swim out in the wild, not in a village.';
    if (!Hunt.canFish(world, h)) return 'Stand at a river or lake to dive.';
    if (!this.spear(world)) return 'You need a fishing spear to dive: make one at Camp (2 wood, 1 rope).';
    if (F.t > 0) return `The fish are scared. Wait ${Math.ceil(F.t)} s.`;
    if (Quest.foesNear(world, h, 6)) return 'Monsters are too close.';
    return true;
  },
  /** Seconds of breath for this dive: shorter in icy water, longer on Gentle. */
  air(world) {
    const dk = Survival.diffKey(world), cold = WorldS.season(world) === 3 || world.quest.land === 3;
    return Math.round((DCFG.air + (dk === 'gentle' ? 6 : dk === 'harsh' ? -4 : 0)) * (cold ? 0.75 : 1));
  },
  plan(world, h) {
    const L = world.quest.land, deep = this.deep(world, h), mix = { ...DIVE_MIX[L] || DIVE_MIX[0] };
    if (deep) for (const k of ['mudcarp', 'stonebass', 'eel']) if (mix[k]) mix[k] *= DCFG.deepK;
    const cold = WorldS.season(world) === 3 || L === 3;
    return { land: L, deep, mix, sun: Math.random() < (deep ? DCFG.sunDeep : DCFG.sun), air: this.air(world), iron: this.iron(world), cold, tool: this.spear(world), book: { ...this.F(world).n } };
  },
  /** One throw wears the spear; false when it broke. */
  wear(world, plan) { Camp.wear(world, plan.tool); return Camp.tool(world, plan.tool); },
  /** A Snapjaw's bite. */
  bitten(world) {
    const h = Ninja.hero(world); if (!h) return;
    h.hp = Math.max(1, h.hp - h.maxHp * DCFG.bite * Survival.D(world).harm);
    if (Math.random() < 0.3) Medicine.catch(world, 'cut', 'armL', 'Snapjaw bite:');
  },
  /** Back on the bank: the catch goes into the Bag. */
  finish(world, plan, caught) {
    const F = this.F(world), S = Survival.S(world), got = {};
    F.dives++; F.t = DCFG.wait;
    for (const k of caught) {
      F.n[k] = (F.n[k] || 0) + 1;
      for (const [p, n] of FISHES[k].get) { Hunt.give(world, p, n); got[p] = (got[p] || 0) + n; }
    }
    S.warmth = Math.max(0, S.warmth - (plan.cold ? DCFG.cold : DCFG.coldMild) * Survival.D(world).cold);
    if (caught.length) WorldS.gain(world, 'hunt', caught.length * 2);
    if (plan.cold && !S.tips.diveCold) { S.tips.diveCold = 1; NinjaUI.tip('Brr! Icy water chills you. Warm up by a fire.', 3000); }
    Quest.save(world);
    return got;
  },
  step(world) { const F = Survival.on(world) && this.F(world); if (F && F.t > 0) F.t -= DT; },
};
{
  Quest.ext.push({ step: (w) => Dive.step(w) });
  BUY.ironSpear = ['Iron fishing spear', 35, 'A fishing spear that flies faster, hits more easily and lasts three times as long.'];
  // the blacksmith sells an iron fishing spear
  const stock = Sites.stock;
  Sites.stock = function (world, s) {
    const out = stock.call(this, world, s);
    if (s.kind === 'smith') out.splice(2, 0, { id: 'ironspear', name: BUY.ironSpear[0], cost: this.price(s, BUY.ironSpear[1]), say: BUY.ironSpear[2], ok: !WorldS.X(world).iron.fishSpear });
    return out;
  };
  const buy = Sites.buy;
  Sites.buy = function (world, s, it) {
    if (it.id !== 'ironspear') return buy.call(this, world, s, it);
    const W = world.quest; if (!it.ok) return 'Not for sale to you.';
    if ((W.coins || 0) < it.cost) return `You need ${it.cost - (W.coins || 0)} more coins.`;
    W.coins -= it.cost; WorldS.X(world).iron.fishSpear = 1; Camp.C(world).tools.fishSpear = TOOLS.fishSpear[1] * 3;
    Sound.play('trade'); NinjaUI.tip('An iron fishing spear: faster, surer, and it lasts.', 2600); Quest.save(world);
    return true;
  };
}
