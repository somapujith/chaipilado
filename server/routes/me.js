import { Router } from 'express';
import { SUPPORT_STATUS as S } from '../../src/lib/constants.js';
import { tx } from '../db.js';
import { hashPassword, verifyPassword } from '../lib/crypto.js';
import { HttpError, notFound, validationError } from '../lib/errors.js';
import { findById, meShape } from '../lib/creators.js';
import { clearSessionCookie, destroyOtherSessions, requireAuth } from '../lib/sessions.js';
import { SUPPORT_ID_RE, creatorStats, listMySupports, mySupportShape } from '../lib/supports.js';
import { parsePaginationInt, parsePasswordChange, parseProfilePatch } from '../lib/validate.js';

export function createMeRouter({ db, config, limiters }) {
  const r = Router();
  r.use(requireAuth(db));

  const fresh = (req) => meShape(findById(db, req.creator.id));

  r.get('/', (req, res) => res.json({ creator: meShape(req.creator) }));

  r.patch('/', (req, res) => {
    const set = parseProfilePatch(req.body);
    const cols = Object.keys(set); // keys come from our own whitelist in parseProfilePatch
    if (cols.length) {
      db.prepare(`UPDATE creators SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`)
        .run(...cols.map((c) => set[c]), req.creator.id);
    }
    res.json({ creator: fresh(req) });
  });

  r.get('/supports', (req, res) => {
    const status = String(req.query.status || '');
    if (status && status !== 'all' && !Object.values(S).includes(status)) {
      throw validationError({ status: 'Unknown status.' });
    }
    res.json(listMySupports(db, req.creator.id, {
      status: status === 'all' ? '' : status,
      limit: parsePaginationInt(req.query.limit, 50, 1, 100),
      offset: parsePaginationInt(req.query.offset, 0, 0, 1_000_000),
    }));
  });

  // pending/claimed -> confirmed|rejected. Repeating the same action is a no-op; anything else is a 409.
  function transition(target) {
    return (req, res) => {
      const { id } = req.params;
      const row = SUPPORT_ID_RE.test(id)
        ? db.prepare('SELECT * FROM supports WHERE id = ? AND creator_id = ?').get(id, req.creator.id)
        : null;
      if (!row) throw notFound('Support not found.');
      if (row.status === target) return res.json({ support: mySupportShape(row) });
      if (row.status !== S.PENDING && row.status !== S.CLAIMED) {
        throw new HttpError(409, 'invalid_state', `This support is already ${row.status}.`);
      }
      db.prepare('UPDATE supports SET status = ?, confirmed_at = ? WHERE id = ?')
        .run(target, target === S.CONFIRMED ? new Date().toISOString() : null, id);
      res.json({ support: mySupportShape(db.prepare('SELECT * FROM supports WHERE id = ?').get(id)) });
    };
  }
  r.post('/supports/:id/confirm', transition(S.CONFIRMED));
  r.post('/supports/:id/reject', transition(S.REJECTED));

  r.get('/stats', (req, res) => res.json(creatorStats(db, req.creator.id)));

  r.post('/password', limiters.auth, async (req, res) => {
    const { currentPassword, newPassword } = parsePasswordChange(req.body);
    if (!(await verifyPassword(currentPassword, req.creator.password_hash))) {
      throw validationError({ currentPassword: 'Current password is incorrect.' }, 'Current password is incorrect.');
    }
    const hash = await hashPassword(newPassword);
    db.prepare('UPDATE creators SET password_hash = ? WHERE id = ?').run(hash, req.creator.id);
    destroyOtherSessions(db, req.creator.id, req.sessionToken);
    res.json({ ok: true });
  });

  r.delete('/', limiters.auth, async (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || !(await verifyPassword(password, req.creator.password_hash))) {
      throw validationError({ password: 'Password is incorrect.' }, 'Password is incorrect.');
    }
    tx(db, () => {
      db.prepare('DELETE FROM sessions WHERE creator_id = ?').run(req.creator.id);
      db.prepare('DELETE FROM supports WHERE creator_id = ?').run(req.creator.id);
      db.prepare('DELETE FROM creators WHERE id = ?').run(req.creator.id);
    });
    clearSessionCookie(res, config.secureCookies);
    res.status(204).end();
  });

  return r;
}
