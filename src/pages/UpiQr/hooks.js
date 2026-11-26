import { useEffect, useState } from 'react';
import { validateVpa, normalizeAmount } from '@/lib/upi.js';
import { buildUpiPayload } from '@/lib/upiqr/index.js';

export const STORAGE_KEY = 'chaipilado.upiqr.v1';
export const MAX_RECENT = 5;
export const NOTE_MAX = 80;
export const NAME_MAX = 99;
export const EMPTY_FORM = { pa: '', pn: '', am: '', tn: '' };
export const DEFAULT_POSTER = { theme: 'chai', headline: '', paper: 'A5' };

/* ---------- localStorage (never throws) ---------- */
export function readStore() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : null;
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

function stripImages(recent) {
  return recent.map((r) => (r.style?.logo?.kind === 'image' ? { ...r, style: { ...r.style, logo: null } } : r));
}

export function writeStore(data) {
  const attempts = [data, { ...data, recent: stripImages(data.recent || []) }, { ...data, recent: [], style: { ...data.style, logo: null } }];
  for (const d of attempts) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
      return true;
    } catch {
      /* quota / private mode — try a smaller payload */
    }
  }
  return false;
}

/* ---------- small hooks ---------- */
export function useDebounced(value, ms = 120) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function detectMobile() {
  if (typeof window === 'undefined') return false;
  const ua = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  const coarse = !!window.matchMedia?.('(pointer: coarse)').matches;
  return ua || (coarse && window.innerWidth <= 900);
}

export function useIsMobile() {
  const [m, setM] = useState(detectMobile);
  useEffect(() => {
    const mq = window.matchMedia?.('(pointer: coarse)');
    if (!mq) return undefined;
    const h = () => setM(detectMobile());
    mq.addEventListener?.('change', h);
    return () => mq.removeEventListener?.('change', h);
  }, []);
  return m;
}

/* ---------- form analysis ---------- */
export function cleanAmountInput(raw) {
  let v = String(raw).replace(/[^\d.]/g, '');
  const i = v.indexOf('.');
  if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '').slice(0, 2);
  return v.slice(0, 9);
}

export function analyzeForm(form) {
  const pa = form.pa.trim();
  const vpa = validateVpa(pa);
  let amount = '';
  let amountError = '';
  const am = form.am.trim();
  if (am && !/^\d*\.?\d+$|^\d+\.$/.test(am)) amountError = 'Use digits only, like 50 or 49.50';
  else {
    try {
      amount = normalizeAmount(am);
    } catch (e) {
      amountError = e.message;
    }
  }
  let payload = '';
  let buildError = '';
  if (vpa.valid && !amountError) {
    try {
      payload = buildUpiPayload({ pa, pn: form.pn.trim(), am: amount, tn: form.tn.trim() });
    } catch (e) {
      buildError = e.message || 'Could not build the UPI link';
    }
  }
  return { pa, vpa, amount, amountError, payload, buildError, ready: !!payload };
}

/* ---------- deep links ---------- */
export function readQueryPrefill(search) {
  try {
    const p = new URLSearchParams(search);
    const out = {};
    let any = false;
    for (const [k, max] of [['pa', 150], ['pn', NAME_MAX], ['am', 9], ['tn', NOTE_MAX]]) {
      const v = p.get(k);
      if (v !== null && v.trim() !== '') {
        out[k] = k === 'am' ? cleanAmountInput(v) : v.trim().slice(0, max);
        any = true;
      }
    }
    return any ? out : null;
  } catch {
    return null;
  }
}

export function parseUpiLink(text) {
  if (!/^upi:\/\/pay\?/i.test(text)) return null;
  try {
    const p = new URLSearchParams(text.slice(text.indexOf('?') + 1));
    return {
      pa: (p.get('pa') || '').trim().slice(0, 150),
      pn: (p.get('pn') || '').trim().slice(0, NAME_MAX),
      am: cleanAmountInput(p.get('am') || ''),
      tn: (p.get('tn') || '').trim().slice(0, NOTE_MAX),
    };
  } catch {
    return null;
  }
}

export function shareUrl(form) {
  const p = new URLSearchParams();
  for (const k of ['pa', 'pn', 'am', 'tn']) if (form[k]?.trim()) p.set(k, form[k].trim());
  return `${window.location.origin}/tools/upi-qr?${p.toString()}`;
}

/* ---------- images ---------- */
export const svgDataUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** Read an image file and downscale it (longest side <= max) to a PNG data URL. */
export function fileToLogoDataUrl(file, max = 256) {
  return new Promise((resolve, reject) => {
    if (!file || !String(file.type).startsWith('image/')) return reject(new Error('Please choose an image (PNG, JPG, SVG or WebP).'));
    if (file.size > 8 * 1024 * 1024) return reject(new Error('That image is over 8 MB. Pick a smaller one.'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const w = img.naturalWidth || max;
      const h = img.naturalHeight || max;
      const scale = Math.min(max / Math.max(w, h), 1) || 1;
      const cw = Math.max(1, Math.round(w * scale));
      const ch = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Your browser could not process that image.'));
      ctx.drawImage(img, 0, 0, cw, ch);
      try {
        resolve(canvas.toDataURL('image/png'));
      } catch {
        reject(new Error('Could not read that image.'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not open that image. Try a PNG or JPG.'));
    };
    img.src = url;
  });
}

export const canCopyImage = () => typeof window !== 'undefined' && 'ClipboardItem' in window && !!navigator.clipboard?.write;

export function copyImage(blobOrPromise) {
  // Passing a promise keeps Safari happy (it needs the write() call inside the user gesture).
  return navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blobOrPromise })]);
}

/* ---------- printing ---------- */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function printInIframe(html) {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.tabIndex = -1;
  iframe.title = 'Print';
  iframe.style.cssText = 'position:fixed;left:-9999px;top:0;width:210mm;height:297mm;border:0;opacity:0;pointer-events:none';
  iframe.onload = () => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } finally {
      setTimeout(() => iframe.remove(), 60000);
    }
  };
  iframe.srcdoc = html;
  document.body.appendChild(iframe);
}

const PAGE_CSS = 'html,body{margin:0;padding:0;background:#fff;color:#1f1410;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}';

export function posterPrintHtml(svg, paper = 'A5') {
  const [w, h] = paper === 'A4' ? ['210mm', '297mm'] : ['148mm', '210mm'];
  return `<!doctype html><html><head><meta charset="utf-8"><title>Scan &amp; Pay poster</title><style>@page{size:${paper} portrait;margin:0}${PAGE_CSS}svg{display:block;width:${w};height:${h}}</style></head><body>${svg}</body></html>`;
}

export function qrPrintHtml(svg, { name, upiId }) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>UPI QR</title><style>@page{size:A5 portrait;margin:12mm}${PAGE_CSS}body{text-align:center;padding-top:14mm}h1{font-size:26pt;margin:0 0 6mm}p{font-size:13pt;margin:4mm 0}svg{display:block;margin:0 auto;width:110mm;height:110mm}</style></head><body><h1>Scan &amp; Pay</h1>${svg}${name ? `<p><strong>${esc(name)}</strong></p>` : ''}<p>${esc(upiId)}</p><p style="font-size:10pt">Open any UPI app, tap Scan, point at this code.</p></body></html>`;
}

/* ---------- recents ---------- */
export function makeRecent(form, style, poster) {
  const keepLogo = style.logo?.kind !== 'image' || (style.logo.dataUrl || '').length <= 60000;
  return {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(),
    form: { pa: form.pa.trim(), pn: form.pn.trim(), am: form.am.trim(), tn: form.tn.trim() },
    style: keepLogo ? style : { ...style, logo: null },
    poster,
  };
}

export const recentKey = (r) => JSON.stringify([r.form, r.style]);
