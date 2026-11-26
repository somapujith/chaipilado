import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = 'http://localhost:5173';
const { sid } = JSON.parse(fs.readFileSync('.qa-shots/a11y-account.json', 'utf8'));
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ae = (p) => p.evaluate(() => { const e = document.activeElement; return `${e.tagName.toLowerCase()}.${(e.getAttribute('class') || '').split(' ')[0]} "${(e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 30)}"`; });
const step = async (n, f) => { try { await f(); } catch (e) { console.log('!!', n, e.message.slice(0, 160)); } };

await step('pill', async () => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  const el = p.locator('.home-qrpromo'); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await el.screenshot({ path: '.qa-shots/a11y-home-qrpromo.png' });
  const f = p.locator('.home-hero'); await f.screenshot({ path: '.qa-shots/a11y-home-hero.png' });
  await ctx.close();
});
await step('mobile-focus-obscured', async () => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addCookies([{ name: 'cpd_sid', value: sid, domain: 'localhost', path: '/' }]);
  const p = await ctx.newPage();
  await p.goto(BASE + '/dashboard/page', { waitUntil: 'networkidle' });
  await p.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
  for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); const a = await ae(p); if (a.includes('Add link')) break; }
  console.log('focused:', await ae(p));
  await p.screenshot({ path: '.qa-shots/a11y-dash-page-mobile-focus.png' });
  await ctx.close();
});
await step('desktop-sticky-nav-obscure', async () => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 600 } }); const p = await ctx.newPage();
  await p.goto(BASE + '/tools/upi-qr', { waitUntil: 'networkidle' });
  await p.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
  await p.evaluate(() => window.scrollTo(0, 1200));
  // shift+tab upward until something near top is obscured
  const sel = await p.evaluate(() => { const els = [...document.querySelectorAll('a,button,input,select,summary')].filter((e) => e.getBoundingClientRect().top < 0 && e.offsetParent); return els.length; });
  console.log('items above viewport:', sel);
  for (let i = 0; i < 6; i++) await p.keyboard.press('Shift+Tab');
  const r = await p.evaluate(() => { const e = document.activeElement, rc = e.getBoundingClientRect(); return { top: Math.round(rc.top), h: Math.round(rc.height), navH: document.querySelector('.nav').getBoundingClientRect().height }; });
  console.log('after shift-tab from scrolled position:', JSON.stringify(r), await ae(p));
  await p.screenshot({ path: '.qa-shots/a11y-sticky-nav-obscure.png' });
  await ctx.close();
});
await step('dash-chart-focus', async () => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addCookies([{ name: 'cpd_sid', value: sid, domain: 'localhost', path: '/' }]);
  const p = await ctx.newPage();
  await p.goto(BASE + '/dashboard', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
  const hit = p.locator('.dash-chart__hit').first();
  if (await hit.count()) {
    await hit.focus(); await p.keyboard.press('ArrowLeft');
    const cs = await p.evaluate(() => { const e = document.activeElement; const c = getComputedStyle(e); return { cls: e.getAttribute('class'), outline: c.outlineStyle + ' ' + c.outlineWidth, fill: c.fill }; });
    console.log('chart hit focus style:', JSON.stringify(cs));
    await p.locator('.dash-chart').screenshot({ path: '.qa-shots/a11y-dash-chart-focus.png' });
  } else console.log('no chart hit');
  await ctx.close();
});
await step('nav-current-mobile', async () => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const p = await ctx.newPage();
  await p.goto(BASE + '/explore', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Menu' }).click(); await p.waitForTimeout(250);
  const c = await p.evaluate(() => { const a = document.querySelector('#nav-panel a[aria-current=page]'); const cs = getComputedStyle(a); return { color: cs.color, bg: cs.backgroundColor }; });
  console.log('mobile nav current link colours:', JSON.stringify(c));
  await ctx.close();
});
await step('focus-ring-yellow', async () => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
  for (let i = 0; i < 8; i++) await p.keyboard.press('Tab');
  console.log('focus:', await ae(p));
  await p.screenshot({ path: '.qa-shots/a11y-home-focus-hero.png', clip: { x: 0, y: 0, width: 1280, height: 700 } });
  await ctx.close();
});
await b.close();
