import { launch, makeCreator, BASE } from './chk-lib.mjs';
const c = await makeCreator();
for (let r = 0; r < 23; r++) { const x = await fetch(BASE + '/api/creators/' + c.handle + '/supports', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Fan ' + r, chais: 1 }) }); const d = await x.json(); await fetch(BASE + '/api/supports/' + d.support.id + '/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ claimToken: d.claimToken }) }); }
const { b, p, issues } = await launch({ width: 1280, height: 900 });
await p.goto(`${BASE}/${c.handle}`, { waitUntil: 'networkidle' });
console.log('rows', await p.locator('.creator-support').count(), 'chip', await p.locator('.creator-feed-card .chip').innerText());
await p.getByRole('button', { name: 'Load more' }).click(); await p.waitForTimeout(700);
console.log('rows after more', await p.locator('.creator-support').count(), 'more btn', await p.getByRole('button', { name: 'Load more' }).count(), 'focus', await p.evaluate(() => document.activeElement.className));
// support then verify optimistic + count chip
await p.locator('input[name=name]').fill('Zed'); await p.locator('.support-form button[type=submit]').click(); await p.waitForSelector('[role=dialog]');
await p.getByRole('button', { name: /I.ve paid/ }).click(); await p.waitForTimeout(500); await p.getByRole('button', { name: 'Done' }).click(); await p.waitForTimeout(500);
console.log('rows', await p.locator('.creator-support').count(), 'chip', await p.locator('.creator-feed-card .chip').innerText(), 'first', (await p.locator('.creator-support').first().innerText()).replace(/\n+/g,' | '));
console.log(issues); await b.close();
