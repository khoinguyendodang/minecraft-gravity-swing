// The walker: one box that always stands across the walk axis and falls along gravity, so it walks
// up the left wall when gravity points right and hangs from the isle's underside when gravity points
// up. Kept in gravity-space (u along gravity, v along the walk), which makes every direction the
// same two lines of code.
import { PLAYER } from './config.js';

const HALF_TALL = PLAYER.tall / 2;
const HALF_WALK = PLAYER.walk / 2;

export function createPlayer(world) {
  const body = {
    x: 0, y: 0,
    vu: 0, vv: 0,
    grounded: false,
    facing: 1,
    hurt: 0,
  };

  /** The half-width and half-height of the box in world axes, for this gravity. */
  function extents(g) {
    return {
      hx: Math.abs(g.x) * HALF_TALL + Math.abs(g.y) * HALF_WALK,
      hy: Math.abs(g.y) * HALF_TALL + Math.abs(g.x) * HALF_WALK,
    };
  }

  /** The world box the walker occupies at world point (x, y). */
  function boxAt(x, y, g) {
    const e = extents(g);
    return { x0: x - e.hx, x1: x + e.hx, y0: y - e.hy, y1: y + e.hy };
  }

  function solidBox(box) {
    const cx0 = Math.floor(box.x0 + 1e-4);
    const cx1 = Math.floor(box.x1 - 1e-4);
    const cy0 = Math.floor(box.y0 + 1e-4);
    const cy1 = Math.floor(box.y1 - 1e-4);
    for (let cy = cy0; cy <= cy1; cy += 1) for (let cx = cx0; cx <= cx1; cx += 1) if (world.solid(cx, cy)) return true;
    return false;
  }

  const blocked = (x, y, g) => solidBox(boxAt(x, y, g));

  /** Gravity-space position of the body's middle. */
  function axes(g) {
    const gv = { x: g.y, y: -g.x };
    return { u: body.x * g.x + body.y * g.y, v: body.x * gv.x + body.y * gv.y, gv };
  }

  function place(u, v, g) {
    const gv = { x: g.y, y: -g.x };
    body.x = u * g.x + v * gv.x;
    body.y = u * g.y + v * gv.y;
  }

  /** Whether a cell's middle is within reach of the walker's middle. */
  function reaches(cx, cy) {
    return Math.hypot(cx + 0.5 - body.x, cy + 0.5 - body.y) <= PLAYER.reach;
  }

  /** Whether a cell shares space with the walker (no placing a block inside yourself). */
  function overlaps(cx, cy, g) {
    const box = boxAt(body.x, body.y, g);
    return cx + 1 > box.x0 && cx < box.x1 && cy + 1 > box.y0 && cy < box.y1;
  }

  /** Drop the walker into the nearest air cell that has the isle under it, along gravity. */
  function respawn(g) {
    const spawn = world.state.spawn;
    const gv = { x: g.y, y: -g.x };
    for (let radius = 0; radius < 30; radius += 1) {
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
          const cx = spawn.x + dx;
          const cy = spawn.y + dy;
          if (world.solid(cx, cy) || !world.solid(cx + g.x, cy + g.y)) continue;
          const u = (cx + 0.5) * g.x + (cy + 0.5) * g.y;
          const v = (cx + 0.5) * gv.x + (cy + 0.5) * gv.y;
          place(u + 0.5 - HALF_TALL, v, g);
          if (!blocked(body.x, body.y, g)) {
            body.vu = 0;
            body.vv = 0;
            body.grounded = true;
            return;
          }
        }
      }
    }
    place(spawn.x + 0.5, spawn.y + 0.5, g);
  }

  /** Push the box out of blocks that appeared on it; true when it could not be freed. */
  function unstick(g) {
    const a = axes(g);
    for (let step = 1; step <= 6; step += 1) {
      if (!blocked(body.x, body.y, g)) return true;
      place(a.u - step * 0.25, a.v, g);
    }
    return !blocked(body.x, body.y, g);
  }

  /**
   * One step: `move` is -1, 0 or 1 across the walk axis (screen left and right), `jump` asks to hop
   * against gravity. Returns 'poured' when a new block landed on the walker.
   */
  function update(dt, g, move, jump) {
    body.hurt = Math.max(0, body.hurt - dt);
    const a = axes(g);
    let u = a.u;
    let v = a.v;
    body.vv = move * PLAYER.speed;
    if (move !== 0) body.facing = move;
    if (jump && body.grounded) body.vu = -PLAYER.jump;
    body.vu = Math.min(body.vu + PLAYER.gravity * dt, 28);

    if (!blocked(body.x, body.y, g)) {
      const nv = v + body.vv * dt;
      place(u, nv, g);
      if (blocked(body.x, body.y, g)) place(u, v, g);
      else v = nv;
    }

    body.grounded = false;
    const nu = u + body.vu * dt;
    place(nu, v, g);
    if (blocked(body.x, body.y, g)) {
      if (body.vu > 0) {
        u = Math.floor(nu + HALF_TALL) - HALF_TALL - 0.002;
        body.grounded = true;
      } else {
        u = Math.ceil(nu - HALF_TALL) + HALF_TALL + 0.002;
      }
      place(u, v, g);
      body.vu = 0;
    } else {
      u = nu;
    }

    if (blocked(body.x, body.y, g)) return 'poured';
    // Standing on nothing for a while still counts as falling; grounded only when the step stopped.
    return 'ok';
  }

  /** Stand the walker in a given cell, its feet on whatever is under that cell along gravity. */
  function standIn(cx, cy, g) {
    const gv = { x: g.y, y: -g.x };
    const u0 = (cx + 0.5) * g.x + (cy + 0.5) * g.y;
    const v = (cx + 0.5) * gv.x + (cy + 0.5) * gv.y;
    for (const lift of [0.5 - HALF_TALL, 0.5 - HALF_TALL - 0.5, 0.5 - HALF_TALL - 1, 0.5 - HALF_TALL - 1.5]) {
      place(u0 + lift, v, g);
      if (!blocked(body.x, body.y, g)) {
        body.vu = 0;
        body.vv = 0;
        body.grounded = true;
        return true;
      }
    }
    return false;
  }

  /** True when the walker's middle has left the grid: a fall into the void. */
  function inVoid() {
    return body.x < 0 || body.y < 0 || body.x > world.width || body.y > world.height;
  }

  const spawnPoint = () => world.state.spawn;

  return { body, update, respawn, standIn, unstick, blocked, boxAt, reaches, overlaps, inVoid, spawnPoint, HALF_TALL };
}
