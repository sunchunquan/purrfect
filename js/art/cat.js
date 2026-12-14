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
      { x: 388, y: 544, rx: 44, ry: 21 },
      { x: 612, y: 544, rx: 44, ry: 21 }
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

function coatGradient(ctx, pal, y0 = 306, y1 = 560) {
  const g = ctx.createLinearGradient(356, y0, 660, y1);
  g.addColorStop(0, pal.light);
  g.addColorStop(0.38, pal.base);
  g.addColorStop(1, pal.shade);
  return g;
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

  const g = ctx.createLinearGradient(pts[0].x, pts[0].y, tip.x, tip.y);
  g.addColorStop(0, pal.base);
  g.addColorStop(cat.pattern === 'point' ? 0.42 : 0.5, pal.base);
  g.addColorStop(1, cat.pattern === 'point' ? pal.marking : pal.shade);
  fillPath(ctx, path, g);

  ctx.save();
  ctx.clip(path);

  // roundness: light upper edge, darker underside
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,.14)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x + 8, p.y - 4) : ctx.moveTo(p.x + 8, p.y - 4)));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,.1)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x - 8, p.y + 4) : ctx.moveTo(p.x - 8, p.y + 4)));
  ctx.stroke();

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

  // volumetric shading first
  const top = ctx.createLinearGradient(0, 330, 0, 420);
  top.addColorStop(0, 'rgba(255,255,255,.18)');
  top.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = top;
  ctx.fillRect(330, 330, 340, 100);

  const belly = ctx.createLinearGradient(400, 430, 600, 560);
  belly.addColorStop(0, 'rgba(255,255,255,0)');
  belly.addColorStop(1, cat.pattern === 'point' ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,.22)');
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
        ctx.globalAlpha = 0.3 - i * 0.015;
        ctx.lineWidth = 8.5 - i * 0.7;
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
      fillPath(ctx, blobPath(x, y, r, r * 0.9, seedOf(cat.id) + i * 13, 0.3, 14), i % 2 ? pal.patchA : pal.patchB);
    });
  }

  if (cat.pattern === 'tortie') {
    const rnd = mulberry32(seedOf(cat.id) + 7);
    for (let i = 0; i < 15; i++) {
      const x = 366 + rnd() * 268, y = 344 + rnd() * 194, r = 14 + rnd() * 26;
      ctx.globalAlpha = 0.8;
      fillPath(ctx, blobPath(x, y, r, r * 0.88, seedOf(cat.id) + i, 0.4, 12), i % 2 ? pal.patchA : pal.patchB);
    }
    ctx.globalAlpha = 1;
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

  // occlusion under the chin + where the body meets the floor
  softBlob(ctx, 500, 344, 108, 'rgba(58,38,40,1)', 0.13);
  const ao = ctx.createLinearGradient(0, 512, 0, 560);
  ao.addColorStop(0, 'rgba(58,38,40,0)');
  ao.addColorStop(1, 'rgba(58,38,40,.22)');
  ctx.fillStyle = ao;
  ctx.fillRect(330, 512, 340, 48);
}

/* ---------- legs ---------- */

function drawHindFeet(ctx, geom, cat) {
  const pal = cat.palette;
  geom.hindFeet.forEach((f) => {
    const p = blobPath(f.x, f.y, f.rx, f.ry, seedOf(cat.id) + 71, 0.05, 16);
    fillPath(ctx, p, cat.pattern === 'point' ? pal.marking : shadeHex(pal.base, -0.13));
    ctx.globalAlpha = 0.26;
    fillPath(ctx, ellipsePath(f.x - 3, f.y - 8, f.rx * 0.6, f.ry * 0.48), pal.light);
    ctx.globalAlpha = 1;
  });
}

function drawFrontLegs(ctx, geom, cat) {
  const pal = cat.palette;
  const sock = cat.pattern === 'tuxedo';

  // contact shadow so the paws sit in the fur instead of floating
  softBlob(ctx, 500, 544, 78, 'rgba(58,38,40,1)', 0.11);

  geom.foreLegs.forEach((leg) => {
    const w = leg.w;
    const p = new Path2D();
    const top = 512;
    p.moveTo(leg.x - w / 2, top + 6);
    p.bezierCurveTo(leg.x - w / 2 - 7, 528, leg.x - w / 2 - 7, 541, leg.x - w / 2 + 3, 546);
    p.quadraticCurveTo(leg.x, 550, leg.x + w / 2 - 3, 546);
    p.bezierCurveTo(leg.x + w / 2 + 7, 541, leg.x + w / 2 + 7, 528, leg.x + w / 2, top + 6);
    p.quadraticCurveTo(leg.x, top - 6, leg.x - w / 2, top + 6);
    p.closePath();

    const g = ctx.createLinearGradient(leg.x, 508, leg.x, 550);
    g.addColorStop(0, withAlpha(pal.base, 0));
    g.addColorStop(0.4, withAlpha(pal.base, 0.75));
    g.addColorStop(1, cat.pattern === 'point' ? shadeHex(pal.marking, 0.1) : pal.base);
    fillPath(ctx, p, g);

    if (sock) {
      ctx.save();
      ctx.clip(p);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = pal.belly;
      ctx.fillRect(leg.x - w, 528, w * 2, 26);
      ctx.restore();
    }

    // toe lines — lighter on dark coats so the paw still reads
    ctx.strokeStyle = luma(pal.base) < 0.34 ? 'rgba(255,242,232,.26)' : 'rgba(56,36,40,.3)';
    ctx.lineWidth = 2.4;
    [-11, 0, 11].forEach((dx) => {
      ctx.beginPath();
      ctx.moveTo(leg.x + dx, 536);
      ctx.lineTo(leg.x + dx, 547);
      ctx.stroke();
    });
  });

  // soft dark seam between the paws
  const seam = ctx.createLinearGradient(486, 0, 514, 0);
  seam.addColorStop(0, 'rgba(40,26,30,0)');
  seam.addColorStop(0.5, 'rgba(40,26,30,.2)');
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

function drawHead(ctx, geom, cat, st, accessories) {
  const pal = cat.palette;
  const h = geom.head;
  const headPath = headSilhouette(h.cx, h.cy);

  const earL = earShape(geom.ears.l, -1, st.earL);
  const earR = earShape(geom.ears.r, 1, st.earR);

  [earL, earR].forEach((ep, i) => {
    const e = i === 0 ? geom.ears.l : geom.ears.r;
    const g = ctx.createLinearGradient(e.bx - 40, e.by - 20, e.bx + e.side * 40, e.by - 90);
    g.addColorStop(0, pal.shade);
    g.addColorStop(0.6, pal.base);
    g.addColorStop(1, cat.pattern === 'point' ? pal.marking : pal.base);
    fillPath(ctx, ep, g);
    softenPath(ctx, ep, pal.base, 8);

    const inner = earShape(
      { bx: e.bx + e.side * 2, by: e.by + 4 },
      e.side, (i === 0 ? st.earL : st.earR) * 0.5, 0.6
    );
    ctx.save();
    ctx.clip(ep);
    ctx.globalAlpha = 0.92;
    fillPath(ctx, inner, cat.pattern === 'point' ? shadeHex(pal.marking, 0.12) : shadeHex(pal.ear, -0.06));
    ctx.globalAlpha = 0.16;
    fillPath(ctx, inner, '#000');
    ctx.restore();
  });

  // skull
  fillPath(ctx, headPath, coatGradient(ctx, pal, h.cy - 106, h.cy + 110));

  ctx.save();
  ctx.clip(headPath);

  const jaw = ctx.createLinearGradient(0, h.cy + 26, 0, h.cy + 110);
  jaw.addColorStop(0, 'rgba(0,0,0,0)');
  jaw.addColorStop(1, 'rgba(0,0,0,.16)');
  ctx.fillStyle = jaw;
  ctx.fillRect(h.cx - 142, h.cy + 26, 284, 90);

  if (cat.pattern === 'mackerel') {
    ctx.globalAlpha = 0.36;
    ctx.strokeStyle = pal.marking;
    ctx.lineCap = 'round';
    // soft tabby M between the ears
    ctx.lineWidth = 7;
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
    fillPath(ctx, blobPath(h.cx + 58, h.cy - 60, 46, 40, seedOf(cat.id) + 21, 0.3, 13), pal.patchA);
    fillPath(ctx, blobPath(h.cx - 62, h.cy - 44, 38, 34, seedOf(cat.id) + 33, 0.3, 13), pal.patchB);
    fillPath(ctx, blobPath(h.cx - 82, h.cy + 30, 26, 24, seedOf(cat.id) + 41, 0.35, 12), pal.patchA);
  }

  if (cat.pattern === 'tortie') {
    const rnd = mulberry32(seedOf(cat.id) + 5);
    for (let i = 0; i < 9; i++) {
      const r = 11 + rnd() * 17;
      ctx.globalAlpha = 0.75;
      fillPath(ctx, blobPath(h.cx - 96 + rnd() * 192, h.cy - 88 + rnd() * 140, r, r * 0.9, seedOf(cat.id) + i * 3, 0.35, 10), i % 2 ? pal.patchA : pal.patchB);
    }
    ctx.globalAlpha = 1;
  }

  if (cat.pattern === 'point') {
    // colourpoint mask over the muzzle, fading into the cheeks
    softBlob(ctx, h.cx, h.cy + 76, 82, pal.marking, 0.62);
    softBlob(ctx, h.cx, h.cy + 52, 50, pal.marking, 0.32);
  }

  if (cat.pattern === 'tuxedo') {
    softBlob(ctx, h.cx, h.cy + 66, 60, pal.belly, 0.95);
    softBlob(ctx, h.cx, h.cy + 44, 36, pal.belly, 0.6);
  }

  // rim light along the upper left of the skull
  const rg = ctx.createLinearGradient(h.cx - 110, h.cy - 106, h.cx + 10, h.cy - 20);
  rg.addColorStop(0, 'rgba(255,255,255,.3)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.fill(headPath);

  ctx.restore();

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
      ctx.strokeStyle = shadeHex(pal.marking, 0.04);
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - 18, ey + 7);
      ctx.quadraticCurveTo(ex, ey - 14, ex + 18, ey + 7);
      ctx.stroke();
      return;
    }

    const ry = Math.max(2.2, (low ? 13.5 : 20) * (1 - st.blink * 0.94));
    const rx = 20;

    ctx.save();
    const eg = ctx.createLinearGradient(ex, ey - ry, ex, ey + ry);
    eg.addColorStop(0, shadeHex(pal.eye, 0.04));
    eg.addColorStop(1, shadeHex(pal.eye, -0.24));
    fillPath(ctx, ellipsePath(ex, ey, rx, ry), eg);

    const pw = 3 + st.dilate * 3.4;
    ctx.globalAlpha = 0.94;
    fillPath(ctx, ellipsePath(ex + st.look.x * 4, ey + st.look.y * 3, pw, ry * 0.86), '#191320');
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(255,255,255,.9)';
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
    ctx.restore();
  });
}

function drawMuzzle(ctx, geom, cat, st) {
  const m = geom.muzzle;
  const pal = cat.palette;
  const light = cat.pattern === 'tuxedo' ? '#fffdf8' : pal.light;

  ctx.save();
  ctx.globalAlpha = cat.pattern === 'tuxedo' ? 0.85 : 0.5;
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(m.cx - 24, m.cy + 2, 28, 21, 0.06, 0, TAU);
  ctx.ellipse(m.cx + 24, m.cy + 2, 28, 21, -0.06, 0, TAU);
  ctx.fill();
  ctx.restore();

  const ny = m.cy - 6;
  const nose = new Path2D();
  nose.moveTo(m.cx - 14, ny - 6);
  nose.quadraticCurveTo(m.cx, ny - 14, m.cx + 14, ny - 6);
  nose.quadraticCurveTo(m.cx + 11, ny + 9, m.cx, ny + 12);
  nose.quadraticCurveTo(m.cx - 11, ny + 9, m.cx - 14, ny - 6);
  nose.closePath();
  ctx.fillStyle = pal.nose;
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
  ctx.strokeStyle = dark ? 'rgba(252,244,238,.45)' : 'rgba(88,66,58,.38)';
  ctx.lineWidth = 1.8;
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

  const sh = ctx.createRadialGradient(500, 556, 30, 500, 556, 196);
  sh.addColorStop(0, 'rgba(70,46,40,.2)');
  sh.addColorStop(1, 'rgba(70,46,40,0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(500, 556, 196, 42, 0, 0, TAU);
  ctx.fill();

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

  fillPath(ctx, body, coatGradient(ctx, pal));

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
    ctx.globalAlpha = luma(pal.base) > 0.85 ? 0.22 : 0.4;
    fillPath(ctx, ruff, pal.light);
    ctx.globalAlpha = 0.12;
    fillPath(ctx, ruff, pal.base);
    ctx.restore();
  }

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
