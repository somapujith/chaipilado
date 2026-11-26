import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await (await b.newContext({ viewport: { width: 1280, height: 5000 } })).newPage();
await p.goto('http://localhost:5173/tools/upi-qr', { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
const run = async (l) => { const r = await p.evaluate(() => axe.run(document, { runOnly: ['color-contrast'] })); console.log(l, r.violations.flatMap(v => v.nodes.map(n => n.target.join(' ') + ' ' + n.any[0].data?.bgColor))); };
await p.locator('pre[aria-label=Markdown]').scrollIntoViewIfNeeded(); await run('scrolled');
await run('with role');
await p.evaluate(() => document.querySelectorAll('pre[role=region]').forEach(e => e.removeAttribute('role')));
await run('no role');
await p.evaluate(() => document.querySelectorAll('.upiqr-code__box').forEach(e => { e.style.maxHeight='none'; e.style.overflow='visible'; }));
await run('unclipped');
console.log(await p.evaluate(() => { const e = document.querySelector('pre[aria-label=Markdown]'); const c = getComputedStyle(e); return [c.backgroundColor, c.color, e.closest('details')?.open, e.getBoundingClientRect().top, getComputedStyle(e.parentElement).opacity]; }));

console.log(await p.evaluate(() => { const e = document.querySelector('pre[aria-label=Markdown]'); const r = e.getBoundingClientRect(); return [r.top, r.height, document.elementsFromPoint(r.left+20, r.top+10).map(x => x.tagName + '.' + x.className)]; }));
await b.close();
