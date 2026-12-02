// LETTER CASCADE — everything the player sees, drawn on one canvas.
// One job: turn the world into pixels. No rules live here.
import { CONFIG, COLORS, lengthMultiplier } from './config.js';
import { selectionScore, selectionState, selectionWord, pileHeight, isSelected } from './board.js';

const PITCH = CONFIG.cell + CONFIG.gap;
const BOARD_W = CONFIG.cols * PITCH - CONFIG.gap;
const BOARD_H = CONFIG.rows * PITCH - CONFIG.gap;

// Clickable rectangles, shared with main.js hit-testing.
export const BUTTONS = {
  spell: { x: 893, y: 318, w: 323, h: 62 },
  start: { x: 490, y: 556, w: 300, h: 64 },
  again: { x: 490, y: 512, w: 300, h: 64 },
  help: { x: 1196, y: 14, w: 60, h: 44 },
  sound: { x: 1128, y: 14, w: 60, h: 44 },
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function tileCenter(row, col) {
  return {
    x: CONFIG.boardX + col * PITCH + CONFIG.cell / 2,
    y: CONFIG.boardY + row * PITCH + CONFIG.cell / 2,
  };
}

function drawTile(ctx, x, y, size, letter, value, golden, state) {
  // state: 'locked' | 'falling' | 'selected' | 'next'
  const edge = golden ? COLORS.goldenEdge : state === 'selected' ? COLORS.selectedEdge
    : state === 'falling' ? COLORS.fallingEdge : COLORS.tileEdge;
  const fill = golden ? '#ffe9a3' : state === 'selected' ? '#c9ffe9'
    : state === 'falling' ? '#cdeffd' : '#ffe3a1';
  const grad = ctx.createLinearGradient(x, y, x, y + size);
  grad.addColorStop(0, fill);
  grad.addColorStop(1, golden ? '#ffd166' : state === 'falling' ? '#8ecae6' : '#ffc94d');
  ctx.fillStyle = grad;
  rr(ctx, x, y, size, size, 10);
  ctx.fill();
  ctx.lineWidth = state === 'selected' ? 4 : 2.5;
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.fillStyle = COLORS.tileText;
  ctx.font = `800 ${Math.round(size * 0.56)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, x + size / 2, y + size / 2 + 1);
  ctx.font = `700 ${Math.round(size * 0.2)}px system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(String(value), x + size - 6, y + size - 4);
  if (golden) {
    ctx.font = `${Math.round(size * 0.26)}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('★', x + 5, y + 3);
  }
}

function drawPanel(ctx, x, y, w, h, title) {
  ctx.fillStyle = COLORS.panel;
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();
  if (title) {
    ctx.fillStyle = COLORS.accent;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title.toUpperCase(), x + 18, y + 28);
  }
}

export function draw(ctx, world, screen, opts) {
  const { muted } = opts;
  ctx.save();
  if (world.shake > 0) {
    const mag = world.shake * 7;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  // Background: deep violet with a soft radial glow behind the board.
  const bg = ctx.createLinearGradient(0, 0, 0, CONFIG.height);
  bg.addColorStop(0, COLORS.bg);
  bg.addColorStop(1, COLORS.bgDeep);
  ctx.fillStyle = bg;
  ctx.fillRect(-20, -20, CONFIG.width + 40, CONFIG.height + 40);
  const glow = ctx.createRadialGradient(640, 380, 60, 640, 380, 520);
  glow.addColorStop(0, 'rgba(179,136,255,0.16)');
  glow.addColorStop(1, 'rgba(179,136,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

  drawHud(ctx, world, muted);
  drawLeftPanel(ctx, world);
  drawBoard(ctx, world);
  drawRightPanel(ctx, world);
  drawParticles(ctx, world);
  drawPopups(ctx, world);
  if (world.elapsed < world.messageUntil && world.message) drawMessage(ctx, world);
  if (screen === 'title') drawTitle(ctx, world);
  if (screen === 'gameover') drawGameOver(ctx, world);
  if (opts.showHelp) drawHelp(ctx);
  ctx.restore();
}

function drawHud(ctx, world, muted) {
  ctx.fillStyle = COLORS.text;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('LETTER CASCADE', 24, 46);
  ctx.fillStyle = COLORS.accent;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('spell words from falling letters', 24, 68);
  // Score, centre.
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SCORE', 640, 26);
  ctx.fillStyle = COLORS.text;
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(String(world.score), 640, 64);
  // Timer, right.
  const urgent = world.timeLeft <= 15 && world.started && !world.gameOver;
  ctx.fillStyle = urgent ? COLORS.bad : COLORS.dim;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('TIME', 1096, 26);
  ctx.fillStyle = urgent ? COLORS.bad : COLORS.text;
  ctx.font = '900 40px system-ui, sans-serif';
  const t = Math.ceil(world.timeLeft);
  ctx.fillText(`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, 1096, 64);
  // Sound + help buttons.
  for (const [key, b] of [['sound', BUTTONS.sound], ['help', BUTTONS.help]]) {
    ctx.fillStyle = COLORS.panel;
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.stroke();
    ctx.fillStyle = COLORS.text;
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(key === 'sound' ? (muted ? '🔇' : '🔊') : '?', b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}

function drawLeftPanel(ctx, world) {
  drawPanel(ctx, 24, 96, 366, 580, 'Next letter');
  // The next tile, big.
  const n = world.next;
  drawTile(ctx, 60, 140, 84, n.letter, CONFIG.letterValues[n.letter], n.golden, 'next');
  ctx.fillStyle = COLORS.dim;
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(n.golden ? 'Golden — worth double!' : 'Steer it with ← → or the mouse,', 164, 168);
  ctx.fillText(n.golden ? '' : 'drop it fast with Space.', 164, 190);
  // Best word.
  ctx.fillStyle = COLORS.accent;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('BEST WORD', 42, 282);
  ctx.fillStyle = world.bestWord ? COLORS.text : COLORS.faint;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(world.bestWord ? world.bestWord.toUpperCase() : '—', 42, 322);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillText(world.bestWord ? `worth ${world.bestWordScore} points` : 'spell a word to set one', 42, 346);
  // Stats.
  const stats = [
    ['WORDS SPELLED', String(world.wordsSpelled)],
    ['LONGEST WORD', world.longestWord ? world.longestWord.toUpperCase() : '—'],
    ['LETTERS CLEARED', String(world.totalCleared)],
  ];
  let y = 396;
  for (const [label, value] of stats) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, 42, y);
    ctx.fillStyle = COLORS.text;
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, 372, y);
    y += 34;
  }
  // Combo meter.
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('COMBO', 42, 522);
  const comboW = 330;
  const frac = world.combo > 0 ? Math.max(0, world.comboTimer / CONFIG.comboWindowSeconds) : 0;
  ctx.fillStyle = COLORS.cell;
  rr(ctx, 42, 534, comboW, 16, 8);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = world.combo >= 3 ? COLORS.warn : COLORS.good;
    rr(ctx, 42, 534, Math.max(16, comboW * frac), 16, 8);
    ctx.fill();
  }
  ctx.fillStyle = world.combo > 1 ? COLORS.good : COLORS.faint;
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText(world.combo > 1 ? `×${Math.min(world.combo, 5)} CHAIN!` : 'spell fast to chain words', 42, 584);
  // Mini how-to.
  ctx.fillStyle = COLORS.dim;
  ctx.font = '400 14px system-ui, sans-serif';
  ctx.fillText('How to play: tap tiles in a path to', 42, 626);
  ctx.fillText('spell a word, then Enter or SPELL.', 42, 648);
  ctx.fillText('Press H for the full rules.', 42, 668);
}

function drawBoard(ctx, world) {
  // Board well.
  ctx.fillStyle = COLORS.board;
  rr(ctx, CONFIG.boardX - 10, CONFIG.boardY - 10, BOARD_W + 20, BOARD_H + 20, 16);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();
  // Pile danger: glow the well's top edge when the pile runs high.
  const pile = pileHeight(world);
  if (pile >= 8) {
    ctx.fillStyle = 'rgba(255,107,107,0.25)';
    ctx.fillRect(CONFIG.boardX, CONFIG.boardY, BOARD_W, 6);
  }
  // Cells.
  for (let row = 0; row < CONFIG.rows; row += 1) {
    for (let col = 0; col < CONFIG.cols; col += 1) {
      const x = CONFIG.boardX + col * PITCH;
      const y = CONFIG.boardY + row * PITCH;
      ctx.fillStyle = COLORS.cell;
      rr(ctx, x, y, CONFIG.cell, CONFIG.cell, 8);
      ctx.fill();
    }
  }
  // Ghost column for the falling letter.
  if (world.falling) {
    const f = world.falling;
    ctx.fillStyle = 'rgba(142,202,230,0.10)';
    ctx.fillRect(CONFIG.boardX + f.col * PITCH, CONFIG.boardY, CONFIG.cell, BOARD_H);
  }
  // Locked tiles.
  for (let row = 0; row < CONFIG.rows; row += 1) {
    for (let col = 0; col < CONFIG.cols; col += 1) {
      const tile = world.grid[row][col];
      if (!tile) continue;
      const selected = isSelected(world, row, col);
      drawTile(
        ctx,
        CONFIG.boardX + col * PITCH,
        CONFIG.boardY + row * PITCH,
        CONFIG.cell,
        tile.letter,
        CONFIG.letterValues[tile.letter],
        tile.golden,
        selected ? 'selected' : 'locked',
      );
    }
  }
  // Selection path.
  if (world.selection.length > 1) {
    ctx.strokeStyle = 'rgba(126,240,193,0.9)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    world.selection.forEach((s, i) => {
      const c = tileCenter(s.row, s.col);
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
  }
  // Falling letter.
  if (world.falling) {
    const f = world.falling;
    drawTile(
      ctx,
      CONFIG.boardX + f.col * PITCH,
      CONFIG.boardY + f.y * PITCH,
      CONFIG.cell,
      f.letter,
      CONFIG.letterValues[f.letter],
      f.golden,
      'falling',
    );
  }
  // Word preview strip under the board.
  const word = selectionWord(world);
  const state = selectionState(world);
  ctx.fillStyle = COLORS.panel;
  rr(ctx, CONFIG.boardX - 10, CONFIG.boardY + BOARD_H + 14, BOARD_W + 20, 44, 10);
  ctx.fill();
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (word.length === 0) {
    ctx.fillStyle = COLORS.faint;
    ctx.fillText('tap tiles to spell a word…', 640, CONFIG.boardY + BOARD_H + 36);
  } else {
    ctx.fillStyle = state === 'valid' ? COLORS.good : state === 'dead' ? COLORS.bad : COLORS.text;
    const pts = selectionScore(world);
    const showPts = pts > 0 && state !== 'dead';
    ctx.fillText(`${word.toUpperCase()}${showPts ? `  ·  ${pts} pts` : ''}`, 640, CONFIG.boardY + BOARD_H + 36);
  }
}

function drawRightPanel(ctx, world) {
  drawPanel(ctx, 853, 96, 403, 580, 'Your word');
  const word = selectionWord(world);
  const state = selectionState(world);
  // Big word display.
  ctx.fillStyle = word.length === 0 ? COLORS.faint : COLORS.text;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const shown = word.length === 0 ? '—' : word.toUpperCase();
  ctx.fillText(shown.length > 10 ? `${shown.slice(0, 10)}…` : shown, 1054, 208);
  // Validity line.
  const verdict =
    state === 'valid' ? '✓ A real word — spell it!'
    : state === 'prefix' ? '…could grow into a word'
    : state === 'dead' ? '✗ No word starts this way'
    : state === 'short' ? 'Needs 3+ letters'
    : 'Tap tiles on the board';
  ctx.fillStyle = state === 'valid' ? COLORS.good : state === 'dead' ? COLORS.bad : COLORS.dim;
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(verdict, 1054, 244);
  // Points preview.
  const pts = selectionScore(world);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillText(
    state === 'dead' ? 'Try a different path — no word starts this way'
    : pts > 0 ? `Worth ${pts} points · ×${lengthMultiplier(word.length)} length bonus`
    : 'Longer words pay more per letter',
    1054, 272,
  );
  // SPELL button.
  const b = BUTTONS.spell;
  const canSpell = state === 'valid';
  ctx.fillStyle = canSpell ? COLORS.good : COLORS.cell;
  rr(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = canSpell ? COLORS.selectedEdge : COLORS.cellEdge;
  ctx.stroke();
  ctx.fillStyle = canSpell ? '#06281a' : COLORS.faint;
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPELL IT  ⏎', b.x + b.w / 2, b.y + b.h / 2 + 1);
  // Pile meter.
  const pile = pileHeight(world);
  ctx.fillStyle = COLORS.accent;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('PILE HEIGHT', 871, 438);
  const frac = pile / CONFIG.rows;
  ctx.fillStyle = COLORS.cell;
  rr(ctx, 871, 450, 367, 16, 8);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = frac >= 0.8 ? COLORS.bad : frac >= 0.6 ? COLORS.warn : COLORS.good;
    rr(ctx, 871, 450, Math.max(16, 367 * frac), 16, 8);
    ctx.fill();
  }
  ctx.fillStyle = frac >= 0.8 ? COLORS.bad : COLORS.dim;
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillText(frac >= 0.8 ? 'Danger! The pile is near the ceiling.' : 'If the pile hits the ceiling, the round ends.', 871, 494);
  // Controls.
  ctx.fillStyle = COLORS.accent;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('CONTROLS', 871, 534);
  const controls = [
    ['← → / A D', 'steer the falling letter'],
    ['↓ / S', 'drop faster'],
    ['Space', 'slam it down'],
    ['Click tiles', 'spell a word, in a path'],
    ['Enter', 'spell the word'],
    ['Esc', 'clear the word'],
    ['H', 'full rules'],
  ];
  let y = 556;
  ctx.font = '400 13px system-ui, sans-serif';
  for (const [key, desc] of controls) {
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'left';
    ctx.fillText(key, 871, y);
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(desc, 1000, y);
    y += 19;
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of world.popups) {
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.fillStyle = p.color;
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

function drawMessage(ctx, world) {
  const bad = world.flash && world.flash.kind === 'bad';
  ctx.font = '800 22px system-ui, sans-serif';
  const w = ctx.measureText(world.message).width + 48;
  const x = 640 - w / 2;
  const y = 330;
  ctx.fillStyle = bad ? 'rgba(60,16,24,0.92)' : 'rgba(16,40,28,0.92)';
  rr(ctx, x, y, w, 52, 12);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = bad ? COLORS.bad : COLORS.good;
  ctx.stroke();
  ctx.fillStyle = bad ? '#ffb3b3' : '#c9ffe9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.message, 640, y + 27);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10,7,24,0.72)';
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  const x = 290;
  const y = 78;
  const w = 700;
  const h = 556;
  ctx.fillStyle = COLORS.panel;
  rr(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.accent;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('A WORD GAME WITH A TWIST', 640, y + 44);
  ctx.fillStyle = COLORS.text;
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText('LETTER CASCADE', 640, y + 108);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '400 18px system-ui, sans-serif';
  ctx.fillText('Letters rain down and pile up. You spell words', 640, y + 142);
  ctx.fillText('out of the pile before it hits the ceiling.', 640, y + 166);
  const rules = [
    ['🌧', 'Letters fall, one at a time. Steer each one as it drops.'],
    ['👆', 'Tap tiles in a path to spell a word — 3 letters or more.'],
    ['✨', 'A real word clears its tiles; the pile above cascades down.'],
    ['⚡', 'Spell fast to chain combos. Longer words pay a bigger bonus.'],
    ['★', 'Golden tiles are worth double. Rare letters pay the most.'],
    ['⏱', '120 seconds. If the pile touches the ceiling, the round ends.'],
  ];
  let ry = y + 208;
  ctx.textAlign = 'left';
  for (const [icon, line] of rules) {
    ctx.font = '400 22px system-ui, sans-serif';
    ctx.fillText(icon, x + 44, ry);
    ctx.fillStyle = COLORS.text;
    ctx.font = '400 17px system-ui, sans-serif';
    ctx.fillText(line, x + 82, ry);
    ctx.fillStyle = COLORS.dim;
    ry += 36;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillText('Mouse + keyboard · no install · no network · words from the Cascade wordbook', 640, y + 448);
  const b = BUTTONS.start;
  ctx.fillStyle = COLORS.good;
  rr(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.fill();
  ctx.fillStyle = '#06281a';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('▶  START PLAYING', b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(10,7,24,0.72)';
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  const x = 340;
  const y = 130;
  const w = 600;
  const h = 460;
  ctx.fillStyle = COLORS.panel;
  rr(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(world.gameOverReason.toUpperCase(), 640, y + 46);
  ctx.fillStyle = COLORS.text;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('ROUND OVER', 640, y + 100);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', 640, y + 142);
  ctx.fillStyle = COLORS.text;
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillText(String(world.score), 640, y + 216);
  const rows = [
    ['Words spelled', String(world.wordsSpelled)],
    ['Best word', world.bestWord ? `${world.bestWord.toUpperCase()} (+${world.bestWordScore})` : '—'],
    ['Longest word', world.longestWord ? world.longestWord.toUpperCase() : '—'],
    ['Letters cleared', String(world.totalCleared)],
    ['Golden tiles cleared', String(world.goldenCleared)],
  ];
  let ry = y + 246;
  ctx.font = '400 18px system-ui, sans-serif';
  for (const [label, value] of rows) {
    ctx.fillStyle = COLORS.dim;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 60, ry);
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w - 60, ry);
    ry += 28;
  }
  const b = BUTTONS.again;
  ctx.fillStyle = COLORS.good;
  rr(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.fill();
  ctx.fillStyle = '#06281a';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('↻  PLAY AGAIN  (R)', b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,7,24,0.78)';
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  const x = 300;
  const y = 40;
  const w = 680;
  const h = 640;
  ctx.fillStyle = COLORS.panel;
  rr(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', 640, y + 52);
  const lines = [
    ['The twist', 'Most word games hand you letters. Here letters fall like rain and pile up — you spell words out of the pile itself, while it keeps growing.'],
    ['Steer the rain', 'Nudge each letter left or right (← → or A/D, or hover the mouse over a column) and slam it down with Space.'],
    ['Spell a word', 'Click tiles in a connected path — up, down, sideways or diagonal — to spell a word of 3 or more letters, then press Enter or SPELL IT.'],
    ['Clear & cascade', 'A real word vanishes and everything above it tumbles down. Quick follow-up words chain a combo multiplier, up to ×5.'],
    ['Scoring', 'Letters pay their Scrabble-style value, golden ★ tiles pay double, and longer words earn a bigger length bonus (up to ×3).'],
    ['The end', 'The round lasts 120 seconds. If a new letter cannot enter because the pile touched the ceiling, the round ends early.'],
    ['The wordbook', 'A word counts when it is in the Cascade wordbook — about 1,700 common English words. If it is not there, it is not a word here.'],
  ];
  let ly = y + 92;
  ctx.textAlign = 'left';
  for (const [head, body] of lines) {
    ctx.fillStyle = COLORS.accent;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(head, x + 40, ly);
    ctx.fillStyle = COLORS.text;
    ctx.font = '400 14px system-ui, sans-serif';
    const wrapped = wrapText(ctx, body, w - 80);
    for (const part of wrapped) {
      ctx.fillText(part, x + 40, ly + 20);
      ly += 18;
    }
    ly += 28;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillText('Press H, Esc, or click anywhere to close', 640, y + h - 22);
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}
