/* ============================== NINJA QUEST · SHOP AND INN SCREENS ============================== */
/* The button by a shop or inn, their panels (buy, sell, rooms, meals, baths), remedies in the Bag,
   shop and inn icons on the round map and the world map, and their library pages. */
{
  const UIx = SurvivalUI;
  const cost = (n) => `${n} coins`;
  UIx.openSite = function (s) {
    const w = Game.world, W = w.quest, K = SITE_KINDS[s.kind];
    const sub = () => `${s.keeper} \u00b7 ${K[2]} \u00b7 You have ${W.coins || 0} coins`;
    this.panel(`${K[1]} ${s.name}`, sub, (row, head) => {
      if (s.kind === 'inn') {
        const S = Survival.S(w), night = Sites.price(s, SITECFG.night), meal = Sites.price(s, SITECFG.meal), bath = Sites.price(s, SITECFG.bath);
        head('Rooms and food');
        row('Stay the night', `A warm, safe bed. You wake rested, warm and fully healed, with your team. ${cost(night)}.${S.sleep >= 90 && !Quest.sky(w).night ? ' (You are not tired yet.)' : ''}`, [[`Room \u00b7 ${night}`, (W.coins || 0) >= night, () => { const r = Sites.night(w, s); if (r === true) this.close('sCamp'); return r; }]]);
        row('Hot meal', `Stew, bread and tea: very filling, warming and good for you. ${cost(meal)}.`, [[`Eat \u00b7 ${meal}`, (W.coins || 0) >= meal, () => Sites.meal(w, s)]]);
        row('Hot bath', `Lifts your spirits, warms you and clears a rash. ${cost(bath)}.`, [[`Bath \u00b7 ${bath}`, (W.coins || 0) >= bath, () => Sites.bath(w, s)]]);
        if (Forage.F(w).gourd.has) row('Fill your gourd', 'Clean well water, free for guests.', [['Fill', Forage.F(w).gourd.n < Camp.gourdCap(w), () => { const g = Forage.F(w).gourd; g.n = Camp.gourdCap(w); g.raw = false; Sound.play('water'); return true; }]]);
      } else {
        head('Buy');
        for (const it of Sites.stock(w, s)) row(it.name, it.say, [[it.ok ? `Buy \u00b7 ${it.cost}` : 'Owned', it.ok && (W.coins || 0) >= it.cost, () => Sites.buy(w, s, it)]]);
        if (s.kind === 'herbal') {
          const M = Medicine.M(w);
          if (M.list.length) {
            head('What ails you');
            for (const p of M.list) { const fix = Object.keys(REMEDIES).find((id) => REMEDIES[id][2].includes(p.k)); row(ILLS[p.k][0], fix ? `${s.keeper} suggests: ${REMEDIES[fix][0]}.` : 'No remedy for that here.', []); }
          }
        }
      }
      // every shop and inn buys what you hunt
      const S = Survival.S(w), sell = Object.keys(SELL).filter((id) => S.bag['a_' + id] > 0);
      if (sell.length) {
        head(s.kind === 'trader' ? 'Sell (best prices here)' : 'Sell');
        for (const id of sell) { const n = S.bag['a_' + id], p = Sites.sellPrice(s, id); row(`${PARTS[id][0]} \u00d7 ${n}`, `${p} coins each.`, [['Sell 1', true, () => Sites.sell(w, s, 'a_' + id, 1), 'plain'], [`All \u00b7 ${p * n}`, true, () => Sites.sell(w, s, 'a_' + id, n)]]); }
      }
    });
  };
  // the button: a shop or inn close by comes before most other things
  const up = UIx.update;
  UIx.update = function (w, h) {
    up.call(this, w, h);
    const S = Survival.S(w);
    if (!Survival.on(w) || !h || h.down > 0 || (S && S.sleeping) || Hunt.carcass(w, h)) return;
    const s = Sites.near(w, h);
    if (!s) return;
    this.act = () => { this.openSite(s); return true; };
    this.set('sGather', 'hidden', false); this.set('sGatherTxt', 'text', `${SITE_KINDS[s.kind][1]} ${s.kind === 'inn' ? 'Inn' : SITE_KINDS[s.kind][0]}`);
  };
  // remedies in the Bag
  (UIx.bagParts || (UIx.bagParts = [])).push(function (w, row, head) {
    const S = Survival.S(w), have = Object.keys(REMEDIES).filter((id) => S.bag['r_' + id] > 0);
    if (!have.length) return;
    head('Remedies');
    for (const id of have) { const R = REMEDIES[id]; row(`${R[0]} \u00d7 ${S.bag['r_' + id]}`, R[3], [['Use', true, () => Sites.useRemedy(w, id)]]); }
  });
  // icons on the round map
  const icon = (g, x, y, kind, r) => {
    g.fillStyle = kind === 'inn' ? '#7a3a8a' : '#b8742a'; g.strokeStyle = '#fff4d8'; g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke();
    g.font = `${Math.round(r * 1.25)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SITE_KINDS[kind][1], x, y + 1);
  };
  const mini = QuestUI.drawMini;
  QuestUI.drawMini = function (w, h) {
    mini.call(this, w, h);
    const cv = $('qMini'); if (cv.hidden || !h || !Sites.on(w)) return;
    const g = cv.getContext('2d'), S = cv.width, [hx, hy] = this.toPic(h.x, h.y), span = 130, k = S / span;
    g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 4, 0, TAU); g.clip();
    for (const s of Sites.list(w)) {
      if (!Quest.explored(w, s.x, s.y)) continue;
      const [X, Y] = this.toPic(s.x, s.y), p = [(X - hx) * k + S / 2, (Y - hy) * k + S / 2];
      if (Math.hypot(p[0] - S / 2, p[1] - S / 2) < S / 2 - 8) icon(g, p[0], p[1], s.kind, 7);
    }
    g.restore();
  };
  // icons on the world map
  const mapIcons = QuestUI2.mapIcons;
  QuestUI2.mapIcons = function (g, w, S, s) {
    mapIcons.call(this, g, w, S, s);
    if (!Sites.on(w)) return;
    for (const st of Sites.list(w)) { if (!Quest.explored(w, st.x, st.y)) continue; const p = QuestUI.mapAt(st.x, st.y, S); icon(g, p[0], p[1], st.kind, Math.max(6, 6 * s)); }
  };
}
SLIB.push(
  { ch: 'World', t: 'Shops along the roads', p: 'Follow the roads: every land has shops beside them, shown on your maps once you have been near. The General store sells food, rope, wood, torches, salt, seeds and gourds. The Herbalist sells ready-made remedies. The Blacksmith sells iron tools, arrows and needles, and repairs all your tools. The Animal trader sells dogs, hawks, warm cloaks and smoked food, and pays the best price for meat, furs and hides. Every shop buys what you hunt. Walk up to the counter and tap the button.', tip: 'Prices rise the further you go: the Shadow Lands are half again as dear as the Green Valley. Monsters keep away from shops and inns.' },
  { ch: 'World', t: 'Inns', p: 'Every village has an inn, and more stand along the roads. Pay for a room to sleep in a warm, safe bed: you wake rested, warm and fully healed, with your partners healed too. Buy a hot meal (very filling and good for every nutrient), take a hot bath (spirits, warmth, clears a rash), and fill your gourd with clean water for free.', tip: 'A roadside inn is the safest place to spend the night far from a village.' },
  { ch: 'Body', t: 'Remedies', p: 'Herbalists sell ready-made remedies. Use them from the Bag: each cures every problem it treats. Clean bandage: cuts and deep wounds. Antidote: venom, spider bites, food poisoning. Willow-bark tea: fever, cough, chills, heatstroke, sore head. Soothing salve: burns, frostbite, rash. Bitter tonic: worms, infected wounds, stomach ache. Eye drops: a hurt eye. Splint kit: sets a broken bone and heals a sprain.', tip: 'Remedies are the easy way; mixing your own cures from plants and animal parts is free.' },
);
