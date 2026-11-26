// Pure module: shared by the React app AND the Node server (no DOM, no React).
// Implements the NPCI UPI Linking Specification deep-link format:
//   upi://pay?pa=<vpa>&pn=<name>&am=<amount>&cu=INR&tn=<note>&tr=<ref>

// A VPA (UPI ID) looks like  name@bank  — handle part: letters, digits, . - _  ; PSP part: letters (+digits)
const VPA_RE = /^[a-zA-Z0-9][a-zA-Z0-9.\-_]{1,255}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;

// Common PSP handles. Unknown ones are allowed (banks keep adding them) but flagged as "unrecognised".
export const KNOWN_PSP_HANDLES = [
  'okaxis', 'okhdfcbank', 'okicici', 'oksbi', 'ybl', 'ibl', 'axl', 'paytm', 'ptyes', 'ptsbi',
  'pthdfc', 'ptaxis', 'upi', 'apl', 'airtel', 'jio', 'sbi', 'hdfcbank', 'icici', 'axisbank',
  'kotak', 'yesbank', 'idfcbank', 'indus', 'pnb', 'boi', 'barodampay', 'cnrb', 'unionbank',
  'federal', 'fbl', 'rbl', 'aubank', 'freecharge', 'fam', 'slice', 'jupiteraxis', 'postbank',
  'okbizaxis', 'waaxis', 'wahdfcbank', 'waicici', 'wasbi', 'abfspay', 'ikwik', 'mbk', 'naviaxis',
];

/** @returns {{valid:boolean, reason?:string, known?:boolean, handle?:string, psp?:string}} */
export function validateVpa(input) {
  const vpa = String(input ?? '').trim();
  if (!vpa) return { valid: false, reason: 'Enter a UPI ID like yourname@okaxis' };
  if (/\s/.test(vpa)) return { valid: false, reason: 'UPI ID cannot contain spaces' };
  if (!vpa.includes('@')) return { valid: false, reason: 'UPI ID must contain @ (e.g. name@okaxis)' };
  if (vpa.split('@').length > 2) return { valid: false, reason: 'UPI ID can only have one @' };
  if (!VPA_RE.test(vpa)) return { valid: false, reason: "That doesn't look like a valid UPI ID" };
  const [handle, psp] = vpa.split('@');
  return { valid: true, handle, psp: psp.toLowerCase(), known: KNOWN_PSP_HANDLES.includes(psp.toLowerCase()) };
}

export const isValidVpa = (v) => validateVpa(v).valid;

export const UPI_MAX_AMOUNT = 100000; // INR per transaction (standard UPI P2P limit)

/** Normalise an amount to a string with max 2 decimals, or '' if absent. Throws RangeError if invalid. */
export function normalizeAmount(amount) {
  if (amount === undefined || amount === null || amount === '') return '';
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) throw new RangeError('Amount must be greater than 0');
  if (n > UPI_MAX_AMOUNT) throw new RangeError(`Amount cannot exceed ₹${UPI_MAX_AMOUNT.toLocaleString('en-IN')}`);
  return (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, '');
}

function enc(v) {
  // encodeURIComponent keeps spaces as %20 (UPI apps reject '+')
  return encodeURIComponent(v).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

/**
 * Build the query string params for a UPI pay request.
 * @param {{pa:string, pn?:string, am?:number|string, tn?:string, tr?:string, cu?:string, mc?:string}} p
 * @returns {string} e.g. "pa=a%40okaxis&pn=Asha&am=30&cu=INR&tn=Chai"
 */
export function buildUpiQuery({ pa, pn, am, tn, tr, mc, cu = 'INR' }) {
  const v = validateVpa(pa);
  if (!v.valid) throw new Error(v.reason);
  const parts = [`pa=${enc(pa.trim())}`];
  if (pn && pn.trim()) parts.push(`pn=${enc(pn.trim().slice(0, 99))}`);
  const amount = normalizeAmount(am);
  if (amount) parts.push(`am=${amount}`);
  if (mc) parts.push(`mc=${enc(mc)}`);
  if (tr) parts.push(`tr=${enc(String(tr).slice(0, 35))}`);
  parts.push(`cu=${enc(cu)}`);
  if (tn && tn.trim()) parts.push(`tn=${enc(tn.trim().slice(0, 80))}`);
  return parts.join('&');
}

/** The universal UPI deep link (also what goes inside the QR code). */
export function buildUpiUri(params) {
  return `upi://pay?${buildUpiQuery(params)}`;
}

/** App-specific deep links so we can offer GPay / PhonePe / Paytm buttons on mobile. */
export function buildUpiAppLinks(params) {
  const q = buildUpiQuery(params);
  return {
    any: `upi://pay?${q}`,
    gpay: `tez://upi/pay?${q}`,
    phonepe: `phonepe://pay?${q}`,
    paytm: `paytmmp://pay?${q}`,
    bhim: `upi://pay?${q}`,
  };
}

export function formatINR(amount, { decimals } = {}) {
  const n = Number(amount) || 0;
  const frac = decimals ?? (Number.isInteger(n) ? 0 : 2);
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: frac, maximumFractionDigits: frac });
}

/** "asha@okaxis" -> "as••@okaxis" for display where we don't want to show the whole ID. */
export function maskVpa(vpa) {
  const [h, p] = String(vpa).split('@');
  if (!p) return vpa;
  return `${h.slice(0, 2)}${'•'.repeat(Math.max(2, h.length - 2))}@${p}`;
}
