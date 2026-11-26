// Support creation + claim ("I've paid"). The server never touches money: it only builds the UPI link.
import { Router } from 'express';
import { SUPPORT_STATUS as S } from '../../src/lib/constants.js';
import { buildUpiAppLinks, buildUpiUri } from '../../src/lib/upi.js';
import { randomToken, safeEqual, sha256 } from '../lib/crypto.js';
import { HttpError, notFound } from '../lib/errors.js';
import { findByHandle } from '../lib/creators.js';
import { SUPPORT_ID_RE, newSupportId } from '../lib/supports.js';
import { parseSupportInput } from '../lib/validate.js';

const PENDING_TTL_MS = 7 * 24 * 3600 * 1000; // unpaid intents older than a week are purged
const MAX_OPEN_PER_CREATOR = 200; // pending + claimed-but-unconfirmed rows a creator can have at once

export function createSupportsRouter({ db, limiters }) {
  const r = Router();

  r.post('/creators/:handle/supports', limiters.support, (req, res) => {
    const creator = findByHandle(db, req.params.handle);
    if (!creator) throw notFound('Creator not found.');
    const input = parseSupportInput(req.body);

    const isDemo = !!creator.is_demo;
    if (!isDemo && !creator.upi_id) {
      throw new HttpError(409, 'creator_not_ready', "This creator hasn't set up their UPI ID yet.");
    }

    const id = newSupportId();
    const amount = input.chais * creator.chai_price; // always computed server-side
    const claimToken = randomToken(24);
    // Demo creators have no owner to moderate anything, so nothing anonymous is ever persisted for them.
    const status = isDemo ? S.CLAIMED : S.PENDING;
    if (!isDemo) {
      // Housekeeping + abuse caps: stale unpaid intents expire, and a creator's inbox can't be flooded.
      db.prepare(`DELETE FROM supports WHERE status = 'pending' AND created_at < ?`)
        .run(new Date(Date.now() - PENDING_TTL_MS).toISOString());
      const open = db.prepare(`SELECT COUNT(*) AS n FROM supports WHERE creator_id = ? AND status IN ('pending','claimed')`)
        .get(creator.id).n;
      if (open >= MAX_OPEN_PER_CREATOR) {
        throw new HttpError(429, 'too_many_pending', `${creator.name} has a lot of chai waiting to be confirmed. Please try again in a bit.`);
      }
      db.prepare(
        `INSERT INTO supports (id, creator_id, supporter_name, message, chais, amount, status, is_private, claim_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(id, creator.id, input.name || null, input.message || null, input.chais, amount, status,
        input.isPrivate ? 1 : 0, sha256(claimToken), new Date().toISOString());
    }

    const body = { support: { id, chais: input.chais, amount, status }, claimToken, upi: null };
    if (isDemo) {
      body.demo = true;
    } else {
      const p = { pa: creator.upi_id, pn: creator.name, am: amount, tn: `Chai for ${creator.name}`, tr: id };
      body.upi = {
        uri: buildUpiUri(p),
        links: buildUpiAppLinks(p),
        pa: creator.upi_id,
        pn: creator.name,
        am: amount,
        tn: p.tn.slice(0, 80),
        tr: id,
      };
    }
    res.status(201).json(body);
  });

  r.post('/supports/:id/claim', limiters.claim, (req, res) => {
    const token = typeof req.body?.claimToken === 'string' ? req.body.claimToken : '';
    const row = SUPPORT_ID_RE.test(req.params.id) ? db.prepare('SELECT id, status, claim_hash FROM supports WHERE id = ?').get(req.params.id) : null;
    // Unknown id and wrong token are indistinguishable to the caller.
    const ok = safeEqual(sha256(token), row?.claim_hash || '0'.repeat(64)) && !!row;
    if (!ok) throw notFound('Support not found.');

    if (row.status === S.PENDING) {
      db.prepare('UPDATE supports SET status = ? WHERE id = ? AND status = ?').run(S.CLAIMED, row.id, S.PENDING);
    } else if (row.status === S.REJECTED) {
      throw new HttpError(409, 'invalid_state', 'This support was declined by the creator.');
    }
    res.json({ ok: true });
  });

  return r;
}
