import { launch, makeCreator, BASE, ok } from './chk-lib.mjs';
const c = await makeCreator();
const { b, p, issues } = await launch({ width: 1280, height: 1000 });
const j = (status, body) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
const submit = () => p.locator('.support-form button[type=submit]').click();
await p.goto(`${BASE}/${c.handle}`, { waitUntil: 'networkidle' });
// 429 on create
await p.route('**/supports', (r) => r.request().method() === 'POST' ? r.fulfill(j(429, { error: { code: 'rate_limited', message: 'Too many requests' } })) : r.fallback());
await submit(); await p.waitForTimeout(400);
console.log('429 create:', await p.locator('.support-alert').allInnerTexts(), 'btn', (await p.locator('.support-form button[type=submit]').innerText()).trim());
// network failure
await p.unroute('**/supports'); await p.route('**/supports', (r) => r.request().method() === 'POST' ? r.abort() : r.fallback());
await submit(); await p.waitForTimeout(400);
console.log('network create:', await p.locator('.support-alert').allInnerTexts());
// 422 field errors
await p.unroute('**/supports'); await p.route('**/supports', (r) => r.request().method() === 'POST' ? r.fulfill(j(422, { error: { code: 'validation_failed', message: 'Fix fields', fields: { message: 'Message too long.' } } })) : r.fallback());
await submit(); await p.waitForTimeout(400);
console.log('422 create:', await p.locator('.field__error, .support-alert').allInnerTexts());
// 409
await p.unroute('**/supports'); await p.route('**/supports', (r) => r.request().method() === 'POST' ? r.fulfill(j(409, { error: { code: 'creator_not_ready', message: 'not ready' } })) : r.fallback());
await submit(); await p.waitForTimeout(400);
console.log('409:', await p.locator('.support-empty').innerText());
await p.screenshot({ path: '.qa-shots/chk-notready-widget.png' });
await p.getByRole('button', { name: 'Check again' }).click();
console.log('after check again form back:', await p.locator('.support-form').count());
// claim errors
await p.unroute('**/supports');
for (const [label, handler] of [['404', (r) => r.fulfill(j(404, { error: { code: 'not_found', message: 'nf' } }))], ['429', (r) => r.fulfill(j(429, { error: { code: 'rate', message: 'slow' } }))], ['network', (r) => r.abort()]]) {
  await p.route('**/claim', (r) => handler(r));
  await submit(); await p.waitForSelector('[role=dialog]');
  await p.getByRole('button', { name: /I.ve paid/ }).click(); await p.waitForTimeout(500);
  console.log('claim', label, await p.locator('[role=dialog] .support-alert').allInnerTexts());
  if (label === '404') {
    await p.screenshot({ path: '.qa-shots/chk-claim404.png' });
    await p.getByRole('button', { name: 'Start again' }).click(); await p.waitForTimeout(500);
    console.log(' start again -> dialog', await p.locator('[role=dialog]').count(), 'resume', await p.locator('.support-resume').count());
  } else {
    // retry works after unroute
    await p.unroute('**/claim');
    await p.getByRole('button', { name: 'Try again' }).click(); await p.waitForTimeout(600);
    console.log(' retry ->', (await p.locator('[role=dialog]').innerText()).slice(0, 60).replace(/\n/g, ' '));
    await p.getByRole('button', { name: 'Done' }).click(); await p.waitForTimeout(400);
    await p.route('**/claim', () => {}); await p.unroute('**/claim');
  }
  await p.unroute('**/claim').catch(() => {});
}
// Change amount
await submit(); await p.waitForSelector('[role=dialog]');
await p.getByRole('button', { name: 'Change amount' }).click(); await p.waitForTimeout(500);
console.log('change amount: dialog', await p.locator('[role=dialog]').count(), 'resume', await p.locator('.support-resume').count(), 'focus', await p.evaluate(() => document.activeElement.textContent.slice(0, 20)));
// mid-way close then change amount to 5 -> new request, resume shows new amount?
await p.getByRole('radio', { name: '5 chai' }).click(); await submit(); await p.waitForSelector('[role=dialog]');
console.log('new amount', await p.locator('.support-amount').innerText());
await p.mouse.click(5, 5); await p.waitForTimeout(400);
await p.getByRole('radio', { name: '3 chai' }).click();
console.log('resume after changing count to 3:', await p.locator('.support-resume').allInnerTexts(), '(stale amount vs selection?)');
// Resubmit while pending -> new support created
await submit(); await p.waitForSelector('[role=dialog]'); console.log('resubmit amount', await p.locator('.support-amount').innerText());
// double-click submit guard
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
console.log('issues', issues);
await b.close();
