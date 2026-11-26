// Small pure helpers for the creator page (no deps).
import { useEffect } from 'react';

/** Parse an API timestamp. SQLite-style "YYYY-MM-DD HH:MM:SS" (no zone) is treated as UTC. */
function parseDate(input) {
  if (input instanceof Date) return input;
  if (typeof input === 'number') return new Date(input);
  let s = String(input ?? '');
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) s = s.replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) s += 'Z';
  return new Date(s);
}

const plural = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;

/** "just now", "5 minutes ago", "2 hours ago", "yesterday", "3 weeks ago" … */
export function timeAgo(input, now = Date.now()) {
  const t = parseDate(input).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return plural(Math.max(m, 1), 'minute');
  const h = Math.round(s / 3600);
  if (h < 24) return plural(h, 'hour');
  const d = Math.round(s / 86400);
  if (d === 1) return 'yesterday';
  if (d < 7) return plural(d, 'day');
  if (d < 30) return plural(Math.round(d / 7), 'week');
  if (d < 365) return plural(Math.round(d / 30), 'month');
  return plural(Math.round(d / 365), 'year');
}

/** Absolute, locale-friendly date for tooltips. */
export function fullDate(input) {
  const d = parseDate(input);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export function toIso(input) {
  const d = parseDate(input);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** Only http(s) links are ever rendered as anchors (blocks javascript:, data:, …). */
export function safeUrl(url) {
  try {
    const u = new URL(String(url).trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u : null;
  } catch {
    return null;
  }
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Set document.title + meta description while mounted; restore on unmount / change. */
export function usePageMeta(title, description) {
  useEffect(() => {
    if (!title) return undefined;
    const prevTitle = document.title;
    document.title = title;
    let meta = document.head.querySelector('meta[name="description"]');
    const created = !meta;
    const prevContent = meta ? meta.getAttribute('content') : null;
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    if (description) meta.setAttribute('content', description);
    return () => {
      document.title = prevTitle;
      if (created) meta.remove();
      else if (prevContent !== null) meta.setAttribute('content', prevContent);
    };
  }, [title, description]);
}
