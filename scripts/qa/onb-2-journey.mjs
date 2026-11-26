import { launch, newPage, shot, overflow, log, BASE, stripOrigin } from './onb-lib.mjs';
const W = +(process.argv[2] || 390);
const b = await launch();
const { ctx, p } = await newPage(b, { width: W });
await stripOrigin(ctx);
const suffix = Date.now().toString(36).slice(-5);
const handle = 'qa_onb_' + suffix, email = `qa_onb_${suffix}@example.com`, PW = 'Chai-Pila-Do-42!';
const patches = [];
p.on('request', (r) => { if (r.method() === 'PATCH') patches.push(r.postData()); });
const me = () => p.evaluate(async () => (await fetch('/api/me')).json());

await p.goto(`${BASE}/signup?handle=${handle}`, { waitUntil: 'networkidle' });
await p.waitForTimeout(700);
await p.fill('input[autocomplete=name]', 'Qa Onb Chai');
await p.click('button[type=submit]');
await p.fill('input[type=email]', email);
await p.fill('input[autocomplete=new-password]', PW);
await p.check('.onb-check input');
await p.click('button:has-text("Create my account")');
await p.waitForSelector('h1:has-text("Tell your story")');
log('signed up; title:', await p.title(), 'focus:', await p.evaluate(() => document.activeElement?.textContent));
log('password in storage?', await p.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage)).then((s) => s.includes(PW)));

// ---- dup email (second context, no signed-in state)
{
  const c2 = await newPage(b, { width: W }); await stripOrigin(c2.ctx);
  const q = c2.p;
  await q.goto(`${BASE}/signup?handle=${handle}_2`, { waitUntil: 'networkidle' }); await q.waitForTimeout(700);
  await q.fill('input[autocomplete=name]', 'Dup'); await q.click('button[type=submit]');
  await q.fill('input[type=email]', email); await q.fill('input[autocomplete=new-password]', PW); await q.check('.onb-check input');
  await q.click('button:has-text("Create my account")'); await q.waitForTimeout(800);
  log('dup email ->', JSON.stringify(await q.locator('.field__error').allInnerTexts()), 'link:', await q.locator('.field__error a').count(), 'on step', await q.locator('h1').innerText(), 'focus', await q.evaluate(() => document.activeElement?.type));
  await shot(q, `onb2-dup-${W}`);
  await q.goto(`${BASE}/signup?handle=${handle}`, { waitUntil: 'networkidle' }); await q.waitForTimeout(900);
  log('taken handle in link ->', await q.locator('#onb-handle-status').innerText());
  await c2.ctx.close();
}

// ---- story step
await shot(p, `onb2-story-${W}`);
log('overflow story', await overflow(p));
const file = p.locator('input[type=file]');
await file.setInputFiles('.qa-shots/fixtures/bad.txt');
await p.waitForTimeout(300);
log('bad file ->', await p.locator('.onb-avatar-row ~ .field__error').allInnerTexts());
await file.setInputFiles('.qa-shots/fixtures/noise.jpg');
await p.waitForSelector('button:has-text("Change photo")');
const imgInfo = await p.evaluate(async () => {
  const img = document.querySelector('.onb-avatar-row img');
  return img ? { len: img.src.length, w: img.naturalWidth, h: img.naturalHeight, head: img.src.slice(0, 30) } : null;
});
log('noise.jpg avatar', JSON.stringify(imgInfo));
await shot(p, `onb2-story-photo-${W}`);
await p.click('button:has-text("Remove photo")');
await file.setInputFiles('.qa-shots/fixtures/photo.png');
await p.waitForSelector('button:has-text("Change photo")');
log('photo.png avatar', JSON.stringify(await p.evaluate(() => { const i = document.querySelector('.onb-avatar-row img'); return { len: i.src.length, w: i.naturalWidth, h: i.naturalHeight }; })));
await p.click('label.onb-opt:has-text("Emoji 🎨")');
log('emoji clears photo:', !(await p.locator('button:has-text("Change photo")').count()));
await file.setInputFiles('.qa-shots/fixtures/noise.jpg');
await p.waitForSelector('button:has-text("Change photo")');
await p.fill('input[placeholder^="Illustrator"]', 'x'.repeat(120));
log('tagline len capped:', await p.inputValue('input[placeholder^="Illustrator"]').then((v) => v.length), await p.locator('.field__hint', { hasText: '/90' }).innerText());
await p.fill('input[placeholder^="Illustrator"]', 'Drawing tiny cities, one chai at a time');
await p.fill('textarea', 'Hello! '.repeat(30));
log('about hint', await p.locator('.field__hint', { hasText: '/2000' }).innerText());
await p.selectOption('select', 'Artists & Illustrators');
await p.click('label.onb-opt:has(.cover--dusk)');
await shot(p, `onb2-story-filled-${W}`);
await p.click('button:has-text("Continue")');
await p.waitForSelector('h1:has-text("Where should chai go?")');
const m1 = await me();
log('server after story: avatar kind', m1.creator.avatar.kind, 'dataUrl len', m1.creator.avatar.dataUrl?.length, 'cat', m1.creator.category, 'cover', m1.creator.cover, 'tagline', m1.creator.tagline);

await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(600);
log('reload after story ->', await p.locator('h1').innerText());
await shot(p, `onb2-upi-${W}`);
const upi = p.locator('input[placeholder="yourname@okaxis"]');
for (const v of ['abc', 'a@b', 'asha@', 'asha@okaxis', 'asha.verma@unknownpsp', 'sp ace@okaxis']) {
  await upi.fill(v); await upi.blur(); await p.waitForTimeout(150);
  log('upi', JSON.stringify(v), '->', await p.locator('.field__error').allInnerTexts(), await p.locator('.onb-status').allInnerTexts(), 'qr?', !!(await p.locator('.onb-testqr svg').count()));
}
await upi.fill('asha@');
await p.click('button:has-text("Save and finish")').catch(() => {}); await p.waitForTimeout(200);
log('submit with bad upi: stays?', await p.locator('h1').innerText());
await upi.fill('qa.test@okaxis'); await p.waitForTimeout(200);
log('valid ->', await p.locator('.onb-status').allInnerTexts(), 'qr?', !!(await p.locator('.onb-testqr svg').count()));
await shot(p, `onb2-upi-valid-${W}`);
await p.click('label.onb-opt:has-text("Custom")');
for (const v of ['5', '9', '10', '500', '501', '', 'abc']) {
  await p.fill('#onb-custom-price', v); await p.waitForTimeout(100);
  log('price', JSON.stringify(v), '->', await p.locator('#onb-custom-err').count() ? 'ERR' : 'ok', 'saveDisabled', await p.locator('button:has-text("Save and finish")').isDisabled());
}
await p.fill('#onb-custom-price', '25');
await p.click('button:has-text("Save and finish")');
await p.waitForSelector('h1:has-text("Shabaash")');
log('live; focus', await p.evaluate(() => document.activeElement?.textContent));
const m2 = await me();
log('server after upi:', m2.creator.upiId, m2.creator.chaiPrice, JSON.stringify(m2.creator.onboarding));
await shot(p, `onb2-live-${W}`);
log('overflow live', await overflow(p));
await p.click('button:has-text("Copy link")'); await p.waitForTimeout(400);
log('clip', await p.evaluate(() => navigator.clipboard.readText()), '| toast', await p.locator('.toast').allInnerTexts());
await shot(p, `onb2-live-toast-${W}`, false);
log('wa href', await p.locator('a:has-text("WhatsApp")').getAttribute('href'));
log('x href', await p.locator('a:has-text("Share on X")').getAttribute('href'));
log('qr svg', await p.locator('.onb-live__qr svg').count());
const m3 = await me(); log('shared mark after copy', m3.creator.onboarding.checklist.shared);
await p.click('button:has-text("Go to my dashboard")');
await p.waitForURL(/\/dashboard/);
await p.waitForTimeout(800);
log('dashboard url', p.url(), 'title', await p.title());
await shot(p, `onb2-dash-${W}`);
await ctx.storageState({ path: `.qa-shots/state-${handle}.json` });
console.log('PATCH bodies lens', patches.map((x) => x.length));
console.log('issues', p.issues);
console.log('HANDLE', handle, 'EMAIL', email, 'PW', PW);
await b.close();
