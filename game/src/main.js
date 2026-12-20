// Dawn Patrol — boot, game loop and steering. Arrow keys / WASD or the mouse
// steer the biplane; thread 25 golden rings, dodge the storm clouds.

import { FIELD } from './config.js';
import { createRandom } from './random.js';
import { newGame, startFlight, step } from './world.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { sfx } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const canvas = document.querySelector('#game');
canvas.width = FIELD.w;
canvas.height = FIELD.h;
const ctx = canvas.getContext('2d');

const state = newGame(createRandom(seed));
const ui = { ctx, floaters: [], hint: '' };
const keys = new Set();
let mouse = null;
let mouseSteerUntil = 0;

let best = 0;
try { best = Number(localStorage.getItem('dawn-patrol.best') || 0) || 0; } catch { /* private mode */ }

function saveBest() {
  if (state.score > best) {
    best = state.score;
    try { localStorage.setItem('dawn-patrol.best', String(best)); } catch { /* ignore */ }
  }
}

function drainEvents() {
  for (const e of state.events) {
    if (e.type === 'ring') {
      ui.floaters.push({ text: `+${e.points}`, x: 640, y: 300, color: '#fff3c4', age: 0 });
      sfx.ring();
    } else if (e.type === 'perfect') {
      ui.floaters.push({ text: `PERFECT +${e.points}`, x: 640, y: 280, color: '#ffd166', age: 0, big: true });
      sfx.perfect();
    } else if (e.type === 'star') {
      ui.floaters.push({ text: `★ +${e.points}`, x: 640, y: 330, color: '#ffe66d', age: 0 });
      sfx.star();
    } else if (e.type === 'miss') {
      ui.floaters.push({ text: 'missed', x: 640, y: 300, color: 'rgba(255,248,231,0.85)', age: 0 });
      sfx.miss();
    } else if (e.type === 'hit') {
      ui.floaters.push({ text: 'STORM HIT!', x: 640, y: 270, color: '#ff5964', age: 0, big: true });
      sfx.hit();
    } else if (e.type === 'end') {
      sfx.stopEngine();
      if (e.won) sfx.win(); else sfx.lose();
      saveBest();
    }
  }
  state.events = [];
}

function begin() {
  startFlight(state);
  ui.floaters = [];
  ui.hint = 'Steer with arrows / WASD or mouse · thread the golden rings · M mute';
  sfx.startEngine();
  drainEvents();
}

function steerVector(now) {
  let x = 0, y = 0;
  if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) x -= 1;
  if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) x += 1;
  if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) y += 1;
  if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) y -= 1;
  if (x === 0 && y === 0 && mouse && now < mouseSteerUntil) {
    // Mouse: steer toward the pointer relative to screen centre.
    x = Math.max(-1, Math.min(1, (mouse.x - FIELD.w / 2) / 260));
    y = Math.max(-1, Math.min(1, (FIELD.h / 2 - 40 - mouse.y) / 200));
    if (Math.abs(x) < 0.08) x = 0;
    if (Math.abs(y) < 0.08) y = 0;
  }
  return { x, y };
}

attachInput(canvas, FIELD, {
  onMove(p) {
    mouse = p;
    mouseSteerUntil = performance.now() + 4000;
  },
  onClick() {
    if (state.phase !== 'flying') begin();
  },
  onKey(key, down) {
    if (down) keys.add(key); else keys.delete(key);
    if (!down) return;
    if (key === 'm' || key === 'M') {
      ui.hint = sfx.toggleMute() ? 'Sound off' : 'Sound on';
      if (!sfx.muted && state.phase === 'flying') sfx.startEngine();
    } else if (key === 'r' || key === 'R') begin();
    else if ((key === 'Enter' || key === ' ') && state.phase !== 'flying') begin();
  },
});

if (shot) {
  stageShot(state, ui, shot);
  draw(state, ui, 1400);
  draw(state, ui, 1400);
  window.__shotReady = true;
} else {
  startFlight(state);
  state.phase = 'title';
  ui.hint = best > 0 ? `Best score so far: ${best}` : 'Click TAKE OFF to begin the dawn patrol';
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.phase === 'flying') {
      step(state, dt, steerVector(now));
      sfx.setEngine((state.speed - 15) / 12);
      drainEvents();
    } else if (state.phase === 'title') {
      // Gentle idle drift behind the title panel.
      state.distance += dt * 6;
      state.plane.bank = Math.sin(now / 900) * 0.05;
    }
    for (const f of ui.floaters) f.age += dt * 1000;
    ui.floaters = ui.floaters.filter((f) => f.age < 1150);
    draw(state, ui, now);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
