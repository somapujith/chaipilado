// Input sanitising + validation. Parsers return {value} or throw a 422 with `fields`.
import {
  AVATAR_BGS, CATEGORIES, COVER_THEMES, HANDLE_RE, LIMITS, MAX_CHAIS, MAX_CHAI_PRICE, MIN_CHAI_PRICE, RESERVED_HANDLES,
} from '../../src/lib/constants.js';
import { validateVpa } from '../../src/lib/upi.js';
import { validationError } from './errors.js';

// Zero-width / bidi-override chars are stripped (ZWJ/ZWNJ stay: needed for emoji and Indic scripts).
const INVISIBLE = /[\u{200B}\u{200E}\u{200F}\u{202A}-\u{202E}\u{2060}-\u{2064}\u{2066}-\u{2069}\u{00AD}\u{180E}\u{FEFF}\u{E0000}-\u{E007F}]/gu;
const CONTROL_ALL = /[\p{Cc}\p{Zl}\p{Zp}]/gu;
const CONTROL_KEEP_NL = /[\u{0}-\u{9}\u{B}-\u{1F}\u{7F}-\u{9F}\p{Zl}\p{Zp}]/gu;

export const cleanLine = (s) =>
  String(s).normalize('NFC').replace(INVISIBLE, '').replace(CONTROL_ALL, ' ').replace(/\s+/g, ' ').trim();

export function cleanBlock(s) {
  return String(s).normalize('NFC').replace(/\r\n?/g, '\n').replace(INVISIBLE, '').replace(CONTROL_KEEP_NL, ' ')
    .replace(/[ \t\f\v]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

const len = (s) => [...s].length; // code points, so emoji count as one

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const IMG_RE = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** The base64 payload must start with the real PNG / JPEG / WebP signature, not just claim the MIME type. */
function hasImageMagic(dataUrl) {
  const comma = dataUrl.indexOf(',');
  const head = Buffer.from(dataUrl.slice(comma + 1, comma + 33), 'base64');
  const png = head.length >= 8 && head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const jpeg = head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const webp = head.length >= 12 && head.subarray(0, 4).toString('latin1') === 'RIFF' && head.subarray(8, 12).toString('latin1') === 'WEBP';
  return png || jpeg || webp;
}

// Passwords so common they are guessed first. (A full breach-list check is out of scope.)
const COMMON_PASSWORDS = new Set([
  'password', 'password1', '12345678', '123456789', '1234567890', 'qwertyui', 'qwertyuiop', '11111111',
  'iloveyou', '00000000', 'abcd1234', 'abc12345', 'password12', 'passw0rd',
]);

function bodyObject(body) {
  if (!isObject(body)) throw validationError({ _: 'Send a JSON object.' }, 'Send a JSON object.');
  return body;
}

/** Reads a text field; records an error in `fields` and returns undefined when invalid. */
function text(src, key, fields, { max, min = 0, multiline = false, label = key } = {}) {
  const raw = src[key];
  if (typeof raw !== 'string') { fields[key] = `${label} must be text.`; return undefined; }
  const v = multiline ? cleanBlock(raw) : cleanLine(raw);
  if (len(v) < min) { fields[key] = min <= 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`; return undefined; }
  if (len(v) > max) { fields[key] = `${label} must be at most ${max} characters.`; return undefined; }
  return v;
}

const finish = (fields, value) => {
  if (Object.keys(fields).length) throw validationError(fields);
  return value;
};

// ---------- handle ----------
export function checkHandle(raw) {
  const handle = String(raw ?? '').trim().toLowerCase();
  if (!HANDLE_RE.test(handle)) return { ok: false, reason: 'invalid', handle };
  if (RESERVED_HANDLES.includes(handle)) return { ok: false, reason: 'reserved', handle };
  return { ok: true, handle };
}

export const HANDLE_MESSAGES = {
  invalid: 'Handle must be 3-24 characters: lowercase letters, digits or underscore, starting with a letter.',
  reserved: 'That handle is reserved. Please pick another.',
  taken: 'That handle is already taken.',
};

// ---------- field validators (return value | undefined, record errors) ----------
function avatarField(v, fields) {
  if (isObject(v) && v.kind === 'emoji') {
    const emoji = typeof v.emoji === 'string' ? cleanLine(v.emoji) : '';
    if (!emoji || emoji.length > 16 || /[A-Za-z0-9<>&"']/.test(emoji)) { fields.avatar = 'Pick an emoji for your avatar.'; return undefined; }
    const bg = typeof v.bg === 'string' && HEX_RE.test(v.bg) ? v.bg : AVATAR_BGS[0];
    return { kind: 'emoji', emoji, bg };
  }
  if (isObject(v) && v.kind === 'image') {
    if (typeof v.dataUrl !== 'string' || !IMG_RE.test(v.dataUrl)) { fields.avatar = 'Avatar must be a PNG, JPEG or WebP image.'; return undefined; }
    if (v.dataUrl.length > LIMITS.avatarDataUrl) { fields.avatar = 'That image is too large. Try a smaller one.'; return undefined; }
    if (!hasImageMagic(v.dataUrl)) { fields.avatar = 'That file is not a real PNG, JPEG or WebP image.'; return undefined; }
    return { kind: 'image', dataUrl: v.dataUrl };
  }
  fields.avatar = 'Invalid avatar.';
  return undefined;
}

function linksField(v, fields) {
  if (!Array.isArray(v)) { fields.links = 'Links must be a list.'; return undefined; }
  const out = [];
  for (const item of v) {
    if (!isObject(item)) { fields.links = 'Each link needs a label and URL.'; return undefined; }
    const rawUrl = typeof item.url === 'string' ? cleanLine(item.url) : '';
    const rawLabel = typeof item.label === 'string' ? cleanLine(item.label) : '';
    if (!rawUrl && !rawLabel) continue; // blank row from the form
    let url;
    try { url = new URL(rawUrl); } catch { url = null; }
    if (!url || !/^https?:$/.test(url.protocol) || rawUrl.length > 300) {
      fields.links = 'Link URLs must start with http:// or https://';
      return undefined;
    }
    if (url.username || url.password) { // https://paypal.com@evil.example/ style lookalikes
      fields.links = 'Link URLs cannot contain a username or password.';
      return undefined;
    }
    const label = rawLabel || url.hostname.replace(/^www\./, '');
    if (len(label) > 40) { fields.links = 'Link labels must be at most 40 characters.'; return undefined; }
    out.push({ label, url: url.href });
  }
  if (out.length > LIMITS.links) { fields.links = `You can add up to ${LIMITS.links} links.`; return undefined; }
  return out;
}

function upiField(v, fields) {
  if (v === null || v === '') return null;
  if (typeof v !== 'string') { fields.upiId = 'Enter a UPI ID like yourname@okaxis'; return undefined; }
  const r = validateVpa(v);
  if (!r.valid) { fields.upiId = r.reason; return undefined; }
  return v.trim();
}

function priceField(v, fields) {
  const n = typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v) : v;
  if (!Number.isInteger(n) || n < MIN_CHAI_PRICE || n > MAX_CHAI_PRICE) {
    fields.chaiPrice = `Chai price must be a whole number between ₹${MIN_CHAI_PRICE} and ₹${MAX_CHAI_PRICE}.`;
    return undefined;
  }
  return n;
}

// ---------- parsers ----------
export function parseSignup(body) {
  const b = bodyObject(body);
  const fields = {};
  const out = {};

  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  if (!EMAIL_RE.test(email) || email.length > 254) fields.email = 'Enter a valid email address.';
  else out.email = email;

  if (typeof b.password !== 'string' || b.password.length < 8) fields.password = 'Password must be at least 8 characters.';
  else if (b.password.length > 200) fields.password = 'Password is too long.';
  else if (COMMON_PASSWORDS.has(b.password.toLowerCase())) fields.password = 'That password is too common. Pick something harder to guess.';
  else out.password = b.password;

  const h = checkHandle(b.handle);
  if (!h.ok) fields.handle = HANDLE_MESSAGES[h.reason];
  else out.handle = h.handle;

  out.name = text(b, 'name', fields, { max: LIMITS.name, min: 1, label: 'Name' });
  return finish(fields, out);
}

export function parseProfilePatch(body) {
  const b = bodyObject(body);
  const fields = {};
  const set = {};
  const has = (k) => Object.hasOwn(b, k) && b[k] !== undefined;

  if (has('name')) set.name = text(b, 'name', fields, { max: LIMITS.name, min: 1, label: 'Name' });
  if (has('tagline')) set.tagline = text(b, 'tagline', fields, { max: LIMITS.tagline, label: 'Tagline' });
  if (has('about')) set.about = text(b, 'about', fields, { max: LIMITS.about, multiline: true, label: 'About' });
  if (has('thankYou')) set.thank_you = text(b, 'thankYou', fields, { max: LIMITS.thankYou, multiline: true, label: 'Thank-you message' });
  if (has('upiId')) set.upi_id = upiField(b.upiId, fields);
  if (has('avatar')) { const a = avatarField(b.avatar, fields); if (a) set.avatar_json = JSON.stringify(a); }
  if (has('cover')) {
    if (COVER_THEMES.includes(b.cover)) set.cover = b.cover; else fields.cover = 'Unknown cover theme.';
  }
  if (has('category')) {
    if (CATEGORIES.includes(b.category)) set.category = b.category; else fields.category = 'Unknown category.';
  }
  if (has('chaiPrice')) set.chai_price = priceField(b.chaiPrice, fields);
  if (has('links')) { const l = linksField(b.links, fields); if (l) set.links_json = JSON.stringify(l); }
  if (b.onboardingCompleted === true) set.onboarding_completed = 1;
  if (b.markShared === true) set.shared_marked = 1;

  for (const k of Object.keys(set)) if (set[k] === undefined) delete set[k];
  return finish(fields, set);
}

export function parseSupportInput(body) {
  const b = bodyObject(body);
  const fields = {};
  const out = { name: '', message: '', isPrivate: false };

  const chais = typeof b.chais === 'string' && /^\d+$/.test(b.chais) ? Number(b.chais) : b.chais;
  if (!Number.isInteger(chais) || chais < 1 || chais > MAX_CHAIS) fields.chais = `Choose between 1 and ${MAX_CHAIS} chais.`;
  else out.chais = chais;

  if (b.name != null && b.name !== '') out.name = text(b, 'name', fields, { max: LIMITS.supporterName, label: 'Name' }) ?? '';
  if (b.message != null && b.message !== '') out.message = text(b, 'message', fields, { max: LIMITS.message, multiline: true, label: 'Message' }) ?? '';
  if (b.isPrivate != null) {
    if (typeof b.isPrivate !== 'boolean') fields.isPrivate = 'isPrivate must be true or false.';
    else out.isPrivate = b.isPrivate;
  }
  return finish(fields, out);
}

export function parsePasswordChange(body) {
  const b = bodyObject(body);
  const fields = {};
  if (typeof b.currentPassword !== 'string' || !b.currentPassword) fields.currentPassword = 'Enter your current password.';
  if (typeof b.newPassword !== 'string' || b.newPassword.length < 8) fields.newPassword = 'New password must be at least 8 characters.';
  else if (b.newPassword.length > 200) fields.newPassword = 'Password is too long.';
  return finish(fields, { currentPassword: b.currentPassword, newPassword: b.newPassword });
}

export function parseLogin(body) {
  const b = bodyObject(body);
  const fields = {};
  const identifier = typeof b.identifier === 'string' ? b.identifier.trim().toLowerCase() : '';
  if (!identifier || identifier.length > 254) fields.identifier = 'Enter your email or handle.';
  if (typeof b.password !== 'string' || !b.password || b.password.length > 200) fields.password = 'Enter your password.';
  return finish(fields, { identifier, password: b.password });
}

export const parsePaginationInt = (v, def, min, max) => {
  const n = Number.parseInt(v, 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
};
