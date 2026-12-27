/* ============================== NINJA QUEST · DIFFICULTY, TRAPS AND WEATHER ON SCREEN ============================== */
/* The survival difficulty choice in the Bag, the panel for a snare or fish trap, the weather chip,
   and the library pages for all three. */
{
  const UIx = SurvivalUI;
  // the Bag: survival difficulty, changeable at any time
  (UIx.bagParts || (UIx.bagParts = [])).push(function (w, row, head) {
    const key = Survival.diffKey(w), D = SDIFF[key], S = Survival.S(w);
    head('Survival difficulty');
    const pick = (k) => () => { S.diff = k; Quest.save(w); NinjaUI.tip(`Survival is now ${SDIFF[k].name}. ${SDIFF[k].say}`, 3600); Sound.play('tap'); return true; };
    row(`Now: ${D.name}`, `${D.say} Monsters are not changed by this.`, Object.keys(SDIFF).map((k) => [SDIFF[k].name, k !== key, pick(k), k === key ? '' : 'plain']));
  });
  // the panel for a snare or fish trap
  const ot = UIx.openThing;
  UIx.openThing = function (c) {
    if (!Traps.isTrap(c)) return ot.call(this, c);
    const w = Game.world, B = CAMP[c.type];
    this.panel(B[0], B[2], (row) => {
      const left = Math.max(0, (c.next || 0) - w.quest.time), hrs = Math.max(1, Math.round(left / (QCFG.dayLen / 24)));
      const uses = TCFG.uses - (c.used || 0);
      if (c.caught) row(`It holds ${Traps.catchName(c.caught)}!`, 'Take it before a thief does (within a day).', [['Take', true, () => { const r = Traps.take(w, c); if (r === true) this.close('sCamp'); return r; }]]);
      else row('Empty', `${c.stolen ? 'Something stole the last catch. ' : ''}Next check in about ${hrs} h. Chance: ${Math.round(Traps.chance(w, c) * 100)}% each check.`, []);
      row('Wear', `Good for ${uses} more catch${uses === 1 ? '' : 'es'}.`, []);
    });
  };
  // the weather chip
  const up = UIx.update;
  UIx.update = function (w, h) {
    up.call(this, w, h);
    const on = Survival.on(w), k = on ? Weather.now(w) : 'clear';
    this.set('sWeather', 'hidden', !on || k === 'clear');
    if (on && k !== 'clear') this.set('sWeather', 'text', `${WEATHER[k][1]} ${WEATHER[k][0]}`);
  };
}
SLIB.push(
  { ch: 'World', t: 'Survival difficulty', p: 'In the Bag, under Survival difficulty, choose Gentle, Normal or Harsh at any time. Gentle: your bars fall slowly, hunger, thirst, cold and sickness hurt less, timing games have a wider green, animals notice you later and cures need less strength. Harsh is the opposite. Monsters are not changed (that is the journey\u2019s own difficulty).', tip: 'A new journey starts Gentle on Easy, Normal on Normal and Harsh on Hard.' },
  { ch: 'Camp', t: 'Snares', p: 'Build a snare (1 wood, 1 rope) out in the wild: it is checked a few times a day and may catch a hare (meat and fur) or a bird (meat and feathers). A yellow ! shows when it holds something: stand by it and tap Snare, then Take. Leave a catch more than a day and a fox steals it. Each snare lasts six catches.', tip: 'Snares catch less near villages, near a lit fire, in the Shadow Lands and in winter. Set several around your camp.' },
  { ch: 'Camp', t: 'Fish traps', p: 'Stand at the edge of shallow water and build a fish trap (3 wood, 1 rope): it goes into the water and may catch one or two fish at each check. Take the catch within a day or an otter robs it. Each trap lasts six catches.', tip: 'Cook or smoke the fish: raw fish can make you sick.' },
  { ch: 'World', t: 'Weather', p: 'The weather changes through the day, by land and season (the chip under your bars shows it). Rain: your gourd fills with clean water, you lose warmth in the open, fires burn faster. Fog: animals see much less, so stalking is easier. Snow: cold. Storm: cold, thunder, and fires burn very fast. A shelter, a lit fire or a village keeps the cold off.', tip: 'Misty Swamp is often rainy and foggy, Red Canyon is nearly always dry, Snowy Peaks often snows, and in winter rain turns to snow.' },
);
