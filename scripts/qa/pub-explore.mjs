import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const BASE = 'http://localhost:5173';
const log = (...a) => console.log(...a);
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
const p = await ctx.newPage();
const errs = []; p.on('console', (m) => { if (['error','warning'].includes(m.type())) errs.push(m.text()); });
const apiCalls = []; p.on('request', (r) => { if (r.url().includes('/api/creators?')) apiCalls.push(new URL(r.url()).search); });
const count = () => p.locator('.explore-grid .explore-card').count();
const status = () => p.locator('.explore-count').innerText();
const u = () => { const x = new URL(p.url()); return x.pathname + x.search; };
await p.goto(BASE + '/explore', { waitUntil: 'networkidle' });
log('initial', await count(), await status(), u());

// load more + focus
const first = await count();
await p.click('text=Load more creators');
await p.waitForTimeout(800);
log('after load more', await count(), await status(), 'active:', await p.evaluate(() => document.activeElement?.className + ' | ' + document.activeElement?.getAttribute('data-i')), 'note:', await p.locator('.explore-more__note').count());

// debounce: type fast
apiCalls.length = 0;
await p.fill('#explore-q', '');
await p.click('#explore-q');
await p.keyboard.type('pyth', { delay: 60 });
await p.waitForTimeout(150);
log('during typing url', u(), 'calls', apiCalls.length);
await p.waitForTimeout(900);
log('after debounce url', u(), 'calls', apiCalls, '|', await status(), 'title', await p.title());
// back button: chip (push) then search (replace) then back
await p.goto(BASE + '/explore', { waitUntil: 'networkidle' });
await p.click('.explore-chip:has-text("Musicians")'); await p.waitForTimeout(400);
await p.fill('#explore-q', 'sitar'); await p.waitForTimeout(900);
log('chip+search', u(), await status());
await p.goBack(); await p.waitForTimeout(700);
log('after back', u(), 'input value:', JSON.stringify(await p.inputValue('#explore-q')), '|', await status());
await p.goForward(); await p.waitForTimeout(700);
log('after forward', u(), 'input:', JSON.stringify(await p.inputValue('#explore-q')), '|', await status());
// category chips
await p.goto(BASE + '/explore', { waitUntil: 'networkidle' });
await p.click('.explore-chip:has-text("Musicians")'); await p.waitForTimeout(600);
log('chip', u(), await status(), 'checked:', await p.locator('.explore-chip[aria-checked=true]').innerText());
await p.selectOption('#explore-sort', 'top'); await p.waitForTimeout(600);
log('sort top', u(), await status(), 'first', await p.locator('.explore-card__name').first().innerText());
await p.selectOption('#explore-sort', 'new'); await p.waitForTimeout(600);
log('sort new', u());
await p.selectOption('#explore-sort', 'featured'); await p.waitForTimeout(600);
log('sort featured', u());
// back through chips
await p.goBack(); await p.waitForTimeout(500); log('back1', u());
await p.goBack(); await p.waitForTimeout(500); log('back2', u(), 'checked:', await p.locator('.explore-chip[aria-checked=true]').innerText());
// keyboard on chips
await p.goto(BASE + '/explore', { waitUntil: 'networkidle' });
await p.focus('.explore-chip[aria-checked=true]');
await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500);
log('arrow right', u(), 'focus:', await p.evaluate(() => document.activeElement.textContent), '| tabindex ok:', await p.locator('.explore-chip[tabindex="0"]').count());
await p.keyboard.press('End'); await p.waitForTimeout(500); log('End', u());
await p.keyboard.press('Home'); await p.waitForTimeout(500); log('Home', u());
// empty result
await p.fill('#explore-q', 'zzzzqqqq'); await p.waitForTimeout(900);
log('empty', u(), await status(), '|', (await p.locator('.explore-state').innerText()).replace(/\n/g, ' / '));
await p.screenshot({ path: '.qa-shots/pub-explore-empty.png' });
// empty + category
await p.click('.explore-chip:has-text("Educators")'); await p.waitForTimeout(600);
log('empty+cat', u(), (await p.locator('.explore-state h3').innerText()));
await p.click('text=Clear filters'); await p.waitForTimeout(600);
log('cleared', u(), await status(), 'input:', JSON.stringify(await p.inputValue('#explore-q')));
// clear button
await p.fill('#explore-q', 'asha'); await p.waitForTimeout(900);
log('asha', await count(), await status());
await p.click('[aria-label="Clear search"]'); await p.waitForTimeout(600);
log('clear btn', u(), 'focus:', await p.evaluate(() => document.activeElement.id));
// weird queries
for (const q of ['%', '<script>alert(1)</script>', '   ', 'a'.repeat(200), "Ａｓｈａ", '"; DROP TABLE']) {
  await p.goto(BASE + '/explore?q=' + encodeURIComponent(q), { waitUntil: 'networkidle' });
  log('q', JSON.stringify(q.slice(0, 20)), '->', await status(), '| errorbox', await p.locator('.explore-state[role=alert]').count());
}
// invalid params
await p.goto(BASE + '/explore?category=Nope&sort=bogus', { waitUntil: 'networkidle' });
log('bad params', await count(), await status());
// error + retry
await p.route('**/api/creators?*', (r) => r.fulfill({ status: 500, json: { error: { code: 'x', message: 'Database exploded' } } }));
await p.goto(BASE + '/explore', { waitUntil: 'networkidle' });
log('error state', await p.locator('.explore-state[role=alert]').innerText().then((t) => t.replace(/\n/g, ' / ')), await status());
await p.screenshot({ path: '.qa-shots/pub-explore-error.png' });
await p.unroute('**/api/creators?*');
await p.click('text=Try again'); await p.waitForTimeout(800);
log('retry ->', await count());
// load more error
let n = 0;
await p.route('**/api/creators?*', (r) => { if (new URL(r.request().url()).searchParams.get('offset') !== '0') return r.abort(); return r.continue(); });
await p.click('text=Load more creators'); await p.waitForTimeout(800);
log('loadmore err', await p.locator('.explore-more__error').innerText().catch(() => 'NONE'), 'button enabled:', await p.locator('.explore-more button').isEnabled());
// slow loading skeleton
await p.unroute('**/api/creators?*');
await p.route('**/api/creators?*', async (r) => { await new Promise((x) => setTimeout(x, 1500)); r.continue(); });
await p.goto(BASE + '/explore', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(500);
await p.screenshot({ path: '.qa-shots/pub-explore-loading.png' });
log('skeleton', await p.locator('.explore-card--skeleton').count());
log('errs', errs.filter((e) => !/Failed to load resource|ERR_FAILED|500|net::/.test(e)));
await b.close();
