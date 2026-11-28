// Keyboard and mouse: held keys walk and jump, the mouse aims at a cell, holding the left button
// mines and a click of the right sets a block down. One-shot presses (start, pause, mute, restart)
// are queued as bit flags and taken once by the loop.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas, view) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2, dig: false };
  let actions = 0;
  let placeOnce = false;
  let slot = -1;

  /** Screen point to a point of the 1280 by 720 surface, however the canvas is fitted on the page. */
  function surfacePoint(event) {
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(box.width / view.width, box.height / view.height) || 1;
    const left = box.left + (box.width - view.width * scale) / 2;
    const top = box.top + (box.height - view.height * scale) / 2;
    return { x: (event.clientX - left) / scale, y: (event.clientY - top) / scale };
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      if (!event.repeat) actions |= ACTION_PAUSE;
    }
    if (event.code === 'KeyM' && !event.repeat) actions |= ACTION_MUTE;
    if (/^Digit[1-3]$/.test(event.code)) slot = Number(event.code.slice(5)) - 1;
    held.add(event.code);
    if (event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    mouse.dig = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', (event) => {
    const point = surfacePoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = surfacePoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
    if (event.button === 0) mouse.dig = true;
    if (event.button === 2) placeOnce = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) mouse.dig = false;
  });

  return {
    mouse,
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    takePlace() {
      const taken = placeOnce;
      placeOnce = false;
      return taken;
    },
    clearClicks() {
      placeOnce = false;
      mouse.dig = false;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
