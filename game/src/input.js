// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses (start,
// pause, mute) are queued as bit flags and taken once by the loop. A mouse click sets a
// navigation target in world coordinates, which the loop turns into autopilot thrust.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const INTERACT = new Set(['KeyE']);
const BRAKE = new Set(['Space']);

export function createInput(target, toWorld) {
  const held = new Set();
  let actions = 0;
  let nav = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code) || INTERACT.has(event.code) || BRAKE.has(event.code)) {
      held.add(event.code);
      event.preventDefault();
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    }
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    nav = toWorld((event.clientX - rect.left) * (1280 / rect.width), (event.clientY - rect.top) * (720 / rect.height));
    actions |= ACTION_CONFIRM;
  });

  return {
    thrust() {
      let tx = 0, ty = 0;
      for (const code of held) {
        if (LEFT.has(code)) tx -= 1;
        if (RIGHT.has(code)) tx += 1;
        if (UP.has(code)) ty -= 1;
        if (DOWN.has(code)) ty += 1;
      }
      return { tx, ty, brake: held.has('Space'), interact: held.has('KeyE') };
    },
    takeNav() {
      const n = nav;
      nav = null;
      return n;
    },
    clearNav() { nav = null; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
