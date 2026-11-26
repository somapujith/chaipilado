import { launch, newPage, log, BASE } from './onb-lib.mjs';
import { active, PW } from './fixa-lib.mjs';
const b = await launch();
const suffix = Math.random().toString(36).slice(2, 7);
const handle = `qa_fix_${suffix}`;
const email = `${handle}@example.com`;
let signedUp = false;
let cookie = null;
try {
  // ---------- Login (desktop)
  {
    const { p } = await newPage(b, { width: 1280, height: 900 });
    await p.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
    await p.click('button[type=submit]');
    await p.waitForTimeout(250);
    log('login empty submit -> focus', await active(p));
    await p.fill('input[autocomplete=username]', 'nobody_here_xyz');
    await p.fill('input[autocomplete=current-password]', 'Wrong-Password-1');
    await p.focus('button[type=submit]');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(800);
    log('login bad creds -> focus', await active(p), '| submit aria-disabled', await p.getAttribute('button[type=submit]', 'aria-disabled'), 'disabled attr', await p.getAttribute('button[type=submit]', 'disabled'));
    // while busy: slow the request and check focus stays on the button
    await p.route('**/api/auth/login', async (r) => { await new Promise((res) => setTimeout(res, 800)); r.continue(); });
    await p.focus('button[type=submit]');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(250);
    log('login busy -> focus', await active(p), '| aria-disabled', await p.getAttribute('button[type=submit]', 'aria-disabled'));
    await p.keyboard.press('Enter'); // guarded second submit
    await p.waitForTimeout(1200);
    await p.close();
  }
  // ---------- Signup journey (mobile)
  const { ctx, p } = await newPage(b, { width: 390, height: 844 });
  await p.goto(`${BASE}/signup?handle=${handle}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  await p.fill('input[autocomplete=name]', 'Fix Tester');
  await p.click('button[type=submit]');
  await p.fill('input[type=email]', email);
  await p.fill('input[autocomplete=new-password]', PW);
  log('terms link text', JSON.stringify(await p.locator('.onb-check a').allInnerTexts()));
  // touch targets
  const box = async (sel) => (await p.locator(sel).first().boundingBox());
  const tg = { 'pw toggle': await box('.onb-pw__toggle'), 'preview summary': await box('.onb-previewbox summary') };
  log('touch targets (h):', JSON.stringify(Object.fromEntries(Object.entries(tg).map(([k, v]) => [k, v && Math.round(v.height)]))));
  log('mobile progress role', await p.locator('.onb-progress__bar').getAttribute('role'));
  // Create account with empty agree -> focus
  await p.click('button:has-text("Create my account")');
  await p.waitForTimeout(250);
  log('agree missing -> focus', await active(p));
  await p.check('.onb-check input');
  await p.click('button:has-text("Create my account")');
  await p.waitForSelector('h1:has-text("Tell your story")');
  signedUp = true;
  log('story heading focus', await active(p));
  const c = await ctx.cookies();
  cookie = c.find((x) => x.name === 'cpd_sid')?.value;
  log('bg names (story)', JSON.stringify(await p.locator('input[name=onb-bg] + span + .sr-only').allInnerTexts()));
  await p.click('button:has-text("Continue")');
  await p.waitForSelector('h1:has-text("Where should chai go?")');
  // UPI invalid submit -> focus
  await p.fill('input[placeholder="yourname@okaxis"]', 'bad');
  await p.focus('button[type=submit]');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(250);
  log('upi invalid -> focus', await active(p));
  await p.fill('input[placeholder="yourname@okaxis"]', 'qa.fix@okaxis');
  await p.click('button:has-text("Save and finish")');
  await p.waitForSelector('h1:has-text("live")');
  await p.click('button:has-text("Go to my dashboard")');
  await p.waitForURL(/dashboard/);
  await p.waitForSelector('.dash-main');
  log('reached dashboard:', p.url());
  // dashboard mobile touch targets
  await p.goto(`${BASE}/dashboard/page`, { waitUntil: 'networkidle' });
  await p.click('button:has-text("Add link")');
  const hs = async (sel) => p.locator(sel).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }));
  log('emoji sizes', [...new Set(await hs('.dash-emojis button'))], 'bg sizes', [...new Set(await hs('.dash-bgs button'))]);
  log('btn--sm sizes', [...new Set(await hs('.dash .btn--sm'))], 'iconbtn', [...new Set(await hs('.dash-iconbtn'))]);
  const ov = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: innerWidth }));
  log('overflow', JSON.stringify(ov));
  await p.screenshot({ path: '.qa-shots/fixa-editor-mobile.png', fullPage: false });
  await p.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  log('mobile skip link present', await p.locator('.skip-link', { hasText: 'Skip to dashboard' }).count());
  log('issues', p.issues);
} finally {
  await b.close();
  if (signedUp && cookie) {
    const r = await fetch(`${BASE}/api/me`, { method: 'DELETE', headers: { 'Content-Type': 'application/json', Cookie: `cpd_sid=${cookie}` }, body: JSON.stringify({ password: PW }) });
    log('deleted', r.status);
  }
}
