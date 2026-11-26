// Usage: node scripts/qa/smoke.mjs <path> <width> [height] -> prints overflow metrics + saves .qa-shots/<name>.png
import { chromium } from 'playwright-core';
const [path = '/', width = '390', height = '844'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ctx = await b.newContext({ viewport: { width: +width, height: +height }, deviceScaleFactor: 1, isMobile: +width < 700, hasTouch: +width < 700 });
const p = await ctx.newPage();
const errors = [];
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()); });
p.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
await p.goto('http://localhost:5173' + path, { waitUntil: 'networkidle' });
const m = await p.evaluate(() => ({ vw: innerWidth, scrollW: document.documentElement.scrollWidth, overflowX: document.documentElement.scrollWidth > innerWidth, title: document.title }));
const name = (path.replace(/[^a-z0-9]+/gi, '_') || 'home') + '-' + width;
await p.screenshot({ path: `.qa-shots/${name}.png`, fullPage: true });
console.log(JSON.stringify({ path, ...m, consoleIssues: errors.slice(0, 5), shot: `.qa-shots/${name}.png` }));
await b.close();
