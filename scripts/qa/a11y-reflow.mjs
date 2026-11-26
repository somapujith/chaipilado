import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = 'http://localhost:5173';
const { sid, handle } = JSON.parse(fs.readFileSync('.qa-shots/a11y-account.json', 'utf8'));
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const routes = ['/', '/explore', '/pricing', '/about', '/terms', '/privacy', '/login', '/signup', '/tools/upi-qr', '/devraj_codes', '/nope_nope_x', '/dashboard', '/dashboard/supporters', '/dashboard/page', '/dashboard/upi', '/dashboard/account'];
const mode = process.argv[2] || 'reflow';

async function overflowInfo(p) {
  return p.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out = { sw: document.documentElement.scrollWidth, vw, offenders: [] };
    if (out.sw > vw + 1) {
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > vw + 1) && getComputedStyle(el).position !== 'fixed') {
          // skip if an ancestor clips/scrolls it
          let a = el.parentElement, clipped = false;
          while (a && a !== document.body) { const o = getComputedStyle(a).overflowX; if (o !== 'visible') { clipped = true; break; } a = a.parentElement; }
          if (!clipped) out.offenders.push(`${el.tagName.toLowerCase()}.${(el.getAttribute('class') || '').split(' ')[0]} right=${Math.round(r.right)} w=${Math.round(r.width)}`);
        }
      }
      out.offenders = out.offenders.slice(0, 6);
    }
    return out;
  });
}

if (mode === 'reflow') {
  for (const [w, h] of [[320, 256], [640, 450]]) {
    for (const r of routes) {
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      if (r.startsWith('/dashboard')) await ctx.addCookies([{ name: 'cpd_sid', value: sid, domain: 'localhost', path: '/' }]);
      const p = await ctx.newPage();
      await p.goto(BASE + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
      const o = await overflowInfo(p);
      console.log(`${w} ${r}: scrollW=${o.sw} vw=${o.vw} ${o.sw > o.vw + 1 ? 'HORIZONTAL SCROLL: ' + o.offenders.join(' | ') : 'ok'}`);
      if (w === 320 && ['/', '/tools/upi-qr', '/devraj_codes', '/dashboard/page'].includes(r)) await p.screenshot({ path: `.qa-shots/a11y-reflow320-${r.replace(/\W+/g, '_')}.png`, fullPage: false });
      await ctx.close();
    }
  }
}

if (mode === 'text') {
  // 200% text size (root font) + WCAG 1.4.12 text spacing
  const css = 'html{font-size:200% !important} *{line-height:1.5 !important;letter-spacing:.12em !important;word-spacing:.16em !important} p{margin-bottom:2em !important}';
  for (const w of [1280, 390]) {
    for (const r of routes) {
      const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
      if (r.startsWith('/dashboard')) await ctx.addCookies([{ name: 'cpd_sid', value: sid, domain: 'localhost', path: '/' }]);
      const p = await ctx.newPage();
      await p.goto(BASE + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
      await p.addStyleTag({ content: css }); await p.waitForTimeout(400);
      const o = await overflowInfo(p);
      const clipped = await p.evaluate(() => {
        const bad = [];
        for (const el of document.querySelectorAll('body *')) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || !el.textContent.trim() || el.children.length > 3) continue;
          const oy = cs.overflowY, ox = cs.overflowX;
          if ((oy === 'hidden' || oy === 'clip') && el.scrollHeight > el.clientHeight + 2 && el.clientHeight > 0) bad.push(`${el.tagName.toLowerCase()}.${(el.getAttribute('class') || '').split(' ')[0]} clipY ${el.clientHeight}<${el.scrollHeight} "${el.textContent.trim().slice(0, 25)}"`);
          else if ((ox === 'hidden' || ox === 'clip') && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && cs.textOverflow !== 'ellipsis') bad.push(`${el.tagName.toLowerCase()}.${(el.getAttribute('class') || '').split(' ')[0]} clipX ${el.clientWidth}<${el.scrollWidth} "${el.textContent.trim().slice(0, 25)}"`);
        }
        return bad.slice(0, 6);
      });
      console.log(`${w} ${r}: ${o.sw > o.vw + 1 ? 'H-SCROLL ' + o.sw + '>' + o.vw + ' ' + o.offenders.join(' | ') : 'no-hscroll'}${clipped.length ? '\n    CLIPPED: ' + clipped.join('\n             ') : ''}`);
      if (['/', '/devraj_codes'].includes(r) && w === 390) await p.screenshot({ path: `.qa-shots/a11y-text200-${r.replace(/\W+/g, '_')}.png` });
      await ctx.close();
    }
  }
}

if (mode === 'motion') {
  for (const rm of ['no-preference', 'reduce']) {
    console.log('--- reducedMotion =', rm);
    for (const r of ['/', '/pricing', '/about', '/nope_nope_x', '/tools/upi-qr', '/devraj_codes', '/signup', '/explore']) {
      const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: rm });
      const p = await ctx.newPage();
      await p.goto(BASE + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
      const a = await p.evaluate(() => document.getAnimations().filter((x) => x.playState === 'running').map((x) => `${x.animationName || x.constructor.name}@${(x.effect?.target?.getAttribute?.('class') || x.effect?.target?.tagName || '').toString().split(' ')[0]}:${x.effect?.getComputedTiming?.().iterations === Infinity ? 'inf' : 'fin'}`));
      const infinite = a.filter((x) => x.endsWith(':inf'));
      console.log(`${r}: running=${a.length} infinite=${infinite.length} ${infinite.slice(0, 8).join(', ')}`);
      await ctx.close();
    }
    // dialog done step confetti + counter
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: rm });
    const p = await ctx.newPage();
    await p.goto(BASE + '/devraj_codes', { waitUntil: 'networkidle' });
    await p.locator('.support-card button[type=submit]').click(); await p.waitForTimeout(800);
    await p.locator('[role=dialog] .support-actions .btn').first().click(); await p.waitForTimeout(700);
    const a2 = await p.evaluate(() => document.getAnimations().filter((x) => x.playState === 'running').map((x) => x.animationName + ':' + (x.effect?.getComputedTiming?.().iterations === Infinity ? 'inf' : 'fin') + ':' + Math.round(x.effect?.getComputedTiming?.().duration)));
    console.log('PayDialog done-step animations:', a2.length, [...new Set(a2)].slice(0, 8).join(', '));
    await ctx.close();
  }
}
await b.close();
