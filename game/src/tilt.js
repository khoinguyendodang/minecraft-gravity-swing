// The turn: the clock that swings gravity a quarter turn clockwise every TURN.period seconds, the
// easing that rolls the view after it, and the warning the HUD shows before each one.
import { DIRS, TURN } from './config.js';

export function createTurn() {
  const state = {
    /** Which quarter gravity points along right now. */
    index: 0,
    /** Seconds until the next quarter turn. */
    left: TURN.period,
    /** The camera angle in radians, eased toward the quarter the isle has turned to. */
    angle: 0,
    /** 1 at the instant of a turn, decaying to 0, for the shake and the flash. */
    kick: 0,
    /** How many quarter turns the isle has made; the angle it rolls to is this many times 90 degrees. */
    turns: 0,
  };

  /** One step of the clock; returns true on the step gravity swings. */
  function step(dt) {
    state.left -= dt;
    state.kick = Math.max(0, state.kick - dt * 2.2);
    const target = state.turns * (Math.PI / 2);
    state.angle += (target - state.angle) * Math.min(1, dt * 7.5);
    if (state.left > 0) return false;
    state.left += TURN.period;
    state.turns += 1;
    state.index = state.turns % 4;
    state.kick = 1;
    return true;
  }

  /** Reset the clock to a world that starts with gravity down. */
  function reset() {
    state.index = 0;
    state.left = TURN.period;
    state.angle = 0;
    state.turns = 0;
    state.kick = 0;
  }

  return {
    state,
    step,
    reset,
    gravity: () => DIRS[state.index],
    /** The quarter turn after this one, for the HUD's arrow. */
    next: () => DIRS[(state.index + 1) % 4],
    warning: () => state.left <= TURN.warn,
    /** 0 to 1, how much of the warning window is left. */
    threat: () => Math.max(0, Math.min(1, 1 - state.left / TURN.warn)),
  };
}
