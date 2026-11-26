import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = 'http://localhost:5173'; const API = 'http://localhost:8787';
const suffix = Date.now().toString(36);
const handle = `qa_a11y_${suffix}`.slice(0, 20);
async function api(path, opts = {}) {
  const r = await fetch(API + path, { ...opts, headers: { 'content-type': 'application/json', origin: API, ...(opts.headers || {}) } });
  const sid = (r.headers.get('set-cookie') || '').match(/cpd_sid=([^;]+)/)?.[1];
  return { status: r.status, body: await r.json().catch(() => null), sid };
}
const su = await api('/api/auth/signup', { method: 'POST', body: JSON.stringify({ email: `${handle}@example.com`, password: 'Passw0rd!x1', handle, name: 'QA Access' }) });
console.error('signup', su.status, handle, JSON.stringify(su.body).slice(0, 150));
const sid = su.sid;
const pa = await api('/api/me', { method: 'PATCH', headers: { cookie: `cpd_sid=${sid}` }, body: JSON.stringify({ upiId: 'qa.test@okaxis', tagline: 'Testing accessibility', about: 'About text for a11y audit.', category: 'Writers & Bloggers' }) });
console.error('patch', pa.status);
fs.writeFileSync('.qa-shots/a11y-account.json', JSON.stringify({ handle, sid }));

const routes = ['/', '/explore', '/pricing', '/about', '/terms', '/privacy', '/login', '/signup', '/tools/upi-qr', '/devraj_codes', '/' + handle, '/this-page-does-not-exist/x', '/dashboard', '/dashboard/supporters', '/dashboard/page', '/dashboard/upi', '/dashboard/account'];
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const results = [];
for (const w of [1280, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: w > 700 ? 900 : 844 }, isMobile: w < 700, hasTouch: w < 700 });
  await ctx.addCookies([{ name: 'cpd_sid', value: sid, domain: 'localhost', path: '/' }]);
  const p = await ctx.newPage();
  async function run(label, pre) {
    await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
    const r = await p.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] } }));
    results.push({ w, label, title: await p.title(), violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => ({ target: n.target.join(' '), html: n.html.slice(0, 160), msg: (n.any[0] || n.all[0] || n.none[0] || {}).message })) })), incomplete: r.incomplete.map((v) => ({ id: v.id, n: v.nodes.length, ex: v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' :: ' + ((n.any[0] || n.all[0] || n.none[0] || {}).message || '')) })) });
  }
  for (const r of routes) {
    await p.goto(BASE + r, { waitUntil: 'networkidle' });
    await p.waitForTimeout(600);
    await run(r);
    if (r === '/tools/upi-qr') {
      const tabs = await p.getByRole('tab').all();
      for (let i = 0; i < tabs.length; i++) { await tabs[i].click(); await p.waitForTimeout(400); await run(r + ' tab' + i + ':' + (await tabs[i].innerText())); }
    }
    if (r === '/devraj_codes') {
      const btn = p.getByRole('button', { name: /chai|support/i }).first();
      try { await btn.click({ timeout: 3000 }); await p.waitForTimeout(600); await run(r + ' +PayDialog'); } catch (e) { console.error('paydialog open fail', e.message.slice(0, 100)); }
    }
  }
  await ctx.close();
}
await b.close();
fs.writeFileSync('.qa-shots/a11y-axe-results.json', JSON.stringify(results, null, 1));
// summary
const agg = {};
for (const r of results) for (const v of r.violations) for (const n of v.nodes) { const k = v.id + '|' + n.target; (agg[k] ||= { id: v.id, impact: v.impact, target: n.target, html: n.html, msg: n.msg, where: [] }).where.push(r.w + ' ' + r.label); }
for (const a of Object.values(agg)) console.log(`[${a.impact}] ${a.id} :: ${a.target}\n   ${a.html}\n   ${a.msg}\n   @ ${[...new Set(a.where)].slice(0, 6).join(' ; ')}${a.where.length > 6 ? ' +' + (a.where.length - 6) : ''}`);
console.log('TOTAL unique', Object.keys(agg).length);
for (const r of results) console.log(r.w, r.label, '|', r.title, '| v=', r.violations.length);
