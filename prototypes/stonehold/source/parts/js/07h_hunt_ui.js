/* ============================== NINJA QUEST · HUNTING SCREEN ============================== */
/* Butcher and Fish on the action button, the wind arrow, meat and parts in the Bag (with the village
   kitchen), animals in the journal, and the library pages for hunting and all the animals. */
MINI.fish = { title: 'Spear a fish', how: 'Watch the water. Strike when the marker is in the green.', hits: 1, miss: 3, speed: 1.7, zone: 0.14, icon: '\ud83d\udc1f' };
{
  const UIx = SurvivalUI, up = UIx.update;
  UIx.update = function (w, h) {
    up.call(this, w, h);
    if (!Survival.on(w) || !h || h.down > 0) { this.set('sWind', 'hidden', true); return; }
    const S = Survival.S(w);
    // the wind: which way your scent drifts
    const a = Hunt.wind(w), sx = Math.cos(a) - Math.sin(a), sy = (Math.cos(a) + Math.sin(a)) / 2, deg = Math.round((Math.atan2(sy, sx) * 180) / Math.PI / 10) * 10;
    this.set('sWind', 'hidden', false);
    this.set('sWindA', 'transform', `rotate(${deg}deg)`);
    if (S.sleeping) return;
    const c = Hunt.carcass(w, h);
    if (c) {
      this.act = () => Hunt.butcher(w, c);
      this.set('sGather', 'hidden', false); this.set('sGatherTxt', 'text', `Butcher ${c.wd.name}`);
    } else if (!this.gatherSpot && Hunt.canFish(w, h)) {
      this.act = () => Hunt.fish(w);
      this.set('sGather', 'hidden', false); this.set('sGatherTxt', 'text', 'Fish');
    }
  };
  (UIx.bagParts || (UIx.bagParts = [])).push(function (w, row, head) {
    const S = Survival.S(w), F = Forage.F(w), W = w.quest;
    const ids = Object.keys(PARTS).filter((id) => S.bag['a_' + id] > 0);
    if (!ids.length) return;
    head('Meat and parts');
    const raw = Object.keys(COOK).reduce((n, id) => n + (S.bag['a_' + id] || 0), 0);
    if (raw && W.village >= 0) row('Village kitchen', `Cook all raw meat and fish: 2 coins a piece (${raw} piece${raw > 1 ? 's' : ''}).`, [['Cook', W.coins >= 2, () => Hunt.cookAll(w)]]);
    for (const id of ids) {
      const P = PARTS[id], n = S.bag['a_' + id], fr = F.fresh['a_' + id];
      const left = fr && fr.length && P[2] ? Math.max(0, (P[2] * QCFG.dayLen - (W.time - fr[0])) / QCFG.dayLen) : null;
      row(`${P[0]} \u00d7 ${n}`, `${P[3]}${left !== null ? ` \u00b7 oldest rots in ${left < 1 ? Math.max(1, Math.round(left * 24)) + ' h' : left.toFixed(1) + ' days'}` : ''}`, P[1] ? [['Eat', true, () => Survival.eat(w, 'a_' + id)]] : []);
    }
  });
  // the journal lists the animals too
  const oj = UIx.openJournal;
  UIx.openJournal = function () {
    oj.call(this);
    const w = Game.world, H = Hunt.H(w), list = $('sJourList');
    const h4 = document.createElement('h4'); h4.textContent = 'Animals'; list.appendChild(h4);
    const grid = document.createElement('div'); grid.className = 'sJGrid'; list.appendChild(grid);
    for (const D of WILD) {
      const seen = H.seen[D.key], card = document.createElement('div');
      card.className = 'sJCard' + (seen ? '' : ' unseen');
      const ic = UIx.animalIcon(D, 44); if (!seen) ic.style.filter = 'brightness(0) opacity(.35)';
      card.appendChild(ic);
      const t = document.createElement('div'); t.innerHTML = '<b></b><span></span><small></small>';
      t.querySelector('b').textContent = seen ? D.name : '???';
      t.querySelector('span').textContent = seen ? `Hunted: ${H.kills[D.key] || 0}` : 'Not seen yet';
      t.querySelector('small').textContent = `Lives in: ${D.lands.map((L) => QUEST.lands[L].name).join(', ')}`;
      card.appendChild(t); grid.appendChild(card);
    }
  };
  UIx.animalIcon = function (D, size) {
    const sp = AnimalDraw.get(D, D.form === 'raptor' ? 'fly' : 'idle', 0), c = document.createElement('canvas');
    c.width = c.height = size * 2; const g = c.getContext('2d');
    // fit the animal itself (about 80 by 60 sprite units at its size) into the picture, standing near the bottom
    const k = (size * 2 * 0.95) / (sp.s * 80 * Math.max(0.32, D.size)), lift = D.form === 'raptor' || D.form === 'crane' ? 0.12 : 0.06;
    g.drawImage(sp.c, c.width / 2 - sp.ax * k + (D.form === 'snake' ? 0 : 6 * D.size * k * sp.s), c.height * (1 - lift) - sp.ay * k + (D.form === 'raptor' ? 20 * k * sp.s * D.size : 0), sp.w * k, sp.h * k);
    c.style.width = c.style.height = size + 'px';
    return c;
  };
  const page = UIx.page;
  UIx.page = function (n) {
    page.call(this, n);
    const pg = SLIB[n];
    if (pg && pg.animal) { const pic = $('sPgPic'); pic.replaceChildren(UIx.animalIcon(WILD_BY[pg.animal], 84)); }
  };
}
SLIB.push(
  { ch: 'Hunting', t: 'How animals notice you', p: 'Animals use three senses. Sight: they see you moving, less at night and less when you stand still. Sound: sprinting is loud, walking is normal, sneaking is quiet. Smell: the wind carries your scent; animals downwind of you smell you from far away.', tip: 'Watch the wind arrow under your bars. Approach with the arrow pointing towards you.' },
  { ch: 'Hunting', t: 'Sneaking', p: 'Tilt the thumb stick only a little to walk slowly. Sneaking is much quieter, and snakes and tigers are less likely to notice you.', tip: 'Stop sprinting long before you reach your prey.' },
  { ch: 'Hunting', t: 'The wind', p: 'The small arrow next to your bars shows which way the wind blows, and so which way your scent drifts. Animals that the arrow points at can smell you. The wind slowly turns through the day.', tip: 'Circle round so the wind blows from the animal to you.' },
  { ch: 'Hunting', t: 'Wounded animals and blood trails', p: 'A wounded animal runs, but it slows as it weakens, and a badly hurt one keeps bleeding. It leaves drops of blood on the ground: follow them to find it, often dead or nearly so.', tip: 'Do not give up on a wounded deer: follow the red drops.' },
  { ch: 'Hunting', t: 'Butchering', p: 'Walk up to a dead animal and tap Butcher. You get meat and parts: hides, furs, feathers, antlers, sinew, tusks, horns, fangs, claws and more. Parts are for clothes, tools and medicine in later steps of your journey; some are worth a lot.', tip: 'A carcass lasts a couple of minutes before it is gone.' },
  { ch: 'Hunting', t: 'Cooking meat', p: 'Raw meat and fish can upset your stomach. Cook them: open the Bag in a village and use the village kitchen (2 coins a piece). Cooked meat fills you far more. Your own camp fire comes later.', tip: 'Meat rots in about 2 days, fish in about 1.' },
  { ch: 'Hunting', t: 'Fishing', p: 'Stand at a river or lake outside a village and tap Fish. A timing game: strike once when the marker is in the green. Green Valley and the Snowy Peaks have Silverfin, the Misty Swamp Mudcarp, and Red Canyon and the Shadow Lands Stonebass. After a catch, the fish are scared for a short while.', tip: 'A perfect strike catches two.' },
  { ch: 'Hunting', t: 'Predators', p: 'Wolves (at night in the peaks) and wild dogs (in the canyon) hunt in packs and surround you. Bears guard their ground. Tigers hide and pounce. Thunder Birds dive from the dusk sky. Wounded boars charge, and cornered badgers fight. Predators near you stop you from sleeping.', tip: 'Fight predators with your partners close, or run while you have stamina.' },
);
for (const D of WILD) SLIB.push({ ch: 'Animals A\u2013Z', t: D.name, animal: D.key, p: `Lives in: ${D.lands.map((L) => QUEST.lands[L].name).join(', ')}${D.when === 'night' ? ', mostly at night' : D.when === 'day' ? ', by day' : D.when === 'dusk' ? ', around dusk' : ''}. ${WILD_TIP[D.way]} ${PREDATOR.has(D.way) || D.bite ? `Its attack hits for about ${D.bite}.` : 'It does not fight back.'} Gives: ${D.parts.map(([id, n]) => `${n} ${PARTS[id][0].toLowerCase()}`).join(', ')}.`, tip: '' });
SLIB.push({ ch: 'Animals A\u2013Z', t: 'River fish', p: 'Silverfin (Green Valley, Snowy Peaks), Mudcarp (Misty Swamp) and Stonebass (Red Canyon, Shadow Lands). Caught by fishing at rivers and lakes. Gives raw fish, and bones on a good catch.', tip: '' });
{
  const az = SLIB.filter((pg) => pg.ch === 'Animals A\u2013Z').sort((a, b) => a.t.localeCompare(b.t));
  const rest = SLIB.filter((pg) => pg.ch !== 'Animals A\u2013Z' && pg.ch !== 'Plants A\u2013Z'), plants = SLIB.filter((pg) => pg.ch === 'Plants A\u2013Z');
  SLIB.length = 0; SLIB.push(...rest, ...plants, ...az);
}
