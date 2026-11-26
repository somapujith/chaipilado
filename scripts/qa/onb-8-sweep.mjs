import { launch, newPage, shot, overflow, log, BASE } from './onb-lib.mjs';
const handle = process.argv[2];
const b = await launch();
for (const W of [360, 390, 768, 1280]) {
  const { ctx, p } = await newPage(b, { width: W });
  await p.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await p.fill('input[autocomplete=username]', `${handle}@example.com`); await p.fill('input[autocomplete=current-password]', 'Chai-Pila-Do-42!');
  await p.click('button[type=submit]'); await p.waitForURL(/dashboard/); 
  for (const path of ['/dashboard', '/dashboard/supporters', '/dashboard/page', '/dashboard/upi', '/dashboard/account', '/login', '/signup']) {
    await p.goto(BASE + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
    const o = await overflow(p);
    const wide = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 && r.width > 0 && getComputedStyle(e).position !== 'fixed'; }).slice(0, 3).map((e) => e.className || e.tagName));
    log(W, path, o.over ? 'OVERFLOW ' + o.sw : 'ok', wide.length ? wide : '', 'tabs', await p.evaluate(() => getComputedStyle(document.querySelector('.dash-tabs') || document.body).display));
    if (W === 768 && path.startsWith('/dashboard')) await shot(p, `onb8${path.replace(/\//g, '_')}-768`, false);
  }
  log(W, 'issues', p.issues);
  await ctx.close();
}
await b.close();
