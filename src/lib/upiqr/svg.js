// SVG rendering of a styled QR. Pure string building (no DOM) so it works in Node and the browser.
import { createMatrix } from './matrix.js';
import { sanitizeStyle, MAX_LOGO_SCALE } from './style.js';

const f = (v) => String(Math.round(v * 1000) / 1000);

/** XML-escape arbitrary user text for element content or attribute values. */
export function escapeXml(s) {
  return String(s ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ---- path helpers --------------------------------------------------------------------------

/** Rounded rect path with per-corner radii [tl,tr,br,bl]; `ccw` flips the winding. */
function rrect(x, y, w, h, [tl, tr, br, bl], ccw = false) {
  if (!ccw) {
    const a = (r, dx, dy) => (r > 0 ? `a${f(r)} ${f(r)} 0 0 1 ${f(dx)} ${f(dy)}` : '');
    return (
      `M${f(x + tl)} ${f(y)}h${f(w - tl - tr)}${a(tr, tr, tr)}v${f(h - tr - br)}${a(br, -br, br)}` +
      `h${f(-(w - br - bl))}${a(bl, -bl, -bl)}v${f(-(h - bl - tl))}${a(tl, tl, -tl)}z`
    );
  }
  const b = (r, dx, dy) => (r > 0 ? `a${f(r)} ${f(r)} 0 0 0 ${f(dx)} ${f(dy)}` : '');
  return (
    `M${f(x + tl)} ${f(y)}${b(tl, -tl, tl)}v${f(h - tl - bl)}${b(bl, bl, bl)}h${f(w - bl - br)}${b(br, br, -br)}` +
    `v${f(-(h - br - tr))}${b(tr, -tr, -tr)}h${f(-(w - tr - tl))}z`
  );
}
const uni = (r) => [r, r, r, r];

function dotPath(cx, cy, r) {
  return `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0z`;
}

function diamondPath(cx, cy, r) {
  return `M${f(cx)} ${f(cy - r)}L${f(cx + r)} ${f(cy)}L${f(cx)} ${f(cy + r)}L${f(cx - r)} ${f(cy)}z`;
}

// ---- finder patterns -----------------------------------------------------------------------

function finderPath(x, y, shape) {
  if (shape === 'circle') {
    return dotPath(x + 3.5, y + 3.5, 3.5) + dotPath(x + 3.5, y + 3.5, 2.5) + dotPath(x + 3.5, y + 3.5, 1.5);
  }
  const r = shape === 'rounded' ? [2.1, 1.2, 0.9] : [0, 0, 0];
  return rrect(x, y, 7, 7, uni(r[0])) + rrect(x + 1, y + 1, 5, 5, uni(r[1]), true) + rrect(x + 2, y + 2, 3, 3, uni(r[2]));
}

// ---- logo ----------------------------------------------------------------------------------

/** ChaiPilaDo kulhad mark with literal hex colours (geometry from components/ui/Logo.jsx, 64x64). */
export const CHAI_MARK_INNER =
  '<rect x="2" y="2" width="60" height="60" rx="16" fill="#ffc72c" stroke="#1f1410" stroke-width="3"/>' +
  '<g fill="none" stroke="#1f1410" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M24 21c-4-4 3-6-1-12"/><path d="M32 21c-4-4 3-6-1-13"/><path d="M40 21c-4-4 3-6-1-12"/></g>' +
  '<path d="M14 26h36l-6 28q-.5 2-2.5 2H22.5q-2 0-2.5-2z" fill="#d9532b" stroke="#1f1410" stroke-width="3" stroke-linejoin="round"/>' +
  '<ellipse cx="32" cy="26" rx="18" ry="4.5" fill="#b8742f" stroke="#1f1410" stroke-width="3"/>' +
  '<path d="M32 50c-6-4.5-8-7-8-9.5a4 4 0 0 1 8-.8 4 4 0 0 1 8 .8c0 2.5-2 5-8 9.5z" fill="#fff9ec" stroke="#1f1410" stroke-width="1.5" stroke-linejoin="round"/>';

/** The kulhad mark as a positioned group (x,y,size in the caller's units). */
export function chaiMark(x, y, size) {
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(size / 64)})" shape-rendering="geometricPrecision">${CHAI_MARK_INNER}</g>`;
}

// ---- main QR group -------------------------------------------------------------------------

/**
 * Build the QR as an SVG fragment in module units (0..total). Shared by renderSvg and the poster.
 * `idPrefix` keeps gradient ids unique when several fragments live in one document.
 * @returns {{ defs:string, body:string, total:number, size:number, shapeRendering:string, style:object }}
 */
export function qrGroup(text, rawStyle, { idPrefix = 'qr' } = {}) {
  const style = sanitizeStyle(rawStyle);
  const hasLogo = !!style.logo;
  const m = createMatrix(text, hasLogo ? 'H' : style.ecl);
  const { size } = m;
  const margin = style.margin;
  const total = size + 2 * margin;

  let defs = '';
  let modFill = style.fg;
  if (style.gradient) {
    const { from, to, angle } = style.gradient;
    const rad = (angle * Math.PI) / 180;
    const c = total / 2;
    const L = (total / 2) * (Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad)));
    const gid = `${idPrefix}-grad`;
    defs =
      `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${f(c - Math.cos(rad) * L)}" y1="${f(c - Math.sin(rad) * L)}" ` +
      `x2="${f(c + Math.cos(rad) * L)}" y2="${f(c + Math.sin(rad) * L)}">` +
      `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
    modFill = `url(#${gid})`;
  }
  const finderFill = style.finderColor || modFill;

  // Region under the logo (box + 1 module padding each side) is left empty.
  let zone = null;
  let box = 0;
  if (hasLogo) {
    box = Math.min(style.logoScale, MAX_LOGO_SCALE) * total;
    const half = box / 2 + 1;
    zone = { x0: total / 2 - half, x1: total / 2 + half };
  }
  const inZone = (x, y) => {
    if (!zone) return false;
    const mx = x + margin;
    const my = y + margin;
    return mx + 1 > zone.x0 && mx < zone.x1 && my + 1 > zone.x0 && my < zone.x1;
  };
  const on = (x, y) => m.get(x, y) && !m.isFinder(x, y) && !inZone(x, y);

  const d = [];
  const shape = style.moduleShape;
  // Dots/diamonds break up the alignment pattern, which some scanners rely on: draw it with solid squares.
  const solidAlign = shape === 'dots' || shape === 'diamond';
  const aligned = (x, y) => solidAlign && m.isAlignment(x, y);
  for (let y = 0; y < size; y++) {
    if (shape === 'square') {
      let x = 0;
      while (x < size) {
        if (!on(x, y)) { x++; continue; }
        let run = 1;
        while (x + run < size && on(x + run, y)) run++;
        d.push(`M${x + margin} ${y + margin}h${run}v1h${-run}z`);
        x += run;
      }
      continue;
    }
    for (let x = 0; x < size; x++) {
      if (!on(x, y)) continue;
      const px = x + margin;
      const py = y + margin;
      if (aligned(x, y)) d.push(`M${px} ${py}h1v1h-1z`);
      else if (shape === 'dots') d.push(dotPath(px + 0.5, py + 0.5, 0.42));
      else if (shape === 'diamond') d.push(diamondPath(px + 0.5, py + 0.5, 0.56));
      else {
        // rounded: a corner is round only when both neighbours that meet at it are empty
        const up = on(x, y - 1), dn = on(x, y + 1), lf = on(x - 1, y), rt = on(x + 1, y);
        const r = 0.5;
        d.push(rrect(px, py, 1, 1, [!up && !lf ? r : 0, !up && !rt ? r : 0, !dn && !rt ? r : 0, !dn && !lf ? r : 0]));
      }
    }
  }

  const parts = [`<rect width="${total}" height="${total}" fill="${style.bg}"/>`];
  if (d.length) parts.push(`<path fill="${modFill}" d="${d.join('')}"/>`);

  const fd = [
    finderPath(margin, margin, style.finderShape),
    finderPath(margin + size - 7, margin, style.finderShape),
    finderPath(margin, margin + size - 7, style.finderShape),
  ];
  parts.push(`<path fill="${finderFill}" fill-rule="evenodd" d="${fd.join('')}"/>`);

  if (hasLogo) {
    const lx = total / 2 - box / 2;
    if (style.logo.kind === 'chai') parts.push(chaiMark(lx, lx, box));
    else {
      parts.push(
        `<rect x="${f(lx - 0.3)}" y="${f(lx - 0.3)}" width="${f(box + 0.6)}" height="${f(box + 0.6)}" rx="${f(box * 0.12)}" fill="${style.bg}"/>` +
          `<image href="${escapeXml(style.logo.dataUrl)}" x="${f(lx)}" y="${f(lx)}" width="${f(box)}" height="${f(box)}" preserveAspectRatio="xMidYMid meet"/>`,
      );
    }
  }

  const crisp = shape === 'square' && style.finderShape === 'square';
  return { defs, body: parts.join(''), total, size, shapeRendering: crisp ? 'crispEdges' : 'geometricPrecision', style };
}

/** Self-contained SVG for the styled QR. Throws if `text` is too long for a QR code. */
export function renderSvg(text, style, { size = 512 } = {}) {
  const g = qrGroup(text, style);
  const px = Math.round(Math.min(4096, Math.max(32, Number(size) || 512)));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${g.total} ${g.total}" ` +
    `shape-rendering="${g.shapeRendering}" role="img" aria-label="UPI payment QR code">` +
    (g.defs ? `<defs>${g.defs}</defs>` : '') +
    g.body +
    '</svg>'
  );
}

/** Rewrite the root <svg> width/height (used before rasterising so the canvas scales vectors, not pixels). */
export function setSvgSize(svg, width, height) {
  return svg.replace(/<svg\b[^>]*>/, (tag) =>
    tag.replace(/\swidth="[^"]*"/, ` width="${width}"`).replace(/\sheight="[^"]*"/, ` height="${height}"`),
  );
}
