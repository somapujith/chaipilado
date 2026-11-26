import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = 'http://localhost:5173';
const { sid, handle } = JSON.parse(fs.readFileSync('.qa-shots/a11y-account.json', 'utf8'));
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const routes = ['/', '/explore', '/pricing', '/about', '/terms', '/privacy', '/login', '/signup', '/tools/upi-qr', '/devraj_codes', '/dashboard', '/dashboard/supporters', '/dashboard/page', '/dashboard/upi', '/dashboard/account'];
const desc = (el) => el ? `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} "${(el.getAttribute('aria-label') || el.innerText || el.value || '').trim().slice(0, 30).replace(/\s+/g, ' ')}"` : 'null';
for (const w of [1280, 390]) {
  const authed = (r) => r.startsWith('/dashboard');
  for (const r of routes) {
    const ctx = await b.newContext({ viewport: { width: w, height: w > 700 ? 900 : 844 }, isMobile: w < 700, hasTouch: w < 700 });
    if (authed(r)) await ctx.addCookies([{ name: 'cpd_sid', value: sid, domain: 'localhost', path: '/' }]);
    const p = await ctx.newPage();
    await p.goto(BASE + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
    // static: target sizes + names
    const stat = await p.evaluate(() => {
      const out = { small: [], noname: [] };
      const sel = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=tab],[role=radio],[role=button],[tabindex]:not([tabindex="-1"])';
      for (const el of document.querySelectorAll(sel)) {
        const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
        if (cs.visibility === 'hidden' || cs.display === 'none' || r.width === 0 || r.height === 0) continue;
        if (el.closest('[aria-hidden=true]') && el.tabIndex < 0) continue;
        const sr = el.className && /sr-only/.test(el.className);
        if ((r.width < 24 || r.height < 24) && !sr) out.small.push(`${el.tagName.toLowerCase()}.${(el.className||'').toString().slice(0,30)} ${Math.round(r.width)}x${Math.round(r.height)} "${(el.getAttribute('aria-label')||el.innerText||'').trim().slice(0,20)}"`);
        else if ((r.width < 44 || r.height < 44) && window.innerWidth < 500 && !sr && el.tagName !== 'INPUT') out.small.push(`[<44] ${el.tagName.toLowerCase()}.${(el.className||'').toString().slice(0,30)} ${Math.round(r.width)}x${Math.round(r.height)} "${(el.getAttribute('aria-label')||el.innerText||'').trim().slice(0,20)}"`);
      }
      return out;
    });
    // tab traversal
    await p.addStyleTag({ content: 'html{scroll-behavior:auto !important}' }); await p.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });
    const stops = []; const seen = new Set(); let loop = false;
    for (let i = 0; i < 90; i++) {
      await p.keyboard.press('Tab');
      const info = await p.evaluate(() => {
        const el = document.activeElement; if (!el || el === document.body) return { body: true };
        const cs = getComputedStyle(el); const rc = el.getBoundingClientRect();
        const cx = Math.min(Math.max(rc.left + rc.width / 2, 0), innerWidth - 1), cy = Math.min(Math.max(rc.top + rc.height / 2, 0), innerHeight - 1);
        const top = document.elementFromPoint(cx, cy);
        const obscured = !(top === el || el.contains(top) || (top && top.contains(el)));
        const ow = parseFloat(cs.outlineWidth), hasOutline = cs.outlineStyle !== 'none' && ow > 0;
        const d = `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${(el.getAttribute('class') || '').trim().split(/\s+/).slice(0, 2).join('.')} "${(el.getAttribute('aria-label') || el.innerText || el.value || el.getAttribute('placeholder') || '').trim().slice(0, 28).replace(/\s+/g, ' ')}"`;
        const vis = rc.bottom > 0 && rc.top < innerHeight;
        return { d, hasOutline, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow !== 'none', obscured, obsBy: obscured ? (top?.className || top?.tagName) : '', vis, key: d + Math.round(rc.top + scrollY) + Math.round(rc.left) };
      });
      if (info.body) { stops.push('(body)'); break; }
      if (seen.has(info.key)) { loop = true; stops.push('LOOP->' + info.d); break; }
      seen.add(info.key); stops.push(info);
    }
    const bad = stops.filter((s) => typeof s === 'object' && (!s.hasOutline || s.obscured || !s.vis));
    console.log(`\n=== ${w} ${r} : stops=${stops.length} ${loop ? 'LOOPED(ok wraps?)' : ''} last=${typeof stops.at(-1) === 'string' ? stops.at(-1) : stops.at(-1).d}`);
    console.log('  first6:', stops.slice(0, 6).map((s) => (s.d || s)).join(' | '));
    for (const s of bad) console.log(`  FOCUS? ${s.d} outline=${s.hasOutline ? 'y' : 'NONE'} (${s.outline}) shadow=${s.shadow} obscured=${s.obscured} ${s.obsBy} visible=${s.vis}`);
    if (stat.small.length) console.log('  SMALL:', [...new Set(stat.small)].slice(0, 25).join('\n         '));
    await ctx.close();
  }
}
await b.close();
