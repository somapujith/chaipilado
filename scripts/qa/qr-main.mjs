import { launch, T, eq, ok, fill, code, decodeStage, radio, BASE, stage } from './qr-lib.mjs';
const { browser, page, logs } = await launch();
await page.goto(BASE + '/tools/upi-qr', { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
const vstat = () => page.locator('.upiqr-vstatus').innerText();

await T('empty: shows placeholder, buttons disabled', async () => {
  ok(await stage(page).locator('.upiqr-stage__empty').count() === 1, 'no empty state');
  ok(await page.getByRole('button', { name: 'Download PNG' }).isDisabled(), 'png not disabled');
});
await T('junk vpa -> error', async () => {
  await fill(page, { pa: 'abc' }); await page.getByLabel('UPI ID').blur(); await page.waitForTimeout(600);
  const t = await page.locator('.field__error').allInnerTexts(); ok(t.length > 0, 'no error shown: ' + t);
  return t.join('|');
});
await T('junk vpa 2', async () => {
  const o = [];
  for (const v of ['a@b@c', '!!@okaxis', '@okaxis', 'x@']) { await fill(page, { pa: v }); await page.waitForTimeout(600); o.push(v + '=>' + (await page.locator('.field__error').allInnerTexts()).join('/') + ' empty=' + (await stage(page).locator('.upiqr-stage__empty').count())); }
  return o.join(' ; ');
});
await T('valid vpa -> QR + ok message', async () => {
  await fill(page, { pa: 'asha@okaxis', pn: "Asha's Chai Stall" }); await page.waitForTimeout(500);
  ok((await vstat()).includes('valid'), await vstat());
  const d = await decodeStage(page); eq(d, await code(page)); return d;
});
await T('unknown PSP warning but still QR', async () => {
  await fill(page, { pa: 'asha@zzbank' }); await page.waitForTimeout(500);
  ok((await vstat()).includes('recognise'), await vstat());
  eq(await decodeStage(page), await code(page));
});
await T('paste full upi link fills fields', async () => {
  await fill(page, { pa: '', pn: '', am: '', tn: '' });
  await page.getByLabel('UPI ID').focus();
  await page.evaluate(() => { const el = document.activeElement; const dt = new DataTransfer(); dt.setData('text', 'upi://pay?pa=ravi%40ybl&pn=Ravi%20Kumar&am=250.50&cu=INR&tn=Thanks%20bhai'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
  await page.waitForTimeout(500);
  const v = await page.evaluate(() => [...document.querySelectorAll('.upiqr-card input[type=text]')].slice(0, 4).map((i) => i.value));
  eq(v.join('|'), 'ravi@ybl|Ravi Kumar|250.50|Thanks bhai'); eq(await decodeStage(page), await code(page));
  return await code(page);
});
for (const am of ['0', '100001', '100000', '30.5', '0.01', '1.', '.5', '1e5', '00012']) {
  await T('amount ' + am, async () => {
    await fill(page, { pa: 'ravi@ybl', am: '' }); await page.getByLabel('Amount (optional)').pressSequentially(am); await page.waitForTimeout(500);
    const errs = await page.locator('.field__error').allInnerTexts(); const empty = await stage(page).locator('.upiqr-stage__empty').count();
    const c = empty ? '(no qr)' : await code(page);
    return `field=${await page.getByLabel('Amount (optional)').inputValue()} errs=${errs.join('/')} qr=${empty ? 'no' : 'yes'} ${c.slice(0, 90)}`;
  });
}
await T('negative amount typed', async () => {
  await fill(page, { am: '' }); await page.getByLabel('Amount (optional)').pressSequentially('-5'); await page.waitForTimeout(400);
  return 'field=' + (await page.getByLabel('Amount (optional)').inputValue());
});
await T('note counter + maxlength', async () => {
  await fill(page, { tn: 'x'.repeat(120) }); const v = await page.getByLabel('Note').inputValue();
  eq(v.length, 80); const h = await page.locator('.field__hint', { hasText: '/80' }).innerText(); ok(h.startsWith('80/80'), h);
});
await T('very long payee name (99) no overflow, decodes', async () => {
  await fill(page, { am: '50', tn: 'Chai', pn: 'Maharaja Bhaiyya Ji Ki Famous Original Authentic Chai Aur Samosa Corner Since 1952 Near Old Railway Station Road' });
  const len = (await page.getByLabel('Payee name').inputValue()).length; eq(len, 99);
  const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth); ok(!over, 'overflow');
  eq(await decodeStage(page), await code(page)); return 'len ' + len;
});
await T('unicode name decodes', async () => {
  await fill(page, { pn: 'आशा चाय & Co. #1 ₹', tn: 'चाय पिला दो' });
  const d = await decodeStage(page); eq(d, await code(page)); return d;
});
await T('quick amount chips', async () => {
  await page.getByRole('button', { name: '₹100', exact: true }).click(); eq(await page.getByLabel('Amount (optional)').inputValue(), '100');
  await page.getByRole('button', { name: 'Any amount' }).click(); eq(await page.getByLabel('Amount (optional)').inputValue(), '');
});

// styles
await fill(page, { pa: 'asha@okaxis', pn: 'Asha Chai', am: '50', tn: 'Chai' });
const presets = ['Classic', 'Kulhad', 'Cardamom', 'Masala', 'Midnight', 'Marigold frame'];
for (const p of presets) await T('preset ' + p + ' decodes', async () => {
  await radio(page, p).click(); const d = await decodeStage(page); eq(d, await code(page));
  return await page.locator('.upiqr-scan .chip').innerText();
});
await radio(page, 'Classic').click();
for (const m of ['Square', 'Rounded', 'Dots', 'Diamond']) for (const f of ['Square', 'Rounded', 'Circle']) await T(`shape ${m} x finder ${f}`, async () => {
  await page.locator('fieldset', { hasText: 'Dot shape' }).locator('.upiqr-radio', { hasText: m }).click();
  await page.locator('fieldset', { hasText: 'Corner eye shape' }).locator('.upiqr-radio', { hasText: f }).click();
  const d = await decodeStage(page); eq(d, await code(page));
});
await browser.close();
console.log('console issues:', logs);
