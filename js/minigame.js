/* Find the cat — a hidden-object mini game.
   The attic is generated with the same vector vocabulary as the scenes, and the
   cats are the same photoreal sprites the stage uses, shrunk and tucked between boxes. */

import { CATS } from './cats.js';
import { drawCat } from './art/cat.js';
import { drawCatPhoto, ensurePhotos } from './art/photo.js';

const W = 1000;
const H = 620;
const TAU = Math.PI * 2;
const FLOOR = 432;

const LEVELS = [
  { cats: 4, seconds: 50, clutter: 14, hints: 1 },
  { cats: 5, seconds: 45, clutter: 20, hints: 1 },
  { cats: 6, seconds: 40, clutter: 26, hints: 1 }
];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (rnd, a, b) => a + rnd() * (b - a);
const pickOne = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];

function rr(ctx, x, y, w, h, r) {
  const p = new Path2D();
  const rad = Math.min(r, w / 2, h / 2);
  p.moveTo(x + rad, y);
  p.arcTo(x + w, y, x + w, y + h, rad);
  p.arcTo(x + w, y + h, x, y + h, rad);
  p.arcTo(x, y + h, x, y, rad);
  p.arcTo(x, y, x + w, y, rad);
  p.closePath();
  return p;
}

function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
  ctx.fill();
}

/* ---------- clutter ---------- */

const CARDBOARD = ['#c9a077', '#b98d65', '#a97c55', '#d5ad85'];
const WOOD = ['#a5744c', '#8f6240', '#b9875b'];
const CLOTH = ['#c98d84', '#a3a08f', '#8f9cae', '#d0a77e', '#9f7f94'];

function drawBox(ctx, it) {
  const { x, y, w, h, color } = it;
  const left = x - w / 2;
  const top = y - h;

  ctx.fillStyle = 'rgba(70,44,30,.13)';
  ellipse(ctx, x, y + 3, w * 0.54, 7);

  // flaps first so the body edge sits on top of them
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(left + 2, top + 2);
  ctx.lineTo(left - 20, top - 17);
  ctx.lineTo(left + 12, top + 6);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(left + w - 2, top + 2);
  ctx.lineTo(left + w + 18, top - 18);
  ctx.lineTo(left + w - 13, top + 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = color;
  ctx.fill(rr(ctx, left, top, w, h, 4));

  // side shade + top opening
  ctx.fillStyle = 'rgba(70,44,30,.13)';
  ctx.fill(rr(ctx, x + w * 0.3, top, w * 0.2, h, 4));
  ctx.fillStyle = 'rgba(80,52,32,.34)';
  ctx.fillRect(left + 2, top, w - 4, 7);

  // packing tape
  ctx.fillStyle = 'rgba(255,248,236,.55)';
  ctx.fillRect(x - 12, top, 24, h);
  ctx.fillStyle = 'rgba(255,248,236,.28)';
  ctx.fillRect(x - 12, top + h * 0.56, 24, 4);

  // shipping label
  ctx.fillStyle = 'rgba(255,250,242,.62)';
  ctx.fillRect(left + 12, top + h * 0.28, 22, 15);
  ctx.fillStyle = 'rgba(90,60,38,.35)';
  ctx.fillRect(left + 15, top + h * 0.28 + 4, 16, 2);
  ctx.fillRect(left + 15, top + h * 0.28 + 8, 11, 2);

  ctx.strokeStyle = 'rgba(90,60,38,.3)';
  ctx.lineWidth = 2;
  ctx.stroke(rr(ctx, left, top, w, h, 4));
}

function drawCrate(ctx, it) {
  const { x, y, w, h, color } = it;
  ctx.fillStyle = color;
  ctx.fill(rr(ctx, x - w / 2, y - h, w, h, 5));
  ctx.strokeStyle = 'rgba(70,44,30,.3)';
  ctx.lineWidth = 3;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + 4, y - h + (h / 3) * i);
    ctx.lineTo(x + w / 2 - 4, y - h + (h / 3) * i);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,248,236,.22)';
  ctx.fillRect(x - w / 2 + 3, y - h + 5, 6, h - 10);
}

function drawBooks(ctx, it) {
  const { x, y, seed } = it;
  const rnd = mulberry32(seed);
  const cols = ['#a34d3c', '#5f7f63', '#4f6079', '#c08a52'];
  let top = y;
  for (let i = 0; i < 4; i++) {
    const w = rand(rnd, 62, 90);
    const h = rand(rnd, 12, 18);
    top -= h;
    ctx.fillStyle = cols[i % cols.length];
    ctx.fill(rr(ctx, x - w / 2 + rand(rnd, -6, 6), top, w, h, 2));
    ctx.fillStyle = 'rgba(255,248,236,.42)';
    ctx.fillRect(x - w / 2 + 6, top + 3, w - 12, 2);
  }
}

function drawPlant(ctx, it) {
  const { x, y, h, seed } = it;
  const rnd = mulberry32(seed);
  const potW = h * 0.42;
  ctx.fillStyle = '#c4735f';
  ctx.beginPath();
  ctx.moveTo(x - potW / 2, y - potW * 0.9);
  ctx.lineTo(x + potW / 2, y - potW * 0.9);
  ctx.lineTo(x + potW * 0.34, y);
  ctx.lineTo(x - potW * 0.34, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(60,40,30,.16)';
  ctx.fillRect(x - potW / 2, y - potW * 0.94, potW, 5);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + rand(rnd, -1.15, 1.15);
    const len = rand(rnd, h * 0.42, h * 0.86);
    const lx = x + Math.cos(a) * len * 0.6;
    const ly = y - potW * 0.9 + Math.sin(a) * len * 0.6;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = i % 2 ? '#7ba169' : '#94b77b';
    ellipse(ctx, 0, 0, len * 0.2, len * 0.42, 0);
    ctx.restore();
  }
}

function drawYarn(ctx, it) {
  const { x, y, seed } = it;
  const rnd = mulberry32(seed);
  ctx.fillStyle = '#b98d65';
  ctx.fill(rr(ctx, x - 46, y - 34, 92, 34, 8));
  ctx.strokeStyle = 'rgba(70,44,30,.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 42, y - 30 + i * 8);
    ctx.lineTo(x + 42, y - 30 + i * 8);
    ctx.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const bx = x - 24 + i * 24;
    const by = y - 38 - rand(rnd, 0, 8);
    const r = rand(rnd, 12, 16);
    ctx.fillStyle = CLOTH[i % CLOTH.length];
    ellipse(ctx, bx, by, r, r * 0.94);
    ctx.strokeStyle = 'rgba(255,250,240,.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(bx - 3, by, r * 0.7, 0.6, 2.2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#a3a08f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 30, y - 44);
  ctx.quadraticCurveTo(x + 62, y - 40, x + 54, y - 8);
  ctx.stroke();
}

function drawCushion(ctx, it) {
  const { x, y, w, color } = it;
  ctx.fillStyle = color;
  ellipse(ctx, x, y - w * 0.22, w * 0.5, w * 0.26);
  ctx.fillStyle = 'rgba(255,250,240,.34)';
  ellipse(ctx, x - w * 0.1, y - w * 0.28, w * 0.2, w * 0.08);
  ctx.fillStyle = 'rgba(60,40,30,.2)';
  ellipse(ctx, x, y - w * 0.2, 5, 4);
}

function drawCup(ctx, it) {
  const { x, y } = it;
  ctx.fillStyle = '#f3e6d4';
  ctx.fill(rr(ctx, x - 15, y - 26, 30, 26, 7));
  ctx.strokeStyle = '#f3e6d4';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x + 17, y - 14, 8, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = 'rgba(90,60,40,.28)';
  ellipse(ctx, x, y - 24, 12, 3.4);
}

function drawFrame(ctx, it) {
  const { x, y } = it;
  ctx.fillStyle = '#8f6240';
  ctx.fill(rr(ctx, x - 32, y - 40, 64, 80, 3));
  ctx.fillStyle = '#f0dcc7';
  ctx.fillRect(x - 25, y - 33, 50, 66);
  ctx.fillStyle = '#a3a08f';
  ctx.beginPath();
  ctx.moveTo(x - 25, y + 24);
  ctx.lineTo(x - 6, y - 8);
  ctx.lineTo(x + 8, y + 12);
  ctx.lineTo(x + 20, y - 6);
  ctx.lineTo(x + 25, y + 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(163,77,60,.55)';
  ellipse(ctx, x + 12, y - 20, 6, 6);
}

function drawLamp(ctx, it) {
  const { x, y } = it;

  // pool of warm light
  const glow = ctx.createRadialGradient(x, y - 72, 8, x, y - 72, 150);
  glow.addColorStop(0, 'rgba(255,236,190,.4)');
  glow.addColorStop(1, 'rgba(255,236,190,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - 72, 150, 0, TAU);
  ctx.fill();

  // stand and base
  ctx.strokeStyle = '#8f6240';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x, y - 96);
  ctx.lineTo(x, y - 8);
  ctx.stroke();
  ctx.fillStyle = '#7a5334';
  ellipse(ctx, x, y - 5, 27, 7);

  // shade
  ctx.fillStyle = '#d8b287';
  ctx.beginPath();
  ctx.moveTo(x - 40, y - 148);
  ctx.lineTo(x + 40, y - 148);
  ctx.lineTo(x + 60, y - 96);
  ctx.lineTo(x - 60, y - 96);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(120,84,56,.26)';
  ctx.fillRect(x - 60, y - 101, 120, 5);
  ctx.strokeStyle = 'rgba(255,248,236,.32)';
  ctx.lineWidth = 1.6;
  [-32, 0, 32].forEach((dx) => {
    ctx.beginPath();
    ctx.moveTo(x + dx * 0.66, y - 146);
    ctx.lineTo(x + dx, y - 100);
    ctx.stroke();
  });
  ctx.fillStyle = 'rgba(255,242,206,.95)';
  ellipse(ctx, x, y - 93, 10, 6);
}

function drawBottle(ctx, it) {
  const { x, y, color } = it;
  ctx.fillStyle = color;
  ctx.fill(rr(ctx, x - 11, y - 40, 22, 40, 8));
  ctx.fill(rr(ctx, x - 5, y - 54, 10, 18, 4));
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.fillRect(x - 7, y - 34, 4, 26);
}

function drawSock(ctx, it) {
  const { x, y, color } = it;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 44);
  ctx.lineTo(x + 12, y - 44);
  ctx.lineTo(x + 12, y - 12);
  ctx.quadraticCurveTo(x + 12, y, x + 26, y);
  ctx.quadraticCurveTo(x + 38, y, x + 38, y - 14);
  ctx.lineTo(x + 26, y - 16);
  ctx.quadraticCurveTo(x + 22, y - 10, x + 16, y - 14);
  ctx.lineTo(x - 12, y - 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,250,240,.4)';
  ctx.fillRect(x - 12, y - 42, 24, 5);
}

const ITEM_DRAW = {
  box: drawBox,
  crate: drawCrate,
  books: drawBooks,
  plant: drawPlant,
  yarn: drawYarn,
  cushion: drawCushion,
  cup: drawCup,
  frame: drawFrame,
  lamp: drawLamp,
  bottle: drawBottle,
  sock: drawSock
};

/* ---------- game ---------- */

export class FindCatGame {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = opts;
    this.raf = 0;
    this.running = false;
    this.t = 0;
    this.last = 0;
    this.level = 1;
    this.state = 'idle';
    this.timeLeft = 0;
    this.hints = 1;
    this.found = 0;
    this.total = 0;
    this.cats = [];
    this.clutter = [];
    this.ripples = [];
    this.hintT = 0;
    this.hintCat = null;
    this.clearT = 0;
    this.dpr = 1;
    this._onPointer = (e) => this._click(e);
    canvas.addEventListener('pointerdown', this._onPointer);
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.dpr = dpr;
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.cssW = rect.width || W;
    this.cssH = rect.height || H;
  }

  destroy() {
    this.stop();
    this.canvas.removeEventListener('pointerdown', this._onPointer);
  }

  /* ---------- lifecycle ---------- */

  newRun() {
    this.level = 1;
    this.runFound = 0;
    this.build(this.level);
    this.start();
    this.hud();
  }

  build(level) {
    const cfg = LEVELS[clamp(level - 1, 0, LEVELS.length - 1)];
    // on a phone the whole 1000px scene shrinks to ~320px: fewer, larger props keep it playable
    const compact = (this.cssW || W) < 520;
    const boost = compact ? 1.42 : 1;
    const seed = (Date.now() ^ (level * 7919)) >>> 0;
    const rnd = mulberry32(seed);
    this.rnd = rnd;
    this.cfg = cfg;
    this.timeLeft = cfg.seconds * 1000;
    this.hints = cfg.hints;
    this.hintT = 0;
    this.hintCat = null;
    this.ripples = [];
    this.found = 0;
    this.total = cfg.cats;
    this.state = 'play';
    this.levelFound = 0;
    this.extraFront = [];

    // cats, spread over the floor in shuffled slots
    const pool = [...CATS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const slots = [
      [140, 530], [330, 492], [560, 548], [790, 500],
      [225, 588], [690, 462], [455, 600], [905, 590]
    ];
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    this.cats = pool.slice(0, cfg.cats).map((cat, i) => {
      const [sx, sy] = slots[i];
      const x = clamp(sx + rand(rnd, -18, 18), 70, 930);
      const y = clamp(sy + rand(rnd, -12, 12), 470, 604);
      // depth: cats further up the floor read slightly smaller
      const s = rand(rnd, 0.21, 0.27) * (0.9 + (y - 470) / 900) * boost;
      const dir = rnd() < 0.5 ? -1 : 1;
      return {
        cat, x, y, s, dir,
        found: false, foundT: 0,
        hit: { x, y: y - 298 * s, r: Math.max(compact ? 62 : 48, 165 * s) },
        behind: rnd() < 0.45
      };
    });

    // camouflage: drop a box in front of roughly half the cats so only the top peeks out
    this.cats.forEach((c) => {
      if (!c.behind) return;
      const w = rand(rnd, 96, 128) * (compact ? 1.16 : 1);
      const h = rand(rnd, 44, 64) * (compact ? 1.22 : 1);
      this.extraFront = this.extraFront || [];
      this.extraFront.push({
        type: 'box',
        seed: Math.floor(rnd() * 1e9),
        color: pickOne(rnd, CARDBOARD),
        w, h,
        x: clamp(c.x + rand(rnd, -34, 34), 70, 930),
        y: clamp(c.y + rand(rnd, 28, 44), 500, 612),
        front: true
      });
    });

    // clutter: some behind the cats, some in front to half-hide them
    const types = ['box', 'box', 'crate', 'books', 'plant', 'yarn', 'cushion', 'cup', 'frame', 'bottle', 'sock', 'lamp'];
    this.clutter = [];
    const clutterCount = Math.max(8, Math.round(cfg.clutter * (compact ? 0.58 : 1)));
    for (let i = 0; i < clutterCount; i++) {
      const type = pickOne(rnd, types);
      const item = { type, seed: Math.floor(rnd() * 1e9), color: pickOne(rnd, type === 'box' ? CARDBOARD : type === 'crate' ? WOOD : CLOTH) };
      if (type === 'frame' || type === 'lamp') {
        item.x = rand(rnd, 80, 920);
        item.y = rand(rnd, 430, 460);
        item.front = false;
      } else if (type === 'books') {
        item.x = rand(rnd, 90, 910);
        item.y = rand(rnd, 470, 600);
        item.front = rnd() < 0.25;
      } else if (type === 'box' || type === 'crate') {
        item.w = rand(rnd, 78, 132);
        item.h = rand(rnd, 54, 104);
        item.x = rand(rnd, 70, 930);
        item.y = rand(rnd, 470, 612);
        item.front = rnd() < 0.62;
      } else if (type === 'plant') {
        item.h = rand(rnd, 70, 110);
        item.x = rand(rnd, 70, 930);
        item.y = rand(rnd, 500, 612);
        item.front = rnd() < 0.5;
      } else if (type === 'cushion') {
        item.w = rand(rnd, 90, 130);
        item.x = rand(rnd, 80, 920);
        item.y = rand(rnd, 520, 612);
        item.front = rnd() < 0.5;
      } else {
        item.x = rand(rnd, 70, 930);
        item.y = rand(rnd, 500, 606);
        item.front = rnd() < 0.4;
      }
      const blockers = ['box', 'crate', 'plant', 'cushion', 'yarn'];
      let tries = 0;
      while (item.front && blockers.includes(type) && tries++ < 4
        && this.cats.some((c) => Math.abs(c.x - item.x) < 62)) {
        item.x = rand(rnd, 70, 930);
      }
      this.clutter.push(item);
    }
    if (this.extraFront) {
      this.clutter.push(...this.extraFront);
      this.extraFront = null;
    }
    this.hud();
  }

  start() {
    this.running = true;
    ensurePhotos();
    this.last = performance.now();
    cancelAnimationFrame(this.raf);
    const loop = (now) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(64, now - this.last);
      this.last = now;
      this.t += dt / 1000;
      this.update(dt);
      this.render();
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /* ---------- update ---------- */

  update(dt) {
    this.cats.forEach((c) => { if (c.found) c.foundT = Math.min(1, c.foundT + dt / 520); });
    this.ripples.forEach((r) => { r.t += dt / 620; });
    this.ripples = this.ripples.filter((r) => r.t < 1);
    if (this.hintT > 0) this.hintT = Math.max(0, this.hintT - dt);

    if (this.state === 'clear') {
      this.clearT += dt;
      if (this.clearT > 1400) this.nextLevel();
      return;
    }
    if (this.state !== 'play') return;

    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.state = 'lost';
      this.hud();
      this.stop();
      if (this.opts.onLose) this.opts.onLose({ level: this.level, found: this.runFound || 0 });
      return;
    }
    this.hudAcc = (this.hudAcc || 0) + dt;
    if (this.hudAcc > 200) { this.hudAcc = 0; this.hud(); }
  }

  nextLevel() {
    if (this.level >= LEVELS.length) return;
    this.level += 1;
    this.build(this.level);
    this.last = performance.now();
  }

  retry() {
    this.build(this.level);
    this.start();
  }

  nextOrRestart() {
    if (this.state === 'lost') { this.retry(); return; }
    this.newRun();
  }

  hint() {
    if (this.state !== 'play' || this.hints <= 0) return;
    const left = this.cats.filter((c) => !c.found);
    if (!left.length) return;
    this.hints -= 1;
    this.timeLeft = Math.max(1200, this.timeLeft - 5000);
    this.hintCat = left[Math.floor(this.rnd() * left.length)];
    this.hintT = 950;
    this.hud();
  }

  /* ---------- interaction ---------- */

  _click(e) {
    if (this.state !== 'play') return;
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;

    let best = null;
    let bestD = 1e9;
    this.cats.forEach((c) => {
      if (c.found) return;
      const d = Math.hypot(x - c.hit.x, y - c.hit.y);
      if (d < c.hit.r + 14 && d < bestD) { best = c; bestD = d; }
    });

    if (best) {
      best.found = true;
      best.foundT = 0;
      this.found += 1;
      this.levelFound += 1;
      this.runFound = (this.runFound || 0) + 1;
      this.ripples.push({ x: best.hit.x, y: best.hit.y, t: 0, good: true });
      if (this.opts.onFind) this.opts.onFind({ left: this.total - this.found, cat: best.cat });
      if (this.opts.onSound) this.opts.onSound('find');
      if (this.found >= this.total) {
        this.rnd = this.rnd || Math.random;
        this.hintT = 0;
        if (this.level >= LEVELS.length) {
          this.state = 'won';
          this.render();
          this.stop();
          this.hud();
          if (this.opts.onSound) this.opts.onSound('clear');
          if (this.opts.onWin) this.opts.onWin({ level: this.level, found: this.runFound || 0 });
        } else {
          this.state = 'clear';
          this.clearT = 0;
          if (this.opts.onSound) this.opts.onSound('clear');
          if (this.opts.onLevelClear) this.opts.onLevelClear({ level: this.level, total: this.runFound || 0 });
        }
      }
      this.hud();
      return;
    }

    this.timeLeft = Math.max(0, this.timeLeft - 3000);
    this.ripples.push({ x, y, t: 0, good: false });
    if (this.opts.onMiss) this.opts.onMiss();
    this.hud();
  }

  hud() {
    if (!this.opts.onHud) return;
    this.opts.onHud({
      level: this.level,
      levels: LEVELS.length,
      found: this.found,
      total: this.total,
      time: Math.ceil(this.timeLeft / 1000),
      hints: this.hints,
      state: this.state
    });
  }

  /* ---------- drawing ---------- */

  render() {
    const ctx = this.ctx;
    const dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    this.drawAttic(ctx);

    this.clutter.filter((c) => !c.front).forEach((it) => ITEM_DRAW[it.type](ctx, it));

    // cats and foreground clutter share one depth-sorted pass so occlusion reads right
    const layer = [];
    this.cats.forEach((c) => layer.push({ base: c.y, draw: () => this.drawHidden(ctx, c) }));
    this.clutter.filter((c) => c.front).forEach((it) => layer.push({ base: it.y, draw: () => ITEM_DRAW[it.type](ctx, it) }));
    layer.sort((a, b) => a.base - b.base).forEach((l) => l.draw());

    this.drawHint(ctx);
    this.drawRipples(ctx);
    this.drawOverlay(ctx);
  }

  drawAttic(ctx) {
    const night = this.level === 3;
    const wall = ctx.createLinearGradient(0, 0, 0, FLOOR);
    if (night) {
      wall.addColorStop(0, '#3a2f3e');
      wall.addColorStop(1, '#6b5560');
    } else {
      wall.addColorStop(0, '#f4e3cd');
      wall.addColorStop(1, '#e3c6a6');
    }
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, W, FLOOR);

    // faded wallpaper stripes
    ctx.save();
    ctx.globalAlpha = night ? 0.05 : 0.08;
    ctx.fillStyle = night ? '#f7e6dd' : '#a5744c';
    for (let x = 0; x < W; x += 46) ctx.fillRect(x, 150, 18, FLOOR - 150);
    ctx.restore();

    // gabled roof beams
    const beam = night ? 'rgba(28,20,26,.6)' : 'rgba(140,102,72,.5)';
    ctx.strokeStyle = beam;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-30, 152);
    ctx.lineTo(510, 18);
    ctx.lineTo(W + 30, 152);
    ctx.stroke();
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-30, 152);
    ctx.lineTo(W + 30, 152);
    ctx.moveTo(510, 24);
    ctx.lineTo(510, 152);
    ctx.stroke();
    ctx.lineWidth = 6;
    [-1, 1].forEach((s2) => {
      ctx.beginPath();
      ctx.moveTo(510, 92);
      ctx.lineTo(510 + s2 * 150, 152);
      ctx.stroke();
    });

    // string lights along the rafter
    const bulbs = 11;
    const ly = (k) => 96 + Math.sin(k * Math.PI) * 34;
    for (let i = 0; i < bulbs; i++) {
      const k = i / (bulbs - 1);
      const x = 20 + k * (W - 40);
      const y = ly(k);
      ctx.strokeStyle = night ? 'rgba(20,16,20,.6)' : 'rgba(120,86,60,.4)';
      ctx.lineWidth = 1.6;
      if (i > 0) {
        const kp = (i - 1) / (bulbs - 1);
        ctx.beginPath();
        ctx.moveTo(20 + kp * (W - 40), ly(kp));
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      if (night) {
        const g = ctx.createRadialGradient(x, y + 5, 0, x, y + 5, 28);
        g.addColorStop(0, 'rgba(255,226,160,.28)');
        g.addColorStop(1, 'rgba(255,226,160,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y + 5, 28, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = night ? 'rgba(255,230,170,.95)' : 'rgba(255,236,190,.92)';
      ctx.beginPath();
      ctx.arc(x, y + 5, night ? 5 : 4, 0, TAU);
      ctx.fill();
    }

    // shelf with jars, books and yarn
    this.drawShelf(ctx, 34, 302, 268, night);

    // framed cat poster
    ctx.fillStyle = night ? '#6b5560' : '#c9a077';
    ctx.fillRect(352, 196, 96, 122);
    ctx.fillStyle = night ? '#8e7683' : '#f6e8d4';
    ctx.fillRect(360, 204, 80, 106);
    ctx.fillStyle = night ? '#c8aeb4' : '#a34d3c';
    ctx.beginPath();
    ctx.moveTo(372, 296);
    ctx.quadraticCurveTo(400, 210, 428, 296);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = night ? '#f0dcc7' : '#fff8f0';
    ctx.beginPath();
    ctx.arc(400, 252, 13, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(388, 242); ctx.lineTo(391, 227); ctx.lineTo(399, 239); ctx.closePath();
    ctx.moveTo(412, 242); ctx.lineTo(409, 227); ctx.lineTo(401, 239); ctx.closePath();
    ctx.fill();

    // hanging plant
    ctx.strokeStyle = night ? 'rgba(20,16,20,.5)' : 'rgba(120,86,60,.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(600, 152);
    ctx.lineTo(600, 198);
    ctx.stroke();
    ctx.fillStyle = '#b9715c';
    ctx.beginPath();
    ctx.moveTo(578, 198); ctx.lineTo(622, 198); ctx.lineTo(614, 226); ctx.lineTo(586, 226);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      const a = -0.5 + i * 0.33;
      ctx.save();
      ctx.translate(600 + Math.sin(a) * 26, 208 + Math.cos(a) * 12);
      ctx.rotate(a);
      ctx.fillStyle = i % 2 ? '#7ba169' : '#94b77b';
      ctx.beginPath();
      ctx.ellipse(0, 20, 8, 21, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // cobweb, top-left
    ctx.strokeStyle = night ? 'rgba(255,248,240,.14)' : 'rgba(255,252,244,.5)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 46 + i * 24);
      ctx.quadraticCurveTo(42 + i * 8, 34 + i * 24, 70 + i * 22, 16);
      ctx.stroke();
    }

    // wall clock
    ctx.fillStyle = night ? '#6b4f45' : '#b98d65';
    ctx.beginPath();
    ctx.arc(474, 286, 27, 0, TAU);
    ctx.fill();
    ctx.fillStyle = night ? '#d8c0c6' : '#fdf6ec';
    ctx.beginPath();
    ctx.arc(474, 286, 20, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = night ? '#8e7683' : '#8a6b52';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(474, 286);
    ctx.lineTo(474, 272);
    ctx.moveTo(474, 286);
    ctx.lineTo(485, 291);
    ctx.stroke();

    // two small frames above the shelf
    [[176, 192, 62, 48, '#8f9cae'], [250, 206, 44, 56, '#c98d84']].forEach(([fx, fy, fw, fh, col]) => {
      ctx.fillStyle = night ? '#6b4f45' : '#a5744c';
      ctx.fillRect(fx - fw / 2, fy, fw, fh);
      ctx.fillStyle = night ? '#8e7683' : '#f6e8d4';
      ctx.fillRect(fx - fw / 2 + 5, fy + 5, fw - 10, fh - 10);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(fx - fw / 2 + 5, fy + fh - 5);
      ctx.lineTo(fx - fw / 8, fy + fh * 0.34);
      ctx.lineTo(fx + fw * 0.16, fy + fh * 0.62);
      ctx.lineTo(fx + fw / 2 - 5, fy + fh - 5);
      ctx.closePath();
      ctx.fill();
    });

    // curtains
    ctx.fillStyle = night ? '#5b4450' : '#e6c4ae';
    [-1, 1].forEach((s2) => {
      const base = s2 < 0 ? 660 : 940;
      ctx.beginPath();
      ctx.moveTo(base, 158);
      ctx.quadraticCurveTo(base + s2 * 26, 240, base + s2 * 8, 338);
      ctx.lineTo(base + s2 * 40, 338);
      ctx.quadraticCurveTo(base + s2 * 30, 240, base + s2 * 34, 158);
      ctx.closePath();
      ctx.fill();
    });

    // window
    ctx.fillStyle = night ? '#1d2338' : '#cfe3ee';
    ctx.fillRect(700, 168, 200, 150);
    ctx.strokeStyle = night ? '#56444e' : '#b98d65';
    ctx.lineWidth = 8;
    ctx.strokeRect(700, 168, 200, 150);
    ctx.beginPath();
    ctx.moveTo(800, 168);
    ctx.lineTo(800, 318);
    ctx.moveTo(700, 243);
    ctx.lineTo(900, 243);
    ctx.stroke();
    if (night) {
      ctx.fillStyle = 'rgba(255,244,214,.92)';
      ctx.beginPath();
      ctx.arc(858, 208, 16, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#1d2338';
      ctx.beginPath();
      ctx.arc(866, 202, 14, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.beginPath();
      ctx.arc(746, 206, 14, 0, TAU);
      ctx.arc(766, 210, 19, 0, TAU);
      ctx.arc(788, 208, 12, 0, TAU);
      ctx.fill();
      const light = ctx.createLinearGradient(760, 240, 460, 620);
      light.addColorStop(0, 'rgba(255,246,214,.55)');
      light.addColorStop(1, 'rgba(255,246,214,0)');
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(700, 200);
      ctx.lineTo(900, 200);
      ctx.lineTo(760, 620);
      ctx.lineTo(330, 620);
      ctx.closePath();
      ctx.fill();
    }
    // sill
    ctx.fillStyle = night ? '#4a3a3c' : '#b98d65';
    ctx.fillRect(688, 318, 224, 12);

    // floor
    const floor = ctx.createLinearGradient(0, FLOOR, 0, H);
    if (night) {
      floor.addColorStop(0, '#4a3a38');
      floor.addColorStop(1, '#2f2528');
    } else {
      floor.addColorStop(0, '#d9b78f');
      floor.addColorStop(1, '#bf9469');
    }
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR, W, H - FLOOR);

    // skirting board + wall shadow
    ctx.fillStyle = night ? 'rgba(16,12,16,.4)' : 'rgba(120,84,56,.22)';
    ctx.fillRect(0, FLOOR - 14, W, 14);
    ctx.fillStyle = night ? '#57423f' : '#cda87f';
    ctx.fillRect(0, FLOOR - 2, W, 6);

    // floorboards
    ctx.strokeStyle = night ? 'rgba(20,14,18,.45)' : 'rgba(120,84,56,.26)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = FLOOR + 26 + i * 30;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const x = (i * 137) % W;
      ctx.beginPath();
      ctx.moveTo(x, FLOOR);
      ctx.lineTo(x - 40, H);
      ctx.stroke();
    }

    // rug with woven borders
    ctx.fillStyle = night ? '#5b4450' : '#d4a495';
    ctx.beginPath();
    ctx.ellipse(520, 556, 330, 62, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = night ? 'rgba(240,220,200,.2)' : 'rgba(255,248,236,.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(520, 556, 300, 50, 0, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(520, 556, 258, 38, 0, 0, TAU);
    ctx.stroke();

    // dust motes
    for (let i = 0; i < 16; i++) {
      const x = ((i * 227 + this.t * 8) % W);
      const y = 130 + ((i * 113) % 380) + Math.sin(this.t * 0.8 + i) * 8;
      ctx.fillStyle = night ? 'rgba(255,240,220,.14)' : 'rgba(255,252,240,.5)';
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, TAU);
      ctx.fill();
    }
  }

  drawShelf(ctx, x, y, w, night) {
    ctx.fillStyle = night ? '#6b4f45' : '#a5744c';
    ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = 'rgba(0,0,0,.16)';
    ctx.fillRect(x, y + 10, w, 5);
    [-1, 1].forEach((s2) => {
      ctx.fillStyle = night ? '#523c36' : '#8f6240';
      ctx.beginPath();
      ctx.moveTo(x + (s2 < 0 ? 10 : w - 10), y + 15);
      ctx.lineTo(x + (s2 < 0 ? 26 : w - 26), y + 15);
      ctx.lineTo(x + (s2 < 0 ? 10 : w - 10), y + 36);
      ctx.closePath();
      ctx.fill();
    });
    [[x + 26, '#8f9cae'], [x + 64, '#a3a08f'], [x + 102, '#c98d84']].forEach(([jx, col], i) => {
      const h = 40 - i * 4;
      ctx.fillStyle = col;
      ctx.fill(rr(ctx, jx - 13, y - h, 26, h, 6));
      ctx.fillStyle = 'rgba(255,250,240,.32)';
      ctx.fillRect(jx - 8, y - h + 6, 5, h - 14);
      ctx.fillStyle = night ? '#4a3a3c' : '#7a5a44';
      ctx.fillRect(jx - 14, y - h - 7, 28, 7);
    });
    let bx = x + 142;
    for (let i = 0; i < 5; i++) {
      const bh = 34 + (i % 3) * 8;
      ctx.save();
      ctx.translate(bx, y);
      ctx.rotate(-0.05 + i * 0.028);
      ctx.fillStyle = ['#a34d3c', '#5f7f63', '#4f6079', '#c08a52', '#8f6a7e'][i];
      ctx.fillRect(0, -bh, 11, bh);
      ctx.restore();
      bx += 13;
    }
    ctx.fillStyle = night ? '#8e7683' : '#d5ad85';
    ctx.fill(rr(ctx, x + 208, y - 26, 32, 26, 4));
    ctx.fillStyle = '#c98d84';
    ctx.beginPath();
    ctx.arc(x + 250, y - 14, 13, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,250,240,.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x + 250, y - 14, 8, 0.4, 2.4);
    ctx.stroke();
  }

  drawHidden(ctx, c) {
    if (c.found && c.foundT >= 1) return;
    const p = c.found ? c.foundT : 0;
    ctx.save();
    ctx.globalAlpha = (c.found ? 1 - p : 0.97);
    ctx.translate(c.x, c.y - p * 26);
    ctx.scale(c.dir * c.s, c.s);
    ctx.translate(-500, -552);
    const st = {
      t: this.t + c.x * 0.01,
      blink: 0,
      dilate: 0.4,
      mood: 'calm',
      look: { x: c.dir * 0.25, y: 0.1 },
      size: 1,
      grade: 'brightness(.97) saturate(.93)'
    };
    drawCatPhoto(ctx, c.cat, st) || drawCat(ctx, c.cat, st);
    ctx.restore();

    if (c.found) {
      // little hearts on discovery
      ctx.save();
      ctx.globalAlpha = 1 - p;
      for (let i = 0; i < 3; i++) {
        const hx = c.hit.x + Math.sin(p * 6 + i) * 18;
        const hy = c.hit.y - 10 - p * 40 - i * 12;
        ctx.fillStyle = '#e2877c';
        ctx.save();
        ctx.translate(hx, hy);
        ctx.scale(0.9, 0.9);
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.bezierCurveTo(-12, -4, -6, -14, 0, -7);
        ctx.bezierCurveTo(6, -14, 12, -4, 0, 6);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  drawHint(ctx) {
    if (this.hintT <= 0 || !this.hintCat || this.hintCat.found) return;
    const k = this.hintT / 950;
    const r = this.hintCat.hit.r + 26 + Math.sin(this.t * 8) * 4;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.35 * k;
    ctx.strokeStyle = '#a34d3c';
    ctx.lineWidth = 4;
    ctx.setLineDash([9, 8]);
    ctx.beginPath();
    ctx.arc(this.hintCat.hit.x, this.hintCat.hit.y, r, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  drawRipples(ctx) {
    this.ripples.forEach((r) => {
      const k = Math.min(1, r.t);
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.strokeStyle = r.good ? '#a34d3c' : '#c05a4a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 10 + k * 42, 0, TAU);
      ctx.stroke();
      if (!r.good) {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(r.x - 9, r.y - 9);
        ctx.lineTo(r.x + 9, r.y + 9);
        ctx.moveTo(r.x + 9, r.y - 9);
        ctx.lineTo(r.x - 9, r.y + 9);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  drawOverlay(ctx) {
    if (this.state === 'clear' || this.state === 'won') {
      const k = this.state === 'won' ? 1 : Math.min(1, this.clearT / 260);
      ctx.save();
      ctx.globalAlpha = 0.84 * k;
      ctx.fillStyle = '#fff8f0';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = k;
      ctx.fillStyle = '#a34d3c';
      ctx.font = 'italic 44px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.state === 'won' ? 'all cats found!' : 'found them all', W / 2, H / 2 - 8);
      ctx.fillStyle = '#7b6157';
      ctx.font = '20px Georgia, serif';
      ctx.fillText(`+${this.levelFound} fish`, W / 2, H / 2 + 34);
      ctx.restore();
    }
    if (this.state === 'lost') {
      ctx.save();
      ctx.globalAlpha = 0.86;
      ctx.fillStyle = 'rgba(36,28,34,.72)';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff8f0';
      ctx.font = 'italic 40px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('time up', W / 2, H / 2 - 6);
      ctx.font = '20px Georgia, serif';
      ctx.fillStyle = 'rgba(255,248,240,.8)';
      ctx.fillText(`${this.found} / ${this.total}`, W / 2, H / 2 + 32);
      ctx.restore();
    }
  }
}

export { LEVELS };

/* A small static preview for the section card — a cat peeking out of a box. */
export function drawTeaser(canvas, cat) {
  const w = 240;
  const h = 170;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const wall = ctx.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#f4e3cd');
  wall.addColorStop(1, '#e3c6a6');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h - 34);

  const floor = ctx.createLinearGradient(0, h - 34, 0, h);
  floor.addColorStop(0, '#d9b78f');
  floor.addColorStop(1, '#bf9469');
  ctx.fillStyle = floor;
  ctx.fillRect(0, h - 34, w, 34);
  ctx.strokeStyle = 'rgba(120,84,56,.25)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(0, h - 34 + i * 11);
    ctx.lineTo(w, h - 34 + i * 11);
    ctx.stroke();
  }

  // shelf hint in the background
  ctx.fillStyle = '#a5744c';
  ctx.fillRect(16, 58, 66, 4);
  ['#8f9cae', '#c98d84'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(24 + i * 18, 42, 12, 16);
  });

  // the cat, peeking over a box
  const chosen = cat || CATS[1];
  ctx.save();
  ctx.translate(138, 146);
  ctx.scale(0.185, 0.185);
  ctx.translate(-500, -552);
  const teaserSt = { t: 0.6, dilate: 0.45, mood: 'calm', look: { x: -0.2, y: 0.1 }, size: 1, grade: 'brightness(.98) saturate(.94)' };
  drawCatPhoto(ctx, chosen, teaserSt) || drawCat(ctx, chosen, teaserSt);
  ctx.restore();

  drawBox(ctx, { x: 128, y: 146, w: 104, h: 44, color: '#c9a077' });

  // hint ring
  ctx.strokeStyle = 'rgba(163,77,60,.7)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(146, 92, 44, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
}
