import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = 'http://localhost:5173';
const { sid } = JSON.parse(fs.readFileSync('.qa-shots/a11y-account.json', 'utf8'));
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const log = (...a) => console.log(...a);
const ae = (p) => p.evaluate(() => { const e = document.activeElement; if (!e) return 'null'; return `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.getAttribute('role') ? '[role=' + e.getAttribute('role') + ']' : ''}.${(e.getAttribute('class') || '').split(' ')[0]} "${(e.getAttribute('aria-label') || e.innerText || e.value || '').trim().slice(0, 40).replace(/\s+/g, ' ')}"${e.getAttribute('aria-checked') ? ' checked=' + e.getAttribute('aria-checked') : ''}${e.getAttribute('aria-selected') ? ' selected=' + e.getAttribute('aria-selected') : ''}`; });
const shot = (p, n, o = {}) => p.screenshot({ path: `.qa-shots/a11y-${n}.png`, ...o });

// ---------- logged-out titles / headings / landmarks / lang
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  const routes = ['/', '/explore', '/pricing', '/about', '/terms', '/privacy', '/login', '/signup', '/signup?handle=qa_zz_unused_1', '/tools/upi-qr', '/devraj_codes', '/nobody_here_xyz', '/notfound', '/explore?q=zzzz'];
  for (const r of routes) {
    await p.goto(BASE + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
    const info = await p.evaluate(() => ({
      title: document.title, lang: document.documentElement.lang,
      h: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter((h) => h.offsetParent !== null || getComputedStyle(h).position === 'fixed').map((h) => h.tagName[0] + h.tagName[1] + ':' + h.textContent.trim().slice(0, 28)).join(' | '),
      h1n: document.querySelectorAll('h1').length,
      lm: [...document.querySelectorAll('header,nav,main,aside,footer,[role=region],[role=dialog],[role=search],section[aria-labelledby],section[aria-label]')].filter((e) => e.offsetParent !== null).map((e) => (e.getAttribute('role') || e.tagName.toLowerCase()) + (e.getAttribute('aria-label') ? `(${e.getAttribute('aria-label')})` : '')).join(','),
    }));
    log(`\n## ${r}\n title: ${info.title}\n lang=${info.lang} h1count=${info.h1n}\n headings: ${info.h}\n landmarks: ${info.lm}`);
  }
  await ctx.close();
}
await b.close();
