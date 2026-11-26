// GET /qr.svg and /qr.png (mounted under /api): server-rendered, scannable UPI QR images.
// Never logs the UPI ID. The request is stateless; nothing is stored.
import { createHash } from 'node:crypto';
import { Router } from 'express';
import QRCode from 'qrcode';
import { validateVpa, normalizeAmount, buildUpiUri } from '../../src/lib/upi.js';
import { normalizeHex, contrastRatio } from '../lib/svgbits.js';

const MIN_SIZE = 128;
const MAX_SIZE = 2048; // SVG is cheap to produce
const MAX_PNG_SIZE = 1024; // PNG encoding is synchronous CPU work: cap it for anonymous callers
const DEFAULT_SIZE = 512;
const CACHE_MAX = 200; // tiny in-process LRU of rendered images keyed by ETag
const MIN_CONTRAST = 3;
const ECLS = ['L', 'M', 'Q', 'H'];

function badRequest(res, message, fields) {
  const error = { code: 'bad_request', message };
  if (fields && Object.keys(fields).length) error.fields = fields;
  res.status(400).set('Cache-Control', 'no-store').json({ error });
}

/** Read a single string query value; arrays (repeated params) are rejected via `undefined` marker. */
function one(query, key, fields, maxLen = 400) {
  const v = query[key];
  if (v === undefined) return undefined;
  if (typeof v !== 'string') {
    fields[key] = `${key} must be given once`;
    return undefined;
  }
  if (v.length > maxLen) {
    fields[key] = `${key} is too long`;
    return undefined;
  }
  return v;
}

/** Parse + validate query. Returns { params } or { message, fields }. */
function parseQuery(query) {
  const fields = {};
  const pa = (one(query, 'pa', fields, 320) ?? '').trim();
  const pn = one(query, 'pn', fields);
  const tn = one(query, 'tn', fields);
  const amRaw = one(query, 'am', fields, 20);
  const fgRaw = one(query, 'fg', fields, 16);
  const bgRaw = one(query, 'bg', fields, 16);
  const eclRaw = one(query, 'ecl', fields, 4);
  const sizeRaw = one(query, 'size', fields, 10);
  const marginRaw = one(query, 'margin', fields, 10);

  if (!fields.pa) {
    const v = validateVpa(pa);
    if (!v.valid) fields.pa = v.reason;
  }

  let am = '';
  if (amRaw !== undefined && amRaw !== '' && !fields.am) {
    try {
      am = normalizeAmount(amRaw);
    } catch (e) {
      fields.am = e.message;
    }
  }

  const fg = fgRaw === undefined || fgRaw === '' ? '#1f1410' : normalizeHex(fgRaw);
  if (!fg) fields.fg = 'fg must be a hex colour like 1f1410 or #fff';
  const bg = bgRaw === undefined || bgRaw === '' ? '#ffffff' : normalizeHex(bgRaw);
  if (!bg) fields.bg = 'bg must be a hex colour like ffffff or #fff';

  let ecl = 'M';
  if (eclRaw !== undefined && eclRaw !== '') {
    ecl = eclRaw.toUpperCase();
    if (!ECLS.includes(ecl)) fields.ecl = 'ecl must be one of L, M, Q, H';
  }

  let size = DEFAULT_SIZE;
  if (sizeRaw !== undefined && sizeRaw !== '') {
    const n = Number(sizeRaw);
    if (!Number.isFinite(n)) fields.size = 'size must be a number between 128 and 2048';
    else size = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(n)));
  }

  let margin = 4;
  if (marginRaw !== undefined && marginRaw !== '') {
    const n = Number(marginRaw);
    if (!Number.isFinite(n)) fields.margin = 'margin must be a number between 0 and 8';
    else margin = Math.min(8, Math.max(0, Math.round(n)));
  }

  if (fg && bg && !fields.fg && !fields.bg) {
    const ratio = contrastRatio(fg, bg);
    if (ratio < MIN_CONTRAST) {
      fields.fg = `Colour contrast is too low (${ratio.toFixed(1)}:1, need at least ${MIN_CONTRAST}:1); the QR code would not scan reliably. Pick a darker fg or a lighter bg.`;
    }
  }

  if (Object.keys(fields).length) {
    const first = fields.pa ?? Object.values(fields)[0];
    return { message: Object.keys(fields).length === 1 ? first : `Invalid QR parameters: ${Object.keys(fields).join(', ')}`, fields };
  }
  return { params: { pa, pn, am, tn, fg, bg, ecl, size, margin } };
}

function etagFor(kind, p) {
  const h = createHash('sha256').update(JSON.stringify([kind, p.pa, p.pn ?? '', p.am, p.tn ?? '', p.fg, p.bg, p.ecl, p.size, p.margin]));
  return `"${h.digest('base64url').slice(0, 27)}"`;
}

export function createQrRouter() {
  const router = Router();
  const cache = new Map(); // etag -> body (Map preserves insertion order => cheap LRU)
  const remember = (key, body) => {
    cache.delete(key);
    cache.set(key, body);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  };

  function handler(kind) {
    return async (req, res, next) => {
      const parsed = parseQuery(req.query);
      if (!parsed.params) return badRequest(res, parsed.message, parsed.fields);
      const p = parsed.params;
      if (kind === 'png') p.size = Math.min(p.size, MAX_PNG_SIZE);

      let uri;
      try {
        uri = buildUpiUri({ pa: p.pa, pn: p.pn, am: p.am || undefined, tn: p.tn });
      } catch (e) {
        return badRequest(res, e.message, { pa: e.message });
      }

      try {
        const etag = etagFor(kind, p);
        res.set({
          'Content-Type': kind === 'svg' ? 'image/svg+xml; charset=utf-8' : 'image/png',
          // `private`: the URL carries a UPI ID, so keep it out of shared proxy/CDN caches (browser cache only).
          'Cache-Control': 'private, max-age=3600',
          ETag: etag,
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'cross-origin',
        });
        if (kind === 'svg') res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
        if (req.query.download === '1' || req.query.download === 'true') {
          res.set('Content-Disposition', `attachment; filename="upi-qr.${kind}"`);
        }
        if (req.fresh) return res.status(304).end(); // conditional GET: answer BEFORE doing any rendering work

        let body = cache.get(etag);
        if (body === undefined) {
          const opts = {
            errorCorrectionLevel: p.ecl,
            margin: p.margin,
            width: p.size,
            color: { dark: p.fg, light: p.bg },
          };
          body = kind === 'svg'
            ? await QRCode.toString(uri, { ...opts, type: 'svg' })
            : Buffer.from(await QRCode.toBuffer(uri, { ...opts, type: 'png' }));
        }
        remember(etag, body);
        res.send(body);
      } catch (err) {
        // Most likely "data too big" for the chosen ECL; never include the UPI ID in the message.
        if (/too big|capacity/i.test(String(err?.message))) {
          return badRequest(res, 'Too much text for a QR code at this error-correction level. Shorten the name or note, or lower ecl.');
        }
        next(new Error('QR generation failed'));
      }
    };
  }

  router.get('/qr.svg', handler('svg'));
  router.get('/qr.png', handler('png'));
  return router;
}

export default createQrRouter;
