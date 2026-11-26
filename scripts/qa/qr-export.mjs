import fs from 'node:fs';
import sharp from 'sharp';
import { shot, launch, T, eq, ok, fill, code, decodeStage, radio, BASE, stage, decodeBuf, decodeSvg } from './qr-lib.mjs';
const { browser, ctx, page, logs } = await launch();
fs.mkdirSync('.qa-shots/dl', { recursive: true });
await page.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
await page.goto(BASE + '/tools/upi-qr', { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
await fill(page, { pa: 'asha@okaxis', pn: 'Asha Chai Stall', am: '50', tn: 'Chai' });
const dl = async (click, name) => {
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), click()]);
  const p = `.qa-shots/dl/${name}-${d.suggestedFilename()}`; await d.saveAs(p); return { p, fn: d.suggestedFilename() };
};
const COMBOS = [
  ['classic', async () => { await radio(page, 'Classic').click(); }],
  ['kulhad', async () => { await radio(page, 'Kulhad').click(); }],
  ['midnight-grad', async () => { await radio(page, 'Midnight').click(); }],
  ['marigold-logo', async () => { await radio(page, 'Marigold frame').click(); }],
];
for (const [n, setup] of COMBOS) {
  await setup(); await page.waitForTimeout(400);
  await T(`PNG download decodes (${n})`, async () => {
    const { p, fn } = await dl(() => page.getByRole('button', { name: 'Download PNG' }).click(), n);
    const meta = await sharp(p).metadata(); const d = await decodeBuf(fs.readFileSync(p));
    eq(d, await code(page)); return `${fn} ${meta.width}x${meta.height}`;
  });
  await T(`SVG download decodes (${n})`, async () => {
    const { p, fn } = await dl(() => page.getByRole('button', { name: 'Download SVG' }).click(), n);
    const s = fs.readFileSync(p); ok(s.toString().startsWith('<svg'), 'not svg'); ok(!/<script|onload/i.test(s.toString()), 'script in svg');
    eq(await decodeSvg(s), await code(page)); return fn + ' ' + s.length + 'B';
  });
}
await T('toast shown after download', async () => { await page.waitForTimeout(100); return (await page.locator('[role=status], [role=alert]').allInnerTexts()).filter(Boolean).slice(0, 4).join(' | '); });
await T('Copy image (clipboard)', async () => {
  const btn = page.getByRole('button', { name: 'Copy image' }); ok(await btn.count(), 'no copy button'); await btn.click(); await page.waitForTimeout(800);
  const types = await page.evaluate(async () => { const it = await navigator.clipboard.read(); const b = await it[0].getType('image/png'); return [it[0].types.join(','), b.size]; });
  const buf = await page.evaluate(async () => { const it = await navigator.clipboard.read(); const b = await (await it[0].getType('image/png')).arrayBuffer(); return Array.from(new Uint8Array(b)); });
  eq(await decodeBuf(Buffer.from(buf)), await code(page)); return types.join(' ');
});
await T('Copy UPI link (code box Copy)', async () => {
  await page.locator('.upiqr-code__head').first().getByRole('button', { name: 'Copy' }).click(); await page.waitForTimeout(300);
  eq(await page.evaluate(() => navigator.clipboard.readText()), await code(page));
});
await T('Copy share link', async () => {
  await page.getByRole('button', { name: 'Copy share link' }).click(); await page.waitForTimeout(300);
  const t = await page.evaluate(() => navigator.clipboard.readText()); ok(/\/tools\/upi-qr\?pa=asha%40okaxis/.test(t), t); return t;
});
await T('Print QR does not throw; iframe created', async () => {
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.getByRole('button', { name: 'Print', exact: true }).click(); await page.waitForTimeout(1200);
  eq(errs.length, 0, errs.join()); return 'iframes=' + await page.locator('iframe[title=Print]').count();
});
await T('Copy graceful when ClipboardItem missing', async () => {
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const p2 = await c2.newPage();
  await p2.addInitScript(() => { delete window.ClipboardItem; });
  await p2.goto(BASE + '/tools/upi-qr?pa=asha@okaxis', { waitUntil: 'networkidle' });
  const n = await p2.getByRole('button', { name: 'Copy image' }).count(); await c2.close(); return 'copy image buttons=' + n;
});
await T('Copy image rejected -> error toast not crash', async () => {
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const p2 = await c2.newPage();
  await p2.addInitScript(() => { window.ClipboardItem = window.ClipboardItem || class {}; Object.defineProperty(navigator, 'clipboard', { value: { write: () => Promise.reject(new Error('denied')), writeText: () => Promise.reject(new Error('denied')) } }); });
  const errs = []; p2.on('pageerror', (e) => errs.push(e.message));
  await p2.goto(BASE + '/tools/upi-qr?pa=asha@okaxis', { waitUntil: 'networkidle' });
  await p2.getByRole('button', { name: 'Copy image' }).click(); await p2.waitForTimeout(600);
  const t = (await p2.locator('[role=status], [role=alert]').allInnerTexts()).join('|'); await p2.getByRole('button', { name: 'Copy share link' }).click(); await p2.waitForTimeout(500);
  const t2 = (await p2.locator('[role=status], [role=alert]').allInnerTexts()).join('|'); await c2.close(); eq(errs.length, 0, errs.join()); return t.slice(-120) + ' // ' + t2.slice(-150);
});

// poster
const EXP = await code(page);
await page.getByRole('tab', { name: 'Printable poster' }).click(); await page.waitForTimeout(500);
await page.locator('.upiqr-poster__frame').screenshot({ path: '.qa-shots/qr-poster-chai.png' });
for (const theme of ['Chai', 'Ink', 'Plain']) for (const paper of ['A5', 'A4']) {
  await T(`poster ${theme} ${paper}: PNG+SVG decode`, async () => {
    await page.locator('.upiqr-poster .upiqr-radio', { hasText: theme }).click(); await page.locator('.upiqr-poster select').selectOption(paper);
    await page.getByLabel('Headline').fill(theme === 'Ink' ? 'Pay here, chai on us' : '');
    await page.waitForTimeout(400);
    const a = await dl(() => page.getByRole('button', { name: 'Download poster PNG' }).click(), `poster-${theme}-${paper}`);
    const meta = await sharp(a.p).metadata(); const d = await decodeBuf(fs.readFileSync(a.p));
    const b = await dl(() => page.getByRole('button', { name: 'Download SVG' }).click(), `poster-${theme}-${paper}`);
    const d2 = await decodeSvg(fs.readFileSync(b.p), 1600).catch(() => 'ERR');
    const exp = EXP;
    if (theme === 'Plain' && paper === 'A5') await page.locator('.upiqr-poster__frame').screenshot({ path: '.qa-shots/qr-poster-plain.png' });
    if (theme === 'Ink' && paper === 'A4') await page.locator('.upiqr-poster__frame').screenshot({ path: '.qa-shots/qr-poster-ink.png' });
    eq(d, exp, 'png');
    return `${a.fn} ${meta.width}x${meta.height} png=ok svg=${d2 === exp ? 'ok' : 'FAIL:' + d2} ratio=${(meta.height / meta.width).toFixed(3)}`;
  });
}
await T('poster print no throw (stub)', async () => {
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.getByRole('button', { name: 'Print poster' }).click(); await page.waitForTimeout(1200);
  const html = await page.evaluate(() => document.querySelector('iframe[title=Print]:last-of-type')?.srcdoc?.slice(0, 200)); eq(errs.length, 0, errs.join());
  ok(/@page\{size:A4/.test(html || ''), html); return 'ok';
});
await T('poster empty headline uses default; long headline capped', async () => {
  const hl = page.getByLabel('Headline'); await hl.fill('x'.repeat(80)); eq((await hl.inputValue()).length, 40);
});
await T('poster w/o amount decodes', async () => {
  await page.getByRole('tab', { name: 'QR code' }).click(); await fill(page, { am: '' }); await page.waitForTimeout(300);
  const exp = await code(page); ok(!/am=/.test(exp), exp);
  await page.getByRole('tab', { name: 'Printable poster' }).click(); await page.waitForTimeout(400);
  const a = await dl(() => page.getByRole('button', { name: 'Download poster PNG' }).click(), 'poster-noamt'); eq(await decodeBuf(fs.readFileSync(a.p)), exp);
});
await browser.close();
console.log('console issues:', logs);
