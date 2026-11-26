// Cookies, security headers, same-origin/content-type guards and the in-memory rate limiter.
import { HttpError } from './errors.js';

export const COOKIE_NAME = 'cpd_sid';
export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

// ---------- cookies ----------
export function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    let v = part.slice(i + 1).trim();
    if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1);
    if (!k || k in out) continue;
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}

export function sessionCookie(token, { secure }) {
  const parts = [`${COOKIE_NAME}=${token}`, 'HttpOnly', 'SameSite=Lax', 'Path=/', `Max-Age=${SESSION_MS / 1000}`];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearedCookie({ secure }) {
  const parts = [`${COOKIE_NAME}=`, 'HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=0', 'Expires=Thu, 01 Jan 1970 00:00:00 GMT'];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

// ---------- headers ----------
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'", // React inline style attributes
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export function securityHeaders({ isProd }) {
  return (_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Content-Security-Policy': CSP,
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    });
    if (isProd) res.set('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
    next();
  };
}

/** API responses are private/dynamic by default; routers (qr, embed) may override Cache-Control. */
export const apiNoStore = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

// ---------- mutating-request guards ----------
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function requestGuards({ allowedOrigins = [] } = {}) {
  return (req, _res, next) => {
    if (!MUTATING.has(req.method)) return next();
    const origin = req.get('origin');
    if (origin) {
      let ok = allowedOrigins.includes(origin);
      if (!ok) {
        try { ok = new URL(origin).host === req.host; } catch { ok = false; }
      }
      if (!ok) return next(new HttpError(403, 'forbidden_origin', 'Cross-origin requests are not allowed.'));
    }
    const hasBody = Number(req.get('content-length') || 0) > 0 || req.get('transfer-encoding');
    if (hasBody && !req.is('application/json')) {
      return next(new HttpError(415, 'unsupported_media_type', 'Send JSON with Content-Type: application/json.'));
    }
    next();
  };
}

// ---------- rate limiter ----------
export function createRateLimiter({ max, windowMs = 60_000, message = 'Too many requests. Please slow down and try again shortly.' }) {
  const hits = new Map(); // ip -> { count, resetAt }
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
  }, windowMs);
  sweep.unref?.();

  const mw = (req, res, next) => {
    const now = Date.now();
    const key = req.ip || 'unknown';
    let h = hits.get(key);
    if (!h || h.resetAt <= now) {
      h = { count: 0, resetAt: now + windowMs };
      hits.set(key, h);
    }
    h.count += 1;
    if (h.count > max) {
      const retry = Math.max(1, Math.ceil((h.resetAt - now) / 1000));
      res.set('Retry-After', String(retry));
      return next(new HttpError(429, 'rate_limited', message));
    }
    next();
  };
  mw.stop = () => clearInterval(sweep);
  mw.reset = () => hits.clear();
  return mw;
}
