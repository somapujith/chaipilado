// Shared SVG / colour helpers for the QR and embed routers. Pure, no I/O.

export const PALETTE = Object.freeze({
  marigold: '#FFC72C',
  ink: '#1F1410',
  kulhad: '#D9532B',
  milk: '#FFF8E7',
  white: '#FFFFFF',
});

export const SVG_FONT = "Georgia, 'Times New Roman', serif";

// Characters that are illegal in XML 1.0 (control chars except \t \n \r, lone surrogates, U+FFFE/FFFF).
// eslint-disable-next-line no-control-regex
const XML_ILLEGAL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/** Escape arbitrary text for use in XML text nodes AND attribute values (double or single quoted). */
export function escapeXml(value) {
  return String(value ?? '')
    .replace(XML_ILLEGAL, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Truncate to at most `max` code points, ending with an ellipsis when cut. Collapses whitespace. */
export function truncate(text, max = 18) {
  const chars = Array.from(String(text ?? '').replace(/\s+/g, ' ').trim());
  if (chars.length <= max) return chars.join('');
  return chars.slice(0, Math.max(1, max - 1)).join('').trimEnd() + '…';
}

/** '#abc' | 'abc' | '#aabbcc' | 'aabbcc' -> '#aabbcc' (lowercase) or null. */
export function normalizeHex(input) {
  if (typeof input !== 'string') return null;
  let h = input.trim();
  if (h.startsWith('#')) h = h.slice(1);
  if (/^[0-9a-fA-F]{3}$/.test(h)) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return '#' + h.toLowerCase();
}

export function hexToRgb(hex) {
  const n = normalizeHex(hex);
  if (!n) throw new TypeError('Invalid hex colour');
  return [1, 3, 5].map((i) => parseInt(n.slice(i, i + 2), 16));
}

/** WCAG relative luminance, 0..1. */
export function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1..21. */
export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Vector kulhad (clay cup) with three steam wisps, drawn in a 32x32 box.
 * Returns a <g> positioned at (x,y) and scaled by `scale`.
 */
export function kulhadIcon({ x = 0, y = 0, scale = 1, cup = PALETTE.kulhad, ink = PALETTE.ink, steam = PALETTE.ink } = {}) {
  const t = `translate(${+x.toFixed(2)} ${+y.toFixed(2)}) scale(${+scale.toFixed(3)})`;
  return (
    `<g transform="${t}" fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M12 10.5C10 8.6 14 6.8 12 4.2" stroke="${steam}" stroke-width="1.8"/>` +
    `<path d="M16 10.5C14 8.6 18 6.8 16 3.2" stroke="${steam}" stroke-width="1.8"/>` +
    `<path d="M20 10.5C18 8.6 22 6.8 20 4.2" stroke="${steam}" stroke-width="1.8"/>` +
    `<path d="M5 14H27L24.2 28.8Q23.9 30.5 22.2 30.5H9.8Q8.1 30.5 7.8 28.8Z" fill="${cup}" stroke="${ink}" stroke-width="1.8"/>` +
    `<path d="M6.3 19.5H25.7" stroke="${ink}" stroke-width="1.4" opacity="0.55"/>` +
    `<path d="M10 14.8Q16 17 22 14.8" stroke="${ink}" stroke-width="1.2" opacity="0.4"/>` +
    `</g>`
  );
}
