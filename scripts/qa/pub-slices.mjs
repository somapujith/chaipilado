// Usage: node scripts/qa/pub-slices.mjs <path> <width> [sliceH] -> .qa-shots/sl-<name>-<w>-<n>.png
import { chromium } from 'playwright-core';
const [path = '/', width = '1280', sliceH = '1100'] = process.argv.slice(2);
const w = +width, H = +sliceH;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ctx = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: w < 700, hasTouch: w < 700 });
const p = await ctx.newPage();
await p.goto('http://localhost:5173' + path, { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
const total = await p.evaluate(() => document.documentElement.scrollHeight);
const name = (path.replace(/[^a-z0-9]+/gi, '_') || 'home');
let n = 0;
for (let y = 0; y < total; y += H) {
  await p.screenshot({ path: `.qa-shots/sl-${name}-${w}-${n}.png`, fullPage: true, clip: { x: 0, y, width: w, height: Math.min(H, total - y) } });
  n++;
}
console.log(name, w, 'total', total, 'slices', n);
await b.close();
