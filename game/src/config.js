// Turnstone's tuning in one place: the isle's size, every block kind, the turn cycle, and the
// walker's body, speed and reach. Tiles are the unit of length, seconds the unit of time.
//
// The one idea the whole game is built on: the isle turns. Every TURN.period seconds gravity swings
// a quarter turn clockwise, so the floor you built on becomes a wall, tunnels fall open into shafts
// and every loose block (grit) pours the new way. The camera follows gravity, so the isle rolls and
// your feet always stay at the bottom of the screen.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is scaled to the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 30;
/** The isle floats in a fixed grid; everything outside it is void. */
export const WORLD = { width: 96, height: 72 };

export const AIR = 0;
export const MOSS = 1;
export const LOAM = 2;
export const BASALT = 3;
export const GRIT = 4;
export const SUNSTONE = 5;
export const ANCHOR = 6;

/**
 * Each block kind: what it is called, whether it stops the walker, whether it pours when nothing
 * holds it up along gravity, how long mining it takes, and the three tones its speckled face is
 * painted from. Sunstone is the one block that glows.
 */
export const BLOCKS = [
  { name: 'Air', solid: false, loose: false, hardness: 0, tones: null, glow: null },
  { name: 'Moss', solid: true, loose: false, hardness: 0.28, tones: ['#5f9450', '#4a7a3c', '#82b46a'], glow: null },
  { name: 'Loam', solid: true, loose: false, hardness: 0.34, tones: ['#8f5f3d', '#754b30', '#ad7a52'], glow: null },
  { name: 'Basalt', solid: true, loose: false, hardness: 0.62, tones: ['#646b82', '#525870', '#828a9f'], glow: null },
  { name: 'Grit', solid: true, loose: true, hardness: 0.18, tones: ['#d8c18b', '#c2aa75', '#edd9a8'], glow: null },
  { name: 'Sunstone', solid: true, loose: false, hardness: 0.9, tones: ['#ffcf6a', '#e89434', '#fff2c2'], glow: 'rgba(255, 196, 84, 0.55)' },
  { name: 'Anchor', solid: true, loose: false, hardness: 99, tones: ['#333243', '#262534', '#46445a'], glow: null },
];

/** The blocks carried to build with, in hotbar order (keys 1 to 3). */
export const HOTBAR = [LOAM, BASALT, GRIT];

/** The body: a box this wide across the walk axis and this tall along gravity, whatever gravity does. */
export const PLAYER = { walk: 0.78, tall: 1.8, speed: 5.4, jump: 10.6, gravity: 30, reach: 5.2 };

/** The turn cycle: a quarter turn this often, this long a warning, this long a roll. */
export const TURN = { period: 20, warn: 4.5, roll: 0.85 };

/** Gravity, one quarter turn at a time, clockwise. Index 0 is down, 1 right, 2 up, 3 left. */
export const DIRS = [
  { x: 0, y: 1 },
  { x: 1, y: 0 },
  { x: 0, y: -1 },
  { x: -1, y: 0 },
];

/** How many sunstone the isle hides, and how many must be carried out to wake it. */
export const SHARDS = { hidden: 16, needed: 10 };
/** Hearts in a run: a pour or a fall out of the isle takes one. */
export const HEARTS = 3;
/** The block a sunstone becomes in the hotbar, once mined. */
export const BEST_KEY = 'turnstone-best';
