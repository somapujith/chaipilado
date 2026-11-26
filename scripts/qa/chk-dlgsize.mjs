import { launch, makeCreator, BASE } from './chk-lib.mjs';
const c = await makeCreator();
for (const [w, h, mob] of [[1280, 720, false], [360, 640, true], [768, 1024, false]]) {
  const { b, p } = await launch({ width: w, height: h, mobile: mob });
  await p.goto(`${BASE}/${c.handle}`, { waitUntil: 'networkidle' });
  await p.locator('.support-form button[type=submit]').click({ force: true }); await p.waitForSelector('[role=dialog]'); await p.waitForTimeout(500);
  const m = await p.evaluate(() => { const d = document.querySelector('.support-dialog'); const r = d.getBoundingClientRect(); const bt = [...d.querySelectorAll('button')].find((x) => /paid/.test(x.textContent)).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight, scrolls: d.scrollHeight > d.clientHeight, paidBottom: bt.bottom, sw: document.documentElement.scrollWidth, ov: getComputedStyle(d).overflowY, hasFooter: !!d.querySelector('.support-actions') }; });
  console.log(w, h, JSON.stringify(m));
  await p.screenshot({ path: `.qa-shots/chk-dlg-${w}x${h}.png` });
  await b.close();
}
