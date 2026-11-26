// Security probe #3 (report-only): real-browser checks. XSS rendering of stored text, ?next= handling, same-origin POST in dev,
// and a CSP-compatibility replay of dist/ under the server's CSP header. Creates qa_sec_* data and deletes it at the end.
import { chromium } from 'playwright-core';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { securityHeaders } from '../../server/lib/security.js';

const BASE = 'http://localhost:5173';
const RUN = Date.now().toString(36).slice(-5);
const log = (k, v) => console.log(`${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
const pw = 'Sup3r-secret-pass!';

async function api(method, path, body, cookie) {
  const res = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const sc = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => c.startsWith('cpd_sid='));
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, cookie: sc };
}

const XSS = (n) => `<img src=x onerror="window.__xss=${n}">`;
const hX = `qa_sec_b${RUN}`;
let r = await api('POST', '/api/auth/signup', { email: `${hX}@example.test`, password: pw, handle: hX, name: `Q ${XSS(1)}`.slice(0, 60) });
const ck = r.cookie;
await api('PATCH', '/api/me', {
  name: `<svg onload="window.__xss=11"> Q`, tagline: XSS(2), about: `${XSS(3)}\n<script>window.__xss=33</script>\n[x](javascript:window.__xss=34)`, thankYou: XSS(4),
  upiId: 'qasecb@okaxis', links: [{ label: XSS(5), url: 'https://example.com/?x=<img src=x onerror=window.__xss=55>' }],
  avatar: { kind: 'image', dataUrl: 'data:image/png;base64,PHN2ZyBvbmxvYWQ9d2luZG93Ll9feHNzPTY2Pg==' },
}, ck);
r = await api('POST', `/api/creators/${hX}/supports`, { name: XSS(6), message: `${XSS(7)}<script>window.__xss=77</script>`, chais: 1 });
await api('POST', `/api/supports/${r.json.support.id}/claim`, { claimToken: r.json.claimToken });
await api('POST', `/api/creators/${hX}/supports`, { name: XSS(8), message: XSS(9), chais: 2 }); // pending, shows in dashboard

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ctx = await b.newContext();
const page = await ctx.newPage();
const dialogs = []; page.on('dialog', async (d) => { dialogs.push(d.message()); await d.dismiss(); });
const cons = []; page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) cons.push(m.text().slice(0, 200)); });
const reqFailed = []; page.on('requestfailed', (q) => reqFailed.push(q.url().slice(0, 100)));
const xss = () => page.evaluate(() => window.__xss);

// 1. real UI login (dev proxy + Origin header)
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
const posts = [];
page.on('response', (res) => { if (res.request().method() !== 'GET') posts.push([res.request().method(), new URL(res.url()).pathname, res.status(), res.request().headers()['origin']]); });
await page.fill('input[type=text], input[name=identifier], input:not([type=password])', hX).catch(() => {});
await page.fill('input[type=password]', pw).catch(() => {});
await page.keyboard.press('Enter');
await page.waitForTimeout(1500);
log('UI login (dev): POST results [method,path,status,Origin sent by browser]', posts);
log('UI url after login', page.url());

// 2. cookie-jar the session so the remaining checks work regardless of 1
await ctx.addCookies([{ name: 'cpd_sid', value: ck.split('=')[1], url: BASE, httpOnly: true, sameSite: 'Lax' }]);
for (const path of [`/${hX}`, '/dashboard', '/dashboard/supporters', '/dashboard/page', '/explore?q=%3Cimg%20src%3Dx%20onerror%3Dwindow.__xss%3D12%3E', '/']) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' }).catch((e) => log('goto err', String(e).slice(0, 80)));
  await page.waitForTimeout(400);
  const inj = await page.evaluate(() => ({ imgs: [...document.querySelectorAll('img[src="x"]')].length, scripts: [...document.querySelectorAll('script:not([src])')].length, svgOnload: [...document.querySelectorAll('svg[onload]')].length, jsLinks: [...document.querySelectorAll('a[href^="javascript:" i], a[href^="data:" i]')].length, title: document.title.slice(0, 80) }));
  log(`render ${path}`, { __xss: await xss(), ...inj });
}
log('alert dialogs fired', dialogs);

// avatar fake png as <img>
await page.goto(`${BASE}/${hX}`, { waitUntil: 'networkidle' });
log('avatar img src prefix', await page.evaluate(() => [...document.querySelectorAll('.avatar img')].map((i) => i.src.slice(0, 30))));
log('outbound link attrs on creator page', await page.evaluate(() => [...document.querySelectorAll('a[target=_blank]')].map((a) => [a.rel, a.href.slice(0, 60)])));

// 3. ?next= open redirect (client side)
for (const nx of ['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:window.__xss=99', '/dashboard', '/%2F%2Fevil.example', '///evil.example', '/\t/evil.example', '/..//evil.example']) {
  await ctx.clearCookies();
  await page.goto(`${BASE}/login?next=${encodeURIComponent(nx)}`, { waitUntil: 'networkidle' });
  await ctx.addCookies([{ name: 'cpd_sid', value: ck.split('=')[1], url: BASE, httpOnly: true, sameSite: 'Lax' }]);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  log(`login?next=${nx}  -> landed`, page.url());
}

// 4. CSP replay of dist/ under the server's CSP
let cspHeader; securityHeaders({ isProd: false })({}, { set: (h) => { cspHeader = h; } }, () => {});
const DIST = resolve('dist');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png', '.html': 'text/html', '.ico': 'image/x-icon', '.json': 'application/json' };
const ctx2 = await b.newContext();
const p2 = await ctx2.newPage();
const csp = []; p2.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) csp.push(m.text().slice(0, 220)); });
p2.on('pageerror', (e) => csp.push('PAGEERROR ' + e.message.slice(0, 160)));
await p2.route('http://csp.test/**', async (route) => {
  const u = new URL(route.request().url());
  if (u.pathname.startsWith('/api/')) {
    const res = await route.fetch({ url: BASE + u.pathname + u.search, headers: { cookie: '' } });
    return route.fulfill({ response: res });
  }
  let f = resolve(DIST, '.' + u.pathname);
  if (!f.startsWith(DIST) || !existsSync(f) || u.pathname === '/') f = resolve(DIST, 'index.html');
  const isHtml = f.endsWith('index.html');
  return route.fulfill({ status: 200, body: readFileSync(f), headers: { 'content-type': MIME[extname(f)] || 'application/octet-stream', ...cspHeader } });
});
for (const path of ['/', '/explore', `/${hX}`, '/tools/upi-qr', '/signup', '/login', '/pricing']) {
  await p2.goto('http://csp.test' + path, { waitUntil: 'networkidle' }).catch((e) => csp.push('goto ' + path + ' ' + String(e).slice(0, 80)));
  await p2.waitForTimeout(300);
}
// exercise the support dialog on the XSS creator (QR canvas/blob images, data: urls)
await p2.goto(`http://csp.test/${hX}`, { waitUntil: 'networkidle' });
const btn = p2.locator('button:has-text("chai"), button:has-text("Chai")').first();
if (await btn.count()) { await btn.click().catch(() => {}); await p2.waitForTimeout(800); }
log('CSP violations / page errors under server CSP (dist replay)', csp.length ? csp : 'none');
log('CSP header used', cspHeader['Content-Security-Policy']);
await b.close();

// cleanup
r = await api('DELETE', '/api/me', { password: pw }, ck); log('cleanup', r.status);
