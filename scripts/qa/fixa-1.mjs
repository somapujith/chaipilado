import { launch, newPage, log, BASE } from './onb-lib.mjs';
import { mkAccount, seed, del, active } from './fixa-lib.mjs';
const acc = await mkAccount();
log('account', acc.handle);
const b = await launch();
try {
  const { ctx, p } = await newPage(b, { width: 1280, height: 900 });
  await ctx.addCookies([{ name: 'cpd_sid', value: acc.sid, url: BASE }]);
  await seed(acc.handle, 6);
  // ---- Supporters, Awaiting tab: confirm removes the row
  await p.goto(`${BASE}/dashboard/supporters?status=claimed`, { waitUntil: 'networkidle' });
  await p.waitForSelector('.dash-sup');
  const btn = p.locator('.dash-sup').first().locator('button:has-text("Confirm")');
  await btn.focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(500);
  log('claimed tab: after Confirm focus ->', await active(p), '| rows', await p.locator('.dash-sup').count());
  // reject flow on filtered tab
  await p.locator('.dash-sup').first().locator('button:has-text("Reject")').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(150);
  log('Reject clicked -> focus', await active(p));
  await p.keyboard.press('Enter'); // Cancel
  await p.waitForTimeout(150);
  log('Cancel -> focus', await active(p));
  await p.keyboard.press('Enter'); // Reject again
  await p.waitForTimeout(150);
  await p.locator('button:has-text("Yes, reject")').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(500);
  log('Yes reject -> focus', await active(p), '| rows', await p.locator('.dash-sup').count());
  // ---- All tab: confirm in place
  await p.goto(`${BASE}/dashboard/supporters`, { waitUntil: 'networkidle' });
  await p.waitForSelector('.dash-sup');
  const row = p.locator('.dash-sup:has(button:has-text("Confirm"))').first();
  await row.locator('button:has-text("Confirm")').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(500);
  log('all tab: after Confirm focus ->', await active(p));
  const row2 = p.locator('.dash-sup:has(button:has-text("Reject"))').first();
  await row2.locator('button:has-text("Reject")').focus();
  await p.keyboard.press('Enter');
  await p.locator('button:has-text("Yes, reject")').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(500);
  log('all tab: after Yes reject focus ->', await active(p));
  // ---- drain remaining claimed to test the empty state fallback
  await p.goto(`${BASE}/dashboard/supporters?status=claimed`, { waitUntil: 'networkidle' });
  let n = await p.locator('.dash-sup').count();
  while (n > 0) { await p.locator('.dash-sup').first().locator('button:has-text("Confirm")').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(400); n = await p.locator('.dash-sup').count(); }
  log('drained claimed -> focus', await active(p));
  // ---- Home RecentCard
  await seed(acc.handle, 3);
  await p.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  await p.waitForSelector('.dash-sup');
  await p.locator('.dash-sup:has(button:has-text("Confirm"))').first().locator('button:has-text("Confirm")').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(500);
  log('home: after Confirm focus ->', await active(p));
  log('issues', p.issues);
} finally {
  await b.close();
  log('deleted', await del(acc));
}
