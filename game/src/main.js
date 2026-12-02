// LETTER CASCADE — the entry point: the loop, the screens, clicks and
// keys, and the ?shot= scenes. One job: glue the modules together.
import { CONFIG } from './config.js';
import { createWorld, step, tapTile, submitWord, clearSelection, selectionWord, STEP } from './board.js';
import { createInput, attachInput } from './input.js';
import { createAudio } from './audio.js';
import { draw, BUTTONS } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || (Date.now() % 2147483647)) || 1;
const shotName = params.get('shot');

const audio = createAudio();
const input = createInput();

function fitCanvas() {
  const scale = Math.min(window.innerWidth / CONFIG.width, window.innerHeight / CONFIG.height);
  canvas.style.width = `${Math.floor(CONFIG.width * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.height * scale)}px`;
}
function toCanvas(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * CONFIG.width,
    y: ((event.clientY - rect.top) / rect.height) * CONFIG.height,
  };
}
attachInput(canvas, input, toCanvas);
window.addEventListener('resize', fitCanvas);
fitCanvas();

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

function boardCell(point) {
  const pitch = CONFIG.cell + CONFIG.gap;
  const col = Math.floor((point.x - CONFIG.boardX) / pitch);
  const row = Math.floor((point.y - CONFIG.boardY) / pitch);
  if (row < 0 || row >= CONFIG.rows || col < 0 || col >= CONFIG.cols) return null;
  const lx = point.x - (CONFIG.boardX + col * pitch);
  const ly = point.y - (CONFIG.boardY + row * pitch);
  if (lx > CONFIG.cell || ly > CONFIG.cell) return null;
  return { row, col };
}

let world = createWorld(seed);
let screen = 'title';
let showHelp = false;
let muted = false;
let lastTileCount = 0;
let lastSecond = -1;
let lastStatus = '';
// Time-based accumulator: the simulation advances in fixed 1/60 s steps
// but the number of steps per frame follows the real clock, so the game
// runs at true speed on any display refresh rate.
let lastTime = null;
let acc = 0;
const STEP_SECONDS = STEP;

function tileCount() {
  let n = 0;
  for (const row of world.grid) for (const cell of row) if (cell) n += 1;
  return n;
}

function startGame() {
  world = createWorld((Date.now() % 2147483647) || 1);
  world.started = true;
  screen = 'play';
  showHelp = false;
  lastTileCount = 0;
  lastSecond = -1;
  audio.start();
}

function setStatus(text) {
  if (text !== lastStatus) {
    lastStatus = text;
    statusEl.textContent = text;
  }
}

function handleClick(point) {
  audio.ensure();
  if (showHelp) {
    showHelp = false;
    return;
  }
  if (inside(point, BUTTONS.sound)) {
    muted = !muted;
    audio.muted = muted;
    return;
  }
  if (inside(point, BUTTONS.help)) {
    showHelp = true;
    return;
  }
  if (screen === 'title') {
    if (inside(point, BUTTONS.start)) startGame();
    return;
  }
  if (screen === 'gameover') {
    if (inside(point, BUTTONS.again)) startGame();
    return;
  }
  // Play screen.
  if (inside(point, BUTTONS.spell)) {
    submitCurrentWord();
    return;
  }
  const cell = boardCell(point);
  if (cell && world.grid[cell.row][cell.col]) {
    const before = selectionWord(world);
    tapTile(world, cell.row, cell.col);
    const after = selectionWord(world);
    if (after.length > before.length) audio.select();
    else if (after.length < before.length) audio.deselect();
  }
}

function submitCurrentWord() {
  const result = submitWord(world);
  if (result === 'valid') audio.valid(world.combo);
  else if (result === 'invalid' || result === 'short') audio.invalid();
}

function frame(now) {
  // One-shot keys.
  if (input.help) {
    input.help = false;
    showHelp = !showHelp;
  }
  if (input.restart) {
    input.restart = false;
    if (screen === 'gameover' || screen === 'play') startGame();
  }
  if (input.clicked) {
    const point = input.clicked;
    input.clicked = null;
    handleClick(point);
  }
  if (screen === 'title' && input.enter) {
    input.enter = false;
    startGame();
  } else if (screen === 'gameover' && input.enter) {
    input.enter = false;
    startGame();
  } else if (screen === 'play' && input.enter) {
    input.enter = false;
    submitCurrentWord();
  }
  if (input.escape) {
    input.escape = false;
    if (showHelp) showHelp = false;
    else clearSelection(world);
  }

  if (screen === 'play') {
    const beforeGameOver = world.gameOver;
    // Mouse steering expires 600 ms after the pointer stops moving, so a
    // resting cursor never hijacks the rain while the player is spelling.
    if (input.mouseCol !== null && performance.now() - input.mouseMovedAt > 600) input.mouseCol = null;
    if (lastTime === null) lastTime = now;
    let dt = (now - lastTime) / 1000;
    lastTime = now;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    let steps = 0;
    while (acc >= STEP_SECONDS && steps < 15) {
      step(world, input);
      acc -= STEP_SECONDS;
      steps += 1;
      // One-shot controls apply to the first step of the frame only.
      input.steer = 0;
      input.hardDrop = false;
      if (world.gameOver) break;
    }
    if (steps >= 15) acc = 0; // drop backlog after a long stall
    input.steer = 0;
    input.hardDrop = false;
    const tiles = tileCount();
    if (tiles > lastTileCount) audio.land();
    lastTileCount = tiles;
    const second = Math.ceil(world.timeLeft);
    if (second !== lastSecond) {
      lastSecond = second;
      if (second <= 10 && second > 0) audio.tick();
    }
    if (world.gameOver && !beforeGameOver) {
      screen = 'gameover';
      audio.gameOver();
    }
    setStatus(`Score ${world.score}. ${Math.ceil(world.timeLeft)} seconds left. ${selectionWord(world) ? `Word: ${selectionWord(world)}.` : ''}`);
  } else {
    input.steer = 0;
    input.hardDrop = false;
  }
  draw(ctx, world, screen, { muted, showHelp });
  requestAnimationFrame(frame);
}

// Screenshot scenes: stage the world once, draw it, and signal readiness.
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  draw(ctx, world, screen, { muted: false, showHelp: false });
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
