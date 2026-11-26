import { launch, newPage, shot, overflow, log, BASE } from './onb-lib.mjs';
import sharp from 'sharp';
const W = +(process.argv[2] || 390);
const b = await launch();
const { ctx, p } = await newPage(b, { width: W }); if (!process.env.NO_STRIP) await (await import('./onb-lib.mjs')).stripOrigin(ctx);
const suffix = Date.now().toString(36).slice(-5);
const handle = 'qa_onb_' + suffix;
const email = `qa_onb_${suffix}@example.com`;

// Home claim form
await p.goto(BASE + '/', { waitUntil: 'networkidle' });
const inp = p.locator('input[placeholder*="yourname" i], input[name=handle]').first();
log('home claim input count', await inp.count());
await inp.fill(handle);
await p.keyboard.press('Enter');
await p.waitForURL(/\/signup/);
log('url', p.url(), 'title', await p.title());
await p.waitForSelector('h1');
await shot(p, `onb1-step1-${W}`);
log('handle prefilled', await p.inputValue('input[placeholder="yourname"]'), 'overflow', await overflow(p));
// availability
const status = () => p.locator('#onb-handle-status').innerText();
await p.waitForTimeout(800);
log('available ->', await status());
for (const h of ['devraj_codes', 'admin', 'ab', '9lives', 'Bad Name!']) {
  await p.fill('input[placeholder="yourname"]', h);
  await p.waitForTimeout(900);
  log(JSON.stringify(h), '->', JSON.stringify(await status()), 'value=', await p.inputValue('input[placeholder="yourname"]'), 'continue disabled=', await p.locator('button[type=submit]').isDisabled());
  if (h === 'devraj_codes') await shot(p, `onb1-taken-${W}`);
}
// suggestion click
await p.fill('input[placeholder="yourname"]', 'devraj_codes'); await p.waitForTimeout(900);
await p.locator('.onb-suggest .chip').first().click(); await p.waitForTimeout(900);
log('after suggestion', await p.inputValue('input[placeholder="yourname"]'), await status());
await p.fill('input[placeholder="yourname"]', handle); await p.waitForTimeout(900);
// continue without name
log('continue disabled w/o name', await p.locator('button[type=submit]').isDisabled());
await p.fill('input[autocomplete=name]', 'QA Onb Tester');
await p.click('button[type=submit]');
await p.waitForSelector('text=Create your account');
log('focused after step change:', await p.evaluate(() => document.activeElement?.textContent));
await shot(p, `onb1-step2-${W}`);
// refresh mid-wizard (step 2) -> resume?
await p.reload({ waitUntil: 'networkidle' });
log('after reload h1:', await p.locator('h1').innerText(), 'handle', await p.locator('.onb-lead strong').innerText().catch(() => '-'));
log('sessionStorage', await p.evaluate(() => JSON.stringify(sessionStorage)));
// back
await p.goBack().catch(() => {});
log('url after history back', p.url());
await p.goto(BASE + '/signup', { waitUntil: 'networkidle' });
log('h1 on /signup (no handle)', await p.locator('h1').innerText());

// account step validation
const email_ = p.locator('input[type=email]');
if (!(await email_.count())) { log('not on account step; clicking continue'); }
await p.click('button[type=submit]'); // expect continue (name+handle saved)
await p.waitForSelector('text=Create your account');
await p.click('button:has-text("Create my account")');
await p.waitForTimeout(300);
await shot(p, `onb1-step2-errors-${W}`);
log('empty errors:', JSON.stringify(await p.locator('.field__error').allInnerTexts()), 'focused:', await p.evaluate(() => document.activeElement?.type));
await p.fill('input[type=email]', 'notanemail');
await p.fill('input[autocomplete=new-password]', 'abc');
await p.check('.onb-check input');
await p.click('button:has-text("Create my account")');
await p.waitForTimeout(300);
log('bad email/pw:', JSON.stringify(await p.locator('.field__error').allInnerTexts()));
for (const pw of ['abc', 'password', 'aaaaaaaa', 'abcdefgh', 'Abcdefg1', 'Abcdefg1!xyz', 'Tr0ub4dor&3-horse-staple']) {
  await p.fill('input[autocomplete=new-password]', pw);
  log('pw', pw, '->', await p.locator('.onb-meter__label').innerText(), await p.locator('.onb-meter').getAttribute('data-score'));
}
await shot(p, `onb1-pw-strong-${W}`);
// duplicate email: use seeded? try a known demo email
const demoEmail = await (async () => null)();
await p.fill('input[type=email]', 'devraj@example.com');
await p.fill('input[autocomplete=new-password]', 'Abcdefg1!xyz');
await p.click('button:has-text("Create my account")');
await p.waitForTimeout(800);
log('dup email attempt ->', JSON.stringify(await p.locator('.field__error, .onb-banner').allInnerTexts()), p.url(), await p.locator('h1').innerText());
await shot(p, `onb1-dup-${W}`);
await ctx.storageState({ path: `.qa-shots/state-${W}.json` });
log('issues', p.issues.slice(0, 8));
console.log('HANDLE', handle, 'EMAIL', email);
await b.close();
