import { chromium } from 'playwright-core';
const B = 'http://localhost:5173';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
let ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); let p = await ctx.newPage();
// animations finish
await p.goto(B + '/', { waitUntil: 'networkidle' });
const running = () => p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && !(a.effect.target?.className||'').toString().includes('home-marquee')).map(a => (a.animationName||a.transitionProperty) + ' ' + (a.effect.target?.className?.baseVal ?? a.effect.target?.className)));
console.log('home t0 running:', (await running()).length);
await p.waitForTimeout(9000); console.log('home t9s running:', await running());
await p.screenshot({ path: '.qa-shots/fixc-home.png' });
console.log('toggle', await p.evaluate(() => { const t = document.querySelector('.home-marquee__toggle'); const r = t.getBoundingClientRect(); return [r.width, r.height, t.getAttribute('aria-label'), t.getAttribute('aria-pressed')]; }));
await p.goto(B + '/pricing', { waitUntil: 'networkidle' }); await p.waitForTimeout(7000); console.log('pricing t7 running:', await running());
console.log('amount a11y:', await p.evaluate(() => document.querySelector('.pricing-plan__amount').innerText.replace(/\n/g,'|') + ' / text=' + document.querySelector('.pricing-plan__amount').textContent));
await p.screenshot({ path: '.qa-shots/fixc-pricing.png' });
// avatars
await p.goto(B + '/explore', { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
console.log('explore avatars labelled:', await p.locator('.explore-card [role=img][aria-label$="avatar"], .explore-card img[alt]:not([alt=""])').count(), 'hidden:', await p.locator('.explore-card .avatar[aria-hidden=true]').count());
console.log('explore lang hi:', await p.locator('.explore-hero [lang=hi]').count());
await p.goto(B + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
console.log('home creator avatars labelled:', await p.locator('.home-creator [role=img]').count(), 'hidden', await p.locator('.home-creator .avatar[aria-hidden=true]').count());
// creator aside
await p.goto(B + '/devraj_codes', { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
console.log('aside label:', await p.locator('aside.creator-aside').getAttribute('aria-label'));
// error title: force a 500
const ctx2 = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p2 = await ctx2.newPage();
await p2.route('**/api/creators/**', r => r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"boom"}' }));
await p2.goto(B + '/devraj_codes', { waitUntil: 'networkidle' }); await p2.waitForTimeout(1200);
console.log('error title:', await p2.title(), '| h1:', await p2.locator('h1').innerText());
// upiqr
await p.goto(B + '/tools/upi-qr', { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
console.log('upiqr regions:', await p.locator('pre[role=region]').count(), 'preview section:', await p.locator('section[aria-label="Live preview"]').count(), 'picker labels:', await p.locator('input[type=color]').evaluateAll(l => l.map(e => e.getAttribute('aria-label'))));
await ctx.close(); await ctx2.close();
// mobile sizes + 200% text creator bar
ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); p = await ctx.newPage();
const sizes = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map(e => Math.round(e.getBoundingClientRect().height)).filter((v,i,a)=>a.indexOf(v)===i), sel);
await p.goto(B + '/explore', { waitUntil: 'networkidle' }); console.log('explore chip heights:', await sizes('.explore-chip'));
await p.goto(B + '/tools/upi-qr', { waitUntil: 'networkidle' }); console.log('upiqr chipbtn/tab heights:', await sizes('.upiqr-chipbtn'), await sizes('.upiqr-tab'));
await p.goto(B + '/', { waitUntil: 'networkidle' }); console.log('home btn--sm:', await sizes('.home .btn--sm'));
await p.goto(B + '/devraj_codes', { waitUntil: 'networkidle' });
await p.addStyleTag({ content: 'html{font-size:200% !important}' }); await p.evaluate(() => window.scrollTo(0, 900)); await p.waitForTimeout(800);
console.log('bar:', await p.evaluate(() => { const bar = document.querySelector('.creator-bar'); const bt = bar.querySelector('.btn'); return [bar.classList.contains('is-visible'), bt.scrollWidth, bt.clientWidth, Math.round(bt.getBoundingClientRect().height)]; }));
await p.screenshot({ path: '.qa-shots/fixc-bar200.png' });
await ctx.close();
// forced colors
ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, forcedColors: 'active' }); p = await ctx.newPage();
await p.goto(B + '/explore', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
await p.locator('.explore-chip').nth(1).click(); await p.waitForTimeout(500); await p.locator('.explore-toolbar').screenshot({ path: '.qa-shots/fixc-fc-explore.png' });
await p.goto(B + '/tools/upi-qr', { waitUntil: 'networkidle' }); await p.waitForTimeout(500); await p.locator('.upiqr-previewcard').screenshot({ path: '.qa-shots/fixc-fc-upiqr.png' });
await p.getByRole('radio', { name: /Chai cup/ }).check({ force: true }).catch(() => {}); await p.waitForTimeout(300);
await p.locator('.upiqr-fieldset').first().screenshot({ path: '.qa-shots/fixc-fc-upiqr-radio.png' }).catch(()=>{});
await p.goto(B + '/devraj_codes', { waitUntil: 'networkidle' }); await p.waitForTimeout(500); await p.locator('.support-card').screenshot({ path: '.qa-shots/fixc-fc-support.png' });
await b.close();
