// UPI QR engine — public API. Pure JS, no DOM access at import time (safe in Node and the browser).
import { buildUpiUri } from '../upi.js';

export { DEFAULT_STYLE, STYLE_PRESETS, MODULE_SHAPES, FINDER_SHAPES, MAX_LOGO_SCALE, sanitizeStyle, exportFilename } from './style.js';
export { createMatrix } from './matrix.js';
export { renderSvg, qrGroup, chaiMark, escapeXml, setSvgSize } from './svg.js';
export { renderPngBlob, svgToPngBlob, downloadBlob } from './png.js';
export { renderPosterSvg, renderPosterPng, POSTER_THEMES, POSTER_W, POSTER_H } from './poster.js';
export { checkScannability } from './scannability.js';
export { contrastRatio } from './color.js';

/**
 * The text that goes inside the QR: upi://pay?pa=..&pn=..&am=..&cu=INR&tn=..
 * Throws (Error / RangeError) when the VPA or amount is invalid.
 * @param {{pa:string, pn?:string, am?:number|string, tn?:string}} p
 */
export function buildUpiPayload({ pa, pn, am, tn } = {}) {
  return buildUpiUri({ pa, pn, am, tn });
}
