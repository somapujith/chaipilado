// Small pure-ish helpers for the support widget / pay dialog.

/** Phone-ish device? (UPI app deep links only make sense there.) Evaluated lazily, browser only. */
export function isMobileDevice() {
  if (typeof navigator === 'undefined') return false;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')) return true;
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

export const clampInt = (n, min, max) => Math.min(max, Math.max(min, Math.trunc(Number(n) || 0)));

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/** Visible, tabbable elements inside `root`, in DOM order. */
export function focusableIn(root) {
  if (!root) return [];
  return Array.from(root.querySelectorAll(FOCUSABLE)).filter(
    (el) => el.getAttribute('aria-hidden') !== 'true' && (el.offsetParent !== null || el === document.activeElement),
  );
}

export const chaiLabel = (n) => `${n} chai`;
