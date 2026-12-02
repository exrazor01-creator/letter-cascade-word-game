// LETTER CASCADE — configuration: board, timing, scoring, layout.
// One job: every tunable number and the screen layout live here.
export const CONFIG = {
  width: 1280,
  height: 720,
  cols: 7,
  rows: 10,
  cell: 54,
  gap: 4,
  boardX: 423,
  boardY: 96,
  roundSeconds: 120,
  minWordLength: 3,
  comboWindowSeconds: 5,
  goldenChance: 0.08,
  // Fall speed: one row per interval; speeds up as the round runs down.
  fallStartMs: 700,
  fallEndMs: 300,
  // Letter values, Scrabble-style: rare letters pay more.
  letterValues: {
    A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5,
    L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4,
    W: 4, X: 8, Y: 4, Z: 10,
  },
  // Spawn weights: vowels and common consonants rain most often.
  letterWeights: {
    A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1,
    L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 6, T: 9, U: 4, V: 2,
    W: 2, X: 1, Y: 2, Z: 1,
  },
};

// Length bonus: longer words pay a bigger multiplier on their letter sum.
export function lengthMultiplier(len) {
  if (len >= 7) return 3;
  if (len === 6) return 2.5;
  if (len === 5) return 2;
  if (len === 4) return 1.5;
  return 1;
}

export const SCREENS = { TITLE: 'title', PLAY: 'play', GAMEOVER: 'gameover' };

export const COLORS = {
  bg: '#141126',
  bgDeep: '#0d0a1a',
  panel: '#1e1a38',
  panelEdge: '#3b3370',
  board: '#171233',
  cell: '#221c4a',
  cellEdge: '#332a66',
  tile: '#ffd166',
  tileEdge: '#e0a92e',
  tileText: '#241a05',
  golden: '#ffe066',
  goldenEdge: '#ffb703',
  selected: '#7ef0c1',
  selectedEdge: '#2ec98f',
  falling: '#8ecae6',
  fallingEdge: '#219ebc',
  text: '#f4f1ff',
  dim: '#a49ed1',
  faint: '#6f68a3',
  good: '#7ef0c1',
  bad: '#ff6b6b',
  warn: '#ffb703',
  accent: '#b388ff',
};
