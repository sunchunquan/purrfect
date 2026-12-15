/* App bootstrap: i18n, theme, stage wiring, journal rendering, pickers and sharing. */

import { CATS, CAT_MAP } from './cats.js';
import { ACHIEVEMENTS, applyStatic, getLang, pick, setLang, t, LANGS } from './i18n.js';
import { CatStage } from './stage.js';
import { CatAudio } from './audio.js';
import { drawCat } from './art/cat.js';
import { drawCatPhoto, ensurePhotos, photoReady, whenPhoto } from './art/photo.js';
import { drawScene, SCENES } from './art/scenes.js';
import { FindCatGame, drawTeaser } from './minigame.js';
import * as store from './state.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const audio = new CatAudio();
let stage = null;
let game = null;
let journalDirty = true;
let activeScene = 'room';
let customImage = null;
let dailyFrac = 0;
let lastMoodPaint = 0;
let lastRoughToast = 0;

/* ---------- helpers ---------- */

function fmtTime(sec) {
  const s = Math.floor(sec);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m < 60) return `${m}m ${r}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function toast(text, emoji = '') {
  const host = $('#toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `${emoji ? `<span class="emoji">${emoji}</span>` : ''}<span></span>`;
  el.lastElementChild.textContent = text;
  host.appendChild(el);
  setTimeout(() => {
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 420);
  }, 2600);
  while (host.children.length > 3) host.firstElementChild.remove();
}

function thumbCanvas(cat, w = 240, h = 200) {
  const c = document.createElement('canvas');
  c.width = w * 2;
  c.height = h * 2;
  const ctx = c.getContext('2d');

  const paint = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const g = ctx.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, '#f7e8d6');
    g.addColorStop(1, '#e3c9ae');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    const scale = Math.min(c.width / 700, c.height / 520);
    ctx.save();
    ctx.translate(c.width / 2, c.height * 0.52);
    ctx.scale(scale, scale);
    ctx.translate(-500, -300);
    const st = { t: 0.5, dilate: 0.5, purr: 0.35, mood: 'calm' };
    drawCatPhoto(ctx, cat, st) || drawCat(ctx, cat, st);
    ctx.restore();
  };
  paint();
  // the atlas and the chooser are built before the sprite arrives, so repaint once it does
  if (!photoReady(cat.id)) whenPhoto(cat.id).then((img) => { if (img) paint(); });
  return c;
}

function sceneThumb(id) {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 300;
  const ctx = c.getContext('2d');
  ctx.scale(0.48, 0.48);
  drawScene(ctx, id, 0.4, customImage);
  return c;
}

/* ---------- mood ---------- */

const MOOD_FACE = { low: '😔', calm: '🙂', happy: '😊', hyper: '😻' };

function moodBand(v) {
  if (v >= 85) return 'hyper';
  if (v >= 60) return 'happy';
  if (v >= 35) return 'calm';
  return 'low';
}

function renderMood() {
  const s = store.get();
  const id = s.current.cat;
  const v = store.moodOf(id);
  const band = moodBand(v);
  const face = $('#moodFace');
  const bar = $('#moodBar');
  const pill = $('#moodPill');
  if (!face || !bar || !pill) return;
  face.textContent = MOOD_FACE[band];
  bar.style.width = `${Math.round(v)}%`;
  pill.dataset.band = band;
  const label = `${t('mood.label')} · ${t(`mood.${band}`)} ${Math.round(v)}`;
  pill.setAttribute('aria-label', label);
  pill.title = label;
}

function applyMoodDelta(delta, reason) {
  const id = store.get().current.cat;
  const v = store.nudgeMood(id, delta);
  if (stage) stage.setMood(v);
  if (reason === 'cream') store.addBond(id, 1);
  renderMood();
  if (reason === 'nip') toast(t('mood.nip'), '🌿');
  if (reason === 'rough' && performance.now() - lastRoughToast > 9000) {
    lastRoughToast = performance.now();
    toast(t('mood.rough'), '💨');
  }
}

/* ---------- daily cat card ---------- */

function lastSeven() {
  const out = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    out.push(store.dayKey(d));
  }
  return out;
}

function renderDaily() {
  const id = store.dailyCat();
  const cat = CAT_MAP.get(id) || CATS[0];
  const claimed = store.dailyClaimed();
  const streak = store.streakOf();
  const btn = $('#dailyClaim');
  $('#dailyCatName').textContent = pick(cat.name);
  $('#dailyLine').textContent = claimed
    ? t('daily.done', { cat: pick(cat.name) })
    : (streak.streak > 0 ? t('daily.ready') : t('daily.none'));
  $('#streakBadge').textContent = `🔥 ${streak.streak}`;
  $('#streakBadge').title = t('daily.best', { n: streak.best });
  btn.textContent = claimed ? t('daily.claimed') : t('daily.claim');
  btn.disabled = claimed;
  $('#dailyCard').classList.toggle('is-claimed', claimed);

  const thumb = $('#dailyThumb');
  thumb.innerHTML = '';
  thumb.appendChild(thumbCanvas(cat, 128, 108));

  const dots = $('#streakDots');
  dots.innerHTML = '';
  const visited = lastSeven();
  visited.forEach((key) => {
    const i = document.createElement('i');
    i.classList.toggle('is-on', streak.days.includes(key));
    i.title = key;
    dots.appendChild(i);
  });
}

function claimToday() {
  if (!store.claimDaily()) {
    toast(t('toast.dailyDone'), '📅');
    return;
  }
  const id = store.dailyCat();
  const cat = CAT_MAP.get(id) || CATS[0];
  selectCat(id);
  store.addBond(id, 12);
  const v = store.nudgeMood(id, 8);
  if (stage) stage.setMood(v);
  audio.sparkle();
  audio.meow(cat.meow, 0.5);
  toast(t('toast.daily', { cat: pick(cat.name) }), '📅');
  renderDaily();
  renderJournal(true);
  checkDiscoveries();
  $('#play').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- treats ---------- */

const TREAT_IDS = ['fish', 'nip', 'cream'];

function buildTreatChips() {
  const host = $('#treatChips');
  if (!host) return;
  host.innerHTML = '';
  TREAT_IDS.forEach((id) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.treat = id;
    b.innerHTML = '<span></span>';
    b.querySelector('span').textContent = t(`stage.${id}`);
    b.addEventListener('click', () => {
      if (stage) {
        stage.setTreatKind(id);
        stage.setTool('treat');
        $$('#toolChips .chip').forEach((c) => c.classList.toggle('is-active', c.dataset.tool === 'treat'));
        $('#toolHint').textContent = t('stage.toolHint.treat');
        $('#toolHint').style.opacity = '1';
      }
      store.setSetting('treat', id);
      updateTreatButtons();
      audio.ensure();
    });
    host.appendChild(b);
  });
  updateTreatButtons();
}

function updateTreatButtons() {
  const cur = store.get().settings.treat || 'fish';
  $$('#treatChips .chip').forEach((c) => c.classList.toggle('is-active', c.dataset.treat === cur));
}

/* ---------- find-the-cat ---------- */

function renderGameFacts() {
  const canvas = $('#teaserCanvas');
  if (canvas) drawTeaser(canvas, CAT_MAP.get(store.dailyCat()) || CATS[1]);
  const host = $('#gameFacts');
  if (!host) return;
  host.innerHTML = '';
  const facts = t('game.facts');
  (Array.isArray(facts) ? facts : []).forEach((f) => {
    const li = document.createElement('li');
    li.textContent = f;
    host.appendChild(li);
  });
}

function renderGameHud(s) {
  $('#gameLevel').textContent = `${s.level}/${s.levels}`;
  $('#gameFound').textContent = `${s.found}/${s.total}`;
  const time = $('#gameTime');
  time.textContent = `${s.time}s`;
  time.classList.toggle('is-low', s.time <= 10);
  $('#gameHints').textContent = s.hints;
  $('#gameHint').disabled = s.hints <= 0 || s.state !== 'play';
}

function ensureGame() {
  if (game) return game;
  game = new FindCatGame($('#gameCanvas'), {
    onHud: renderGameHud,
    onFind: ({ left }) => {
      store.creditTreats(1);
      audio.chirp(true);
      toast(t('toast.gameFind', { n: left }), '🐟');
      journalDirty = true;
      renderJournal(true);
    },
    onMiss: () => audio.chirp(false),
    onLevelClear: () => {
      audio.sparkle();
      toast(t('game.roomClear'), '✨');
    },
    onWin: ({ found }) => {
      const id = store.get().current.cat;
      store.finishGame({ won: true, level: 3 });
      store.addBond(id, 15);
      const v = store.nudgeMood(id, 20);
      if (stage) stage.setMood(v);
      renderMood();
      audio.sparkle();
      toast(t('toast.gameWin', { n: found }), '🏆');
      renderJournal(true);
      checkDiscoveries();
    },
    onLose: ({ found }) => {
      store.finishGame({ won: false });
      toast(t('toast.gameLose', { n: found }), '⏳');
      renderJournal(true);
    }
  });
  return game;
}

function openGame() {
  const g = ensureGame();
  const dlg = $('#gameDialog');
  if (!dlg.open) dlg.showModal();
  g.resize();
  store.countGameStart();
  g.newRun();
  renderGameFacts();
}

/* ---------- i18n + theme ---------- */

function applyLang(lang) {
  setLang(lang);
  store.setSetting('lang', lang);
  applyStatic();
  renderSections();
  renderJournal(true);
  renderPickLabels();
  renderDaily();
  buildTreatChips();
  renderGameFacts();
  updateCatChip();
  renderMood();
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
  store.setSetting('theme', theme);
  const btn = $('#themeBtn');
  btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
  btn.setAttribute('aria-label', t(theme === 'dark' ? 'ui.darkOff' : 'ui.darkOn'));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#241c2c' : '#fff8f0');
}

function applySound(on) {
  audio.setEnabled(on);
  store.setSetting('sound', on);
  const btn = $('#soundBtn');
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.setAttribute('aria-label', t(on ? 'ui.soundOn' : 'ui.soundOff'));
}

/* ---------- stage ---------- */

function initStage() {
  const saved = store.get();
  activeScene = saved.current.scene || 'room';
  stage = new CatStage($('#stage'), {
    cat: saved.current.cat,
    scene: activeScene,
    acc: saved.current.acc,
    mood: store.moodOf(saved.current.cat),
    treatKind: saved.settings.treat || 'fish',
    onStroke: handleStroke,
    onPounce: handlePounce,
    onTreat: handleTreat,
    onMoodDelta: applyMoodDelta,
    onMeow: (pitch, energy) => audio.meow(pitch, energy),
    onComboBreak: () => setCombo(1),
    onTick: handleTick
  });
  stage.setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  stage.setSize(saved.settings.size || 1);
  setCombo(1);
  updateSceneButtons();
  updateAccButtons();
  renderMood();
}

function handleStroke({ zone, combo }) {
  const zoneKey = zone === 'head' ? 'ears' : zone === 'tail' ? 'tail' : zone === 'butt' ? 'butt' : 'back';
  store.addStroke(zoneKey, 1);
  store.addCombo(combo);
  setCombo(combo);
  journalDirty = true;

  // daily cat pays 50% more bond, without inflating the stroke counter
  if (store.dailyClaimed() && store.get().current.cat === store.dailyCat()) {
    dailyFrac += 0.5;
    const whole = Math.floor(dailyFrac);
    if (whole > 0) {
      dailyFrac -= whole;
      store.addBond(store.get().current.cat, whole);
    }
  }

  const v = store.nudgeMood(store.get().current.cat, 0.3);
  stage.setMood(v);
  if (performance.now() - lastMoodPaint > 400) {
    lastMoodPaint = performance.now();
    renderMood();
  }

  const first = store.metCat(store.get().current.cat);
  if (first) {
    const cat = CAT_MAP.get(store.get().current.cat);
    toast(t('toast.newCat', { cat: pick(cat.name) }), '🐾');
    audio.meow(cat.meow, 0.4);
  }

  if (combo > 0 && combo % 10 === 0) {
    audio.chirp(true);
    if (combo >= 15) toast(t('toast.combo', { n: combo }), '💫');
  }

  // purr starts once the hand has been slow and steady
  if (stage.purr > 0.35 && audio.enabled) audio.startPurr(stage.purr);
  if (stage.purr > 0.5) audio.setPurrLevel(stage.purr);

  checkDiscoveries();
  queueJournal();
}

function handlePounce() {
  store.countPounce();
  audio.chirp(true);
  journalDirty = true;
  checkDiscoveries();
  queueJournal();
}

function handleTreat(x, y, kind) {
  store.feedTreat(kind);
  audio.crunch();
  audio.meow(460, 0.6);
  toast(kind === 'nip' ? t('mood.nip') : t('toast.treat'), kind === 'nip' ? '🌿' : kind === 'cream' ? '🥛' : '🐟');
  journalDirty = true;
  checkDiscoveries();
  queueJournal();
}

function handleTick(seconds, purring) {
  store.addTime(seconds);
  if (purring) store.addPurr(seconds);
  if (purring && audio.enabled && !audio.purr) audio.startPurr(0.6);
  if (!purring && audio.purr && stage.purr < 0.15) audio.stopPurr();
  if (audio.purr) audio.setPurrLevel(stage.purr);

  if (activeScene === 'moonlight' || activeScene === 'moon') {
    store.update((s) => {
      s.stats.nightSeconds = (s.stats.nightSeconds || 0) + seconds;
      s.stats.longestVisit = (s.stats.longestVisit || 0) + seconds;
    }, { silent: true });
  } else {
    store.update((s) => { s.stats.longestVisit = (s.stats.longestVisit || 0) + seconds; }, { silent: true });
  }
  store.save();
  journalDirty = true;
  checkDiscoveries();
}

function setCombo(n) {
  const badge = $('#comboBadge');
  const num = $('#comboNum');
  if (!badge) return;
  if (n > 1) {
    badge.hidden = false;
    num.textContent = n;
  } else {
    badge.hidden = true;
  }
}

function checkDiscoveries() {
  const found = store.unlockDiscoveries();
  if (found.length) {
    audio.sparkle();
    found.forEach((a) => toast(t('toast.achievement', { name: pick(a.name) }), a.icon));
    if (found.some((a) => a.id === 'all_cats')) toast(t('toast.allCats'), '🏆');
    renderJournal(true);
  }
}

let journalTimer = null;
function queueJournal() {
  if (journalTimer) return;
  journalTimer = setTimeout(() => {
    journalTimer = null;
    if (journalDirty) renderJournal();
  }, 400);
}

/* ---------- journal ---------- */

function renderJournal(force) {
  const s = store.get();
  $('#statStrokes').textContent = s.stats.strokes;
  $('#statTime').textContent = fmtTime(s.stats.time || 0);
  $('#statCombo').textContent = s.stats.bestCombo || 0;
  $('#statTreats').textContent = s.stats.treats || 0;
  $('#statButt').textContent = s.stats.butt || 0;
  $('#statPounce').textContent = s.stats.pounces || 0;
  $('#statTail').textContent = s.stats.tail || 0;
  $('#statEars').textContent = s.stats.ears || 0;

  const met = store.totalMet();
  $('#collectionCount').textContent = `${met} / ${CATS.length}`;

  const list = $('#collectionList');
  list.innerHTML = '';
  CATS.forEach((cat) => {
    const rec = s.cats[cat.id] || { strokes: 0, met: false };
    const li = document.createElement('li');
    if (rec.met) li.classList.add('is-met');
    li.innerHTML = '<span class="dot"></span><span class="name"></span><span class="num"></span>';
    li.querySelector('.name').textContent = pick(cat.name);
    li.querySelector('.num').textContent = rec.met ? `${rec.strokes}` : t('journal.notMet');
    list.appendChild(li);
  });

  const dl = $('#discoveryList');
  dl.innerHTML = '';
  const found = ACHIEVEMENTS.filter((a) => s.discoveries.includes(a.id));
  if (!found.length) {
    const li = document.createElement('li');
    li.className = 'is-empty';
    li.textContent = t('journal.noDiscoveries');
    dl.appendChild(li);
  } else {
    found.forEach((a) => {
      const li = document.createElement('li');
      li.title = pick(a.desc);
      li.innerHTML = `<span>${a.icon}</span><span></span>`;
      li.lastElementChild.textContent = pick(a.name);
      dl.appendChild(li);
    });
  }

  if (force !== true) journalDirty = false;
  updateCatChip();
}

function updateCatChip() {
  const s = store.get();
  const cat = CAT_MAP.get(s.current.cat) || CATS[0];
  $('#catName').textContent = pick(cat.name);
  const bond = store.bondOf(cat.id);
  $('#bondLevel').textContent = t(`bond.${bond.level}`);
  $('#bondBar').style.width = `${Math.round(bond.progress * 100)}%`;
  renderMood();
}

/* ---------- content sections ---------- */

function renderSections() {
  // how to play
  const steps = t('how.items');
  const grid = $('#stepGrid');
  grid.innerHTML = '';
  (Array.isArray(steps) ? steps : []).forEach((s) => {
    const li = document.createElement('li');
    li.innerHTML = '<h3></h3><p></p>';
    li.querySelector('h3').textContent = s.t;
    li.querySelector('p').textContent = s.d;
    grid.appendChild(li);
  });

  // atlas
  const atlas = $('#atlasGrid');
  atlas.innerHTML = '';
  CATS.forEach((cat) => {
    const card = document.createElement('article');
    card.className = 'atlas-card';
    card.innerHTML = `
      <div class="atlas-thumb"><span class="atlas-met"></span></div>
      <div class="atlas-body">
        <h3></h3>
        <span class="atlas-coat"></span>
        <p class="atlas-note"></p>
        <div class="atlas-actions">
          <button class="btn btn-primary" type="button" data-act="pet"></button>
          <button class="btn btn-soft" type="button" data-act="meow"></button>
        </div>
      </div>`;
    card.querySelector('h3').textContent = pick(cat.name);
    card.querySelector('.atlas-coat').textContent = pick(cat.coatLabel);
    card.querySelector('.atlas-note').textContent = pick(cat.note);
    card.querySelector('[data-act="pet"]').textContent = t('atlas.petThis');
    card.querySelector('[data-act="meow"]').textContent = t('atlas.hear');
    const thumb = card.querySelector('.atlas-thumb');
    thumb.insertBefore(thumbCanvas(cat, 260, 208), thumb.firstChild);
    const metEl = card.querySelector('.atlas-met');
    metEl.textContent = (store.get().cats[cat.id] && store.get().cats[cat.id].met) ? t('journal.met') : t('journal.notMet');
    card.querySelector('[data-act="pet"]').addEventListener('click', () => {
      selectCat(cat.id);
      $('#play').scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast(pick(cat.name), '🐾');
    });
    card.querySelector('[data-act="meow"]').addEventListener('click', () => {
      audio.ensure();
      audio.meow(cat.meow, cat.personality.vocal);
    });
    atlas.appendChild(card);
  });

  // places
  const places = t('places.items');
  const pg = $('#placeGrid');
  pg.innerHTML = '';
  (Array.isArray(places) ? places : []).forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'place-card';
    const c = sceneThumb(p.id);
    btn.appendChild(c);
    const copy = document.createElement('div');
    copy.className = 'place-copy';
    copy.innerHTML = '<h3></h3><p></p>';
    copy.querySelector('h3').textContent = p.t;
    copy.querySelector('p').textContent = p.d;
    btn.appendChild(copy);
    btn.addEventListener('click', () => {
      setScene(p.id);
      $('#play').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    pg.appendChild(btn);
  });

  // faq
  const faq = t('faq.items');
  const fl = $('#faqList');
  fl.innerHTML = '';
  (Array.isArray(faq) ? faq : []).forEach((item, i) => {
    const d = document.createElement('details');
    d.open = i === 0;
    d.innerHTML = '<summary></summary><p></p>';
    d.querySelector('summary').textContent = item.q;
    d.querySelector('p').textContent = item.a;
    fl.appendChild(d);
  });

  renderGameFacts();
}

/* ---------- pickers ---------- */

function renderPickLabels() {
  // tool chips
  $$('#toolChips .chip').forEach((chip) => {
    const label = chip.querySelector('span');
    if (label && chip.dataset.tool) label.textContent = t(`stage.${chip.dataset.tool}`);
  });
  // acc chips
  $$('#accChips .chip').forEach((chip) => {
    const label = chip.querySelector('span');
    if (label) label.textContent = t(`stage.${chip.dataset.acc}`);
  });
  $('#toolHint').textContent = t(`stage.toolHint.${stage ? stage.tool : 'hand'}`);
}

function buildAccChips() {
  const host = $('#accChips');
  host.innerHTML = '';
  ['none', 'crown', 'ribbon', 'shades', 'scarf', 'flower'].forEach((id) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.acc = id;
    b.innerHTML = '<span></span>';
    b.querySelector('span').textContent = t(`stage.${id}`);
    b.addEventListener('click', () => {
      stage.setAcc(id);
      store.setCurrent({ acc: id });
      updateAccButtons();
    });
    host.appendChild(b);
  });
  updateAccButtons();
}

function updateAccButtons() {
  const cur = store.get().current.acc || 'none';
  $$('#accChips .chip').forEach((c) => c.classList.toggle('is-active', c.dataset.acc === cur));
}

function buildCatPicker() {
  const grid = $('#catPickerGrid');
  grid.innerHTML = '';
  CATS.forEach((cat) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cat-tile';
    b.dataset.cat = cat.id;
    b.appendChild(thumbCanvas(cat, 180, 150));
    const span = document.createElement('span');
    span.textContent = pick(cat.name);
    b.appendChild(span);
    b.addEventListener('click', () => {
      selectCat(cat.id);
      closeSheets();
    });
    grid.appendChild(b);
  });
}

function buildScenePicker() {
  const grid = $('#scenePickerGrid');
  grid.innerHTML = '';
  SCENES.forEach((sc) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'scene-tile';
    b.dataset.scene = sc.id;
    b.appendChild(sceneThumb(sc.id));
    const span = document.createElement('span');
    span.textContent = pick(sc.name);
    b.appendChild(span);
    b.addEventListener('click', () => {
      setScene(sc.id);
      closeSheets();
    });
    grid.appendChild(b);
  });
  $('#photoInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      customImage = img;
      stage.setCustomImage(img);
      setScene('custom', true);
      closeSheets();
    };
    img.src = URL.createObjectURL(file);
  });
}

function updateSceneButtons() {
  $$('#scenePickerGrid .scene-tile').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.scene === activeScene);
  });
}

function updateCatPickerActive() {
  const cur = store.get().current.cat;
  $$('#catPickerGrid .cat-tile').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.cat === cur);
  });
}

function selectCat(id) {
  if (!CAT_MAP.get(id)) return;
  store.setCurrent({ cat: id });
  stage.setCat(id);
  stage.setMood(store.moodOf(id));
  updateCatChip();
  updateCatPickerActive();
  journalDirty = true;
  if (id === store.dailyCat()) renderDaily();
}

function setScene(id, forced) {
  if (!forced && !SCENES.some((s) => s.id === id)) return;
  activeScene = id;
  stage.setScene(id);
  store.setCurrent({ scene: id });
  updateSceneButtons();
  if (id === 'moonlight' || id === 'moon') {
    if (document.documentElement.dataset.theme !== 'dark') applyTheme('dark');
  } else if (document.documentElement.dataset.theme === 'dark') {
    applyTheme('light');
  }
}

function closeSheets() {
  $$('dialog[open]').forEach((d) => d.close());
}

/* ---------- sharing ---------- */

function currentShareURL() {
  const s = store.get();
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('cat', s.current.cat);
  url.searchParams.set('scene', s.current.scene);
  return url.toString();
}

function renderPostcard() {
  const c = $('#postcard');
  const ctx = c.getContext('2d');
  const w = c.width, h = c.height;
  const snap = stage.snapshot(w, h - 150);
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(snap, 0, 0, w, h - 150);

  const s = store.get();
  const cat = CAT_MAP.get(s.current.cat) || CATS[0];
  ctx.fillStyle = '#fffaf3';
  ctx.fillRect(0, h - 150, w, 150);
  ctx.fillStyle = '#a34d3c';
  ctx.font = 'italic 34px Georgia';
  ctx.fillText('purrfect', 60, h - 86);
  ctx.fillStyle = '#452c26';
  ctx.font = '30px Georgia';
  ctx.fillText(`${pick(cat.name)} · ${t(`bond.${store.bondOf(cat.id).level}`)}`, 60, h - 42);
  ctx.fillStyle = '#8a6b60';
  ctx.font = '20px Georgia';
  ctx.textAlign = 'right';
  ctx.fillText(`${s.stats.strokes} strokes · ${fmtTime(s.stats.time)}`, w - 60, h - 42);
  ctx.textAlign = 'left';
}

function downloadPostcard() {
  renderPostcard();
  const c = $('#postcard');
  c.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `purrfect-${store.get().current.cat}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    store.unlock('postcard');
    toast(t('toast.postcard'), '📮');
    renderJournal(true);
  }, 'image/png');
}

async function copyLink() {
  const url = currentShareURL();
  try {
    await navigator.clipboard.writeText(url);
    toast(t('ui.copied'), '🔗');
  } catch (e) {
    const input = document.createElement('input');
    input.value = url;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    input.remove();
    toast(t('ui.copied'), '🔗');
  }
}

/* ---------- wiring ---------- */

function bindUI() {
  $('#langBtn').addEventListener('click', () => {
    applyLang(getLang() === 'zh' ? 'en' : 'zh');
  });
  $('#themeBtn').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    applyTheme(dark ? 'dark' : 'light');
    setScene(dark ? 'moonlight' : 'room');
  });
  $('#soundBtn').addEventListener('click', () => applySound(!store.get().settings.sound));
  $('#hudSound').addEventListener('click', () => applySound(!store.get().settings.sound));
  $('#hudScene').addEventListener('click', () => {
    buildScenePicker();
    $('#sceneDialog').showModal();
    updateSceneButtons();
  });
  $('#hudShare').addEventListener('click', openShare);

  $$('#toolChips .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      $$('#toolChips .chip').forEach((c) => c.classList.toggle('is-active', c === chip));
      stage.setTool(chip.dataset.tool);
      $('#toolHint').textContent = t(`stage.toolHint.${chip.dataset.tool}`);
      $('#toolHint').style.opacity = '1';
      audio.ensure();
    });
  });

  $('#sizeRange').addEventListener('input', (e) => {
    const v = Number(e.target.value) / 100;
    stage.setSize(v);
    store.setSetting('size', v);
  });

  $('#catPickerBtn').addEventListener('click', () => {
    buildCatPicker();
    $('#catDialog').showModal();
    updateCatPickerActive();
  });
  $('#sceneBtn').addEventListener('click', () => {
    buildScenePicker();
    $('#sceneDialog').showModal();
    updateSceneButtons();
  });
  $('#shareBtn').addEventListener('click', openShare);

  $$('[data-close]').forEach((b) => b.addEventListener('click', closeSheets));
  $$('dialog.sheet').forEach((d) => {
    d.addEventListener('click', (e) => {
      if (e.target === d) d.close();
    });
  });

  $('#downloadPostcard').addEventListener('click', downloadPostcard);
  $('#copyLink').addEventListener('click', copyLink);

  $('#dailyClaim').addEventListener('click', claimToday);
  const startGame = () => {
    audio.ensure();
    openGame();
  };
  $('#gameBtn').addEventListener('click', startGame);
  $('#gameBtnToolbar').addEventListener('click', startGame);
  $('#gameHint').addEventListener('click', () => { if (game) game.hint(); });
  $('#gameRestart').addEventListener('click', () => {
    if (!game) return;
    store.countGameStart();
    game.newRun();
  });
  $('#gameDialog').addEventListener('close', () => { if (game) game.stop(); });

  if (navigator.share) {
    const b = $('#shareNative');
    b.hidden = false;
    b.addEventListener('click', async () => {
      try {
        await navigator.share({ title: 'Purrfect', text: t('hero.sub'), url: currentShareURL() });
      } catch (e) { /* dismissed */ }
    });
  }

  $('#resetBtn').addEventListener('click', () => {
    if (!window.confirm(t('ui.resetAsk'))) return;
    store.reset();
    renderJournal(true);
    applySound(store.get().settings.sound);
    if (stage) {
      stage.setCat(store.get().current.cat);
      stage.setMood(store.moodOf(store.get().current.cat));
      stage.setTreatKind(store.get().settings.treat || 'fish');
    }
    if (game) game.stop();
    buildTreatChips();
    renderDaily();
    renderMood();
    toast(t('ui.reset'), '🧹');
  });

  // keyboard petting
  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') {
      const near = document.activeElement === document.body || document.activeElement === $('#stage');
      if (!near) return;
      e.preventDefault();
      stage.pat('back');
      audio.ensure();
    } else if (k === 't') {
      stage.pat('tail');
    } else if (k === 'p') {
      stage.pat('butt');
    }
  });

  // wake audio on the very first interaction
  const wake = () => { audio.ensure(); window.removeEventListener('pointerdown', wake); };
  window.addEventListener('pointerdown', wake);

  window.addEventListener('pagehide', () => store.flush());
}

function openShare() {
  renderPostcard();
  const d = $('#shareDialog');
  if (!d.open) d.showModal();
}

/* ---------- boot ---------- */

function boot() {
  const saved = store.load();

  const sysZh = (navigator.language || 'en').toLowerCase().startsWith('zh');
  const initialLang = saved.settings.lang || (sysZh ? 'zh' : 'en');
  setLang(LANGS.includes(initialLang) ? initialLang : 'en');

  applyStatic();
  renderSections();

  applyTheme(saved.settings.theme === 'dark' ? 'dark' : 'light');
  audio.setEnabled(saved.settings.sound !== false);

  // deep link: ?cat=orange&scene=moon
  const params = new URLSearchParams(window.location.search);
  const catParam = params.get('cat');
  const sceneParam = params.get('scene');
  if (catParam && CAT_MAP.has(catParam)) saved.current.cat = catParam;
  if (sceneParam && SCENES.some((s) => s.id === sceneParam)) saved.current.scene = sceneParam;

  initStage();
  if ((saved.current.scene === 'moonlight' || saved.current.scene === 'moon') && document.documentElement.dataset.theme !== 'dark') {
    applyTheme('dark');
  }
  buildAccChips();
  buildTreatChips();
  renderPickLabels();
  renderJournal(true);
  renderDaily();
  renderMood();
  bindUI();

  $('#sizeRange').value = String(Math.round((saved.settings.size || 1) * 100));
  const snd = saved.settings.sound !== false;
  $('#soundBtn').setAttribute('aria-pressed', snd ? 'true' : 'false');
  $('#soundBtn').setAttribute('aria-label', t(snd ? 'ui.soundOn' : 'ui.soundOff'));

  // keyboard focus for the canvas
  const canvas = $('#stage');
  canvas.tabIndex = 0;

  store.subscribe(() => { journalDirty = true; });
  window.__purr = { store, get stage() { return stage; }, audio, get game() { return game; } };

  // service worker for offline use (only on http/https)
  const devHost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !devHost) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
        // keep looking for deploys: when the tab comes back to the front and every 15 minutes
        const check = () => { reg.update().catch(() => {}); };
        document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
        setInterval(check, 15 * 60 * 1000);
      }).catch(() => { /* offline support is optional */ });
    });
    // a newer worker took over: reload once so the fresh scripts actually run
    if (navigator.serviceWorker.controller) {
      let swapped = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (swapped) return;
        swapped = true;
        location.reload();
      });
    }
  }
}

document.addEventListener('DOMContentLoaded', boot);
