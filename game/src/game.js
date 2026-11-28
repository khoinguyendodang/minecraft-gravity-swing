// The rules of a run: the isle, the walker, the turning clock, the blocks carried and the sunstone
// carried out. One step advances the turn, the pour, the walker, the dig or the block asked for, and
// the camera that keeps the walker's feet at the bottom of the screen whichever way gravity points.
import { AIR, BASALT, BLOCKS, DIRS, GRIT, HEARTS, HOTBAR, LOAM, SHARDS, SUNSTONE, TILE, VIEW } from './config.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createTurn } from './tilt.js';
import { createParticles } from './particles.js';
import { createRandom } from './random.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

const HURT_TIME = 1.15;
const PLAY_ZOOM = 1;
const TITLE_ZOOM = 0.56;

export function createGame(seed, audio) {
  const world = createWorld(createRandom(seed), seed);
  const player = createPlayer(world);
  const turn = createTurn();
  const particles = createParticles();
  const run = {
    mode: MODE_TITLE,
    time: 0,
    shards: 0,
    hearts: HEARTS,
    carried: { [LOAM]: 8, [BASALT]: 3, [GRIT]: 0 },
    slot: 0,
    mined: 0,
    placed: 0,
    pours: 0,
    toast: { text: '', life: 0 },
    flash: 0,
    shake: 0,
    best: 0,
  };
  const camera = { x: (world.width / 2) * TILE, y: (world.height / 2) * TILE };
  /** How far the view is pulled back; the title looks at the whole isle, a run works at close range. */
  const view = { zoom: PLAY_ZOOM };
  const mining = { x: -1, y: -1, progress: 0 };
  let seedCount = seed;

  function toast(text) {
    run.toast.text = text;
    run.toast.life = 2.6;
  }

  function reset(newSeed) {
    seedCount = newSeed ?? seedCount + 1;
    world.generate(createRandom(seedCount));
    turn.reset();
    particles.clear();
    Object.assign(run, {
      mode: MODE_PLAY,
      time: 0,
      shards: 0,
      hearts: HEARTS,
      carried: { [LOAM]: 8, [BASALT]: 3, [GRIT]: 0 },
      slot: 0,
      mined: 0,
      placed: 0,
      pours: 0,
      flash: 0,
      shake: 0,
    });
    player.respawn(DIRS[0]);
    toast('Dig out 10 sunstone · the isle turns every 20s');
    run.toast.life = 4;
    mining.x = -1;
    mining.progress = 0;
    view.zoom = PLAY_ZOOM;
    follow(1);
  }

  /** The isle's middle, in world pixels, for the title's look at the whole slab. */
  function isleCentre() {
    const { tops, floors } = world.state;
    let top = 0;
    let floor = 0;
    for (let x = 0; x < world.width; x += 1) {
      top += tops[x];
      floor += floors[x];
    }
    return { x: (world.width / 2) * TILE, y: (((top + floor) / 2 / world.width) + 0.5) * TILE };
  }

  /** Keep the camera on the walker's middle, in world pixels, without wandering past the isle's edge. */
  function follow(rate) {
    const tx = player.body.x * TILE;
    const ty = player.body.y * TILE;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    const margin = 220;
    camera.x = Math.max(margin, Math.min(world.width * TILE - margin, camera.x));
    camera.y = Math.max(margin, Math.min(world.height * TILE - margin, camera.y));
  }

  /** The world point under a point of the screen, undoing the camera's roll. */
  function worldAt(px, py) {
    const dx = px - VIEW.width / 2;
    const dy = py - VIEW.height / 2;
    const a = -turn.state.angle;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    return {
      x: camera.x + (dx * ca - dy * sa) / view.zoom,
      y: camera.y + (dx * sa + dy * ca) / view.zoom,
    };
  }

  function cellAt(px, py) {
    const p = worldAt(px, py);
    return { x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) };
  }

  function damage(amount, text) {
    if (player.body.hurt > 0) return false;
    run.hearts -= amount;
    player.body.hurt = HURT_TIME;
    run.shake = 1;
    audio.hurt();
    toast(text);
    if (run.hearts <= 0) {
      run.mode = MODE_LOST;
      run.hearts = 0;
      audio.lose();
    }
    return true;
  }

  /** Mine the cell, if it is in reach and the walker is not standing in it. */
  function digAt(cx, cy) {
    const id = world.get(cx, cy);
    if (id === AIR || !player.reaches(cx, cy) || !world.dig(cx, cy)) return AIR;
    run.mined += 1;
    const tones = BLOCKS[id].tones;
    particles.burst(cx + 0.5, cy + 0.5, tones, 10);
    if (id === SUNSTONE) {
      run.shards += 1;
      audio.shard();
      if (run.shards >= SHARDS.needed) {
        run.mode = MODE_WON;
        audio.win();
        toast('The isle wakes');
      } else {
        toast(`Sunstone ${run.shards} of ${SHARDS.needed}`);
      }
    } else {
      audio.breakBlock(BLOCKS[id].hardness);
      if (id in run.carried) run.carried[id] += 1;
    }
    return id;
  }

  /** Set the block chosen in the hotbar down in an empty cell in reach. */
  function placeAt(cx, cy) {
    const id = HOTBAR[run.slot];
    if (run.carried[id] <= 0) return false;
    if (!player.reaches(cx, cy) || player.overlaps(cx, cy, turn.gravity())) return false;
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    audio.place();
    particles.burst(cx + 0.5, cy + 0.5, BLOCKS[id].tones, 5, 1.4, 1.2, 0.6);
    return true;
  }

  /** Hold the mouse on one cell to wear it down; hard blocks take longer. */
  function mine(dt, cell) {
    if (!cell || !player.reaches(cell.x, cell.y)) {
      mining.x = -1;
      mining.progress = 0;
      return;
    }
    const id = world.get(cell.x, cell.y);
    if (id === AIR) {
      mining.x = -1;
      mining.progress = 0;
      return;
    }
    if (cell.x !== mining.x || cell.y !== mining.y) {
      mining.x = cell.x;
      mining.y = cell.y;
      mining.progress = 0;
    }
    mining.progress += dt / BLOCKS[id].hardness;
    if (Math.random() < dt * 14) {
      particles.burst(cell.x + 0.5, cell.y + 0.5, BLOCKS[id].tones, 1, 1.4, 0.8);
      audio.tick(BLOCKS[id].hardness);
    }
    if (mining.progress >= 1) {
      digAt(cell.x, cell.y);
      mining.progress = 0;
      mining.x = -1;
    }
  }

  /** One step of the run. */
  function step(dt, controls) {
    const g = turn.gravity();
    run.flash = Math.max(0, run.flash - dt * 2);
    run.shake = Math.max(0, run.shake - dt * 1.8);
    run.toast.life = Math.max(0, run.toast.life - dt);

    if (run.mode === MODE_TITLE) {
      // The title looks at the whole isle and lets it drift a few degrees, so the twist reads at a glance.
      turn.state.angle += dt * 0.16;
      view.zoom += (TITLE_ZOOM - view.zoom) * Math.min(1, dt * 2.2);
      const centre = isleCentre();
      camera.x += (centre.x - camera.x) * Math.min(1, dt * 2.2);
      camera.y += (centre.y - camera.y) * Math.min(1, dt * 2.2);
      particles.update(dt, DIRS[0], world);
      return;
    }
    if (run.mode !== MODE_PLAY) {
      particles.update(dt, g, world);
      return;
    }

    run.time += dt;
    if (turn.step(dt)) {
      run.flash = 1;
      run.shake = 1;
      audio.turn();
      toast('Gravity turns');
      for (let i = 0; i < 26; i += 1) {
        const x = player.body.x + (Math.random() - 0.5) * 18;
        const y = player.body.y + (Math.random() - 0.5) * 14;
        if (world.get(Math.floor(x), Math.floor(y)) !== AIR) particles.burst(x, y, ['#8f93a8', '#6c7085'], 1, 1.6, 0.4, 0.7);
      }
    }

    const poured = world.settle(turn.state.index, dt);
    if (poured > 0) {
      run.pours += poured;
      run.pourSound = (run.pourSound ?? 0) + dt;
      if (run.pourSound > 0.5) {
        run.pourSound = 0;
        audio.pour();
      }
    }

    if (controls.slot >= 0 && controls.slot < HOTBAR.length) run.slot = controls.slot;
    const result = player.update(dt, g, controls.move, controls.jump);
    if (result === 'poured') {
      if (!player.unstick(g)) player.respawn(g);
      damage(1, 'Buried by grit');
    }
    if (player.inVoid()) {
      player.respawn(g);
      damage(1, 'Fell out of the isle');
    }

    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.dig) mine(dt, cell);
    else {
      mining.x = -1;
      mining.progress = 0;
    }
    if (controls.place) {
      if (world.get(cell.x, cell.y) === AIR) placeAt(cell.x, cell.y);
      else {
        // Aimed at a block: set the new one on the face the walker can see (the open neighbour nearest the walker).
        const near = [
          [cell.x, cell.y - 1],
          [cell.x, cell.y + 1],
          [cell.x - 1, cell.y],
          [cell.x + 1, cell.y],
        ]
          .filter(([x, y]) => world.get(x, y) === AIR)
          .sort((a, b) => Math.hypot(a[0] + 0.5 - player.body.x, a[1] + 0.5 - player.body.y) - Math.hypot(b[0] + 0.5 - player.body.x, b[1] + 0.5 - player.body.y));
        if (near.length > 0) placeAt(near[0][0], near[0][1]);
      }
    }

    particles.update(dt, g, world);
    follow(0.16);
  }

  return {
    world,
    player,
    turn,
    particles,
    run,
    camera,
    view,
    mining,
    isleCentre,
    seed: () => seedCount,
    reset,
    step,
    follow,
    worldAt,
    cellAt,
    digAt,
    placeAt,
    damage,
    toast,
    gravity: () => turn.gravity(),
    blockName: (id) => BLOCKS[id]?.name ?? 'Air',
  };
}
