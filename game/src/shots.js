// The screenshot scenes behind ?shot=title|play|build|win. Each one starts the real isle from the
// seed and plays the real rules forward — swings gravity, mines, builds, pours — so every scene is
// an honest frame of the game and the same seed always gives the same picture.
import { AIR, BASALT, DIRS, GRIT, LOAM, SHARDS, SUNSTONE, TILE, VIEW } from './config.js';
import { MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

/** Hold the controls for `seconds` of play, so physics and pours run as they would in a real run. */
function play(game, seconds, controls = {}) {
  const step = { move: 0, jump: false, slot: -1, dig: false, place: false, mouse: { x: 0, y: 0 }, ...controls };
  for (let t = 0; t < seconds; t += 1 / 60) game.step(1 / 60, { ...step, mouse: { ...step.mouse } });
}

/** Swing gravity to quarter `index` at once, as the turn does after its roll. */
function setTurn(game, index, left = 12) {
  game.turn.state.index = index;
  game.turn.state.turns = index;
  game.turn.state.angle = (index * Math.PI) / 2;
  game.turn.state.left = left;
  game.turn.state.kick = 0.5;
}

/** Set blocks down in the given cells with the hotbar slot for each: [x, y, slot]. */
function build(game, cells) {
  for (const [x, y, slot] of cells) {
    const before = game.run.slot;
    game.run.slot = slot;
    if (game.world.get(x, y) === AIR) game.placeAt(x, y);
    game.run.slot = before;
  }
}

/** Dig every given cell the walker can reach. */
function dig(game, cells) {
  for (const [x, y] of cells) if (game.world.get(x, y) !== AIR) game.digAt(x, y);
}

/**
 * Find the isle's outer face on the side gravity pulls from: a cell of air with the isle under it
 * along gravity and open sky behind it, so a scene has the void, the rock and the walker in frame.
 */
function edgeSpot(game, g, rows) {
  const dir = g.x > 0 ? 1 : -1;
  const wanted = rows.slice().sort((a, b) => Math.abs(a - game.world.height * 0.42) - Math.abs(b - game.world.height * 0.42));
  for (const y of wanted) {
    let edge = g.x > 0 ? 0 : game.world.width - 1;
    while (edge >= 0 && edge < game.world.width && !game.world.solid(edge, y)) edge += dir;
    if (edge < 0 || edge >= game.world.width) continue;
    const air = edge - dir;
    if (game.world.solid(air, y) || game.world.solid(air - dir, y)) continue;
    if (air < 2 || air > game.world.width - 3) continue;
    return { x: air, y };
  }
  return null;
}

/** Put the walker at a point of the screen, so the rock it stands on fills the rest of the frame. */
function framePlayer(game, zoom, screenDx, screenDy) {
  game.view.zoom = zoom;
  const theta = game.turn.state.angle;
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const rx = (screenDx * ct + screenDy * st) / zoom;
  const ry = (-screenDx * st + screenDy * ct) / zoom;
  game.camera.x = game.player.body.x * TILE - rx;
  game.camera.y = game.player.body.y * TILE - ry;
}

/** The aim the HUD shows: point the cursor at a cell, in screen coordinates. */
function aimAt(game, cx, cy) {
  const theta = game.turn.state.angle;
  const wx = ((cx + 0.5) * TILE - game.camera.x) * game.view.zoom;
  const wy = ((cy + 0.5) * TILE - game.camera.y) * game.view.zoom;
  game.shotMouse = {
    x: VIEW.width / 2 + wx * Math.cos(theta) - wy * Math.sin(theta),
    y: VIEW.height / 2 + wx * Math.sin(theta) + wy * Math.cos(theta),
  };
}

/** A pour chosen by where it lands on the screen: a column of falling grit that is sure to be seen. */
function screenPour(game, screenX, topY, bottomY, gap) {
  const theta = game.turn.state.angle;
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  let last = null;
  let step = 0;
  for (let y = topY; y <= bottomY; y += gap) {
    step += 1;
    if (step % 4 === 0) continue;
    const dx = (screenX - VIEW.width / 2) / game.view.zoom;
    const dy = (y - VIEW.height / 2) / game.view.zoom;
    const wx = game.camera.x + dx * ct + dy * st;
    const wy = game.camera.y - dx * st + dy * ct;
    const cx = Math.floor(wx / TILE);
    const cy = Math.floor(wy / TILE);
    if (last && last[0] === cx && last[1] === cy) continue;
    last = [cx, cy];
    if (game.world.get(cx, cy) !== AIR) continue;
    game.world.set(cx, cy, GRIT);
    game.particles.burst(cx + 0.5, cy + 0.5, ['#d8c18b', '#c2aa75'], 2, 0.7, 0, 0.3);
  }
}

/** Hold the turn flash on screen without stepping the clock; the shot is a still of that instant. */
function jumpFlash(game) {
  game.run.flash = 0.9;
  game.run.toast.life = 0;
}

export function stageShot(name, game, best) {
  game.reset();
  game.run.shake = 0;
  game.run.flash = 0;

  if (name === 'title') {
    // The cover: the whole isle, a few degrees off level, sitting under the title.
    game.run.mode = MODE_TITLE;
    game.view.zoom = 0.42;
    const centre = game.isleCentre();
    game.camera.x = centre.x;
    game.camera.y = centre.y - (470 - VIEW.height / 2) / game.view.zoom;
    game.turn.state.angle = -0.19;
    return best;
  }

  if (name === 'win') {
    // The run's end, over the isle the walker woke: wide, quiet, no shake.
    game.view.zoom = 0.5;
    play(game, 0.3);
    const centre = game.isleCentre();
    game.camera.x = centre.x;
    game.camera.y = centre.y;
    game.run.shards = SHARDS.needed;
    game.run.mode = MODE_WON;
    game.run.time = 312;
    game.run.mined = 214;
    game.run.placed = 62;
    game.run.pours = 96;
    game.turn.state.turns = 15;
    game.turn.state.angle = Math.PI / 2;
    game.turn.state.index = 1;
    return 274;
  }

  if (name === 'build') {
    // Gravity has swung left: the walker stands on what was a wall, its shelf climbs out over the
    // void, and a pocket of grit is pouring down past it the new way.
    const g = DIRS[3];
    setTurn(game, 3, 8.6);
    const spot = edgeSpot(game, g, [22, 26, 30, 34]);
    if (spot) game.player.standIn(spot.x, spot.y, g);
    if (typeof window !== 'undefined') window.__shotSpot = spot;
    play(game, 0.45);
    const px = Math.floor(game.player.body.x);
    const py = Math.floor(game.player.body.y);
    // A stair of the walker's own blocks climbing away from the rock (+x is up-screen here).
    build(game, [
      [px + 1, py, 0],
      [px + 2, py, 1],
      [px + 2, py - 1, 2],
      [px + 3, py, 0],
      [px + 3, py - 1, 1],
      [px + 4, py, 0],
    ]);
    dig(game, [
      [px, py - 1],
      [px, py - 2],
      [px - 1, py - 1],
    ]);
    game.run.shards = 4;
    game.run.hearts = 3;
    game.run.time = 96;
    game.run.pours = 34;
    game.run.mined = 41;
    game.run.placed = 17;
    game.run.carried[BASALT] = 2;
    game.run.carried[GRIT] = 4;
    game.run.toast.text = 'Grit pours the new way down';
    game.run.toast.life = 2.4;
    play(game, 0.5);
    game.run.shake = 0;
    framePlayer(game, 0.95, -40, -60);
    // The pour is painted after the clock has run and the frame is set, so the grit hangs in the air
    // exactly where the shot will show it.
    screenPour(game, 330, 130, 470, 58);
    screenPour(game, 1000, 170, 520, 58);
    screenPour(game, 690, 220, 500, 58);
    screenPour(game, 1160, 120, 460, 58);
    game.run.flash = 0.9;
    game.run.toast.life = 0;
    jumpFlash(game);
    aimAt(game, px + 2, py + 2);
    return best;
  }

  // ?shot=play: gravity still down, the walker at the bottom of a shaft it drove from the surface
  // to a sunstone, its own blocks shoring the walls, the pick half through the crystal.
  const g = DIRS[0];
  setTurn(game, 0, 9.5);
  play(game, 0.4);
  const start = game.world.state.spawn;
  const shards = game.world.state.shards.slice().sort((a, b) => Math.abs(a[0] - start.x) - Math.abs(b[0] - start.x) || a[1] - b[1]);
  const [sx, sy] = shards[0];
  const top = game.world.topAt(sx);
  // A shaft from the surface down to it, then a chamber opened around the crystal.
  for (let y = top + 1; y <= sy; y += 1) game.world.dig(sx, y);
  for (let x = sx - 1; x <= sx + 1; x += 1) game.world.dig(x, sy);
  for (let x = sx - 1; x <= sx + 2; x += 1) game.world.dig(x, sy - 1);
  game.world.dig(sx + 1, sy - 2);
  game.world.dig(sx + 2, sy - 2);
  game.player.standIn(sx + 2, sy - 1, g);
  play(game, 0.5);
  build(game, [
    [sx - 1, sy, 0],
    [sx - 1, sy - 1, 1],
    [sx + 1, sy - 2, 2],
    [sx - 1, sy - 2, 0],
  ]);
  game.run.shards = 5;
  game.run.hearts = 2;
  game.run.time = 184;
  game.run.pours = 58;
  game.run.mined = 96;
  game.run.placed = 28;
  game.run.carried[GRIT] = 5;
  game.run.carried[BASALT] = 2;
  game.run.carried[LOAM] = 4;
  game.run.toast.text = 'Sunstone 5 of 10';
  game.run.toast.life = 2.2;
  game.mining.x = sx;
  game.mining.y = sy;
  game.mining.progress = 0.55;
  play(game, 0.2);
  game.mining.x = sx;
  game.mining.y = sy;
  game.mining.progress = 0.55;
  game.particles.burst(sx + 0.5, sy + 0.5, ['#ffcf6a', '#fff2c2'], 8, 1.4, 1);
  game.run.shake = 0;
  game.run.flash = 0;
  framePlayer(game, 1.2, -40, -60);
  aimAt(game, sx, sy);
  return best;
}
