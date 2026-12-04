// input.js — the pilot's hands: keyboard steering (WASD and arrows are the
// same eight directions), Space to scan, Enter to fly again, and the pointer
// for courses, cards and log scrolling. Input is queued as actions and
// drained once per frame by the shell, so the simulation never reads the
// DOM directly.

// code -> [x, y] thrust direction for every steering key.
const STEERING_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function contains(box, point) {
  if (!point) return false;
  return point.x >= box.x && point.x <= box.x + box.width
    && point.y >= box.y && point.y <= box.y + box.height;
}

export function createInput(canvas, toLogical, unlockAudio) {
  const heldKeys = new Set();
  let actionQueue = [];
  let pointer = null;

  window.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { code } = event;
    if (Object.hasOwn(STEERING_KEYS, code)) {
      heldKeys.add(code);
    } else if (code === 'Space') {
      if (!event.repeat) actionQueue.push({ type: 'scan', point: pointer });
    } else if (code === 'Enter') {
      if (!event.repeat) actionQueue.push({ type: 'restart' });
    } else if (code === 'KeyP' || code === 'Escape') {
      // Escape only ever resumes or pauses — it never confirms anything —
      // so sharing P's action is safe.
      if (!event.repeat) actionQueue.push({ type: 'pause' });
    } else if (code === 'KeyM') {
      if (!event.repeat) actionQueue.push({ type: 'mute' });
    } else {
      return;
    }
    event.preventDefault();
    if (!event.repeat) unlockAudio();
  });
  window.addEventListener('keyup', (event) => heldKeys.delete(event.code));

  // Losing focus or hiding the tab must never leave a key "stuck" down.
  const releaseAll = () => {
    heldKeys.clear();
    actionQueue = [];
  };
  window.addEventListener('blur', () => {
    releaseAll();
    pointer = null;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAll();
  });

  const trackPointer = (event) => {
    pointer = toLogical(event.clientX, event.clientY);
  };
  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerleave', () => { pointer = null; });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    trackPointer(event);
    actionQueue.push({ type: 'click', point: pointer });
    unlockAudio();
  });
  canvas.addEventListener('wheel', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    if (event.deltaY) actionQueue.push({ type: 'scroll', point, delta: Math.sign(event.deltaY) });
  }, { passive: true });

  return {
    get pointer() { return pointer; },
    // Held keys collapse to one of the eight directions (or a standstill);
    // opposing keys cancel.
    direction() {
      let x = 0;
      let y = 0;
      for (const code of heldKeys) {
        const [dx, dy] = STEERING_KEYS[code];
        x += dx;
        y += dy;
      }
      return { x: Math.sign(x), y: Math.sign(y) };
    },
    takeActions() {
      const drained = actionQueue;
      actionQueue = [];
      return drained;
    },
  };
}
