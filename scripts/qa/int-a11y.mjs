import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ok = (n, c, x = '') => console.log(c ? 'PASS' : 'FAIL', n, x);

// --- mobile menu
const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
await m.goto('http://localhost:5173/pricing', { waitUntil: 'networkidle' });
await m.click('.nav__burger');
ok('menu opens', (await m.getAttribute('.nav__burger', 'aria-expanded')) === 'true');
const cur = await m.evaluate(() => { const a = document.querySelector('#nav-panel a[aria-current=page]'); const s = getComputedStyle(a); return [s.color, s.backgroundColor]; });
ok('current link in mobile panel is readable (marigold on ink)', cur[0] === 'rgb(255, 199, 44)' && cur[1] === 'rgb(31, 20, 16)', JSON.stringify(cur));
await m.keyboard.press('Escape');
ok('Escape closes menu', (await m.getAttribute('.nav__burger', 'aria-expanded')) === 'false');
ok('focus returns to burger', await m.evaluate(() => document.activeElement?.classList.contains('nav__burger')));

// --- desktop: route-change focus, footer headings, toast
const d = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const errs = []; d.on('pageerror', (e) => errs.push(e.message)); d.on('console', (c) => c.type() === 'error' && errs.push(c.text()));
await d.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await d.click('.nav__link >> text=Explore creators');
await d.waitForURL('**/explore'); await d.waitForSelector('main#main');
// React Router commits navigations in a transition (after the lazy chunk resolves), so wait for the focus effect.
ok('focus moves to <main> after SPA navigation', await d.waitForFunction(() => document.activeElement?.id === 'main', null, { timeout: 4000 }).then(() => true, () => false));
const h = await d.evaluate(() => ({ h4: document.querySelectorAll('.footer h4').length, titles: [...document.querySelectorAll('.footer__title')].map((e) => e.tagName) }));
ok('footer headings are h2 (no skipped level)', h.h4 === 0 && h.titles.length === 3 && h.titles.every((t) => t === 'H2'), JSON.stringify(h));
await d.goto('http://localhost:5173/devraj_codes', { waitUntil: 'networkidle' });
await d.click('text=Copy link');
await d.waitForSelector('.toast');
const t = await d.evaluate(() => { const e = document.querySelector('.toast'); return { role: e.getAttribute('role'), close: !!e.querySelector('.toast__close'), cls: e.className }; });
ok('toast renders with a dismiss button', t.close, JSON.stringify(t));
await d.click('.toast__close');
await d.waitForTimeout(150);
ok('toast dismiss works', (await d.locator('.toast').count()) === 0);
// steam: animation finite
const steam = await d.evaluate(() => { const p = document.querySelector('.nav .steam path'); const s = getComputedStyle(p); return { count: s.animationIterationCount, fill: s.animationFillMode }; });
ok('steam loop is finite', steam.count === '2', JSON.stringify(steam));
ok('no page errors', errs.filter((e) => !/clipboard|Failed to load resource/i.test(e)).length === 0, JSON.stringify(errs.slice(0, 3)));
await b.close();
