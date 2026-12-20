// Dawn Patrol — a chase-view flight game. Thread golden rings over a dawn sea,
// dodge storm clouds, and finish the 25-ring course before your three hearts
// run out. Pseudo-3D: entities approach from the horizon and scale up.

export const FIELD = { w: 1280, h: 720 };
export const HORIZON_Y = 318;
export const FOCAL = 560;          // projection focal length (px · world-unit)
export const SPAWN_Z = 130;        // where entities appear
export const PASS_Z = 7;           // where entities cross the plane
export const COURSE_RINGS = 25;    // rings to thread for victory
export const START_HEARTS = 3;

export const BOUNDS = { x: 62, yMin: -26, yMax: 42 };
export const RING_RADIUS = 17;     // world units
export const PERFECT_RADIUS = 7;

export const PALETTE = {
  ink: '#263238',
  parchment: '#fff8e7',
  gold: '#e9b44c',
  goldDark: '#c98f2d',
  red: '#d62828',
  cream: '#fdf0d5',
  teal: '#2a9d8f',
  hudBg: 'rgba(24, 42, 58, 0.72)',
  hudLine: 'rgba(255, 209, 102, 0.85)',
};
