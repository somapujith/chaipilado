import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import sharp from 'sharp';
import { createEmbedRouter } from './embed.js';
import { escapeXml, truncate, normalizeHex, contrastRatio } from '../lib/svgbits.js';

const creators = {
  asha: { handle: 'asha', name: 'Asha Verma', isDemo: false },
  evil: { handle: 'evil', name: `<script>"&'`, isDemo: false },
  long: { handle: 'long', name: 'A Very Long Creator Name Indeed', isDemo: true },
  noname: { handle: 'noname', name: '', isDemo: false },
};

let server;
let base;

beforeAll(async () => {
  const app = express();
  app.use('/api', createEmbedRouter({ getCreator: (h) => creators[h] ?? null }));
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api/embed`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

// Minimal well-formedness check: balanced tags. (Strict parsing is also exercised by rasterising with sharp/librsvg.)
function assertBalanced(svg) {
  const stack = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, close, tag, , self] = m;
    if (self) continue;
    if (close) expect(stack.pop()).toBe(tag);
    else stack.push(tag);
  }
  expect(stack).toEqual([]);
}

async function rasterise(svg) {
  const { data, info } = await sharp(Buffer.from(svg), { density: 144 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, info };
}

describe('GET /embed/:handle/button.svg', () => {
  it.each(['yellow', 'black', 'white'])('renders the %s theme as valid SVG', async (theme) => {
    const res = await fetch(`${base}/asha/button.svg?theme=${theme}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/svg+xml');
    expect(res.headers.get('cache-control')).toBe('public, max-age=300');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    const svg = await res.text();
    expect(svg).toMatch(/^<svg [^>]*width="260"[^>]*height="56"/);
    expect(svg).toContain('Chai pila do');
    expect(svg).toContain('Asha Verma');
    assertBalanced(svg);
    const { info, data } = await rasterise(svg); // librsvg rejects malformed XML
    expect(info.width).toBeGreaterThan(400);
    expect(data.some((v) => v !== 0)).toBe(true);
  });

  it('uses the brand palette and inverts for black', async () => {
    const yellow = await (await fetch(`${base}/asha/button.svg?theme=yellow`)).text();
    expect(yellow).toContain('#FFC72C');
    expect(yellow).toContain('#1F1410');
    expect(yellow).toContain('#D9532B');
    expect(yellow).toContain('Georgia');
    const black = await (await fetch(`${base}/asha/button.svg?theme=black`)).text();
    expect(black).toMatch(/<rect x="3"[^>]*fill="#1F1410"/);
    expect(black).toMatch(/<text[^>]*fill="#FFC72C"[^>]*>Chai pila do/);
  });

  it('defaults to yellow for an unknown theme', async () => {
    const a = await (await fetch(`${base}/asha/button.svg?theme=neon`)).text();
    const b = await (await fetch(`${base}/asha/button.svg`)).text();
    expect(a).toBe(b);
    expect(a).toMatch(/<rect x="3"[^>]*fill="#FFC72C"/);
  });

  it('XML-escapes hostile creator names', async () => {
    const res = await fetch(`${base}/evil/button.svg`);
    expect(res.status).toBe(200);
    const svg = await res.text();
    expect(svg).not.toContain('<script');
    expect(svg).toContain('&lt;script&gt;&quot;&amp;&#39;');
    assertBalanced(svg);
    await rasterise(svg);
  });

  it('truncates long names to 18 characters with an ellipsis', async () => {
    const svg = await (await fetch(`${base}/long/button.svg`)).text();
    expect(svg).toContain('A Very Long Creat…');
    expect(svg).not.toContain('Indeed');
  });

  it('omits the name line when there is no name', async () => {
    const svg = await (await fetch(`${base}/noname/button.svg`)).text();
    expect((svg.match(/<text /g) ?? []).length).toBe(1);
  });

  it('returns a 404 SVG for unknown creators', async () => {
    const res = await fetch(`${base}/nobody/button.svg`);
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('image/svg+xml');
    const svg = await res.text();
    expect(svg).toContain('Creator not found');
    assertBalanced(svg);
    await rasterise(svg);
  });

  it('does not reflect the handle into the 404 body', async () => {
    const res = await fetch(`${base}/${encodeURIComponent('<script>')}/button.svg`);
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain('script');
  });
});

describe('svgbits', () => {
  it('escapeXml escapes all special chars and strips illegal control chars', () => {
    expect(escapeXml(`<a href="x">&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
    expect(escapeXml('a\u0000b\u0008c')).toBe('abc');
    expect(escapeXml(null)).toBe('');
  });

  it('truncate respects the limit', () => {
    expect(truncate('short', 18)).toBe('short');
    expect(Array.from(truncate('x'.repeat(40), 18))).toHaveLength(18);
  });

  it('hex + contrast helpers', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc');
    expect(normalizeHex('1f1410')).toBe('#1f1410');
    expect(normalizeHex('12')).toBeNull();
    expect(contrastRatio('#000', '#fff')).toBeCloseTo(21, 0);
    expect(contrastRatio('#fff', '#fff')).toBeCloseTo(1, 5);
  });
});
