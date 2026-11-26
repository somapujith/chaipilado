// Small pure helpers for the dashboard (no deps).

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2025-11-12" -> "12 Nov" (parsed by parts so timezones never shift the day). */
export function formatDay(ymd) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  if (!y || !m || !d) return String(ymd);
  return `${d} ${MONTHS[m - 1]}`;
}

/** ISO timestamp -> "just now", "5 min ago", "3 h ago", "yesterday", "4 d ago", "12 Nov", "12 Nov 2024". */
export function relativeTime(iso, now = Date.now()) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const sec = Math.round((now - t) / 1000);
  if (sec < 45) return 'just now';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} h ago`;
  const day = Math.round(hr / 24);
  if (day === 1) return 'yesterday';
  if (day < 7) return `${day} d ago`;
  const d = new Date(t);
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === new Date(now).getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

export function fullDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

/**
 * Three "nice" y-axis ticks (0, step, 2*step) that cover `max`.
 * 90 -> [0, 50, 100]; 1234 -> [0, 1000, 2000]; 0 -> [0, 1, 2]
 */
export function niceTicks(max) {
  if (!(max > 0)) return [0, 1, 2];
  const raw = max / 2;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  return [0, step, step * 2];
}

export const pluralChai = (n) => `${n} chai${n === 1 ? '' : 's'}`;

/** Absolute public URL for a creator page. */
export const pageUrl = (handle) => `${window.location.origin}/${handle}`;

/** Resize an image File to a square JPEG data URL (<= maxChars) via canvas. */
export async function imageToAvatarDataUrl(file, maxChars, edge = 256) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("That file doesn't look like an image."));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error("That file doesn't look like an image.");
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    let size = edge;
    for (let attempt = 0; attempt < 6; attempt++) {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      for (const q of [0.85, 0.7, 0.55]) {
        const out = canvas.toDataURL('image/jpeg', q);
        if (out.length <= maxChars) return out;
      }
      size = Math.round(size * 0.8);
    }
    throw new Error('That image is too detailed to shrink. Try a simpler one.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
