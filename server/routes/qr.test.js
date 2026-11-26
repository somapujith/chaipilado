import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import express from 'express';
import sharp from 'sharp';
import jsQR from 'jsqr';
import { buildUpiUri } from '../../src/lib/upi.js';
import { createQrRouter } from './qr.js';

let server;
let base;

beforeAll(async () => {
  const app = express();
  app.use('/api', createQrRouter());
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

async function decode(sharpInstance) {
  const { data, info } = await sharpInstance.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height);
}

const q = (o) => new URLSearchParams(o).toString();

describe('GET /qr.png', () => {
  it('round-trips the UPI URI through a decoder', async () => {
    const params = { pa: 'asha@okaxis', pn: 'Asha Verma', am: '50', tn: 'Chai pila do' };
    const res = await fetch(`${base}/qr.png?${q(params)}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    expect(res.headers.get('cache-control')).toBe('private, max-age=3600');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('etag')).toBeTruthy();
    const buf = Buffer.from(await res.arrayBuffer());
    const code = await decode(sharp(buf));
    expect(code?.data).toBe(buildUpiUri(params));
  });

  it('decodes with custom colours, H ecl, no margin-less default and size', async () => {
    const params = { pa: 'shop.owner@ybl', pn: 'Chai Wala', am: '12.5' };
    const res = await fetch(`${base}/qr.png?${q({ ...params, fg: '#0a3d2e', bg: 'fff8e7', ecl: 'H', size: '700', margin: '2' })}`);
    expect(res.status).toBe(200);
    const buf = Buffer.from(await res.arrayBuffer());
    const meta = await sharp(buf).metadata();
    expect(Math.abs(meta.width - 700)).toBeLessThan(40);
    const code = await decode(sharp(buf));
    expect(code?.data).toBe(buildUpiUri(params));
  });

  it('supports ?download=1', async () => {
    const res = await fetch(`${base}/qr.png?${q({ pa: 'a1@okaxis', download: '1' })}`);
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="upi-qr.png"');
    await res.arrayBuffer();
  });

  it('answers 304 for a matching ETag', async () => {
    const url = `${base}/qr.png?${q({ pa: 'a1@okaxis' })}`;
    const first = await fetch(url);
    const etag = first.headers.get('etag');
    await first.arrayBuffer();
    // node:http, because fetch() adds Cache-Control: no-cache to conditional requests, which defeats freshness.
    const status = await new Promise((resolve, reject) => {
      http.get(url, { headers: { 'If-None-Match': etag } }, (r) => { r.resume(); resolve(r.statusCode); }).on('error', reject);
    });
    expect(status).toBe(304);
  });

  it('different params give different ETags', async () => {
    const a = await fetch(`${base}/qr.png?${q({ pa: 'a1@okaxis' })}`);
    const b = await fetch(`${base}/qr.png?${q({ pa: 'a1@okaxis', am: '10' })}`);
    expect(a.headers.get('etag')).not.toBe(b.headers.get('etag'));
    await a.arrayBuffer();
    await b.arrayBuffer();
  });
});

describe('GET /qr.svg', () => {
  it('rasterises and decodes back to the UPI URI', async () => {
    const params = { pa: 'asha@okaxis', pn: 'Asha & Co <b>', am: '99.99', tn: 'Thanks for the chai' };
    const res = await fetch(`${base}/qr.svg?${q(params)}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/svg+xml');
    expect(res.headers.get('cache-control')).toBe('private, max-age=3600');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    const svg = await res.text();
    expect(svg).toContain('<svg');
    const code = await decode(sharp(Buffer.from(svg), { density: 192 }));
    expect(code?.data).toBe(buildUpiUri(params));
  });

  it('works with 3-digit colours and download=1', async () => {
    const params = { pa: 'asha@okaxis' };
    const res = await fetch(`${base}/qr.svg?${q({ ...params, fg: '000', bg: '#fff', download: '1' })}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="upi-qr.svg"');
    const svg = await res.text();
    const code = await decode(sharp(Buffer.from(svg), { density: 192 }));
    expect(code?.data).toBe(buildUpiUri(params));
  });
});

describe('validation', () => {
  it('rejects an invalid VPA with the standard error shape', async () => {
    for (const kind of ['svg', 'png']) {
      const res = await fetch(`${base}/qr.${kind}?pa=not-a-vpa`);
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe('bad_request');
      expect(typeof body.error.message).toBe('string');
      expect(body.error.fields.pa).toBeTruthy();
    }
  });

  it('rejects a missing pa', async () => {
    const res = await fetch(`${base}/qr.svg`);
    expect(res.status).toBe(400);
    expect((await res.json()).error.fields.pa).toBeTruthy();
  });

  it('rejects repeated pa params', async () => {
    const res = await fetch(`${base}/qr.svg?pa=a1@okaxis&pa=b2@okaxis`);
    expect(res.status).toBe(400);
  });

  it('rejects low contrast colours and explains why', async () => {
    const res = await fetch(`${base}/qr.png?${q({ pa: 'asha@okaxis', fg: '#cccccc', bg: '#ffffff' })}`);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe('bad_request');
    expect(body.error.message.toLowerCase()).toContain('contrast');
    expect(body.error.fields.fg).toMatch(/contrast/i);
  });

  it('rejects malformed colours, ecl and amount', async () => {
    let res = await fetch(`${base}/qr.svg?${q({ pa: 'asha@okaxis', fg: 'zzz' })}`);
    expect(res.status).toBe(400);
    res = await fetch(`${base}/qr.svg?${q({ pa: 'asha@okaxis', ecl: 'X' })}`);
    expect(res.status).toBe(400);
    res = await fetch(`${base}/qr.svg?${q({ pa: 'asha@okaxis', am: '-5' })}`);
    expect(res.status).toBe(400);
    expect((await res.json()).error.fields.am).toBeTruthy();
  });

  it('clamps size into 128..2048', async () => {
    const small = await (await fetch(`${base}/qr.svg?${q({ pa: 'asha@okaxis', size: '10' })}`)).text();
    expect(small).toMatch(/width="128"/);
    const big = await (await fetch(`${base}/qr.svg?${q({ pa: 'asha@okaxis', size: '99999' })}`)).text();
    expect(big).toMatch(/width="2048"/);
    const dflt = await (await fetch(`${base}/qr.svg?${q({ pa: 'asha@okaxis' })}`)).text();
    expect(dflt).toMatch(/width="512"/);
  });

  it('clamps png size', async () => {
    const res = await fetch(`${base}/qr.png?${q({ pa: 'asha@okaxis', size: '50' })}`);
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    expect(meta.width).toBeGreaterThanOrEqual(120);
    expect(meta.width).toBeLessThanOrEqual(140);
  });
});

describe('abuse resistance (CPU-bound rendering)', () => {
  it('caps PNG size for anonymous callers (size=2048 yields <= ~1024px)', async () => {
    const res = await fetch(`${base}/qr.png?${q({ pa: 'asha@okaxis', size: '2048', ecl: 'H', margin: '8' })}`);
    expect(res.status).toBe(200);
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    expect(meta.width).toBeLessThanOrEqual(1100);
  });

  it('answers conditional GETs with 304 and serves repeats from the render cache', async () => {
    const url = `${base}/qr.png?${q({ pa: 'cache.me@ybl', pn: 'Cache Me', am: '30' })}`;
    const first = await fetch(url);
    const etag = first.headers.get('etag');
    expect(etag).toBeTruthy();
    const firstBytes = Buffer.from(await first.arrayBuffer());
    // browsers revalidate with max-age=0 (Node's fetch would otherwise inject no-cache, which Express treats as non-conditional)
    const cond = await fetch(url, { headers: { 'If-None-Match': etag, 'Cache-Control': 'max-age=0' } });
    expect(cond.status).toBe(304);
    const again = await fetch(url);
    expect(Buffer.from(await again.arrayBuffer()).equals(firstBytes)).toBe(true);
  });

  it('marks UPI-bearing responses private so shared caches never store the UPI ID', async () => {
    const res = await fetch(`${base}/qr.svg?${q({ pa: 'asha@okaxis' })}`);
    expect(res.headers.get('cache-control')).toMatch(/^private/);
  });
});
