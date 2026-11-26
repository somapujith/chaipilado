import { Router } from 'express';
import { DEFAULT_CHAI_PRICE } from '../../src/lib/constants.js';
import { burnPasswordCheck, hashPassword, verifyPassword } from '../lib/crypto.js';
import { HttpError } from '../lib/errors.js';
import { emailExists, findByEmail, findByHandle, findById, handleExists, meShape } from '../lib/creators.js';
import { clearSessionCookie, createSession, creatorForToken, destroySession, readToken, setSessionCookie } from '../lib/sessions.js';
import { HANDLE_MESSAGES, parseLogin, parseSignup } from '../lib/validate.js';

export function createAuthRouter({ db, config, limiters }) {
  const r = Router();

  // Session probe used on every page load: 200 {creator: Me | null}, never 401 (keeps signed-out consoles clean).
  // Registered BEFORE the strict auth rate limiter, which is meant for credential endpoints.
  r.get('/session', (req, res) => {
    const row = creatorForToken(db, readToken(req));
    res.json({ creator: row ? meShape(row) : null });
  });

  r.use(limiters.auth);

  r.post('/signup', async (req, res) => {
    const input = parseSignup(req.body);

    const conflicts = {};
    if (handleExists(db, input.handle)) conflicts.handle = HANDLE_MESSAGES.taken;
    if (emailExists(db, input.email)) conflicts.email = 'An account with this email already exists.';
    const conflict = () => new HttpError(409, 'conflict', 'Some details are already in use.', conflicts);
    if (Object.keys(conflicts).length) throw conflict();

    const passwordHash = await hashPassword(input.password);
    let id;
    try {
      id = db
        .prepare(
          `INSERT INTO creators (handle, email, password_hash, name, chai_price, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(input.handle, input.email, passwordHash, input.name, DEFAULT_CHAI_PRICE, new Date().toISOString())
        .lastInsertRowid;
    } catch (e) { // lost a race against a concurrent signup
      if (/UNIQUE/i.test(e.message)) {
        if (/email/i.test(e.message)) conflicts.email = 'An account with this email already exists.';
        else conflicts.handle = HANDLE_MESSAGES.taken;
        throw conflict();
      }
      throw e;
    }

    setSessionCookie(res, createSession(db, Number(id)), config.secureCookies);
    res.status(201).json({ creator: meShape(findById(db, Number(id))) });
  });

  r.post('/login', async (req, res) => {
    const { identifier, password } = parseLogin(req.body);
    const row = identifier.includes('@') ? findByEmail(db, identifier) : findByHandle(db, identifier);

    // Demo creators have no password_hash and can never log in; they take the same dummy-hash path as unknown users.
    const ok = row?.password_hash ? await verifyPassword(password, row.password_hash) : (await burnPasswordCheck(password), false);
    if (!ok) throw new HttpError(401, 'invalid_credentials', 'Incorrect email/handle or password.');

    setSessionCookie(res, createSession(db, row.id), config.secureCookies);
    res.json({ creator: meShape(row) });
  });

  r.post('/logout', (req, res) => {
    const token = readToken(req);
    if (token) destroySession(db, token);
    clearSessionCookie(res, config.secureCookies);
    res.status(204).end();
  });

  return r;
}
