import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import jsQR from 'jsqr';
import {
  DEFAULT_STYLE, STYLE_PRESETS, createMatrix, renderSvg, renderPosterSvg, checkScannability, sanitizeStyle,
  exportFilename, buildUpiPayload, setSvgSize, POSTER_W, POSTER_H,
} from './index.js';

const URI = buildUpiPayload({ pa: 'asha@okaxis', pn: 'Asha Chai Stall', am: 30, tn: 'Chai pila do' });
const PNG_1x1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

// ---- helpers ----------------------------------------------------------------------------

/** Simple well-formedness check: tags balance, attributes quoted, no stray '<' in text. */
function assertWellFormed(svg) {
  expect(svg.startsWith('<svg ')).toBe(true);
  expect(svg.endsWith('</svg>')).toBe(true);
  const stack = [];
  const re = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g;
  let last = 0;
  let m;
  while ((m = re.exec(svg))) {
    const between = svg.slice(last, m.index);
    expect(between.includes('<')).toBe(false);
    last = re.lastIndex;
    const [, close, tag, , self] = m;
    if (self) continue;
    if (close) expect(stack.pop()).toBe(tag);
    else stack.push(tag);
  }
  expect(svg.slice(last).includes('<')).toBe(false);
  expect(stack).toEqual([]);
}

function assertSelfContained(svg) {
  const http = svg.match(/https?:/g) || [];
  expect(http).toEqual(['http:']); // only the xmlns declaration
  expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
  expect(svg).not.toContain('xlink:href');
  expect(svg).not.toMatch(/<script|<foreignObject|@import|url\((?!#)/i);
  expect(svg).not.toMatch(/href="(?!data:|#)/);
}

async function decode(svg, width, height) {
  const sized = width ? setSvgSize(svg, width, height) : svg;
  const { data, info } = await sharp(Buffer.from(sized))
    .flatten({ background: '#ffffff' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height);
}

// ---- matrix ---------------------------------------------------------------------------------

describe('createMatrix', () => {
  const m = createMatrix(URI, 'M');
  it('has a valid QR size and a stable get()', () => {
    expect((m.size - 17) % 4).toBe(0);
    expect(m.size).toBeGreaterThanOrEqual(21);
    expect(m.get(-1, 0)).toBe(false);
    expect(m.get(m.size, 0)).toBe(false);
  });
  it('finder patterns sit in three corners (7x7) and are drawn correctly', () => {
    const n = m.size;
    for (const [ox, oy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          expect(m.isFinder(ox + x, oy + y)).toBe(true);
          const ring = x === 0 || y === 0 || x === 6 || y === 6;
          const eye = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          expect(m.get(ox + x, oy + y)).toBe(ring || eye);
        }
      }
    }
    expect(m.isFinder(7, 0)).toBe(false);
    expect(m.isFinder(0, 7)).toBe(false);
    expect(m.isFinder(n - 1, n - 1)).toBe(false);
    expect(m.isFinder(n - 8, n - 8)).toBe(false);
    // separators are light
    for (let i = 0; i < 8; i++) expect(m.get(7, i)).toBe(false);
  });
  it('alignment pattern: a 5x5 ring+centre exists for versions 2+', () => {
    expect(m.version).toBeGreaterThanOrEqual(2);
    const n = m.size;
    // the bottom-right alignment centre is at (n-7, n-7)
    expect(m.isAlignment(n - 7, n - 7)).toBe(true);
    expect(m.isAlignment(n - 9, n - 9)).toBe(true);
    expect(m.isAlignment(6, 6)).toBe(false);
    expect(m.get(n - 7, n - 7)).toBe(true);
    expect(m.get(n - 8, n - 7)).toBe(false);
    expect(m.get(n - 9, n - 7)).toBe(true);
  });
  it('higher ECL gives a bigger or equal matrix', () => {
    expect(createMatrix(URI, 'H').size).toBeGreaterThanOrEqual(m.size);
  });
});

// ---- svg structure ----------------------------------------------------------------------------

describe('renderSvg structure', () => {
  const shapes = ['square', 'rounded', 'dots', 'diamond'];
  const finders = ['square', 'rounded', 'circle'];
  for (const moduleShape of shapes) {
    for (const finderShape of finders) {
      it(`${moduleShape} modules + ${finderShape} finders: well-formed & self-contained`, () => {
        const svg = renderSvg(URI, { moduleShape, finderShape, finderColor: '#9c2f0e' });
        assertWellFormed(svg);
        assertSelfContained(svg);
        expect(svg).toMatch(/viewBox="0 0 \d+ \d+"/);
      });
    }
  }

  it('viewBox is in module units including the margin; size is configurable', () => {
    const n = createMatrix(URI, 'M').size;
    const svg = renderSvg(URI, { margin: 3 }, { size: 300 });
    expect(svg).toContain(`viewBox="0 0 ${n + 6} ${n + 6}"`);
    expect(svg).toContain('width="300" height="300"');
  });

  it('gradient adds a linearGradient and keeps everything local', () => {
    const svg = renderSvg(URI, { gradient: { from: '#0b1d3a', to: '#1d4e89', angle: 30 } });
    expect(svg).toContain('<linearGradient');
    expect(svg).toContain('fill="url(#qr-grad)"');
    assertWellFormed(svg);
    assertSelfContained(svg);
  });

  it('chai logo forces ECL H, embeds vector marks only', () => {
    const plain = renderSvg(URI, { ecl: 'L' });
    const logo = renderSvg(URI, { ecl: 'L', logo: { kind: 'chai' } });
    const vbPlain = Number(plain.match(/viewBox="0 0 (\d+)/)[1]);
    const vbLogo = Number(logo.match(/viewBox="0 0 (\d+)/)[1]);
    expect(vbLogo).toBeGreaterThan(vbPlain); // H needs a bigger symbol than L
    expect(logo).toContain('#ffc72c');
    expect(logo).not.toContain('var(');
    expect(logo.length).toBeGreaterThan(plain.length - 1);
    assertWellFormed(logo);
    assertSelfContained(logo);
    expect(sanitizeStyle({ ecl: 'L', logo: { kind: 'chai' } }).ecl).toBe('H');
  });

  it('logo leaves its box empty of modules', () => {
    const svg = renderSvg(URI, { logo: { kind: 'chai' } });
    const total = Number(svg.match(/viewBox="0 0 (\d+)/)[1]);
    const box = 0.2 * total;
    const lo = total / 2 - box / 2 - 1;
    const hi = total / 2 + box / 2 + 1;
    const d = svg.match(/<path fill="[^"]*" d="([^"]*)"/)[1];
    for (const mm of d.matchAll(/M(\d+) (\d+)h(\d+)v1/g)) {
      const x = +mm[1], y = +mm[2], run = +mm[3];
      const overlapsX = x + run > lo && x < hi;
      const overlapsY = y + 1 > lo && y < hi;
      expect(overlapsX && overlapsY).toBe(false);
    }
  });

  it('image logo is embedded as a data URI; hostile dataUrl is dropped', () => {
    const svg = renderSvg(URI, { logo: { kind: 'image', dataUrl: PNG_1x1 } });
    expect(svg).toContain('<image href="data:image/png;base64,');
    assertWellFormed(svg);
    assertSelfContained(svg);
    const bad = renderSvg(URI, { logo: { kind: 'image', dataUrl: 'https://evil.example/x.png" onload="alert(1)' } });
    expect(bad).not.toContain('evil');
    expect(bad).not.toContain('<image');
  });

  it('performance: createMatrix + renderSvg for a typical QR is fast', () => {
    renderSvg(URI, DEFAULT_STYLE); // warm up
    const t0 = performance.now();
    const runs = 20;
    for (let i = 0; i < runs; i++) renderSvg(URI, { ...DEFAULT_STYLE, moduleShape: 'rounded' });
    const avg = (performance.now() - t0) / runs;
    expect(avg).toBeLessThan(10);
  });
});

// ---- round-trip decode -----------------------------------------------------------------------------

describe('round-trip decode (sharp -> jsQR)', () => {
  const cases = {
    'square (default)': {},
    rounded: { moduleShape: 'rounded' },
    dots: { moduleShape: 'dots' },
    diamond: { moduleShape: 'diamond' },
    'square + chai logo': { logo: { kind: 'chai' } },
    'rounded + chai logo': { moduleShape: 'rounded', logo: { kind: 'chai' } },
    'dots + chai logo': { moduleShape: 'dots', logo: { kind: 'chai' } },
    'diamond + chai logo': { moduleShape: 'diamond', logo: { kind: 'chai' } },
    'image logo': { logo: { kind: 'image', dataUrl: PNG_1x1 } },
    gradient: { gradient: { from: '#0b1d3a', to: '#1d4e89', angle: 45 } },
    'gradient + rounded': { moduleShape: 'rounded', gradient: { from: '#7a1f0a', to: '#0b1d3a', angle: 120 } },
    'round finders': { finderShape: 'circle', finderColor: '#9c2f0e' },
    'rounded finders + dots': { finderShape: 'rounded', moduleShape: 'dots' },
    'ecl Q dots': { moduleShape: 'dots', ecl: 'Q' },
    'margin 2': { margin: 2 },
    'coloured on cream': { fg: '#b43a17', bg: '#fff9ec', moduleShape: 'rounded' },
  };
  for (const [name, style] of Object.entries(cases)) {
    it(`decodes: ${name}`, async () => {
      const code = await decode(renderSvg(URI, style, { size: 640 }));
      expect(code?.data).toBe(URI);
    });
  }

  for (const preset of STYLE_PRESETS) {
    it(`decodes preset: ${preset.name}`, async () => {
      const code = await decode(renderSvg(URI, preset.style, { size: 640 }));
      expect(code?.data).toBe(URI);
    });
  }

  for (const theme of ['chai', 'ink', 'plain']) {
    it(`decodes the whole poster (${theme})`, async () => {
      const svg = renderPosterSvg({
        text: URI, style: { moduleShape: 'rounded', finderShape: 'rounded' }, payeeName: 'Asha Chai Stall',
        upiId: 'asha@okaxis', amount: 30, theme,
      });
      const code = await decode(svg, POSTER_W, POSTER_H);
      expect(code?.data).toBe(URI);
    });
  }

  it('decodes the poster with a logo, gradient and no amount', async () => {
    const svg = renderPosterSvg({
      text: URI, style: { logo: { kind: 'chai' }, gradient: { from: '#0b1d3a', to: '#1d4e89', angle: 45 } },
      payeeName: 'Asha', upiId: 'asha@okaxis', theme: 'chai',
    });
    expect((await decode(svg, POSTER_W, POSTER_H))?.data).toBe(URI);
  });

  it('dots and diamonds decode at several raster sizes', async () => {
    for (const moduleShape of ['dots', 'diamond']) {
      for (const size of [256, 400, 800]) {
        expect((await decode(renderSvg(URI, { moduleShape }, { size })))?.data, `${moduleShape}@${size}`).toBe(URI);
      }
    }
  });

  it('decodes a small raster (256px) of the default style', async () => {
    expect((await decode(renderSvg(URI, DEFAULT_STYLE, { size: 256 })))?.data).toBe(URI);
  });
});

// ---- poster ------------------------------------------------------------------------------------

describe('renderPosterSvg', () => {
  const base = { text: URI, style: DEFAULT_STYLE, payeeName: 'Asha Chai Stall', upiId: 'asha@okaxis', amount: 30 };

  it('is A5 portrait, well-formed and self-contained in every theme', () => {
    for (const theme of ['chai', 'ink', 'plain', undefined]) {
      const svg = renderPosterSvg({ ...base, theme });
      assertWellFormed(svg);
      assertSelfContained(svg);
      expect(svg).toContain(`viewBox="0 0 ${POSTER_W} ${POSTER_H}"`);
      expect(POSTER_W / POSTER_H).toBeCloseTo(148 / 210, 3);
    }
  });

  it('contains the expected copy', () => {
    const svg = renderPosterSvg(base);
    for (const s of ['Scan &amp; Pay', 'Pay with any UPI app', 'Asha Chai Stall', 'asha@okaxis', '₹ 30', 'GPay', 'PhonePe', 'Paytm', 'BHIM', 'any UPI app', 'Made with ChaiPilaDo']) {
      expect(svg).toContain(s);
    }
  });

  it('omits the amount badge when no amount and honours a custom headline', () => {
    const svg = renderPosterSvg({ ...base, amount: undefined, headline: 'Chai Here' });
    expect(svg).not.toContain('₹');
    expect(svg).toContain('Chai Here');
    expect(renderPosterSvg({ ...base, amount: 'abc' })).not.toContain('₹');
  });

  it('XML-escapes hostile strings', () => {
    const svg = renderPosterSvg({
      ...base, payeeName: `<script>alert("x")</script> & 'Co'`, upiId: 'a&b<c>@okaxis', headline: '"Pay" <now> & go',
    });
    expect(svg).not.toContain('<script');
    expect(svg).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;Co&#39;');
    expect(svg).toContain('&quot;Pay&quot; &lt;now&gt; &amp; go');
    assertWellFormed(svg);
  });

  it('shrinks and truncates very long payee names / UPI ids', () => {
    const long = 'Sri Venkateswara Tiffin Centre and Filter Coffee Corner Pvt Ltd Since 1952';
    const svg = renderPosterSvg({ ...base, payeeName: long, upiId: 'a'.repeat(60) + '@okaxis' });
    expect(svg).toContain('…');
    expect(svg).not.toContain(long);
    assertWellFormed(svg);
    const short = renderPosterSvg({ ...base, payeeName: 'Raj' });
    const size = (s) => Number(s.match(/font-size="(\d+)"[^>]*>(?:Raj|Sri)/)[1]);
    expect(size(short)).toBeGreaterThan(size(svg));
  });
});

// ---- scannability -----------------------------------------------------------------------------

describe('checkScannability', () => {
  it('default style is good', () => {
    const r = checkScannability(DEFAULT_STYLE);
    expect(r).toMatchObject({ ok: true, level: 'good', warnings: [] });
    expect(r.contrast).toBeGreaterThan(15);
  });
  it('all presets are good', () => {
    for (const p of STYLE_PRESETS) {
      const r = checkScannability(p.style);
      expect(r.level, `${p.name}: ${r.warnings.join(' / ')}`).toBe('good');
    }
  });
  it('low contrast is bad, mid is risky', () => {
    expect(checkScannability({ fg: '#cccccc', bg: '#ffffff' })).toMatchObject({ ok: false, level: 'bad' });
    const mid = checkScannability({ fg: '#808080', bg: '#ffffff' }); // ~3.9:1
    expect(mid.level).toBe('risky');
    expect(mid.ok).toBe(true);
  });
  it('inverted (light on dark) is flagged risky at best', () => {
    const r = checkScannability({ fg: '#ffffff', bg: '#1f1410' });
    expect(r.level).not.toBe('good');
    expect(r.warnings.join(' ')).toMatch(/inverted|lighter/i);
  });
  it('gradient ends are checked', () => {
    const r = checkScannability({ fg: '#000000', gradient: { from: '#000000', to: '#dddddd' } });
    expect(r.level).toBe('bad');
  });
  it('margin, logo size, thin shapes with ECL L, light finders', () => {
    expect(checkScannability({ margin: 1 }).level).toBe('risky');
    expect(checkScannability({ margin: 0 }).level).toBe('risky');
    expect(checkScannability({ logo: { kind: 'chai' }, logoScale: 0.22 }).level).toBe('risky');
    expect(checkScannability({ logo: { kind: 'chai' }, logoScale: 0.3 }).level).toBe('bad');
    expect(checkScannability({ moduleShape: 'dots', ecl: 'L' }).level).toBe('risky');
    expect(checkScannability({ moduleShape: 'diamond', ecl: 'L' }).level).toBe('risky');
    expect(checkScannability({ moduleShape: 'dots', ecl: 'M' }).level).toBe('good');
    expect(checkScannability({ finderColor: '#f0e0b0' }).level).toBe('bad');
    expect(checkScannability({ finderColor: '#d0a050' }).level).not.toBe('good');
  });
});

// ---- sanitize / filename / payload ---------------------------------------------------------------------

describe('helpers', () => {
  it('sanitizeStyle fills defaults and clamps junk', () => {
    expect(sanitizeStyle()).toEqual(DEFAULT_STYLE);
    const s = sanitizeStyle({
      fg: 'red', bg: '#FFF', moduleShape: 'star', finderShape: 'x', margin: 99, logoScale: 5, ecl: 'Z',
      gradient: { from: 'nope', to: '#123', angle: -90 }, logo: { kind: 'chai' }, finderColor: 'javascript:1',
    });
    expect(s).toMatchObject({
      fg: DEFAULT_STYLE.fg, bg: '#ffffff', moduleShape: 'square', finderShape: 'square', margin: 12, logoScale: 0.25, ecl: 'H', finderColor: null,
    });
    expect(s.gradient).toEqual({ from: DEFAULT_STYLE.fg, to: '#112233', angle: 270 });
    expect(sanitizeStyle({ margin: -3 }).margin).toBe(0);
  });
  it('renderSvg never emits unsanitised colours', () => {
    const svg = renderSvg(URI, { fg: '"><script>x</script>', bg: 'url(http://x)' });
    expect(svg).not.toContain('script');
    assertSelfContained(svg);
  });
  it('presets: 6 named, complete and valid', () => {
    expect(STYLE_PRESETS).toHaveLength(6);
    for (const p of STYLE_PRESETS) {
      expect(p.id && p.name).toBeTruthy();
      expect(sanitizeStyle(p.style)).toEqual(p.style);
    }
  });
  it('exportFilename slugs sensibly', () => {
    expect(exportFilename({ payeeName: 'Asha', upiId: 'asha@okaxis', ext: 'svg' })).toBe('chaipilado-upi-qr-asha.svg');
    expect(exportFilename({ payeeName: '  Raj & Sons  Chai!! ', ext: 'png' })).toBe('chaipilado-upi-qr-raj-sons-chai.png');
    expect(exportFilename({ upiId: 'my.shop@ybl' })).toBe('chaipilado-upi-qr-my-shop.svg');
    expect(exportFilename({ payeeName: 'चाय', upiId: 'x1@ybl', ext: 'PNG' })).toBe('chaipilado-upi-qr-x1.png');
    expect(exportFilename()).toBe('chaipilado-upi-qr-shop.svg');
  });
  it('buildUpiPayload builds the UPI URI and rejects bad VPAs', () => {
    expect(URI).toBe('upi://pay?pa=asha%40okaxis&pn=Asha%20Chai%20Stall&am=30&cu=INR&tn=Chai%20pila%20do');
    expect(() => buildUpiPayload({ pa: 'nope' })).toThrow();
  });
  it('module imports without touching the DOM (node env)', () => {
    expect(typeof document).toBe('undefined');
  });
});
