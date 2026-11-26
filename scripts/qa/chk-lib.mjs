import { chromium } from 'playwright-core';
export const BASE = 'http://localhost:5173';
export const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export async function api(path, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(BASE + '/api' + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text(); let data = null; try { data = JSON.parse(text); } catch {}
  return { status: res.status, data, cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}
export async function makeCreator(prefix = 'qa_chk_', patch = {}, withUpi = true) {
  const handle = prefix + Math.random().toString(36).slice(2, 8);
  const s = await api('/auth/signup', { method: 'POST', body: { email: handle + '@example.com', password: 'chaipass123', handle, name: 'QA Chai Maker' } });
  if (s.status !== 201) throw new Error('signup ' + JSON.stringify(s));
  const body = { chaiPrice: 30, about: 'About text here.\nSecond line.', tagline: 'Brewing tests daily', thankYou: 'Thanks a ton, chai friend!', category: 'Writers & Bloggers', cover: 'kulhad', avatar: { kind: 'emoji', emoji: '☕', bg: '#FFC72C' }, ...(withUpi ? { upiId: 'qa.test@okaxis' } : {}), ...patch };
  const p = await api('/me', { method: 'PATCH', body, cookie: s.cookie });
  if (p.status !== 200) throw new Error('patch ' + JSON.stringify(p));
  return { handle, cookie: s.cookie, me: p.data.creator };
}
export async function launch(opts = {}) {
  const b = await chromium.launch({ executablePath: CHROME, headless: true });
  const { width = 1280, height = 900, mobile = false, ua } = opts;
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, ...(ua ? { userAgent: ua } : {}), permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  const issues = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) issues.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', (e) => issues.push('PAGEERROR ' + e.message));
  return { b, ctx, p, issues };
}
export const ok = (c, msg) => console.log((c ? 'PASS ' : 'FAIL ') + msg);
