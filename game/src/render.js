// Drawing: the void and its stars, the isle painted from speckled block faces and rolled by the turn,
// the walker, the aim and the cracks of a dig, then the screen-space layer — lantern light, vignette,
// HUD and the title, pause, win and lost cards.
import { AIR, BLOCKS, HOTBAR, SHARDS, SUNSTONE, TILE, VIEW } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { hash2 } from './random.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const HUD = '#f6ecd5';
const GOLD = '#f9c65b';

export function formatTime(seconds) {
  const total = Math.max(0, seconds);
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** A rounded rectangle path, used by every panel of the HUD and every card. */
function roundRect(g, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + w, y, x + w, y + h, radius);
  g.arcTo(x + w, y + h, x, y + h, radius);
  g.arcTo(x, y + h, x, y, radius);
  g.arcTo(x, y, x + w, y, radius);
  g.closePath();
}

/** Fill a rectangle given in the walker's own frame: along gravity, across it, in tiles from the centre. */
function frameRect(g, origin, along, across, a0, a1, c0, c1, color) {
  const ax = Math.abs(along.x) * (a1 - a0) + Math.abs(across.x) * (c1 - c0);
  const ay = Math.abs(along.y) * (a1 - a0) + Math.abs(across.y) * (c1 - c0);
  const cx = origin.x + along.x * ((a0 + a1) / 2) + across.x * ((c0 + c1) / 2);
  const cy = origin.y + along.y * ((a0 + a1) / 2) + across.y * ((c0 + c1) / 2);
  g.fillStyle = color;
  g.fillRect((cx - ax / 2) * TILE, (cy - ay / 2) * TILE, ax * TILE, ay * TILE);
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');

  /** One offscreen face per block kind: flat tone, speckles and a lit top edge. */
  const faces = BLOCKS.map((block) => {
    if (!block.tones) return null;
    const face = document.createElement('canvas');
    face.width = TILE;
    face.height = TILE;
    const f = face.getContext('2d');
    const [base, dark, light] = block.tones;
    f.fillStyle = base;
    f.fillRect(0, 0, TILE, TILE);
    for (let i = 0; i < 30; i += 1) {
      const x = Math.floor(hash2(i * 7 + 1, i * 13 + 3) * TILE);
      const y = Math.floor(hash2(i * 11 + 5, i * 3 + 9) * TILE);
      const size = 1 + Math.floor(hash2(i, i * 5) * 3);
      f.fillStyle = hash2(i * 17, i * 19) > 0.5 ? dark : light;
      f.globalAlpha = 0.5;
      f.fillRect(x, y, size, size);
    }
    f.globalAlpha = 1;
    f.fillStyle = 'rgba(255,255,255,0.13)';
    f.fillRect(0, 0, TILE, 2);
    f.fillRect(0, 0, 2, TILE);
    f.fillStyle = 'rgba(0,0,0,0.20)';
    f.fillRect(0, TILE - 2, TILE, 2);
    f.fillRect(TILE - 2, 0, 2, TILE);
    return face;
  });

  const sky = document.createElement('canvas');
  sky.width = VIEW.width;
  sky.height = VIEW.height;
  (() => {
    const s = sky.getContext('2d');
    const wash = s.createLinearGradient(0, 0, VIEW.width * 0.4, VIEW.height);
    wash.addColorStop(0, '#141a3c');
    wash.addColorStop(0.45, '#0d1229');
    wash.addColorStop(1, '#05060f');
    s.fillStyle = wash;
    s.fillRect(0, 0, VIEW.width, VIEW.height);
    const nebula = s.createRadialGradient(VIEW.width * 0.76, VIEW.height * 0.22, 40, VIEW.width * 0.76, VIEW.height * 0.22, 560);
    nebula.addColorStop(0, 'rgba(103, 84, 196, 0.34)');
    nebula.addColorStop(0.55, 'rgba(52, 68, 152, 0.16)');
    nebula.addColorStop(1, 'rgba(10, 12, 30, 0)');
    s.fillStyle = nebula;
    s.fillRect(0, 0, VIEW.width, VIEW.height);
    const aurora = s.createRadialGradient(VIEW.width * 0.16, VIEW.height * 0.84, 20, VIEW.width * 0.16, VIEW.height * 0.84, 500);
    aurora.addColorStop(0, 'rgba(255, 172, 84, 0.13)');
    aurora.addColorStop(1, 'rgba(255, 168, 78, 0)');
    s.fillStyle = aurora;
    s.fillRect(0, 0, VIEW.width, VIEW.height);
    for (let i = 0; i < 300; i += 1) {
      const x = hash2(i * 3 + 1, 11) * VIEW.width;
      const y = hash2(i * 5 + 2, 23) * VIEW.height;
      const r = hash2(i, 37) > 0.86 ? 1.7 : 0.85;
      s.fillStyle = `rgba(226, 232, 255, ${0.22 + hash2(i, 41) * 0.6})`;
      s.beginPath();
      s.arc(x, y, r, 0, Math.PI * 2);
      s.fill();
    }
  })();

  const vignette = document.createElement('canvas');
  vignette.width = VIEW.width;
  vignette.height = VIEW.height;
  (() => {
    const v = vignette.getContext('2d');
    const dark = v.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
    dark.addColorStop(0, 'rgba(4, 5, 12, 0)');
    dark.addColorStop(0.72, 'rgba(4, 5, 12, 0.26)');
    dark.addColorStop(1, 'rgba(3, 4, 10, 0.62)');
    v.fillStyle = dark;
    v.fillRect(0, 0, VIEW.width, VIEW.height);
  })();

  /** Paint the isle's dark body behind the blocks, so caves read as rock and not as open space. */
  function drawIsleBody(game) {
    const { world } = game;
    const { tops, floors } = world.state;
    g.beginPath();
    g.moveTo(0, tops[0] * TILE);
    for (let x = 1; x < world.width; x += 1) g.lineTo(x * TILE, tops[x] * TILE);
    for (let x = world.width - 1; x >= 0; x -= 1) g.lineTo(x * TILE, (floors[x] + 1) * TILE);
    g.closePath();
    const rock = g.createLinearGradient(0, 0, 0, VIEW.height);
    rock.addColorStop(0, '#1a1d30');
    rock.addColorStop(1, '#0e1020');
    g.fillStyle = rock;
    g.fill();
  }

  /** The blocks in view, shaded by how much of each one the tunnels open to the air. */
  function drawBlocks(game) {
    const { world } = game;
    const view = worldRect(game);
    const x0 = Math.max(0, Math.floor(view.x0 / TILE));
    const x1 = Math.min(world.width - 1, Math.ceil(view.x1 / TILE));
    const y0 = Math.max(0, Math.floor(view.y0 / TILE));
    const y1 = Math.min(world.height - 1, Math.ceil(view.y1 / TILE));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        g.drawImage(faces[id], x * TILE, y * TILE);
        const open =
          (world.get(x - 1, y) === AIR ? 1 : 0) +
          (world.get(x + 1, y) === AIR ? 1 : 0) +
          (world.get(x, y - 1) === AIR ? 1 : 0) +
          (world.get(x, y + 1) === AIR ? 1 : 0);
        const shade = [0.24, 0.15, 0.08, 0.03, 0][open];
        if (shade > 0) {
          g.fillStyle = `rgba(8, 10, 20, ${shade})`;
          g.fillRect(x * TILE, y * TILE, TILE, TILE);
        }
      }
    }
  }

  /** Warm light pooling from the sunstone still buried in the rock. */
  function drawShardGlow(game) {
    const view = worldRect(game);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const [sx, sy] of game.world.state.shards) {
      if (game.world.get(sx, sy) !== SUNSTONE) continue;
      const cx = (sx + 0.5) * TILE;
      const cy = (sy + 0.5) * TILE;
      if (cx < view.x0 - 120 || cx > view.x1 + 120 || cy < view.y0 - 120 || cy > view.y1 + 120) continue;
      const pulse = 0.75 + Math.sin(performance.now() / 520 + sx) * 0.15;
      const halo = g.createRadialGradient(cx, cy, 2, cx, cy, TILE * 2.8);
      halo.addColorStop(0, `rgba(255, 204, 110, ${0.55 * pulse})`);
      halo.addColorStop(0.4, `rgba(255, 156, 46, ${0.19 * pulse})`);
      halo.addColorStop(1, 'rgba(255, 130, 20, 0)');
      g.fillStyle = halo;
      g.beginPath();
      g.arc(cx, cy, TILE * 2.8, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /** The waystone the walker wakes beside, and the light it throws. */
  function drawWaystone(game) {
    const spawn = game.world.state.spawn;
    const cx = (spawn.x + 0.5) * TILE;
    const cy = (spawn.y - 0.2) * TILE;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const halo = g.createRadialGradient(cx, cy, 2, cx, cy, TILE * 3.6);
    halo.addColorStop(0, 'rgba(140, 214, 255, 0.34)');
    halo.addColorStop(1, 'rgba(90, 150, 255, 0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(cx, cy, TILE * 3.6, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(178, 226, 255, 0.85)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(cx, cy - TILE * 1.1);
    g.lineTo(cx, cy - TILE * 0.15);
    g.stroke();
    g.fillStyle = 'rgba(200, 238, 255, 0.95)';
    g.beginPath();
    g.arc(cx, cy - TILE * 1.2, 3.2, 0, Math.PI * 2);
    g.fill();
  }

  /** The walker: hood, visor, coat and a lantern, drawn along gravity so it always stands upright. */
  function drawPlayer(game) {
    const { player, turn, run } = game;
    const gr = turn.gravity();
    const along = gr;
    const across = { x: gr.y, y: -gr.x };
    const origin = player.body;
    const facing = player.body.facing >= 0 ? 1 : -1;
    const hurt = run.mode === MODE_PLAY && player.body.hurt > 0;

    // Lantern light first, under the body.
    g.save();
    g.globalCompositeOperation = 'lighter';
    const lx = (origin.x + across.x * facing * 0.3) * TILE;
    const ly = (origin.y + across.y * facing * 0.3) * TILE;
    const glow = g.createRadialGradient(lx, ly, 2, lx, ly, TILE * 2.2);
    glow.addColorStop(0, 'rgba(255, 212, 138, 0.5)');
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(lx, ly, TILE * 2.2, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Pack on the back, then the coat, then the hood and its visor.
    frameRect(g, origin, along, across, 0.02, 0.42, -facing * 0.36 - 0.14, -facing * 0.36 + 0.14, '#2b3450');
    frameRect(g, origin, along, across, -0.5, 0.5, -0.34, 0.34, hurt ? '#d4644f' : '#46567a');
    frameRect(g, origin, along, across, -0.5, 0.44, -0.34, 0.34, hurt ? 'rgba(212,100,79,0.9)' : 'rgba(70,86,122,0.9)');
    frameRect(g, origin, along, across, -0.42, 0.16, -0.3, 0.3, '#dcc49b');
    frameRect(g, origin, along, across, -0.34, -0.12, -0.24, 0.24, '#161a26');
    frameRect(g, origin, along, across, -0.26, -0.18, -0.17, -0.07, '#9fe6ff');
    frameRect(g, origin, along, across, -0.26, -0.18, 0.07, 0.17, '#9fe6ff');
    // The scarf, and the lantern at the hip.
    frameRect(g, origin, along, across, 0.14, 0.2, -0.3, 0.3, '#c2542f');
    frameRect(g, origin, along, across, 0.32, 0.46, facing * 0.2, facing * 0.36, '#ffd98a');
    frameRect(g, origin, along, across, 0.3, 0.48, facing * 0.18, facing * 0.38, 'rgba(255,214,140,0.35)');
    // A dark rim so the figure reads against rock of any tone.
    g.strokeStyle = 'rgba(8, 10, 18, 0.75)';
    g.lineWidth = 2;
    const rim = player.boxAt(origin.x, origin.y, gr);
    g.strokeRect(rim.x0 * TILE + 1, rim.y0 * TILE + 1, (rim.x1 - rim.x0) * TILE - 2, (rim.y1 - rim.y0) * TILE - 2);
  }

  function drawAim(game, mouse) {
    const cell = game.cellAt(mouse.x, mouse.y);
    if (!game.player.reaches(cell.x, cell.y)) {
      g.strokeStyle = 'rgba(255, 104, 96, 0.45)';
      g.lineWidth = 2;
      g.strokeRect(cell.x * TILE + 3, cell.y * TILE + 3, TILE - 6, TILE - 6);
      return;
    }
    g.strokeStyle = 'rgba(255, 248, 226, 0.9)';
    g.lineWidth = 2;
    g.strokeRect(cell.x * TILE + 1.5, cell.y * TILE + 1.5, TILE - 3, TILE - 3);
    const { mining } = game;
    if (mining.x === cell.x && mining.y === cell.y && mining.progress > 0) {
      g.strokeStyle = 'rgba(20, 12, 4, 0.65)';
      g.lineWidth = 1.5;
      const p = Math.min(1, mining.progress);
      g.beginPath();
      g.moveTo(cell.x * TILE + 5, cell.y * TILE + TILE - 5);
      g.lineTo(cell.x * TILE + 5 + (TILE - 10) * p, cell.y * TILE + TILE - 5);
      g.stroke();
    }
  }

  function drawParticles(game) {
    for (const p of game.particles.list) {
      g.globalAlpha = Math.max(0, 1 - p.age / p.life);
      g.fillStyle = p.color;
      g.fillRect(p.x * TILE, p.y * TILE, p.size, p.size);
    }
    g.globalAlpha = 1;
  }

  /** The rectangle of world, in pixels, that the rolled view can see. */
  function worldRect(game) {
    const { camera } = game;
    const half = (Math.hypot(VIEW.width, VIEW.height) / game.view.zoom) / 2 + TILE * 2;
    return { x0: camera.x - half, x1: camera.x + half, y0: camera.y - half, y1: camera.y + half };
  }

  function drawWorld(game, mouse) {
    const { camera, turn, run, view } = game;
    const shake = run.shake;
    const wobble = shake > 0 ? (Math.random() - 0.5) * 14 * shake : 0;
    g.save();
    g.translate(VIEW.width / 2 + wobble, VIEW.height / 2 + wobble);
    g.rotate(turn.state.angle);
    g.scale(view.zoom, view.zoom);
    g.translate(-camera.x, -camera.y);
    drawIsleBody(game);
    drawBlocks(game);
    drawWaystone(game);
    drawShardGlow(game);
    drawParticles(game);
    drawPlayer(game);
    if (run.mode === MODE_PLAY) drawAim(game, mouse);
    g.restore();
  }

  /** Light the walker's lantern: a soft warm pool around its middle, in screen space. */
  function drawLanternLight(game) {
    const { player, camera, turn, run, view } = game;
    const dx = (player.body.x * TILE - camera.x) * view.zoom;
    const dy = (player.body.y * TILE - camera.y) * view.zoom;
    const a = turn.state.angle;
    const sx = VIEW.width / 2 + dx * Math.cos(a) - dy * Math.sin(a);
    const sy = VIEW.height / 2 + dx * Math.sin(a) + dy * Math.cos(a);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const radius = 220 + run.flash * 60;
    const halo = g.createRadialGradient(sx, sy, 10, sx, sy, radius);
    halo.addColorStop(0, 'rgba(255, 216, 154, 0.15)');
    halo.addColorStop(0.5, 'rgba(255, 188, 112, 0.07)');
    halo.addColorStop(1, 'rgba(255, 180, 90, 0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(sx, sy, radius, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function panel(x, y, w, h, alpha = 0.42) {
    roundRect(g, x, y, w, h, 12);
    g.fillStyle = `rgba(7, 9, 18, ${alpha})`;
    g.fill();
    g.strokeStyle = 'rgba(246, 236, 213, 0.14)';
    g.lineWidth = 1;
    g.stroke();
  }

  function drawHeart(x, y, size, filled) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI / 4);
    g.fillStyle = filled ? '#e3564a' : 'rgba(227, 86, 74, 0.14)';
    g.fillRect(0, 0, size, size);
    g.strokeStyle = filled ? 'rgba(255, 206, 196, 0.75)' : 'rgba(255, 255, 255, 0.16)';
    g.lineWidth = 1.5;
    g.strokeRect(0, 0, size, size);
    g.restore();
  }

  function drawShardPip(x, y, filled) {
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.moveTo(0, -6);
    g.lineTo(5, 0);
    g.lineTo(0, 7);
    g.lineTo(-5, 0);
    g.closePath();
    g.fillStyle = filled ? GOLD : 'rgba(249, 198, 91, 0.15)';
    g.fill();
    g.strokeStyle = filled ? 'rgba(255, 238, 186, 0.9)' : 'rgba(255, 255, 255, 0.18)';
    g.lineWidth = 1.2;
    g.stroke();
    g.restore();
  }

  /** The turn gauge: a ring that empties toward the next quarter, with an arrow for its direction. */
  function drawTurnGauge(game) {
    const { turn } = game;
    const warn = turn.warning();
    const px = VIEW.width - 236;
    panel(px, 22, 212, 60);
    g.textAlign = 'left';
    g.fillStyle = 'rgba(246, 236, 213, 0.5)';
    g.font = `600 10px ${FONT}`;
    g.fillText('NEXT TURN', px + 18, 42);
    g.fillStyle = warn ? '#ffb199' : '#cfe9ff';
    g.font = `600 20px ${FONT}`;
    g.fillText(`${turn.state.left.toFixed(1)}s`, px + 18, 64);
    const cx = px + 172;
    const cy = 52;
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(255,255,255,0.10)';
    g.beginPath();
    g.arc(cx, cy, 19, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = warn ? `rgba(255, 120, 96, ${0.7 + Math.sin(performance.now() / 90) * 0.28})` : '#8fd3c4';
    g.lineCap = 'round';
    g.beginPath();
    g.arc(cx, cy, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (turn.state.left / 20));
    g.stroke();
    g.lineCap = 'butt';
    const nextDir = turn.next();
    g.save();
    g.translate(cx, cy);
    g.rotate(Math.atan2(nextDir.y, nextDir.x) - Math.PI / 2 + turn.state.angle);
    g.fillStyle = warn ? '#ffb199' : '#cfe9ff';
    g.beginPath();
    g.moveTo(0, -10);
    g.lineTo(6, -2);
    g.lineTo(2, -2);
    g.lineTo(2, 7);
    g.lineTo(-2, 7);
    g.lineTo(-2, -2);
    g.lineTo(-6, -2);
    g.closePath();
    g.fill();
    g.restore();
  }

  /** The HUD: hearts, the sunstone count, the turn gauge and the blocks in hand. */
  function drawHud(game) {
    const { run } = game;
    g.save();
    g.textBaseline = 'middle';

    panel(24, 22, 170, 60);
    g.fillStyle = 'rgba(246, 236, 213, 0.5)';
    g.font = `600 10px ${FONT}`;
    g.textAlign = 'left';
    g.fillText('HEARTS', 40, 40);
    for (let i = 0; i < 3; i += 1) drawHeart(50 + i * 36, 56, 16, i < run.hearts);

    panel(VIEW.width / 2 - 194, 22, 388, 60);
    g.textAlign = 'center';
    g.fillStyle = 'rgba(246, 236, 213, 0.5)';
    g.font = `600 10px ${FONT}`;
    g.fillText('SUNSTONE CARRIED OUT', VIEW.width / 2 - 40, 40);
    const startX = VIEW.width / 2 - 152;
    for (let i = 0; i < SHARDS.needed; i += 1) drawShardPip(startX + i * 24, 60, i < run.shards);
    g.fillStyle = HUD;
    g.font = `600 17px ${FONT}`;
    g.fillText(`${run.shards}/${SHARDS.needed}`, VIEW.width / 2 + 148, 60);

    drawTurnGauge(game);

    const slotW = 108;
    const totalW = HOTBAR.length * slotW + (HOTBAR.length - 1) * 10;
    const bx = VIEW.width / 2 - totalW / 2;
    const by = VIEW.height - 92;
    HOTBAR.forEach((id, i) => {
      const x = bx + i * (slotW + 10);
      const chosen = i === run.slot;
      panel(x, by, slotW, 66, chosen ? 0.62 : 0.4);
      if (chosen) {
        roundRect(g, x, by, slotW, 66, 12);
        g.strokeStyle = 'rgba(249, 198, 91, 0.9)';
        g.lineWidth = 2;
        g.stroke();
      }
      g.drawImage(faces[id], x + 10, by + 16, 34, 34);
      g.textAlign = 'left';
      g.fillStyle = HUD;
      g.font = `600 14px ${FONT}`;
      g.fillText(BLOCKS[id].name, x + 50, by + 28);
      g.fillStyle = 'rgba(246, 236, 213, 0.55)';
      g.font = `12px ${FONT}`;
      g.fillText(`x${run.carried[id]}`, x + 50, by + 46);
      g.fillStyle = 'rgba(246, 236, 213, 0.35)';
      g.font = `600 10px ${FONT}`;
      g.fillText(String(i + 1), x + slotW - 16, by + 12);
    });

    g.textAlign = 'left';
    g.fillStyle = 'rgba(246, 236, 213, 0.4)';
    g.font = `12px ${FONT}`;
    g.fillText('A / D walk  ·  W or Space hop  ·  hold left to mine  ·  right to build', 26, VIEW.height - 46);
    g.fillText('1-3 pick a block  ·  P pause  ·  M mute', 26, VIEW.height - 26);
    g.textAlign = 'right';
    g.fillStyle = HUD;
    g.font = `600 15px ${FONT}`;
    g.fillText(formatTime(run.time), VIEW.width - 26, VIEW.height - 44);
    g.fillStyle = 'rgba(246, 236, 213, 0.4)';
    g.font = `11px ${FONT}`;
    g.fillText(`TURN ${game.turn.state.turns}`, VIEW.width - 26, VIEW.height - 24);

    if (run.flash > 0.02) {
      g.textAlign = 'center';
      g.globalAlpha = Math.min(1, run.flash);
      g.fillStyle = 'rgba(255, 226, 168, 0.95)';
      g.font = `700 34px ${FONT}`;
      g.fillText('GRAVITY TURNS', VIEW.width / 2, 140);
      g.globalAlpha = 1;
    }
    if (run.toast.life > 0) {
      g.textAlign = 'center';
      g.globalAlpha = Math.min(1, run.toast.life * 1.6);
      g.fillStyle = HUD;
      g.font = `600 21px ${FONT}`;
      g.fillText(run.toast.text, VIEW.width / 2, 178);
      g.globalAlpha = 1;
    }

    if (game.turn.warning() && run.mode === MODE_PLAY) {
      const heat = game.turn.threat();
      g.strokeStyle = `rgba(255, 128, 96, ${0.08 + heat * 0.24})`;
      g.lineWidth = 10;
      g.strokeRect(5, 5, VIEW.width - 10, VIEW.height - 10);
    }
    g.restore();
  }

  function card(lines, tint = 0.72) {
    g.fillStyle = `rgba(5, 7, 15, ${tint})`;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    roundRect(g, VIEW.width / 2 - 350, 210, 700, 300, 22);
    g.fillStyle = 'rgba(10, 13, 26, 0.72)';
    g.fill();
    g.strokeStyle = 'rgba(249, 198, 91, 0.28)';
    g.lineWidth = 1.5;
    g.stroke();
    g.textAlign = 'center';
    lines.forEach((line) => {
      g.fillStyle = line.color ?? HUD;
      g.font = `${line.weight ?? 400} ${line.size}px ${FONT}`;
      g.fillText(line.text, VIEW.width / 2, line.y);
    });
  }

  function drawTitle(game, best) {
    const shade = g.createLinearGradient(0, 0, 0, VIEW.height);
    shade.addColorStop(0, 'rgba(6, 8, 18, 0.88)');
    shade.addColorStop(0.55, 'rgba(6, 8, 18, 0.55)');
    shade.addColorStop(0.78, 'rgba(6, 8, 18, 0.35)');
    shade.addColorStop(1, 'rgba(6, 8, 18, 0.85)');
    g.fillStyle = shade;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    g.textAlign = 'center';
    g.fillStyle = '#fbe6b6';
    g.font = `700 92px ${FONT}`;
    g.fillText('TURNSTONE', VIEW.width / 2, 190);
    g.save();
    g.letterSpacing = '16px';
    g.fillStyle = 'rgba(249, 198, 91, 0.8)';
    g.font = `600 14px ${FONT}`;
    g.fillText('A FLOATING ISLE THAT TURNS', VIEW.width / 2 + 8, 226);
    g.restore();

    g.fillStyle = 'rgba(246, 236, 213, 0.86)';
    g.font = `18px ${FONT}`;
    g.fillText('Every twenty seconds the isle tips a quarter turn and gravity swings with it:', VIEW.width / 2, 288);
    g.fillText('floors become walls, the tunnels you dug pour open, and grit falls the new way down.', VIEW.width / 2, 314);

    g.fillStyle = GOLD;
    g.font = `600 19px ${FONT}`;
    g.fillText('Dig out 10 sunstone and carry them home to wake the isle.', VIEW.width / 2, 360);

    g.fillStyle = 'rgba(246, 236, 213, 0.62)';
    g.font = `14px ${FONT}`;
    g.fillText('A / D walk  ·  W or Space hop  ·  hold left mouse to mine  ·  right mouse to build  ·  1-3 pick a block', VIEW.width / 2, 404);
    g.fillText('Three hearts: a pour of grit or a fall into the void takes one.', VIEW.width / 2, 428);

    g.globalAlpha = 0.72 + Math.sin(performance.now() / 380) * 0.28;
    g.fillStyle = '#f6ecd5';
    g.font = `600 26px ${FONT}`;
    g.fillText('Press Space to fall in', VIEW.width / 2, 504);
    g.globalAlpha = 1;
    if (best > 0) {
      g.fillStyle = 'rgba(246, 236, 213, 0.5)';
      g.font = `14px ${FONT}`;
      g.fillText(`Quickest waking: ${formatTime(best)}`, VIEW.width / 2, 542);
    }
    g.fillStyle = 'rgba(246, 236, 213, 0.3)';
    g.font = `12px ${FONT}`;
    g.fillText('every block, sound and line of this isle is its own', VIEW.width / 2, 612);
  }

  /** Paint one frame of `game` for the mouse's aim and the best waking kept. */
  function draw(game, mouse, best) {
    const { run } = game;
    g.drawImage(sky, 0, 0);
    drawWorld(game, mouse);
    drawLanternLight(game);
    g.drawImage(vignette, 0, 0);
    if (run.mode === MODE_PLAY || run.mode === MODE_PAUSED) drawHud(game);
    if (run.mode === MODE_TITLE) drawTitle(game, best);
    else if (run.mode === MODE_PAUSED) {
      card([
        { text: 'Paused', size: 50, weight: 700, y: 336 },
        { text: 'Press P or Space to go on', size: 20, y: 392 },
      ]);
    } else if (run.mode === MODE_WON) {
      card([
        { text: 'The isle wakes', size: 54, weight: 700, color: '#fbe6b6', y: 290 },
        { text: `${game.run.shards} sunstone carried out in ${formatTime(run.time)}`, size: 23, y: 344 },
        { text: `${run.mined} blocks mined · ${run.placed} built · ${run.pours} blocks poured · ${game.turn.state.turns} turns`, size: 16, color: 'rgba(246,236,213,0.7)', y: 384 },
        { text: best > 0 ? `Quickest waking: ${formatTime(best)}` : '', size: 18, color: GOLD, y: 424 },
        { text: 'Press Space to turn another isle', size: 20, y: 480 },
      ]);
    } else if (run.mode === MODE_LOST) {
      card([
        { text: 'The isle keeps you', size: 52, weight: 700, color: '#ffb199', y: 290 },
        { text: run.toast.text || 'Out of hearts', size: 23, y: 344 },
        { text: `${run.shards} of ${SHARDS.needed} sunstone in ${formatTime(run.time)}`, size: 20, y: 386 },
        { text: `Built ${run.placed} blocks · dug ${run.mined}`, size: 16, color: 'rgba(246,236,213,0.7)', y: 420 },
        { text: 'Press Space to try again', size: 20, y: 478 },
      ]);
    }
  }

  return { draw, faces };
}
