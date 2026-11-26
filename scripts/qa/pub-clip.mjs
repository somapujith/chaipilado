// Usage: node scripts/qa/pub-clip.mjs <path> <width> <selector> <outname> -> screenshot of one element
import { chromium } from 'playwright-core';
const [path, width, sel, out] = process.argv.slice(2);
const w = +width;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ctx = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: w < 700, hasTouch: w < 700 });
const p = await ctx.newPage();
await p.goto('http://localhost:5173' + path, { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
const el = p.locator(sel).first();
await el.scrollIntoViewIfNeeded();
await p.waitForTimeout(300);
await el.screenshot({ path: `.qa-shots/${out}.png` });
await b.close();
