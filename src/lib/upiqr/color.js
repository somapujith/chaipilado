// Tiny colour helpers (hex only) shared by style validation, scannability and poster.
const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** '#abc' | '#aabbcc' -> '#aabbcc' (lowercase) or null if not a hex colour. */
export function normalizeHex(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!HEX_RE.test(s)) return null;
  const h = s.slice(1).toLowerCase();
  return '#' + (h.length === 3 ? h.replace(/./g, (c) => c + c) : h);
}

export function hexToRgb(hex) {
  const h = normalizeHex(hex) || '#000000';
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

/** WCAG relative luminance (0 = black, 1 = white). */
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio (1..21), order-independent. */
export function contrastRatio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
