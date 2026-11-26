// Support (chai purchase) queries, shapes and stats.
import crypto from 'node:crypto';
import { SUPPORT_STATUS as S } from '../../src/lib/constants.js';

export const newSupportId = () => crypto.randomBytes(8).toString('base64url'); // 11 chars, fits UPI `tr`
export const SUPPORT_ID_RE = /^[A-Za-z0-9_-]{6,40}$/;

export function publicSupportShape(r) {
  return {
    id: r.id,
    name: r.supporter_name || 'Someone',
    message: r.is_private || !r.message ? null : r.message,
    chais: r.chais,
    amount: r.amount,
    createdAt: r.created_at,
    confirmed: r.status === S.CONFIRMED,
  };
}

/** For the owning creator: real message is visible even when it is hidden on the public feed. */
export function mySupportShape(r) {
  return {
    ...publicSupportShape(r),
    message: r.message || null,
    status: r.status,
    isPrivate: !!r.is_private,
    rawName: r.supporter_name || '',
  };
}

export function listPublicSupports(db, creatorId, { limit, offset }) {
  const where = `creator_id = ? AND status IN ('claimed','confirmed')`;
  const total = db.prepare(`SELECT COUNT(*) AS n FROM supports WHERE ${where}`).get(creatorId).n;
  const rows = db
    .prepare(`SELECT * FROM supports WHERE ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`)
    .all(creatorId, limit, offset);
  return { items: rows.map(publicSupportShape), total };
}

export function listMySupports(db, creatorId, { status, limit, offset }) {
  const params = [creatorId];
  let where = 'creator_id = ?';
  if (status) { where += ' AND status = ?'; params.push(status); }
  const total = db.prepare(`SELECT COUNT(*) AS n FROM supports WHERE ${where}`).get(...params).n;
  const rows = db
    .prepare(`SELECT * FROM supports WHERE ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset);
  return { items: rows.map(mySupportShape), total };
}

const dayKey = (d) => d.toISOString().slice(0, 10);

export function creatorStats(db, creatorId, now = new Date()) {
  const totals = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'confirmed' THEN amount END), 0) AS confirmedAmount,
         COALESCE(SUM(CASE WHEN status = 'confirmed' THEN chais END), 0) AS confirmedChais,
         COUNT(CASE WHEN status IN ('claimed','confirmed') THEN 1 END) AS supporters,
         COUNT(CASE WHEN status = 'claimed' THEN 1 END) AS awaitingConfirmation
       FROM supports WHERE creator_id = ?`,
    )
    .get(creatorId);

  const month = dayKey(now).slice(0, 7);
  const thisMonthAmount = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) AS n FROM supports
       WHERE creator_id = ? AND status = 'confirmed' AND substr(created_at, 1, 7) = ?`,
    )
    .get(creatorId, month).n;

  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29));
  const rows = db
    .prepare(
      `SELECT substr(created_at, 1, 10) AS d, SUM(amount) AS amount FROM supports
       WHERE creator_id = ? AND status = 'confirmed' AND created_at >= ? GROUP BY d`,
    )
    .all(creatorId, start.toISOString());
  const byDay = new Map(rows.map((r) => [r.d, r.amount]));
  const last30 = [];
  for (let i = 0; i < 30; i++) {
    const date = dayKey(new Date(start.getTime() + i * 86_400_000));
    last30.push({ date, amount: byDay.get(date) ?? 0 });
  }

  return { ...totals, thisMonthAmount, last30 };
}
