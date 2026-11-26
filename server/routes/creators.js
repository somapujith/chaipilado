// Public creator endpoints (mounted at /api).
import { Router } from 'express';
import { notFound } from '../lib/errors.js';
import { findByHandle, handleExists, listCreators, listFeatured, publicShape } from '../lib/creators.js';
import { listPublicSupports } from '../lib/supports.js';
import { checkHandle, parsePaginationInt } from '../lib/validate.js';

export function createCreatorsRouter({ db }) {
  const r = Router();

  r.get('/creators', (req, res) => {
    const sort = ['featured', 'new', 'top'].includes(req.query.sort) ? req.query.sort : 'featured';
    res.json(listCreators(db, {
      query: typeof req.query.query === 'string' ? req.query.query : '',
      category: typeof req.query.category === 'string' ? req.query.category : '',
      sort,
      limit: parsePaginationInt(req.query.limit, 24, 1, 48),
      offset: parsePaginationInt(req.query.offset, 0, 0, 1_000_000),
    }));
  });

  r.get('/creators/featured', (_req, res) => res.json({ items: listFeatured(db, 8) }));

  r.get('/creators/:handle', (req, res) => {
    const row = findByHandle(db, req.params.handle);
    if (!row) throw notFound('Creator not found.');
    res.json(publicShape(row));
  });

  r.get('/creators/:handle/supports', (req, res) => {
    const row = findByHandle(db, req.params.handle);
    if (!row) throw notFound('Creator not found.');
    res.json(listPublicSupports(db, row.id, {
      limit: parsePaginationInt(req.query.limit, 20, 1, 50),
      offset: parsePaginationInt(req.query.offset, 0, 0, 1_000_000),
    }));
  });

  r.get('/handles/:handle/available', (req, res) => {
    const h = checkHandle(req.params.handle);
    if (!h.ok) return res.json({ available: false, reason: h.reason });
    if (handleExists(db, h.handle)) return res.json({ available: false, reason: 'taken' });
    res.json({ available: true });
  });

  return r;
}
