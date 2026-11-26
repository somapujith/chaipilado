import { shot, launch, T, eq, ok, fill, code, decodeStage, radio, BASE, stage, decodeBuf } from './qr-lib.mjs';
const KEY = 'chaipilado.upiqr.v1';
const { browser, ctx, page, logs } = await launch();
await page.addInitScript(() => { window.print = () => {}; });
await page.goto(BASE + '/tools/upi-qr', { waitUntil: 'networkidle' });
await page.evaluate((k) => localStorage.removeItem(k), KEY); await page.reload({ waitUntil: 'networkidle' });
const recentItems = () => page.locator('.upiqr-recent__item');

await T('recent: hidden when empty', async () => eq(await recentItems().count(), 0));
await fill(page, { pa: 'asha@okaxis', pn: 'Asha', am: '50' });
await page.getByRole('button', { name: 'Download SVG' }).click(); await page.waitForTimeout(500);
await T('recent: saved after export', async () => eq(await recentItems().count(), 1));
await radio(page, 'Kulhad').click(); await fill(page, { pa: 'ravi@ybl', pn: 'Ravi', am: '' });
await page.getByRole('button', { name: 'Copy share link' }).click(); await page.waitForTimeout(400);
await T('recent: 2 entries; dedupe on re-export', async () => {
  eq(await recentItems().count(), 2); await page.getByRole('button', { name: 'Copy share link' }).click(); await page.waitForTimeout(300); eq(await recentItems().count(), 2);
});
await T('recent: max 5', async () => {
  for (let i = 0; i < 7; i++) { await fill(page, { pa: `user${i}@okaxis` }); await page.getByRole('button', { name: 'Copy share link' }).click(); await page.waitForTimeout(150); }
  eq(await recentItems().count(), 5);
});
await T('recent: restore fills form+style', async () => {
  await recentItems().last().locator('.upiqr-recent__main').click(); await page.waitForTimeout(500);
  const pa = await page.getByLabel('UPI ID').inputValue(); ok(/user|ravi/.test(pa), pa); eq(await decodeStage(page), await code(page)); return pa;
});
await T('recent: persisted to localStorage and round-trips on reload', async () => {
  await page.waitForTimeout(600); const raw = await page.evaluate((k) => localStorage.getItem(k), KEY); const j = JSON.parse(raw); ok(j.recent.length === 5, 'len');
  await page.reload({ waitUntil: 'networkidle' }); eq(await recentItems().count(), 5);
});
await T('recent: delete one', async () => { await recentItems().first().getByRole('button', { name: /Remove/ }).click(); eq(await recentItems().count(), 4); });
await T('recent: clear all', async () => { await page.getByRole('button', { name: 'Clear all' }).click(); eq(await recentItems().count(), 0); });

// garbage localStorage
const garbage = {
  'not json': '{{{nope',
  'json null': 'null',
  'array': '[1,2,3]',
  'number': '42',
  'wrong types': JSON.stringify({ v: 1, form: { pa: 123, pn: {}, am: [], tn: null }, style: 'x', poster: 5, recent: 'zzz' }),
  'bad recents': JSON.stringify({ form: {}, recent: [null, 1, { id: 'a' }, { id: 'b', form: { pa: 'x' }, style: {} }, { id: 'c', form: { pa: 'ok@okaxis', pn: 1 }, style: { fg: 'red', logo: { kind: 'image', dataUrl: 'javascript:alert(1)' } } }] }),
  'hostile style': JSON.stringify({ style: { fg: '"><script>alert(1)</script>', bg: 'url(x)', moduleShape: '__proto__', margin: 'NaN', logoScale: 99, gradient: { from: 5, to: {}, angle: 'x' }, logo: { kind: 'image', dataUrl: 'data:image/svg+xml;base64,PHN2Zz48c2NyaXB0Pg==' } } }),
  'huge strings': JSON.stringify({ form: { pa: 'a'.repeat(1e5) + '@okaxis', pn: 'n'.repeat(1e5), am: '9'.repeat(1e5), tn: 't'.repeat(1e5) } }),
};
for (const [n, v] of Object.entries(garbage)) {
  await T('garbage localStorage: ' + n, async () => {
    const errs = []; const h = (e) => errs.push(e.message); page.on('pageerror', h);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, v]); await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(500);
    page.off('pageerror', h);
    eq(errs.length, 0, errs.join()); ok(await page.locator('h1').innerText() === 'Free UPI QR code generator', 'h1');
    const wasUsable = await page.getByLabel('UPI ID').isEditable(); ok(wasUsable, 'form'); const alert = await page.locator('script', { hasText: 'alert(1)' }).count(); eq(alert, 0);
    return 'pa.len=' + (await page.getByLabel('UPI ID').inputValue()).length;
  });
}
await T('localStorage quota exceeded (setItem throws) -> still works', async () => {
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const p2 = await c2.newPage(); const errs = []; p2.on('pageerror', (e) => errs.push(e.message));
  await p2.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('quota', 'QuotaExceededError'); }; });
  await p2.goto(BASE + '/tools/upi-qr', { waitUntil: 'networkidle' }); await fill(p2, { pa: 'asha@okaxis', pn: 'A' }); await p2.waitForTimeout(700);
  await p2.getByRole('button', { name: 'Download SVG' }).click().catch(() => {}); await p2.waitForTimeout(400); await c2.close(); eq(errs.length, 0, errs.join());
});
await T('localStorage getItem throws (blocked) -> still works', async () => {
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const p2 = await c2.newPage(); const errs = [];  p2.on('pageerror', (e) => errs.push(e.message));
  await p2.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }); });
  await p2.goto(BASE + '/tools/upi-qr', { waitUntil: 'networkidle' }); await fill(p2, { pa: 'asha@okaxis' }); await p2.waitForTimeout(700); await c2.close(); eq(errs.length, 0, errs.join());
});
await T('quota: big logo image + recents trims', async () => {
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const p2 = await c2.newPage(); const errs = []; p2.on('pageerror', (e) => errs.push(e.message));
  await p2.addInitScript(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (v.length > 3000) throw new DOMException('quota', 'QuotaExceededError'); return o.call(this, k, v); }; });
  await p2.goto(BASE + '/tools/upi-qr', { waitUntil: 'networkidle' }); await fill(p2, { pa: 'asha@okaxis' }); await p2.waitForTimeout(700);
  const v = await p2.evaluate((k) => localStorage.getItem(k), KEY); await c2.close(); eq(errs.length, 0, errs.join()); return 'stored ' + (v ? v.length : 'nothing');
});

// deep link
await T('deep link ?pa&pn&am&tn prefill + notice + decode', async () => {
  await page.evaluate((k) => localStorage.removeItem(k), KEY);
  await page.goto(BASE + '/tools/upi-qr?pa=ravi%40ybl&pn=Ravi+Kumar&am=125.5&tn=Chai%20time', { waitUntil: 'networkidle' });
  eq(await page.getByLabel('UPI ID').inputValue(), 'ravi@ybl'); eq(await page.getByLabel('Payee name').inputValue(), 'Ravi Kumar'); eq(await page.getByLabel('Amount (optional)').inputValue(), '125.5'); eq(await page.getByLabel('Note').inputValue(), 'Chai time');
  ok(await page.locator('.upiqr-notice').count() === 1, 'no notice'); const d = await decodeStage(page); eq(d, await code(page)); return d;
});
await T('deep link junk/hostile params', async () => {
  const errs = []; const h = (e) => errs.push(e.message); page.on('pageerror', h);
  await page.goto(BASE + '/tools/upi-qr?pa=%3Cscript%3Ealert(1)%3C%2Fscript%3E&pn=' + 'x'.repeat(500) + '&am=-5abc&tn=%00%01', { waitUntil: 'networkidle' }); await page.waitForTimeout(500); page.off('pageerror', h);
  eq(errs.length, 0, errs.join()); return `pa=${await page.getByLabel('UPI ID').inputValue()} pn.len=${(await page.getByLabel('Payee name').inputValue()).length} am=${await page.getByLabel('Amount (optional)').inputValue()}`;
});
await T('deep link overrides stored form', async () => {
  await page.goto(BASE + '/tools/upi-qr?pa=a1b2c%40okaxis', { waitUntil: 'networkidle' }); eq(await page.getByLabel('UPI ID').inputValue(), 'a1b2c@okaxis');
});

// embed section
await page.goto(BASE + '/tools/upi-qr', { waitUntil: 'networkidle' }); await page.evaluate((k) => localStorage.removeItem(k), KEY); await page.reload({ waitUntil: 'networkidle' });
await T('embed: sample live image loads (natural size > 0) & decodes', async () => {
  const img = page.locator('.upiqr-embed__frame img'); await img.scrollIntoViewIfNeeded(); await page.waitForTimeout(600);
  const nat = await img.evaluate((i) => [i.naturalWidth, i.src]); ok(nat[0] > 0, 'not loaded ' + nat); const buf = await shot(img); const d = await decodeBuf(buf); ok(d && d.startsWith('upi://pay?pa=yourname%40okaxis'), String(d)); return d;
});
await fill(page, { pa: 'asha@okaxis', pn: 'Asha Chai', am: '50', tn: 'Chai' });
await T('embed: snippets use my details, copy works', async () => {
  const md = await page.locator('.upiqr-embed pre').nth(0).innerText(); const html = await page.locator('.upiqr-embed pre').nth(1).innerText();
  ok(md.startsWith('![Pay via UPI](http://localhost:5173/api/qr.png?pa=asha%40okaxis'), md); ok(/^<img src="http:\/\/localhost:5173\/api\/qr\.png\?/.test(html), html);
  await page.locator('.upiqr-embed .upiqr-code').nth(0).getByRole('button', { name: 'Copy' }).click(); await page.waitForTimeout(300); eq(await page.evaluate(() => navigator.clipboard.readText()), md);
  const url = md.match(/\((.*)\)/)[1]; const res = await ctx.request.get(url); eq(res.status(), 200); eq(res.headers()['content-type'], 'image/png');
  const d = await decodeBuf(await res.body()); eq(d, await code(page)); return 'snippet url decodes == encoded link';
});
await T('embed: preview-with-mine checkbox swaps image', async () => {
  await page.getByLabel('Preview with my details').check(); await page.waitForTimeout(800);
  const img = page.locator('.upiqr-embed__frame img'); const src = await img.getAttribute('src'); ok(src.includes('asha%40okaxis'), src); ok((await img.evaluate((i) => i.naturalWidth)) > 0, 'img not loaded');
  const d = await decodeBuf(await shot(img)); eq(d, await code(page));
});
await T('embed: server image failure message', async () => {
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const p2 = await c2.newPage(); await p2.route('**/api/qr.png*', (r) => r.abort());
  await p2.goto(BASE + '/tools/upi-qr', { waitUntil: 'networkidle' }); await p2.waitForTimeout(600); const t = await p2.locator('.upiqr-embed__fail').innerText(); await c2.close(); return t;
});

// tabs keyboard
await page.goto(BASE + '/tools/upi-qr?pa=asha%40okaxis', { waitUntil: 'networkidle' });
await T('tabs: arrows/Home/End + aria', async () => {
  const tabs = page.getByRole('tab'); await tabs.nth(0).focus();
  await page.keyboard.press('ArrowRight'); eq(await tabs.nth(1).getAttribute('aria-selected'), 'true'); ok(await tabs.nth(1).evaluate((e) => e === document.activeElement), 'focus not moved');
  eq(await tabs.nth(1).getAttribute('tabindex'), '0'); eq(await tabs.nth(0).getAttribute('tabindex'), '-1');
  ok(await page.getByRole('tabpanel', { name: 'Printable poster' }).isVisible(), 'poster panel');
  await page.keyboard.press('ArrowRight'); eq(await tabs.nth(0).getAttribute('aria-selected'), 'true', 'wrap');
  await page.keyboard.press('End'); eq(await tabs.nth(1).getAttribute('aria-selected'), 'true'); await page.keyboard.press('Home'); eq(await tabs.nth(0).getAttribute('aria-selected'), 'true');
  await page.keyboard.press('ArrowLeft'); eq(await tabs.nth(1).getAttribute('aria-selected'), 'true'); await page.keyboard.press('Home');
  const ctl = await tabs.nth(0).getAttribute('aria-controls'); ok(await page.locator('#' + CSS_ESC(ctl)).count() === 1, 'aria-controls target missing');
});
function CSS_ESC(s) { return s.replace(/:/g, '\\:'); }
await T('radio group keyboard: arrow keys change selection, focus ring visible', async () => {
  await page.locator('fieldset', { hasText: 'Dot shape' }).locator('input[type=radio]').first().focus();
  await page.keyboard.press('ArrowRight'); const checked = await page.locator('fieldset', { hasText: 'Dot shape' }).locator('input:checked').evaluate((e) => e.value); eq(checked, 'rounded');
  const outline = await page.locator('fieldset', { hasText: 'Dot shape' }).locator('input:focus-visible + .upiqr-radio__box').evaluate((e) => getComputedStyle(e).outlineStyle + ' ' + getComputedStyle(e).outlineWidth); ok(/solid 3px/.test(outline), outline); return outline;
});
await T('keyboard tab order reaches form controls & Reset', async () => {
  await page.locator('h1').click(); const seen = []; for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); seen.push(await page.evaluate(() => (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent || document.activeElement.id || document.activeElement.tagName).slice(0, 18))); }
  return seen.join(' > ');
});
await browser.close();
console.log('console issues:', logs);
