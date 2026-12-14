/* Procedural cat renderer.
   No sprite sheets: every cat is painted from paths, so coats, fluff and poses stay crisp at any size.
   Coordinates live in a fixed 1000 x 660 stage; the caller scales the context.

   Anatomy anchors (all hand-tuned):
     head   centre (500, 254), spans y 146..362
     body   shoulders 330 -> hips 470 -> floor 552
     legs   two columns at x 464 / 536, paws at y 538
     tail   leaves the right hip at (648, 486) and curls up beside the body */

export const STAGE = { w: 1000, h: 660, ground: 552 };

const TAU = Math.PI * 2;

/* ---------- utils ---------- */

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a, b, k) => a + (b - a) * k;

function seedOf(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function shadeHex(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * amt)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function withAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function luma(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

function ellipsePath(cx, cy, rx, ry, rot = 0) {
  const p = new Path2D();
  p.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
  return p;
}

function blobPath(cx, cy, rx, ry, seed, wobble = 0, points = 18) {
  const rnd = mulberry32(seed);
  const p = new Path2D();
  const pts = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * TAU - Math.PI / 2;
    const k = 1 + (rnd() * 2 - 1) * wobble;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const s = mid(pts[points - 1], pts[0]);
  p.moveTo(s[0], s[1]);
  for (let i = 0; i < points; i++) {
    const cur = pts[i], nxt = pts[(i + 1) % points], m = mid(cur, nxt);
    p.quadraticCurveTo(cur[0], cur[1], m[0], m[1]);
  }
  p.closePath();
  return p;
}

function fillPath(ctx, path, style) {
  ctx.fillStyle = style;
  ctx.fill(path);
}

function softBlob(ctx, x, y, r, color, alpha = 1) {
  const g = ctx.createRadialGradient(x, y, r * 0.4, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.72, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ---------- 2.5D shading rig ----------
   One key light from the upper left, one warm bounce from the floor.
   Head, body, tail and paws all run through the same three passes
   (sphere base -> form shadow -> lit rim) so the eye reads them as one solid object
   instead of a stack of flat cut-outs. */

const LIGHT = { x: -0.5, y: -0.866 };           // unit vector pointing at the key light
const SHADOW_TINT = '48,30,36';
const LIGHT_TINT = '255,250,240';
const BOUNCE_TINT = '255,214,168';

const rgba = (tint, a) => `rgba(${tint},${a})`;

/* alpha for a colour that may already be an rgb() string (shadeHex output) or plain hex */
function fade(color, a) {
  if (color[0] === '#') return withAlpha(color, a);
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (!m) return color;
  const [r, g, b] = m[1].split(',').map((v) => v.trim());
  return `rgba(${r},${g},${b},${a})`;
}

/* pale coats swallow a soft gradient, dark coats swallow a hard one.
   This returns how much extra form shadow a given palette needs to still read as a cylinder. */
function reliefK(pal) {
  const l = luma(pal.base);
  return l > 0.72 ? 1.22 : l > 0.55 ? 1.1 : l < 0.3 ? 0.9 : 1;
}

/* sphere-ish base: bright on the lit side, core colour in the middle, dark on the far side */
function volumeBase(ctx, band, pal, lift = 0) {
  const { cx, cy, rx, ry } = band;
  const pale = luma(pal.base) > 0.72;
  const g = ctx.createRadialGradient(
    cx + LIGHT.x * rx * 0.58, cy + LIGHT.y * ry * 0.62, Math.min(rx, ry) * 0.1,
    cx + LIGHT.x * rx * 0.12, cy + LIGHT.y * ry * 0.12, Math.max(rx, ry) * 1.22
  );
  g.addColorStop(0, shadeHex(pal.light, 0.06 + lift));
  g.addColorStop(0.46, pal.base);
  g.addColorStop(1, pale ? shadeHex(pal.shade, -0.07) : pal.shade);
  return g;
}

/* soft elliptical falloff, used for every cast shadow */
function softEllipseShadow(ctx, cx, cy, rx, ry, alpha, tint = SHADOW_TINT) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
  g.addColorStop(0, rgba(tint, alpha));
  g.addColorStop(0.58, rgba(tint, alpha * 0.78));
  g.addColorStop(1, rgba(tint, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* small glossy highlight — vinyl-toy specular, not a lens flare */
function gloss(ctx, x, y, rx, ry, rot = 0, a = 0.42) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  g.addColorStop(0, `rgba(255,255,255,${a})`);
  g.addColorStop(0.5, `rgba(255,255,255,${a * 0.42})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* coat patch with a feathered edge so markings sit *on* the volume instead of on top of it.
   The gradient is built in a squashed space so the falloff follows the patch's own ellipse. */
function softPatch(ctx, cx, cy, rx, ry, seed, wobble, color, alpha = 1, feather = 0.55) {
  const p = blobPath(cx, cy, rx, ry, seed, wobble, 14);
  ctx.save();
  ctx.clip(p);
  ctx.translate(cx, cy);
  const sy = ry / Math.max(0.1, rx);
  ctx.scale(1, sy);
  const r = rx * 1.03;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, withAlpha(color, alpha));
  g.addColorStop(feather, withAlpha(color, alpha * 0.94));
  g.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* The volume pass. Painted *after* the coat so patterns are shaded along with the fur,
   then the same outline is nudged toward the light for a rim and away from it for a contact edge. */
function volumeRelief(ctx, path, band, opt = {}) {
  const { rim = 0.5, bounce = 0, ao = 0.2, dark = 0.3, light = 0.2, k = 1 } = opt;
  const { cx, cy, rx, ry } = band;
  const x0 = cx - rx * 1.5, y0 = cy - ry * 1.5, w = rx * 3, h = ry * 3;
  const dk = Math.min(0.62, dark * k);
  const oc = Math.min(0.3, ao * k);

  ctx.save();
  ctx.clip(path);

  const lx = cx + LIGHT.x * rx, ly = cy + LIGHT.y * ry;
  const sx = cx - LIGHT.x * rx * 1.05, sy = cy - LIGHT.y * ry * 1.05;

  const g = ctx.createLinearGradient(lx, ly, sx, sy);
  g.addColorStop(0, rgba(LIGHT_TINT, light));
  g.addColorStop(0.34, rgba(LIGHT_TINT, 0));
  g.addColorStop(0.64, rgba(SHADOW_TINT, 0));
  g.addColorStop(1, rgba(SHADOW_TINT, dk));
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, w, h);

  // the terminator curls around the form instead of cutting straight across it:
  // a small radial pocket on the shadow side is enough (and much cheaper than a full-canvas pass)
  const tg = ctx.createRadialGradient(sx, sy, Math.min(rx, ry) * 0.2, sx, sy, Math.max(rx, ry) * 0.95);
  tg.addColorStop(0, rgba(SHADOW_TINT, dk * 0.5));
  tg.addColorStop(1, rgba(SHADOW_TINT, 0));
  ctx.fillStyle = tg;
  ctx.fillRect(sx - rx, sy - ry, rx * 2.2, ry * 2.2);

  if (oc > 0) {
    // contact occlusion is folded into the bottom of the key gradient's fill area to save a pass
    const ag = ctx.createLinearGradient(0, cy + ry * 0.28, 0, cy + ry);
    ag.addColorStop(0, rgba(SHADOW_TINT, 0));
    ag.addColorStop(1, rgba(SHADOW_TINT, oc));
    ctx.fillStyle = ag;
    ctx.fillRect(cx - rx, cy + ry * 0.26, rx * 2, ry * 0.76);
  }

  if (bounce > 0) {
    // only the bottom third is touched, so the fill stays small
    const bg = ctx.createLinearGradient(0, cy + ry * 0.42, 0, cy + ry);
    bg.addColorStop(0, rgba(BOUNCE_TINT, 0));
    bg.addColorStop(1, rgba(BOUNCE_TINT, bounce));
    ctx.fillStyle = bg;
    ctx.fillRect(cx - rx, cy + ry * 0.4, rx * 2, ry * 0.62);
  }

  // rim light: the stroke colour itself fades along the light axis, so only the lit contour lights up
  const rg = ctx.createLinearGradient(lx, ly, sx, sy);
  rg.addColorStop(0, rgba(LIGHT_TINT, rim));
  rg.addColorStop(0.2, rgba(LIGHT_TINT, rim * 0.34));
  rg.addColorStop(0.4, rgba(LIGHT_TINT, 0));
  ctx.strokeStyle = rg;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.stroke(path);

  // contact edge on the far side, so the silhouette does not melt into the backdrop
  const dg = ctx.createLinearGradient(sx, sy, lx, ly);
  dg.addColorStop(0, rgba('40,24,30', 0.22));
  dg.addColorStop(0.42, rgba('40,24,30', 0.06));
  dg.addColorStop(0.62, rgba('40,24,30', 0));
  ctx.strokeStyle = dg;
  ctx.lineWidth = 9;
  ctx.stroke(path);

  ctx.restore();
}


/* ---------- geometry ---------- */

export function buildGeometry(cat, st) {
  const sway = Math.sin(st.t * (1.15 + cat.personality.energy * 0.7)) * (8 + st.excite * 16);
  const bob = Math.sin(st.t * 1.7) * 2 + Math.sin(st.t * 0.63) * 1.2;
  const purrShake = st.purr > 0.02 ? Math.sin(st.t * 44) * 0.9 * st.purr : 0;

  const headCX = 500 + st.headTilt * 8 + purrShake * 0.4;
  const headCY = 254 + bob;

  const base = { x: 638, y: 494 };
  const pts = [];
  const tipX = 748 + sway * 0.35;
  const tipY = 344 - Math.abs(sway) * 0.3 - st.excite * 14;
  const c1 = { x: 716, y: 512 + sway * 0.18 };
  const c2 = { x: 764 + sway * 0.4, y: 430 + sway * 0.3 };
  for (let i = 0; i <= 26; i++) {
    const k = i / 26, ik = 1 - k;
    const x = ik ** 3 * base.x + 3 * ik * ik * k * c1.x + 3 * ik * k * k * c2.x + k ** 3 * tipX;
    const y = ik ** 3 * base.y + 3 * ik * ik * k * c1.y + 3 * ik * k * k * c2.y + k ** 3 * tipY;
    pts.push({ x, y, w: 38 * (1 - k * 0.5) + Math.sin(k * Math.PI) * 4, k });
  }

  return {
    head: { cx: headCX, cy: headCY, rx: 146, ry: 98, top: headCY - 98, bottom: headCY + 98 },
    tailPts: pts,
    foreLegs: [
      { x: 454, w: 50 },
      { x: 546, w: 50 }
    ],
    hindFeet: [
      { x: 412, y: 546, rx: 36, ry: 18 },
      { x: 588, y: 546, rx: 36, ry: 18 }
    ],
    muzzle: { cx: headCX, cy: headCY + 52 },
    neck: { x: headCX, y: headCY + 100 },
    chest: { x: headCX, y: 402 },
    ears: {
      l: { bx: headCX - 78, by: headCY - 74, side: -1 },
      r: { bx: headCX + 78, by: headCY - 74, side: 1 }
    }
  };
}

/* head: rounded crown, cheek bulges, narrow chin */
function headSilhouette(cx, cy) {
  const p = new Path2D();
  p.moveTo(cx, cy - 98);
  p.bezierCurveTo(cx - 52, cy - 98, cx - 104, cy - 84, cx - 124, cy - 44);
  p.bezierCurveTo(cx - 146, cy + 2, cx - 148, cy + 44, cx - 120, cy + 70);
  p.bezierCurveTo(cx - 92, cy + 96, cx - 46, cy + 100, cx, cy + 100);
  p.bezierCurveTo(cx + 46, cy + 100, cx + 92, cy + 96, cx + 120, cy + 70);
  p.bezierCurveTo(cx + 148, cy + 44, cx + 146, cy + 2, cx + 124, cy - 44);
  p.bezierCurveTo(cx + 104, cy - 84, cx + 52, cy - 98, cx, cy - 98);
  p.closePath();
  return p;
}

/* sitting body: narrow shoulders, wide hips, flat bottom */
function bodySilhouette() {
  const p = new Path2D();
  p.moveTo(402, 330);
  p.bezierCurveTo(360, 356, 344, 402, 348, 436);
  p.bezierCurveTo(338, 484, 356, 526, 396, 546);
  p.bezierCurveTo(428, 558, 470, 560, 500, 560);
  p.bezierCurveTo(530, 560, 572, 558, 604, 546);
  p.bezierCurveTo(644, 526, 662, 484, 652, 436);
  p.bezierCurveTo(656, 402, 640, 356, 598, 330);
  p.bezierCurveTo(566, 312, 434, 312, 402, 330);
  p.closePath();
  return p;
}

/* ---------- tail ---------- */

function tailRibbon(pts) {
  const left = [], right = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    left.push({ x: p.x + nx * p.w / 2, y: p.y + ny * p.w / 2 });
    right.push({ x: p.x - nx * p.w / 2, y: p.y - ny * p.w / 2 });
  }
  const tip = pts[pts.length - 1];
  const path = new Path2D();
  path.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < left.length; i++) path.lineTo(left[i].x, left[i].y);
  // rounded tip
  path.quadraticCurveTo(tip.x + 6, tip.y - 4, right[right.length - 1].x, right[right.length - 1].y);
  for (let i = right.length - 2; i >= 0; i--) path.lineTo(right[i].x, right[i].y);
  path.closePath();
  return path;
}

function drawTail(ctx, geom, cat, st) {
  const pts = geom.tailPts;
  const pal = cat.palette;
  const path = tailRibbon(pts);
  const tip = pts[pts.length - 1];

  // a whisper of a shadow where the tail crosses the body, kept tight so it never reads as an outline
  ctx.save();
  ctx.translate(4, 5);
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#302026';
  ctx.fill(path);
  ctx.restore();

  const g = ctx.createLinearGradient(pts[0].x, pts[0].y, tip.x, tip.y);
  g.addColorStop(0, pal.base);
  g.addColorStop(cat.pattern === 'point' ? 0.42 : 0.5, pal.base);
  g.addColorStop(1, cat.pattern === 'point' ? pal.marking : pal.shade);
  fillPath(ctx, path, g);

  ctx.save();
  ctx.clip(path);

  // tube falloff: several soft passes instead of one hard edge, so the tail reads round
  ctx.lineCap = 'round';
  [
    { w: 17, a: 0.03, dx: 5, dy: -2.5 },
    { w: 10, a: 0.06, dx: 6.5, dy: -3.2 },
    { w: 4.5, a: 0.1, dx: 8, dy: -4 }
  ].forEach(({ w, a, dx, dy }) => {
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#fffaf0';
    ctx.lineWidth = w;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x + dx, p.y + dy) : ctx.moveTo(p.x + dx, p.y + dy)));
    ctx.stroke();
  });
  [
    { w: 20, a: 0.06, dx: -5, dy: 3 },
    { w: 11, a: 0.09, dx: -7, dy: 3.6 },
    { w: 5, a: 0.13, dx: -8.5, dy: 4.2 }
  ].forEach(({ w, a, dx, dy }) => {
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#301e24';
    ctx.lineWidth = w;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x + dx, p.y + dy) : ctx.moveTo(p.x + dx, p.y + dy)));
    ctx.stroke();
  });
  ctx.globalAlpha = 1;

  if (cat.pattern === 'mackerel') {
    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = pal.marking;
    for (let i = 6; i < pts.length - 5; i += 6) {
      const p = pts[i], q = pts[i + 1];
      const ang = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(p.x - Math.cos(ang) * p.w * 0.62, p.y - Math.sin(ang) * p.w * 0.62);
      ctx.lineTo(p.x + Math.cos(ang) * p.w * 0.62, p.y + Math.sin(ang) * p.w * 0.62);
      ctx.stroke();
    }
  }
  if (cat.pattern === 'calico' || cat.pattern === 'tortie') {
    ctx.globalAlpha = 0.85;
    softBlob(ctx, pts[8].x, pts[8].y, 26, pal.patchB);
    softBlob(ctx, pts[16].x, pts[16].y, 22, pal.patchA);
    softBlob(ctx, pts[22].x, pts[22].y, 18, pal.patchB);
  }

  // specular run near the tip
  ctx.globalAlpha = 1;
  const s = pts[pts.length - 5];
  gloss(ctx, s.x + 6, s.y - 4, 10, 16, -0.7, 0.18);
  ctx.restore();
}

/* ---------- body ---------- */

function furBand(ctx, x0, x1, y, sag, h, color, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.quadraticCurveTo((x0 + x1) / 2, y + sag, x1, y + 4);
  ctx.quadraticCurveTo((x0 + x1) / 2, y + sag + h, x0, y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function bodyMarkings(ctx, geom, cat) {
  const pal = cat.palette;

  // belly fur reads lighter, but it now rides on the volume pass instead of being a flat wash
  const belly = ctx.createLinearGradient(400, 430, 600, 560);
  belly.addColorStop(0, 'rgba(255,255,255,0)');
  belly.addColorStop(1, cat.pattern === 'point' ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,.14)');
  ctx.fillStyle = belly;
  ctx.fillRect(330, 430, 340, 135);

  if (cat.pattern === 'mackerel') {
    // stripes hug the flanks instead of crossing the chest
    ctx.save();
    ctx.strokeStyle = pal.marking;
    ctx.lineCap = 'round';
    [-1, 1].forEach((sgn) => {
      [352, 386, 420, 454].forEach((y, i) => {
        const inset = 6 + i * 3;
        ctx.globalAlpha = 0.42 - i * 0.02;
        ctx.lineWidth = 9 - i * 0.7;
        ctx.beginPath();
        ctx.moveTo(500 + sgn * (146 - inset), y + 24);
        ctx.quadraticCurveTo(500 + sgn * (132 - inset), y + 6, 500 + sgn * (108 - inset), y - 2);
        ctx.stroke();
      });
      // shoulder chevrons

    });
    ctx.restore();
  }

  if (cat.pattern === 'tuxedo') {
    const bib = new Path2D();
    bib.moveTo(500 - 62, 336);
    bib.bezierCurveTo(458, 352, 448, 410, 458, 448);
    bib.bezierCurveTo(464, 494, 482, 514, 500, 514);
    bib.bezierCurveTo(518, 514, 536, 494, 542, 448);
    bib.bezierCurveTo(552, 410, 542, 352, 500 + 62, 336);
    bib.closePath();
    ctx.globalAlpha = 0.97;
    fillPath(ctx, bib, pal.belly);
    ctx.globalAlpha = 1;
    softBlob(ctx, 500, 366, 54, pal.light, 0.45);
  }

  if (cat.pattern === 'calico') {
    const spots = [[404, 356, 60], [596, 392, 64], [436, 470, 54], [604, 492, 46], [372, 452, 40]];
    spots.forEach(([x, y, r], i) => {
      softPatch(ctx, x, y, r, r * 0.9, seedOf(cat.id) + i * 13, 0.3, i % 2 ? pal.patchA : pal.patchB, 0.95, 0.92);
    });
  }

  if (cat.pattern === 'tortie') {
    const rnd = mulberry32(seedOf(cat.id) + 7);
    for (let i = 0; i < 15; i++) {
      const x = 366 + rnd() * 268, y = 344 + rnd() * 194, r = 14 + rnd() * 26;
      softPatch(ctx, x, y, r, r * 0.88, seedOf(cat.id) + i, 0.4, i % 2 ? pal.patchA : pal.patchB, 0.8, 0.78);
    }
  }

  if (cat.pattern === 'point') {
    const g = ctx.createLinearGradient(0, 452, 0, 560);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, pal.marking);
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = g;
    ctx.fillRect(330, 452, 340, 110);
    ctx.globalAlpha = 1;
  }

  // occlusion where the chest meets the floor; the volume pass adds the rest
  const ao = ctx.createLinearGradient(0, 512, 0, 560);
  ao.addColorStop(0, 'rgba(58,38,40,0)');
  ao.addColorStop(1, 'rgba(58,38,40,.16)');
  ctx.fillStyle = ao;
  ctx.fillRect(330, 512, 340, 48);
}

/* body structure: chest plate, haunches, and the shadow the forelegs drop on the chest */
function bodyStructure(ctx, geom, cat, body) {
  ctx.save();
  ctx.clip(body);

  // chest sits forward of the shoulders, so it catches a little more light
  const cp = ctx.createRadialGradient(geom.chest.x - 16, geom.chest.y + 30, 6, geom.chest.x + 6, geom.chest.y + 46, 156);
  cp.addColorStop(0, 'rgba(255,250,240,.16)');
  cp.addColorStop(0.55, 'rgba(255,250,240,.05)');
  cp.addColorStop(1, 'rgba(255,250,240,0)');
  ctx.fillStyle = cp;
  ctx.fillRect(336, 326, 330, 236);

  // near haunch lit, far haunch in shadow
  gloss(ctx, 416, 468, 64, 48, 0.18, 0.1);
  softEllipseShadow(ctx, 598, 486, 76, 56, 0.14);

  // a long soft sheen down the lit flank, the body's equivalent of the crown highlight
  gloss(ctx, 432, 410, 46, 96, 0.22, 0.08);

  // the paws are in front of the chest, so they need to darken what they cover
  softEllipseShadow(ctx, 432, 508, 28, 50, 0.14);
  softEllipseShadow(ctx, 570, 508, 28, 50, 0.12);

  ctx.restore();
}

/* ---------- legs ---------- */

function drawHindFeet(ctx, geom, cat) {
  const pal = cat.palette;
  const dark = cat.pattern === 'point' ? pal.marking : shadeHex(pal.base, -0.07);

  geom.hindFeet.forEach((f, i) => {
    const p = blobPath(f.x, f.y, f.rx, f.ry, seedOf(cat.id) + 71, 0.05, 16);

    // these paws sit behind the chest, so they get their own contact shadow and a dimmer key
    softEllipseShadow(ctx, f.x + 6, f.y + 12, f.rx * 1.15, f.ry * 0.62, 0.16);

    const g = ctx.createRadialGradient(
      f.x - f.rx * 0.4, f.y - f.ry * 0.5, 4,
      f.x - f.rx * 0.1, f.y, f.rx * 1.4
    );
    g.addColorStop(0, shadeHex(dark, 0.07));
    g.addColorStop(0.55, dark);
    g.addColorStop(1, shadeHex(dark, -0.09));

    ctx.save();
    ctx.globalAlpha = 0.97;
    fillPath(ctx, p, g);
    ctx.clip(p);
    // lit rim on the upper left, warm bounce from the floor along the bottom
    ctx.save();
    ctx.translate(-2, -2.6);
    ctx.strokeStyle = 'rgba(255,248,236,.2)';
    ctx.lineWidth = 8;
    ctx.stroke(p);
    ctx.restore();
    const bg = ctx.createLinearGradient(0, f.y + f.ry * 0.1, 0, f.y + f.ry);
    bg.addColorStop(0, 'rgba(255,214,168,0)');
    bg.addColorStop(1, 'rgba(255,214,168,.18)');
    ctx.fillStyle = bg;
    ctx.fillRect(f.x - f.rx * 1.5, f.y + f.ry * 0.1, f.rx * 3, f.ry);
    ctx.restore();

    // toe creases
    ctx.strokeStyle = luma(dark) < 0.34 ? 'rgba(255,242,232,.16)' : 'rgba(56,36,40,.2)';
    ctx.lineWidth = 2;
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(f.x + s * 12, f.y - 4);
      ctx.lineTo(f.x + s * 10, f.y + 9);
      ctx.stroke();
    });
    if (i === 0) gloss(ctx, f.x - 14, f.y - 7, 12, 6, -0.25, 0.2);
  });
}

function drawFrontLegs(ctx, geom, cat) {
  const pal = cat.palette;
  const sock = cat.pattern === 'tuxedo';

  // contact shadow so the paws sit in the fur instead of floating
  softBlob(ctx, 500, 544, 78, 'rgba(58,38,40,1)', 0.11);

  geom.foreLegs.forEach((leg, i) => {
    const w = leg.w;
    const p = new Path2D();
    const top = 488;
    p.moveTo(leg.x - w / 2, top + 6);
    p.bezierCurveTo(leg.x - w / 2 - 7, 516, leg.x - w / 2 - 7, 541, leg.x - w / 2 + 3, 546);
    p.quadraticCurveTo(leg.x, 550, leg.x + w / 2 - 3, 546);
    p.bezierCurveTo(leg.x + w / 2 + 7, 541, leg.x + w / 2 + 7, 516, leg.x + w / 2, top + 6);
    p.quadraticCurveTo(leg.x, top - 6, leg.x - w / 2, top + 6);
    p.closePath();

    // each paw drops its own little shadow onto the floor
    softEllipseShadow(ctx, leg.x + 5, 552, w * 0.95, 12, 0.15);

    const base = cat.pattern === 'point' ? shadeHex(pal.marking, 0.1) : pal.base;
    const g = ctx.createLinearGradient(leg.x, 466, leg.x, 550);
    g.addColorStop(0, withAlpha(pal.base, 0));
    g.addColorStop(0.34, fade(shadeHex(pal.base, 0.04), 0.9));
    g.addColorStop(1, shadeHex(base, 0.04));
    fillPath(ctx, p, g);

    ctx.save();
    ctx.clip(p);

    // cylinder shading: lit on the left face, turning dark on the right
    const cyl = ctx.createLinearGradient(leg.x - w * 0.7, 0, leg.x + w * 0.7, 0);
    cyl.addColorStop(0, 'rgba(255,250,240,.22)');
    cyl.addColorStop(0.42, 'rgba(255,250,240,0)');
    cyl.addColorStop(0.72, 'rgba(48,30,36,0)');
    cyl.addColorStop(1, 'rgba(48,30,36,.24)');
    ctx.fillStyle = cyl;
    ctx.fill(p);

    if (sock) {
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = pal.belly;
      ctx.fillRect(leg.x - w, 528, w * 2, 26);
      ctx.globalAlpha = 1;
    }

    // warm bounce where the paw meets the floor
    const bg = ctx.createLinearGradient(0, 538, 0, 550);
    bg.addColorStop(0, 'rgba(255,214,168,0)');
    bg.addColorStop(1, 'rgba(255,214,168,.24)');
    ctx.fillStyle = bg;
    ctx.fillRect(leg.x - w, 536, w * 2, 16);
    ctx.restore();

    // rim on the lit edge of the paw
    ctx.save();
    ctx.translate(-2.4, -2.2);
    ctx.strokeStyle = 'rgba(255,250,240,.26)';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.stroke(p);
    ctx.restore();

    // toe lines — lighter on dark coats so the paw still reads
    ctx.strokeStyle = luma(base) < 0.34 ? 'rgba(255,242,232,.26)' : 'rgba(56,36,40,.3)';
    ctx.lineWidth = 2.4;
    [-11, 0, 11].forEach((dx) => {
      ctx.beginPath();
      ctx.moveTo(leg.x + dx, 536);
      ctx.lineTo(leg.x + dx, 547);
      ctx.stroke();
    });

    if (i === 0) gloss(ctx, leg.x - 8, 538, 9, 5, -0.2, 0.22);
  });

  // soft dark seam between the paws
  const seam = ctx.createLinearGradient(486, 0, 514, 0);
  seam.addColorStop(0, 'rgba(40,26,30,0)');
  seam.addColorStop(0.5, 'rgba(40,26,30,.24)');
  seam.addColorStop(1, 'rgba(40,26,30,0)');
  ctx.fillStyle = seam;
  ctx.fillRect(486, 512, 28, 36);
}

/* ---------- head ---------- */

/* Ear: a wide rounded triangle leaning outward, with a soft tip.
   `side` is -1 for the left ear, +1 for the right, so the outer edge always faces the room. */
function earShape(e, side, wob, spread = 1) {
  const tipX = e.bx + side * 42 * spread + wob * 7;
  const tipY = e.by - 94 * spread + Math.abs(wob) * 5;
  const baseW = 50 * spread;

  const p = new Path2D();
  p.moveTo(e.bx + side * baseW, e.by + 16);
  p.quadraticCurveTo(e.bx + side * baseW * 1.05, e.by - 46, tipX, tipY);
  p.quadraticCurveTo(tipX - side * 12, tipY + 12, e.bx - side * baseW * 0.74, e.by + 20);
  p.quadraticCurveTo(e.bx, e.by + 2, e.bx + side * baseW, e.by + 16);
  p.closePath();
  return p;
}

/* padding stroke that rounds every corner of a path */
function softenPath(ctx, path, color, width = 9) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
  ctx.restore();
}

/* facial structure: sockets, brow, cheeks, chin.
   These five soft patches are what turn a shaded oval into a face — without them
   the eyes float on a smooth egg no matter how nice the gradient is. */
function faceStructure(ctx, geom, cat) {
  const h = geom.head;
  const eyeY = h.cy + 10;

  // eye sockets
  [-43, 43].forEach((dx) => {
    softEllipseShadow(ctx, h.cx + dx, eyeY + 2, 27, 17, 0.16);
  });

  // brow ridge
  softEllipseShadow(ctx, h.cx, h.cy - 14, 74, 18, 0.09);

  // cheekbones catch the light, the jaw below them falls away
  [-1, 1].forEach((s) => {
    gloss(ctx, h.cx + s * 84, h.cy + 22, 36, 22, s * 0.35, 0.1);
    softEllipseShadow(ctx, h.cx + s * 96, h.cy + 56, 34, 20, 0.1);
  });

  // jaw line + chin
  softEllipseShadow(ctx, h.cx, h.cy + 84, 92, 24, 0.15);
  gloss(ctx, h.cx, h.cy + 74, 34, 16, 0, 0.14);
}

function drawHead(ctx, geom, cat, st, accessories) {
  const pal = cat.palette;
  const h = geom.head;
  const headPath = headSilhouette(h.cx, h.cy);

  const earL = earShape(geom.ears.l, -1, st.earL);
  const earR = earShape(geom.ears.r, 1, st.earR);

  [earL, earR].forEach((ep, i) => {
    const e = i === 0 ? geom.ears.l : geom.ears.r;
    const outer = cat.pattern === 'point' ? pal.marking : pal.base;

    // ear as a thin shell: lit on the upper left edge, dark toward the skull
    const g = ctx.createLinearGradient(e.bx + e.side * 34, e.by - 96, e.bx - e.side * 26, e.by + 18);
    g.addColorStop(0, shadeHex(outer, 0.12));
    g.addColorStop(0.42, pal.base);
    g.addColorStop(1, pal.shade);
    fillPath(ctx, ep, g);
    softenPath(ctx, ep, pal.base, 8);

    const inner = earShape(
      { bx: e.bx + e.side * 2, by: e.by + 4 },
      e.side, (i === 0 ? st.earL : st.earR) * 0.5, 0.6
    );
    ctx.save();
    ctx.clip(ep);
    // inner ear as a soft hollow rather than a paper triangle
    const innerColor = cat.pattern === 'point' ? shadeHex(pal.marking, 0.12) : shadeHex(pal.ear, -0.06);
    ctx.save();
    ctx.translate(e.bx, e.by - 18);
    ctx.scale(1, 1.6);
    const ig = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
    ig.addColorStop(0, fade(innerColor, 0.95));
    ig.addColorStop(0.52, fade(innerColor, 0.8));
    ig.addColorStop(1, fade(innerColor, 0));
    ctx.fillStyle = ig;
    // the path is in stage coordinates, so paint a rect in this local space and let the clip do the shaping
    ctx.fillRect(-75, -89, 150, 136);
    ctx.restore();
    const ir = ctx.createLinearGradient(0, e.by - 70, 0, e.by + 16);
    ir.addColorStop(0, 'rgba(255,250,240,.12)');
    ir.addColorStop(1, 'rgba(255,250,240,0)');
    ctx.fillStyle = ir;
    ctx.fill(inner);
    // shadow pooling where the ear disappears into the skull
    const eg = ctx.createLinearGradient(0, e.by - 26, 0, e.by + 22);
    eg.addColorStop(0, 'rgba(48,30,36,0)');
    eg.addColorStop(1, 'rgba(48,30,36,.34)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = eg;
    ctx.fillRect(e.bx - 70, e.by - 26, 140, 50);
    // rim only where the ear faces the light
    const erg = ctx.createLinearGradient(e.bx + e.side * 30, e.by - 96, e.bx - e.side * 20, e.by + 10);
    erg.addColorStop(0, 'rgba(255,250,240,.26)');
    erg.addColorStop(0.45, 'rgba(255,250,240,.08)');
    erg.addColorStop(1, 'rgba(255,250,240,0)');
    ctx.strokeStyle = erg;
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.stroke(ep);
    ctx.restore();
  });

  // skull
  fillPath(ctx, headPath, volumeBase(ctx, { cx: h.cx, cy: h.cy, rx: 146, ry: 98 }, pal));

  ctx.save();
  ctx.clip(headPath);

  const jaw = ctx.createLinearGradient(0, h.cy + 26, 0, h.cy + 110);
  jaw.addColorStop(0, 'rgba(0,0,0,0)');
  jaw.addColorStop(1, 'rgba(0,0,0,.12)');
  ctx.fillStyle = jaw;
  ctx.fillRect(h.cx - 142, h.cy + 26, 284, 90);

  if (cat.pattern === 'mackerel') {
    ctx.globalAlpha = 0.46;
    ctx.strokeStyle = pal.marking;
    ctx.lineCap = 'round';
    // soft tabby M between the ears
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(h.cx - 42, h.cy - 66);
    ctx.quadraticCurveTo(h.cx - 22, h.cy - 30, h.cx, h.cy - 44);
    ctx.quadraticCurveTo(h.cx + 22, h.cy - 30, h.cx + 42, h.cy - 66);
    ctx.stroke();
    // cheek stripes, short and tapered
    ctx.lineWidth = 5.5;
    for (let i = 0; i < 3; i++) {
      const y = h.cy + 30 + i * 14;
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(h.cx + s * (86 + i * 4), y);
        ctx.quadraticCurveTo(h.cx + s * 110, y - 4, h.cx + s * (126 - i * 4), y + 6);
        ctx.stroke();
      });
    }
  }

  if (cat.pattern === 'calico') {
    softPatch(ctx, h.cx + 58, h.cy - 60, 46, 40, seedOf(cat.id) + 21, 0.3, pal.patchA, 0.95, 0.9);
    softPatch(ctx, h.cx - 62, h.cy - 44, 38, 34, seedOf(cat.id) + 33, 0.3, pal.patchB, 0.95, 0.88);
    softPatch(ctx, h.cx - 82, h.cy + 30, 26, 24, seedOf(cat.id) + 41, 0.35, pal.patchA, 0.92, 0.86);
  }

  if (cat.pattern === 'tortie') {
    const rnd = mulberry32(seedOf(cat.id) + 5);
    for (let i = 0; i < 9; i++) {
      const r = 11 + rnd() * 17;
      softPatch(ctx, h.cx - 96 + rnd() * 192, h.cy - 88 + rnd() * 140, r, r * 0.9, seedOf(cat.id) + i * 3, 0.35, i % 2 ? pal.patchA : pal.patchB, 0.78, 0.8);
    }
  }

  if (cat.pattern === 'point') {
    // colourpoint mask: radial blobs only, so no straight edge ever cuts across the face
    const mask = (cy, rx, ry, a) => {
      const g = ctx.createRadialGradient(h.cx, cy, 3, h.cx, cy, Math.max(rx, ry));
      g.addColorStop(0, withAlpha(pal.marking, a));
      g.addColorStop(0.6, withAlpha(pal.marking, a * 0.7));
      g.addColorStop(1, withAlpha(pal.marking, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(h.cx, cy, rx, ry, 0, 0, TAU);
      ctx.fill();
    };
    mask(h.cy + 48, 68, 52, 0.86);
    mask(h.cy + 6, 34, 40, 0.5);
  }

  if (cat.pattern === 'tuxedo') {
    softBlob(ctx, h.cx, h.cy + 66, 60, pal.belly, 0.95);
    softBlob(ctx, h.cx, h.cy + 44, 36, pal.belly, 0.6);
  }

  ctx.restore();

  // one shared relief pass over skull + pattern, then a soft specular on the crown
  volumeRelief(ctx, headPath, { cx: h.cx, cy: h.cy, rx: 146, ry: 98 }, {
    rim: luma(pal.base) > 0.72 ? 0.22 : 0.42, bounce: 0.08, ao: 0.13, dark: 0.18, light: 0.1, k: reliefK(pal)
  });
  gloss(ctx, h.cx - 54, h.cy - 62, 44, 26, -0.5, 0.14);
  faceStructure(ctx, geom, cat);

  // cheek tufts for long-haired cats
  if (cat.fluff > 0.5) {
    ctx.save();
    ctx.strokeStyle = pal.base;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.9;
    [-1, 1].forEach((s) => {
      for (let i = 0; i < 3; i++) {
        const y = h.cy + 30 + i * 18;
        ctx.lineWidth = 7 - i;
        ctx.beginPath();
        ctx.moveTo(h.cx + s * (128 - i * 3), y);
        ctx.lineTo(h.cx + s * (150 - i * 2), y + 8);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  drawEyes(ctx, geom, cat, st);
  drawMuzzle(ctx, geom, cat, st);
  accessories.forEach((acc) => drawAccessory(ctx, acc, geom, cat, st));
}

/* ---------- face ---------- */

function drawEyes(ctx, geom, cat, st) {
  const h = geom.head;
  const pal = cat.palette;
  const happy = st.mood === 'happy' || st.purr > 0.6 || st.roll > 0.35;
  const low = st.mood === 'low';
  const eyeY = h.cy + 10;

  [
    { x: h.cx - 43 },
    { x: h.cx + 43 }
  ].forEach(({ x }) => {
    const ex = x + st.look.x * 5;
    const ey = eyeY + st.look.y * 4;

    if (happy && st.blink < 0.16) {
      // closed eyes: a thin crescent with a lash flick, so it reads as happy rather than as a smudge
      ctx.strokeStyle = shadeHex(pal.marking, 0.02);
      ctx.lineWidth = 5.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - 17, ey + 8);
      ctx.quadraticCurveTo(ex, ey - 13, ex + 17, ey + 8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,250,240,.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ex - 14, ey + 5);
      ctx.quadraticCurveTo(ex, ey - 9, ex + 14, ey + 5);
      ctx.stroke();
      return;
    }

    const ry = Math.max(2.2, (low ? 13.5 : 20) * (1 - st.blink * 0.94));
    const rx = 20;

    ctx.save();
    const eyePath = ellipsePath(ex, ey, rx, ry);
    const eg = ctx.createRadialGradient(ex - rx * 0.35, ey - ry * 0.55, 3, ex, ey + ry * 0.2, rx * 1.5);
    eg.addColorStop(0, shadeHex(pal.eye, 0.14));
    eg.addColorStop(0.55, pal.eye);
    eg.addColorStop(1, shadeHex(pal.eye, -0.3));
    fillPath(ctx, eyePath, eg);

    // the lid casts a shadow onto the eyeball, which is what makes it look spherical
    ctx.save();
    ctx.clip(eyePath);
    const lid = ctx.createLinearGradient(0, ey - ry, 0, ey + ry * 0.3);
    lid.addColorStop(0, 'rgba(40,24,30,.4)');
    lid.addColorStop(1, 'rgba(40,24,30,0)');
    ctx.fillStyle = lid;
    ctx.fillRect(ex - rx, ey - ry, rx * 2, ry * 1.4);
    // warm bounce climbing up from below
    const bnc = ctx.createLinearGradient(0, ey + ry, 0, ey);
    bnc.addColorStop(0, 'rgba(255,226,186,.3)');
    bnc.addColorStop(1, 'rgba(255,226,186,0)');
    ctx.fillStyle = bnc;
    ctx.fillRect(ex - rx, ey, rx * 2, ry);

    const pw = 3 + st.dilate * 3.4;
    ctx.globalAlpha = 0.94;
    fillPath(ctx, ellipsePath(ex + st.look.x * 4, ey + st.look.y * 3, pw, ry * 0.86), '#191320');
    ctx.globalAlpha = 1;
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.beginPath();
    ctx.ellipse(ex - 8, ey - ry * 0.44, 6.8, 5.4, -0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.beginPath();
    ctx.arc(ex + 8, ey + ry * 0.34, 3, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = 'rgba(46,30,36,.38)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    // a thin, uneven lid line instead of a hard ring: soft on the shadow side, crisp on top
    const lidLine = ctx.createLinearGradient(ex - rx, ey - ry, ex + rx, ey + ry);
    lidLine.addColorStop(0, 'rgba(40,26,30,.34)');
    lidLine.addColorStop(0.55, 'rgba(40,26,30,.2)');
    lidLine.addColorStop(1, 'rgba(40,26,30,.06)');
    ctx.strokeStyle = lidLine;
    ctx.lineWidth = 1.8;
    ctx.stroke(eyePath);
    ctx.strokeStyle = 'rgba(255,250,240,.34)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx * 0.94, ry * 0.9, 0, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
    ctx.restore();

  });
}

function drawMuzzle(ctx, geom, cat, st) {
  const m = geom.muzzle;
  const pal = cat.palette;
  const darkCoat = luma(pal.base) < 0.4;
  // on a dark coat a light pad would look like a painted mask, so it leans on a soft warm grey instead
  const light = cat.pattern === 'tuxedo' ? '#fffdf8' : darkCoat ? '#d7ccc6' : pal.light;
  const padAlpha = cat.pattern === 'tuxedo' ? 0.98 : cat.pattern === 'point' ? 0.14 : darkCoat ? 0.26 : 0.48;

  // the muzzle is a raised pad: lit from the upper left, with the chin as a second, softer mass below
  ctx.save();
  const pads = [
    { x: m.cx - 27, y: m.cy + 2, rx: 35, ry: 26 },
    { x: m.cx + 27, y: m.cy + 2, rx: 35, ry: 26 },
    { x: m.cx, y: m.cy + 34, rx: 45, ry: 20 }
  ];
  pads.forEach((p, i) => {
    const a = i < 2 ? padAlpha : padAlpha * 0.7;
    const g = ctx.createRadialGradient(p.x - 9, p.y - 9, 2, p.x, p.y, p.rx * 1.4);
    g.addColorStop(0, withAlpha(light, a));
    g.addColorStop(0.68, withAlpha(light, a * 0.72));
    g.addColorStop(1, withAlpha(light, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, i === 0 ? 0.05 : i === 1 ? -0.05 : 0, 0, TAU);
    ctx.fill();
  });
  ctx.restore();

  // crease between the muzzle and the chin, and a bridge shadow up to the brow
  softEllipseShadow(ctx, m.cx + 2, m.cy + 24, 64, 16, 0.14);
  softEllipseShadow(ctx, m.cx, m.cy - 26, 17, 22, 0.1);
  // shadow under the nose so the muzzle lifts off the face
  softEllipseShadow(ctx, m.cx, m.cy - 4, 20, 8, 0.2);

  const ny = m.cy - 6;
  const nose = new Path2D();
  nose.moveTo(m.cx - 14, ny - 6);
  nose.quadraticCurveTo(m.cx, ny - 14, m.cx + 14, ny - 6);
  nose.quadraticCurveTo(m.cx + 11, ny + 9, m.cx, ny + 12);
  nose.quadraticCurveTo(m.cx - 11, ny + 9, m.cx - 14, ny - 6);
  nose.closePath();
  const ng = ctx.createLinearGradient(m.cx - 12, ny - 12, m.cx + 10, ny + 12);
  ng.addColorStop(0, shadeHex(pal.nose, 0.1));
  ng.addColorStop(0.6, pal.nose);
  ng.addColorStop(1, shadeHex(pal.nose, -0.12));
  ctx.fillStyle = ng;
  ctx.fill(nose);
  ctx.fillStyle = 'rgba(255,255,255,.3)';
  ctx.beginPath();
  ctx.ellipse(m.cx - 3, ny - 3, 3.6, 2.2, -0.4, 0, TAU);
  ctx.fill();


  const open = st.mouth || 0;
  ctx.strokeStyle = 'rgba(52,34,38,.78)';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(m.cx, ny + 10);
  ctx.lineTo(m.cx, ny + 17);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(m.cx, ny + 17);
  ctx.quadraticCurveTo(m.cx - 12, ny + 28 + open * 6, m.cx - 24, ny + 16 + open * 4);
  ctx.moveTo(m.cx, ny + 17);
  ctx.quadraticCurveTo(m.cx + 12, ny + 28 + open * 6, m.cx + 24, ny + 16 + open * 4);
  ctx.stroke();
  if (open > 0.2) {
    ctx.fillStyle = '#b8606c';
    ctx.beginPath();
    ctx.ellipse(m.cx, ny + 23, 8, 8.5 * open, 0, 0, TAU);
    ctx.fill();
  }

  const dark = ['black', 'tuxedo', 'tortie'].includes(cat.id);
  ctx.strokeStyle = dark ? 'rgba(252,244,238,.3)' : 'rgba(88,66,58,.22)';
  ctx.lineWidth = 1.6;
  [-1, 1].forEach((s) => {
    for (let i = 0; i < 3; i++) {
      const y0 = m.cy + 2 + i * 8;
      ctx.beginPath();
      ctx.moveTo(m.cx + s * 28, y0 + 2);
      ctx.quadraticCurveTo(m.cx + s * 78, y0 - 14 + i * 12, m.cx + s * 112, y0 - 18 + i * 18);
      ctx.stroke();
    }
  });
}

/* ---------- main ---------- */

export function drawCat(ctx, cat, stRaw, accessories = []) {
  const st = Object.assign({
    t: 0, blink: 0, dilate: 0.4, purr: 0, mood: 'calm', pounce: 0,
    earL: 0, earR: 0, look: { x: 0, y: 0 }, squish: 0, headTilt: 0,
    excite: 0, mouth: 0, size: 1, roll: 0
  }, stRaw);

  const geom = buildGeometry(cat, st);
  const pal = cat.palette;
  const body = bodySilhouette();
  const fluff = cat.fluff;

  ctx.save();
  ctx.translate(500, STAGE.ground);
  ctx.scale(st.size, st.size);
  ctx.translate(-500, -STAGE.ground);
  ctx.translate(0, st.pounce * -52);

  // catnip roll: a sideways wobble around the floor contact point
  if (st.roll > 0.001) {
    const k = st.roll;
    ctx.translate(500, STAGE.ground);
    ctx.rotate(Math.sin(st.t * 7.5) * 0.115 * k);
    ctx.translate(-500, -STAGE.ground);
    ctx.translate(Math.sin(st.t * 3.2) * 7 * k, -Math.abs(Math.sin(st.t * 3.8)) * 5 * k);
  }

  // floor contact: a wide penumbra pushed away from the key light, then a tighter umbra,
  // then the dark core right under the chest — three radii are what sell the height of the cat
  softEllipseShadow(ctx, 512, 560, 252, 56, 0.13);
  softEllipseShadow(ctx, 520, 554, 154, 34, 0.17);
  softEllipseShadow(ctx, 500, 549, 102, 18, 0.2);
  // warm light bouncing off the floor on the lit side
  softEllipseShadow(ctx, 404, 549, 104, 26, 0.13, BOUNCE_TINT);
  // the tail also drops a shadow, which keeps it from looking pasted onto the floor
  softEllipseShadow(ctx, 700, 553, 96, 20, 0.1);

  drawTail(ctx, geom, cat, st);
  drawHindFeet(ctx, geom, cat);

  if (fluff > 0.3) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = pal.base;
    ctx.lineWidth = 8 + fluff * 10;
    ctx.lineJoin = 'round';
    ctx.stroke(body);
    ctx.restore();
  }

  fillPath(ctx, body, volumeBase(ctx, { cx: 502, cy: 430, rx: 158, ry: 130 }, pal));

  // neck fill bridges the head and chest so there is no hard seam
  const neck = blobPath(geom.neck.x, geom.neck.y + 22, 88, 42, seedOf(cat.id) + 91, 0.07, 22);
  ctx.save();
  // feathered neck fill: no hard seam between the head and the chest
  const ng = ctx.createRadialGradient(geom.neck.x, geom.neck.y + 22, 8, geom.neck.x, geom.neck.y + 22, 100);
  ng.addColorStop(0, withAlpha(pal.base, 0.62));
  ng.addColorStop(0.62, withAlpha(pal.base, 0.34));
  ng.addColorStop(1, withAlpha(pal.base, 0));
  fillPath(ctx, neck, ng);
  ctx.restore();

  ctx.save();
  ctx.clip(body);
  bodyMarkings(ctx, geom, cat);
  ctx.restore();

  // shared relief over the body + coat pattern
  const rk = reliefK(pal);
  volumeRelief(ctx, body, { cx: 502, cy: 432, rx: 158, ry: 128 }, {
    rim: luma(pal.base) > 0.72 ? 0.24 : 0.44, bounce: 0.13, ao: 0.2, dark: 0.26, light: 0.14, k: rk
  });
  bodyStructure(ctx, geom, cat, body);

  if (luma(pal.base) > 0.8) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = 'rgba(120,96,86,.22)';
    ctx.lineWidth = 2;
    ctx.stroke(body);
    ctx.restore();
  }

  drawFrontLegs(ctx, geom, cat);

  if (fluff > 0.52) {
    const ruff = blobPath(geom.neck.x, geom.neck.y + 40, 70 + fluff * 26, 48 + fluff * 18, seedOf(cat.id) + 61, 0.16, 24);
    ctx.save();
    ctx.globalAlpha = luma(pal.base) > 0.85 ? 0.16 : 0.3;
    fillPath(ctx, ruff, pal.light);
    ctx.globalAlpha = 0.1;
    fillPath(ctx, ruff, pal.base);
    ctx.restore();
  }

  // the head sits in front of the chest, so it needs to darken the fur it covers
  softEllipseShadow(ctx, geom.head.cx + 10, geom.head.cy + 98, 118, 30, 0.22);
  drawHead(ctx, geom, cat, st, accessories);
  ctx.restore();
  return geom;
}

/* ---------- accessories ---------- */

const ACC_DRAW = {
  crown(ctx, g) {
    ctx.save();
    ctx.translate(g.head.cx, g.head.cy - 104);
    ctx.rotate(-0.03);
    const p = new Path2D();
    p.moveTo(-44, 12); p.lineTo(-36, -28); p.lineTo(-15, -4); p.lineTo(0, -34);
    p.lineTo(15, -4); p.lineTo(36, -28); p.lineTo(44, 12); p.closePath();
    const gr = ctx.createLinearGradient(-40, -30, 40, 16);
    gr.addColorStop(0, '#f7d982'); gr.addColorStop(0.5, '#e0b34e'); gr.addColorStop(1, '#bf8d2f');
    ctx.fillStyle = gr;
    ctx.fill(p);
    ctx.strokeStyle = 'rgba(120,80,20,.4)';
    ctx.lineWidth = 2;
    ctx.stroke(p);
    ctx.fillStyle = '#e86a6a';
    ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6fb6c9';
    ctx.beginPath(); ctx.arc(-25, 4, 3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(25, 4, 3, 0, TAU); ctx.fill();
    ctx.restore();
  },
  ribbon(ctx, g) {
    ctx.save();
    ctx.translate(g.neck.x, g.neck.y - 6);
    ctx.fillStyle = '#c94f47';
    ctx.beginPath();
    ctx.ellipse(0, 0, 58, 13, 0, 0, TAU);
    ctx.fill();
    const bow = new Path2D();
    bow.moveTo(0, 0);
    bow.quadraticCurveTo(-34, -26, -44, -4);
    bow.quadraticCurveTo(-38, 16, 0, 4);
    bow.quadraticCurveTo(38, 16, 44, -4);
    bow.quadraticCurveTo(34, -26, 0, 0);
    ctx.fillStyle = '#e06a5f';
    ctx.fill(bow);
    ctx.fillStyle = '#f0a49b';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8c46a';
    ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, TAU); ctx.fill();
    ctx.restore();
  },
  shades(ctx, g) {
    ctx.save();
    ctx.translate(g.head.cx, g.head.cy + 12);
    ctx.fillStyle = 'rgba(38,32,44,.93)';
    const lens = (x) => {
      const p = new Path2D();
      p.moveTo(x - 27, -9);
      p.quadraticCurveTo(x, -17, x + 27, -9);
      p.quadraticCurveTo(x + 25, 15, x, 15);
      p.quadraticCurveTo(x - 25, 15, x - 27, -9);
      p.closePath();
      return p;
    };
    ctx.fill(lens(-50));
    ctx.fill(lens(50));
    ctx.strokeStyle = 'rgba(38,32,44,.93)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-23, -5); ctx.quadraticCurveTo(0, -11, 23, -5); ctx.stroke();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(-60, -3, 8, 4, -0.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(40, -3, 8, 4, -0.4, 0, TAU); ctx.fill();
    ctx.restore();
  },
  scarf(ctx, g) {
    ctx.save();
    ctx.translate(g.neck.x, g.neck.y + 2);
    const gr = ctx.createLinearGradient(-60, -20, 60, 30);
    gr.addColorStop(0, '#7c9c8a'); gr.addColorStop(1, '#58766a');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.ellipse(0, 0, 66, 15, 0, 0, TAU);
    ctx.fill();
    const tail = new Path2D();
    tail.moveTo(38, 4); tail.quadraticCurveTo(54, 44, 42, 74);
    tail.quadraticCurveTo(28, 66, 22, 38);
    tail.closePath();
    ctx.fill(tail);
    ctx.globalAlpha = 0.26;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 22, -12);
      ctx.lineTo(i * 22, 12);
      ctx.stroke();
    }
    ctx.restore();
  },
  flower(ctx, g) {
    ctx.save();
    ctx.translate(g.head.cx + 66, g.head.cy - 84);
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i / 5) * TAU);
      ctx.fillStyle = '#f1dbe6';
      ctx.beginPath();
      ctx.ellipse(0, -12, 8, 13, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#e8b45a';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill();
    ctx.restore();
  }
};

export function drawAccessory(ctx, id, geom, cat, st) {
  const fn = ACC_DRAW[id];
  if (fn) fn(ctx, geom, cat, st);
}

export const ACCESSORIES = ['none', 'crown', 'ribbon', 'shades', 'scarf', 'flower'];
