import { launch, makeCreator, BASE, ok, api } from './chk-lib.mjs';
import jsQR from 'jsqr'; import sharp from 'sharp';
const mobile = process.argv[2] === 'mobile';
const c = await makeCreator();
const { b, p, issues } = await launch(mobile
  ? { width: 390, height: 844, mobile: true, ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' }
  : { width: 1280, height: 1000 });
const tag = mobile ? 'm' : 'd';
await p.goto(`${BASE}/${c.handle}`, { waitUntil: 'networkidle' });
await p.getByRole('radio', { name: '3 chai' }).click();
await p.locator('input[name=name]').fill('Asha K');
await p.locator('textarea[name=message]').fill('Loved your post! Keep going.');
const trigger = p.locator('.support-form button[type=submit]');
await trigger.focus();
const [resp] = await Promise.all([p.waitForResponse((r) => r.url().includes('/supports') && r.request().method() === 'POST'), trigger.click()]);
const body = await resp.json();
console.log('create status', resp.status(), JSON.stringify(body).slice(0, 600));
await p.waitForSelector('[role=dialog]');
await p.waitForTimeout(500);
await p.screenshot({ path: `.qa-shots/chk-pay-${tag}.png` });
const dlg = p.locator('[role=dialog]');
console.log('dialog attrs', await dlg.evaluate((d) => ({ labelled: document.getElementById(d.getAttribute('aria-labelledby'))?.innerText, desc: document.getElementById(d.getAttribute('aria-describedby'))?.innerText, modal: d.getAttribute('aria-modal') })));
console.log('focus in dialog:', await p.evaluate(() => !!document.activeElement.closest('[role=dialog]')), 'body overflow', await p.evaluate(() => document.body.style.overflow));
const exp = body.upi.uri;
ok(exp.startsWith('upi://pay?pa=qa.test%40okaxis') && /am=90(\.00)?&/.test(exp) && exp.includes('cu=INR') && exp.includes('tr=' + body.support.id), 'server uri shape: ' + exp);
ok(body.support.amount === 90, 'amount 90');
// QR
if (mobile) await p.locator('.support-more summary').click();
await p.waitForTimeout(300);
const frame = p.locator('.support-qr__frame svg');
await frame.evaluate((e) => e.scrollIntoView({ block: 'start' })); await p.waitForTimeout(200); const png = await frame.screenshot();
const { data, info } = await sharp(png).resize(600, 600, { kernel: 'nearest' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const q = jsQR(new Uint8ClampedArray(data), info.width, info.height);
ok(q && q.data === exp, 'QR decodes to server uri: ' + (q && q.data));
// links
console.log('app links', await p.locator('.support-apps a').evaluateAll((as) => as.map((a) => [a.textContent, a.href])));
console.log('visible QR first? order:', await p.locator('.support-step').evaluate((s) => [...s.querySelectorAll('.support-qr, .support-apps, .support-more')].map((e) => e.className + (e.offsetParent ? '' : '(hidden)'))));
// copy
await p.getByRole('button', { name: 'Copy UPI ID' }).click();
console.log('clipboard', await p.evaluate(() => navigator.clipboard.readText()));
await p.waitForTimeout(300);
console.log('toast', await p.locator('[role=status], .toast').allInnerTexts());
// Tab trap
const seq = []; for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); seq.push(await p.evaluate(() => { const a = document.activeElement; return (a.closest('[role=dialog]') ? 'in:' : 'OUT:') + (a.getAttribute('aria-label') || a.textContent.slice(0, 18)); })); }
console.log('tab seq', seq);
// Esc -> focus return
await p.keyboard.press('Escape'); await p.waitForTimeout(500);
console.log('after esc dialog', await p.locator('[role=dialog]').count(), 'focus', await p.evaluate(() => document.activeElement.textContent.slice(0, 20)), 'overflow', await p.evaluate(() => JSON.stringify(document.body.style.overflow)));
console.log('resume visible', await p.locator('.support-resume').innerText());
await p.screenshot({ path: `.qa-shots/chk-resume-${tag}.png` });
await p.getByRole('button', { name: 'Resume payment' }).click(); await p.waitForTimeout(400);
// backdrop click
await p.mouse.click(5, 5); await p.waitForTimeout(500);
console.log('after backdrop click dialog', await p.locator('[role=dialog]').count());
await p.getByRole('button', { name: 'Resume payment' }).click(); await p.waitForTimeout(400);
// claim
await p.getByRole('button', { name: /I.ve paid/ }).click(); await p.waitForTimeout(600);
await p.screenshot({ path: `.qa-shots/chk-done-${tag}.png` });
console.log('done text', await p.locator('[role=dialog]').innerText());
console.log('focus on heading?', await p.evaluate(() => document.activeElement.tagName));
await p.getByRole('button', { name: 'Done' }).click(); await p.waitForTimeout(500);
console.log('thanks', await p.locator('.support-thanks').allInnerTexts(), 'resume?', await p.locator('.support-resume').count(), 'msg value', JSON.stringify(await p.locator('textarea').inputValue()), 'name kept', await p.locator('input[name=name]').inputValue());
await p.screenshot({ path: `.qa-shots/chk-after-${tag}.png`, fullPage: true });
console.log('optimistic row:', await p.locator('.creator-support').allInnerTexts());
// private follow-up
await p.getByRole('radio', { name: '1 chai' }).click();
await p.locator('textarea[name=message]').fill('secret note');
await p.locator('.support-check input').check();
await p.locator('.support-form button[type=submit]').click(); await p.waitForSelector('[role=dialog]');
await p.getByRole('button', { name: /I.ve paid/ }).click(); await p.waitForTimeout(500); await p.getByRole('button', { name: 'Done' }).click(); await p.waitForTimeout(400);
console.log('feed after private:', await p.locator('.creator-support').allInnerTexts());
await p.reload({ waitUntil: 'networkidle' });
console.log('feed after reload:', await p.locator('.creator-support').allInnerTexts());
console.log('server feed:', JSON.stringify((await api(`/creators/${c.handle}/supports`)).data));
console.log('stats text', await p.locator('.creator-stats').innerText());
console.log('issues', issues);
await b.close();
