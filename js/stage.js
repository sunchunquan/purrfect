/* The play stage: scene + cat + interaction.
   All pointer maths happen in the virtual 1000 x 660 space, so touch and mouse behave the same. */

import { STAGE, drawCat } from './art/cat.js';
import { drawCatPhoto, ensurePhotos } from './art/photo.js';
import { drawScene } from './art/scenes.js';
import { CAT_MAP } from './cats.js';

const TAU = Math.PI * 2;
const SCENE_GRADE = {
  room: 'brightness(1.01) saturate(1.02)',
  classroom: 'brightness(1) saturate(.97)',
  cartoon: 'brightness(1.03) saturate(1.08)',
  moon: 'brightness(.72) saturate(.8) hue-rotate(-6deg)',
  moonlight: 'brightness(.66) saturate(.7) hue-rotate(-8deg)',
  custom: ''
};
const STROKE_UNIT = 40;        // virtual px of travel that counts as one stroke
const COMBO_WINDOW = 1700;     // ms without movement before the combo drops

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rand(a, b) { return a + Math.random() * (b - a); }

export class CatStage {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = opts;
    this.cat = CAT_MAP.get(opts.cat || 'black') || CAT_MAP.get('black');
    ensurePhotos(this.cat.id);
    this.scene = opts.scene || 'room';
    this.acc = opts.acc || 'none';
    this.tool = 'hand';
    this.size = 1;
    this.customImage = null;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.t = 0;
    this.last = 0;
    this.raf = 0;
    this.visible = true;
    this.pointer = { x: 500, y: 330, inside: false, down: false, vx: 0, vy: 0, speed: 0, lastX: 0, lastY: 0, lastT: 0 };
    this.look = { x: 0, y: 0 };
    this.blink = 0;
    this.nextBlink = 2500;
    this.purr = 0;
    this.pounce = 0;
    this.pounceT = -1;
    this.earL = 0;
    this.earR = 0;
    this.earTimer = 1200;
    this.squish = 0;
    this.mouth = 0;
    this.combo = 1;
    this.lastStroke = 0;
    this.accum = 0;
    this.prev = null;
    this.particles = [];
    this.trail = [];
    this.interest = 0;
    this.pounceCooldown = 0;
    this.fish = null;
    this.geom = null;
    this.hoverZone = null;
    this.timeAcc = 0;
    this.purrAcc = 0;
    this.bubble = null;
    this.purrText = 'purr…';

    // long-term mood (0-100) plus the transient states it colours
    this.mood = typeof opts.mood === 'number' ? opts.mood : 58;
    this.roll = 0;          // catnip roll
    this.nipT = 0;
    this.flinch = 0;        // rough hands
    this.lastFlinch = 0;
    this.lick = 0;
    this.treatKind = opts.treatKind || 'fish';

    this._bind();
    this.resize();
    this.start();
  }

  /* ---------- setup ---------- */

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.dpr = dpr;
    this.cssW = rect.width;
    this.cssH = rect.height;
    this.scale = Math.max(rect.width / STAGE.w, rect.height / STAGE.h);
    this.offX = (rect.width - STAGE.w * this.scale) / 2;
    this.offY = (rect.height - STAGE.h * this.scale) / 2;
  }

  setCat(id) {
    const cat = CAT_MAP.get(id);
    if (!cat) return;
    this.cat = cat;
    ensurePhotos(cat.id);
    this.blink = 0;
    this.mouth = 0.5;
    setTimeout(() => { this.mouth = 0; }, 220);
    this.burst(500, 300, 6, 'spark');
    if (this.opts.onMeow) this.opts.onMeow(cat.meow, cat.personality.vocal);
  }

  setScene(id) { this.scene = id; }

  setAcc(id) { this.acc = id; }

  setSize(v) { this.size = clamp(v, 0.75, 1.26); }

  setTool(t) {
    this.tool = t;
    this.canvas.style.cursor = t === 'hand' ? 'none' : 'none';
    if (t === 'treat' && this.opts.onHint) this.opts.onHint('treat');
  }

  setCustomImage(img) { this.customImage = img; if (img) this.scene = 'custom'; }

  setReducedMotion(v) { this.reducedMotion = v; }

  /* mood comes from the save; it changes how the cat holds itself, not where it is */
  setMood(v) { this.mood = clamp(Number(v) || 0, 0, 100); }

  get moodBand() {
    if (this.mood >= 85) return 'hyper';
    if (this.mood >= 60) return 'happy';
    if (this.mood >= 35) return 'calm';
    return 'low';
  }

  setTreatKind(k) {
    if (['fish', 'nip', 'cream'].includes(k)) this.treatKind = k;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this._unbind();
  }

  /* ---------- events ---------- */

  _bind() {
    this.onDown = (e) => {
      this.pointer.down = true;
      this._move(e, true);
      if (this.tool === 'treat') this._dropTreat();
    };
    this.onUp = () => { this.pointer.down = false; };
    this.onMove = (e) => this._move(e, false);
    this.onLeave = () => { this.pointer.inside = false; this.prev = null; };
    this.onEnter = () => { this.pointer.inside = true; };

    this.canvas.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerleave', this.onLeave);
    this.canvas.addEventListener('pointerenter', this.onEnter);

    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    if ('ResizeObserver' in window) {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(this.canvas);
    }
    this.onVis = () => {
      this.visible = !document.hidden;
      if (this.visible) { this.last = performance.now(); this.start(); }
    };
    document.addEventListener('visibilitychange', this.onVis);
  }

  _unbind() {
    this.canvas.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerleave', this.onLeave);
    this.canvas.removeEventListener('pointerenter', this.onEnter);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVis);
    if (this.ro) this.ro.disconnect();
  }

  _toVirtual(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left - this.offX) / this.scale,
      y: (e.clientY - rect.top - this.offY) / this.scale
    };
  }

  _move(e, isDown) {
    const v = this._toVirtual(e);
    const now = performance.now();
    this.pointer.inside = true;
    this.pointer.x = v.x;
    this.pointer.y = v.y;

    const prev = this.prev;
    this.prev = { x: v.x, y: v.y, t: now };

    if (!prev) return;
    const dx = v.x - prev.x;
    const dy = v.y - prev.y;
    const dist = Math.hypot(dx, dy);
    const dt = Math.max(1, now - prev.t);
    const speed = dist / dt;

    if (this.reducedMotion) this.look = { x: 0, y: 0 };
    else {
      const gx = v.x - 500;
      const gy = v.y - 330;
      this.look = { x: clamp(gx / 360, -1, 1), y: clamp(gy / 300, -1, 1) };
    }

    if (this.tool === 'hand') {
      if (dist > 1.5) this.trail.push({ x: v.x, y: v.y, life: 1, r: rand(10, 16) });
      if (this.trail.length > 26) this.trail.shift();
      this._handleStroke(v, dist, speed, now);
    } else if (this.tool === 'wand' || this.tool === 'laser') {
      this._handleToy(v, dist, speed, now);
    }
  }

  _zoneAt(x, y) {
    const g = this.geom;
    if (!g) return null;
    const h = g.head;
    const dh = Math.hypot(x - h.cx, y - (h.cy + 10));
    if (dh < h.rx * 1.02) return 'head';

    let best = 1e9;
    for (const p of g.tailPts) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < best) best = d;
    }
    if (best < 46) return 'tail';

    // seated body bounds
    const bx = 500, by = 445;
    const nx = (x - bx) / 168;
    const ny = (y - by) / 124;
    if (nx * nx + ny * ny < 1) {
      if (y > 430) return 'butt';
      return 'back';
    }
    return null;
  }

  _handleStroke(v, dist, speed, now) {
    const zone = this._zoneAt(v.x, v.y);
    this.hoverZone = zone;
    if (!zone) return;

    // too fast = cats flinch, the combo resets and the mood takes a small hit
    if (speed > 2.4) {
      this.flinch = Math.min(1, this.flinch + 0.22);
      if (now - this.lastFlinch > 2600) {
        this.lastFlinch = now;
        if (this.opts.onMoodDelta) this.opts.onMoodDelta(-3, 'rough');
      }
      if (this.combo > 1) {
        this.combo = 1;
        if (this.opts.onComboBreak) this.opts.onComboBreak();
      }
      return;
    }

    this.accum += dist;
    this.earL = Math.sin(now / 100) * 0.5;
    while (this.accum >= STROKE_UNIT) {
      this.accum -= STROKE_UNIT;
      const gap = now - this.lastStroke;
      this.combo = gap > COMBO_WINDOW ? 1 : Math.min(99, this.combo + 1);
      this.lastStroke = now;

      this.purr = clamp(this.purr + 0.06, 0, 1);
      this.squish = 1;
      if (this.combo % 5 === 0) this.burst(v.x, v.y, 3, 'heart');
      if (this.combo % 12 === 0) this.burst(v.x, v.y, 8, 'spark');

      if (this.opts.onStroke) this.opts.onStroke({ zone, combo: this.combo, x: v.x, y: v.y });
    }
    if (this.purr > 0.55 && Math.random() < 0.02) this.bubble = { text: 'purr', life: 1.6 };
  }

  _handleToy(v, dist, speed, now) {
    const zone = this._zoneAt(v.x, v.y);
    const near = zone || (Math.hypot(v.x - 500, v.y - 380) < 320);
    if (!near) { this.interest = Math.max(0, this.interest - 0.02); return; }
    if (speed < 0.35 || dist < 2) return;
    // a happy cat commits to the toy far sooner than a bored one
    this.interest += (0.05 + speed * 0.05) * (0.65 + (this.mood / 100) * 0.7);
    this.look = { x: clamp((v.x - 500) / 300, -1, 1), y: clamp((v.y - 330) / 260, -1, 1) };
    const need = 1.18 - (this.mood / 100) * 0.48;
    if (this.interest > need && this.pounceT < 0 && now > this.pounceCooldown) {
      this.startPounce(v.x, v.y);
      this.interest = 0;
      this.pounceCooldown = now + 1800;
    }
  }

  startPounce(tx, ty) {
    this.pounceT = 0;
    this.pounceTarget = { x: clamp(tx, 300, 760), y: clamp(ty, 200, 500) };
    if (this.opts.onPounce) this.opts.onPounce();
    this.burst(tx, ty, 7, 'spark');
  }

  _dropTreat() {
    const v = { x: this.pointer.x, y: this.pointer.y };
    if (v.y < 470) return; // treats land on the floor
    this.fish = {
      kind: this.treatKind,
      x: clamp(v.x, 220, 800), y: 470, vy: 0, state: 'fall', age: 0
    };
  }

  /* called by the app when the food is gone: mood changes live in the save */
  _eat(f) {
    if (f.kind === 'nip') {
      this.purr = 1;
      this.nipT = 1900;
      this.mouth = 1;
      this.burst(f.x, f.y - 12, 12, 'nip');
      if (this.opts.onMoodDelta) this.opts.onMoodDelta(16, 'nip');
    } else if (f.kind === 'cream') {
      this.purr = clamp(this.purr + 0.55, 0, 1);
      this.mouth = 1;
      this.lick = 1;
      this.burst(f.x, f.y - 18, 6, 'heart');
      if (this.opts.onMoodDelta) this.opts.onMoodDelta(11, 'cream');
    } else {
      this.purr = clamp(this.purr + 0.4, 0, 1);
      this.mouth = 0.9;
      this.burst(f.x, f.y - 20, 6, 'heart');
      if (this.opts.onMoodDelta) this.opts.onMoodDelta(6, 'fish');
    }
    if (this.opts.onTreat) this.opts.onTreat(f.x, f.y, f.kind);
  }

  pat(zone) {
    const g = this.geom;
    if (!g) return;
    const target = {
      head: { x: g.head.cx, y: g.head.cy + 20 },
      back: { x: 500, y: 420 },
      tail: { x: g.tailPts[10].x, y: g.tailPts[10].y },
      butt: { x: 560, y: 470 }
    }[zone] || { x: 500, y: 420 };

    this.combo = Math.min(99, this.combo + 1);
    this.lastStroke = performance.now();
    this.purr = clamp(this.purr + 0.1, 0, 1);
    this.squish = 1;
    if (zone === 'head') this.earL = 0.8;
    if (zone === 'tail') this.earR = 0.6;
    this.burst(target.x, target.y, 4, 'heart');
    if (this.opts.onStroke) this.opts.onStroke({ zone, combo: this.combo, x: target.x, y: target.y });
  }

  burst(x, y, n, kind) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: x + rand(-16, 16),
        y: y + rand(-12, 12),
        vx: rand(-0.35, 0.35),
        vy: rand(-0.9, -0.35),
        life: 1,
        decay: rand(0.005, 0.011),
        size: kind === 'heart' ? rand(7, 13) : rand(4, 8),
        kind,
        rot: rand(-0.4, 0.4)
      });
    }
    if (this.particles.length > 90) this.particles.splice(0, this.particles.length - 90);
  }

  start() {
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    const loop = (now) => {
      this.raf = requestAnimationFrame(loop);
      if (!this.visible) return;
      const dt = Math.min(64, now - this.last);
      this.last = now;
      this.update(dt, now);
      this.render();
    };
    this.raf = requestAnimationFrame(loop);
  }

  update(dt, now) {
    this.t += dt / 1000;

    // blink every few seconds
    if (now > this.nextBlink) {
      this.blink = 1;
      this.nextBlink = now + rand(2600, 6200);
      setTimeout(() => { this.blink = 0; }, 140);
    }

    // ear flick
    this.earTimer -= dt;
    if (this.earTimer < 0) {
      this.earTimer = rand(2600, 6200);
      this.earR = rand(-0.5, 0.5);
      setTimeout(() => { this.earR *= 0.2; }, 220);
    }
    this.earL *= 0.94;

    // purr cools down when the hand stops
    const sinceStroke = now - this.lastStroke;
    if (sinceStroke > 900) this.purr = Math.max(0, this.purr - dt * 0.00055);
    if (sinceStroke > COMBO_WINDOW && this.combo > 1) {
      this.combo = 1;
      if (this.opts.onComboBreak) this.opts.onComboBreak();
    }

    this.squish *= 0.9;
    this.mouth *= 0.94;

    // catnip roll: the cat tips sideways and pedals for a moment
    if (this.nipT > 0) {
      this.nipT -= dt;
      this.roll = clamp(this.roll + dt * 0.0055, 0, 1);
      this.earL = Math.sin(this.t * 17) * 0.55;
      if (this.nipT <= 0) this.nipT = 0;
    } else {
      this.roll *= 0.92;
    }
    this.flinch *= 0.9;

    // cream stick: slow, rhythmic licks
    if (this.lick > 0) {
      this.lick = Math.max(0, this.lick - dt * 0.00075);
      this.mouth = 0.35 + Math.abs(Math.sin(this.t * 8)) * 0.6 * this.lick;
    }

    // a cat in a good mood follows an idle pointer with its eyes
    if (!this.pointer.down && this.pointer.inside && sinceStroke > 1100 && this.mood > 55 && !this.fish) {
      const k = ((this.mood - 55) / 45) * 0.55;
      this.look = {
        x: clamp((this.pointer.x - 500) / 360, -1, 1) * k,
        y: clamp((this.pointer.y - 330) / 300, -1, 1) * k
      };
    }

    // pounce arc
    if (this.pounceT >= 0) {
      this.pounceT += dt;
      const k = this.pounceT / 520;
      this.pounce = k < 0.42 ? Math.sin((k / 0.42) * Math.PI * 0.5) : Math.max(0, 1 - (k - 0.42) / 0.58);
      if (k >= 1) { this.pounceT = -1; this.pounce = 0; }
    }

    // trails
    this.trail = this.trail.filter((p) => { p.life -= dt * 0.0032; return p.life > 0; });

    // particles
    this.particles = this.particles.filter((p) => {
      p.life -= p.decay * (dt / 16);
      p.x += p.vx * (dt / 16) * 1.4;
      p.y += p.vy * (dt / 16) * 1.4;
      p.vy += 0.006;
      return p.life > 0;
    });

    // treat
    if (this.fish) {
      const f = this.fish;
      f.age += dt;
      if (f.state === 'fall') {
        f.y += 6 * (dt / 16);
        if (f.y >= 520) { f.y = 520; f.state = 'wait'; f.age = 0; }
      } else if (f.state === 'wait' && f.age > 420) {
        f.state = 'eaten';
        f.age = 0;
        this._eat(f);
      } else if (f.state === 'eaten' && f.age > 420) {
        this.fish = null;
      } else if (f.state === 'wait') {
        this.look = { x: clamp((f.x - 500) / 300, -1, 1), y: clamp((f.y - 330) / 260, -1, 1) };
      }
    }

    if (this.bubble) {
      this.bubble.life -= dt / 1000;
      if (this.bubble.life <= 0) this.bubble = null;
    }

    // report elapsed time + purr seconds for the journal
    this.timeAcc += dt;
    if (this.timeAcc > 1000) {
      this.timeAcc = 0;
      if (this.opts.onTick) this.opts.onTick(1, this.purr > 0.4 ? 1 : 0);
    }
  }

  /* ---------- drawing ---------- */

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width, h = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.translate(this.offX, this.offY);
    ctx.scale(this.scale, this.scale);
    this.paint(ctx);
    ctx.restore();
  }

  paint(ctx) {
    drawScene(ctx, this.scene, this.t, this.customImage);

    // darken the scene slightly for contrast when the cat needs to pop
    const g = ctx.createRadialGradient(500, 380, 120, 500, 380, 520);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(40,26,30,.14)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, STAGE.w, STAGE.h);

    const st = {
      t: this.t,
      blink: this.blink,
      dilate: clamp(0.25 + (this.mood / 100) * 0.5 + this.purr * 0.45 + this.pounce * 0.4 - this.flinch * 0.2, 0.15, 1),
      purr: this.purr,
      mood: this.mood >= 60 || this.roll > 0.35 ? 'happy' : this.mood < 35 ? 'low' : 'calm',
      roll: this.roll,
      pounce: this.pounce,
      earL: this.earL - this.flinch * 0.7,
      earR: this.earR,
      look: this.look,
      squish: this.squish,
      mouth: this.mouth,
      headTilt: this.look.x * 0.5,
      excite: clamp(this.purr + this.pounce * 0.6 + (this.mood / 100) * 0.18, 0, 1),
      size: this.size,
      grade: SCENE_GRADE[this.scene] ?? ''
    };
    const acc = this.acc === 'none' ? [] : [this.acc];

    // photoreal sprite when the photo is ready, hand-drawn vectors until then (and if it fails)
    this.geom = drawCatPhoto(ctx, this.cat, st, acc) || drawCat(ctx, this.cat, st, acc);

    this.drawTrail(ctx);
    this.drawTreat(ctx);
    this.drawParticles(ctx);
    this.drawToolCursor(ctx);
    this.drawBubble(ctx);
  }

  drawTrail(ctx) {
    if (!this.trail.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this.trail.forEach((p, i) => {
      const k = i / this.trail.length;
      const r = p.r * (0.5 + k * 0.5);
      const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.4);
      grd.addColorStop(0, `rgba(255,236,214,${0.2 * p.life})`);
      grd.addColorStop(1, 'rgba(255,236,214,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 2.4, 0, TAU);
      ctx.fill();
    });
    ctx.restore();
  }

  drawTreat(ctx) {
    if (!this.fish) return;
    const f = this.fish;
    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.state === 'eaten') ctx.globalAlpha = Math.max(0, 1 - f.age / 420);
    if (f.kind === 'nip') {
      // a sprig of catnip: stem + paired leaves
      ctx.strokeStyle = '#5c7a4f';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-16, 6);
      ctx.quadraticCurveTo(0, -6, 18, -12);
      ctx.stroke();
      ctx.fillStyle = '#7ba169';
      [[-6, -2, -0.5], [2, -6, 0.2], [10, -10, 0.9]].forEach(([x, y, r]) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(r);
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 6.5, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      });
      ctx.fillStyle = '#a9c48f';
      ctx.beginPath();
      ctx.ellipse(-2, -8, 5, 3.4, -0.4, 0, TAU);
      ctx.fill();
    } else if (f.kind === 'cream') {
      // a squeeze tube of cat cream
      ctx.rotate(-0.16);
      ctx.fillStyle = '#f3e6d4';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-26, -9, 44, 18, 8) : ctx.rect(-26, -9, 44, 18);
      ctx.fill();
      ctx.fillStyle = '#c6735f';
      ctx.beginPath();
      ctx.rect(-26, -9, 10, 18);
      ctx.fill();
      ctx.fillStyle = '#e0b48f';
      ctx.beginPath();
      ctx.moveTo(18, -6);
      ctx.lineTo(30, -2);
      ctx.lineTo(30, 2);
      ctx.lineTo(18, 6);
      ctx.closePath();
      ctx.fill();
    } else {
      // tiny flat fish
      ctx.rotate(-0.12);
      ctx.fillStyle = '#cfa07c';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 13, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(38, -12);
      ctx.lineTo(38, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f6e7d8';
      ctx.beginPath();
      ctx.ellipse(-6, -2, 9, 4.4, -0.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#3a2b2c';
      ctx.beginPath();
      ctx.arc(-16, -3, 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawParticles(ctx) {
    this.particles.forEach((p) => {
      const a = Math.max(0, p.life);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot + Math.sin(p.life * 6) * 0.1);
      if (p.kind === 'heart') {
        const s = p.size / 12;
        ctx.scale(s, s);
        ctx.fillStyle = '#e2877c';
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.bezierCurveTo(-12, -4, -6, -14, 0, -7);
        ctx.bezierCurveTo(6, -14, 12, -4, 0, 6);
        ctx.fill();
      } else if (p.kind === 'nip') {
        const s = p.size / 10;
        ctx.scale(s, s);
        ctx.fillStyle = '#8fae74';
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 4, 0.5, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#5c7a4f';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-6, 4);
        ctx.lineTo(6, -4);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffe9bd';
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * TAU;
          ctx.lineTo(Math.cos(ang) * p.size, Math.sin(ang) * p.size);
          ctx.lineTo(Math.cos(ang + TAU / 8) * p.size * 0.32, Math.sin(ang + TAU / 8) * p.size * 0.32);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });
  }

  drawToolCursor(ctx) {
    if (!this.pointer.inside) return;
    const { x, y } = this.pointer;
    ctx.save();
    if (this.tool === 'wand') {
      ctx.translate(x, y);
      ctx.rotate(-0.5);
      ctx.strokeStyle = '#a9784f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(26, 34);
      ctx.lineTo(0, 0);
      ctx.stroke();
      // feathers
      const cols = ['#e8a3a3', '#f0c58f', '#e5b7d0'];
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate(-0.5 + i * 0.24);
        ctx.fillStyle = cols[i % 3];
        ctx.beginPath();
        ctx.ellipse(0, -26, 6, 22, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#f7e6c9';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, TAU);
      ctx.fill();
    } else if (this.tool === 'laser') {
      const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
      g.addColorStop(0, 'rgba(255,90,90,.9)');
      g.addColorStop(0.35, 'rgba(233,64,64,.55)');
      g.addColorStop(1, 'rgba(233,64,64,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, TAU);
      ctx.fill();
    } else if (this.tool === 'treat') {
      ctx.translate(x, y);
      ctx.globalAlpha = 0.92;
      if (this.treatKind === 'nip') {
        ctx.strokeStyle = '#5c7a4f';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-12, 6);
        ctx.quadraticCurveTo(0, -4, 14, -9);
        ctx.stroke();
        ctx.fillStyle = '#7ba169';
        [[-4, -1, -0.5], [3, -4, 0.2], [10, -7, 0.9]].forEach(([lx, ly, r]) => {
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(r);
          ctx.beginPath();
          ctx.ellipse(0, 0, 8, 4.6, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        });
      } else if (this.treatKind === 'cream') {
        ctx.rotate(-0.16);
        ctx.fillStyle = '#f3e6d4';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-18, -6, 30, 12, 6); else ctx.rect(-18, -6, 30, 12);
        ctx.fill();
        ctx.fillStyle = '#c6735f';
        ctx.beginPath();
        ctx.rect(-18, -6, 7, 12);
        ctx.fill();
        ctx.fillStyle = '#e0b48f';
        ctx.beginPath();
        ctx.moveTo(12, -4);
        ctx.lineTo(21, -1.4);
        ctx.lineTo(21, 1.4);
        ctx.lineTo(12, 4);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#d8a97f';
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 9, -0.2, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(27, -9);
        ctx.lineTo(27, 9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#3a2b2c';
        ctx.beginPath();
        ctx.arc(-8, -1, 1.8, 0, TAU);
        ctx.fill();
      }
    } else {
      const g = ctx.createRadialGradient(x, y, 0, x, y, 30);
      g.addColorStop(0, 'rgba(255,244,226,.5)');
      g.addColorStop(1, 'rgba(255,244,226,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 30, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawBubble(ctx) {
    if (!this.bubble) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, this.bubble.life);
    ctx.fillStyle = 'rgba(255,253,248,.94)';
    ctx.strokeStyle = 'rgba(163,77,60,.18)';
    ctx.lineWidth = 2;
    const x = 690, y = 250;
    const p = new Path2D();
    p.moveTo(x - 44, y - 22);
    p.arcTo(x + 44, y - 22, x + 44, y + 22, 22);
    p.arcTo(x + 44, y + 22, x - 44, y + 22, 22);
    p.arcTo(x - 44, y + 22, x - 44, y - 22, 22);
    p.arcTo(x - 44, y - 22, x + 44, y - 22, 22);
    p.closePath();
    ctx.fill(p);
    ctx.stroke(p);
    ctx.fillStyle = '#a34d3c';
    ctx.font = 'italic 22px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText(this.purrText || 'purr…', x, y + 8);
    ctx.restore();
  }

  /* render one clean frame into a fresh canvas, used for postcards */
  snapshot(width = 1400, height = 924) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');
    const s = Math.max(width / STAGE.w, height / STAGE.h);
    ctx.translate((width - STAGE.w * s) / 2, (height - STAGE.h * s) / 2);
    ctx.scale(s, s);
    // draw without the transient bits: scene and cat only
    drawScene(ctx, this.scene, 0.2, this.customImage);
    drawCat(ctx, this.cat, {
      t: 0.8, blink: 0, dilate: 0.7, purr: 0.55, mood: 'happy',
      pounce: 0, look: { x: 0.2, y: 0.1 }, size: this.size
    }, this.acc === 'none' ? [] : [this.acc]);
    return c;
  }
}
