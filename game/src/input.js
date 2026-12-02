// LETTER CASCADE — keyboard and mouse, turned into one frame of input.
// One job: listen to the browser, hand main.js a clean control state.
import { CONFIG } from './config.js';

/** The per-frame control state the simulation reads. */
export function createInput() {
  return {
    steer: 0, // -1 / +1: one column nudge, consumed by the step
    softDrop: false,
    hardDrop: false,
    mouseCol: null, // board column under the cursor, or null
    mouseMovedAt: 0, // performance.now() of the last pointer move
    mouseX: 0,
    mouseY: 0,
    clicked: null, // { x, y } in canvas pixels, consumed by main.js
    enter: false,
    escape: false,
    help: false,
    restart: false,
  };
}

/**
 * Wire listeners onto `canvas`. `toCanvas` converts a pointer event to
 * canvas pixels (the canvas is scaled to fit the window). Returns a
 * cleanup function.
 */
export function attachInput(canvas, input, toCanvas) {
  const onKeyDown = (event) => {
    if (event.repeat) {
      if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') input.softDrop = true;
      return;
    }
    switch (event.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        input.steer = -1;
        event.preventDefault();
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        input.steer = 1;
        event.preventDefault();
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        input.softDrop = true;
        event.preventDefault();
        break;
      case ' ':
        input.hardDrop = true;
        event.preventDefault();
        break;
      case 'Enter':
        input.enter = true;
        break;
      case 'Escape':
        input.escape = true;
        break;
      case 'h':
      case 'H':
      case '?':
        input.help = true;
        break;
      case 'r':
      case 'R':
        input.restart = true;
        break;
      default:
        break;
    }
  };
  const onKeyUp = (event) => {
    if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') input.softDrop = false;
  };
  const onPointerMove = (event) => {
    const p = toCanvas(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseMovedAt = performance.now();
    const pitch = CONFIG.cell + CONFIG.gap;
    const col = Math.floor((p.x - CONFIG.boardX) / pitch);
    const row = Math.floor((p.y - CONFIG.boardY) / pitch);
    input.mouseCol = row >= 0 && row < CONFIG.rows && col >= 0 && col < CONFIG.cols ? col : null;
  };
  const onPointerDown = (event) => {
    const p = toCanvas(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.clicked = { x: p.x, y: p.y };
    onPointerMove(event);
  };
  const onPointerLeave = () => {
    input.mouseCol = null;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerleave', onPointerLeave);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerleave', onPointerLeave);
  };
}
