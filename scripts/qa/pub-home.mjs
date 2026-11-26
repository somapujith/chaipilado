import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const BASE = 'http://localhost:5173';
const log = (...a) => console.log(...a);
async function newPage(w = 1280, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, ...opts });
  const p = await ctx.newPage();
  p.errs = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) p.errs.push(m.text()); });
  p.on('pageerror', (e) => p.errs.push('PAGEERROR ' + e.message));
  return p;
}
// --- claim form
{
  const p = await newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  const input = p.locator('.home-hero .home-claim__input');
  const hint = () => p.locator('.home-hero .home-claim__hint').innerText({ timeout: 500 }).catch(() => '(gone)');
  for (const [val, expectNav] of [['', '/signup'], ['ab', null], ['9abc', null], ['admin', null], ['My_Handle!! x', '/signup?handle=my_handle'], ['valid_name', '/signup?handle=valid_name']]) {
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    await input.fill(val);
    const h1 = await hint();
    await input.press('Enter');
    await p.waitForTimeout(400);
    const url = new URL(p.url());
    log('claim', JSON.stringify(val), '->', url.pathname + url.search, '| hint(before):', h1, '| hint(after):', await hint(), '| expected', expectNav);
  }
  log('errs', p.errs);
  await p.context().close();
}
// --- marquee + FAQ
{
  const p = await newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  const st = () => p.evaluate(() => { const el = document.querySelector('.home-marquee__inner'); const cs = getComputedStyle(el); return cs.animationPlayState + ' ' + cs.animationName; });
  log('marquee before', await st());
  await p.click('.home-marquee__toggle');
  log('marquee after click', await st(), await p.getAttribute('.home-marquee__toggle', 'aria-pressed'));
  await p.click('.home-marquee__toggle');
  log('marquee after 2nd', await st());
  const sums = p.locator('.home-faq__item summary');
  const n = await sums.count();
  await sums.nth(1).click();
  log('faq open', await p.locator('.home-faq__item[open]').count(), 'of', n);
  await sums.nth(1).focus(); await p.keyboard.press('Enter');
  log('faq after enter on focused', await p.locator('.home-faq__item[open]').count());
  await p.keyboard.press('Space');
  log('faq after space', await p.locator('.home-faq__item[open]').count());
  // reduced motion
  await p.context().close();
  const p2 = await newPage(1280, { reducedMotion: 'reduce' });
  await p2.goto(BASE + '/', { waitUntil: 'networkidle' });
  log('reduced-motion marquee', await p2.evaluate(() => getComputedStyle(document.querySelector('.home-marquee__inner')).animationName));
  await p2.context().close();
}
// --- featured states
for (const mode of ['error', 'empty', 'slow', '500json']) {
  const p = await newPage(390, { isMobile: true, hasTouch: true });
  let calls = 0;
  await p.route('**/api/creators/featured', async (route) => {
    calls++;
    if (mode === 'error') return route.abort();
    if (mode === 'empty') return route.fulfill({ json: { items: [] } });
    if (mode === '500json') return route.fulfill({ status: 500, json: { error: { code: 'x', message: 'Boom from server' } } });
    await new Promise((r) => setTimeout(r, 2500));
    return route.continue();
  });
  await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(mode === 'slow' ? 800 : 1200);
  const present = await p.locator('.home-featured').count();
  log('featured', mode, 'section present', present, 'skeletons', await p.locator('.home-creator--skeleton').count(), 'error', await p.locator('.home-error').count());
  if (present) await p.locator('.home-featured').first().screenshot({ path: `.qa-shots/pub-feat-${mode}.png` });
  if (mode === 'error' || mode === '500json') {
    await p.unroute('**/api/creators/featured');
    await p.click('.home-error button');
    await p.waitForTimeout(800);
    log('  after retry cards', await p.locator('.home-creator:not(.home-creator--skeleton)').count());
  }
  log('  errs', p.errs.filter((e) => !/Failed to load resource|ERR_FAILED/.test(e)));
  await p.context().close();
}
// --- CLS
{
  const p = await newPage(390, { isMobile: true, hasTouch: true });
  await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  for (const path of ['/', '/explore', '/pricing', '/about']) {
    await p.goto(BASE + path, { waitUntil: 'networkidle' });
    await p.waitForTimeout(800);
    log('CLS', path, await p.evaluate(() => window.__cls));
  }
  await p.context().close();
}
await b.close();
