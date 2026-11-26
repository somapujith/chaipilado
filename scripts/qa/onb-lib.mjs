import { chromium } from 'playwright-core';
export const BASE = 'http://localhost:5173';
export async function launch() {
  return chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
}
export async function newPage(b, { width = 390, height = 844, reducedMotion } = {}) {
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: width < 700, hasTouch: width < 700, reducedMotion });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE }).catch(() => {});
  const p = await ctx.newPage();
  const issues = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) issues.push(`[${m.type()}] ${m.text()}`); });
  p.on('pageerror', (e) => issues.push('PAGEERROR ' + e.message));
  p.issues = issues;
  return { ctx, p };
}
export const shot = (p, name, full = true) => p.screenshot({ path: `.qa-shots/${name}.png`, fullPage: full });
export const overflow = (p) => p.evaluate(() => ({ vw: innerWidth, sw: document.documentElement.scrollWidth, over: document.documentElement.scrollWidth > innerWidth }));
export const log = (...a) => console.log(...a);
// Dev-proxy workaround: Vite rewrites Host to :8787 so the server's Origin guard 403s every browser POST. Strip Origin.
// Vite proxy Host bug was fixed (changeOrigin:false) -> no workaround needed any more.
export async function stripOrigin() {}
