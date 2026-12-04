const STEERING = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function contains(box, point) {
  return point && point.x >= box.x && point.x <= box.x + box.width &&
    point.y >= box.y && point.y <= box.y + box.height;
}

export function createInput(canvas, toLogical, unlockAudio) {
  const held = new Set();
  let actions = [];
  let pointer = null;

  window.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { code } = event;
    if (Object.hasOwn(STEERING, code)) held.add(code);
    else if (code === 'Space') {
      if (!event.repeat) actions.push({ type: 'scan', point: pointer });
    } else if (code === 'Enter') {
      if (!event.repeat) actions.push({ type: 'restart' });
    } else return;
    event.preventDefault();
    if (!event.repeat) unlockAudio();
  });
  window.addEventListener('keyup', ({ code }) => held.delete(code));
  window.addEventListener('blur', () => {
    held.clear();
    pointer = null;
    actions = [];
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      held.clear();
      actions = [];
    }
  });

  function locate(event) {
    pointer = toLogical(event.clientX, event.clientY);
  }
  canvas.addEventListener('pointermove', locate);
  canvas.addEventListener('pointerleave', () => { pointer = null; });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    locate(event);
    actions.push({ type: 'click', point: pointer });
    unlockAudio();
  });
  canvas.addEventListener('wheel', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    if (event.deltaY) actions.push({ type: 'scroll', point, delta: Math.sign(event.deltaY) });
  }, { passive: true });

  return {
    get pointer() { return pointer; },
    direction() {
      let left = false;
      let right = false;
      let up = false;
      let down = false;
      for (const code of held) {
        const [x, y] = STEERING[code];
        left ||= x < 0;
        right ||= x > 0;
        up ||= y < 0;
        down ||= y > 0;
      }
      return { x: Number(right) - Number(left), y: Number(down) - Number(up) };
    },
    takeActions() {
      const pending = actions;
      actions = [];
      return pending;
    },
  };
}
