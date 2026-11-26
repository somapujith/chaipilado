import { launch, newPage, shot, overflow, log, BASE } from './onb-lib.mjs';
const [handle, W = '390'] = process.argv.slice(2);
const b = await launch();
// reduced motion + keyboard path through the wizard step 1
{
  const { ctx, p } = await newPage(b, { width: +W, reducedMotion: 'reduce' });
  await p.goto(`${BASE}/signup?handle=qa_onb_kbd${Date.now().toString(36).slice(-4)}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const seq = [];
  await p.locator('input[placeholder="yourname"]').focus();
  await p.keyboard.type('x'); await p.keyboard.press('Backspace');
  await p.keyboard.press('Tab'); // name
  await p.keyboard.type('Kbd User');
  await p.waitForTimeout(500);
  await p.keyboard.press('Enter');
  await p.waitForSelector('h1:has-text("Create your account")');
  log('kbd: enter submitted step1 -> step2; focus on', await p.evaluate(() => document.activeElement?.textContent));
  // tab order on step 2
  for (let i = 0; i < 9; i++) { await p.keyboard.press('Tab'); seq.push(await p.evaluate(() => { const e = document.activeElement; return (e.tagName + (e.type ? ':' + e.type : '') + ' ' + (e.textContent || e.placeholder || '').trim().slice(0, 20)); })); }
  log('tab order step2', seq);
  await shot(p, `onb7-reduced-${W}`, false);
  log('animation on .onb-step', await p.evaluate(() => getComputedStyle(document.querySelector('.onb-step')).animationDuration));
  log('issues', p.issues);
  await ctx.close();
}
// live step reduced motion confetti
if (handle) {
  const { ctx, p } = await newPage(b, { width: +W, reducedMotion: 'reduce' });
  // unfinished account? use resume
  await p.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await p.fill('input[autocomplete=username]', `${handle}@example.com`); await p.fill('input[autocomplete=current-password]', 'Chai-Pila-Do-42!');
  await p.click('button[type=submit]'); await p.waitForURL(/dashboard/); await p.waitForTimeout(500);
  log('banner', await p.locator('.dash-banner').allInnerTexts());
  await shot(p, `onb7-banner-${W}`, false);
  await p.click('.dash-banner a'); await p.waitForTimeout(700);
  log('continue setup ->', p.url(), await p.locator('h1').innerText(), 'confetti display', await p.evaluate(() => { const c = document.querySelector('.onb-confetti'); return c && getComputedStyle(c).display; }));
  await shot(p, `onb7-live-reduced-${W}`, false);
  log('issues', p.issues);
  await ctx.close();
}
await b.close();
