// The isle: a floating slab of blocks generated from a seed, with caves, grit pockets and sunstone,
// plus the rules for reading, mining and placing cells, and for the twist's pours: every loose block
// falls one tile along gravity whenever nothing holds it up.
import { AIR, ANCHOR, BASALT, BLOCKS, DIRS, GRIT, LOAM, MOSS, SHARDS, SUNSTONE, WORLD } from './config.js';
import { noise1 } from './random.js';

/** How often, in seconds, a loose block with nothing under it (along gravity) drops one tile. */
export const FALL_EVERY = 0.11;

export function createWorld(random) {
  /** The generator the isle is laid down from; a restart swaps in a new one. */
  let source = random;
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const state = {
    shards: [],
    spawn: { x: w >> 1, y: 0 },
    remaining: 0,
    tops: new Int16Array(w),
    floors: new Int16Array(w),
    fallClock: 0,
  };
  const orders = DIRS.map((dir) => buildOrder(dir, w, h));

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : AIR);
  const set = (x, y, id) => {
    if (inside(x, y)) cells[index(x, y)] = id;
  };
  const solid = (x, y) => BLOCKS[get(x, y)].solid;

  /** The cells to sweep when gravity points `dir`, far side first, so a pour never moves a block twice. */
  function buildOrder(dir, width, height) {
    const order = [];
    if (dir.y !== 0) {
      const ys = [];
      for (let y = 0; y < height; y += 1) ys.push(y);
      if (dir.y > 0) ys.reverse();
      for (const y of ys) for (let x = 0; x < width; x += 1) order.push(y * width + x);
    } else {
      const xs = [];
      for (let x = 0; x < width; x += 1) xs.push(x);
      if (dir.x > 0) xs.reverse();
      for (const x of xs) for (let y = 0; y < height; y += 1) order.push(y * width + x);
    }
    return Int32Array.from(order);
  }

  /** Lay the isle down: a ragged floating slab, its anchor shell, caves, grit pockets and sunstone. */
  function generate(next) {
    if (next) source = next;
    const random = source;
    cells.fill(AIR);
    state.shards.length = 0;
    const ridge = noise1(random);
    const belly = noise1(random);
    const surface = new Int16Array(w);
    const floor = new Int16Array(w);

    for (let x = 0; x < w; x += 1) {
      const across = (x - w / 2) / (w * 0.46);
      const envelope = Math.pow(Math.max(0, 1 - across * across), 0.32);
      const top = Math.round(h * 0.32 + (ridge(x * 0.12) - 0.5) * 5 - envelope * 3);
      const thickness = Math.max(0, Math.round((h * 0.34 + (belly(x * 0.09) - 0.5) * 10) * envelope));
      surface[x] = top;
      floor[x] = Math.min(h - 3, top + thickness);
    }

    for (let x = 0; x < w; x += 1) {
      for (let y = surface[x]; y <= floor[x]; y += 1) {
        const depth = y - surface[x];
        const fromFloor = floor[x] - y;
        if (fromFloor < 2) set(x, y, ANCHOR);
        else if (depth === 0) set(x, y, MOSS);
        else if (depth < 4) set(x, y, LOAM);
        else set(x, y, BASALT);
      }
    }

    // Caves: a handful of random walks bored through the basalt, so grit has somewhere to pour into.
    for (let cave = 0; cave < 7; cave += 1) {
      let cx = 8 + Math.floor(random() * (w - 16));
      let cy = surface[cx] + 6 + Math.floor(random() * 12);
      const length = 24 + Math.floor(random() * 30);
      for (let step = 0; step < length; step += 1) {
        const radius = random() < 0.5 ? 1 : 2;
        for (let dy = -radius; dy <= radius; dy += 1) {
          for (let dx = -radius; dx <= radius; dx += 1) {
            if (dx * dx + dy * dy > radius * radius + 0.4) continue;
            if (get(cx + dx, cy + dy) === BASALT) set(cx + dx, cy + dy, AIR);
          }
        }
        if (random() < 0.5) cx += random() < 0.5 ? -1 : 1;
        else cy += random() < 0.55 ? 1 : -1;
        cx = Math.max(4, Math.min(w - 5, cx));
        cy = Math.max(surface[cx] + 2, Math.min(floor[cx] - 3, cy));
      }
    }

    // Grit pockets: loose blocks that pour the moment gravity swings.
    for (let pocket = 0; pocket < 26; pocket += 1) {
      const cx = 4 + Math.floor(random() * (w - 8));
      const cy = surface[cx] + 3 + Math.floor(random() * Math.max(1, floor[cx] - surface[cx] - 6));
      const size = 1 + Math.floor(random() * 2);
      for (let dy = -size; dy <= size; dy += 1) {
        for (let dx = -size; dx <= size; dx += 1) {
          if (random() < 0.25) continue;
          if (get(cx + dx, cy + dy) === BASALT || get(cx + dx, cy + dy) === LOAM) set(cx + dx, cy + dy, GRIT);
        }
      }
    }

    // Sunstone: buried, spread across the isle, never close to another shard.
    let tries = 0;
    while (state.shards.length < SHARDS.hidden && tries < 4000) {
      tries += 1;
      const x = 4 + Math.floor(random() * (w - 8));
      const y = surface[x] + 4 + Math.floor(random() * Math.max(1, floor[x] - surface[x] - 6));
      if (get(x, y) !== BASALT) continue;
      if (state.shards.some(([sx, sy]) => Math.abs(sx - x) + Math.abs(sy - y) < 5)) continue;
      set(x, y, SUNSTONE);
      state.shards.push([x, y]);
    }
    state.remaining = state.shards.length;

    state.spawn = { x: w >> 1, y: surface[w >> 1] };
    for (let x = 0; x < w; x += 1) {
      state.tops[x] = surface[x];
      state.floors[x] = floor[x];
    }
  }

  /** Dig a cell out; returns the block that was there, or AIR when nothing could be dug. */
  function dig(x, y) {
    const id = get(x, y);
    if (id === AIR || id === ANCHOR || !inside(x, y)) return AIR;
    set(x, y, AIR);
    if (id === SUNSTONE) state.remaining -= 1;
    return id;
  }

  /** Place a block in an empty cell; false when the cell is taken. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id);
    return true;
  }

  /** The twist: every loose block with nothing along gravity drops one tile. Returns how many fell. */
  function settle(dirIndex, dt) {
    state.fallClock += dt;
    if (state.fallClock < FALL_EVERY) return 0;
    state.fallClock -= FALL_EVERY;
    const dir = DIRS[dirIndex];
    const step = dir.y * w + dir.x;
    const order = orders[dirIndex];
    let fell = 0;
    for (let i = 0; i < order.length; i += 1) {
      const at = order[i];
      if (!BLOCKS[cells[at]].loose) continue;
      const to = at + step;
      const x = at % w;
      const y = (at / w) | 0;
      const tx = x + dir.x;
      const ty = y + dir.y;
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
      if (cells[to] !== AIR) continue;
      cells[to] = cells[at];
      cells[at] = AIR;
      fell += 1;
    }
    return fell;
  }

  /** The topmost solid cell of a column, for placing the walker on the isle. */
  function topAt(x) {
    for (let y = 0; y < h; y += 1) if (solid(x, y)) return y;
    return h - 1;
  }

  generate();
  return { state, cells, get, set, solid, dig, place, settle, topAt, generate, width: w, height: h };
}
