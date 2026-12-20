// Pure simulation for Dawn Patrol: plane steering, approaching rings, storm
// clouds and stars, scoring and hearts. No rendering; events feed the HUD
// floaters and sounds.

import { BOUNDS, SPAWN_Z, PASS_Z, COURSE_RINGS, START_HEARTS, RING_RADIUS, PERFECT_RADIUS } from './config.js';

export function newGame(rng) {
  return {
    rng,
    phase: 'title',        // title | flying | victory | defeat
    time: 0,
    distance: 0,
    plane: { x: 0, y: 8, vx: 0, vy: 0, bank: 0 },
    entities: [],          // {kind:'ring'|'cloud'|'star', x, y, z, resolved, spin}
    spawnTimer: 0.6,
    ringTimer: 0.2,
    speed: 17,             // world units per second toward the plane
    score: 0,
    rings: 0,
    perfect: 0,
    stars: 0,
    hearts: START_HEARTS,
    invuln: 0,
    heading: 90,           // degrees, drifts with steering
    events: [],
    message: '',
  };
}

export function startFlight(state) {
  const rng = state.rng;
  Object.assign(state, newGame(rng));
  state.phase = 'flying';
  // Opening tableau: a few rings already strung ahead.
  for (let i = 0; i < 5; i++) spawnRing(state, 34 + i * 22);
  spawnCloud(state, 70);
  spawnStar(state, 52);
}

function rand(state, lo, hi) { return lo + state.rng() * (hi - lo); }

function spawnRing(state, z = SPAWN_Z) {
  state.entities.push({
    kind: 'ring',
    x: rand(state, -BOUNDS.x + 14, BOUNDS.x - 14),
    y: rand(state, BOUNDS.yMin + 10, BOUNDS.yMax - 8),
    z, resolved: false, spin: state.rng() * Math.PI * 2,
  });
}

function spawnCloud(state, z = SPAWN_Z) {
  state.entities.push({
    kind: 'cloud',
    x: rand(state, -BOUNDS.x, BOUNDS.x),
    y: rand(state, BOUNDS.yMin + 6, BOUNDS.yMax - 4),
    z, resolved: false, spin: state.rng() * Math.PI * 2,
    r: rand(state, 13, 19),
  });
}

function spawnStar(state, z = SPAWN_Z) {
  state.entities.push({
    kind: 'star',
    x: rand(state, -BOUNDS.x + 10, BOUNDS.x - 10),
    y: rand(state, BOUNDS.yMin + 8, BOUNDS.yMax - 6),
    z, resolved: false, spin: state.rng() * Math.PI * 2,
  });
}

// steer: {x: -1..1, y: -1..1} desired direction (keyboard or autopilot)
export function step(state, dt, steer) {
  if (state.phase !== 'flying') return;
  state.time += dt;
  state.speed = Math.min(30, 17 + state.time * 0.18);
  state.distance += state.speed * dt;
  state.invuln = Math.max(0, state.invuln - dt);

  const p = state.plane;
  const ACCEL = 130, DAMP = 3.2;
  p.vx += steer.x * ACCEL * dt;
  p.vy += steer.y * ACCEL * dt;
  p.vx -= p.vx * DAMP * dt;
  p.vy -= p.vy * DAMP * dt;
  p.x = Math.max(-BOUNDS.x, Math.min(BOUNDS.x, p.x + p.vx * dt));
  p.y = Math.max(BOUNDS.yMin, Math.min(BOUNDS.yMax, p.y + p.vy * dt));
  p.bank += ((Math.max(-0.42, Math.min(0.42, -p.vx * 0.010))) - p.bank) * Math.min(1, dt * 6);
  state.heading = (state.heading + p.vx * dt * 0.55 + 360) % 360;

  // Spawning: rings on a steady cadence, clouds and stars sprinkled in.
  state.ringTimer -= dt;
  if (state.ringTimer <= 0) {
    spawnRing(state);
    state.ringTimer = Math.max(1.15, 2.0 - state.time * 0.008);
  }
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    if (state.rng() < 0.62) spawnCloud(state); else spawnStar(state);
    state.spawnTimer = rand(state, 0.9, 1.7);
  }

  for (const e of state.entities) {
    e.z -= state.speed * dt;
    e.spin += dt * 1.6;
    if (!e.resolved && e.z <= PASS_Z) {
      e.resolved = true;
      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.hypot(dx, dy);
      if (e.kind === 'ring') {
        if (dist <= RING_RADIUS) {
          const perfect = dist <= PERFECT_RADIUS;
          state.rings += 1;
          if (perfect) state.perfect += 1;
          const pts = perfect ? 250 : 100;
          state.score += pts;
          state.events.push({ type: perfect ? 'perfect' : 'ring', points: pts });
          if (state.rings >= COURSE_RINGS) {
            state.phase = 'victory';
            state.message = 'Course complete — dawn patrol returns home!';
            state.events.push({ type: 'end', won: true });
          }
        } else {
          state.events.push({ type: 'miss' });
        }
      } else if (e.kind === 'cloud') {
        if (dist <= e.r && state.invuln <= 0) {
          state.hearts -= 1;
          state.invuln = 1.6;
          state.events.push({ type: 'hit', hearts: state.hearts });
          if (state.hearts <= 0) {
            state.phase = 'defeat';
            state.message = 'The storm wins this morning.';
            state.events.push({ type: 'end', won: false });
          }
        }
      } else if (e.kind === 'star') {
        if (dist <= 13) {
          state.stars += 1;
          state.score += 50;
          state.events.push({ type: 'star', points: 50 });
        }
      }
    }
  }
  state.entities = state.entities.filter((e) => e.z > 2.5);
}

export function altitude(state) {
  return Math.round(420 + (state.plane.y - BOUNDS.yMin) * 22);
}

export function airspeed(state) {
  return Math.round(state.speed * 11.5);
}

// Autopilot: steer toward the nearest unresolved ring, sidestep clouds that
// are close and on a collision line. Used by screenshot staging.
export function autopilotSteer(state) {
  const p = state.plane;
  let target = null;
  for (const e of state.entities) {
    if (e.kind === 'ring' && !e.resolved && e.z > PASS_Z) {
      if (!target || e.z < target.z) target = e;
    }
  }
  let sx = 0, sy = 0;
  if (target) {
    sx = Math.max(-1, Math.min(1, (target.x - p.x) / 16));
    sy = Math.max(-1, Math.min(1, (target.y - p.y) / 12));
  }
  for (const e of state.entities) {
    if (e.kind === 'cloud' && !e.resolved && e.z > PASS_Z && e.z < 42) {
      const dx = p.x - e.x, dy = p.y - e.y;
      if (Math.hypot(dx, dy) < e.r + 12) {
        sx += dx >= 0 ? 0.9 : -0.9;
        sy += dy >= 0 ? 0.6 : -0.6;
      }
    }
  }
  return {
    x: Math.max(-1, Math.min(1, sx)),
    y: Math.max(-1, Math.min(1, sy)),
  };
}
