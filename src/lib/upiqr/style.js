// Style model: defaults, presets, sanitising, filenames. Pure.
import { normalizeHex } from './color.js';

export const MODULE_SHAPES = ['square', 'rounded', 'dots', 'diamond'];
export const FINDER_SHAPES = ['square', 'rounded', 'circle'];
export const ECLS = ['L', 'M', 'Q', 'H'];
export const MAX_LOGO_SCALE = 0.25;

export const DEFAULT_STYLE = Object.freeze({
  fg: '#1f1410',
  bg: '#ffffff',
  moduleShape: 'square',
  finderShape: 'square',
  finderColor: null,
  gradient: null,
  ecl: 'M',
  margin: 4,
  logo: null,
  logoScale: 0.2,
});

const IMG_DATA_URL_RE = /^data:image\/(?:png|jpe?g|gif|webp|svg\+xml);base64,[A-Za-z0-9+/]+=*$/;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const num = (v, d) => {
  const n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v);
  return Number.isFinite(n) ? n : d;
};

/**
 * Validate/clamp a (partial) style and return a complete one. Never throws.
 * A logo forces ecl 'H'. `maxLogoScale` is only raised by checkScannability so it can flag oversize logos.
 */
export function sanitizeStyle(partial, { maxLogoScale = MAX_LOGO_SCALE } = {}) {
  const p = partial && typeof partial === 'object' ? partial : {};
  const D = DEFAULT_STYLE;
  const fg = normalizeHex(p.fg) || D.fg;
  const bg = normalizeHex(p.bg) || D.bg;
  const moduleShape = MODULE_SHAPES.includes(p.moduleShape) ? p.moduleShape : D.moduleShape;
  const finderShape = FINDER_SHAPES.includes(p.finderShape) ? p.finderShape : D.finderShape;
  const finderColor = normalizeHex(p.finderColor) || null;

  let gradient = null;
  if (p.gradient && typeof p.gradient === 'object') {
    const from = normalizeHex(p.gradient.from) || fg;
    const to = normalizeHex(p.gradient.to) || fg;
    const a = num(p.gradient.angle, 45);
    gradient = { from, to, angle: ((a % 360) + 360) % 360 };
  }

  let logo = null;
  if (p.logo && typeof p.logo === 'object') {
    if (p.logo.kind === 'chai') logo = { kind: 'chai' };
    else if (p.logo.kind === 'image' && typeof p.logo.dataUrl === 'string' && IMG_DATA_URL_RE.test(p.logo.dataUrl)) {
      logo = { kind: 'image', dataUrl: p.logo.dataUrl };
    }
  }

  const margin = Math.round(clamp(num(p.margin, D.margin), 0, 12));
  const logoScale = clamp(num(p.logoScale, D.logoScale), 0.05, maxLogoScale);
  const ecl = logo ? 'H' : ECLS.includes(p.ecl) ? p.ecl : D.ecl;

  return { fg, bg, moduleShape, finderShape, finderColor, gradient, ecl, margin, logo, logoScale };
}

/** Named looks. Always dark-on-light so every preset scans. */
export const STYLE_PRESETS = [
  {
    id: 'classic',
    name: 'Classic',
    style: { ...DEFAULT_STYLE },
  },
  {
    id: 'kulhad',
    name: 'Kulhad',
    style: { ...DEFAULT_STYLE, fg: '#b43a17', bg: '#fff9ec', moduleShape: 'rounded', finderShape: 'rounded', finderColor: '#1f1410', ecl: 'Q' },
  },
  {
    id: 'cardamom',
    name: 'Cardamom',
    style: { ...DEFAULT_STYLE, fg: '#1d5a40', bg: '#f4fbf6', moduleShape: 'dots', finderShape: 'circle', ecl: 'Q' },
  },
  {
    id: 'masala',
    name: 'Masala',
    style: { ...DEFAULT_STYLE, fg: '#4a2c17', bg: '#fff3c7', moduleShape: 'dots', finderShape: 'rounded', finderColor: '#1f1410', ecl: 'Q' },
  },
  {
    id: 'midnight',
    name: 'Midnight',
    style: {
      ...DEFAULT_STYLE, fg: '#0b1d3a', bg: '#f5f8ff', moduleShape: 'rounded', finderShape: 'rounded',
      gradient: { from: '#0b1d3a', to: '#1d4e89', angle: 45 }, ecl: 'Q',
    },
  },
  {
    id: 'marigold-frame',
    name: 'Marigold frame',
    style: {
      ...DEFAULT_STYLE, fg: '#1f1410', bg: '#ffd966', moduleShape: 'diamond', finderShape: 'rounded', finderColor: '#9c2f0e',
      logo: { kind: 'chai' }, ecl: 'H',
    },
  },
];

const slug = (s) =>
  String(s ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');

/** exportFilename({payeeName:'Asha Chai', upiId:'asha@okaxis', ext:'svg'}) -> 'chaipilado-upi-qr-asha-chai.svg' */
export function exportFilename({ payeeName, upiId, ext = 'svg' } = {}) {
  const base = slug(payeeName) || slug(String(upiId ?? '').split('@')[0]) || 'shop';
  const e = String(ext).replace(/[^a-z0-9]/gi, '').toLowerCase() || 'svg';
  return `chaipilado-upi-qr-${base}.${e}`;
}
