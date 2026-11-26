import { launch, BASE } from './qr-lib.mjs';
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const LONG = 'Maharaja Bhaiyya Ji Ki Famous Original Authentic Chai Aur Samosa Corner Since 1952 Near Old Railway Station Road';
for (const [w, h] of [[360, 740], [390, 844], [768, 1024], [1024, 768], [1280, 900]]) {
  for (const reduced of [false, true]) {
    if (reduced && w !== 390 && w !== 1280) continue;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700, reducedMotion: reduced ? 'reduce' : 'no-preference', permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await ctx.newPage(); const logs = [];
    p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(m.text()); }); p.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
    const url = `${BASE}/tools/upi-qr?pa=asha%40okaxis&pn=${encodeURIComponent(LONG)}&am=50&tn=${encodeURIComponent('Chai pila do bhaiya, thanks for the best chai in the whole city of Pune')}`;
    const states = {};
    const over = async (tag) => { states[tag] = await p.evaluate(() => { const bad = []; document.querySelectorAll('body *').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && r.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('[hidden]') && !e.closest('.sr-only')) bad.push(e.className?.toString?.().slice(0, 40) || e.tagName); }); return { sw: document.documentElement.scrollWidth, vw: innerWidth, bad: [...new Set(bad)].slice(0, 5) }; }); };
    await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
    await over('filled'); await p.screenshot({ path: `.qa-shots/qr-r-${w}${reduced ? '-rm' : ''}-filled.png`, fullPage: true });
    await p.getByRole('tab', { name: 'Printable poster' }).click(); await p.waitForTimeout(500); await over('poster');
    await p.getByRole('tab', { name: 'QR code' }).click();
    await p.locator('.upiqr-radio', { hasText: 'Chai cup' }).click(); await p.getByLabel('Code colour', { exact: true }).fill('#cccccc'); await p.waitForTimeout(500); await over('warn+logo');
    const anim = reduced ? await p.evaluate(() => { const i = document.querySelector('.upiqr-stage__img--live'); return i ? getComputedStyle(i).animationName : 'none'; }) : '';
    await p.getByLabel('UPI ID').fill(''); await p.waitForTimeout(500); await over('empty');
    await p.screenshot({ path: `.qa-shots/qr-r-${w}${reduced ? '-rm' : ''}-empty.png`, fullPage: true });
    console.log(w, reduced ? 'REDUCED' : '', JSON.stringify(states), anim, logs.length ? 'LOGS ' + logs.join('|') : 'no-console-issues');
    await ctx.close();
  }
}
await b.close();
