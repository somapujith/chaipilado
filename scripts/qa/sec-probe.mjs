// Security probe (report-only QA). Creates only qa_sec_* accounts. Usage: node scripts/qa/sec-probe.mjs [base]
const BASE = process.argv[2] || 'http://localhost:5173';
const RUN = Date.now().toString(36).slice(-5);
const out = [];
const log = (k, v) => { out.push([k, v]); console.log(`${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`); };

class Client {
  constructor() { this.cookie = ''; }
  async req(method, path, { body, headers = {}, raw, ct = 'application/json', origin } = {}) {
    const h = { ...headers };
    if (this.cookie) h.cookie = this.cookie;
    if (origin) h.origin = origin;
    let payload;
    if (raw !== undefined) { payload = raw; if (ct) h['content-type'] = ct; }
    else if (body !== undefined) { payload = JSON.stringify(body); h['content-type'] = ct; }
    const res = await fetch(BASE + path, { method, headers: h, body: payload, redirect: 'manual' });
    const sc = res.headers.getSetCookie?.() ?? [];
    for (const c of sc) {
      const kv = c.split(';')[0];
      if (kv.startsWith('cpd_sid=')) this.cookie = kv.endsWith('=') ? '' : kv;
    }
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, headers: res.headers, text, json, setCookie: sc };
  }
}

const pw = 'Sup3r-secret-pass!';
const A = new Client(); const B = new Client(); const anon = new Client();
const hA = `qa_sec_a${RUN}`, hB = `qa_sec_b${RUN}`;

// ---------- signup + cookie flags ----------
let r = await A.req('POST', '/api/auth/signup', { body: { email: `${hA}@example.test`, password: pw, handle: hA, name: 'QA Sec A' } });
log('signup A', [r.status, r.setCookie]);
r = await B.req('POST', '/api/auth/signup', { body: { email: `${hB}@example.test`, password: pw, handle: hB, name: 'QA Sec B' } });
log('signup B', r.status);
await A.req('PATCH', '/api/me', { body: { upiId: 'qasecnoreply@okaxis', chaiPrice: 50 } });
await B.req('PATCH', '/api/me', { body: { upiId: 'qasecother@okaxis' } });

// ---------- anonymous access to /api/me/* ----------
for (const [m, p] of [['GET', '/api/me'], ['PATCH', '/api/me'], ['GET', '/api/me/supports'], ['GET', '/api/me/stats'], ['POST', '/api/me/password'], ['DELETE', '/api/me'], ['POST', '/api/me/supports/abcdefghijk/confirm'], ['POST', '/api/me/supports/abcdefghijk/reject']]) {
  r = await anon.req(m, p, m === 'GET' ? {} : { body: {} });
  log(`anon ${m} ${p}`, r.status);
}
// forged / garbage cookies
for (const c of ['cpd_sid=abc', 'cpd_sid=', 'cpd_sid=' + 'A'.repeat(5000), 'cpd_sid=%E0%A4%A', 'cpd_sid=a; cpd_sid=b']) {
  r = await fetch(BASE + '/api/me', { headers: { cookie: c } });
  log(`bad cookie ${c.slice(0, 30)}`, r.status);
}

// ---------- support creation & IDOR ----------
r = await anon.req('POST', `/api/creators/${hA}/supports`, { body: { name: 'Fan', message: 'secret private note', chais: 2, isPrivate: true } });
log('create support', [r.status, { ...r.json, claimToken: '[redacted]' }]);
const sup = r.json; const sid = sup.support.id; const tok = sup.claimToken;
log('amount server-side (50*2)', sup.support.amount);
// tamper attempts
r = await anon.req('POST', `/api/creators/${hA}/supports`, { body: { chais: 1, amount: 1, price: 1, chaiPrice: 1, status: 'confirmed', creator_id: 999, upiId: 'evil@okaxis', pa: 'evil@okaxis' } });
log('tamper amount/status/pa', [r.status, r.json?.support, r.json?.upi?.pa, r.json?.upi?.uri]);
const sid2 = r.json.support.id;
for (const chais of [0, -1, 101, 1.5, '3', '3abc', [3], {a: 1}, null, 1e309, '1e2', true, 'NaN']) {
  r = await anon.req('POST', `/api/creators/${hA}/supports`, { body: { chais } });
  log(`chais=${JSON.stringify(chais)}`, [r.status, r.json?.support?.chais]);
}
// B tries to act on A's support
r = await B.req('POST', `/api/me/supports/${sid}/confirm`);
log('B confirms A support', r.status);
r = await B.req('POST', `/api/me/supports/${sid}/reject`);
log('B rejects A support', r.status);
r = await B.req('GET', '/api/me/supports?status=all');
log('B list contains A support?', r.json?.items?.some((i) => i.id === sid));
// claim with wrong/absent token
for (const body of [{}, { claimToken: 'x' }, { claimToken: tok + 'x' }, { claimToken: [tok] }, { claimToken: { $ne: 1 } }, null]) {
  r = await anon.req('POST', `/api/supports/${sid}/claim`, { body });
  log(`claim bad ${JSON.stringify(body)?.slice(0, 40)}`, r.status);
}
r = await anon.req('POST', `/api/supports/${sid}/claim`, { body: { claimToken: tok } });
log('claim ok', r.status);
r = await anon.req('POST', `/api/supports/nonexistent1/claim`, { body: { claimToken: tok } });
log('claim unknown id (same shape?)', [r.status, r.json]);
// public feed leakage
r = await anon.req('GET', `/api/creators/${hA}/supports`);
log('public feed after claim (private msg must be null)', r.json);
log('public feed raw has "secret private note"?', r.text.includes('secret private note'));
log('public feed contains claimToken/hash/status?', /claim|hash|status|isPrivate|rawName/i.test(r.text));
// the owner view
r = await A.req('GET', '/api/me/supports?status=all');
log('owner list', r.json?.items?.map((i) => ({ id: i.id, status: i.status, message: i.message })));
// confirm own, then try reverse
r = await A.req('POST', `/api/me/supports/${sid}/confirm`); log('A confirm', r.status);
r = await A.req('POST', `/api/me/supports/${sid}/reject`); log('A reject after confirm', [r.status, r.json?.error?.code]);
// claim after reject
r = await A.req('POST', `/api/me/supports/${sid2}/reject`); log('A reject pending', r.status);

// ---------- public shapes leak? ----------
const pubTexts = [];
for (const p of [`/api/creators/${hA}`, '/api/creators?limit=48', '/api/creators/featured', `/api/handles/${hA}/available`]) {
  r = await anon.req('GET', p); pubTexts.push([p, r.text]);
}
for (const [p, t] of pubTexts) log(`public ${p} leaks`, { upiId: /upiId|upi_id|qasecnoreply|@okaxis|@ybl/i.test(t), email: /"email"|@example\.test/i.test(t), hash: /s1\$|password|token_hash/i.test(t) });

// ---------- mass assignment ----------
r = await A.req('PATCH', '/api/me', { body: { name: 'QA Sec A2', featured: true, isDemo: true, is_demo: 1, email: 'hacked@example.test', handle: 'qa_sec_hacked', id: 1, password_hash: 'x', password: 'x', onboarding: { completed: true }, onboardingCompleted: 'yes', created_at: '2000-01-01', stats: { chais: 9999 } } });
log('mass assignment result', { status: r.status, featured: r.json?.creator?.featured, isDemo: r.json?.creator?.isDemo, email: r.json?.creator?.email, handle: r.json?.creator?.handle, name: r.json?.creator?.name, createdAt: r.json?.creator?.createdAt, completed: r.json?.creator?.onboarding?.completed });
r = await A.req('PATCH', '/api/me', { body: { __proto__: { admin: 1 }, constructor: { prototype: { x: 1 } } } });
log('proto-ish patch', r.status);
r = await A.req('PATCH', '/api/me', { raw: '{"__proto__":{"featured":true},"name":"QA Sec A"}' });
log('__proto__ raw patch', [r.status, r.json?.creator?.featured]);
r = await A.req('GET', '/api/creators/featured'); log('featured list contains A?', r.json.items.some((i) => i.handle === hA));

// ---------- validation bypass ----------
const bad = {
  name: [['array', ['x']], ['object', { a: 1 }], ['number', 5], ['null', null], ['huge', 'x'.repeat(100000)], ['zw', 'a​‎b‮c'], ['nul', 'a\u0000b'], ['empty-after-clean', '​​'], ['rtl', '‮evil'], ['wordjoiner', 'a⁠b'], ['tags', 'a\u{E0041}b'], ['zalgo', 'a' + '̀'.repeat(500)]],
  tagline: [['array', []], ['long', 'y'.repeat(91)]],
  about: [['ctrl', 'a\u0000b\u001bc\u0085d'], ['crlf', 'a\r\nb\rc']],
  chaiPrice: [['str', '25'], ['float', 25.5], ['neg', -5], ['huge', 1e12], ['0x', '0x20'], ['arr', [30]], ['str-sp', ' 25 ']],
  upiId: [['arr', ['a@okaxis']], ['newline', 'a@okaxis\nb@ybl'], ['amp', 'a@okaxis&pa=evil@ybl'], ['pct', 'a%40okaxis'], ['space', 'a b@okaxis'], ['trailing-nl', 'abc@okaxis\n'], ['unicode', 'ａbc@okaxis'], ['long', 'a'.repeat(300) + '@okaxis'], ['obj', {}]],
  links: [['js', [{ label: 'x', url: 'javascript:alert(1)' }]], ['data', [{ label: 'x', url: 'data:text/html,<script>alert(1)</script>' }]], ['ftp', [{ label: 'x', url: 'ftp://a.b' }]], ['JaVa', [{ label: 'x', url: 'JaVaScRiPt:alert(1)' }]], ['tab', [{ label: 'x', url: 'java\tscript:alert(1)' }]], ['userinfo', [{ label: 'x', url: 'https://paypal.com@evil.example/' }]], ['https-ok', [{ label: '<img src=x onerror=alert(1)>', url: 'https://example.com/"><script>' }]], ['many', Array.from({ length: 7 }, () => ({ label: 'a', url: 'https://a.b' }))]],
  avatar: [['svg', { kind: 'image', dataUrl: 'data:image/svg+xml;base64,PHN2Zy8+' }], ['html', { kind: 'image', dataUrl: 'data:text/html;base64,PHNjcmlwdD4=' }], ['png-fake', { kind: 'image', dataUrl: 'data:image/png;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==' }], ['emoji-html', { kind: 'emoji', emoji: '<b>', bg: '#ffffff' }], ['emoji-bg-css', { kind: 'emoji', emoji: '☕', bg: 'red;background:url(//evil)' }], ['big', { kind: 'image', dataUrl: 'data:image/png;base64,' + 'A'.repeat(200001) }], ['extra-keys', { kind: 'emoji', emoji: '☕', bg: '#ffffff', onclick: 'x' }]],
  cover: [['bad', 'x"><script>'], ['arr', ['marigold']], ['proto', '__proto__']],
  category: [['bad', 'Hacking']],
};
for (const [field, cases] of Object.entries(bad)) {
  for (const [name, value] of cases) {
    r = await A.req('PATCH', '/api/me', { body: { [field]: value } });
    const stored = r.json?.creator?.[field];
    log(`PATCH ${field}/${name}`, [r.status, r.status === 200 ? (JSON.stringify(stored) || '').slice(0, 90) : r.json?.error?.fields?.[field] || r.json?.error?.message]);
  }
}
// restore name
await A.req('PATCH', '/api/me', { body: { name: 'QA Sec A', links: [], avatar: { kind: 'emoji', emoji: '☕', bg: '#FFC72C' } } });

// ---------- body / content-type guards ----------
r = await A.req('PATCH', '/api/me', { raw: '{bad json', ct: 'application/json' }); log('bad json', [r.status, r.json]);
r = await A.req('PATCH', '/api/me', { raw: 'x'.repeat(400_000), ct: 'application/json' }); log('400kb body', [r.status, r.json?.error?.code]);
r = await A.req('PATCH', '/api/me', { raw: '{"name":"csrf"}', ct: 'text/plain' }); log('text/plain', r.status);
r = await A.req('PATCH', '/api/me', { raw: 'name=csrf', ct: 'application/x-www-form-urlencoded' }); log('form-urlencoded', r.status);
r = await A.req('PATCH', '/api/me', { raw: '{"name":"csrf"}', ct: null }); log('no content-type', r.status);
r = await A.req('PATCH', '/api/me', { raw: '{"name":"csrf"}', ct: 'application/json; charset=utf-7' }); log('charset utf-7', [r.status, r.json?.error?.code]);
r = await A.req('PATCH', '/api/me', { raw: '{"name":"csrf"}', ct: 'application/vnd.api+json' }); log('vnd+json', r.status);
r = await A.req('PATCH', '/api/me', { raw: '{"name":"csrf"}', ct: 'multipart/form-data; boundary=x' }); log('multipart', r.status);
r = await A.req('POST', '/api/auth/logout', { origin: 'https://evil.example' }); log('logout cross-origin', r.status);
for (const o of ['https://evil.example', 'null', 'http://localhost:5173.evil.example', 'http://localhost:5173', 'http://127.0.0.1:5173', 'file://', 'http://localhost:8787']) {
  r = await A.req('PATCH', '/api/me', { body: { tagline: 'o' }, origin: o });
  log(`Origin ${o}`, r.status);
}
r = await A.req('PATCH', '/api/me', { body: { tagline: 'o' }, headers: { 'sec-fetch-site': 'cross-site' } }); log('Sec-Fetch-Site cross-site, no Origin', r.status);
r = await A.req('PATCH', '/api/me', { body: { tagline: 'o' }, headers: { host: 'evil.example' } }); log('Host override (node fetch ignores?)', r.status);
// CORS
r = await anon.req('OPTIONS', '/api/me', { headers: { origin: 'https://evil.example', 'access-control-request-method': 'PATCH', 'access-control-request-headers': 'content-type' } });
log('CORS preflight', [r.status, r.headers.get('access-control-allow-origin'), r.headers.get('access-control-allow-credentials')]);
r = await anon.req('GET', '/api/creators', { headers: { origin: 'https://evil.example' } });
log('CORS simple GET ACAO', [r.status, r.headers.get('access-control-allow-origin')]);

// ---------- SQLi ----------
const sqli = ["' OR '1'='1", "'; DROP TABLE creators;--", '%', '_', '\\', '%_%\\', "a' UNION SELECT upi_id,email,password_hash,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1 FROM creators--", '\u0000', 'x'.repeat(5000)];
for (const q of sqli) {
  r = await anon.req('GET', `/api/creators?query=${encodeURIComponent(q)}&limit=5`);
  log(`search ${JSON.stringify(q).slice(0, 40)}`, [r.status, r.json?.total, /s1\$|@okaxis/.test(r.text)]);
}
for (const s of ["featured", "new", "top", "name; DROP TABLE creators", "c.id", "__proto__", "constructor", "toString", "featured,(select 1)", ["new", "top"]]) {
  r = await anon.req('GET', `/api/creators?sort=${encodeURIComponent(s)}&limit=1`);
  log(`sort ${JSON.stringify(s)}`, r.status);
}
r = await anon.req('GET', '/api/creators?sort[]=new&sort[]=top&category[a]=b&query[x]=y'); log('array/obj qs', r.status);
for (const cat of ["' OR 1=1--", 'Other', 'Other\u0000x']) { r = await anon.req('GET', `/api/creators?category=${encodeURIComponent(cat)}`); log(`category ${JSON.stringify(cat)}`, [r.status, r.json?.total]); }
for (const [k, v] of [['limit', '-1'], ['limit', '1e9'], ['limit', 'abc'], ['limit', '0x10'], ['limit', '5; DROP'], ['offset', '-5'], ['offset', '99999999999999999999'], ['limit', '1.9']]) {
  r = await anon.req('GET', `/api/creators?${k}=${encodeURIComponent(v)}`); log(`${k}=${v}`, [r.status, r.json?.items?.length]);
}
// handle path params incl NUL truncation
for (const h of ['devraj_codes', 'DEVRAJ_CODES', "devraj_codes' OR '1'='1", 'devraj_codes%00junk', 'devraj_codes\u0000junk', '..%2f..%2fetc', '%2e%2e', 'devraj_codes%0a', 'devraj_codes%20', '__proto__']) {
  r = await anon.req('GET', `/api/creators/${h}`); log(`GET creators/${h}`, [r.status, r.json?.handle]);
}
for (const h of ['devraj_codes%00x', 'DEVRAJ_CODES', 'admin', 'api', 'a', '%00', 'qa_sec_zz']) { r = await anon.req('GET', `/api/handles/${h}/available`); log(`available ${h}`, r.json); }
r = await anon.req('POST', '/api/auth/login', { body: { identifier: 'devraj_codes\u0000x', password: 'whatever12' } }); log('login NUL identifier', r.status);

// ---------- auth: enumeration/timing, session handling ----------
const t = async (body) => { const s = performance.now(); const x = await anon.req('POST', '/api/auth/login', { body }); return [x.status, x.json?.error?.message, Math.round(performance.now() - s)]; };
log('login unknown email', await t({ identifier: `nobody${RUN}@example.test`, password: 'whatever12' }));
log('login unknown handle', await t({ identifier: `qa_sec_nobody`, password: 'whatever12' }));
log('login known handle wrong pw', await t({ identifier: hA, password: 'whatever12' }));
log('login known email wrong pw', await t({ identifier: `${hA}@example.test`, password: 'whatever12' }));
log('login demo creator (no hash)', await t({ identifier: 'devraj_codes', password: 'whatever12' }));
const timing = {};
for (const [k, id] of [['unknown', 'qa_sec_nobody'], ['known', hA], ['demo', 'devraj_codes']]) {
  const xs = []; for (let i = 0; i < 6; i++) xs.push((await t({ identifier: id, password: 'whatever12' }))[2]);
  xs.sort((a, b) => a - b); timing[k] = `median ${xs[3]}ms [${xs.join(',')}]`;
}
log('login timing', timing);
r = await anon.req('POST', '/api/auth/signup', { body: { email: `${hA}@example.test`, password: pw, handle: 'qa_sec_freshh1', name: 'x' } }); log('signup existing email (enumeration)', [r.status, r.json?.error]);
r = await anon.req('POST', '/api/auth/signup', { body: { email: `fresh${RUN}@example.test`, password: pw, handle: hA.toUpperCase(), name: 'x' } }); log('signup existing handle uppercase', [r.status, r.json?.error?.fields]);
r = await anon.req('POST', '/api/auth/signup', { body: { email: `${hA.toUpperCase()}@EXAMPLE.test`, password: pw, handle: 'qa_sec_freshh2', name: 'x' } }); log('signup email case variant', [r.status]);
r = await anon.req('POST', '/api/auth/signup', { body: { email: `a+b${RUN}@example.test`, password: 'aaaaaaaa', handle: 'chai', name: 'x' } }); log('signup reserved handle', [r.status, r.json?.error?.fields]);
r = await anon.req('POST', '/api/auth/signup', { body: { email: `x${RUN}@example.test`, password: 'p'.repeat(201), handle: 'qa_sec_toolong', name: 'x' } }); log('signup 201-char pw', [r.status]);
r = await anon.req('POST', '/api/auth/signup', { body: { email: `"a b"@example.test`, password: pw, handle: 'qa_sec_e1', name: 'x' } }); log('signup weird email', r.status);
// weak passwords accepted?
r = await anon.req('POST', '/api/auth/signup', { body: { email: `weak${RUN}@example.test`, password: 'password', handle: `qa_sec_w${RUN}`, name: 'Weak' } }); log('signup common password "password"', r.status);
const weak = new Client(); // keep for deletion
if (r.status === 201) { weak.cookie = anon.cookie; }

// session handling
const S1 = new Client(); const S2 = new Client();
r = await S1.req('POST', '/api/auth/login', { body: { identifier: hA, password: pw } }); log('login S1', [r.status, r.setCookie]);
const oldCookie = S1.cookie;
r = await S1.req('POST', '/api/auth/login', { body: { identifier: hA, password: pw } }); log('re-login with existing cookie => new token? (fixation)', S1.cookie !== oldCookie);
r = await anon.req('GET', '/api/me', { headers: { cookie: oldCookie } }); log('old S1 token still valid after re-login (expected true; not revoked)', r.status);
r = await S2.req('POST', '/api/auth/login', { body: { identifier: hA, password: pw } });
// fixation: attacker-chosen cookie value
r = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', cookie: 'cpd_sid=attackerchosen' }, body: JSON.stringify({ identifier: hA, password: pw }) });
log('fixation: Set-Cookie value differs from attacker value', !/attackerchosen/.test(r.headers.get('set-cookie') || ''));
// password change revokes others
r = await S1.req('POST', '/api/me/password', { body: { currentPassword: 'wrong-wrong', newPassword: 'N3w-secret-pass!' } }); log('pw change wrong current', r.status);
r = await S1.req('POST', '/api/me/password', { body: { currentPassword: pw, newPassword: 'N3w-secret-pass!' } }); log('pw change', r.status);
r = await S2.req('GET', '/api/me'); log('S2 after pw change (expect 401)', r.status);
r = await A.req('GET', '/api/me'); log('A original session after pw change (expect 401)', r.status);
r = await S1.req('GET', '/api/me'); log('S1 current (expect 200)', r.status);
r = await anon.req('POST', '/api/auth/login', { body: { identifier: hA, password: pw } }); log('old password login (expect 401)', r.status);
// logout invalidation
const stolen = S1.cookie;
r = await S1.req('POST', '/api/auth/logout'); log('logout', [r.status, r.setCookie]);
r = await anon.req('GET', '/api/me', { headers: { cookie: stolen } }); log('replay logged-out cookie (expect 401)', r.status);
r = await anon.req('GET', '/api/auth/session', { headers: { cookie: stolen } }); log('session probe w/ stale cookie', r.json);
// logout w/o session, w/ garbage
r = await anon.req('POST', '/api/auth/logout', { headers: { cookie: 'cpd_sid=zzz' } }); log('logout garbage', r.status);

// ---------- delete account completeness (B) ----------
r = await anon.req('POST', `/api/creators/${hB}/supports`, { body: { chais: 1, message: 'to be deleted' } });
const bsid = r.json.support.id; const btok = r.json.claimToken;
await anon.req('POST', `/api/supports/${bsid}/claim`, { body: { claimToken: btok } });
r = await B.req('DELETE', '/api/me', { body: { password: 'wrong' } }); log('delete wrong pw', r.status);
const bCookie = B.cookie;
r = await B.req('DELETE', '/api/me', { body: { password: pw } }); log('delete B', r.status);
r = await anon.req('GET', '/api/me', { headers: { cookie: bCookie } }); log('deleted session replay', r.status);
r = await anon.req('GET', `/api/creators/${hB}`); log('deleted profile', r.status);
r = await anon.req('POST', `/api/supports/${bsid}/claim`, { body: { claimToken: btok } }); log('claim after delete', r.status);
r = await anon.req('POST', `/api/creators/${hB}/supports`, { body: { chais: 1 } }); log('support to deleted', r.status);
r = await anon.req('POST', '/api/auth/login', { body: { identifier: hB, password: pw } }); log('login deleted', r.status);
r = await anon.req('GET', `/api/handles/${hB}/available`); log('handle reusable after delete (squat-release)', r.json);
// weak account cleanup
if (weak.cookie) { r = await weak.req('DELETE', '/api/me', { body: { password: 'password' } }); log('cleanup weak', r.status); }

console.log('\nDONE. handles used:', hA, hB, ' (A remains; delete by hand if desired)');
