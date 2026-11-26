import { launch, makeCreator, api, BASE, ok } from './chk-lib.mjs';
const longName = 'Wolfeschlegelsteinhausenbergerdorff Superlongnamington Jr';
const c = await makeCreator('qa_chk_', { name: longName, tagline: 'x'.repeat(40) + 'Superlongtaglinewithoutanyspacesatall' + 'y'.repeat(10), about: 'A'.repeat(200) + '\n\nhttps://example.com/' + 'verylongpath'.repeat(10) + '\nNormal line.', links: [{ label: 'Averyveryverylonglabelwithoutspaces1234', url: 'https://example.com/' + 'p'.repeat(60) }, { label: '', url: 'https://www.instagram.com/someone' }] });
// patch name separately if API limits
console.log('creator name', c.me.name.length, c.me.name);
const nr = await makeCreator('qa_chk_nr_', {}, false);
// supporters w/ long content
for (const [n, m, ch] of [['W'.repeat(40), 'M'.repeat(200) + ' end', 2], ['Priya', 'Line one\nLine two  😀 ' + 'http://'+'z'.repeat(80), 7], [undefined, undefined, 1]]) {
  const r = await api(`/creators/${c.handle}/supports`, { method: 'POST', body: { name: n, message: m, chais: ch } }); if (!r.data.support) { console.log(JSON.stringify(r.data)); continue; }
  await api(`/supports/${r.data.support.id}/claim`, { method: 'POST', body: { claimToken: r.data.claimToken } });
}
const shots = {};
for (const w of [360, 390, 768, 1280]) {
  const mobile = w < 700;
  const { b, p, issues } = await launch({ width: w, height: w < 700 ? 800 : 900, mobile });
  await p.goto(`${BASE}/${c.handle}`, { waitUntil: 'networkidle' });
  const m = await p.evaluate(() => { const bad = [];
    document.querySelectorAll('body *').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && r.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed') bad.push(e.className?.toString().slice(0, 40) || e.tagName); });
    return { sw: document.documentElement.scrollWidth, iw: innerWidth, bad: [...new Set(bad)].slice(0, 6) }; });
  console.log(w, JSON.stringify(m), issues);
  await p.screenshot({ path: `.qa-shots/chk-long-${w}.png`, fullPage: true });
  await b.close();
}
console.log('HANDLES', JSON.stringify({ long: c.handle, nr: nr.handle }));
