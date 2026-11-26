import { launch, newPage, shot, overflow, log, BASE, stripOrigin } from './onb-lib.mjs';
const [handle, W = '390'] = process.argv.slice(2);
const PW = 'Chai-Pila-Do-42!';
const b = await launch();
const { ctx, p } = await newPage(b, { width: +W });
await stripOrigin(ctx);
await p.goto(`${BASE}/login?next=/dashboard/page`, { waitUntil: 'networkidle' });
await p.fill('input[autocomplete=username]', `${handle}@example.com`);
await p.fill('input[autocomplete=current-password]', PW);
await p.click('button[type=submit]');
await p.waitForURL(/dashboard\/page/);
await p.waitForSelector('.dash-editor');
await p.waitForTimeout(500);
const savebar = () => p.locator('.dash-savebar__msg').innerText();
const saveBtn = p.locator('button:has-text("Save changes")');
log('title', await p.title(), '| savebar', await savebar(), '| save disabled', await saveBtn.isDisabled());
await shot(p, `onb5-editor-${W}`);
log('overflow', await overflow(p));
// dirty + preview
await p.fill('input[autocomplete=name]', 'Renamed Chai Wala');
log('dirty', await savebar(), '| preview name', await p.locator('.dash-pv__name').innerText());
await p.fill('input[placeholder^="Writing about"]', 'x'.repeat(95));
log('tagline count', await p.locator('.dash-count').nth(1).innerText());
await saveBtn.click(); await p.waitForTimeout(300);
log('errors (tagline over)', await p.locator('.field__error').allInnerTexts(), 'toast', await p.locator('.toast').allInnerTexts(), 'focus', await p.evaluate(() => document.activeElement?.value?.length));
await p.fill('input[placeholder^="Writing about"]', 'Drawing tiny cities');
// links
await p.click('button:has-text("Add link")');
await p.fill('input[placeholder="My blog"]', 'Blog');
await p.fill('input[type=url]', 'not a url');
await saveBtn.click(); await p.waitForTimeout(300);
log('link errors', await p.locator('.field__error').allInnerTexts());
await p.fill('input[type=url]', 'example.com/me');
await p.locator('input[type=url]').blur();
log('normalized url', await p.inputValue('input[type=url]'));
// price validation
await p.fill('input[type=number]', '5');
await saveBtn.click(); await p.waitForTimeout(300);
log('price err', await p.locator('.field__error').allInnerTexts());
await p.click('.dash-preset:has-text("₹50")');
log('preview price', await p.locator('.dash-pv__cta').innerText());
// cover + avatar
await p.click('.dash-swatch.cover--masala');
log('preview cover class', await p.locator('.dash-pv__cover').getAttribute('class'));
// avatar upload (image)
await p.locator('.dash-seg__file input').setInputFiles('.qa-shots/fixtures/noise.jpg');
await p.waitForTimeout(800);
log('avatar after upload', await p.evaluate(() => { const i = document.querySelector('.dash-avatar-ed img'); return i && { len: i.src.length, w: i.naturalWidth }; }));
await shot(p, `onb5-editor-dirty-${W}`);
// save with API field errors (simulate 422)
await p.route('**/api/me', (r) => r.request().method() === 'PATCH' ? r.fulfill({ status: 422, contentType: 'application/json', body: JSON.stringify({ error: { code: 'validation', message: 'bad', fields: { tagline: 'Server says tagline is silly', category: 'Pick a real category' } } }) }) : r.fallback());
await saveBtn.click(); await p.waitForTimeout(400);
log('api field errors', await p.locator('.field__error').allInnerTexts(), 'toast', await p.locator('.toast').allInnerTexts());
await p.unroute('**/api/me');
await saveBtn.click(); await p.waitForTimeout(700);
log('saved: savebar', await savebar(), 'toast', await p.locator('.toast').allInnerTexts());
const m = await p.evaluate(async () => (await fetch('/api/me')).json());
log('server', m.creator.name, m.creator.tagline, m.creator.chaiPrice, m.creator.cover, m.creator.avatar.kind, JSON.stringify(m.creator.links));
// discard
await p.fill('input[autocomplete=name]', 'Temp');
await p.click('button:has-text("Discard")');
log('discard ->', await p.inputValue('input[autocomplete=name]'), await savebar());
// beforeunload when dirty
await p.fill('input[autocomplete=name]', 'Dirty again');
let dialog = null; p.once('dialog', async (d) => { dialog = d.type(); await d.dismiss(); });
await p.goto(`${BASE}/dashboard`, { waitUntil: 'commit' }).catch(() => {});
await p.waitForTimeout(500);
log('beforeunload dialog', dialog);
// in-app nav while dirty (no guard?)
await p.goto(`${BASE}/dashboard/page`, { waitUntil: 'networkidle' }).catch(() => {});

// ---- UPI page
await p.goto(`${BASE}/dashboard/upi`, { waitUntil: 'networkidle' });
await p.waitForTimeout(500);
await shot(p, `onb5-upi-${W}`);
log('overflow upi', await overflow(p), 'masked', await p.locator('.dash-upi-id code').innerText(), 'qr', await p.locator('.dash-qr svg').count());
await p.click('button:has-text("Show")'); log('shown', await p.locator('.dash-upi-id code').innerText());
await p.click('button:has-text("Change")');
for (const v of ['bad', 'a@b', 'who@unknownpsp', 'new.id@okaxis']) {
  await p.fill('input[placeholder="yourname@okaxis"]', v); await p.waitForTimeout(100);
  log('upi', v, p.locator ? await p.locator('.field__error').allInnerTexts() : '', await p.locator('.dash-ok').allInnerTexts(), 'hint', await p.locator('.field__hint').first().innerText(), 'saveDisabled', await p.locator('button:has-text("Save UPI ID")').isDisabled());
}
await p.click('button:has-text("Save UPI ID")'); await p.waitForTimeout(600);
log('saved upi toast', await p.locator('.toast').allInnerTexts(), 'masked', await p.locator('.dash-upi-id code').innerText());
await p.fill('#' + (await p.locator('input[type=number]').getAttribute('id')), '9');
await p.click('button:has-text("Save price")'); await p.waitForTimeout(200);
log('price err', await p.locator('.field__error').allInnerTexts());
await p.fill('input[type=number]', '40'); await p.click('button:has-text("Save price")'); await p.waitForTimeout(500);
log('price saved toast', await p.locator('.toast').allInnerTexts());
log('issues', p.issues);
await b.close();
