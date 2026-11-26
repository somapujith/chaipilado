import sharp from 'sharp';
import fs from 'node:fs';
import { shot, launch, T, eq, ok, fill, code, decodeStage, radio, BASE, stage } from './qr-lib.mjs';
const { browser, page, logs } = await launch();
fs.mkdirSync('.qa-shots/assets', { recursive: true });
await page.goto(BASE + '/tools/upi-qr', { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
await fill(page, { pa: 'asha@okaxis', pn: 'Asha Chai', am: '50', tn: 'Chai' });
const chip = () => page.locator('.upiqr-scan .chip').innerText();
const warns = () => page.locator('.upiqr-scan__list li').allInnerTexts();
const hex = (label, v) => page.getByLabel(label, { exact: true }).fill(v);

await T('low contrast (#bbbbbb on #ffffff) -> bad', async () => {
  await hex('Code colour', '#bbbbbb'); await page.waitForTimeout(400);
  const c = await chip(); ok(/scan reliably/.test(c), c); return c + ' | ' + (await warns()).join(' / ');
});
await T('mid contrast (#767676 -> 4.5; #999999 on white ~2.8)', async () => {
  await hex('Code colour', '#8a8a8a'); await page.waitForTimeout(400); const c1 = await chip();
  await hex('Code colour', '#6f6f6f'); await page.waitForTimeout(400); const c2 = await chip();
  return c1 + ' / ' + c2;
});
await T('inverted (white on black) -> risky or bad + warning', async () => {
  await hex('Code colour', '#ffffff'); await hex('Background', '#000000'); await page.waitForTimeout(400);
  const c = await chip(); const w = (await warns()).join(' / '); ok(!/Scan-ready/.test(c) && /inverted/i.test(w), c + w);
  await shot(stage(page), '.qa-shots/qr-inverted.png'); return c + ' | ' + w;
});
await T('inverted still decodes w/ inversion (info)', async () => { return String(await decodeStage(page)); });
await T('restore colours', async () => { await hex('Code colour', '#1f1410'); await hex('Background', '#ffffff'); await page.waitForTimeout(400); eq(await chip(), 'Scan-ready'); });

await T('gradient on: decodes, two colour fields', async () => {
  await page.getByLabel('Use a gradient').check(); await page.waitForTimeout(400);
  ok(await page.getByLabel('Gradient start', { exact: true }).count() === 1 && await page.getByLabel('Gradient end', { exact: true }).count() === 1, 'fields');
  const d = await decodeStage(page); eq(d, await code(page)); return await chip();
});
await T('gradient low-contrast end -> warning', async () => {
  await hex('Gradient end', '#f0f0f0'); await page.waitForTimeout(400); const c = await chip(); ok(!/Scan-ready/.test(c), c); return c;
});
await T('gradient angle range exists', async () => { await page.getByLabel('Gradient angle').fill('180'); });
await T('gradient off', async () => { await page.getByLabel('Use a gradient').uncheck(); });

await T('separate finder colour + decode', async () => {
  await page.getByLabel('Corner eyes match the code colour').uncheck(); await hex('Corner eye colour', '#b43a17'); const d = await decodeStage(page); eq(d, await code(page));
  await hex('Corner eye colour', '#f5f5f5'); await page.waitForTimeout(400); const c = await chip(); ok(!/Scan-ready/.test(c), c);
  await page.getByLabel('Corner eyes match the code colour').check(); return c;
});
await T('margin 0 -> risky + decodes?', async () => {
  await page.getByLabel('Quiet border').fill('0'); await page.waitForTimeout(400); const c = await chip(); ok(!/Scan-ready/.test(c), c);
  const d = await decodeStage(page); return c + ' decode=' + (d === await code(page));
});
await T('margin 8 decodes', async () => { await page.getByLabel('Quiet border').fill('8'); eq(await decodeStage(page), await code(page)); await page.getByLabel('Quiet border').fill('4'); });

await T('ECL select works w/o logo (L)', async () => {
  await page.locator('#upiqr-ecl').selectOption('L'); eq(await decodeStage(page), await code(page));
  await radio(page, 'Dots').click(); await page.waitForTimeout(400); const w = (await warns()).join('/'); ok(/error correction/i.test(w), w);
  await radio(page, 'Square').first().click(); await page.locator('#upiqr-ecl').selectOption('M');
});
await T('chai logo: ECL locked to H, decodes', async () => {
  await radio(page, 'Chai cup').click(); await page.waitForTimeout(300);
  ok(await page.locator('#upiqr-ecl').isDisabled(), 'ecl not disabled'); eq(await page.locator('#upiqr-ecl').inputValue(), 'H');
  const d = await decodeStage(page); eq(d, await code(page)); await shot(stage(page), '.qa-shots/qr-chai-logo.png');
  return await chip();
});
await T('logo size 25% decodes; slider bounds', async () => {
  const s = page.getByLabel('Logo size'); eq(await s.getAttribute('max'), '0.25'); await s.fill('0.25'); const d = await decodeStage(page); eq(d, await code(page)); return await chip();
});
await T('logo with big size + gradient + dots decode', async () => {
  await page.getByLabel('Logo size').fill('0.2'); await radio(page, 'Dots').click(); await page.getByLabel('Use a gradient').check();
  const d = await decodeStage(page); eq(d, await code(page)); await page.getByLabel('Use a gradient').uncheck();
});
await T('logo off -> ECL unlocked', async () => { await radio(page, 'None').first().click(); await page.waitForTimeout(300); ok(!(await page.locator('#upiqr-ecl').isDisabled()), 'still locked'); });

// uploads
const mk = async (name, w, h, bg) => { const p = `.qa-shots/assets/${name}`; await sharp({ create: { width: w, height: h, channels: 4, background: bg } }).composite([{ input: await sharp({ create: { width: Math.round(w / 2), height: Math.round(h / 2), channels: 4, background: '#ffffff' } }).png().toBuffer(), gravity: 'center' }]).png().toFile(p); return p; };
const small = await mk('logo-small.png', 120, 120, '#c2431e');
const wide = await mk('logo-wide.png', 600, 200, '#1d5a40');
const huge = await mk('logo-huge.png', 6000, 4000, '#4a2c17');
fs.writeFileSync('.qa-shots/assets/not-image.txt', 'hello'); fs.writeFileSync('.qa-shots/assets/fake.png', 'this is not a png');
fs.writeFileSync('.qa-shots/assets/logo.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100"><rect width="300" height="100" fill="#b43a17"/><circle cx="150" cy="50" r="30" fill="#fff"/></svg>');
const upload = async (p) => { await page.locator('input[type=file]').setInputFiles(p); await page.waitForTimeout(900); };
const thumbSize = () => page.evaluate(() => { const i = document.querySelector('.upiqr-upload__thumb'); if (!i) return null; return new Promise((r) => { const m = new Image(); m.onload = () => r([m.naturalWidth, m.naturalHeight, i.src.length]); m.src = i.src; }); });
await radio(page, 'Your image').click(); await page.waitForTimeout(300);
for (const [n, p] of [['small png', small], ['wide png', wide], ['huge 6000x4000 png', huge], ['svg', '.qa-shots/assets/logo.svg']]) {
  await T('upload ' + n, async () => {
    await upload(p); const ts = await thumbSize(); ok(ts, 'no thumb'); ok(ts[0] <= 256 && ts[1] <= 256, 'not downscaled ' + ts);
    ok(await page.locator('#upiqr-ecl').isDisabled(), 'ecl'); const d = await decodeStage(page); eq(d, await code(page));
    await stage(page).screenshot({ path: `.qa-shots/qr-logo-${n.split(' ')[0]}.png` }); return JSON.stringify(ts) + ' ' + await chip();
  });
}
for (const [n, p] of [['text file', '.qa-shots/assets/not-image.txt'], ['fake png', '.qa-shots/assets/fake.png']]) {
  await T('upload bad ' + n + ' -> error, no crash', async () => {
    await page.locator('input[type=file]').setInputFiles(p); await page.waitForTimeout(700);
    const e = await page.locator('.field__error').allInnerTexts(); ok(e.length, 'no error shown'); return e.join('|');
  });
}
await T('page alive after bad upload + qr still ok', async () => { eq(await decodeStage(page), await code(page)); });
await T('reload keeps style+logo (localStorage)', async () => {
  await page.waitForTimeout(500); await page.reload({ waitUntil: 'networkidle' });
  eq(await page.getByLabel('UPI ID').inputValue(), 'asha@okaxis'); ok(await page.locator('.upiqr-upload__thumb').count() === 1, 'logo lost'); eq(await decodeStage(page), await code(page));
});
await T('Reset', async () => {
  await page.getByRole('button', { name: 'Reset' }).click(); await page.waitForTimeout(400);
  eq(await page.getByLabel('UPI ID').inputValue(), ''); ok(await stage(page).locator('.upiqr-stage__empty').count() === 1, 'not empty');
  ok(!(await page.locator('#upiqr-ecl').isDisabled()), 'ecl locked'); eq(await page.locator('.upiqr-upload__thumb').count(), 0);
});
await browser.close();
console.log('console issues:', logs);
