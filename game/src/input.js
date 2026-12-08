// Green Striker — keyboard and mouse: arrows/WASD to run, Z to pass, X or a
// click to shoot, Enter to start, R to restart. One object holds the held
// keys; the main loop reads it once a step and the edge flags clear after.

const KEYMAP = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
};

/** Fresh input state, with every flag cleared. */
export function newInput() {
  return {
    held: new Set(), // codes held down right now
    pass: false, // pressed since the last step
    shoot: false,
    shootX: null, // where a click told the shot to go, in field coordinates
    shootY: null,
    start: false, // Enter pressed since the last step
    restart: false, // R pressed since the last step
  };
}

/** The movement vector from the held keys, normalised. */
export function moveVector(input) {
  let mx = 0;
  let my = 0;
  for (const code of input.held) {
    const dir = KEYMAP[code];
    if (dir) {
      mx += dir[0];
      my += dir[1];
    }
  }
  if (mx === 0 && my === 0) return { mx: 0, my: 0 };
  const d = Math.hypot(mx, my);
  return { mx: mx / d, my: my / d };
}

/** Clear the once-per-step flags after the loop has read them. */
export function clearEdges(input) {
  input.pass = false;
  input.shoot = false;
  input.shootX = null;
  input.shootY = null;
  input.start = false;
  input.restart = false;
}

/** Wire the listeners. `toField` converts a click to field coordinates. */
export function bindInput(input, canvas, toField) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.held.add(event.code);
    if (event.code === 'KeyZ') input.pass = true;
    if (event.code === 'KeyX' || event.code === 'Space') input.shoot = true;
    if (event.code === 'Enter') input.start = true;
    if (event.code === 'KeyR') input.restart = true;
  });
  window.addEventListener('keyup', (event) => {
    input.held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.held.clear();
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = toField(event.clientX, event.clientY);
    input.shoot = true;
    input.shootX = point.x;
    input.shootY = point.y;
  });
}
