// Printable A5 "Scan & Pay" shop-counter standee as one self-contained SVG. Pure string building.
import { normalizeAmount, formatINR } from '../upi.js';
import { qrGroup, chaiMark, escapeXml } from './svg.js';
import { svgToPngBlob } from './png.js';

export const POSTER_W = 1480;
export const POSTER_H = 2100; // A5 portrait (148 x 210 mm => 10 units per mm)
export const POSTER_THEMES = ['chai', 'ink', 'plain'];

const SERIF = 'Georgia, serif';
const SANS = 'system-ui, sans-serif';
const MONO = "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";
const DEVA = "Mukta, 'Noto Sans Devanagari', 'Nirmala UI', system-ui, sans-serif";

const THEMES = {
  chai: {
    page: '#ffc72c', text: '#1f1410', sub: '#1f1410', frame: '#1f1410', frameW: 8, shadow: '#1f1410', cardStroke: '#1f1410',
    badgeBg: '#d9532b', badgeText: '#ffffff', badgeStroke: '#1f1410', chipFill: '#fff9ec', chipStroke: '#1f1410', chipText: '#1f1410', foot: '#1f1410',
  },
  ink: {
    page: '#1f1410', text: '#fff9ec', sub: '#ffd966', frame: '#ffc72c', frameW: 8, shadow: '#ffc72c', cardStroke: '#ffc72c',
    badgeBg: '#ffc72c', badgeText: '#1f1410', badgeStroke: '#fff9ec', chipFill: 'none', chipStroke: '#ffc72c', chipText: '#fff9ec', foot: '#ffd966',
  },
  plain: {
    page: '#ffffff', text: '#1f1410', sub: '#4a3a32', frame: '#1f1410', frameW: 4, shadow: null, cardStroke: '#1f1410',
    badgeBg: '#ffffff', badgeText: '#1f1410', badgeStroke: '#1f1410', chipFill: 'none', chipStroke: '#8b7468', chipText: '#1f1410', foot: '#4a3a32',
  },
};

/** Fit a string into maxW: shrinks the font down to minSize, then truncates with an ellipsis. */
function fit(str, maxW, maxSize, minSize, ratio) {
  const chars = Array.from(String(str ?? '').replace(/\s+/g, ' ').trim());
  let size = Math.min(maxSize, maxW / Math.max(1, chars.length * ratio));
  if (size >= minSize) return { text: chars.join(''), size: Math.round(size) };
  size = minSize;
  const maxChars = Math.max(1, Math.floor(maxW / (size * ratio)) - 1);
  return { text: chars.slice(0, maxChars).join('').trimEnd() + '…', size };
}

const CHIPS = ['GPay', 'PhonePe', 'Paytm', 'BHIM', 'any UPI app'];

/**
 * @param {{ text:string, style?:object, payeeName?:string, upiId?:string, amount?:number|string,
 *           headline?:string, theme?:'chai'|'ink'|'plain' }} o  `text` is the payload to encode (UPI URI).
 * @returns {string} SVG, viewBox 0 0 1480 2100, width/height 148mm x 210mm
 */
export function renderPosterSvg({ text, style, payeeName, upiId, amount, headline, theme } = {}) {
  const t = THEMES[theme] || THEMES.chai;
  const cx = POSTER_W / 2;

  // QR (poster enforces a quiet zone of at least 2 modules)
  const qr = qrGroup(text, { ...(style || {}), margin: Math.max(2, Number(style?.margin ?? 4) || 0) }, { idPrefix: 'pq' });
  const QR = 920;
  const PAD = 50;
  const cardW = QR + PAD * 2;
  const cardX = cx - cardW / 2;
  const cardY = 620;
  const cardBg = qr.style.bg;

  const head = fit(headline || 'Scan & Pay', 1200, 170, 70, 0.56);
  const sub = 'Pay with any UPI app';
  const name = fit(payeeName, 1200, 110, 56, 0.58);
  const vpa = fit(upiId, 1200, 58, 34, 0.62);

  let amt = '';
  if (amount !== undefined && amount !== null && amount !== '') {
    try {
      amt = formatINR(Number(normalizeAmount(amount))).replace('₹', '₹ ');
    } catch { /* invalid amount: no badge */ }
  }

  const out = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="148mm" height="210mm" viewBox="0 0 ${POSTER_W} ${POSTER_H}" ` +
      `shape-rendering="geometricPrecision" role="img" aria-label="Scan and pay with UPI">`,
  );
  if (qr.defs) out.push(`<defs>${qr.defs}</defs>`);
  out.push(`<rect width="${POSTER_W}" height="${POSTER_H}" fill="${t.page}"/>`);
  out.push(`<rect x="36" y="36" width="${POSTER_W - 72}" height="${POSTER_H - 72}" rx="56" fill="none" stroke="${t.frame}" stroke-width="${t.frameW}"/>`);

  // mark + headline
  out.push(chaiMark(cx - 80, 92, 160));
  out.push(
    `<text x="${cx}" y="440" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${head.size}" fill="${t.text}">${escapeXml(head.text)}</text>`,
  );
  out.push(`<text x="${cx}" y="520" text-anchor="middle" font-family="${SANS}" font-weight="500" font-size="56" fill="${t.sub}">${sub}</text>`);

  // card with hard offset shadow
  if (t.shadow) out.push(`<rect x="${cardX + 24}" y="${cardY + 24}" width="${cardW}" height="${cardW}" rx="44" fill="${t.shadow}"/>`);
  out.push(`<rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardW}" rx="44" fill="${cardBg}" stroke="${t.cardStroke}" stroke-width="${theme === 'plain' ? 4 : 8}"/>`);
  out.push(
    `<g transform="translate(${cardX + PAD} ${cardY + PAD}) scale(${QR / qr.total})" shape-rendering="${qr.shapeRendering}">${qr.body}</g>`,
  );

  // amount badge on the card's top-right corner
  if (amt) {
    const bw = Math.max(230, amt.length * 52 + 90);
    const bx = cardX + cardW - bw / 2 - 30;
    out.push(
      `<g transform="translate(${bx} ${cardY} ) rotate(-5)">` +
        `<rect x="${-bw / 2}" y="-56" width="${bw}" height="112" rx="56" fill="${t.badgeBg}" stroke="${t.badgeStroke}" stroke-width="6"/>` +
        `<text x="0" y="26" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="72" fill="${t.badgeText}">${escapeXml(amt)}</text></g>`,
    );
  }

  // payee + UPI id
  out.push(
    `<text x="${cx}" y="1800" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${name.size}" fill="${t.text}">${escapeXml(name.text)}</text>`,
  );
  if (vpa.text) {
    out.push(
      `<text x="${cx}" y="1872" text-anchor="middle" font-family="${MONO}" font-size="${vpa.size}" fill="${t.sub}">${escapeXml(vpa.text)}</text>`,
    );
  }

  // chips
  const cfs = 36;
  const gap = 18;
  const widths = CHIPS.map((c) => Math.round(c.length * cfs * 0.6 + 52));
  const rowW = widths.reduce((a, b) => a + b, 0) + gap * (CHIPS.length - 1);
  let x = cx - rowW / 2;
  const chipY = 1920;
  CHIPS.forEach((c, i) => {
    out.push(
      `<rect x="${x}" y="${chipY}" width="${widths[i]}" height="62" rx="31" fill="${t.chipFill}" stroke="${t.chipStroke}" stroke-width="3"/>` +
        `<text x="${x + widths[i] / 2}" y="${chipY + 43}" text-anchor="middle" font-family="${SANS}" font-weight="600" font-size="${cfs}" fill="${t.chipText}">${c}</text>`,
    );
    x += widths[i] + gap;
  });

  // footer
  out.push(
    `<text x="${cx}" y="2022" text-anchor="middle" font-family="${SANS}" font-size="30" fill="${t.foot}">Made with ChaiPilaDo` +
      `<tspan font-family="${DEVA}" dx="18">· चाय पिला दो</tspan></text>`,
  );
  out.push('</svg>');
  return out.join('');
}

/** PNG Blob of the poster (browser). `width` px; height follows the A5 ratio. */
export async function renderPosterPng(opts, { width = 1480 } = {}) {
  const t = THEMES[opts?.theme] || THEMES.chai;
  const w = Math.round(Math.min(4000, Math.max(300, Number(width) || POSTER_W)));
  const h = Math.round((w * POSTER_H) / POSTER_W);
  return svgToPngBlob(renderPosterSvg(opts), w, h, { background: t.page });
}

