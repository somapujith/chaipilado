// API integration tests: real HTTP against createApp on an ephemeral port with an in-memory DB.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from './db.js';
import { createApp } from './index.js';
import { seedDemo } from './seed.js';

const servers = [];

async function boot(config = {}, { seed = false } = {}) {
  const db = openDb(':memory:');
  if (seed) seedDemo(db);
  const app = createApp({
    db,
    config: { autoSeed: false, silent: true, ...config, rateLimit: { general: 100_000, auth: 100_000, support: 100_000, ...config.rateLimit } },
  });
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  servers.push(server);
  return { db, base: `http://127.0.0.1:${server.address().port}`, app };
}

/** Tiny fetch wrapper that keeps a cookie jar (one session). */
function client(base) {
  let cookie = '';
  const c = {
    get cookie() { return cookie; },
    set cookie(v) { cookie = v; },
    async call(method, path, body, headers = {}) {
      const init = { method, headers: { ...headers } };
      if (cookie) init.headers.cookie = cookie;
      if (body !== undefined) {
        init.headers['content-type'] ??= 'application/json';
        init.body = typeof body === 'string' ? body : JSON.stringify(body);
      }
      const res = await fetch(base + path, init);
      for (const sc of res.headers.getSetCookie()) {
        const pair = sc.split(';')[0];
        cookie = /Max-Age=0/i.test(sc) ? '' : pair;
      }
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch { /* not json */ }
      return { status: res.status, headers: res.headers, json, text };
    },
    get: (p, h) => c.call('GET', p, undefined, h),
    post: (p, b, h) => c.call('POST', p, b, h),
    patch: (p, b, h) => c.call('PATCH', p, b, h),
    del: (p, b, h) => c.call('DELETE', p, b, h),
  };
  return c;
}

const PW = 'correct horse 9';
const signup = (c, handle, extra = {}) =>
  c.post('/api/auth/signup', { email: `${handle}@example.com`, password: PW, handle, name: `Name ${handle}`, ...extra });

describe('basics + security headers', () => {
  let ctx; let c;
  beforeAll(async () => { ctx = await boot(); c = client(ctx.base); });

  it('health', async () => {
    const r = await c.get('/api/health');
    expect(r.status).toBe(200);
    expect(r.json.ok).toBe(true);
    expect(typeof r.json.version).toBe('string');
  });

  it('sets security headers and no x-powered-by', async () => {
    const r = await c.get('/api/health');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('x-frame-options')).toBe('DENY');
    expect(r.headers.get('referrer-policy')).toBeTruthy();
    expect(r.headers.get('x-powered-by')).toBeNull();
    const csp = r.headers.get('content-security-policy');
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain('data:');
  });

  it('unknown /api route -> 404 with error shape', async () => {
    const r = await c.get('/api/nope');
    expect(r.status).toBe(404);
    expect(r.json.error.code).toBe('not_found');
    expect(r.text).not.toMatch(/at .*\.js/); // no stack traces
  });

  it('rejects non-JSON bodies, cross-origin writes, bad JSON and oversized bodies', async () => {
    let r = await c.call('POST', '/api/auth/login', 'identifier=a&password=b', { 'content-type': 'application/x-www-form-urlencoded' });
    expect(r.status).toBe(415);
    r = await c.post('/api/auth/login', { identifier: 'a', password: 'b' }, { origin: 'https://evil.example' });
    expect(r.status).toBe(403);
    r = await c.post('/api/auth/login', { identifier: 'a', password: 'b' }, { origin: ctx.base });
    expect(r.status).not.toBe(403);
    r = await c.call('POST', '/api/auth/login', '{nope', {});
    expect(r.status).toBe(400);
    expect(r.json.error.code).toBe('invalid_json');
    r = await c.post('/api/auth/login', { identifier: 'a', password: 'x'.repeat(400_000) });
    expect(r.status).toBe(413);
  });
});

describe('creator journey: signup -> profile -> support -> claim -> confirm -> stats', () => {
  let ctx; let owner; let fan;
  beforeAll(async () => { ctx = await boot(); owner = client(ctx.base); fan = client(ctx.base); });

  let supportId; let claimToken;

  it('signup sets an HttpOnly session cookie and returns Me', async () => {
    const res = await fetch(`${ctx.base}/api/auth/signup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'Asha@Example.com', password: PW, handle: 'Asha_Chai', name: '  Asha   Menon ' }),
    });
    expect(res.status).toBe(201);
    const sc = res.headers.getSetCookie()[0];
    expect(sc).toMatch(/^cpd_sid=/);
    expect(sc).toMatch(/HttpOnly/);
    expect(sc).toMatch(/SameSite=Lax/);
    expect(sc).toMatch(/Path=\//);
    expect(sc).toMatch(/Max-Age=2592000/);
    owner.cookie = sc.split(';')[0];
    const { creator } = await res.json();
    expect(creator.handle).toBe('asha_chai');
    expect(creator.email).toBe('asha@example.com');
    expect(creator.name).toBe('Asha Menon'); // whitespace normalised
    expect(creator.upiId).toBeNull();
    expect(creator.onboarding).toEqual({ completed: false, checklist: { profile: false, upi: false, shared: false, firstSupport: false } });
    expect(creator.avatar.kind).toBe('emoji');
    expect(JSON.stringify(creator)).not.toMatch(/hash/i);
  });

  it('GET /api/me works with cookie', async () => {
    const r = await owner.get('/api/me');
    expect(r.status).toBe(200);
    expect(r.json.creator.handle).toBe('asha_chai');
  });

  it('GET /api/auth/session never 401s: Me when signed in, null when signed out or cookie is garbage', async () => {
    const signedIn = await owner.get('/api/auth/session');
    expect(signedIn.status).toBe(200);
    expect(signedIn.json.creator.handle).toBe('asha_chai');
    const out = await fan.get('/api/auth/session');
    expect(out.status).toBe(200);
    expect(out.json).toEqual({ creator: null });
    const junk = client(ctx.base);
    junk.cookie = 'cpd_sid=not-a-real-token';
    expect((await junk.get('/api/auth/session')).json).toEqual({ creator: null });
  });

  it('a creator without UPI is not listed and cannot receive supports (creator_not_ready)', async () => {
    expect((await fan.get('/api/creators')).json.total).toBe(0);
    const r = await fan.post('/api/creators/asha_chai/supports', { chais: 1 });
    expect(r.status).toBe(409);
    expect(r.json.error.code).toBe('creator_not_ready');
  });

  it('PATCH /api/me updates profile + upi and drives the checklist', async () => {
    const r = await owner.patch('/api/me', {
      tagline: 'Essays & chai',
      about: 'I write about trains.\n\n\n\nAnd tea.',
      upiId: 'asha@okaxis',
      chaiPrice: 40,
      category: 'Writers & Bloggers',
      cover: 'kulhad',
      avatar: { kind: 'emoji', emoji: '✍️', bg: '#FFC72C' },
      links: [{ label: 'Blog', url: 'https://example.com/blog' }, { label: '', url: '' }],
      thankYou: 'Shukriya!',
      markShared: true,
      onboardingCompleted: true,
    });
    expect(r.status).toBe(200);
    const me = r.json.creator;
    expect(me.upiId).toBe('asha@okaxis');
    expect(me.chaiPrice).toBe(40);
    expect(me.about).toBe('I write about trains.\n\nAnd tea.');
    expect(me.links).toEqual([{ label: 'Blog', url: 'https://example.com/blog' }]);
    expect(me.onboarding.completed).toBe(true);
    expect(me.onboarding.checklist).toEqual({ profile: true, upi: true, shared: true, firstSupport: false });
  });

  it('public page hides upiId/email and the creator is listed', async () => {
    const r = await fan.get('/api/creators/ASHA_CHAI');
    expect(r.status).toBe(200);
    expect(r.json.handle).toBe('asha_chai');
    expect(r.text).not.toMatch(/asha@okaxis|asha@example|upiId|email|password/);
    expect(r.json.stats).toEqual({ supporters: 0, chais: 0 });
    const list = await fan.get('/api/creators');
    expect(list.json.total).toBe(1);
    expect(list.text).not.toMatch(/asha@okaxis|asha@example/);
    expect((await fan.get('/api/creators/nobody_here')).status).toBe(404);
  });

  it('creating a support: server-side amount, hashed claim token, UPI link with tr = id', async () => {
    const r = await fan.post('/api/creators/asha_chai/supports', { name: 'Rahul', message: 'Great  work\u0000!', chais: 3, isPrivate: false, amount: 1 });
    expect(r.status).toBe(201);
    supportId = r.json.support.id;
    claimToken = r.json.claimToken;
    expect(r.json.support).toEqual({ id: supportId, chais: 3, amount: 120, status: 'pending' });
    expect(claimToken.length).toBeGreaterThan(20);
    const { upi } = r.json;
    expect(upi.pa).toBe('asha@okaxis');
    expect(upi.pn).toBe('Asha Menon');
    expect(upi.am).toBe(120);
    expect(upi.tr).toBe(supportId);
    expect(upi.tr.length).toBeLessThanOrEqual(35);
    expect(upi.tn).toBe('Chai for Asha Menon');
    expect(upi.uri).toContain('upi://pay?pa=asha%40okaxis');
    expect(upi.uri).toContain('am=120');
    expect(upi.uri).toContain(`tr=${supportId}`);
    expect(upi.links).toHaveProperty('gpay');
    expect(upi.links).toHaveProperty('phonepe');
    expect(upi.links).toHaveProperty('paytm');
    // only a hash is stored
    const row = ctx.db.prepare('SELECT claim_hash, message FROM supports WHERE id = ?').get(supportId);
    expect(row.claim_hash).not.toBe(claimToken);
    expect(row.claim_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.message).toBe('Great work !');
  });

  it('pending supports are not on the public feed', async () => {
    const r = await fan.get('/api/creators/asha_chai/supports');
    expect(r.json).toEqual({ items: [], total: 0 });
  });

  it('claim: wrong token and unknown id look identical; right token moves pending -> claimed (idempotent)', async () => {
    const bad = await fan.post(`/api/supports/${supportId}/claim`, { claimToken: 'nope' });
    const unknown = await fan.post('/api/supports/doesnotexist1/claim', { claimToken: claimToken });
    expect(bad.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect(bad.json).toEqual(unknown.json);
    const ok = await fan.post(`/api/supports/${supportId}/claim`, { claimToken });
    expect(ok.status).toBe(200);
    expect(ok.json).toEqual({ ok: true });
    expect((await fan.post(`/api/supports/${supportId}/claim`, { claimToken })).status).toBe(200);
  });

  it('claimed support shows on the feed (unconfirmed) but is NOT counted in public stats until the creator confirms', async () => {
    const feed = await fan.get('/api/creators/asha_chai/supports');
    expect(feed.json.total).toBe(1);
    expect(feed.json.items[0]).toMatchObject({ id: supportId, name: 'Rahul', message: 'Great work !', chais: 3, amount: 120, confirmed: false });
    // An unverified "I've paid" claim must not inflate public social proof or ranking.
    expect((await fan.get('/api/creators/asha_chai')).json.stats).toEqual({ supporters: 0, chais: 0 });
    const stats = (await owner.get('/api/me/stats')).json;
    expect(stats).toMatchObject({ confirmedAmount: 0, confirmedChais: 0, supporters: 1, awaitingConfirmation: 1, thisMonthAmount: 0 });
  });

  it('owner sees supports and can confirm; fan cannot', async () => {
    expect((await fan.post(`/api/me/supports/${supportId}/confirm`)).status).toBe(401);
    const list = await owner.get('/api/me/supports?status=claimed');
    expect(list.json.total).toBe(1);
    expect(list.json.items[0]).toMatchObject({ id: supportId, status: 'claimed', isPrivate: false, rawName: 'Rahul' });
    const c = await owner.post(`/api/me/supports/${supportId}/confirm`);
    expect(c.status).toBe(200);
    expect(c.json.support.status).toBe('confirmed');
    expect(c.json.support.confirmed).toBe(true);
    // repeating is a no-op, opposite transition is a conflict
    expect((await owner.post(`/api/me/supports/${supportId}/confirm`)).status).toBe(200);
    expect((await owner.post(`/api/me/supports/${supportId}/reject`)).status).toBe(409);
    expect((await owner.post('/api/me/supports/nope123456/confirm')).status).toBe(404);
  });

  it('feed flips confirmed=true and stats update (zero-filled last30)', async () => {
    const feed = await fan.get('/api/creators/asha_chai/supports');
    expect(feed.json.items[0].confirmed).toBe(true);
    const s = (await owner.get('/api/me/stats')).json;
    expect(s).toMatchObject({ confirmedAmount: 120, confirmedChais: 3, supporters: 1, awaitingConfirmation: 0, thisMonthAmount: 120 });
    expect(s.last30).toHaveLength(30);
    expect(s.last30.at(-1)).toEqual({ date: new Date().toISOString().slice(0, 10), amount: 120 });
    expect(s.last30.slice(0, 29).every((d) => d.amount === 0 && /^\d{4}-\d{2}-\d{2}$/.test(d.date))).toBe(true);
    expect((await owner.get('/api/me')).json.creator.onboarding.checklist.firstSupport).toBe(true);
  });

  it('reject flow + private/anonymous masking on the public feed', async () => {
    const mk = async (body) => {
      const r = await fan.post('/api/creators/asha_chai/supports', body);
      await fan.post(`/api/supports/${r.json.support.id}/claim`, { claimToken: r.json.claimToken });
      return r.json.support.id;
    };
    const anon = await mk({ message: 'secret note', chais: 1, isPrivate: true });
    const spam = await mk({ name: 'Spammer', chais: 1 });
    expect((await owner.post(`/api/me/supports/${spam}/reject`)).json.support.status).toBe('rejected');
    const feed = (await fan.get('/api/creators/asha_chai/supports')).json;
    expect(feed.items.find((i) => i.id === spam)).toBeUndefined();
    const a = feed.items.find((i) => i.id === anon);
    expect(a).toMatchObject({ name: 'Someone', message: null });
    // owner still sees the private message and raw (empty) name
    const mine = (await owner.get('/api/me/supports')).json.items.find((i) => i.id === anon);
    expect(mine).toMatchObject({ message: 'secret note', isPrivate: true, rawName: '' });
    // rejected supports cannot be claimed again
    const r = await fan.post('/api/creators/asha_chai/supports', { chais: 1 });
    await fan.post(`/api/supports/${r.json.support.id}/claim`, { claimToken: r.json.claimToken });
    await owner.post(`/api/me/supports/${r.json.support.id}/reject`);
    expect((await fan.post(`/api/supports/${r.json.support.id}/claim`, { claimToken: r.json.claimToken })).status).toBe(409);
  });

  it('logout clears the session', async () => {
    const r = await owner.post('/api/auth/logout');
    expect(r.status).toBe(204);
    expect((await owner.get('/api/me')).status).toBe(401);
  });
});

describe('validation', () => {
  let ctx; let c;
  beforeAll(async () => { ctx = await boot(); c = client(ctx.base); });

  it('signup: invalid fields -> 422 with fields', async () => {
    const r = await c.post('/api/auth/signup', { email: 'not-an-email', password: 'short', handle: 'AB', name: '' });
    expect(r.status).toBe(422);
    expect(r.json.error.code).toBe('validation_failed');
    expect(Object.keys(r.json.error.fields).sort()).toEqual(['email', 'handle', 'name', 'password']);
  });

  it('signup: reserved and malformed handles', async () => {
    for (const handle of ['admin', 'explore', '9lives', 'has-dash', 'x'.repeat(25)]) {
      const r = await signup(c, handle);
      expect(r.status, handle).toBe(422);
      expect(r.json.error.fields.handle).toBeTruthy();
    }
  });

  it('signup: body must be a JSON object', async () => {
    expect((await c.post('/api/auth/signup', [1, 2])).status).toBe(422);
  });

  describe('PATCH /api/me', () => {
    beforeAll(async () => { await signup(c, 'valid_vik'); });
    const bad = async (patch, field) => {
      const r = await c.patch('/api/me', patch);
      expect(r.status, JSON.stringify(patch)).toBe(422);
      expect(r.json.error.fields[field]).toBeTruthy();
    };
    it('rejects bad values', async () => {
      await bad({ upiId: 'no-at-sign' }, 'upiId');
      await bad({ chaiPrice: 5 }, 'chaiPrice');
      await bad({ chaiPrice: 501 }, 'chaiPrice');
      await bad({ chaiPrice: 30.5 }, 'chaiPrice');
      await bad({ cover: 'neon' }, 'cover');
      await bad({ category: 'Crypto' }, 'category');
      await bad({ name: '' }, 'name');
      await bad({ name: 'x'.repeat(61) }, 'name');
      await bad({ tagline: 'x'.repeat(91) }, 'tagline');
      await bad({ about: 'x'.repeat(2001) }, 'about');
      await bad({ thankYou: 'x'.repeat(281) }, 'thankYou');
      await bad({ links: [{ label: 'x', url: 'javascript:alert(1)' }] }, 'links');
      await bad({ links: [{ label: 'x', url: 'ftp://example.com' }] }, 'links');
      await bad({ links: Array.from({ length: 7 }, (_, i) => ({ label: `l${i}`, url: 'https://example.com' })) }, 'links');
      await bad({ avatar: { kind: 'image', dataUrl: 'data:text/html;base64,PHNjcmlwdD4=' } }, 'avatar');
      await bad({ avatar: { kind: 'image', dataUrl: `data:image/png;base64,${'A'.repeat(200_001)}` } }, 'avatar');
      await bad({ avatar: { kind: 'emoji', emoji: 'abc', bg: '#FFC72C' } }, 'avatar');
    });
    it('accepts an image avatar and trims/lowercases nothing unexpected', async () => {
      const dataUrl = 'data:image/png;base64,iVBORw0KGgo=';
      const r = await c.patch('/api/me', { avatar: { kind: 'image', dataUrl }, upiId: '  vik@ybl ' });
      expect(r.status).toBe(200);
      expect(r.json.creator.avatar).toEqual({ kind: 'image', dataUrl });
      expect(r.json.creator.upiId).toBe('vik@ybl');
    });
    it('empty patch is a no-op; clearing upiId works', async () => {
      expect((await c.patch('/api/me', {})).status).toBe(200);
      expect((await c.patch('/api/me', { upiId: '' })).json.creator.upiId).toBeNull();
    });
  });

  describe('support creation', () => {
    beforeAll(async () => {
      const o = client(ctx.base);
      await signup(o, 'valid_owner');
      await o.patch('/api/me', { upiId: 'owner@okaxis' });
    });
    it('rejects bad chais / lengths / types', async () => {
      for (const body of [{ chais: 0 }, { chais: 101 }, { chais: 1.5 }, { chais: 'x' }, {}, { chais: 1, message: 'x'.repeat(281) },
        { chais: 1, name: 'x'.repeat(41) }, { chais: 1, isPrivate: 'yes' }]) {
        const r = await c.post('/api/creators/valid_owner/supports', body);
        expect(r.status, JSON.stringify(body)).toBe(422);
        expect(r.json.error.fields).toBeTruthy();
      }
    });
    it('unknown creator -> 404', async () => {
      expect((await c.post('/api/creators/ghost_user/supports', { chais: 1 })).status).toBe(404);
    });
    it('chais=100 at max price still produces a valid link', async () => {
      const o = client(ctx.base);
      await signup(o, 'rich_owner');
      await o.patch('/api/me', { upiId: 'rich@okaxis', chaiPrice: 500 });
      const r = await c.post('/api/creators/rich_owner/supports', { chais: 100 });
      expect(r.status).toBe(201);
      expect(r.json.support.amount).toBe(50_000);
    });
  });
});

describe('accounts: duplicates, login, password, delete', () => {
  let ctx; let c;
  beforeAll(async () => { ctx = await boot(); c = client(ctx.base); });

  it('duplicate handle (case-insensitive) and email -> 409 with fields', async () => {
    expect((await signup(client(ctx.base), 'dupe_one')).status).toBe(201);
    let r = await c.post('/api/auth/signup', { email: 'other@example.com', password: PW, handle: 'DUPE_ONE', name: 'X' });
    expect(r.status).toBe(409);
    expect(r.json.error.fields.handle).toBeTruthy();
    r = await c.post('/api/auth/signup', { email: 'DUPE_ONE@example.com', password: PW, handle: 'dupe_two', name: 'X' });
    expect(r.status).toBe(409);
    expect(r.json.error.fields.email).toBeTruthy();
    expect(r.json.error.fields.handle).toBeUndefined();
  });

  it('login by email or handle; failures are identical for unknown user and wrong password', async () => {
    const a = client(ctx.base);
    expect((await a.post('/api/auth/login', { identifier: 'dupe_one@example.com', password: PW })).status).toBe(200);
    expect((await a.get('/api/me')).json.creator.handle).toBe('dupe_one');
    const b = client(ctx.base);
    expect((await b.post('/api/auth/login', { identifier: 'DUPE_ONE', password: PW })).status).toBe(200);

    const wrong = await c.post('/api/auth/login', { identifier: 'dupe_one', password: 'wrong-password' });
    const unknown = await c.post('/api/auth/login', { identifier: 'nobody_at_all', password: 'wrong-password' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.json).toEqual(unknown.json);
    expect(wrong.json.error.code).toBe('invalid_credentials');
    expect(wrong.headers.get('set-cookie')).toBeNull();
  });

  it('password change verifies current password and rotates other sessions', async () => {
    const a = client(ctx.base);
    const b = client(ctx.base);
    await signup(a, 'pw_person');
    await b.post('/api/auth/login', { identifier: 'pw_person', password: PW });
    let r = await a.post('/api/me/password', { currentPassword: 'wrong', newPassword: 'brand new pass' });
    expect(r.status).toBe(422);
    expect(r.json.error.fields.currentPassword).toBeTruthy();
    r = await a.post('/api/me/password', { currentPassword: PW, newPassword: 'short' });
    expect(r.status).toBe(422);
    r = await a.post('/api/me/password', { currentPassword: PW, newPassword: 'brand new pass' });
    expect(r.json).toEqual({ ok: true });
    expect((await a.get('/api/me')).status).toBe(200); // current session kept
    expect((await b.get('/api/me')).status).toBe(401); // other session revoked
    expect((await client(ctx.base).post('/api/auth/login', { identifier: 'pw_person', password: PW })).status).toBe(401);
    expect((await client(ctx.base).post('/api/auth/login', { identifier: 'pw_person', password: 'brand new pass' })).status).toBe(200);
  });

  it('DELETE /api/me needs the password and removes creator, supports and sessions', async () => {
    const o = client(ctx.base);
    await signup(o, 'bye_bye');
    await o.patch('/api/me', { upiId: 'bye@okaxis' });
    const s = await o.post('/api/creators/bye_bye/supports', { chais: 2 });
    expect(s.status).toBe(201);
    expect((await o.del('/api/me', { password: 'nope' })).status).toBe(422);
    expect((await o.get('/api/me')).status).toBe(200);
    const del = await o.del('/api/me', { password: PW });
    expect(del.status).toBe(204);
    expect((await o.get('/api/me')).status).toBe(401);
    expect((await o.get('/api/creators/bye_bye')).status).toBe(404);
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM supports WHERE id = ?').get(s.json.support.id).n).toBe(0);
    expect(ctx.db.prepare('SELECT COUNT(*) n FROM sessions s LEFT JOIN creators c ON c.id = s.creator_id WHERE c.id IS NULL').get().n).toBe(0);
    expect((await o.post('/api/auth/login', { identifier: 'bye_bye', password: PW })).status).toBe(401);
  });

  it('handle availability', async () => {
    const g = async (h) => (await c.get(`/api/handles/${h}/available`)).json;
    expect(await g('dupe_one')).toEqual({ available: false, reason: 'taken' });
    expect(await g('DUPE_ONE')).toEqual({ available: false, reason: 'taken' });
    expect(await g('admin')).toEqual({ available: false, reason: 'reserved' });
    expect(await g('a')).toEqual({ available: false, reason: 'invalid' });
    expect(await g('bad-handle')).toEqual({ available: false, reason: 'invalid' });
    expect(await g('fresh_handle')).toEqual({ available: true });
  });
});

describe('auth required', () => {
  let c;
  beforeAll(async () => { c = client((await boot()).base); });
  it.each([
    ['GET', '/api/me'], ['PATCH', '/api/me'], ['GET', '/api/me/supports'], ['GET', '/api/me/stats'],
    ['POST', '/api/me/supports/abc123/confirm'], ['POST', '/api/me/supports/abc123/reject'],
    ['POST', '/api/me/password'], ['DELETE', '/api/me'],
  ])('%s %s -> 401', async (method, path) => {
    const r = await c.call(method, path, method === 'GET' ? undefined : {});
    expect(r.status).toBe(401);
    expect(r.json.error.code).toBe('unauthorized');
  });
  it('garbage cookie -> 401', async () => {
    c.cookie = 'cpd_sid=garbage';
    expect((await c.get('/api/me')).status).toBe(401);
  });
});

describe('rate limiting', () => {
  it('auth: 429 with error shape and Retry-After after the limit', async () => {
    const { base } = await boot({ rateLimit: { auth: 3 } });
    const c = client(base);
    const statuses = [];
    let last;
    for (let i = 0; i < 5; i++) {
      last = await c.post('/api/auth/login', { identifier: 'x_user', password: 'whatever1' });
      statuses.push(last.status);
    }
    expect(statuses).toEqual([401, 401, 401, 429, 429]);
    expect(last.json.error.code).toBe('rate_limited');
    expect(Number(last.headers.get('retry-after'))).toBeGreaterThan(0);
    expect((await c.get('/api/health')).status).toBe(200); // other buckets unaffected
  });

  it('support creation and general limits', async () => {
    const { base } = await boot({ rateLimit: { support: 2, general: 6 } });
    const c = client(base);
    const r = [];
    for (let i = 0; i < 3; i++) r.push((await c.post('/api/creators/nobody/supports', { chais: 1 })).status);
    expect(r).toEqual([404, 404, 429]);
    let last;
    for (let i = 0; i < 5; i++) last = await c.get('/api/health');
    expect(last.status).toBe(429);
  });
});

describe('demo creators, listing and filters (seeded)', () => {
  let ctx; let c;
  beforeAll(async () => { ctx = await boot({}, { seed: true }); c = client(ctx.base); });

  it('seed data: 14 demo creators, no UPI/email/password, supports within 60 days', () => {
    const { db } = ctx;
    expect(db.prepare('SELECT COUNT(*) n FROM creators WHERE is_demo = 1').get().n).toBe(14);
    expect(db.prepare("SELECT COUNT(*) n FROM creators WHERE upi_id IS NOT NULL OR email IS NOT NULL OR password_hash IS NOT NULL").get().n).toBe(0);
    expect(db.prepare('SELECT COUNT(*) n FROM creators WHERE featured = 1').get().n).toBeGreaterThanOrEqual(6);
    const per = db.prepare('SELECT creator_id, COUNT(*) n FROM supports GROUP BY creator_id').all();
    expect(per.every((p) => p.n >= 5 && p.n <= 25)).toBe(true);
    const oldest = db.prepare('SELECT MIN(created_at) m FROM supports').get().m;
    expect(Date.now() - Date.parse(oldest)).toBeLessThan(61 * 86_400_000);
    expect(seedDemo(db)).toEqual({ creators: 0, supports: 0 }); // idempotent
  });

  it('createApp auto-seeds an empty DB when autoSeed is on', async () => {
    const db = openDb(':memory:');
    createApp({ db, config: { autoSeed: true, silent: true } }).locals.close();
    expect(db.prepare('SELECT COUNT(*) n FROM creators').get().n).toBe(14);
    const db2 = openDb(':memory:');
    createApp({ db: db2, config: { autoSeed: false, silent: true } }).locals.close();
    expect(db2.prepare('SELECT COUNT(*) n FROM creators').get().n).toBe(0);
  });

  it('list: pagination, total, shape', async () => {
    const r = (await c.get('/api/creators?limit=5&offset=0')).json;
    expect(r.total).toBe(14);
    expect(r.items).toHaveLength(5);
    const first = r.items[0];
    expect(Object.keys(first).sort()).toEqual(['about', 'avatar', 'category', 'chaiPrice', 'cover', 'createdAt', 'featured', 'handle', 'isDemo', 'links', 'name', 'stats', 'tagline', 'thankYou']);
    expect(first.isDemo).toBe(true);
    const page2 = (await c.get('/api/creators?limit=5&offset=5')).json;
    expect(page2.items[0].handle).not.toBe(first.handle);
    expect((await c.get('/api/creators?limit=9999')).json.items.length).toBe(14); // clamped to 48
    expect((await c.get('/api/creators?limit=1')).json.items).toHaveLength(1);
  });

  it('list: featured sort puts featured first; featured endpoint', async () => {
    const items = (await c.get('/api/creators?sort=featured&limit=48')).json.items;
    const flags = items.map((i) => i.featured);
    expect(flags.indexOf(false)).toBeGreaterThan(-1);
    expect(flags.slice(flags.indexOf(false)).every((f) => f === false)).toBe(true);
    const f = (await c.get('/api/creators/featured')).json.items;
    expect(f.length).toBeGreaterThanOrEqual(6);
    expect(f.length).toBeLessThanOrEqual(8);
    expect(f.every((i) => i.featured)).toBe(true);
  });

  it('list: category, query (name/handle/tagline), LIKE wildcards are escaped', async () => {
    const cat = (await c.get(`/api/creators?category=${encodeURIComponent('Musicians')}`)).json;
    expect(cat.total).toBe(2);
    expect(cat.items.every((i) => i.category === 'Musicians')).toBe(true);
    expect((await c.get('/api/creators?query=asha')).json.items.map((i) => i.handle)).toEqual(['asha_writes']);
    expect((await c.get('/api/creators?query=zzqxjnomatch')).json.total).toBe(0);
    expect((await c.get('/api/creators?query=kolkata')).json.items.map((i) => i.handle)).toEqual(['bengal_bites']);
    // topic search also looks at category and about, not just name/handle/tagline
    expect((await c.get('/api/creators?query=podcasters')).json.items.map((i) => i.handle)).toContain('podcast_priya');
    // "%" is a literal, not a wildcard: it may match creators whose text really contains "%", but never everyone
    expect((await c.get('/api/creators?query=%25')).json.total).toBeLessThan(14);
    expect((await c.get('/api/creators?query=_')).json.total).toBe(14); // handles contain "_" literally
    expect((await c.get('/api/creators?query=zzzz&category=Musicians')).json.total).toBe(0);
  });

  it('list: sort=top orders by claimed+confirmed chais; new orders by createdAt desc', async () => {
    const top = (await c.get('/api/creators?sort=top&limit=48')).json.items;
    const chais = top.map((i) => i.stats.chais);
    expect(chais).toEqual([...chais].sort((a, b) => b - a));
    const fresh = (await c.get('/api/creators?sort=new&limit=48')).json.items;
    const dates = fresh.map((i) => i.createdAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('demo creator: support returns upi:null, demo:true and persists NOTHING (no unmoderatable graffiti wall)', async () => {
    const before = (await c.get('/api/creators/asha_writes')).json.stats;
    const feedBefore = (await c.get('/api/creators/asha_writes/supports?limit=1')).json;
    const rowsBefore = ctx.db.prepare('SELECT COUNT(*) AS n FROM supports').get().n;
    const r = await c.post('/api/creators/asha_writes/supports', { name: 'Tester', message: 'hi', chais: 2 });
    expect(r.status).toBe(201);
    expect(r.json.upi).toBeNull();
    expect(r.json.demo).toBe(true);
    expect(r.json.support).toMatchObject({ chais: 2, amount: 60, status: 'claimed' });
    expect(ctx.db.prepare('SELECT COUNT(*) AS n FROM supports').get().n).toBe(rowsBefore);
    expect((await c.get('/api/creators/asha_writes')).json.stats).toEqual(before);
    expect((await c.get('/api/creators/asha_writes/supports?limit=1')).json).toEqual(feedBefore);
    // the claim step is a harmless 404 for a demo support (nothing to claim)
    expect((await c.post(`/api/supports/${r.json.support.id}/claim`, { claimToken: r.json.claimToken })).status).toBe(404);
  });

  it('hardening: per-creator open-support cap, avatar magic bytes, credentialed links, common passwords', async () => {
    const o = client(ctx.base);
    const su = await o.post('/api/auth/signup', { email: 'cap@example.com', password: 'chai-cap-2026', handle: 'cap_owner', name: 'Cap Owner' });
    expect(su.status).toBe(201);
    await o.patch('/api/me', { upiId: 'cap.owner@okaxis' });

    // cap: 200 open (pending/claimed) rows => 429 too_many_pending
    const id = ctx.db.prepare('SELECT id FROM creators WHERE handle = ?').get('cap_owner').id;
    const ins = ctx.db.prepare(`INSERT INTO supports (id, creator_id, chais, amount, status, is_private, claim_hash, created_at) VALUES (?, ?, 1, 30, 'claimed', 0, 'x', ?)`);
    for (let i = 0; i < 200; i++) ins.run(`capfill${String(i).padStart(5, '0')}`, id, new Date().toISOString());
    const blocked = await c.post('/api/creators/cap_owner/supports', { chais: 1 });
    expect(blocked.status).toBe(429);
    expect(blocked.json.error.code).toBe('too_many_pending');

    // a fake "png" whose bytes are not an image is rejected; a real PNG header is accepted
    const fake = 'data:image/png;base64,' + Buffer.from('<svg onload=alert(1)>').toString('base64');
    const bad = await o.patch('/api/me', { avatar: { kind: 'image', dataUrl: fake } });
    expect(bad.status).toBe(422);
    expect(bad.json.error.fields.avatar).toMatch(/real PNG/);
    const realPng = 'data:image/png;base64,' + Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).toString('base64');
    expect((await o.patch('/api/me', { avatar: { kind: 'image', dataUrl: realPng } })).status).toBe(200);

    // lookalike links with embedded credentials are rejected
    const link = await o.patch('/api/me', { links: [{ label: 'PayPal', url: 'https://paypal.com@evil.example/' }] });
    expect(link.status).toBe(422);
    expect(link.json.error.fields.links).toMatch(/username or password/);

    // very common passwords are refused at signup
    const weak = await client(ctx.base).post('/api/auth/signup', { email: 'weak@example.com', password: 'password1', handle: 'weak_one', name: 'Weak' });
    expect(weak.status).toBe(422);
    expect(weak.json.error.fields.password).toMatch(/too common/);
  });

  it('public feed: only claimed+confirmed, newest first, anonymous -> Someone, private -> null message', async () => {
    const { db } = ctx;
    const feed = (await c.get('/api/creators/devraj_codes/supports?limit=50')).json;
    const row = db.prepare("SELECT COUNT(*) n FROM supports s JOIN creators c ON c.id = s.creator_id WHERE c.handle = 'devraj_codes' AND s.status IN ('claimed','confirmed')").get();
    expect(feed.total).toBe(row.n);
    const times = feed.items.map((i) => i.createdAt);
    expect(times).toEqual([...times].sort().reverse());
    expect(feed.items.every((i) => typeof i.name === 'string' && i.name.length > 0)).toBe(true);
    expect(feed.items.some((i) => i.name === 'Someone')).toBe(true);
    const privateIds = db.prepare("SELECT s.id FROM supports s WHERE s.is_private = 1").all().map((r) => r.id);
    const allPublic = [];
    for (const h of ['asha_writes', 'kavya_art', 'raga_rohan', 'tinku_tech']) {
      allPublic.push(...(await c.get(`/api/creators/${h}/supports?limit=50`)).json.items);
    }
    for (const i of allPublic) if (privateIds.includes(i.id)) expect(i.message).toBeNull();
    expect(Object.keys(feed.items[0]).sort()).toEqual(['amount', 'chais', 'confirmed', 'createdAt', 'id', 'message', 'name']);
  });

  it('demo creators cannot log in', async () => {
    const r = await c.post('/api/auth/login', { identifier: 'asha_writes', password: 'anything-1' });
    expect(r.status).toBe(401);
    expect(r.json.error.code).toBe('invalid_credentials');
  });

  it('real creators only appear in listings once a UPI id is set', async () => {
    const o = client(ctx.base);
    await signup(o, 'real_one');
    expect((await c.get('/api/creators?query=real_one')).json.total).toBe(0);
    await o.patch('/api/me', { upiId: 'real@okaxis' });
    const l = (await c.get('/api/creators?query=real_one')).json;
    expect(l.total).toBe(1);
    expect(l.items[0].isDemo).toBe(false);
  });
});

describe('static serving + SPA fallback', () => {
  it('serves dist, falls back to index.html, caches hashed assets, keeps /api 404 as JSON', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'cpd-dist-'));
    try {
      mkdirSync(join(dir, 'assets'));
      writeFileSync(join(dir, 'index.html'), '<!doctype html><title>spa</title>');
      writeFileSync(join(dir, 'assets', 'app-abc123.js'), 'console.log(1)');
      const { base } = await boot({ serveStatic: true, distDir: dir });
      const c = client(base);
      let r = await c.get('/some/client/route');
      expect(r.status).toBe(200);
      expect(r.text).toContain('<title>spa</title>');
      r = await c.get('/assets/app-abc123.js');
      expect(r.headers.get('cache-control')).toContain('immutable');
      expect((await c.get('/assets/missing.js')).status).toBe(404);
      r = await c.get('/api/unknown');
      expect(r.status).toBe(404);
      expect(r.json.error.code).toBe('not_found');
      expect((await c.get('/api/health')).json.ok).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('cleanup', () => {
  afterAll(() => { servers.forEach((s) => s.close()); });
  it('closes test servers', () => { expect(servers.length).toBeGreaterThan(0); });
});
