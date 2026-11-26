// Public pages sweep: overflow, console, title, offscreen elements, screenshots at 360/768/1280.
import { chromium } from 'playwright-core';
const PAGES = ['/', '/explore', '/pricing', '/about', '/terms', '/privacy', '/definitely/not/here'];
const WIDTHS = [360, 768, 1280];
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const w of WIDTHS) {
  const ctx = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: w < 700, hasTouch: w < 700 });
  for (const path of PAGES) {
    const p = await ctx.newPage();
    const errs = [];
    p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); });
    p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
    p.on('requestfailed', (r) => errs.push('REQFAIL ' + r.url()));
    await p.goto('http://localhost:5173' + path, { waitUntil: 'networkidle' });
    await p.waitForTimeout(600);
    const m = await p.evaluate(() => {
      const vw = innerWidth;
      const off = [];
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0) continue;
        if (r.right > vw + 1 || r.left < -1) {
          // ignore inside overflow hidden/auto ancestors
          let a = el.parentElement, clipped = false;
          while (a && a !== document.body) { const o = getComputedStyle(a).overflowX; if (o !== 'visible') { clipped = true; break; } a = a.parentElement; }
          if (!clipped) off.push(el.tagName + '.' + String(el.className).slice(0, 40) + ' L' + Math.round(r.left) + ' R' + Math.round(r.right));
        }
      }
      const imgs = [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
      return { scrollW: document.documentElement.scrollWidth, vw, title: document.title, off: off.slice(0, 6), imgs, h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim().slice(0, 50)) };
    });
    const name = (path.replace(/[^a-z0-9]+/gi, '_') || 'home') + '-' + w;
    await p.screenshot({ path: `.qa-shots/pub-${name}.png`, fullPage: true });
    console.log(w, path, JSON.stringify({ ...m, errs: errs.slice(0, 4) }));
    await p.close();
  }
  await ctx.close();
}
await b.close();
