// Cookie sessions: random 32-byte token, only its sha256 is stored.
import { randomToken, sha256 } from './crypto.js';
import { COOKIE_NAME, SESSION_MS, clearedCookie, parseCookies, sessionCookie } from './security.js';
import { unauthorized } from './errors.js';
import { findById } from './creators.js';

export function createSession(db, creatorId) {
  const token = randomToken(32);
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now()); // opportunistic cleanup
  db.prepare('INSERT INTO sessions (token_hash, creator_id, expires_at) VALUES (?, ?, ?)')
    .run(sha256(token), creatorId, Date.now() + SESSION_MS);
  return token;
}

export const destroySession = (db, token) => db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));

export const destroyOtherSessions = (db, creatorId, keepToken) =>
  db.prepare('DELETE FROM sessions WHERE creator_id = ? AND token_hash <> ?').run(creatorId, sha256(keepToken));

export function creatorForToken(db, token) {
  if (!token) return null;
  const s = db.prepare('SELECT creator_id, expires_at FROM sessions WHERE token_hash = ?').get(sha256(token));
  if (!s) return null;
  if (s.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
    return null;
  }
  return findById(db, s.creator_id);
}

export const readToken = (req) => parseCookies(req.headers.cookie)[COOKIE_NAME] || '';

export function setSessionCookie(res, token, secure) {
  res.append('Set-Cookie', sessionCookie(token, { secure }));
}
export function clearSessionCookie(res, secure) {
  res.append('Set-Cookie', clearedCookie({ secure }));
}

/** Middleware factory: attaches req.creator (row) + req.sessionToken, or 401. */
export function requireAuth(db) {
  return (req, _res, next) => {
    const token = readToken(req);
    const creator = creatorForToken(db, token);
    if (!creator) return next(unauthorized());
    req.creator = creator;
    req.sessionToken = token;
    next();
  };
}
