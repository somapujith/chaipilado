// Creator queries + response shapes. upi_id / email / hashes only ever appear in meShape().
import { AVATAR_BGS } from '../../src/lib/constants.js';

export const DEFAULT_AVATAR = { kind: 'emoji', emoji: '☕', bg: AVATAR_BGS[0] };

// Public stats and ranking count ONLY creator-confirmed chai. A supporter's own "I've paid" claim is
// unverified (anyone can forge one), so it must never inflate social proof or leaderboard order.
const BASE_SELECT = `
  SELECT c.*,
    (SELECT COUNT(*) FROM supports s WHERE s.creator_id = c.id AND s.status = 'confirmed') AS st_supporters,
    (SELECT COALESCE(SUM(s.chais), 0) FROM supports s WHERE s.creator_id = c.id AND s.status = 'confirmed') AS st_chais,
    EXISTS (SELECT 1 FROM supports s WHERE s.creator_id = c.id AND s.status = 'confirmed') AS has_confirmed
  FROM creators c`;

const LISTED = `((c.upi_id IS NOT NULL AND c.upi_id <> '') OR c.is_demo = 1)`;

const ORDER = {
  featured: 'c.featured DESC, st_chais DESC, c.created_at DESC, c.id DESC',
  new: 'c.created_at DESC, c.id DESC',
  top: 'st_chais DESC, st_supporters DESC, c.created_at DESC, c.id DESC',
};

function parseJson(s, fallback) {
  try { return JSON.parse(s) ?? fallback; } catch { return fallback; }
}

export function publicShape(row) {
  return {
    handle: row.handle,
    name: row.name,
    tagline: row.tagline,
    about: row.about,
    avatar: row.avatar_json ? parseJson(row.avatar_json, DEFAULT_AVATAR) : DEFAULT_AVATAR,
    cover: row.cover,
    category: row.category,
    chaiPrice: row.chai_price,
    links: parseJson(row.links_json, []),
    thankYou: row.thank_you,
    featured: !!row.featured,
    isDemo: !!row.is_demo,
    createdAt: row.created_at,
    stats: { supporters: row.st_supporters ?? 0, chais: row.st_chais ?? 0 },
  };
}

export function meShape(row) {
  const checklist = {
    profile: !!(row.about && (row.avatar_json || row.tagline)),
    upi: !!row.upi_id,
    shared: !!row.shared_marked,
    firstSupport: !!row.has_confirmed,
  };
  return {
    ...publicShape(row),
    email: row.email,
    upiId: row.upi_id || null,
    onboarding: { completed: !!row.onboarding_completed, checklist },
  };
}

export const findByHandle = (db, handle) =>
  db.prepare(`${BASE_SELECT} WHERE c.handle = ?`).get(String(handle)) ?? null;

export const findById = (db, id) => db.prepare(`${BASE_SELECT} WHERE c.id = ?`).get(id) ?? null;

export const findByEmail = (db, email) => db.prepare(`${BASE_SELECT} WHERE c.email = ?`).get(email) ?? null;

export const handleExists = (db, handle) => !!db.prepare('SELECT 1 FROM creators WHERE handle = ?').get(handle);
export const emailExists = (db, email) => !!db.prepare('SELECT 1 FROM creators WHERE email = ?').get(email);

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export function listCreators(db, { query = '', category = '', sort = 'featured', limit = 24, offset = 0 } = {}) {
  const where = [LISTED];
  const params = [];
  const q = String(query).replace(/\0/g, '').trim().slice(0, 80); // SQLite LIKE stops at NUL
  if (q) {
    const like = `%${escapeLike(q)}%`;
    // name / handle / tagline / about / category, so a topic like "poems" or "python" finds creators too
    where.push(`(c.name LIKE ? ESCAPE '\\' OR c.handle LIKE ? ESCAPE '\\' OR c.tagline LIKE ? ESCAPE '\\'
      OR c.about LIKE ? ESCAPE '\\' OR c.category LIKE ? ESCAPE '\\')`);
    params.push(like, like, like, like, like);
  }
  if (category) {
    where.push('c.category = ?');
    params.push(String(category));
  }
  const clause = `WHERE ${where.join(' AND ')}`;
  const total = db.prepare(`SELECT COUNT(*) AS n FROM creators c ${clause}`).get(...params).n;
  const rows = db
    .prepare(`${BASE_SELECT} ${clause} ORDER BY ${ORDER[sort] || ORDER.featured} LIMIT ? OFFSET ?`)
    .all(...params, limit, offset);
  return { items: rows.map(publicShape), total };
}

export function listFeatured(db, limit = 8) {
  const rows = db
    .prepare(`${BASE_SELECT} WHERE c.featured = 1 AND ${LISTED} ORDER BY st_chais DESC, c.id ASC LIMIT ?`)
    .all(limit);
  return rows.map(publicShape);
}
