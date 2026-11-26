import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = 'http://localhost:5173';
const { sid, handle } = JSON.parse(fs.readFileSync('.qa-shots/a11y-account.json', 'utf8'));
const j = async (path, opts = {}) => { const r = await fetch(BASE + path, { ...opts, headers: { 'content-type': 'application/json', origin: BASE, ...(opts.headers || {}) } }); return { s: r.status, b: await r.json().catch(() => null) }; };
for (let i = 0; i < 3; i++) {
  const c = await j(`/api/creators/${handle}/supports`, { method: 'POST', body: JSON.stringify({ chais: i + 1, name: 'QA Fan ' + i, message: 'hello ' + i }) });
  if (c.s === 201) await j(`/api/supports/${c.b.support.id}/claim`, { method: 'POST', body: JSON.stringify({ claimToken: c.b.claimToken }) });
  console.log('seed support', c.s);
}
const ae = (p) => p.evaluate(() => { const e = document.activeElement; return `${e.tagName.toLowerCase()}.${(e.getAttribute('class') || '').split(' ')[0]} "${(e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 40).replace(/\s+/g, ' ')}"`; });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addCookies([{ name: 'cpd_sid', value: sid, domain: 'localhost', path: '/' }]);
const p = await ctx.newPage();
await p.goto(BASE + '/dashboard/supporters', { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
await p.screenshot({ path: '.qa-shots/a11y-dash-supporters.png' });
const confirm = p.locator('button[aria-label^="Confirm"]').first();
await confirm.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
console.log('after Confirm (keyboard), active =', await ae(p));
const rej = p.locator('button[aria-label^="Reject"]').first();
await rej.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
console.log('after Reject click, active =', await ae(p), '(Sure? group shown, autoFocus Cancel)');
await p.keyboard.press('Tab'); console.log('tab ->', await ae(p));
await p.keyboard.press('Shift+Tab');
await p.keyboard.press('Tab'); await p.keyboard.press('Shift+Tab'); // back to Yes reject
console.log('now', await ae(p));
await p.keyboard.press('Enter'); await p.waitForTimeout(900);
console.log('after "Yes, reject" active =', await ae(p));
await p.screenshot({ path: '.qa-shots/a11y-dash-supporters2.png' });
// account: delete flow focus
await p.goto(BASE + '/dashboard/account', { waitUntil: 'networkidle' });
await p.getByRole('button', { name: /Delete my account/ }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
console.log('after opening delete form, active =', await ae(p));
// validation error focus on password form
await p.getByRole('button', { name: 'Update password' }).click(); await p.waitForTimeout(300);
console.log('after invalid password submit, active =', await ae(p), 'alerts:', await p.locator('[role=alert]').allInnerTexts());
// page editor: remove link focus
await p.goto(BASE + '/dashboard/page', { waitUntil: 'networkidle' });
await p.getByRole('button', { name: 'Add link' }).click();
await p.getByRole('button', { name: 'Remove link 1' }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
console.log('after Remove link, active =', await ae(p));
// emoji radio arrow keys
const em = p.locator('.dash-emojis [role=radio]').first(); await em.focus(); await p.keyboard.press('ArrowRight');
console.log('emoji ArrowRight ->', await ae(p), '(radiogroup arrow support?)');
// tab order count through emoji group
await p.keyboard.press('Tab'); console.log('Tab ->', await ae(p));
// login form logged out
const ctx2 = await b.newContext({ viewport: { width: 1280, height: 900 } }); const q = await ctx2.newPage();
await q.goto(BASE + '/login', { waitUntil: 'networkidle' });
await q.getByRole('button', { name: 'Log in' }).click(); await q.waitForTimeout(300);
console.log('login empty submit: active =', await ae(q), 'alerts:', await q.locator('[role=alert]').allInnerTexts(), 'invalid inputs:', await q.locator('[aria-invalid=true]').count());
await q.screenshot({ path: '.qa-shots/a11y-login-errors.png' });
await q.getByLabel('Email or handle').fill('nobody@example.com'); await q.getByLabel('Password', { exact: true }).fill('wrongpass1'); await q.getByRole('button', { name: 'Log in' }).click(); await q.waitForTimeout(900);
console.log('login bad creds: active =', await ae(q), 'alerts:', await q.locator('[role=alert]').allInnerTexts());
// signup step1
await q.goto(BASE + '/signup', { waitUntil: 'networkidle' });
await q.getByLabel('Your page link').fill('ab'); await q.waitForTimeout(900);
console.log('signup short handle: status text =', await q.locator('#onb-handle-status').innerText(), '| aria-invalid', await q.getByLabel('Your page link').getAttribute('aria-invalid'));
await q.screenshot({ path: '.qa-shots/a11y-signup-step1.png' });
await b.close();
