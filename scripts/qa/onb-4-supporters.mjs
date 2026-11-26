import { launch, newPage, shot, overflow, log, BASE, stripOrigin } from './onb-lib.mjs';
const [handle, W = '390'] = process.argv.slice(2);
const PW = 'Chai-Pila-Do-42!';
const b = await launch();
const { ctx, p } = await newPage(b, { width: +W });
await stripOrigin(ctx);
await p.goto(`${BASE}/login?next=/dashboard/supporters`, { waitUntil: 'networkidle' });
await p.fill('input[autocomplete=username]', `${handle}@example.com`);
await p.fill('input[autocomplete=current-password]', PW);
await p.click('button[type=submit]');
await p.waitForURL(/supporters/);
await p.waitForSelector('.dash-sup');
log('next honoured', p.url(), 'title', await p.title());
const count = () => p.locator('.dash-sup').count();
const total = () => p.locator('.dash-tabsbar__count').innerText();
log('All: rows', await count(), total ? await total() : '');
await shot(p, `onb4-sup-all-${W}`);
log('overflow', await overflow(p));
await p.click('button:has-text("Load more")');
await p.waitForTimeout(600);
log('after load more rows', await count(), 'load-more left', await p.locator('.dash-more button').count());

await p.click('.dash-filter:has-text("Awaiting")');
await p.waitForTimeout(600);
log('Awaiting url', p.url(), 'rows', await count(), await total());
const badge = () => p.locator('.dash-tab .dash-badge, .dash-nav__link .dash-badge').first().innerText().catch(() => '-');
log('badge', await badge());

// simulated failure
await p.route('**/api/me/supports/*/confirm', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { code: 'boom', message: 'Server exploded' } }) }));
const before = await count();
const firstName = await p.locator('.dash-sup').first().locator('.dash-sup__name').innerText();
await p.locator('.dash-sup').first().locator('button:has-text("Confirm")').click();
await p.waitForTimeout(80);
log('optimistic rows', before, '->', await count());
await p.waitForTimeout(700);
log('after failure rows', await count(), 'first still', await p.locator('.dash-sup').first().locator('.dash-sup__name').innerText(), '(was', firstName + ')', 'toast', await p.locator('.toast').allInnerTexts(), 'badge', await badge());
await p.unroute('**/api/me/supports/*/confirm');

// real confirm
await p.locator('.dash-sup').first().locator('button:has-text("Confirm")').click();
await p.waitForTimeout(800);
log('after real confirm rows', await count(), 'toast', await p.locator('.toast').allInnerTexts(), 'badge', await badge());
// reject
await p.locator('.dash-sup').first().locator('button:has-text("Reject")').click();
await shot(p, `onb4-sup-reject-ask-${W}`, false);
await p.locator('button:has-text("Cancel")').click();
log('cancel keeps', await count());
await p.locator('.dash-sup').first().locator('button:has-text("Reject")').click();
await p.locator('button:has-text("Yes, reject")').click();
await p.waitForTimeout(800);
log('after reject rows', await count(), 'toast', await p.locator('.toast').allInnerTexts());
for (const t of ['Confirmed', 'Rejected', 'All']) {
  await p.click(`.dash-filter:has-text("${t}")`); await p.waitForTimeout(600);
  log(t, 'rows', await count(), await total(), 'statuses', JSON.stringify([...new Set(await p.locator('.dash-chip').allInnerTexts())]));
}
await shot(p, `onb4-sup-all2-${W}`);
// empty state: rejected tab on 0? skip
// keyboard path: tab to first Confirm
await p.goto(`${BASE}/dashboard/supporters?status=claimed`, { waitUntil: 'networkidle' });
await p.waitForSelector('.dash-sup');
// filter ?status=awaiting alias
await p.goto(`${BASE}/dashboard/supporters?status=awaiting`, { waitUntil: 'networkidle' });
log('alias awaiting pressed', await p.locator('.dash-filter[aria-pressed=true]').innerText());
await p.goto(`${BASE}/dashboard/supporters?status=bogus`, { waitUntil: 'networkidle' });
log('bogus status pressed', await p.locator('.dash-filter[aria-pressed=true]').innerText());
// error state
await p.route('**/api/me/supports*', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Nope' } }) }));
await p.goto(`${BASE}/dashboard/supporters`, { waitUntil: 'networkidle' });
await p.waitForTimeout(400);
log('error state', await p.locator('.dash-state').innerText().catch(() => 'none'));
await shot(p, `onb4-sup-error-${W}`, false);
log('issues', p.issues);
await b.close();
