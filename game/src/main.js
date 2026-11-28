// Boot and the one loop: input is read each frame, the isle advances in fixed 1/60 s steps and the
// renderer paints what is there. Title, play, paused, won and lost screens.
//
// ?seed=N fixes the isle. ?shot=title|play|build|win (with &seed=N) stages that scene, paints it
// twice and sets window.__shotReady, which is how the screenshots are taken.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const askedSeed = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(askedSeed) ? askedSeed : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const audio = createAudio();
const game = createGame(seed, audio);
const renderer = createRenderer(canvas);

// A page-level error is worth seeing in a screenshot run rather than a blank canvas.
window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message));
  if (shot) window.__shotError = String(event.message);
});
window.__game = game;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function keepBest(best, seconds) {
  if (best === 0 || seconds < best) {
    try {
      window.localStorage.setItem(BEST_KEY, String(Math.floor(seconds)));
    } catch {
      // Storage can be off; the best then lasts this visit only.
    }
    return Math.floor(seconds);
  }
  return best;
}

function startRun() {
  game.reset();
  game.run.mode = MODE_PLAY;
}

function runShot(name) {
  const best = stageShot(name, game, readBest());
  const mouse = { x: VIEW.width / 2 + 150, y: VIEW.height / 2 + 40, dig: false, ...(game.shotMouse ?? {}) };
  let painted = 0;
  function paint() {
    renderer.draw(game, mouse, best, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function finish() {
    if (game.run.mode === MODE_WON) {
      best = keepBest(best, game.run.time);
      if (window.__onWon) window.__onWon(game.run);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.toggleMute();
    const { run } = game;
    if (actions & ACTION_CONFIRM && (run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST)) {
      audio.ready();
      startRun();
      input.clearClicks();
    } else if (actions & ACTION_PAUSE && run.mode === MODE_PLAY) run.mode = MODE_PAUSED;
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && run.mode === MODE_PAUSED) run.mode = MODE_PLAY;

    while (accumulator >= STEP) {
      const before = run.mode;
      const click = input.takePlace();
      game.step(STEP, {
        move: input.move(),
        jump: input.jump(),
        slot: input.takeSlot(),
        dig: input.mouse.dig,
        place: click,
        mouse: input.mouse,
      });
      if (before === MODE_PLAY && run.mode !== MODE_PLAY && run.mode !== MODE_PAUSED) {
        finish();
        input.clearClicks();
      }
      accumulator -= STEP;
    }
    renderer.draw(game, input.mouse, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
