import { launch, makeCreator, api, BASE, ok } from './chk-lib.mjs';
const c = await makeCreator();
const nr = await makeCreator('qa_chk_nr_', {}, false);
let { b, p, issues } = await launch({ width: 1280, height: 900 });
// skeleton
let release; const gate = new Promise((r) => { release = r; });
await p.route(`**/api/creators/${c.handle}`, async (r) => { await gate; r.fallback(); });
await p.goto(`${BASE}/${c.handle}`);
await p.waitForTimeout(600);
await p.screenshot({ path: '.qa-shots/chk-skeleton-1280.png' });
console.log('skeleton present', await p.locator('.skeleton').count(), 'title during load:', await p.title());
release(); await p.waitForSelector('h1.creator-name');
console.log('title', await p.title()); console.log('meta', await p.locator('meta[name=description]').getAttribute('content'));
// 404
await p.goto(`${BASE}/qa_chk_nonexistent`, { waitUntil: 'networkidle' });
console.log('404 h1', await p.locator('h1').innerText(), '| title', await p.title(), '| claim link', await p.locator('a:has-text("Claim")').getAttribute('href'));
await p.screenshot({ path: '.qa-shots/chk-404-1280.png' });
await p.goto(`${BASE}/admin`, { waitUntil: 'networkidle' }); console.log('/admin ->', p.url(), await p.locator('h1').first().innerText());
await p.goto(`${BASE}/bad..handle!`, { waitUntil: 'networkidle' }); console.log('bad handle:', await p.locator('h1').first().innerText(), await p.locator('a:has-text("Claim")').count());
// @Handle
await p.goto(`${BASE}/@${c.handle.toUpperCase()}?x=1#y`, { waitUntil: 'networkidle' }); console.log('@Upper ->', p.url(), await p.locator('h1').innerText());
await p.goto(`${BASE}/${c.handle.toUpperCase()}`, { waitUntil: 'networkidle' }); console.log('Upper ->', p.url());
// back button not trapped
await p.goBack(); console.log('back ->', p.url());
// not ready creator
await p.goto(`${BASE}/${nr.handle}`, { waitUntil: 'networkidle' });
console.log('not-ready page h1:', await p.locator('h1').innerText(), 'chips', await p.locator('.creator-chips').innerText());
await p.locator('.support-form button[type=submit]').click(); await p.waitForTimeout(600);
console.log('not-ready submit:', (await p.locator('.support-empty').innerText().catch(() => 'NO EMPTY')).replace(/\n+/g, ' | '));
await p.screenshot({ path: '.qa-shots/chk-notready-1280.png' });
// share copy
await p.goto(`${BASE}/${c.handle}`, { waitUntil: 'networkidle' });
await p.getByRole('button', { name: /Copy link/ }).click(); await p.waitForTimeout(300);
console.log('clipboard', await p.evaluate(() => navigator.clipboard.readText()), 'toast', await p.locator('[role=status]').allInnerTexts());
console.log('share hrefs', await p.locator('.creator-share a').evaluateAll((a) => a.map((x) => x.href)));
await b.close();
// owner
({ b, p, issues } = await launch({ width: 1280, height: 900 }));
const ctx = p.context();
await ctx.addCookies([{ name: 'cpd_sid', value: c.cookie.split('=')[1], url: BASE }]);
await p.goto(`${BASE}/${c.handle}`, { waitUntil: 'networkidle' });
console.log('owner banner', await p.locator('.creator-owner').count());
await p.screenshot({ path: '.qa-shots/chk-owner-1280.png' });
await p.mouse.wheel(0, 700); await p.waitForTimeout(500);
const m = await p.evaluate(() => { const a = document.querySelector('.creator-aside').getBoundingClientRect(); const o = document.querySelector('.creator-owner').getBoundingClientRect(); const n = document.querySelector('.navbar, header.nav, nav')?.getBoundingClientRect(); return { aside: [a.top, a.bottom], owner: [o.top, o.bottom], nav: n && [n.top, n.bottom], vh: innerHeight }; });
console.log('sticky metrics (scrolled 700)', JSON.stringify(m));
await p.screenshot({ path: '.qa-shots/chk-owner-scrolled-1280.png' });
// other creator's page while logged in: no banner
const other = await api('/creators/devraj_codes');
await p.goto(`${BASE}/devraj_codes`, { waitUntil: 'networkidle' }); console.log('other page banner', await p.locator('.creator-owner').count());
// demo checkout
await p.getByRole('radio', { name: '3 chai' }).click(); await p.locator('input[name=name]').fill('QA Demo');
await p.locator('.support-form button[type=submit]').click(); await p.waitForSelector('[role=dialog]');
console.log('demo dialog:', (await p.locator('[role=dialog]').innerText()).replace(/\n+/g, ' | '));
await p.screenshot({ path: '.qa-shots/chk-demo-1280.png' });
await p.getByRole('button', { name: /Send my message/ }).click(); await p.waitForTimeout(600);
console.log('demo done:', (await p.locator('[role=dialog]').innerText()).replace(/\n+/g, ' | ').slice(0, 200));
await p.getByRole('button', { name: 'Done' }).click(); await p.waitForTimeout(500);
console.log('demo optimistic row:', (await p.locator('.creator-support').first().innerText()).replace(/\n+/g, ' | '));
console.log('issues', issues);
await b.close();
