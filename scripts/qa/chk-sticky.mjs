import { launch, makeCreator, BASE } from './chk-lib.mjs';
const c = await makeCreator('qa_chk_', {}, true);
for (const r of [8,9,10,11,12,13,14,15,16,17,18,19]) { const x = await fetch(BASE + '/api/creators/' + c.handle + '/supports', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Fan ' + r, message: 'Great work number ' + r + '. '.repeat(1) + 'Keep it up and thanks for all the posts!', chais: (r % 5) + 1 }) }); const d = await x.json(); await fetch(BASE + '/api/supports/' + d.support.id + '/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ claimToken: d.claimToken }) }); }
for (const [h, owner] of [[900, false], [1100, false], [1100, true], [1200, true]]) {
  const { b, p } = await launch({ width: 1280, height: h });
  if (owner) await p.context().addCookies([{ name: 'cpd_sid', value: c.cookie.split('=')[1], url: BASE }]);
  await p.goto(`${BASE}/${c.handle}`, { waitUntil: 'networkidle' });
  await p.evaluate(() => scrollTo(0, 1000)); await p.waitForTimeout(400);
  const m = await p.evaluate(() => { const a = document.querySelector('.creator-aside'); const r = a.getBoundingClientRect(); const bt = document.querySelector('.support-form button[type=submit]').getBoundingClientRect(); const o = document.querySelector('.creator-owner')?.getBoundingClientRect(); return { pos: getComputedStyle(a).position, asideTop: Math.round(r.top), submitBottom: Math.round(bt.bottom), vh: innerHeight, ownerBottom: o && Math.round(o.bottom), inner: a.scrollHeight > a.clientHeight }; });
  console.log(h, owner, JSON.stringify(m));
  if (h === 1100 && owner) await p.screenshot({ path: '.qa-shots/chk-sticky-owner-1100.png' });
  await b.close();
}
// 960 / 1024 / 768
for (const w of [768, 960, 1024]) { const { b, p } = await launch({ width: w, height: 900 }); await p.goto(`${BASE}/${c.handle}`, { waitUntil: 'networkidle' }); console.log(w, await p.evaluate(() => document.documentElement.scrollWidth), 'bar display', await p.evaluate(() => getComputedStyle(document.querySelector('.creator-bar')).display)); await p.screenshot({ path: `.qa-shots/chk-lay-${w}.png`, fullPage: true }); await b.close(); }
// mobile bar
const { b, p } = await launch({ width: 390, height: 800, mobile: true });
await p.goto(`${BASE}/${c.handle}`, { waitUntil: 'networkidle' });
const bar = () => p.evaluate(() => { const e = document.querySelector('.creator-bar'); const r = e.getBoundingClientRect(); return { visible: e.classList.contains('is-visible'), top: Math.round(r.top), ariaHidden: e.getAttribute('aria-hidden') }; });
console.log('top (widget in view?)', JSON.stringify(await bar()));
await p.evaluate(() => scrollTo(0, 1500)); await p.waitForTimeout(500); console.log('scrolled past widget', JSON.stringify(await bar()));
await p.screenshot({ path: '.qa-shots/chk-bar-mid.png' });
await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(500); console.log('bottom/footer', JSON.stringify(await bar()));
await p.screenshot({ path: '.qa-shots/chk-bar-bottom.png' });
await p.evaluate(() => scrollTo(0, 1500)); await p.waitForTimeout(400);
await p.locator('.creator-bar button').click(); await p.waitForTimeout(900);
console.log('after bar click: aside top', await p.evaluate(() => Math.round(document.querySelector('.creator-aside').getBoundingClientRect().top)), 'focus', await p.evaluate(() => document.activeElement.id), 'bar', JSON.stringify(await bar()));
await p.screenshot({ path: '.qa-shots/chk-bar-clicked.png' });
await b.close();
