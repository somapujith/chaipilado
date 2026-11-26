// Pure-ish helpers for the onboarding wizard + login (no JSX).
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api.js';
import {
  AVATAR_BGS, AVATAR_EMOJIS, COVER_THEMES, DEFAULT_CHAI_PRICE, HANDLE_RE, LIMITS, RESERVED_HANDLES,
} from '@/lib/constants.js';

export const STEPS = [
  { id: 'claim', label: 'Claim link' },
  { id: 'account', label: 'Account' },
  { id: 'story', label: 'Your story' },
  { id: 'upi', label: 'UPI' },
  { id: 'live', label: 'Live' },
];

/* ---------------- sessionStorage progress (never the password) ---------------- */
const KEY = 'cpd.onboarding.v1';

export function loadProgress() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (!raw || typeof raw !== 'object') return {};
    return {
      handle: typeof raw.handle === 'string' ? sanitiseHandle(raw.handle) : '',
      name: typeof raw.name === 'string' ? raw.name.slice(0, LIMITS.name) : '',
      step: Number.isInteger(raw.step) ? raw.step : 1,
    };
  } catch {
    return {};
  }
}

export function saveProgress({ handle, name, step }) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ handle, name, step })); } catch { /* storage blocked */ }
}

export function clearProgress() {
  try { sessionStorage.removeItem(KEY); } catch { /* storage blocked */ }
}

/* ---------------- handle ---------------- */
export function sanitiseHandle(input) {
  return String(input ?? '')
    .toLowerCase()
    .replace(/^.*\//, '') // pasted "chaipilado.in/asha" -> "asha"
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 24);
}

/** Instant, client-side verdict. Returns null when the handle needs a server check. */
export function handleProblem(handle) {
  if (!handle) return { status: 'idle' };
  if (handle.length < 3) return { status: 'invalid', reason: 'Needs at least 3 characters.' };
  if (!/^[a-z]/.test(handle)) return { status: 'invalid', reason: 'Start with a letter (a–z).' };
  if (!HANDLE_RE.test(handle)) return { status: 'invalid', reason: 'Use 3–24 letters, numbers or underscores.' };
  if (RESERVED_HANDLES.includes(handle)) return { status: 'reserved', reason: 'That one is reserved for ChaiPilaDo itself.' };
  return null;
}

export function handleSuggestions(handle) {
  const base = handle.replace(/^the/, '');
  const list = [`${handle}_chai`, `${handle}01`, `the${base}`].map((h) => h.slice(0, 24));
  return [...new Set(list)].filter((h) => h !== handle && HANDLE_RE.test(h) && !RESERVED_HANDLES.includes(h));
}

/** Debounced (350ms) live availability. Returns {status, reason, retry}. */
export function useHandleAvailability(handle) {
  const [remote, setRemote] = useState({ handle: '', status: 'idle' });
  const [tick, setTick] = useState(0);
  const local = handleProblem(handle);

  useEffect(() => {
    if (local) return undefined;
    const ac = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await api.handleAvailable(handle, ac.signal);
        setRemote({ handle, status: r.available ? 'available' : r.reason || 'taken' });
      } catch (e) {
        if (ac.signal.aborted || e?.name === 'AbortError') return;
        setRemote({ handle, status: 'error' });
      }
    }, 350);
    return () => { clearTimeout(t); ac.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle, tick, !!local]);

  const retry = useCallback(() => { setRemote({ handle: '', status: 'idle' }); setTick((n) => n + 1); }, []);
  if (local) return { ...local, retry };
  if (remote.handle !== handle) return { status: 'checking', retry };
  return { status: remote.status, retry };
}

/* ---------------- password strength (no library) ---------------- */
const COMMON = /^(password|passw0rd|12345678|123456789|1234567890|qwertyui|qwerty123|iloveyou|letmein1|welcome1|admin123|chaipilado|abcd1234|11111111|00000000)/i;
const LABELS = ['', 'Weak', 'Okay', 'Good', 'Strong'];

export function passwordStrength(pw) {
  if (!pw) return { score: 0, label: '', tip: '' };
  if (pw.length < 8) return { score: 1, label: 'Too short', tip: `${8 - pw.length} more character${8 - pw.length === 1 ? '' : 's'} to go.` };
  if (COMMON.test(pw) || new Set(pw).size <= 3) return { score: 1, label: 'Too easy to guess', tip: 'Avoid common words and repeated characters.' };
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  const pts = (pw.length >= 12 ? 1 : 0) + (pw.length >= 16 ? 1 : 0) + (kinds - 1);
  const score = pts === 0 ? 1 : pts === 1 ? 2 : pts <= 3 ? 3 : 4;
  let tip = '';
  if (score < 4) tip = kinds < 3 ? 'Mix in capitals, numbers or a symbol.' : 'A longer password is even better.';
  return { score, label: LABELS[score], tip };
}

/* ---------------- avatar ---------------- */
export const ACCEPTED_IMAGES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("We couldn't read that image. Try another file."));
    img.src = src;
  });
}

/** Validate, centre-crop to a square, downscale to 256px and return a JPEG data URL within LIMITS.avatarDataUrl. */
export async function processAvatarFile(file) {
  if (!ACCEPTED_IMAGES.includes(file.type)) throw new Error('Please choose a PNG, JPG or WebP image.');
  if (file.size > MAX_PHOTO_BYTES) throw new Error('That photo is over 5 MB. Try a smaller one.');
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) throw new Error("We couldn't read that image. Try another file.");
    const side = Math.min(w, h);
    const sx = (w - side) / 2;
    const sy = (h - side) / 2;
    for (const size of [256, 192, 128]) {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Your browser cannot process images here.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      for (let q = 0.85; q >= 0.35; q -= 0.1) {
        const data = canvas.toDataURL('image/jpeg', q);
        if (data.length <= LIMITS.avatarDataUrl) return data;
      }
    }
    throw new Error("We couldn't shrink that photo enough. Try a different one.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ---------------- form <-> creator ---------------- */
export function blankForm() {
  return {
    handle: '', name: '',
    emoji: AVATAR_EMOJIS[0], bg: AVATAR_BGS[0], photo: null,
    tagline: '', about: '', category: '', cover: COVER_THEMES[0],
    upiId: '', chaiPrice: DEFAULT_CHAI_PRICE,
  };
}

export function avatarFromForm(f) {
  return f.photo ? { kind: 'image', dataUrl: f.photo } : { kind: 'emoji', emoji: f.emoji, bg: f.bg };
}

export function formFromCreator(c) {
  const base = blankForm();
  const a = c.avatar;
  return {
    ...base,
    handle: c.handle || '',
    name: c.name || '',
    emoji: a?.kind === 'emoji' && AVATAR_EMOJIS.includes(a.emoji) ? a.emoji : base.emoji,
    bg: a?.kind === 'emoji' && AVATAR_BGS.includes(a.bg) ? a.bg : base.bg,
    photo: a?.kind === 'image' ? a.dataUrl : null,
    tagline: c.tagline || '',
    about: c.about || '',
    category: c.category || '',
    cover: COVER_THEMES.includes(c.cover) ? c.cover : base.cover,
    upiId: c.upiId || '',
    chaiPrice: c.chaiPrice || base.chaiPrice,
  };
}

/** Where a signed-in but unfinished creator should resume. */
export function resumeStep(c) {
  if (c.upiId) return 5;
  if (c.tagline || c.about) return 4;
  return 3;
}

/* ---------------- misc ---------------- */
/** Only same-site relative paths. */
export function safeNext(next) {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : null;
}

export function errorMessage(err) {
  if (!err) return '';
  if (err.status === 0 || err.code === 'network') return "Can't reach the server. Check your connection and try again.";
  if (err.status === 429) return 'Too many attempts. Please wait a minute and try again.';
  if (err.status >= 500) return 'Something went wrong on our side. Please try again in a moment.';
  return err.message || 'Something went wrong. Please try again.';
}

/** Ref for an error banner: when `banner` becomes non-empty the banner takes focus (tabIndex -1 + role=alert). */
export function useBannerFocus(banner) {
  const ref = useRef(null);
  useEffect(() => { if (banner) ref.current?.focus(); }, [banner]);
  return ref;
}

/** Once React has rendered the errors, move focus to the first field flagged invalid inside `root` (an element or ref). */
export function focusFirstInvalid(root) {
  requestAnimationFrame(() => {
    const el = root && 'current' in root ? root.current : root;
    el?.querySelector('[aria-invalid="true"]')?.focus();
  });
}
