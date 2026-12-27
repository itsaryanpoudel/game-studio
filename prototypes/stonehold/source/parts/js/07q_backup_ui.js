'use strict';
/* =====================================================================
   Backup: every saved game, journey, Combo Book and setting in one file you keep yourself
   (in Files, iCloud Drive, an email...), and a way to put it back. Safari can clear a
   website's saved data when the site is not opened for a while, so this keeps long
   journeys safe. Buttons on the Load / Save game screen and in Settings.
   ===================================================================== */
const Backup = {
  PREFIX: 'stonehold.',
  SKIP: new Set(['stonehold.probe']),
  ready: false,
  init() {
    if (this.ready || !$('svBackup')) return;
    this.ready = true;
    for (const id of ['svBackup', 'setBackup']) onTap($(id), () => this.make());
    for (const id of ['svRestore', 'setRestore']) onTap($(id), () => this.pick());
  },
  /** A message under the buttons, wherever they are showing. */
  say(text, bad) {
    if (typeof UI !== 'undefined' && UI.saveDone && !$('saves').hidden) UI.saveDone(text, bad);
    const n = $('bkNote'); if (n) { n.textContent = text; n.classList.toggle('bad', !!bad); n.hidden = !text; }
  },

  /* ---------------------------------------------------------------- making a backup */
  /** The game in progress is saved first, so the backup has your very latest moment. */
  saveNow() {
    try {
      if (Game.inGame && Game.world) { if (Game.world.quest) Quest.save(Game.world); else Save.write(); }
    } catch (e) { /* nothing to save */ }
  },
  collect() {
    this.saveNow();
    const keys = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(this.PREFIX) && !this.SKIP.has(k)) keys[k] = localStorage.getItem(k);
    }
    return { game: 'Stonehold', kind: 'backup', v: 1, made: Date.now(), keys };
  },
  fileName(ms) {
    const d = new Date(ms), p = (n) => String(n).padStart(2, '0');
    return `stonehold-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
  },
  make() {
    let data;
    try { data = this.collect(); } catch (e) { this.say('This browser is not letting the game read its saves, so no backup could be made.', true); Sound.play('denied'); return; }
    const n = Object.keys(data.keys).length;
    if (!n) { this.say('There is nothing saved yet to back up.', true); Sound.play('denied'); return; }
    const name = this.fileName(data.made), json = JSON.stringify(data);
    const what = this.summary(data.keys).join(' \u00b7 ');
    // on an iPad the share sheet is the friendliest: Save to Files, iCloud Drive, AirDrop, Mail...
    let file = null;
    try { file = new File([json], name, { type: 'application/json' }); } catch (e) { file = null; }
    const touch = (navigator.maxTouchPoints || 0) > 1;
    if (file && touch && navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Stonehold backup' })
        .then(() => this.say(`Backup made (${what}). Keep the file somewhere safe, such as Files or iCloud Drive.`))
        .catch((e) => { if (e && e.name === 'AbortError') this.say('No backup was kept (you closed the share sheet).'); else this.download(json, name, what); });
      return;
    }
    this.download(json, name, what);
  },
  download(json, name, what) {
    try {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      this.say(`Backup file made: ${name} (${what}). On an iPad it goes to Downloads in the Files app; keep a copy somewhere safe, such as iCloud Drive.`);
      Sound.play('chime');
    } catch (e) { this.say('The backup file could not be made in this browser.', true); Sound.play('denied'); }
  },

  /* ---------------------------------------------------------------- what a backup holds */
  summary(keys) {
    const out = [], get = (k) => { try { return JSON.parse(keys[this.PREFIX + k]); } catch (e) { return null; } };
    const q = get('quest');
    if (q && q.seed !== undefined) out.push(`Ninja Quest journey${q.name ? ` (${q.name}, day ${q.day || 1})` : ''}`);
    const games = ['save', 'slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6'].filter((k) => { const d = get(k); return d && d.setup && Array.isArray(d.players); }).length;
    if (games) out.push(`${games} kingdom game${games === 1 ? '' : 's'}`);
    const c = get('ninjaCombos');
    if (Array.isArray(c) && c.length) out.push(`Combo Book ${c.length}/${typeof COMBOS !== 'undefined' ? COMBOS.length : 15}`);
    if (!out.length) out.push('settings');
    return out;
  },
  /** Checks a file really is a Stonehold backup; returns its keys, or a reason it is not. */
  check(text) {
    let d;
    try { d = JSON.parse(text); } catch (e) { return { bad: 'This file is not a Stonehold backup (it could not be read).' }; }
    if (!d || d.game !== 'Stonehold' || d.kind !== 'backup' || !d.keys || typeof d.keys !== 'object') return { bad: 'This file is not a Stonehold backup.' };
    const keys = {};
    for (const [k, v] of Object.entries(d.keys)) {
      if (!k.startsWith(this.PREFIX) || this.SKIP.has(k) || typeof v !== 'string') continue;
      try { JSON.parse(v); } catch (e) { continue; }       // a damaged entry is left out
      keys[k] = v;
    }
    if (!Object.keys(keys).length) return { bad: 'This backup file is empty.' };
    return { keys, made: d.made || 0 };
  },

  /* ---------------------------------------------------------------- putting a backup back */
  pick() {
    let inp = $('bkFile');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file'; inp.id = 'bkFile';
      inp.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0';
      inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; inp.value = ''; if (f) this.read(f); });
      document.body.appendChild(inp);
    }
    inp.click();
  },
  read(file) {
    if (file.size > 20 * 1024 * 1024) { this.say('That file is far too big to be a Stonehold backup.', true); Sound.play('denied'); return; }
    const r = new FileReader();
    r.onerror = () => { this.say('The file could not be opened.', true); Sound.play('denied'); };
    r.onload = () => this.offer(String(r.result || ''));
    r.readAsText(file);
  },
  /** Shows what the backup holds and asks before anything on this iPad is replaced. */
  offer(text) {
    const c = this.check(text);
    if (c.bad) { this.say(c.bad, true); Sound.play('denied'); return; }
    const when = c.made ? Save.when(c.made) : 'an unknown date';
    const playing = Game.inGame ? ' The game you are playing now closes, so save it first if you need it.' : '';
    UI.confirm('Restore this backup?', `Made ${when}. It holds: ${this.summary(c.keys).join(', ')}. Everything saved in Stonehold on this device is replaced by the backup.${playing}`, 'Restore', () => this.restore(c.keys));
  },
  restore(keys) {
    const old = {};
    // from here on the game in progress must not save over the backup (it would as the page closes)
    const set = Store.set, del = Store.del;
    Store.set = () => 'ok'; Store.del = () => {};
    try {
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(this.PREFIX)) old[k] = localStorage.getItem(k); }
      for (const k of Object.keys(old)) localStorage.removeItem(k);
      for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v);
    } catch (e) {
      // no room, or storage refused: put everything back as it was
      try { for (const k of Object.keys(keys)) localStorage.removeItem(k); for (const [k, v] of Object.entries(old)) localStorage.setItem(k, v); } catch (e2) { /* nothing more to do */ }
      Store.set = set; Store.del = del;
      this.say('The backup could not be restored: there is not enough room for it in this browser. Nothing was changed.', true);
      Sound.play('denied');
      return;
    }
    Store.mem = {}; Store.kept = new Set();
    try { sessionStorage.setItem('stonehold.restored', '1'); } catch (e) { /* only for the welcome note */ }
    this.reload();
  },
  /** Starts the game again so everything is read from the restored saves. */
  reload() { location.reload(); },
  /** After a restore: the Load screen opens on the main menu with a short note. */
  welcome() {
    let was = false;
    try { was = sessionStorage.getItem('stonehold.restored') === '1'; sessionStorage.removeItem('stonehold.restored'); } catch (e) { was = false; }
    if (!was) return false;
    const t0 = Date.now();
    const iv = setInterval(() => {
      if (Date.now() - t0 > 180000) { clearInterval(iv); return; }
      if (typeof Game === 'undefined' || Game.state !== 'menu' || $('mainMenu').hidden) return;
      clearInterval(iv);
      UI.openSaves('load'); UI.saveDone('Backup restored. Your saved games are back.');
    }, 300);
    return true;
  },
};

(() => {
  // the buttons are found the first time any screen opens
  const openScreen = UI.openScreen;
  UI.openScreen = function () { Backup.init(); return openScreen.apply(this, arguments); };
  const renderSettings = UI.renderSettings;
  if (renderSettings) UI.renderSettings = function () { const r = renderSettings.apply(this, arguments); const n = $('bkNote'); if (n) n.hidden = true; return r; };
  Backup.welcome();
})();

// How to Play (Ninja Quest's library)
if (typeof SLIB !== 'undefined') SLIB.push(
  { ch: 'First steps', t: 'Keeping your journey safe', p: 'Your journeys and games are saved inside Safari on this iPad. Safari can clear a website\u2019s saved data if you do not open it for a while, so now and then make a backup: Settings (or Load Game), then Backup file. On an iPad choose Save to Files and keep it in iCloud Drive or On My iPad. To bring everything back, on any device, tap Restore from file and pick that file. Restoring replaces what is saved on that device. Adding the game to your Home Screen (Share, then Add to Home Screen) also makes Safari keep your saves.' },
);
