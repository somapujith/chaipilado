// SQLite (node:sqlite) setup + tiny versioned migrations.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_DB_PATH = resolve(ROOT, 'data', 'chaipilado.db');

// Append-only: never edit a shipped migration, add a new one.
const MIGRATIONS = [
  {
    id: 1,
    name: 'initial',
    sql: `
      CREATE TABLE creators (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        handle TEXT NOT NULL UNIQUE COLLATE NOCASE,
        email TEXT UNIQUE COLLATE NOCASE,
        password_hash TEXT,
        name TEXT NOT NULL,
        tagline TEXT NOT NULL DEFAULT '',
        about TEXT NOT NULL DEFAULT '',
        upi_id TEXT,
        avatar_json TEXT,
        cover TEXT NOT NULL DEFAULT 'marigold',
        category TEXT NOT NULL DEFAULT 'Other',
        chai_price INTEGER NOT NULL DEFAULT 30,
        links_json TEXT NOT NULL DEFAULT '[]',
        thank_you TEXT NOT NULL DEFAULT '',
        featured INTEGER NOT NULL DEFAULT 0,
        is_demo INTEGER NOT NULL DEFAULT 0,
        onboarding_completed INTEGER NOT NULL DEFAULT 0,
        shared_marked INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE INDEX idx_creators_category ON creators (category);
      CREATE INDEX idx_creators_created ON creators (created_at);

      CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY,
        creator_id INTEGER NOT NULL REFERENCES creators (id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
      );
      CREATE INDEX idx_sessions_creator ON sessions (creator_id);
      CREATE INDEX idx_sessions_expires ON sessions (expires_at);

      CREATE TABLE supports (
        id TEXT PRIMARY KEY,
        creator_id INTEGER NOT NULL REFERENCES creators (id) ON DELETE CASCADE,
        supporter_name TEXT,
        message TEXT,
        chais INTEGER NOT NULL,
        amount INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        is_private INTEGER NOT NULL DEFAULT 0,
        claim_hash TEXT,
        created_at TEXT NOT NULL,
        confirmed_at TEXT
      );
      CREATE INDEX idx_supports_creator_status ON supports (creator_id, status, created_at);
      CREATE INDEX idx_supports_creator_created ON supports (creator_id, created_at);
    `,
  },
];

export function migrate(db) {
  db.exec('CREATE TABLE IF NOT EXISTS migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)');
  const done = new Set(db.prepare('SELECT id FROM migrations').all().map((r) => r.id));
  for (const m of MIGRATIONS) {
    if (done.has(m.id)) continue;
    db.exec('BEGIN');
    try {
      db.exec(m.sql);
      db.prepare('INSERT INTO migrations (id, name, applied_at) VALUES (?, ?, ?)').run(m.id, m.name, new Date().toISOString());
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
}

export function openDb(path = process.env.DB_PATH || DEFAULT_DB_PATH) {
  if (path !== ':memory:') mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  migrate(db);
  return db;
}

/** Run fn inside a transaction (sync). */
export function tx(db, fn) {
  db.exec('BEGIN');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
