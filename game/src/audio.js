// Tiny WebAudio synth for Dawn Patrol: engine hum, ring chimes, storm hits.
// Lazily created on first user gesture; silently absent where unsupported.

let ctx = null;
let muted = false;
let engine = null;

function ensure() {
  if (ctx || muted) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  } catch { ctx = null; }
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  startEngine() {
    const ac = ensure();
    if (!ac || engine) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 82;
    g.gain.value = 0.018;
    osc.connect(g).connect(ac.destination);
    osc.start();
    engine = { osc, g };
  },
  setEngine(speedFrac) {
    if (engine) engine.osc.frequency.value = 76 + speedFrac * 46;
  },
  stopEngine() {
    if (engine) { try { engine.osc.stop(); } catch { /* already stopped */ } engine = null; }
  },
  ring() { tone(1047, 0.16, 'sine', 0.1); tone(1568, 0.2, 'sine', 0.08, 0.06); },
  perfect() { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.18, 'sine', 0.09, i * 0.06)); },
  star() { tone(1568, 0.12, 'triangle', 0.09, 0, 2093); },
  miss() { tone(330, 0.14, 'triangle', 0.05, 0, 262); },
  hit() { tone(110, 0.3, 'square', 0.12, 0, 55); tone(196, 0.22, 'sawtooth', 0.07, 0.02, 98); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.26, 'triangle', 0.11, i * 0.14)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, i * 0.16)); },
  toggleMute() {
    muted = !muted;
    if (muted) sfx.stopEngine();
    return muted;
  },
  get muted() { return muted; },
};
