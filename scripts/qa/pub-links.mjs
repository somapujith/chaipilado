import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const BASE = 'http://localhost:5173';
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
const p = await ctx.newPage();
const seen = new Map();
for (const path of ['/', '/explore', '/pricing', '/about', '/terms', '/privacy', '/definitely/not/here']) {
  await p.goto(BASE + path, { waitUntil: 'networkidle' });
  const hrefs = await p.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
  for (const h of hrefs) if (!seen.has(h)) seen.set(h, path);
}
console.log([...seen.keys()].join('  '));
for (const [h, from] of seen) {
  if (h.startsWith('mailto:') || h.startsWith('#')) continue;
  if (!h.startsWith('/')) { console.log('EXTERNAL', h, 'from', from); continue; }
  const r = await p.goto(BASE + h, { waitUntil: 'networkidle' });
  const t = await p.title(); const h1 = await p.locator('h1').first().innerText().catch(() => '(none)');
  console.log(r.status(), h, '|', t, '|', h1.replace(/\n/g, ' ').slice(0, 40));
}
// TOC anchor offset (desktop + mobile)
for (const [w, mobile] of [[1280, false], [360, true]]) {
  const c2 = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: mobile, hasTouch: mobile });
  const q = await c2.newPage();
  await q.goto(BASE + '/privacy', { waitUntil: 'networkidle' });
  if (mobile) await q.click('.info-toc__mobile summary');
  await q.click(`.info-toc a[href="#cookies"] >> visible=true`);
  await q.waitForTimeout(900);
  const m = await q.evaluate(() => { const h = document.querySelector('#cookies-h').getBoundingClientRect(); const nav = document.querySelector('header, nav')?.getBoundingClientRect(); return { headTop: Math.round(h.top), navBottom: Math.round(nav?.bottom ?? 0), hash: location.hash, details: document.querySelector('.info-toc__mobile')?.open }; });
  console.log('toc', w, JSON.stringify(m));
  await q.screenshot({ path: `.qa-shots/pub-toc-${w}.png` });
  await c2.close();
}
await b.close();
