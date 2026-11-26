import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const w of [1280, 1024, 768, 390, 360]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 700, hasTouch: w < 700 });
  const p = await ctx.newPage();
  await p.goto('http://localhost:5173/tools/upi-qr', { waitUntil: 'networkidle' });
  const r = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('.upiqr-radios').forEach((g) => {
      const legend = g.parentElement.querySelector('legend').textContent;
      const boxes = [...g.querySelectorAll('.upiqr-radio__box')];
      const heights = [...new Set(boxes.map((x) => Math.round(x.getBoundingClientRect().height)))];
      const mid = [...g.querySelectorAll('.upiqr-radio__label')].filter((l) => {
        // mid-word break detection: label height > 1.5 lines for a single-word label, or scrollWidth overflow
        const lh = parseFloat(getComputedStyle(l).lineHeight) || 16;
        const words = l.textContent.trim().split(/\s+/).length;
        return l.scrollWidth > l.clientWidth + 1 || (l.getBoundingClientRect().height > lh * 1.3 * words);
      }).map((l) => l.textContent);
      out.push({ legend, n: boxes.length, heights, mid, cols: getComputedStyle(g).gridTemplateColumns.split(' ').length });
    });
    return { out, over: document.documentElement.scrollWidth > innerWidth };
  });
  console.log(w, JSON.stringify(r));
  if (w === 1280 || w === 360) {
    await p.locator('#upiqr-style-h').scrollIntoViewIfNeeded();
    await p.locator('section[aria-labelledby=upiqr-style-h]').screenshot({ path: `.qa-shots/qr-style-${w}.png` });
  }
  await ctx.close();
}
await b.close();
