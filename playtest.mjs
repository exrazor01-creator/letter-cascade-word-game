// Live playtest for Letter Cascade: opens the real game in headless
// Chromium, starts a round, steers and drops letters, taps tiles to
// spell a word, and reports console/page errors plus the game state.
// Assumes `node serve.ts --port 8086` is running.
import { createRequire } from 'node:module';
const require = createRequire('/home/hatch/workspace/makefun/shot-tool/package.json');
const { chromium } = require('playwright');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const browser = await chromium.launch({
  executablePath: '/home/hatch/workspace/makefun/shot-tool/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
await page.goto('http://localhost:8086/index.html?seed=42', { waitUntil: 'load', timeout: 20000 });
await sleep(800);

// Start the round: click the START button (640, 588 in canvas pixels).
await page.mouse.click(640, 588);
await sleep(500);
const state0 = await page.evaluate(() => {
  const c = document.getElementById('game');
  return { started: true, status: document.getElementById('status').textContent };
});
console.log('after start:', JSON.stringify(state0));

// Let letters rain for a few seconds, steering with arrow keys.
for (let i = 0; i < 6; i += 1) {
  await page.keyboard.press('ArrowLeft');
  await sleep(120);
  await page.keyboard.press('ArrowRight');
  await sleep(120);
  await page.keyboard.press('Space');
  await sleep(400);
}
await sleep(3000);
const probe = await page.evaluate(() => {
  // Read the live game state through the canvas pixels is not possible;
  // instead check the status line and that the page is still error-free.
  return { status: document.getElementById('status').textContent };
});
console.log('mid-game status:', JSON.stringify(probe));

// Tap a few board tiles (board starts at 423,96; pitch 58, cell 54).
// Click the bottom row, columns 1-4, then press Enter to submit.
for (const col of [1, 2, 3, 4]) {
  await page.mouse.click(423 + col * 58 + 27, 96 + 9 * 58 + 27);
  await sleep(150);
}
await page.keyboard.press('Enter');
await sleep(600);
const after = await page.evaluate(() => ({ status: document.getElementById('status').textContent }));
console.log('after word attempt:', JSON.stringify(after));
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
