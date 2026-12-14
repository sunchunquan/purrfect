/* Flat-vector scenes for the play stage.
   Each scene draws into the 1000 x 660 virtual canvas with no image assets,
   so the whole site stays dependency-free and works offline. */

import { STAGE } from './cat.js';

export const SCENES = [
  { id: 'room', name: { en: 'Sunny room', zh: '阳光猫房' }, night: false, tint: '#fdf6ec' },
  { id: 'moonlight', name: { en: 'Room at night', zh: '月夜猫房' }, night: true, tint: '#2b2338' },
  { id: 'classroom', name: { en: 'Classroom', zh: '教室' }, night: false, tint: '#f4efe4' },
  { id: 'cartoon', name: { en: 'Cartoon world', zh: '糖果世界' }, night: false, tint: '#ffeede' },
  { id: 'moon', name: { en: 'On the Moon', zh: '月球表面' }, night: true, tint: '#1b1b2e' },
  { id: 'custom', name: { en: 'Your own photo', zh: '你自己的照片' }, night: false, tint: '#f7efe6' }
];

const TAU = Math.PI * 2;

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

function fill(ctx, path, style) {
  ctx.fillStyle = style;
  ctx.fill(path);
}

function dust(ctx, t, count, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const seed = i * 2.399;
    const x = 120 + ((i * 137) % 760) + Math.sin(t * 0.35 + seed) * 26;
    const y = 150 + ((i * 211) % 380) + Math.cos(t * 0.28 + seed) * 20;
    const r = 1.6 + (i % 3) * 1.1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/* ---------- sunny room ---------- */

function drawRoom(ctx, t) {
  const wall = ctx.createLinearGradient(0, 0, 0, 520);
  wall.addColorStop(0, '#fbf0e0');
  wall.addColorStop(1, '#f2ddc6');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, STAGE.w, STAGE.h);

  // window
  const wx = 96, wy = 118, ww = 236, wh = 268;
  fill(ctx, rr(ctx, wx - 12, wy - 12, ww + 24, wh + 24, 10), '#e6cdb4');
  const glass = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
  glass.addColorStop(0, '#dceaf2');
  glass.addColorStop(1, '#c9dde9');
  fill(ctx, rr(ctx, wx, wy, ww, wh, 6), glass);
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2);
  ctx.stroke();
  // cloud in the window
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  [[170, 200, 34], [205, 208, 26], [140, 212, 22]].forEach(([x, y, r]) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  });

  // light beam
  ctx.save();
  const beam = ctx.createLinearGradient(wx, wy, 620, 560);
  beam.addColorStop(0, 'rgba(255,238,205,.5)');
  beam.addColorStop(1, 'rgba(255,238,205,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(wx + 20, wy + 40);
  ctx.lineTo(wx + ww - 10, wy + wh);
  ctx.lineTo(660, 560);
  ctx.lineTo(300, 560);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // floor
  const floor = ctx.createLinearGradient(0, 496, 0, 660);
  floor.addColorStop(0, '#ecd0ac');
  floor.addColorStop(1, '#dcbb94');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 500, STAGE.w, 160);
  ctx.strokeStyle = 'rgba(180,140,105,.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const y = 512 + i * 26;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(STAGE.w, y);
    ctx.stroke();
  }

  // cushion
  const cu = ctx.createRadialGradient(500, 540, 40, 500, 545, 230);
  cu.addColorStop(0, '#f7d9bd');
  cu.addColorStop(1, '#e6bb98');
  ctx.fillStyle = cu;
  ctx.beginPath();
  ctx.ellipse(500, 548, 214, 62, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,140,105,.35)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // plant on the right
  ctx.save();
  ctx.translate(842, 470);
  fill(ctx, rr(ctx, -34, 24, 68, 62, 10), '#d9a07c');
  fill(ctx, rr(ctx, -42, 16, 84, 18, 9), '#c98d68');
  ctx.fillStyle = '#7fa07a';
  [[-20, -12], [6, -34], [30, -6], [-4, 4]].forEach(([x, y], i) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((i - 1.5) * 0.3);
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 34, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();

  // picture frame
  fill(ctx, rr(ctx, 690, 132, 148, 112, 8), '#f7ead9');
  fill(ctx, rr(ctx, 700, 142, 128, 92, 5), '#dfe9e0');
  ctx.fillStyle = '#c9a98a';
  ctx.beginPath();
  ctx.arc(764, 188, 24, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#b7cdb9';
  ctx.beginPath();
  ctx.moveTo(704, 232); ctx.lineTo(744, 190); ctx.lineTo(776, 232); ctx.closePath();
  ctx.fill();

  dust(ctx, t, 12, '#fff6e6', 0.5);
}

/* ---------- same room, after dark ---------- */

function drawNightRoom(ctx, t) {
  const wall = ctx.createLinearGradient(0, 0, 0, 520);
  wall.addColorStop(0, '#2f2740');
  wall.addColorStop(1, '#241d31');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, STAGE.w, STAGE.h);

  const wx = 96, wy = 118, ww = 236, wh = 268;
  fill(ctx, rr(ctx, wx - 12, wy - 12, ww + 24, wh + 24, 10), '#3b3350');
  const glass = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
  glass.addColorStop(0, '#1d2340');
  glass.addColorStop(1, '#2b3355');
  fill(ctx, rr(ctx, wx, wy, ww, wh, 6), glass);

  // stars
  ctx.fillStyle = 'rgba(255,248,235,.8)';
  for (let i = 0; i < 22; i++) {
    const x = wx + 8 + ((i * 53) % (ww - 16));
    const y = wy + 10 + ((i * 97) % (wh - 20));
    ctx.globalAlpha = 0.35 + ((i % 4) * 0.18) + Math.sin(t + i) * 0.12;
    ctx.beginPath();
    ctx.arc(x, y, 1 + (i % 2), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // moon
  ctx.fillStyle = '#f6e9c9';
  ctx.beginPath();
  ctx.arc(wx + 168, wy + 78, 34, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(215,200,170,.5)';
  [[-12, -8, 7], [10, 6, 5], [-4, 14, 4]].forEach(([dx, dy, r]) => {
    ctx.beginPath(); ctx.arc(wx + 168 + dx, wy + 78 + dy, r, 0, TAU); ctx.fill();
  });

  ctx.strokeStyle = 'rgba(200,210,235,.35)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2);
  ctx.stroke();

  // moon beam
  const beam = ctx.createLinearGradient(wx, wy, 640, 560);
  beam.addColorStop(0, 'rgba(150,170,235,.26)');
  beam.addColorStop(1, 'rgba(150,170,235,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(wx + 20, wy + 50);
  ctx.lineTo(wx + ww - 10, wy + wh);
  ctx.lineTo(660, 560);
  ctx.lineTo(300, 560);
  ctx.closePath();
  ctx.fill();

  const floor = ctx.createLinearGradient(0, 496, 0, 660);
  floor.addColorStop(0, '#2a2233');
  floor.addColorStop(1, '#211a29');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 500, STAGE.w, 160);

  const cu = ctx.createRadialGradient(500, 540, 40, 500, 545, 230);
  cu.addColorStop(0, '#463a55');
  cu.addColorStop(1, '#372c44');
  ctx.fillStyle = cu;
  ctx.beginPath();
  ctx.ellipse(500, 548, 214, 62, 0, 0, TAU);
  ctx.fill();

  // plant silhouette
  ctx.save();
  ctx.translate(842, 470);
  fill(ctx, rr(ctx, -34, 24, 68, 62, 10), '#3d3350');
  ctx.fillStyle = '#3f4b52';
  [[-20, -12], [6, -34], [30, -6], [-4, 4]].forEach(([x, y], i) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((i - 1.5) * 0.3);
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 34, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();

  // fairy lights
  ctx.strokeStyle = 'rgba(255,235,190,.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(560, 96);
  ctx.quadraticCurveTo(720, 152, 900, 104);
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const x = 580 + i * 40;
    const y = 104 + Math.sin((i / 8) * Math.PI) * 42;
    ctx.fillStyle = i % 2 ? '#ffd79a' : '#ffc9a8';
    ctx.globalAlpha = 0.55 + Math.sin(t * 1.4 + i) * 0.2;
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  dust(ctx, t, 10, '#cfd8ff', 0.35);
}

/* ---------- classroom ---------- */

function drawClassroom(ctx) {
  ctx.fillStyle = '#f6f1e6';
  ctx.fillRect(0, 0, STAGE.w, STAGE.h);

  fill(ctx, rr(ctx, 60, 70, 560, 250, 8), '#3f5a4c');
  ctx.strokeStyle = '#c9ab86';
  ctx.lineWidth = 10;
  ctx.stroke(rr(ctx, 60, 70, 560, 250, 8));
  // chalk scribbles
  ctx.strokeStyle = 'rgba(255,255,255,.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(110, 140); ctx.quadraticCurveTo(180, 120, 250, 146);
  ctx.moveTo(110, 180); ctx.lineTo(300, 180);
  ctx.moveTo(110, 214); ctx.lineTo(240, 214);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,236,180,.6)';
  ctx.beginPath();
  ctx.moveTo(380, 150); ctx.lineTo(470, 150); ctx.lineTo(470, 120);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,200,.75)';
  ctx.font = '22px Georgia';
  ctx.fillText('= 9 lives', 480, 158);

  const floor = ctx.createLinearGradient(0, 470, 0, 660);
  floor.addColorStop(0, '#e3d3bb');
  floor.addColorStop(1, '#cdb99c');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 470, STAGE.w, 190);

  // desk in the foreground
  fill(ctx, rr(ctx, 700, 400, 330, 40, 8), '#c99a6d');
  fill(ctx, rr(ctx, 726, 440, 22, 170, 6), '#b0855c');
  fill(ctx, rr(ctx, 984, 440, 22, 170, 6), '#b0855c');
  // book + pencil
  fill(ctx, rr(ctx, 760, 366, 90, 34, 4), '#e9e1d1');
  fill(ctx, rr(ctx, 760, 366, 90, 8, 3), '#a9553f');
  ctx.strokeStyle = '#e0a93f';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(872, 392); ctx.lineTo(958, 352);
  ctx.stroke();

  // message on the wall
  fill(ctx, rr(ctx, 700, 150, 210, 120, 10), '#fdf8ee');
  ctx.fillStyle = '#a9553f';
  ctx.font = '600 20px Georgia';
  ctx.fillText('NO RUNNING', 726, 190);
  ctx.fillStyle = '#7c6558';
  ctx.font = '15px Georgia';
  ctx.fillText('(except for cats)', 726, 216);
  ctx.strokeStyle = '#d9c3a5';
  ctx.lineWidth = 3;
  ctx.stroke(rr(ctx, 700, 150, 210, 120, 10));
}

/* ---------- cartoon world ---------- */

function drawCartoon(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, 520);
  sky.addColorStop(0, '#ffd9dc');
  sky.addColorStop(0.55, '#ffe9d6');
  sky.addColorStop(1, '#fff3e2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE.w, STAGE.h);

  // sun
  ctx.fillStyle = 'rgba(255,206,150,.55)';
  ctx.beginPath(); ctx.arc(150, 120, 62, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd79f';
  ctx.beginPath(); ctx.arc(150, 120, 44, 0, TAU); ctx.fill();

  // clouds
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  [[700, 110, 40], [742, 116, 30], [670, 122, 26], [880, 168, 32], [912, 174, 24]].forEach(([x, y, r]) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  });

  // candy hills
  const hills = [['#f6c9c2', 470, 120], ['#f3b7ae', 520, 90], ['#f7d2c4', 560, 70]];
  hills.forEach(([c, y, r], i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(200 + i * 380, y + 90, 330, 180, 0, Math.PI, TAU);
    ctx.fill();
  });

  // lollipop trees
  [[170, 470], [820, 455]].forEach(([x, y], i) => {
    ctx.strokeStyle = '#e9c6ae';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x, y - 90);
    ctx.stroke();
    for (let k = 3; k > 0; k--) {
      ctx.fillStyle = k % 2 ? '#f39b9b' : '#fbe3d0';
      ctx.beginPath();
      ctx.arc(x, y - 90, 18 * k, 0, TAU);
      ctx.fill();
    }
  });

  // roller-coaster track
  ctx.strokeStyle = '#d98f8f';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-20, 520);
  ctx.bezierCurveTo(160, 330, 300, 470, 460, 400);
  ctx.bezierCurveTo(620, 330, 760, 470, 1020, 380);
  ctx.stroke();
  ctx.fillStyle = '#f7b6b6';
  for (let i = 0; i < 5; i++) {
    const x = 120 + i * 190;
    const y = 470 - Math.sin(i) * 30;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, TAU);
    ctx.fill();
  }

  // balloons
  const drift = Math.sin(t * 0.6) * 8;
  [[300, 200, '#f7a8a8'], [340, 240, '#f8d98f'], [268, 244, '#b9d8c4']].forEach(([x, y, c]) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(x + drift, y, 18, 22, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,120,110,.4)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + drift, y + 22);
    ctx.lineTo(x + drift + 4, y + 58);
    ctx.stroke();
  });

  // ground
  const floor = ctx.createLinearGradient(0, 500, 0, 660);
  floor.addColorStop(0, '#fbe6c8');
  floor.addColorStop(1, '#f3d5b0');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 500, STAGE.w, 160);
}

/* ---------- moon ---------- */

function drawMoon(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, 660);
  sky.addColorStop(0, '#141428');
  sky.addColorStop(1, '#252340');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE.w, STAGE.h);

  for (let i = 0; i < 46; i++) {
    const x = (i * 173) % 1000;
    const y = (i * 317) % 420;
    ctx.globalAlpha = 0.3 + ((i % 5) * 0.14) + Math.sin(t * 1.2 + i) * 0.12;
    ctx.fillStyle = i % 7 === 0 ? '#ffe9c7' : '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, i % 9 === 0 ? 2.4 : 1.3, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // earth on the horizon
  const earth = ctx.createLinearGradient(700, 90, 860, 250);
  earth.addColorStop(0, '#7fb6d8');
  earth.addColorStop(0.6, '#5f94bd');
  earth.addColorStop(1, '#3f6d95');
  ctx.fillStyle = earth;
  ctx.beginPath();
  ctx.arc(786, 168, 86, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(786, 168, 86, 0, TAU);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.32)';
  [[740, 140, 30], [812, 200, 26], [764, 210, 18]].forEach(([x, y, r]) => {
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0.4, 0, TAU); ctx.fill();
  });
  ctx.restore();
  ctx.strokeStyle = 'rgba(190,225,255,.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(786, 168, 92, 0, TAU);
  ctx.stroke();

  // cratered ground
  ctx.fillStyle = '#3a3752';
  ctx.beginPath();
  ctx.ellipse(500, 700, 720, 220, 0, 0, TAU);
  ctx.fill();
  const ground = ctx.createLinearGradient(0, 500, 0, 660);
  ground.addColorStop(0, 'rgba(90,86,120,.55)');
  ground.addColorStop(1, 'rgba(58,55,82,0)');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 500, STAGE.w, 160);

  ctx.fillStyle = 'rgba(30,28,46,.7)';
  [[150, 600, 70, 22], [860, 590, 54, 18], [300, 640, 46, 14], [640, 636, 60, 16]].forEach(([x, y, rx, ry]) => {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
  });
  // a flag
  ctx.strokeStyle = 'rgba(230,230,240,.6)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(120, 520); ctx.lineTo(120, 430);
  ctx.stroke();
  ctx.fillStyle = '#e8b45a';
  ctx.beginPath();
  ctx.moveTo(120, 430); ctx.lineTo(178, 446); ctx.lineTo(120, 462);
  ctx.closePath();
  ctx.fill();
}

/* ---------- custom photo ---------- */

function drawCustom(ctx, img) {
  if (!img) {
    ctx.fillStyle = '#f7efe6';
    ctx.fillRect(0, 0, STAGE.w, STAGE.h);
    return;
  }
  const scale = Math.max(STAGE.w / img.width, STAGE.h / img.height);
  const w = img.width * scale, h = img.height * scale;
  ctx.drawImage(img, (STAGE.w - w) / 2, (STAGE.h - h) / 2, w, h);
  const veil = ctx.createLinearGradient(0, 0, 0, STAGE.h);
  veil.addColorStop(0, 'rgba(255,255,255,.12)');
  veil.addColorStop(1, 'rgba(255,246,236,.34)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, STAGE.w, STAGE.h);
}

export function drawScene(ctx, id, t, customImage) {
  switch (id) {
    case 'moonlight': return drawNightRoom(ctx, t);
    case 'classroom': return drawClassroom(ctx);
    case 'cartoon': return drawCartoon(ctx, t);
    case 'moon': return drawMoon(ctx, t);
    case 'custom': return drawCustom(ctx, customImage);
    default: return drawRoom(ctx, t);
  }
}
