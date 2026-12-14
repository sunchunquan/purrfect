/* Local save file. Everything lives in localStorage — no accounts, no sync, no network. */

import { CAT_IDS } from './cats.js';
import { ACHIEVEMENTS } from './i18n.js';

const KEY = 'purrfect.save.v1';
export const BOND_STEPS = [0, 60, 220, 600, 1400];

/* Mood is a per-cat, per-day value. It drifts down while you are away but never
   bottoms out — a cat is always at least mildly pleased to see you. */
const MOOD_FLOOR = 25;
const MOOD_START = 58;
const MOOD_DECAY_PER_HOUR = 2.2;

export const TREATS = ['fish', 'nip', 'cream'];

function defaults() {
  return {
    version: 1,
    settings: { sound: true, theme: 'light', lang: null, size: 1, treat: 'fish' },
    current: { cat: 'black', scene: 'room', acc: 'none' },
    stats: {
      strokes: 0, time: 0, bestCombo: 0, treats: 0, butt: 0, pounces: 0,
      tail: 0, ears: 0, back: 0, purrSeconds: 0, nightSeconds: 0, longestVisit: 0,
      catnip: 0, games: 0
    },
    cats: {},
    mood: {},
    daily: { last: null, streak: 0, best: 0, total: 0, days: [], claimedFor: null, cat: null },
    game: { plays: 0, wins: 0, bestLevel: 0 },
    discoveries: [],
    lastVisit: null,
    visits: 0
  };
}

function clone(o) { return JSON.parse(JSON.stringify(o)); }

let state = defaults();
const listeners = new Set();
let saveTimer = null;

/* Deep-merge a save over the defaults. Keys that only exist in the save are kept
   too, so adding a new dictionary (mood, daily, game) never wipes old progress. */
function merge(base, incoming) {
  const out = clone(base);
  if (!incoming || typeof incoming !== 'object') return out;
  Object.keys(incoming).forEach((k) => {
    const b = incoming[k];
    if (b == null) return;
    const a = out[k];
    if (a && typeof a === 'object' && !Array.isArray(a) && typeof b === 'object' && !Array.isArray(b)) {
      out[k] = merge(a, b);
    } else {
      out[k] = clone(b);
    }
  });
  return out;
}

/* ---------- dates ---------- */

export function dayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function previousDay(key) {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

/* Same date, same cat — everywhere in the world. */
export function dailyCatFor(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return CAT_IDS[(h >>> 0) % CAT_IDS.length];
}

/* ---------- mood ---------- */

export function moodOf(catId) {
  const rec = state.mood[catId];
  return rec && typeof rec.v === 'number' ? rec.v : MOOD_START;
}

export function nudgeMood(catId, delta) {
  const now = Date.now();
  const rec = state.mood[catId] || { v: MOOD_START, t: now };
  rec.v = Math.max(MOOD_FLOOR, Math.min(100, rec.v + delta));
  rec.t = now;
  state.mood[catId] = rec;
  save();
  return rec.v;
}

export function moodHigh(catId, min = 90) {
  return moodOf(catId) >= min;
}

function decayMood(now) {
  CAT_IDS.forEach((id) => {
    const rec = state.mood[id];
    if (!rec || typeof rec.v !== 'number') return;
    const hours = Math.max(0, (now - (rec.t || now)) / 3600000);
    rec.v = Math.max(MOOD_FLOOR, Math.min(100, rec.v - hours * MOOD_DECAY_PER_HOUR));
    rec.t = now;
  });
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = merge(defaults(), JSON.parse(raw));
  } catch (e) { state = defaults(); }
  // keep the collection shape predictable
  if (!state.cats || typeof state.cats !== 'object') state.cats = {};
  CAT_IDS.forEach((id) => {
    if (!state.cats[id]) state.cats[id] = { strokes: 0, bestCombo: 0, met: false };
  });
  if (!state.mood || typeof state.mood !== 'object') state.mood = {};
  if (!state.daily || typeof state.daily !== 'object') state.daily = defaults().daily;
  if (!Array.isArray(state.daily.days)) state.daily.days = [];
  if (!state.game || typeof state.game !== 'object') state.game = defaults().game;
  if (!Array.isArray(state.discoveries)) state.discoveries = [];

  const now = Date.now();
  decayMood(now);
  recordDay(dayKey(new Date(now)));

  state.visits = (state.visits || 0) + 1;
  state.lastVisit = now;
  return state;
}

/* Count today in the visit streak. Claiming the daily card is a separate step. */
function recordDay(today) {
  const d = state.daily;
  if (d.last === today) {
    d.cat = dailyCatFor(today);
    return;
  }
  d.streak = d.last === previousDay(today) ? (d.streak || 0) + 1 : 1;
  d.best = Math.max(d.best || 0, d.streak);
  d.total = (d.total || 0) + 1;
  d.last = today;
  d.cat = dailyCatFor(today);
  d.claimedFor = null;
  d.days = [...d.days.filter((k) => k !== today), today].slice(-60);
}

export function get() { return state; }

export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }, 350);
}

export function flush() {
  clearTimeout(saveTimer);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  listeners.forEach((fn) => {
    try { fn(state); } catch (e) { /* one bad listener must not break the rest */ }
  });
}

export function update(mutator, options = {}) {
  mutator(state);
  save();
  if (!options.silent) emit();
}

export function setSetting(key, value) {
  state.settings[key] = value;
  save();
  emit();
}

export function metCat(id) {
  const rec = state.cats[id] || (state.cats[id] = { strokes: 0, bestCombo: 0, met: false });
  if (rec.met) return false;
  rec.met = true;
  save();
  emit();
  return true;
}

export function addStroke(zone, amount = 1) {
  state.stats.strokes += amount;
  if (zone && state.stats[zone] != null) state.stats[zone] += amount;
  const cat = state.cats[state.current.cat];
  if (cat) {
    cat.strokes += amount;
    cat.met = true;
  }
  save();
  return state.stats.strokes;
}

export function addCombo(value) {
  const cat = state.cats[state.current.cat];
  if (value > state.stats.bestCombo) state.stats.bestCombo = value;
  if (cat && value > cat.bestCombo) cat.bestCombo = value;
  save();
}

export function addTime(seconds) {
  state.stats.time += seconds;
  save();
}

export function addPurr(seconds) {
  state.stats.purrSeconds += seconds;
  save();
}

export function feedTreat(kind = 'fish') {
  state.stats.treats += 1;
  if (kind === 'nip') state.stats.catnip = (state.stats.catnip || 0) + 1;
  save();
}

/* Bond-only points (daily card reward, mini game) — they should not inflate stroke counts. */
export function addBond(catId, amount) {
  const rec = state.cats[catId] || (state.cats[catId] = { strokes: 0, bestCombo: 0, met: false });
  rec.strokes += amount;
  rec.met = true;
  save();
  return rec.strokes;
}

export function creditTreats(n = 1) {
  state.stats.treats += n;
  save();
  return state.stats.treats;
}

/* ---------- daily card ---------- */

export function daily() { return state.daily; }

export function dailyCat() { return dailyCatFor(dayKey()); }

export function dailyClaimed() { return state.daily.claimedFor === dayKey(); }

/* Returns true the first time it is called on a given day. */
export function claimDaily() {
  const today = dayKey();
  if (state.daily.claimedFor === today) return false;
  state.daily.claimedFor = today;
  state.daily.cat = dailyCatFor(today);
  if (!state.daily.days.includes(today)) {
    state.daily.days = [...state.daily.days, today].slice(-60);
  }
  save();
  emit();
  return true;
}

export function streakOf() {
  const d = state.daily;
  return {
    streak: d.streak || 0,
    best: d.best || 0,
    total: d.total || 0,
    last: d.last,
    days: (d.days || []).slice(-7)
  };
}

/* ---------- mini game ---------- */

export function countGameStart() {
  state.stats.games = (state.stats.games || 0) + 1;
  state.game.plays = (state.game.plays || 0) + 1;
  save();
}

export function finishGame({ won = false, level = 0, found = 0 } = {}) {
  if (won) {
    state.game.wins = (state.game.wins || 0) + 1;
    state.game.bestLevel = Math.max(state.game.bestLevel || 0, level);
  }
  if (found) state.stats.treats += found;
  save();
  return found;
}

export function countPounce() {
  state.stats.pounces += 1;
  save();
}

export function bondOf(catId) {
  const strokes = (state.cats[catId] && state.cats[catId].strokes) || 0;
  let level = 0;
  BOND_STEPS.forEach((step, i) => { if (strokes >= step) level = i; });
  const next = BOND_STEPS[Math.min(level + 1, BOND_STEPS.length - 1)];
  const floor = BOND_STEPS[level];
  const progress = level >= BOND_STEPS.length - 1 ? 1 : Math.min(1, (strokes - floor) / (next - floor));
  return { level, progress, strokes, next };
}

export function totalMet() {
  return CAT_IDS.filter((id) => state.cats[id] && state.cats[id].met).length;
}

/* Which discoveries does the current save qualify for? */
export function eligibleDiscoveries() {
  const s = state.stats;
  const met = totalMet();
  const has = (id) => state.discoveries.includes(id);
  const out = [];
  const check = (id, cond) => { if (cond && !has(id)) out.push(id); };
  check('first_pet', s.strokes > 0);
  check('combo_15', s.bestCombo >= 15);
  check('combo_40', s.bestCombo >= 40);
  check('all_cats', met >= CAT_IDS.length);
  check('treats_5', s.treats >= 5);
  check('tail_20', s.tail >= 20);
  check('butt_10', s.butt >= 10);
  check('pounce_10', s.pounces >= 10);
  check('night_owl', s.nightSeconds >= 60);
  check('long_stay', s.longestVisit >= 600);
  check('purr_master', s.purrSeconds >= 30);
  check('daily_7', (state.daily.streak || 0) >= 7);
  check('catnip_5', (s.catnip || 0) >= 5);
  check('find_cat', (state.game.wins || 0) >= 1);
  check('mood_90', Object.keys(state.mood).some((id) => state.mood[id] && state.mood[id].v >= 90));
  return out;
}

export function unlockDiscoveries() {
  const fresh = eligibleDiscoveries();
  if (!fresh.length) return [];
  state.discoveries.push(...fresh);
  save();
  emit();
  return fresh.map((id) => ACHIEVEMENTS.find((a) => a.id === id)).filter(Boolean);
}

export function unlock(id) {
  if (!id || state.discoveries.includes(id)) return null;
  const found = ACHIEVEMENTS.find((a) => a.id === id);
  if (!found) return null;
  state.discoveries.push(id);
  save();
  emit();
  return found;
}

export function reset() {
  const settings = clone(state.settings);
  const current = clone(state.current);
  state = defaults();
  state.settings = settings;
  state.current = current;
  CAT_IDS.forEach((id) => { state.cats[id] = { strokes: 0, bestCombo: 0, met: false }; });
  recordDay(dayKey());
  flush();
  emit();
}

export function setCurrent(patch) {
  Object.assign(state.current, patch);
  save();
  emit();
}

export { KEY };
