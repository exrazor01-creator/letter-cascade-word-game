// LETTER CASCADE — seeded random numbers, so a screenshot seed replays
// the same rain of letters every time.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one key from a weights object, using `rand` in [0, 1). */
export function weightedPick(weights, rand) {
  let total = 0;
  for (const key of Object.keys(weights)) total += weights[key];
  let roll = rand() * total;
  for (const key of Object.keys(weights)) {
    roll -= weights[key];
    if (roll <= 0) return key;
  }
  return Object.keys(weights)[0];
}
