import { chromium } from 'playwright-core';
const BASE = 'http://localhost:5173';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
async function axe(p, label, w) {
  await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  const r = await p.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] } }));
  console.log(`${w} ${label}: title="${await p.title()}" violations=${r.violations.length}`);
  for (const v of r.violations) for (const n of v.nodes) console.log(`   [${v.impact}] ${v.id} :: ${n.target.join(' ')} :: ${(n.any[0] || n.all[0] || n.none[0] || {}).message?.slice(0, 140)}`);
}
for (const w of [1280, 390]) {
  const mobile = w < 700;
  const ctx = await b.newContext({ viewport: { width: w, height: mobile ? 844 : 900 }, isMobile: mobile, hasTouch: mobile });
  const p = await ctx.newPage();
  for (const path of ['/', '/explore', '/pricing', '/about', '/nope-zzz/x', '/devraj_codes', '/tools/upi-qr']) {
    await p.goto(BASE + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(700);
    await axe(p, path, w);
    if (path === '/devraj_codes') {
      await p.locator('.support-card button[type=submit]').click(); await p.waitForTimeout(900);
      await axe(p, path + ' PayDialog', w);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    }
    if (path === '/tools/upi-qr') {
      await p.locator('input[placeholder="yourname@okaxis"]').fill('qa.test@okaxis'); await p.waitForTimeout(800);
      await axe(p, path + ' filled', w);
    }
  }
  await ctx.close();
}
await b.close();
