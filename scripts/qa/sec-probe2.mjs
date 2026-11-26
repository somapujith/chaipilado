// Security probe #2 (report-only): session semantics with a correct cookie jar, SVG/UPI injection, headers, limiter logic.
// Usage: node scripts/qa/sec-probe2.mjs [base]. Creates qa_sec_* accounts only; deletes them at the end.
import { buildUpiUri, buildUpiQuery } from '../../src/lib/upi.js';
import { createRateLimiter, sessionCookie, securityHeaders } from '../../server/lib/security.js';

const BASE = process.argv[2] || 'http://localhost:5173';
const RUN = Date.now().toString(36).slice(-5);
const log = (k, v) => console.log(`${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);

async function call(method, path, { body, cookie, headers = {}, raw, ct = 'application/json' } = {}) {
  const h = { ...headers };
  if (cookie) h.cookie = cookie;
  let payload;
  if (raw !== undefined) { payload = raw; if (ct) h['content-type'] = ct; } else if (body !== undefined) { payload = JSON.stringify(body); h['content-type'] = ct; }
  const res = await fetch(BASE + path, { method, headers: h, body: payload, redirect: 'manual' });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  const sc = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => c.startsWith('cpd_sid='));
  return { status: res.status, headers: res.headers, text, json, cookie: sc && !sc.endsWith('=') ? sc : null };
}

const pw = 'Sup3r-secret-pass!';
const hA = `qa_sec_s${RUN}`;
let r = await call('POST', '/api/auth/signup', { body: { email: `${hA}@example.test`, password: pw, handle: hA, name: 'QA Sec S' } });
const c1 = r.cookie;
// --- session semantics ---
r = await call('POST', '/api/auth/login', { body: { identifier: hA, password: pw } }); const c2 = r.cookie;
log('login yields new token distinct from signup token', c1 !== c2);
r = await call('GET', '/api/me', { cookie: c1 }); log('signup-session still valid after a later login (no revoke on login)', r.status);
r = await call('POST', '/api/auth/login', { body: { identifier: hA, password: pw }, cookie: 'cpd_sid=attacker-chosen-value' });
log('fixation: server issues its own token (cookie value)', r.cookie && !r.cookie.includes('attacker-chosen-value'));
r = await call('GET', '/api/me', { cookie: 'cpd_sid=attacker-chosen-value' }); log('attacker-chosen id valid?', r.status);
// logout invalidates server-side
r = await call('POST', '/api/auth/logout', { cookie: c2 }); log('logout', r.status);
r = await call('GET', '/api/me', { cookie: c2 }); log('replay logged-out token (expect 401)', r.status);
r = await call('GET', '/api/auth/session', { cookie: c2 }); log('session probe after logout', r.json);
// password change
r = await call('POST', '/api/auth/login', { body: { identifier: hA, password: pw } }); const c3 = r.cookie;
r = await call('POST', '/api/auth/login', { body: { identifier: hA, password: pw } }); const c4 = r.cookie;
r = await call('POST', '/api/me/password', { cookie: c3, body: { currentPassword: pw, newPassword: 'N3w-secret-pass!!' } }); log('pw change', r.status);
log('other session (c4) after change (expect 401)', (await call('GET', '/api/me', { cookie: c4 })).status);
log('older session (c1) after change (expect 401)', (await call('GET', '/api/me', { cookie: c1 })).status);
log('current session (c3) (expect 200)', (await call('GET', '/api/me', { cookie: c3 })).status);
r = await call('POST', '/api/me/password', { cookie: c3, body: { currentPassword: 'N3w-secret-pass!!', newPassword: 'short' } }); log('pw change too short', r.status);
r = await call('POST', '/api/me/password', { cookie: c3, body: { currentPassword: 'N3w-secret-pass!!', newPassword: 'N3w-secret-pass!!' } }); log('pw change to same password', r.status);

// --- XSS-ish payload creator ---
const hX = `qa_sec_x${RUN}`;
r = await call('POST', '/api/auth/signup', { body: { email: `${hX}@example.test`, password: pw, handle: hX, name: `</text><script>alert(1)</script>"&'` } });
const cx = r.cookie;
log('signup w/ markup name', [r.status, r.json?.creator?.name]);
r = await call('PATCH', '/api/me', { cookie: cx, body: { upiId: 'qasecx@okaxis', tagline: '<img src=x onerror=alert(1)>', about: '<script>alert(1)</script>\n[link](javascript:alert(1))', thankYou: '"><svg onload=alert(1)>', links: [{ label: '<b>x</b>', url: 'https://example.com/?a=1&b="2"' }], chaiPrice: 20 } });
log('xss profile patch', [r.status, r.json?.error?.fields]);
// name with UPI-ish injection chars
r = await call('PATCH', '/api/me', { cookie: cx, body: { name: 'Evil&pa=evil@ybl&am=1\nX%26pa%3Devil@ybl' } });
log('name with upi injection chars', [r.status, r.json?.creator?.name]);
r = await call('POST', `/api/creators/${hX}/supports`, { body: { name: '<img src=x onerror=alert(1)>', message: '<script>alert(1)</script> &pa=evil@ybl', chais: 3 } });
const u = r.json?.upi;
log('support upi uri', u?.uri);
const parsed = new URL(u.uri.replace('upi://', 'http://x/'));
log('parsed params', Object.fromEntries([...parsed.searchParams.entries()]));
log('single pa/am param', [parsed.searchParams.getAll('pa'), parsed.searchParams.getAll('am'), parsed.searchParams.getAll('cu')]);
log('uri has raw & only as separator, no newline', !/[\r\n\s]/.test(u.uri));
for (const k of Object.keys(u.links)) log(`link ${k} scheme`, u.links[k].split('?')[0]);
// supporter-provided values never reach the URI
log('supporter name/message in uri?', /onerror|script/.test(u.uri));

// --- QR endpoints: param injection ---
const qrs = [
  ['pn with &pa=', `/api/qr.svg?pa=good%40okaxis&pn=${encodeURIComponent('A&pa=evil@ybl&am=1')}`],
  ['pn newline', `/api/qr.svg?pa=good%40okaxis&pn=${encodeURIComponent('A\r\nB')}`],
  ['pa with &', `/api/qr.svg?pa=${encodeURIComponent('good@okaxis&pa=evil@ybl')}`],
  ['pa with %26', `/api/qr.svg?pa=good%2540okaxis`],
  ['repeated pa', `/api/qr.svg?pa=good%40okaxis&pa=evil%40ybl`],
  ['am 1e2', `/api/qr.svg?pa=good%40okaxis&am=1e2`],
  ['am 0x10', `/api/qr.svg?pa=good%40okaxis&am=0x10`],
  ['am neg', `/api/qr.svg?pa=good%40okaxis&am=-5`],
  ['am huge', `/api/qr.svg?pa=good%40okaxis&am=1e9`],
  ['size huge', `/api/qr.png?pa=good%40okaxis&size=99999`],
  ['fg injection', `/api/qr.svg?pa=good%40okaxis&fg=${encodeURIComponent('red" onload="alert(1)')}`],
  ['fg 3hex', `/api/qr.svg?pa=good%40okaxis&fg=000`],
  ['ecl lower', `/api/qr.svg?pa=good%40okaxis&ecl=h`],
  ['download', `/api/qr.svg?pa=good%40okaxis&download=1`],
  ['too long pn', `/api/qr.svg?pa=good%40okaxis&pn=${'A'.repeat(401)}`],
  ['pn 399 + ecl H', `/api/qr.png?pa=good%40okaxis&pn=${'%E0%A4%85'.repeat(100)}&tn=${'B'.repeat(300)}&ecl=H`],
];
for (const [name, p] of qrs) {
  const t0 = performance.now();
  r = await call('GET', p);
  const h = r.headers;
  log(`qr ${name}`, [r.status, h.get('content-type'), h.get('x-content-type-options'), h.get('content-security-policy')?.slice(0, 40), h.get('cache-control'), h.get('content-disposition'), Math.round(performance.now() - t0) + 'ms', r.status !== 200 ? r.text.slice(0, 120) : (r.text.length > 0 ? `len ${r.text.length}` : '')]);
}
r = await call('GET', '/api/qr.svg?pa=good%40okaxis&pn=x');
log('svg contains script/foreignObject/on*=?', /<script|foreignObject|\son\w+=/i.test(r.text));
log('svg body head', r.text.slice(0, 160));

// --- embed button ---
r = await call('GET', `/api/embed/${hX}/button.svg?theme=black`);
log('embed headers', [r.status, r.headers.get('content-type'), r.headers.get('x-content-type-options'), r.headers.get('content-security-policy'), r.headers.get('cache-control'), r.headers.get('cross-origin-resource-policy')]);
log('embed has live <script>/handlers/unescaped markup?', /<script|<img|\sonload=|\sonerror=/i.test(r.text));
log('embed text', r.text.match(/<title>.*?<\/title>/)?.[0]);
r = await call('GET', `/api/embed/${hX}/button.svg?theme=${encodeURIComponent('"><script>')}`); log('embed bad theme', [r.status, /<script/.test(r.text)]);
r = await call('GET', `/api/embed/${encodeURIComponent('<script>')}/button.svg`); log('embed 404 for markup handle', [r.status, /<script/.test(r.text), r.headers.get('cache-control')]);
r = await call('GET', `/api/embed/devraj_codes%00/button.svg`); log('embed NUL handle', r.status);

// --- headers on a few endpoints ---
for (const p of ['/api/health', `/api/creators/${hX}`, '/api/nonexistent', '/api/me']) {
  r = await call('GET', p);
  log(`headers ${p}`, [r.status, r.headers.get('cache-control'), r.headers.get('x-powered-by'), r.headers.get('server'), r.headers.get('content-type')]);
}
r = await call('GET', '/nonexistent-page'); log('SPA route (vite dev)', [r.status, r.headers.get('content-security-policy')?.slice(0, 30)]);
r = await call('GET', '/api/%'); log('malformed percent path', [r.status, r.text.slice(0, 120)]);
r = await call('GET', '/api/creators/%E0%A4%A'); log('malformed utf8 path', [r.status, r.text.slice(0, 120)]);
r = await call('POST', '/api/auth/login', { raw: '{"identifier":"a","password":"b"}', ct: 'application/json' }); log('login w/ no Origin (non-browser) ok', r.status);
r = await call('TRACE', '/api/health').catch((e) => ({ status: String(e) })); log('TRACE', r.status);
r = await call('GET', '/api/health/../me'); log('dot-dot', r.status);
r = await call('GET', '/API/HEALTH'); log('case-insens routing', r.status);
r = await call('GET', '/api//health'); log('double slash', r.status);

// --- error leaks ---
r = await call('POST', '/api/auth/login', { raw: '{"identifier":"a","password":"b"', ct: 'application/json' }); log('truncated json', r.text);
r = await call('POST', '/api/auth/login', { raw: '[1,2,3]' }); log('json array body', [r.status, r.text]);
r = await call('POST', '/api/auth/login', { raw: '"str"' }); log('json string body', [r.status, r.text]);
r = await call('POST', '/api/auth/login', { raw: 'null' }); log('json null body', [r.status, r.text]);
r = await call('POST', '/api/auth/login', { raw: '{"identifier":{"$ne":""},"password":["x"]}' }); log('operator-injection body', [r.status, r.text]);
r = await call('POST', '/api/creators/devraj_codes/supports', { raw: '{"chais":1,"message":{"toString":1}}' }); log('support obj message', [r.status, r.text.slice(0, 160)]);
r = await call('POST', '/api/creators/devraj_codes/supports', { raw: '{"chais":1,"name":"' + '\\u0000'.repeat(10) + '"}' }); log('support NUL-only name (demo)', [r.status, r.json?.support?.id ? 'created' : r.text.slice(0, 100)]);

// --- limiter logic (in-process, no server) ---
const lim = createRateLimiter({ max: 3, windowMs: 60_000 });
const mk = (ip, xff) => ({ ip, headers: xff ? { 'x-forwarded-for': xff } : {} });
let blocked = 0; const res = { set() {} };
for (let i = 0; i < 6; i++) lim(mk('1.2.3.4', `9.9.9.${i}`), res, (e) => { if (e) blocked++; });
log('limiter: 6 reqs same req.ip with rotating XFF => blocked (so XFF ignored when trust proxy off)', blocked);
let blocked2 = 0; for (let i = 0; i < 6; i++) lim(mk(`2001:db8::${i}`), res, (e) => { if (e) blocked2++; });
log('limiter: 6 distinct IPv6 addrs in same /64 => blocked (expected 0: per-address keying)', blocked2);
lim.stop();
log('prod cookie', sessionCookie('tok', { secure: true }));
let hdr; securityHeaders({ isProd: true })({}, { set: (h) => { hdr = h; } }, () => {}); log('prod headers', hdr);

// --- cleanup ---
for (const [h, c] of [[hA, c3], [hX, cx]]) {
  const body = { password: h === hA ? 'N3w-secret-pass!!' : pw };
  const d = await call('DELETE', '/api/me', { cookie: c, body }); log(`cleanup ${h}`, d.status);
}
