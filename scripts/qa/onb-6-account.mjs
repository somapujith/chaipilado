import { launch, newPage, shot, overflow, log, BASE } from './onb-lib.mjs';
const [handle, W = '390'] = process.argv.slice(2);
const PW = process.env.PW0 || 'Chai-Pila-Do-42!';
const NEW = process.env.PW1 || 'Brand-New-Pass-77';
const email = `${handle}@example.com`;
const b = await launch();
const { ctx, p } = await newPage(b, { width: +W });
const login = async (id, pw, next) => {
  await p.goto(`${BASE}/login${next ? `?next=${encodeURIComponent(next)}` : ''}`, { waitUntil: 'networkidle' });
  await p.fill('input[autocomplete=username]', id);
  await p.fill('input[autocomplete=current-password]', pw);
  await p.click('button[type=submit]');
  await p.waitForTimeout(900);
};

// ---- login errors
await p.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await shot(p, `onb6-login-${W}`);
log('overflow login', await overflow(p), 'navbar hidden?', !(await p.locator('header.navbar, .navbar').first().isVisible().catch(() => false)));
await p.click('button[type=submit]');
log('empty ->', await p.locator('.field__error').allInnerTexts());
await login(email, 'wrong-password');
log('wrong pw ->', await p.locator('.onb-banner').allInnerTexts(), p.url());
await login('nobody_here', 'whatever123');
log('unknown user ->', await p.locator('.onb-banner').allInnerTexts());
await shot(p, `onb6-login-err-${W}`, false);
// show/hide pw
await p.fill('input[autocomplete=current-password]', 'abc'); await p.click('.onb-pw__toggle');
log('show pw type', await p.locator('.onb-pw input').getAttribute('type'));

// ---- next safety
for (const next of ['//evil.com', 'https://evil.com/x', '/\\evil.com', 'javascript:alert(1)', '/dashboard/account']) {
  await ctx.clearCookies();
  await login(handle, PW, next);
  log('next', JSON.stringify(next), '->', p.url());
}
// already signed in -> /login and /signup redirect
await p.goto(`${BASE}/login`, { waitUntil: 'networkidle' }); log('signed-in /login ->', p.url());
await p.goto(`${BASE}/login?next=//evil.com`, { waitUntil: 'networkidle' }); log('signed-in /login?next=//evil.com ->', p.url());
await p.goto(`${BASE}/signup`, { waitUntil: 'networkidle' }); log('signed-in /signup ->', p.url());

// ---- account page
await p.goto(`${BASE}/dashboard/account`, { waitUntil: 'networkidle' });
await p.waitForTimeout(400);
await shot(p, `onb6-account-${W}`);
log('overflow account', await overflow(p), 'email shown', await p.locator('input[readonly]').first().inputValue());
const pwForm = p.locator('form:has(h2), section:has(#pw-h) form').first();
const cur = p.locator('section:has(#pw-h) input').nth(0), nw = p.locator('section:has(#pw-h) input').nth(1), cf = p.locator('section:has(#pw-h) input').nth(2);
await p.click('button:has-text("Update password")');
log('empty pw errs', await p.locator('section:has(#pw-h) .field__error').allInnerTexts());
await cur.fill('wrong-current'); await nw.fill(NEW); await cf.fill('mismatch');
await p.click('button:has-text("Update password")');
log('mismatch', await p.locator('section:has(#pw-h) .field__error').allInnerTexts());
await cf.fill(NEW); await p.click('button:has-text("Update password")'); await p.waitForTimeout(600);
log('wrong current ->', await p.locator('section:has(#pw-h) .field__error').allInnerTexts(), 'toast', await p.locator('.toast').allInnerTexts(), 'still signed in', p.url());
await cur.fill(PW); await nw.fill('short'); await cf.fill('short'); await p.click('button:has-text("Update password")');
log('short', await p.locator('section:has(#pw-h) .field__error').allInnerTexts());
await nw.fill(NEW); await cf.fill(NEW); await p.click('button:has-text("Update password")'); await p.waitForTimeout(700);
log('changed ->', await p.locator('.toast').allInnerTexts(), 'fields cleared', await cur.inputValue() === '');

// logout then login with new, old fails
await p.click('.dash-main button:has-text("Log out")'); await p.waitForTimeout(800);
log('after logout', p.url(), await p.title());
await login(handle, PW); log('old pw ->', await p.locator('.onb-banner').allInnerTexts());
await login(handle, NEW); log('new pw ->', p.url());
await p.goto(`${BASE}/dashboard/account`, { waitUntil: 'networkidle' });

// ---- delete flow
await p.click('button:has-text("Delete my account")');
const del = p.locator('button:has-text("Delete forever")');
log('delete disabled initially', await del.isDisabled());
const typed = p.locator('.dash-danger__form input').nth(0), pw = p.locator('.dash-danger__form input').nth(1);
await typed.fill('wrong'); await pw.fill(NEW); log('wrong handle disabled', await del.isDisabled());
await typed.fill(handle); await pw.fill('wrong-password'); log('ready', !(await del.isDisabled()));
await shot(p, `onb6-danger-${W}`);
await del.click(); await p.waitForTimeout(700);
log('wrong pw ->', await p.locator('.dash-danger__form .field__error').allInnerTexts(), p.url());
await pw.fill(NEW); await del.click(); await p.waitForTimeout(1200);
log('deleted ->', p.url(), 'toast', await p.locator('.toast').allInnerTexts());
const r = await fetch(`${BASE}/api/creators/${handle}`); log('public page after delete', r.status);
await login(handle, NEW); log('login after delete ->', await p.locator('.onb-banner').allInnerTexts());
await p.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' }); log('/dashboard signed out ->', p.url());
log('issues', p.issues);
await b.close();
