// Browser-only rasterisation helpers. Nothing here touches the DOM at import time.
import { renderSvg, setSvgSize } from './svg.js';
import { sanitizeStyle } from './style.js';

/**
 * Rasterise an SVG string to a PNG Blob via an offscreen canvas.
 * `background` (CSS colour) is painted first; omit for a transparent PNG.
 */
export async function svgToPngBlob(svg, width, height, { background } = {}) {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(setSvgSize(svg, w, h));
  const img = new Image();
  img.decoding = 'async';
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error('Could not rasterise the SVG'));
    img.src = url;
  });
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png');
  });
}

/** Styled QR as a PNG Blob (size x size). */
export async function renderPngBlob(text, style, { size = 1024 } = {}) {
  const s = sanitizeStyle(style);
  const px = Math.round(Math.min(4096, Math.max(32, Number(size) || 1024)));
  return svgToPngBlob(renderSvg(text, s, { size: px }), px, px, { background: s.bg });
}

/** Trigger a file download for a Blob (object URL on a temporary <a>, revoked afterwards). */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
