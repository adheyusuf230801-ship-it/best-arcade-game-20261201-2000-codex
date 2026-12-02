import { FIELD, TOWER } from './config.js';

const CONFIRM = new Set(['Enter', 'Space']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);

export function createInput(canvas, toWorld, wakeAudio) {
  const held = new Set();
  let mouse = null;
  let actions = 0;
  let pointerHeld = false;

  canvas.addEventListener('pointermove', (event) => {
    mouse = toWorld(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.setPointerCapture?.(event.pointerId);
    pointerHeld = true;
    mouse = toWorld(event.clientX, event.clientY);
    actions |= 1;
    wakeAudio();
  });
  canvas.addEventListener('pointerup', () => { pointerHeld = false; });
  canvas.addEventListener('pointercancel', () => { pointerHeld = false; });
  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code) || event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.code === 'KeyR') {
      event.preventDefault();
      wakeAudio();
    }
    if (CONFIRM.has(event.code) && !event.repeat) actions |= 1;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      if (!event.repeat) actions |= 2;
    }
    if (event.code === 'KeyR' && !event.repeat) actions |= 4;
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => { held.clear(); pointerHeld = false; });

  return {
    takeActions() { const value = actions; actions = 0; return value; },
    controls(currentAngle, dt) {
      const turn = ([...RIGHT].some((key) => held.has(key)) ? 1 : 0)
        - ([...LEFT].some((key) => held.has(key)) ? 1 : 0);
      let angle = currentAngle;
      if (turn) angle += turn * TOWER.turnSpeed * dt;
      else if (mouse) angle = Math.atan2(mouse.y - FIELD.cy, mouse.x - FIELD.cx);
      else angle += 0.31 * dt;
      return {
        angle,
        fire: pointerHeld || held.has('Space'),
        nova: held.has('ShiftLeft') || held.has('ShiftRight'),
      };
    },
  };
}
