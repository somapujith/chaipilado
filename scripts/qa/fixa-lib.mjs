import { BASE } from './onb-lib.mjs';
export const PW = 'Chai-Pila-Do-42!';
const J = { 'Content-Type': 'application/json' };
export async function mkAccount() {
  const rand = Math.random().toString(36).slice(2, 8);
  const handle = `qa_fix_${rand}`;
  const email = `${handle}@example.com`;
  const r = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: J, body: JSON.stringify({ email, password: PW, handle, name: 'Fix Tester' }) });
  const sid = /cpd_sid=([^;]+)/.exec(r.headers.get('set-cookie') || '')?.[1];
  if (!sid) throw new Error('signup failed ' + r.status + ' ' + (await r.text()));
  await fetch(`${BASE}/api/me`, { method: 'PATCH', headers: { ...J, Cookie: `cpd_sid=${sid}` }, body: JSON.stringify({ upiId: 'qa.test@okaxis' }) });
  return { handle, email, sid };
}
export async function seed(handle, n, claim = true) {
  const ids = [];
  for (let i = 0; i < n; i++) {
    const r = await fetch(`${BASE}/api/creators/${handle}/supports`, { method: 'POST', headers: J, body: JSON.stringify({ name: `Fan ${i}`, message: '', chais: 1 + (i % 3), isPrivate: false }) });
    const d = await r.json();
    if (!d.claimToken) throw new Error('seed fail ' + JSON.stringify(d));
    if (claim) await fetch(`${BASE}/api/supports/${d.support.id}/claim`, { method: 'POST', headers: J, body: JSON.stringify({ claimToken: d.claimToken }) });
    ids.push(d.support.id);
  }
  return ids;
}
export async function del(acc) {
  const r = await fetch(`${BASE}/api/me`, { method: 'DELETE', headers: { ...J, Cookie: `cpd_sid=${acc.sid}` }, body: JSON.stringify({ password: PW }) });
  return r.status;
}
export const active = (p) => p.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName.toLowerCase()}${a.id ? '#' + a.id : ''}${a.className && typeof a.className === 'string' ? '.' + a.className.split(' ')[0] : ''} "${(a.getAttribute('aria-label') || a.textContent || a.placeholder || '').trim().slice(0, 40)}"` : 'none'; });
