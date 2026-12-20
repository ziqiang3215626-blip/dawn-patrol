// Screenshot staging: the autopilot flies the real course, so every shot is
// a genuine game state. Title over the opening tableau, mid-course with
// rings ahead, the victory panel, and a storm-beaten defeat.

import { startFlight, step, autopilotSteer } from './world.js';

function fly(state, seconds, steerFn) {
  const dt = 1 / 30;
  let t = 0;
  while (state.phase === 'flying' && t < seconds) {
    step(state, dt, steerFn(state));
    t += dt;
  }
  state.events = [];
}

export function stageShot(state, ui, shot) {
  if (shot === 'start') {
    startFlight(state);
    // Freeze on a clean opening tableau: rings strung ahead, nothing huge
    // in the foreground.
    let guard = 0;
    while (guard++ < 40) {
      fly(state, 0.25, autopilotSteer);
      const clear = state.entities.every((e) => e.z > 42);
      if (state.time > 0.8 && clear) break;
    }
    state.phase = 'title';
    ui.hint = 'Click TAKE OFF to begin the dawn patrol';
    return;
  }
  if (shot === 'play') {
    startFlight(state);
    // Fly until the course is under way and a ring hangs centred ahead with
    // the plane roughly level — the money shot.
    let guard = 0;
    while (state.phase === 'flying' && guard++ < 120) {
      fly(state, 0.2, autopilotSteer);
      const ahead = state.entities
        .filter((e) => e.kind === 'ring' && !e.resolved && e.z > 48 && e.z < 85)
        .sort((a, b) => a.z - b.z)[0];
      const near = state.entities.filter((e) => e.kind === 'ring' && e.z < 125).length;
      const foregroundClear = state.entities.every((e) => e.z > 40);
      if (state.rings >= 6 && ahead && near >= 3 && foregroundClear && Math.abs(state.plane.bank) < 0.3) break;
    }
    ui.hint = 'Steer with arrows / WASD or mouse · thread the golden rings';
    return;
  }
  if (shot === 'end') {
    for (let attempt = 0; attempt < 8; attempt++) {
      startFlight(state);
      fly(state, 240, autopilotSteer);
      if (state.phase === 'victory') break;
    }
    ui.hint = 'Course complete — fly again any time';
    return;
  }
  if (shot === 'lose') {
    // Steer straight at every storm cloud until the patrol is beaten.
    startFlight(state);
    fly(state, 240, (s) => {
      let cloud = null;
      for (const e of s.entities) {
        if (e.kind === 'cloud' && !e.resolved && e.z > 7) {
          if (!cloud || e.z < cloud.z) cloud = e;
        }
      }
      if (!cloud) return autopilotSteer(s);
      return {
        x: Math.max(-1, Math.min(1, (cloud.x - s.plane.x) / 10)),
        y: Math.max(-1, Math.min(1, (cloud.y - s.plane.y) / 8)),
      };
    });
    ui.hint = 'The storm wins this morning — try again';
    return;
  }
}
