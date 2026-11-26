// ChaiPilaDo API server. `createApp` has no side effects; the server starts only when run directly.
import express from 'express';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openDb, migrate } from './db.js';
import { seedDemo } from './seed.js';
import { apiNotFound, errorHandler, notFound } from './lib/errors.js';
import { createRateLimiter, apiNoStore, requestGuards, securityHeaders } from './lib/security.js';
import { createAuthRouter } from './routes/auth.js';
import { createCreatorsRouter } from './routes/creators.js';
import { createEmbedRouter } from './routes/embed.js';
import { createMeRouter } from './routes/me.js';
import { createQrRouter } from './routes/qr.js';
import { createSupportsRouter } from './routes/supports.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = (() => {
  try { return JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).version; } catch { return '0.0.0'; }
})();

function parseTrustProxy(v) {
  if (v === undefined || v === '' || v === '0' || v === 'false') return false;
  if (v === 'true') return true;
  return /^\d+$/.test(v) ? Number(v) : v; // hop count, or 'loopback' / CIDR list
}

export function envConfig(env = process.env) {
  const isProd = env.NODE_ENV === 'production';
  return {
    isProd,
    secureCookies: isProd,
    serveStatic: isProd || env.SERVE_STATIC === '1',
    distDir: resolve(ROOT, 'dist'),
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
    allowedOrigins: (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
    autoSeed: env.SEED === '1' || (env.SEED !== '0' && !isProd),
    // RATE_LIMIT_SCALE multiplies every limit (dev/QA only; leave unset in production).
    rateLimit: {
      windowMs: 60_000,
      general: 120 * rateScale(env),
      auth: 10 * rateScale(env),
      support: 20 * rateScale(env),
      qr: 30 * rateScale(env), // QR/embed image rendering is CPU-heavy
    },
    silent: false,
  };
}

function rateScale(env) {
  const n = Number(env.RATE_LIMIT_SCALE);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

export function createApp({ db, config = {} } = {}) {
  const base = envConfig();
  const cfg = { ...base, ...config, rateLimit: { ...base.rateLimit, ...config.rateLimit } };
  db ??= openDb();
  migrate(db);
  if (cfg.autoSeed && db.prepare('SELECT COUNT(*) AS n FROM creators').get().n === 0) seedDemo(db);

  const { windowMs } = cfg.rateLimit;
  const limiters = {
    general: createRateLimiter({ max: cfg.rateLimit.general, windowMs }),
    auth: createRateLimiter({ max: cfg.rateLimit.auth, windowMs }),
    support: createRateLimiter({ max: cfg.rateLimit.support, windowMs }),
    claim: createRateLimiter({ max: cfg.rateLimit.support, windowMs }),
    qr: createRateLimiter({ max: cfg.rateLimit.qr, windowMs }),
  };
  const ctx = { db, config: cfg, limiters };

  const getCreator = (handle) => {
    const row = db.prepare('SELECT handle, name, is_demo FROM creators WHERE handle = ?').get(String(handle));
    return row ? { handle: row.handle, name: row.name, isDemo: !!row.is_demo } : null;
  };

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', cfg.trustProxy);
  app.locals.db = db;
  app.locals.close = () => Object.values(limiters).forEach((l) => l.stop());

  app.use(securityHeaders({ isProd: cfg.isProd }));
  app.use('/api', apiNoStore, limiters.general, requestGuards({ allowedOrigins: cfg.allowedOrigins }), express.json({ limit: '300kb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true, version: VERSION }));
  app.use('/api/auth', createAuthRouter(ctx));
  app.use('/api/me', createMeRouter(ctx));
  app.use('/api', createCreatorsRouter(ctx));
  app.use('/api', createSupportsRouter(ctx));
  app.use(['/api/qr.svg', '/api/qr.png', '/api/embed'], limiters.qr);
  app.use('/api', createQrRouter());
  app.use('/api', createEmbedRouter({ getCreator }));
  app.use('/api', apiNotFound);

  if (cfg.serveStatic && existsSync(resolve(cfg.distDir, 'index.html'))) {
    app.use(express.static(cfg.distDir, {
      setHeaders(res, file) {
        const f = file.replace(/\\/g, '/');
        if (f.includes('/assets/')) res.set('Cache-Control', 'public, max-age=31536000, immutable'); // hashed filenames
        else if (f.endsWith('.html')) res.set('Cache-Control', 'no-cache');
        else res.set('Cache-Control', 'public, max-age=3600');
      },
    }));
    // SPA fallback: client-side routes get index.html; missing files (with an extension) stay 404.
    app.use((req, res, next) => {
      if ((req.method !== 'GET' && req.method !== 'HEAD') || /\.[a-z0-9]+$/i.test(req.path)) return next();
      res.set('Cache-Control', 'no-cache');
      res.sendFile(resolve(cfg.distDir, 'index.html'));
    });
  }

  app.use((_req, _res, next) => next(notFound()));
  app.use(errorHandler({ silent: cfg.silent }));
  return app;
}

export function startServer({ port = process.env.PORT || 8787 } = {}) {
  const app = createApp();
  // Dev binds loopback only (the DB holds password hashes); production binds all interfaces behind a proxy.
  // Override with HOST=...
  const host = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
  const server = app.listen(port, host, () => {
    console.log(`ChaiPilaDo API listening on http://${host}:${server.address().port}`);
  });
  const stop = () => {
    server.close(() => { app.locals.db.close(); process.exit(0); });
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) startServer();
