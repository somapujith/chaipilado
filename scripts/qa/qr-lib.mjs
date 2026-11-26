import { chromium } from 'playwright-core';
import sharp from 'sharp';
import jsQR from 'jsqr';
export const BASE = 'http://localhost:5173';
export const results = [];
export async function T(name, fn) {
  try { const r = await fn(); results.push({ name, ok: true, r }); console.log('PASS', name, r ?? ''); }
  catch (e) { results.push({ name, ok: false, e: e.message }); console.log('FAIL', name, '::', e.message.split('\n')[0]); }
}
export const eq = (a, b, m = '') => { if (a !== b) throw new Error(`${m} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
export const ok = (c, m) => { if (!c) throw new Error(m); };
export async function launch(opts = {}) {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'], ...opts });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
  return { browser, ctx, page, logs };
}
export async function decodeBuf(buf, invert = true) {
  const { data, info } = await sharp(buf).flatten({ background: '#ffffff' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const r = jsQR(new Uint8ClampedArray(data), info.width, info.height, { inversionAttempts: invert ? 'attemptBoth' : 'dontInvert' });
  return r ? r.data : null;
}
export async function decodeSvg(svgBuf, size = 1000) {
  const png = await sharp(svgBuf, { density: 144 }).resize(size, size).flatten({ background: '#ffffff' }).png().toBuffer();
  return decodeBuf(png);
}
export async function fill(page, { pa, pn, am, tn }) {
  const set = async (label, v) => { if (v !== undefined) await page.getByLabel(label, { exact: false }).first().fill(v); };
  await set('UPI ID', pa); await set('Payee name', pn); await set('Amount', am); await set('Note', tn);
}
export const stage = (page) => page.locator('.upiqr-stage');
export const code = (page) => page.locator('.upiqr-code__box[aria-labelledby=upiqr-code-label]').innerText();
// Sticky navbar can overlap the element being captured: hide it for the shot only.
export async function shot(loc, path) {
  const page = loc.page();
  await page.addStyleTag({ content: '.nav{visibility:hidden!important}' }).then((h) => h.evaluate((n) => { n.id = 'qa-hide-nav'; }));
  await loc.scrollIntoViewIfNeeded();
  const buf = await loc.screenshot(path ? { path } : {});
  await page.evaluate(() => document.getElementById('qa-hide-nav')?.remove());
  return buf;
}
export async function decodeStage(page) {
  await page.waitForTimeout(450);
  return decodeBuf(await shot(stage(page)));
}
export const radio = (page, text) => page.locator('.upiqr-radio', { hasText: text }).first();
