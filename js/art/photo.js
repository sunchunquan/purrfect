/* Photoreal cat sprites.
   The studio photos in assets/cats/*.webp are already cut out (alpha), trimmed and normalised to
   the same 820px height, so the renderer can treat them as one rig: the paws sit on the floor line
   and the body centre sits on the stage centre. Everything else is cheap 2.5D: breathing, weight
   shift, purr vibration, a pounce arc, a roll wobble and a floor shadow. */

import { drawAccessory } from './cat.js';

export const SPRITE = { h: 420, ground: 552 };

const PHOTO_IDS = [
  'black', 'orange', 'calico', 'white', 'silver', 'tuxedo', 'tortie',
  'blue', 'brown', 'siamese', 'ragdoll', 'siberian', 'norwegian'
];

const imgs = new Map();
const waiting = new Map();
let started = false;

export const photoURL = (id) => `assets/cats/${id}.webp`;

export function photoReady(id) {
  return imgs.has(id);
}

export function photoCount() {
  return imgs.size;
}

export function photoTotal() {
  return PHOTO_IDS.length;
}

function loadOne(id, attempt = 0) {
  if (imgs.has(id)) return Promise.resolve(imgs.get(id));
  if (attempt === 0 && waiting.has(id)) return waiting.get(id);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { imgs.set(id, img); waiting.delete(id); resolve(img); };
    img.onerror = () => {
      waiting.delete(id);
      // one retry with a cache-busting query: a flaky first fetch must not leave the vector cat
      if (attempt < 1) { resolve(loadOne(id, attempt + 1)); return; }
      resolve(null); // missing file: callers fall back to the vector cat
    };
    img.src = photoURL(id) + (attempt ? `?r=${Date.now()}` : '');
  });
  if (attempt === 0) waiting.set(id, p);
  return p;
}

/* Resolves with the sprite once it is decoded (null when the file is missing). */
export const whenPhoto = (id) => loadOne(id);

/* Load the cat that is on screen first, then fetch the rest three at a time in the background. */
export function ensurePhotos(firstId) {
  if (started) return;
  started = true;
  const first = firstId || PHOTO_IDS[0];
  const rest = PHOTO_IDS.filter((id) => id !== first);
  let i = 0;
  const worker = () => {
    if (i >= rest.length) return;
    const id = rest[i++];
    loadOne(id).then(() => setTimeout(worker, 20));
  };
  loadOne(first).then(() => { for (let k = 0; k < 3; k++) worker(); });
}

/* ---------- geometry ---------- */

const headSize = (cat, h) => {
  const fluff = cat.fluff ?? 0.2;
  const rx = 0.15 * h * (1 + fluff * 0.3);
  return { rx, ry: rx * 0.84 };
};

/* Hit testing only needs head + tail points, so the photo returns the same shape of object the
   vector cat does and every existing interaction keeps working unchanged. */
function geomFor(cat, st, w, h) {
  const { rx, ry } = headSize(cat, h);
  const cx = 500 + (st.look?.x || 0) * 5;
  const cy = SPRITE.ground - h + h * 0.165 - (st.pounce || 0) * 30;
  const half = w * 0.21;
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const k = i / 8;
    pts.push({ x: cx - half + k * half * 2, y: SPRITE.ground - 10 - Math.sin(k * Math.PI) * 5, w: 26 });
  }
  return {
    head: { cx, cy, rx, ry, top: cy - ry, bottom: cy + ry },
    neck: { x: cx, y: cy + ry * 1.02 },
    muzzle: { cx, cy: cy + ry * 0.5 },
    tailPts: pts,
    foreLegs: [{ x: cx - w * 0.1, w: 30 }, { x: cx + w * 0.1, w: 30 }],
    hindFeet: []
  };
}

/* ---------- accessories ---------- */

const ACC = {
  crown: { k: 0.92, ny: 0, oy: 33 },
  flower: { k: 1.42, ny: 0, ox: -36, oy: 80 },
  shades: { k: 0.95, ny: 0 },
  ribbon: { k: 1.05, ny: 1.85 },
  scarf: { k: 1.18, ny: 1.9 }
};

/* Each piece is authored against the vector head (rx 146), so scaling by rx/49 keeps its own
   internal offsets meaningful and lets it sit on a much smaller photographic head. */
function accessory(ctx, id, head, cat, st) {
  const spec = ACC[id];
  if (!spec) return;
  const k = spec.k * (head.rx / 64);
  ctx.save();
  ctx.translate((spec.ox || 0) * k, (spec.oy || 0) * k);
  ctx.scale(k, k);
  drawAccessory(ctx, id, {
    head: { cx: 0, cy: 0, rx: 146, ry: 98 },
    neck: { x: 0, y: (head.ry * spec.ny) / k + 6 },
    muzzle: { cx: 0, cy: 52 },
    ears: { l: { bx: -78, by: -74, side: -1 }, r: { bx: 78, by: -74, side: 1 } }
  }, cat, st);
  ctx.restore();
}

/* ---------- drawing ---------- */

function floorShadow(ctx, w, moodK, lift) {
  // stays on the floor while the body leaves it, and shrinks the higher the cat gets
  const cy = -3 - lift;
  const k = 1 / (1 + Math.max(0, -lift) / 120);
  const rx = w * 0.46 * k;
  const g = ctx.createRadialGradient(0, cy, 2, 0, cy, rx);
  g.addColorStop(0, `rgba(58,38,34,${0.3 * moodK})`);
  g.addColorStop(0.55, `rgba(58,38,34,${0.13 * moodK})`);
  g.addColorStop(1, 'rgba(58,38,34,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, cy, rx, (14 + rx * 0.05) * k, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Draw a photoreal cat. Returns the same geometry contract as the vector renderer, or null when
 * the sprite is not loaded yet (callers then draw the vector cat for that frame).
 */
export function drawCatPhoto(ctx, cat, st, accessories = []) {
  const img = imgs.get(cat.id);
  if (!img) return null;

  const mood = st.mood || 'calm';
  const t = st.t || 0;
  const purr = st.purr || 0;
  const pounce = st.pounce || 0;
  const roll = st.roll || 0;
  const squish = st.squish || 0;
  const look = st.look || { x: 0, y: 0 };
  const moodK = mood === 'low' ? 0.84 : mood === 'happy' ? 1.05 : 1;

  const h = SPRITE.h * (st.size || 1);
  const w = h * (img.width / img.height);
  const head = headSize(cat, h);

  const rate = mood === 'happy' ? 1.9 : mood === 'low' ? 1.05 : 1.45;
  const breathe = Math.sin(t * rate);
  const bob = Math.sin(t * 0.85) * 1.6 + Math.sin(t * 1.9) * 0.5;
  const jitter = purr > 0.02 ? Math.sin(t * 46) * 0.85 * purr : 0;
  // a rough stroke pulls the body back; the ears would do the talking on a drawn cat
  const earBack = Math.min(0, (st.earL || 0) + 0.1);

  const sx = 1 - 0.006 * breathe + 0.03 * squish + 0.018 * pounce - 0.02 * roll;
  const sy = 1 + 0.008 * breathe - 0.035 * squish + 0.035 * pounce + 0.02 * roll;
  const rot = roll * 0.17 + (st.headTilt || 0) * 0.028 + look.x * 0.01 + earBack * 0.07;
  const dx = look.x * 5 + jitter;
  const dy = bob + jitter * 0.35 - pounce * 30 - roll * 3 + earBack * 5;

  ctx.save();
  ctx.translate(500 + dx, SPRITE.ground + dy);

  floorShadow(ctx, w, moodK, dy);

  // warm light pool when the cat is pleased, so a happy cat still reads in a dim scene
  if (mood === 'happy' && purr > 0.15) {
    const gl = ctx.createRadialGradient(0, -h * 0.55, 10, 0, -h * 0.55, w * 0.95);
    gl.addColorStop(0, `rgba(255,226,186,${0.16 * Math.min(1, purr)})`);
    gl.addColorStop(1, 'rgba(255,226,186,0)');
    ctx.fillStyle = gl;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.5, w * 0.72, h * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(rot);
  ctx.scale(sx, sy);
  // scene grade: a photo needs to sit in the room's light, not on top of it
  const grade = st.grade || '';
  if (grade) ctx.filter = grade;
  ctx.drawImage(img, -w / 2, -h, w, h);
  if (grade) ctx.filter = 'none';

  if (accessories.length) {
    ctx.save();
    ctx.translate(0, -h * 0.835);
    for (const acc of accessories) {
      if (acc && acc !== 'none') accessory(ctx, acc, head, cat, st);
    }
    ctx.restore();
  }

  ctx.restore();

  return geomFor(cat, st, w, h);
}
