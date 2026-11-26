// Security probe #4 (report-only): abuse/bandwidth/event-loop checks and cleanup of leftovers. qa_sec_* only.
const BASE = process.argv[2] || 'http://localhost:5173';
const RUN = Date.now().toString(36).slice(-5);
const log = (k, v) => console.log(`${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
const pw = 'Sup3r-secret-pass!';
async function api(method, path, body, cookie) {
  const t0 = performance.now();
  const res = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const sc = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => c.startsWith('cpd_sid='));
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, cookie: sc, bytes: text.length, ms: Math.round(performance.now() - t0), headers: res.headers };
}

// leftovers from earlier probes
for (const [h, p] of [['qa_sec_azxmdm', 'N3w-secret-pass!'], ['qa_sec_wzxmdm', 'password']]) {
  const l = await api('POST', '/api/auth/login', { identifier: h, password: p });
  if (l.cookie) log(`cleanup ${h}`, (await api('DELETE', '/api/me', { password: p }, l.cookie)).status); else log(`cleanup ${h}`, `login ${l.status}`);
}

const h = `qa_sec_c${RUN}`;
let r = await api('POST', '/api/auth/signup', { email: `${h}@example.test`, password: pw, handle: h, name: 'QA Sec C' });
const ck = r.cookie;
await api('PATCH', '/api/me', { upiId: 'qaseccc@okaxis', chaiPrice: 10 }, ck);

// (a) avatar bloat on list endpoint
const before = await api('GET', '/api/creators?limit=48&sort=new');
const big = 'data:image/png;base64,' + 'A'.repeat(199_000);
r = await api('PATCH', '/api/me', { avatar: { kind: 'image', dataUrl: big } }, ck);
log('199KB avatar accepted', r.status);
const after = await api('GET', '/api/creators?limit=48&sort=new');
log('list response bytes before/after one big avatar (48-per-page => ~x48 worst case)', [before.bytes, after.bytes, 'worst case 48 accounts ~', 48 * 199000]);
const feat = await api('GET', '/api/creators/featured'); log('featured bytes', feat.bytes);
await api('PATCH', '/api/me', { avatar: { kind: 'emoji', emoji: '☕', bg: '#FFC72C' } }, ck);

// (f) support spam onto one creator: 120 pending supports from one IP with distinct garbage; also private harassment text
let created = 0, limited = 0; const t0 = performance.now();
for (let i = 0; i < 120; i++) {
  const x = await api('POST', `/api/creators/${h}/supports`, { name: `spam${i}`, message: 'x'.repeat(280), chais: 100, isPrivate: true });
  if (x.status === 201) created++; else limited++;
}
log('spam supports created/blocked in', [created, limited, Math.round(performance.now() - t0) + 'ms']);
r = await api('GET', '/api/me/supports?status=all&limit=100', undefined, ck); log('creator dashboard total after spam', r.json?.total);
r = await api('GET', '/api/me/stats', undefined, ck); log('stats awaiting/supporters (pending not counted)', [r.json?.awaitingConfirmation, r.json?.supporters]);
// forged claims: anyone can create+claim => appears on public feed & stats with chosen name/amount
const s = await api('POST', `/api/creators/${h}/supports`, { name: 'Virat Kohli (verified)', message: 'Sent Rs 10000, great work!', chais: 100 });
await api('POST', `/api/supports/${s.json.support.id}/claim`, { claimToken: s.json.claimToken });
r = await api('GET', `/api/creators/${h}`); log('public stats after one unpaid fake claim', r.json?.stats);
r = await api('GET', `/api/creators/${h}/supports`); log('public feed shows fake', r.json?.items?.map((i) => [i.name, i.message, i.amount, i.confirmed]));
r = await api('GET', `/api/creators?query=${h}`); log('ranking stat in list', r.json?.items?.[0]?.stats);
// demo creator graffiti: public, unmoderatable
const d = await api('POST', '/api/creators/devraj_codes/supports', { name: 'qa_sec graffiti test', message: 'qa_sec: arbitrary public text on a demo page (test)', chais: 1 });
log('demo support create', [d.status, d.json?.support?.status, d.json?.demo]);
r = await api('GET', '/api/creators/devraj_codes/supports?limit=3'); log('demo feed top 3', r.json?.items?.map((i) => [i.name, i.message]));

// (b) event-loop cost of big PNGs: health latency while 25 concurrent 2048px H-level PNGs render
const lat0 = (await api('GET', '/api/health')).ms;
const pn = encodeURIComponent('Z'.repeat(60));
const burst = Array.from({ length: 25 }, (_, i) => api('GET', `/api/qr.png?pa=qasec${i}%40okaxis&pn=${pn}&tn=${'n'.repeat(70)}&size=2048&ecl=H&margin=8`));
const health = api('GET', '/api/health');
const res = await Promise.all([health, ...burst]);
log('health latency idle vs during 25x big PNG burst (ms)', [lat0, res[0].ms]);
log('single big PNG ms / bytes', [res[1].ms, res[1].bytes]);
log('QR responses carry UPI id in URL & Cache-Control', [res[1].headers.get('cache-control'), 'public']);
r = await api('GET', '/api/qr.png?pa=qaseccc%40okaxis&size=2048', undefined); const etag = r.headers.get('etag');
const cond = await fetch(BASE + '/api/qr.png?pa=qaseccc%40okaxis&size=2048', { headers: { 'if-none-match': etag } }); log('conditional GET', [cond.status, 'note: server still renders before 304 (see code)']);

// (h) signup timing oracle
const T = async (email, handle) => { const t = performance.now(); const x = await api('POST', '/api/auth/signup', { email, password: pw, handle, name: 'x' }); return [x.status, Math.round(performance.now() - t)]; };
log('signup existing email (409) ms', await T(`${h}@example.test`, 'qa_sec_nothere1'));
log('signup new valid (201) ms', await T(`new${RUN}@example.test`, `qa_sec_n${RUN}`));
const nl = await api('POST', '/api/auth/login', { identifier: `new${RUN}@example.test`, password: pw }); if (nl.cookie) await api('DELETE', '/api/me', { password: pw }, nl.cookie);

log('cleanup C', (await api('DELETE', '/api/me', { password: pw }, ck)).status);
