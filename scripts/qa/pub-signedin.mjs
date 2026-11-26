import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const rand = Math.random().toString(36).slice(2, 8);
const handle = 'qa_pub_' + rand;
for (const [w, name] of [[360, 'Aarav Kumar Verylongfirstnameexample'], [1280, 'Meera Iyer']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 700, hasTouch: w < 700 });
  const p = await ctx.newPage();
  const errs = []; p.on('console', (m) => { if (['error','warning'].includes(m.type())) errs.push(m.text()); });
  const h = w === 360 ? handle : handle + 'b';
  const r = await ctx.request.post('http://localhost:5173/api/auth/signup', { data: { email: `${h}@example.com`, password: 'Passw0rd!123', handle: h, name } });
  console.log('signup', r.status());
  await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(600);
  console.log(w, 'hero text:', (await p.locator('.home-hero .home-claim').innerText()).replace(/\n/g, ' | '), '| final:', (await p.locator('.home-final .home-claim').innerText()).replace(/\n/g, ' | '));
  console.log('overflow', await p.evaluate(() => document.documentElement.scrollWidth > innerWidth));
  await p.screenshot({ path: `.qa-shots/pub-signedin-${w}.png` });
  // links
  console.log('links', await p.locator('.home-hero .home-claim a').evaluateAll((a) => a.map((x) => x.getAttribute('href'))));
  // cleanup: delete account
  const d = await ctx.request.delete('http://localhost:5173/api/me', { data: { password: 'Passw0rd!123' } });
  console.log('cleanup', d.status(), errs.slice(0, 3));
  await ctx.close();
}
await b.close();
