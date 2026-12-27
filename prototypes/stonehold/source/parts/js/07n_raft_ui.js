/* ============================== NINJA QUEST · RAFT BUTTONS ============================== */
/* Board raft by a raft at the shore; Land when the raft touches dry ground. Rafts you left show on
   your maps so you can find them again. */
{
  const UIx = SurvivalUI;
  const up = UIx.update;
  UIx.update = function (w, h) {
    up.call(this, w, h);
    if (!Survival.on(w) || !h || h.down > 0) return;
    const S = Survival.S(w); if (S && S.sleeping) return;
    const btn = (label, fn) => { this.act = fn; this.set('sGather', 'hidden', false); this.set('sGatherTxt', 'text', label); };
    if (Raft.on(w)) {
      if (Raft.landSpot(w, h)) btn('\ud83c\udfdd\ufe0f Land', () => Raft.land(w));
      return;
    }
    const c = Raft.near(w, h);
    if (c) btn('\ud83d\udef6 Board raft', () => Raft.board(w, c));
  };
  const mini = QuestUI.drawMini;
  QuestUI.drawMini = function (w, h) {
    mini.call(this, w, h);
    const cv = $('qMini'); if (cv.hidden || !h || !Survival.on(w)) return;
    const g = cv.getContext('2d'), S = cv.width, [hx, hy] = this.toPic(h.x, h.y), k = S / 130;
    for (const c of Camp.C(w).list) {
      if (c.type !== 'raft' || c.on) continue;
      const [X, Y] = this.toPic(c.x, c.y), p = [(X - hx) * k + S / 2, (Y - hy) * k + S / 2];
      if (Math.hypot(p[0] - S / 2, p[1] - S / 2) > S / 2 - 8) continue;
      g.fillStyle = '#8a5a2a'; g.strokeStyle = '#fff4d8'; g.lineWidth = 1.5; g.fillRect(p[0] - 5, p[1] - 3, 10, 6); g.strokeRect(p[0] - 5, p[1] - 3, 10, 6);
    }
  };
  const mapIcons = QuestUI2.mapIcons;
  QuestUI2.mapIcons = function (g, w, S, s) {
    mapIcons.call(this, g, w, S, s);
    if (!Survival.on(w)) return;
    for (const c of Camp.C(w).list) {
      if (c.type !== 'raft' || c.on) continue;
      const p = QuestUI.mapAt(c.x, c.y, S), r = Math.max(5, 5 * s);
      g.fillStyle = '#8a5a2a'; g.strokeStyle = '#fff4d8'; g.lineWidth = 1.5; g.fillRect(p[0] - r, p[1] - r * 0.6, r * 2, r * 1.2); g.strokeRect(p[0] - r, p[1] - r * 0.6, r * 2, r * 1.2);
    }
  };
}
SLIB.push({ ch: 'Camp', t: 'Rafts', p: 'Deep water cannot be waded. Build a raft (8 wood, 2 rope) from the Camp menu while standing at the shore of a river or lake: it goes into the water beside you. Walk to it and tap Board raft. Your partners climb on too. Paddle with the stick as if walking, a little slower, then tap Land when you touch the far shore. The raft stays where you left it, shown on your maps, ready for the way back.', tip: 'Monsters on the bank cannot follow you onto the water, and you can drink and fish from the raft.' });
