// LETTER CASCADE — the board: the falling letter, the pile, gravity,
// word selection and scoring. One job: the rules, no drawing, no input.
import { CONFIG, lengthMultiplier } from './config.js';
import { isPrefix, isWord } from './words.js';
import { mulberry32, weightedPick } from './random.js';

export const STEP = 1 / 60;

export function createWorld(seed) {
  const rand = mulberry32(seed);
  return {
    seed,
    rand,
    // grid[row][col]: null, or { letter, golden } — row 0 is the top.
    grid: Array.from({ length: CONFIG.rows }, () => Array(CONFIG.cols).fill(null)),
    falling: null, // { letter, golden, col, row, y } — y is a float for smooth fall
    next: drawLetter(rand),
    queue: [],
    timeLeft: CONFIG.roundSeconds,
    elapsed: 0,
    fallTimer: 0,
    score: 0,
    wordsSpelled: 0,
    bestWord: '',
    bestWordScore: 0,
    longestWord: '',
    combo: 0,
    comboTimer: 0,
    lastClearAt: -99,
    selection: [], // [{ row, col }] in the order tapped
    shake: 0,
    flash: null, // { kind: 'good' | 'bad', until }
    message: '',
    messageUntil: 0,
    particles: [], // { x, y, vx, vy, life, maxLife, color, size }
    popups: [], // { x, y, text, life, color }
    gameOver: false,
    gameOverReason: '',
    started: false,
    totalCleared: 0,
    goldenCleared: 0,
  };
}

function drawLetter(rand) {
  const letter = weightedPick(CONFIG.letterWeights, rand);
  const golden = rand() < CONFIG.goldenChance;
  return { letter, golden };
}

/** The column a new letter spawns over: the emptiest column wins. */
function spawnColumn(world) {
  let bestCol = 0;
  let bestHeight = Infinity;
  const order = [...Array(CONFIG.cols).keys()];
  // Shuffle the order so ties break differently each spawn.
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(world.rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const col of order) {
    const height = columnHeight(world, col);
    if (height < bestHeight) {
      bestHeight = height;
      bestCol = col;
    }
  }
  return bestCol;
}

export function columnHeight(world, col) {
  let height = 0;
  for (let row = CONFIG.rows - 1; row >= 0; row -= 1) {
    if (world.grid[row][col]) height += 1;
    else break;
  }
  return height;
}

export function pileHeight(world) {
  let max = 0;
  for (let col = 0; col < CONFIG.cols; col += 1) {
    max = Math.max(max, columnHeight(world, col));
  }
  return max;
}

export function spawnFalling(world) {
  const col = spawnColumn(world);
  if (world.grid[0][col]) {
    // The pile reached the ceiling: the round ends.
    endGame(world, 'The pile hit the ceiling!');
    return;
  }
  world.falling = { ...world.next, col, row: 0, y: 0 };
  world.next = drawLetter(world.rand);
  world.fallTimer = 0;
}

export function fallIntervalMs(world) {
  const progress = 1 - world.timeLeft / CONFIG.roundSeconds;
  return CONFIG.fallStartMs + (CONFIG.fallEndMs - CONFIG.fallStartMs) * progress;
}

function landFalling(world) {
  const f = world.falling;
  if (!f) return;
  world.grid[f.row][f.col] = { letter: f.letter, golden: f.golden };
  burst(world, f.col, f.row, f.golden ? '#ffe066' : '#8ecae6', 6);
  world.falling = null;
  if (!world.gameOver) spawnFalling(world);
}

/** One fixed simulation step (60 Hz). `input` is the frame's control state. */
export function step(world, input) {
  if (!world.started || world.gameOver) return;
  world.elapsed += STEP;
  world.timeLeft = Math.max(0, CONFIG.roundSeconds - world.elapsed);
  if (world.timeLeft <= 0) {
    endGame(world, 'Time!');
    return;
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - STEP * 3);
  if (world.comboTimer > 0) {
    world.comboTimer -= STEP;
    if (world.comboTimer <= 0) world.combo = 0;
  }
  updateParticles(world);
  updatePopups(world);

  const f = world.falling;
  if (!f) {
    spawnFalling(world);
    return;
  }
  // Steering: arrows / A-D nudge the falling letter, one column per press.
  if (input.steer !== 0) {
    const target = Math.max(0, Math.min(CONFIG.cols - 1, f.col + input.steer));
    if (target !== f.col && !world.grid[f.row][target]) {
      f.col = target;
      input.steer = 0;
    }
  }
  // Mouse steers the falling letter toward the hovered column.
  if (input.mouseCol !== undefined && input.mouseCol !== null) {
    const target = Math.max(0, Math.min(CONFIG.cols - 1, input.mouseCol));
    if (target !== f.col && !world.grid[f.row][target]) f.col = target;
  }
  const interval = fallIntervalMs(world) / 1000;
  const speed = input.softDrop ? interval / 4 : interval;
  world.fallTimer += STEP;
  if (world.fallTimer >= speed) {
    world.fallTimer = 0;
    const nextRow = f.row + 1;
    if (nextRow >= CONFIG.rows || world.grid[nextRow][f.col]) {
      landFalling(world);
    } else {
      f.row = nextRow;
    }
  }
  f.y = f.row;
  if (input.hardDrop) {
    input.hardDrop = false;
    while (f.row + 1 < CONFIG.rows && !world.grid[f.row + 1][f.col]) f.row += 1;
    f.y = f.row;
    landFalling(world);
  }
}

// ---- selection and spelling ----

export function cellAt(world, row, col) {
  if (row < 0 || row >= CONFIG.rows || col < 0 || col >= CONFIG.cols) return null;
  return world.grid[row][col];
}

export function isSelected(world, row, col) {
  return world.selection.some((s) => s.row === row && s.col === col);
}

function adjacent(a, b) {
  return Math.abs(a.row - b.row) <= 1 && Math.abs(a.col - b.col) <= 1;
}

/** Tap a tile: start, extend, or trim the current word path. */
export function tapTile(world, row, col) {
  if (world.gameOver || !world.started) return;
  const tile = cellAt(world, row, col);
  if (!tile) return;
  const sel = world.selection;
  const at = sel.findIndex((s) => s.row === row && s.col === col);
  if (at >= 0) {
    // Tapping a tile already in the word trims the path back to it.
    world.selection = sel.slice(0, at + 1);
    return;
  }
  if (sel.length === 0) {
    world.selection = [{ row, col }];
    return;
  }
  const last = sel[sel.length - 1];
  if (adjacent(last, { row, col })) {
    world.selection = [...sel, { row, col }];
  }
}

export function selectionWord(world) {
  return world.selection.map((s) => world.grid[s.row][s.col].letter).join('');
}

export function selectionScore(world) {
  const word = selectionWord(world);
  if (word.length < CONFIG.minWordLength) return 0;
  let sum = 0;
  let golden = 0;
  for (const s of world.selection) {
    const tile = world.grid[s.row][s.col];
    const value = CONFIG.letterValues[tile.letter] || 1;
    sum += tile.golden ? value * 2 : value;
    if (tile.golden) golden += 1;
  }
  const comboMult = world.combo > 0 ? Math.min(world.combo + 1, 5) : 1;
  return Math.round(sum * lengthMultiplier(word.length) * comboMult);
}

export function selectionState(world) {
  const word = selectionWord(world);
  if (word.length === 0) return 'empty';
  if (word.length < CONFIG.minWordLength) return 'short';
  if (isWord(word)) return 'valid';
  if (isPrefix(word)) return 'prefix';
  return 'dead';
}

/** Submit the selected word. Returns 'valid' | 'invalid' | 'short' | 'empty'. */
export function submitWord(world) {
  const state = selectionState(world);
  if (state === 'empty') return 'empty';
  if (state !== 'valid') {
    world.shake = 1;
    world.flash = { kind: 'bad', until: world.elapsed + 0.6 };
    world.message = state === 'short' ? 'Words need 3+ letters!' : `"${selectionWord(world)}" is not in the wordbook.`;
    world.messageUntil = world.elapsed + 1.6;
    world.selection = [];
    return state === 'short' ? 'short' : 'invalid';
  }
  const word = selectionWord(world);
  const points = selectionScore(world);
  // Chain bonus: a quick second word pays more.
  const chained = world.elapsed - world.lastClearAt <= CONFIG.comboWindowSeconds;
  world.combo = chained ? world.combo + 1 : 1;
  world.comboTimer = CONFIG.comboWindowSeconds;
  world.lastClearAt = world.elapsed;
  world.score += points;
  world.wordsSpelled += 1;
  world.totalCleared += world.selection.length;
  let golden = 0;
  for (const s of world.selection) {
    const tile = world.grid[s.row][s.col];
    if (tile.golden) golden += 1;
    burst(world, s.col, s.row, tile.golden ? '#ffe066' : '#7ef0c1', 10);
  }
  world.goldenCleared += golden;
  const mid = world.selection[Math.floor(world.selection.length / 2)];
  addPopup(world, mid.col, mid.row, `+${points}`, '#7ef0c1');
  if (word.length > world.longestWord.length) world.longestWord = word;
  if (points > world.bestWordScore) {
    world.bestWord = word;
    world.bestWordScore = points;
  }
  world.message = word.length >= 6 ? `"${word}" — a beauty! +${points}` : `"${word}" +${points}`;
  world.messageUntil = world.elapsed + 1.6;
  world.flash = { kind: 'good', until: world.elapsed + 0.5 };
  // Clear the tiles, then let everything above cascade down.
  for (const s of world.selection) world.grid[s.row][s.col] = null;
  world.selection = [];
  applyGravity(world);
  return 'valid';
}

export function applyGravity(world) {
  for (let col = 0; col < CONFIG.cols; col += 1) {
    let write = CONFIG.rows - 1;
    for (let row = CONFIG.rows - 1; row >= 0; row -= 1) {
      if (world.grid[row][col]) {
        if (write !== row) {
          world.grid[write][col] = world.grid[row][col];
          world.grid[row][col] = null;
        }
        write -= 1;
      }
    }
  }
}

export function clearSelection(world) {
  world.selection = [];
}

function endGame(world, reason) {
  world.gameOver = true;
  world.gameOverReason = reason;
  world.falling = null;
  world.selection = [];
}

function burst(world, col, row, color, count) {
  const pitch = CONFIG.cell + CONFIG.gap;
  const cx = CONFIG.boardX + col * pitch + CONFIG.cell / 2;
  const cy = CONFIG.boardY + row * pitch + CONFIG.cell / 2;
  for (let i = 0; i < count; i += 1) {
    const angle = world.rand() * Math.PI * 2;
    const speed = 60 + world.rand() * 160;
    world.particles.push({
      x: cx, y: cy,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
      life: 0.5 + world.rand() * 0.5, maxLife: 1,
      color, size: 3 + world.rand() * 4,
    });
  }
}

function addPopup(world, col, row, text, color) {
  const pitch = CONFIG.cell + CONFIG.gap;
  world.popups.push({
    x: CONFIG.boardX + col * pitch + CONFIG.cell / 2,
    y: CONFIG.boardY + row * pitch,
    text, life: 1.1, color,
  });
}

function updateParticles(world) {
  for (const p of world.particles) {
    p.life -= STEP;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.vy += 260 * STEP;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

function updatePopups(world) {
  for (const p of world.popups) {
    p.life -= STEP;
    p.y -= 42 * STEP;
  }
  world.popups = world.popups.filter((p) => p.life > 0);
}
