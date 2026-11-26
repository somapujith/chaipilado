import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = 'http://localhost:5173';
const { sid, handle } = JSON.parse(fs.readFileSync('.qa-shots/a11y-account.json', 'utf8'));
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const seen = new Set();
async function axe(p, label, w) {
  await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  const r = await p.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] } }));
  const out = [];
  for (const v of r.violations) for (const n of v.nodes) { const k = v.id + n.target.join(' '); if (seen.has(k + w)) continue; seen.add(k + w); out.push(`   [${v.impact}] ${v.id} :: ${n.target.join(' ')} :: ${(n.any[0] || n.all[0] || n.none[0] || {}).message?.slice(0, 150)}`); }
  console.log(`${w} ${label}: title="${await p.title()}" violations=${r.violations.length}${out.length ? '\n' + out.join('\n') : ''}`);
}
for (const w of [1280, 390]) {
  const mobile = w < 700;
  const opts = { viewport: { width: w, height: mobile ? 844 : 900 }, isMobile: mobile, hasTouch: mobile };
  // logged out
  {
    const ctx = await b.newContext(opts); const p = await ctx.newPage();
    await p.goto(BASE + '/login', { waitUntil: 'networkidle' }); await p.waitForTimeout(400); await axe(p, '/login (logged out)', w);
    await p.getByRole('button', { name: 'Log in' }).click(); await p.waitForTimeout(300); await axe(p, '/login empty-submit errors', w);
    await p.goto(BASE + '/signup', { waitUntil: 'networkidle' }); await p.waitForTimeout(400); await axe(p, '/signup step1 (logged out)', w);
    await p.getByLabel('Your page link').fill('qa_a11y_zz' + w); await p.getByLabel('Display name').fill('QA Zed'); await p.waitForTimeout(900);
    await axe(p, '/signup step1 filled/available', w);
    await p.getByRole('button', { name: 'Continue' }).click(); await p.waitForTimeout(500); await axe(p, '/signup step2', w);
    await p.getByRole('button', { name: 'Create my account' }).click(); await p.waitForTimeout(500); await axe(p, '/signup step2 errors', w);
    // upi qr filled states
    await p.goto(BASE + '/tools/upi-qr', { waitUntil: 'networkidle' });
    await p.locator('input[placeholder="yourname@okaxis"]').fill('qa.test@okaxis'); await p.locator('input[placeholder="Asha\'s Chai Stall"]').fill('QA Chai'); await p.waitForTimeout(800);
    await axe(p, '/tools/upi-qr filled', w);
    await p.getByRole('radio', { name: /Chai cup/ }).check({ force: true }).catch(() => {}); await p.waitForTimeout(400); await axe(p, '/tools/upi-qr +logo', w);
    await p.getByRole('tab', { name: 'Printable poster' }).click(); await p.waitForTimeout(700); await axe(p, '/tools/upi-qr poster filled', w);
    await p.screenshot({ path: `.qa-shots/a11y-upiqr-poster-${w}.png`, fullPage: true });
    // home/pricing FAQ open
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    for (const d of await p.locator('details').all()) await d.locator('summary').click();
    await axe(p, '/ all FAQ open', w);
    await p.goto(BASE + '/explore?q=dev&category=Developers%20%26%20Open%20Source', { waitUntil: 'networkidle' }); await p.waitForTimeout(600); await axe(p, '/explore filtered', w);
    await ctx.close();
  }
  // non-demo creator PayDialog
  {
    const ctx = await b.newContext(opts); const p = await ctx.newPage();
    await p.goto(BASE + '/' + handle, { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
    await p.locator('.support-card button[type=submit]').click(); await p.waitForTimeout(1000);
    await axe(p, `/${handle.slice(0, 12)}… PayDialog (real UPI)`, w);
    await p.screenshot({ path: `.qa-shots/a11y-paydialog-real-${w}.png` });
    for (const d of await p.locator('[role=dialog] details').all()) await d.locator('summary').click();
    await p.waitForTimeout(300); await axe(p, 'PayDialog details open', w);
    await p.screenshot({ path: `.qa-shots/a11y-paydialog-real-open-${w}.png` });
    if (!mobile) {
      const seq = []; for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); seq.push(await p.evaluate(() => { const e = document.activeElement; return `${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 22).replace(/\n/g, ' ')}"`; })); }
      console.log('  dialog tab cycle:', seq.join(' > '));
    }
    await ctx.close();
  }
  // signed in
  {
    const ctx = await b.newContext(opts); await ctx.addCookies([{ name: 'cpd_sid', value: sid, domain: 'localhost', path: '/' }]);
    const p = await ctx.newPage();
    for (const r of ['/signup', '/dashboard/account', '/dashboard', '/dashboard/supporters', '/dashboard/page']) { await p.goto(BASE + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(900); await axe(p, r + ' (signed in)', w); }
    await p.goto(BASE + '/dashboard/account', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: /Delete my account/ }).click(); await axe(p, '/dashboard/account delete form open', w);
    await p.goto(BASE + '/dashboard/page', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: 'Add link' }).click(); await p.getByRole('button', { name: 'Save changes' }).click({ force: true }).catch(() => {}); await axe(p, '/dashboard/page + link row', w);
    await p.goto(BASE + '/' + handle, { waitUntil: 'networkidle' }); await p.waitForTimeout(500); await axe(p, 'own creator page (owner banner)', w);
    await ctx.close();
  }
}
await b.close();
