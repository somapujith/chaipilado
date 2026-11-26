// Generates every brand asset in public/ (favicons, ICO, touch icons, manifest,
// OG card, logo files, robots, sitemap).   Usage:  node scripts/gen-brand.mjs
//
// - Raster icons are rendered from inline SVG with sharp.
// - og-image.png and brand/logo-horizontal.png are rendered with headless Chrome/Edge
//   so the real Fraunces / DM Sans / Mukta webfonts (from node_modules) are used.
//   Override the browser with BROWSER_PATH=... if auto-detection fails.
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUB = join(ROOT, 'public');
const BRAND = join(PUB, 'brand');
mkdirSync(BRAND, { recursive: true });
const write = (p, d) => writeFileSync(p, d);
const kb = (p) => (readFileSync(p).length / 1024).toFixed(1) + ' KB';

// ---------------------------------------------------------------- palette
const C = {
  marigold: '#FFC72C', ink: '#1F1410', kulhad: '#D9532B', chai: '#B8742F',
  cream: '#FFF8E7', paper: '#FFF9EC',
};

// ---------------------------------------------------------------- mark parts (64x64 grid)
// Taken from public/logo.svg. The glyph (cup + steam + heart) is centred on (32,32).
const STEAM = (sw = 3) => `<path d="M24 21c-4-4 3-6-1-12M32 21c-4-4 3-6-1-13M40 21c-4-4 3-6-1-12" fill="none" stroke="${C.ink}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
const CUP = `<path d="M14 26h36l-6 28q-.5 2-2.500 2H22.500q-2 0-2.500-2z" fill="${C.kulhad}" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round"/>
  <ellipse cx="32" cy="26" rx="18" ry="4.500" fill="${C.chai}" stroke="${C.ink}" stroke-width="3"/>
  <path d="M32 50c-6-4.500-8-7-8-9.500a4 4 0 0 1 8-.8 4 4 0 0 1 8 .8c0 2.500-2 5-8 9.500z" fill="${C.cream}" stroke="${C.ink}" stroke-width="1.500" stroke-linejoin="round"/>`;
const GLYPH = `${STEAM()}\n  ${CUP}`;
const BG_RECT = `<rect x="2" y="2" width="60" height="60" rx="16" fill="${C.marigold}" stroke="${C.ink}" stroke-width="3"/>`;

const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="ChaiPilaDo logo">
  ${BG_RECT}
  ${GLYPH}
</svg>
`;

// Single-colour (ink) version: outlines only, heart is the only solid shape.
const MARK_MONO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="ChaiPilaDo logo">
  <rect x="2" y="2" width="60" height="60" rx="16" fill="none" stroke="${C.ink}" stroke-width="3"/>
  ${STEAM()}
  <path d="M14 26h36l-6 28q-.5 2-2.500 2H22.500q-2 0-2.500-2z" fill="none" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round"/>
  <ellipse cx="32" cy="26" rx="18" ry="4.500" fill="none" stroke="${C.ink}" stroke-width="3"/>
  <path d="M32 50c-6-4.500-8-7-8-9.500a4 4 0 0 1 8-.8 4 4 0 0 1 8 .8c0 2.500-2 5-8 9.500z" fill="${C.ink}"/>
</svg>
`;

// Simplified mark for <= 48px: heavier strokes, 2 steam wisps, bigger heart, no rim ellipse.
// `tiny` (16px) thins the frame so the cup gets more room.
const smallMark = (tiny = false) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="ChaiPilaDo logo (small)">
  <rect x="2" y="2" width="60" height="60" rx="15" fill="${C.marigold}" stroke="${C.ink}" stroke-width="${tiny ? 3.5 : 5}"/>
  <path d="M25 22c-4.500-4.500 3.500-6.500-1-13M39 22c-4.500-4.500 3.500-6.500-1-13" fill="none" stroke="${C.ink}" stroke-width="${tiny ? 6.5 : 5.5}" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M12 27h40l-6.500 27q-.6 2.500-3 2.500H21.500q-2.400 0-3-2.500z" fill="${C.kulhad}" stroke="${C.ink}" stroke-width="${tiny ? 6 : 5}" stroke-linejoin="round"/>
  <path d="M32 51c-7-5-9-8-9-10.500a4.500 4.500 0 0 1 9-.9 4.500 4.500 0 0 1 9 .9c0 2.500-2 5.500-9 10.500z" fill="${C.cream}"/>
</svg>
`;
const MARK_SMALL_SVG = smallMark();

// Full-bleed square (no border / no rounding) with the glyph scaled about the centre.
const fullBleed = (scale, bg = C.marigold) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="${bg}"/>
  <g transform="translate(32 32) scale(${scale}) translate(-32 -32)">${GLYPH}</g>
</svg>`;

// ---------------------------------------------------------------- raster helpers
async function svgToPng(svg, size, { out, supersample = 1 } = {}) {
  const big = size * supersample;
  let img = sharp(Buffer.from(svg), { density: (72 * big) / 64 }).resize(big, big);
  if (supersample > 1) img = img.resize(size, size, { kernel: 'lanczos3' });
  const buf = await img.png({ compressionLevel: 9 }).toBuffer();
  if (out) write(out, buf);
  return buf;
}

function buildIco(entries /* [{size, png}] */) {
  const n = entries.length;
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(n, 4);
  const dir = Buffer.alloc(16 * n);
  let offset = 6 + 16 * n;
  entries.forEach(({ size, png }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o);
    dir.writeUInt8(size >= 256 ? 0 : size, o + 1);
    dir.writeUInt8(0, o + 2); dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4); dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(png.length, o + 8); dir.writeUInt32LE(offset, o + 12);
    offset += png.length;
  });
  return Buffer.concat([head, dir, ...entries.map((e) => e.png)]);
}

// ---------------------------------------------------------------- browser rendering
function findBrowser() {
  const cands = [
    process.env.BROWSER_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  return cands.find((p) => existsSync(p));
}
const BROWSER = findBrowser();
const TMP = mkdtempSync(join(tmpdir(), 'chaipilado-brand-'));
const fontUrl = (rel) => pathToFileURL(join(ROOT, 'node_modules', rel)).href;
const FONT_CSS = `
@font-face{font-family:'Fraunces';font-weight:100 900;src:url('${fontUrl('@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2')}') format('woff2')}
@font-face{font-family:'DM Sans';font-weight:100 1000;src:url('${fontUrl('@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2')}') format('woff2')}
@font-face{font-family:'Mukta';font-weight:700;src:url('${fontUrl('@fontsource/mukta/files/mukta-devanagari-700-normal.woff2')}') format('woff2')}
@font-face{font-family:'Mukta';font-weight:800;src:url('${fontUrl('@fontsource/mukta/files/mukta-devanagari-800-normal.woff2')}') format('woff2')}
`;

function screenshot(html, w, h, out, { scale = 1, transparent = false } = {}) {
  if (!BROWSER) throw new Error('No Chrome/Edge found (set BROWSER_PATH)');
  const htmlPath = join(TMP, 'page.html');
  writeFileSync(htmlPath, html);
  const profile = join(TMP, 'profile');
  const args = [
    '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--allow-file-access-from-files', `--user-data-dir=${profile}`,
    `--window-size=${w},${h}`, `--force-device-scale-factor=${scale}`,
    '--virtual-time-budget=4000',
    ...(transparent ? ['--default-background-color=00000000'] : []),
    `--screenshot=${out}`, pathToFileURL(htmlPath).href,
  ];
  const r = spawnSync(BROWSER, args, { stdio: 'pipe', timeout: 60000 });
  if (!existsSync(out)) throw new Error('screenshot failed: ' + (r.stderr?.toString() || r.error));
}

// ---------------------------------------------------------------- horizontal logo (SVG, Fraunces embedded)
const FRAUNCES_B64 = readFileSync(join(ROOT, 'node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2')).toString('base64');
const horizontalSvg = (textFill, accentFill) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 330 64" width="330" height="64" role="img" aria-label="ChaiPilaDo">
  <defs><style>@font-face{font-family:'Fraunces';font-weight:100 900;src:url(data:font/woff2;base64,${FRAUNCES_B64}) format('woff2')}</style></defs>
  <g>${MARK_SVG.replace(/<\/?svg[^>]*>/g, '')}</g>
  <text x="78" y="45" font-family="Fraunces, 'Iowan Old Style', Georgia, serif" font-weight="800" font-size="40" letter-spacing="-0.8" fill="${textFill}">Chai<tspan fill="${accentFill}">Pila</tspan>Do</text>
</svg>
`;

// ---------------------------------------------------------------- OG card HTML
const markInner = MARK_SVG.replace(/<\/?svg[^>]*>/g, '');
const OG_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
${FONT_CSS}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1200px;height:630px;overflow:hidden}
body{background:${C.marigold};font-family:'DM Sans',sans-serif;color:${C.ink};position:relative;
  background-image:radial-gradient(${C.ink}22 2px,transparent 2.5px);background-size:26px 26px}
.shadow{position:absolute;left:62px;top:56px;width:1076px;height:518px;background:${C.ink};border-radius:34px}
.card{position:absolute;left:48px;top:42px;width:1076px;height:518px;background:${C.cream};border:7px solid ${C.ink};border-radius:34px;overflow:hidden}
.card:before{content:"";position:absolute;right:-120px;top:-140px;width:560px;height:560px;border-radius:50%;background:${C.marigold}55}
.brand{position:absolute;left:56px;top:42px;display:flex;align-items:center;gap:14px;
  font:800 34px/1 'Fraunces',serif;letter-spacing:-.5px}
.brand svg{width:50px;height:50px}
.brand b{color:${C.kulhad};font-weight:800}
h1{position:absolute;left:56px;top:132px;font:800 76px/1.02 'Fraunces',serif;letter-spacing:-2px;width:620px}
h1 em{font-style:normal;color:${C.kulhad}}
.sub{position:absolute;left:56px;top:400px;display:inline-flex;align-items:center;gap:12px;background:${C.ink};color:${C.cream};
  padding:14px 26px;border-radius:999px;font:700 28px/1 'DM Sans',sans-serif;box-shadow:6px 6px 0 ${C.kulhad}}
.sub i{font-style:normal;color:${C.marigold}}
.logo{position:absolute;right:70px;top:88px;width:330px;height:330px;transform:rotate(5deg);
  filter:drop-shadow(14px 14px 0 ${C.ink})}
.logo svg{width:100%;height:100%;overflow:visible}
.deva{position:absolute;right:50px;top:386px;transform:rotate(-5deg);background:${C.kulhad};color:${C.cream};
  border:5px solid ${C.ink};border-radius:20px;padding:6px 30px 12px;font:800 54px/1.25 'Mukta',sans-serif;
  box-shadow:7px 7px 0 ${C.ink}}
.star{position:absolute;font-family:'Fraunces',serif;font-weight:800;color:${C.ink}}
.dot{position:absolute;border-radius:50%;border:5px solid ${C.ink}}
.tag{position:absolute;right:72px;top:36px;transform:rotate(6deg);background:${C.marigold};border:4px solid ${C.ink};border-radius:999px;
  padding:8px 20px;font:700 22px/1 'DM Sans',sans-serif;box-shadow:4px 4px 0 ${C.ink}}
</style></head><body>
<div class="shadow"></div>
<div class="card">
  <div class="brand"><svg viewBox="0 0 64 64">${markInner}</svg><span>Chai<b>Pila</b>Do</span></div>
  <h1>Chai pila do.<br><em>Fund your creative work.</em></h1>
  <div class="sub">0% fees <i>&#9679;</i> UPI straight to you</div>
  <div class="tag">Made in India</div>
  <div class="logo"><svg viewBox="0 0 64 64">${markInner}</svg></div>
  <div class="deva">चाय पिला दो</div>
  <div class="star" style="left:690px;top:70px;font-size:54px;transform:rotate(-12deg)">&#10038;</div>
  <div class="star" style="left:622px;top:400px;font-size:40px;transform:rotate(14deg);color:${C.kulhad}">&#10038;</div>
  <div class="dot" style="left:640px;top:165px;width:24px;height:26px;background:${C.kulhad}"></div>
  <div class="dot" style="left:655px;top:318px;width:18px;height:18px;background:${C.marigold}"></div>
</div>
</body></html>`;

const HORIZ_PNG_HTML = (svgFile) => `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0;padding:0}html,body{width:330px;height:64px;background:transparent;overflow:hidden}img{display:block;width:330px;height:64px}
</style></head><body><img src="${pathToFileURL(svgFile).href}"></body></html>`;

// ---------------------------------------------------------------- main
async function main() {
  // SVG assets
  write(join(BRAND, 'logo-mark.svg'), MARK_SVG);
  write(join(BRAND, 'logo-mark-mono.svg'), MARK_MONO_SVG);
  write(join(BRAND, 'mark-small.svg'), MARK_SMALL_SVG);
  const horiz = join(BRAND, 'logo-horizontal.svg');
  write(horiz, horizontalSvg(C.ink, C.kulhad));
  write(join(BRAND, 'logo-horizontal-dark.svg'), horizontalSvg(C.cream, C.marigold));

  // favicons (small mark below 64px)
  const f16 = await svgToPng(smallMark(true), 16, { out: join(PUB, 'favicon-16.png'), supersample: 8 });
  const f32 = await svgToPng(MARK_SMALL_SVG, 32, { out: join(PUB, 'favicon-32.png'), supersample: 8 });
  const f48 = await svgToPng(MARK_SMALL_SVG, 48, { out: join(PUB, 'favicon-48.png'), supersample: 6 });
  write(join(PUB, 'favicon.ico'), buildIco([{ size: 16, png: f16 }, { size: 32, png: f32 }, { size: 48, png: f48 }]));

  // touch / android / maskable / mstile
  await svgToPng(fullBleed(0.92), 180, { out: join(PUB, 'apple-touch-icon.png') });
  await svgToPng(MARK_SVG, 192, { out: join(PUB, 'android-chrome-192x192.png') });
  await svgToPng(MARK_SVG, 512, { out: join(PUB, 'android-chrome-512x512.png') });
  await svgToPng(fullBleed(0.74), 512, { out: join(PUB, 'maskable-512.png') });
  await svgToPng(fullBleed(0.8), 150, { out: join(PUB, 'mstile-150.png') });
  await svgToPng(MARK_SVG, 512, { out: join(BRAND, 'logo-512.png') });

  // manifest
  write(join(PUB, 'site.webmanifest'), JSON.stringify({
    name: 'ChaiPilaDo', short_name: 'ChaiPilaDo',
    description: 'Fans buy creators a chai over UPI. 0% platform fee, money goes straight to the creator.',
    lang: 'en-IN', start_url: '/', scope: '/', display: 'standalone',
    theme_color: C.marigold, background_color: C.paper,
    icons: [
      { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  }, null, 2) + '\n');

  // robots + sitemap
  const base = 'https://chaipilado.in';
  write(join(PUB, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /dashboard\n\nSitemap: ${base}/sitemap.xml\n`);
  const paths = ['/', '/explore', '/pricing', '/about', '/tools/upi-qr', '/terms', '/privacy'];
  write(join(PUB, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    paths.map((p) => `  <url><loc>${base}${p}</loc><changefreq>${p === '/' ? 'weekly' : 'monthly'}</changefreq><priority>${p === '/' ? '1.0' : '0.7'}</priority></url>`).join('\n')}\n</urlset>\n`);

  // browser-rendered assets
  if (BROWSER) {
    const ogTmp = join(TMP, 'og.png');
    screenshot(OG_HTML, 1200, 630, ogTmp);
    await sharp(ogTmp).resize(1200, 630).png({ compressionLevel: 9, palette: true, quality: 90, effort: 10, colours: 128 })
      .toFile(join(PUB, 'og-image.png'));
    const hp = join(TMP, 'h.png');
    screenshot(HORIZ_PNG_HTML(horiz), 330, 64, hp, { scale: 4, transparent: true });
    await sharp(hp).png({ compressionLevel: 9 }).toFile(join(BRAND, 'logo-horizontal.png'));
  } else {
    console.warn('! No Chrome/Edge: og-image.png and logo-horizontal.png NOT regenerated');
  }
  rmSync(TMP, { recursive: true, force: true });

  for (const f of ['favicon-16.png', 'favicon-32.png', 'favicon-48.png', 'favicon.ico', 'apple-touch-icon.png',
    'android-chrome-192x192.png', 'android-chrome-512x512.png', 'maskable-512.png', 'mstile-150.png', 'og-image.png',
    'brand/logo-512.png', 'brand/logo-horizontal.png', 'brand/logo-horizontal.svg']) {
    if (existsSync(join(PUB, f))) console.log(f.padEnd(32), kb(join(PUB, f)));
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
