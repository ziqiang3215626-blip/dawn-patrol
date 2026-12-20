// Rendering for Dawn Patrol: a dawn sky over a sparkling sea, island
// silhouettes on the horizon, golden rings rushing toward the camera, and a
// big red biplane in chase view with lit instruments. Pure 2D canvas.

import { FIELD, HORIZON_Y, FOCAL, PALETTE, COURSE_RINGS, RING_RADIUS } from './config.js';
import { altitude, airspeed } from './world.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function project(state, e) {
  const scale = FOCAL / e.z;
  return {
    x: FIELD.w / 2 + (e.x - state.plane.x) * scale,
    y: HORIZON_Y - (e.y - state.plane.y) * scale,
    scale,
  };
}

// Deterministic pseudo-random from an integer seed (for scenery placement).
function hash(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  return ((x >>> 0) % 10000) / 10000;
}

function drawSky(ctx, state, t) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 40);
  g.addColorStop(0, '#3a6ea5');
  g.addColorStop(0.45, '#7fb2d9');
  g.addColorStop(0.78, '#f6c177');
  g.addColorStop(1, '#f9dc9a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.w, HORIZON_Y + 2);

  // sun with glow, low over the sea
  const sunX = 980 - state.plane.x * 1.6, sunY = HORIZON_Y - 66;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  glow.addColorStop(0.25, 'rgba(255, 205, 110, 0.55)');
  glow.addColorStop(1, 'rgba(255, 205, 110, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  circle(ctx, sunX, sunY, 46, '#fff3c4');
  circle(ctx, sunX, sunY, 38, '#ffe89a');

  // distant island silhouettes, two parallax layers
  for (const [par, baseY, color, seedBase] of [
    [0.7, HORIZON_Y, 'rgba(90, 120, 160, 0.55)', 100],
    [1.6, HORIZON_Y + 4, 'rgba(46, 84, 110, 0.8)', 300],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= FIELD.w; x += 32) {
      const worldX = x + state.plane.x * par * 4 + state.distance * par * 0.6;
      const n = hash(Math.floor(worldX / 180) + seedBase);
      const n2 = hash(Math.floor(worldX / 180) + seedBase + 1);
      const frac = (worldX % 180) / 180;
      const hgt = (n * (1 - frac) + n2 * frac) * 64;
      ctx.lineTo(x, baseY - Math.max(0, hgt - 14));
    }
    ctx.lineTo(FIELD.w, baseY);
    ctx.closePath();
    ctx.fill();
  }

  // ambient white clouds drifting past
  for (let i = 0; i < 14; i++) {
    const speed = 6 + hash(i + 50) * 10;
    const cx = ((hash(i) * 1600 - state.distance * speed - state.plane.x * 3) % 1600 + 1600) % 1600 - 160;
    const cy = 40 + hash(i + 20) * 190;
    const s = 0.6 + hash(i + 30) * 1.1;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [dx, dy, r] of [[0, 0, 34], [-30, 8, 24], [30, 8, 26], [0, -14, 26]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, r * s, r * 0.55 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSea(ctx, state) {
  const g = ctx.createLinearGradient(0, HORIZON_Y, 0, FIELD.h);
  g.addColorStop(0, '#f2c879');
  g.addColorStop(0.18, '#5e9db8');
  g.addColorStop(1, '#1d5c7a');
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON_Y, FIELD.w, FIELD.h - HORIZON_Y);

  // sun glitter path
  const sunX = 980 - state.plane.x * 1.6;
  for (let i = 0; i < 46; i++) {
    const row = i / 46;
    const y = HORIZON_Y + 6 + row * row * (FIELD.h - HORIZON_Y - 10);
    const w = 24 + row * 190;
    const jitter = (hash(i * 7 + Math.floor(state.distance * 2)) - 0.5) * 110 * row;
    ctx.fillStyle = `rgba(255, 226, 150, ${0.42 - row * 0.26})`;
    ctx.fillRect(sunX - w / 2 + jitter, y, w * (0.3 + hash(i + 3) * 0.55), 2.5 + row * 3);
  }

  // converging speed lines on the water
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 2;
  for (let i = -8; i <= 8; i++) {
    const topX = FIELD.w / 2 + i * 46 - state.plane.x * 2;
    const botX = FIELD.w / 2 + i * 190 - state.plane.x * 9;
    ctx.beginPath();
    ctx.moveTo(topX, HORIZON_Y + 4);
    ctx.lineTo(botX, FIELD.h);
    ctx.stroke();
  }
  // horizontal wave bands rushing toward the camera
  for (let i = 0; i < 9; i++) {
    const phase = ((state.distance * 0.55 + i / 9) % 1);
    const y = HORIZON_Y + phase * phase * (FIELD.h - HORIZON_Y);
    ctx.strokeStyle = `rgba(255,255,255,${0.05 + phase * 0.13})`;
    ctx.lineWidth = 1 + phase * 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(FIELD.w, y);
    ctx.stroke();
  }
}

function drawRing(ctx, x, y, r, spin, resolved) {
  ctx.save();
  ctx.shadowColor = 'rgba(255, 190, 60, 0.9)';
  ctx.shadowBlur = Math.min(30, r * 0.35);
  ctx.strokeStyle = resolved ? 'rgba(233,180,76,0.35)' : '#f4b942';
  ctx.lineWidth = Math.max(3, r * 0.13);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = resolved ? 'rgba(255,243,196,0.3)' : '#fff3c4';
  ctx.lineWidth = Math.max(1.5, r * 0.045);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.9, 0, Math.PI * 2);
  ctx.stroke();
  // sparkles travelling around the ring
  if (!resolved && r > 26) {
    for (let i = 0; i < 4; i++) {
      const a = spin + i * Math.PI / 2;
      circle(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, Math.max(2, r * 0.05), '#fff8e7');
    }
  }
  ctx.restore();
}

function drawStormCloud(ctx, x, y, r, spin) {
  ctx.save();
  const puffs = [[0, 0, 1], [-0.62, 0.16, 0.72], [0.62, 0.16, 0.75], [-0.3, -0.34, 0.66], [0.34, -0.3, 0.7], [0, 0.3, 0.8]];
  for (const [dx, dy, s] of puffs) {
    ctx.fillStyle = '#4a5568';
    ctx.beginPath();
    ctx.ellipse(x + dx * r, y + dy * r * 0.8, r * s, r * s * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [dx, dy, s] of puffs.slice(3)) {
    ctx.fillStyle = '#5d6b82';
    ctx.beginPath();
    ctx.ellipse(x + dx * r, y + dy * r * 0.8 - r * 0.08, r * s * 0.8, r * s * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // lightning flicker
  if (Math.sin(spin * 7) > 0.55 && r > 30) {
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    const bx = x, by = y + r * 0.55, s = r / 60;
    ctx.moveTo(bx + 6 * s, by);
    ctx.lineTo(bx - 8 * s, by + 26 * s);
    ctx.lineTo(bx + 1 * s, by + 26 * s);
    ctx.lineTo(bx - 6 * s, by + 48 * s);
    ctx.lineTo(bx + 12 * s, by + 20 * s);
    ctx.lineTo(bx + 3 * s, by + 20 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawStar(ctx, x, y, r, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(spin) * 0.35);
  ctx.shadowColor = 'rgba(255, 214, 90, 0.95)';
  ctx.shadowBlur = Math.min(24, r * 0.8);
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The biplane, rear three-quarter chase view, banking with the steering.
function drawPlane(ctx, state, t) {
  const p = state.plane;
  const bobY = Math.sin(t / 340) * 5;
  const cx = FIELD.w / 2 + p.vx * 0.7;
  const cy = 500 - p.vy * 0.6 + bobY;
  const blink = state.invuln > 0 && Math.floor(t / 110) % 2 === 0;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.bank);
  if (blink) ctx.globalAlpha = 0.45;

  // tail fin + horizontal stabiliser (nearest the camera)
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(-8, 34); ctx.lineTo(0, -34); ctx.lineTo(10, 34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fdf0d5';
  ctx.beginPath();
  ctx.moveTo(-72, 52); ctx.lineTo(72, 52); ctx.lineTo(58, 68); ctx.lineTo(-58, 68); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d62828';
  ctx.fillRect(-72, 52, 144, 6);

  // lower wing
  ctx.fillStyle = '#e9d8a6';
  ctx.beginPath();
  ctx.moveTo(-196, 34); ctx.lineTo(196, 34); ctx.lineTo(178, 58); ctx.lineTo(-178, 58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d62828';
  ctx.fillRect(-196, 34, 392, 7);
  // roundels on lower wing
  for (const d of [-1, 1]) {
    circle(ctx, d * 148, 47, 11, '#2a6f97');
    circle(ctx, d * 148, 47, 6.5, '#fdf0d5');
    circle(ctx, d * 148, 47, 3, '#d62828');
  }

  // fuselage
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#a4161a');
  body.addColorStop(0.5, '#e5383b');
  body.addColorStop(1, '#a4161a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-30, 58);
  ctx.quadraticCurveTo(-36, -30, -16, -66);
  ctx.quadraticCurveTo(0, -78, 16, -66);
  ctx.quadraticCurveTo(36, -30, 30, 58);
  ctx.quadraticCurveTo(0, 72, -30, 58);
  ctx.closePath();
  ctx.fill();
  // cream stripe
  ctx.fillStyle = '#fdf0d5';
  ctx.fillRect(-31, 30, 62, 10);

  // cockpit + pilot
  ctx.fillStyle = '#5e503f';
  ctx.beginPath();
  ctx.ellipse(0, -34, 19, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, 0, -44, 13, '#f2c094');            // head
  ctx.fillStyle = '#7f4f24';                      // leather cap
  ctx.beginPath();
  ctx.arc(0, -47, 13.5, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();
  ctx.fillRect(-13.5, -49, 27, 5);
  // scarf fluttering behind
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, -34);
  ctx.quadraticCurveTo(26 + Math.sin(t / 90) * 6, -18, 20 + Math.sin(t / 70 + 1) * 9, 6);
  ctx.stroke();

  // upper wing on struts
  ctx.strokeStyle = '#7f4f24';
  ctx.lineWidth = 5;
  for (const d of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(d * 26, -6); ctx.lineTo(d * 62, -64); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(d * 26, 22); ctx.lineTo(d * 96, -60); ctx.stroke();
  }
  ctx.fillStyle = '#fdf0d5';
  ctx.beginPath();
  ctx.moveTo(-218, -84); ctx.lineTo(218, -84); ctx.lineTo(200, -58); ctx.lineTo(-200, -58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d62828';
  ctx.fillRect(-218, -84, 436, 8);
  for (const d of [-1, 1]) {
    circle(ctx, d * 168, -71, 10, '#2a6f97');
    circle(ctx, d * 168, -71, 6, '#fdf0d5');
    circle(ctx, d * 168, -71, 2.8, '#d62828');
  }

  // propeller blur at the nose (far side, peeking above the fuselage)
  ctx.save();
  ctx.translate(0, -74);
  ctx.fillStyle = 'rgba(70, 50, 30, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 58, 15, Math.sin(t / 16) * 0.5, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, 0, 0, 8, '#5e503f');
  ctx.restore();

  ctx.restore();
}

function drawDial(ctx, x, y, r, label, frac, valueText) {
  ctx.save();
  circle(ctx, x, y, r, 'rgba(24,42,58,0.82)');
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
    ctx.strokeStyle = 'rgba(255,248,231,0.8)';
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(na) * (r - 14), y + Math.sin(na) * (r - 14));
  ctx.stroke();
  circle(ctx, x, y, 5, '#ffd166');
  text(ctx, label, x, y + r - 16, 11, 'rgba(255,248,231,0.9)', 'center');
  text(ctx, valueText, x, y + 16, 14, '#fff', 'center');
  ctx.restore();
}

function drawHud(ctx, state, ui) {
  // top instrument bar
  ctx.fillStyle = PALETTE.hudBg;
  rr(ctx, 18, 14, FIELD.w - 36, 58, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 2;
  rr(ctx, 18, 14, FIELD.w - 36, 58, 14); ctx.stroke();

  const items = [
    ['ALTITUDE', `${altitude(state)} m`],
    ['SPEED', `${airspeed(state)} km/h`],
    ['HEADING', `${String(Math.round(state.heading)).padStart(3, '0')}°`],
    ['RINGS', `${state.rings} / ${COURSE_RINGS}`],
    ['SCORE', String(state.score)],
  ];
  items.forEach(([label, value], i) => {
    const x = 120 + i * 205;
    text(ctx, label, x, 32, 12, 'rgba(255,209,102,0.95)', 'center');
    text(ctx, value, x, 55, 22, '#fff', 'center');
  });
  // hearts
  for (let i = 0; i < 3; i++) {
    text(ctx, i < state.hearts ? '♥' : '♡', 1120 + i * 42, 44, 30,
      i < state.hearts ? '#ff5964' : 'rgba(255,255,255,0.4)', 'center');
  }

  // compass strip under the bar
  const cx = FIELD.w / 2;
  ctx.fillStyle = 'rgba(24,42,58,0.55)';
  rr(ctx, cx - 190, 80, 380, 30, 10); ctx.fill();
  for (let d = -60; d <= 60; d += 15) {
    const heading = ((Math.round(state.heading / 15) * 15 + d) % 360 + 360) % 360;
    const x = cx + (d - (state.heading % 15)) * 3.1;
    if (heading % 30 !== 0) {
      ctx.fillStyle = 'rgba(255,248,231,0.5)';
      ctx.fillRect(x - 1, 90, 2, 10);
      continue;
    }
    const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[heading] || String(heading / 10);
    text(ctx, label, x, 96, heading % 90 === 0 ? 15 : 11,
      heading % 90 === 0 ? '#ffd166' : 'rgba(255,248,231,0.75)', 'center');
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(cx - 7, 80); ctx.lineTo(cx + 7, 80); ctx.lineTo(cx, 90); ctx.closePath(); ctx.fill();

  // instrument dials
  drawDial(ctx, 92, 624, 62, 'ALT m', altitude(state) / 2200, String(altitude(state)));
  drawDial(ctx, FIELD.w - 92, 624, 62, 'km/h', airspeed(state) / 340, String(airspeed(state)));

  // floaters
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1150);
    text(ctx, f.text, f.x, f.y - f.age / 20, f.big ? 34 : 24, f.color, 'center');
    ctx.globalAlpha = 1;
  }

  text(ctx, ui.hint, FIELD.w / 2, 700, 14, 'rgba(255,248,231,0.92)', 'center', 'normal');
}

function panel(ctx, w, h) {
  ctx.fillStyle = 'rgba(24,42,58,0.42)';
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  const x = (FIELD.w - w) / 2, y = (FIELD.h - h) / 2;
  ctx.fillStyle = PALETTE.parchment;
  rr(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 5;
  rr(ctx, x, y, w, h, 22); ctx.stroke();
  return { x, y };
}

function drawTitle(ctx, state, t) {
  const { y } = panel(ctx, 780, 430);
  text(ctx, '✈ DAWN PATROL ✈', 640, y + 72, 56, PALETTE.ink, 'center');
  text(ctx, 'Thread 25 golden rings over the dawn sea', 640, y + 122, 21, '#7f6a55', 'center', 'normal');
  drawRing(ctx, 640, y + 216, 56, t / 300, false);
  text(ctx, 'Steer with arrow keys / WASD or the mouse. Dodge the storm clouds —', 640, y + 306, 17, PALETTE.ink, 'center', 'normal');
  text(ctx, 'three hits end the patrol. Dead-centre rings score double.', 640, y + 332, 17, PALETTE.ink, 'center', 'normal');
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, 640 - 140, y + 356, 280, 54, 14); ctx.fill();
  text(ctx, '▶  TAKE OFF', 640, y + 384, 22, '#5e503f', 'center');
}

function drawEndPanel(ctx, state, t) {
  const won = state.phase === 'victory';
  const { y } = panel(ctx, 660, 440);
  text(ctx, won ? '★ COURSE COMPLETE ★' : 'PATROL LOST', 640, y + 66, 40,
    won ? PALETTE.goldDark : '#c1121f', 'center');
  text(ctx, state.message, 640, y + 110, 18, PALETTE.ink, 'center', 'normal');
  drawRing(ctx, 640, y + 182, 44, t / 300, false);
  const rows = [
    ['Rings threaded', `${state.rings} / ${COURSE_RINGS}`],
    ['Perfect centres', state.perfect],
    ['Stars gathered', state.stars],
    ['Hearts left', Math.max(0, state.hearts)],
    ['Final score', state.score],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, 640 - 160, y + 256 + i * 27, 16, '#5e503f', 'left', 'normal');
    text(ctx, String(value), 640 + 160, y + 256 + i * 27, 16, PALETTE.ink, 'right');
  });
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, 640 - 140, y + 392, 280, 40, 12); ctx.fill();
  text(ctx, won ? '▶  FLY AGAIN' : '↻  TRY AGAIN', 640, y + 413, 18, '#5e503f', 'center');
}

export function draw(state, ui, t) {
  const ctx = ui.ctx;
  drawSky(ctx, state, t);
  drawSea(ctx, state);

  // entities far to near
  const sorted = state.entities.slice().sort((a, b) => b.z - a.z);
  for (const e of sorted) {
    if (e.z < 15) continue; // already past the camera
    const pr = project(state, e);
    if (pr.x < -320 || pr.x > FIELD.w + 320 || pr.y < -320 || pr.y > FIELD.h + 320) continue;
    if (e.kind === 'ring') {
      drawRing(ctx, pr.x, pr.y, RING_RADIUS * pr.scale * 0.78, e.spin, e.resolved);
    } else if (e.kind === 'cloud') {
      drawStormCloud(ctx, pr.x, pr.y, e.r * pr.scale, e.spin);
    } else {
      drawStar(ctx, pr.x, pr.y, 8.5 * pr.scale, e.spin);
    }
  }

  drawPlane(ctx, state, t);
  drawHud(ctx, state, ui);
  if (state.phase === 'title') drawTitle(ctx, state, t);
  if (state.phase === 'victory' || state.phase === 'defeat') drawEndPanel(ctx, state, t);
}
