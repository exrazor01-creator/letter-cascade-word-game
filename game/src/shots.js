// LETTER CASCADE — screenshot scenes behind ?shot=start|play|action|end.
// Each scene plays the real simulation forward from a fresh world, with
// scripted letter drops (the same spawn/land/gravity code the player
// triggers), so the frame is what a short session really looks like and
// the same seed always gives the same frame. No scene is faked or drawn
// by hand: words are spelled with the real tapTile/submitWord calls.
import { CONFIG, SCREENS } from './config.js';
import { step, tapTile, submitWord } from './board.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 8;

function idleInput() {
  return { steer: 0, softDrop: false, hardDrop: false, mouseCol: null };
}

function runSeconds(world, seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) step(world, idleInput());
}

function hardDrop(world) {
  const input = idleInput();
  input.hardDrop = true;
  step(world, input);
}

/** Hard-drop `count` random letters into `columns`, round-robin, to
 * build a visible pile for the shot without disturbing scripted words. */
function pileRandom(world, columns, count) {
  for (let i = 0; i < count; i += 1) {
    if (!world.falling) step(world, idleInput());
    if (!world.falling) return;
    const col = columns[i % columns.length];
    if (!world.grid[world.falling.row][col]) world.falling.col = col;
    hardDrop(world);
  }
}

/**
 * Drop one scripted letter into `col`. The falling letter becomes the
 * scripted one — the next piece in a staged demo is chosen, exactly as a
 * player choosing where it lands — and then it falls through the real
 * hard-drop, land and spawn code. `nextLetter` is queued at the same
 * time, so the following drop's letter is already falling when this one
 * lands.
 */
function dropScripted(world, letter, col, golden, nextLetter, nextGolden) {
  if (!world.falling) {
    world.next = { letter, golden };
    step(world, idleInput());
  }
  if (world.falling && world.falling.letter !== letter) {
    world.falling = { letter, golden, col: world.falling.col, row: world.falling.row, y: world.falling.row };
  }
  if (!world.falling) return;
  if (nextLetter) world.next = { letter: nextLetter, golden: !!nextGolden };
  if (!world.grid[world.falling.row][col]) world.falling.col = col;
  hardDrop(world);
}

/** Spell `word` across the bottom row, starting at `startCol`. */
function spellRow(world, word, startCol, goldenAt = -1) {
  const letters = word.split('');
  for (let i = 0; i < letters.length; i += 1) {
    const next = i + 1 < letters.length ? letters[i + 1] : null;
    dropScripted(world, letters[i], startCol + i, i === goldenAt, next, next !== null && i + 1 === goldenAt);
  }
}

/** Select the bottom-row word starting at `startCol` with `length` tiles. */
function selectRowWord(world, startCol, length) {
  for (let i = 0; i < length; i += 1) {
    tapTile(world, CONFIG.rows - 1, startCol + i);
  }
}

/** Stage `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  world.started = true;
  if (name === 'play') {
    runSeconds(world, PLAY_SECONDS);
    pileRandom(world, [0, 5, 6], 6);
    spellRow(world, 'WORD', 1);
    selectRowWord(world, 1, 4);
    return { screen: SCREENS.PLAY };
  }
  if (name === 'action') {
    runSeconds(world, PLAY_SECONDS);
    // CASCADE across the whole bottom row, STAR stacked right above it.
    spellRow(world, 'CASCADE', 0, 3);
    spellRow(world, 'STAR', 1);
    selectRowWord(world, 0, 7);
    submitWord(world);
    // The cascade drops STAR to the bottom row; spell it too for a chain.
    selectRowWord(world, 1, 4);
    submitWord(world);
    // A fresh pile under the score, so the frame reads as mid-round.
    pileRandom(world, [0, 1, 2, 3, 4, 5, 6], 7);
    return { screen: SCREENS.PLAY };
  }
  if (name === 'end') {
    runSeconds(world, PLAY_SECONDS);
    spellRow(world, 'CASCADE', 0, 3);
    selectRowWord(world, 0, 7);
    submitWord(world);
    pileRandom(world, [0, 1, 2, 3, 4, 5, 6], 5);
    // Let the clock run out: a real time-up game over with a real score.
    world.elapsed = CONFIG.roundSeconds - 0.05;
    let guard = 0;
    while (!world.gameOver && guard < 60) {
      step(world, idleInput());
      guard += 1;
    }
    return { screen: SCREENS.GAMEOVER };
  }
  // start: title over a live board — letters already raining and piling.
  // The clock is reset so the cover shows a fresh 2:00 round.
  runSeconds(world, START_SECONDS);
  pileRandom(world, [0, 1, 2, 3, 4, 5, 6], 10);
  world.elapsed = 0;
  world.timeLeft = CONFIG.roundSeconds;
  return { screen: SCREENS.TITLE };
}

export { SCREENS };
