import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api.js';
import { formatINR } from '@/lib/upi.js';
import { toast } from '@/components/ui/toast.jsx';
import Icon from './Icons.jsx';
import { useDash } from './ctx.js';
import { fullDateTime, pluralChai, relativeTime } from './helpers.js';

export const STATUS_META = {
  pending: { label: 'Not paid yet', cls: '', mark: '…' },
  claimed: { label: 'Awaiting you', cls: 'chip--yellow', mark: '•' },
  confirmed: { label: 'Confirmed', cls: 'chip--green', mark: '✓' },
  rejected: { label: 'Rejected', cls: 'chip--red', mark: '✕' },
};

const rowId = (id) => `sup-${id}`;
const firstControl = (el) => el && (el.querySelector('button:not([aria-disabled="true"]), a[href]') || el);

/**
 * After a moderation action removes the focused button (or the whole row), keep keyboard focus in the list:
 * the same row (status changed in place), else the next row's primary control, else the previous one, else the empty state.
 */
function keepFocus(item) {
  const row = document.getElementById(rowId(item.id));
  if (!row || !row.contains(document.activeElement)) return;
  const nextId = row.nextElementSibling?.id;
  const prevId = row.previousElementSibling?.id;
  setTimeout(() => {
    const own = document.getElementById(rowId(item.id));
    const target = own
      || firstControl(nextId && document.getElementById(nextId))
      || firstControl(prevId && document.getElementById(prevId))
      || document.querySelector('.dash-state__title')
      || document.getElementById('dash-content');
    if (!target) return;
    if (!/^(BUTTON|A)$/.test(target.tagName)) target.tabIndex = -1;
    target.focus();
  }, 0);
}

/**
 * Optimistic confirm / reject. `update(item, nextStatus)` must apply the change to the caller's list and
 * return an `undo()` function used when the request fails.
 */
export function useModeration(update) {
  const { applyStats, reloadStats } = useDash();
  const busyRef = useRef(new Set());
  const [busy, setBusy] = useState(() => new Set());

  const run = useCallback(async (item, action) => {
    if (busyRef.current.has(item.id)) return;
    busyRef.current.add(item.id);
    setBusy(new Set(busyRef.current));
    const next = action === 'confirm' ? 'confirmed' : 'rejected';
    const wasClaimed = item.status === 'claimed';
    keepFocus(item);
    const undo = update(item, next);
    applyStats((s) => ({
      ...s,
      awaitingConfirmation: Math.max(0, s.awaitingConfirmation - (wasClaimed ? 1 : 0)),
      ...(action === 'confirm'
        ? {
            confirmedAmount: s.confirmedAmount + item.amount,
            confirmedChais: s.confirmedChais + item.chais,
            thisMonthAmount: s.thisMonthAmount + item.amount,
          }
        : {}),
    }));
    try {
      await api.me[action](item.id);
      const who = item.rawName || 'an anonymous supporter';
      toast(action === 'confirm' ? `Confirmed ${formatINR(item.amount)} from ${who}. Shabaash!` : 'Marked as rejected', action === 'confirm' ? 'success' : 'info');
    } catch (e) {
      undo();
      toast(e?.message || "Couldn't update that. Please try again.", 'error');
    } finally {
      busyRef.current.delete(item.id);
      setBusy(new Set(busyRef.current));
      reloadStats();
    }
  }, [update, applyStats, reloadStats]);

  return {
    busy,
    confirm: (item) => run(item, 'confirm'),
    reject: (item) => run(item, 'reject'),
  };
}

export default function SupportRow({ item, busy, onConfirm, onReject, compact = false }) {
  const [asking, setAsking] = useState(false);
  const rejectRef = useRef(null);
  const cancelledRef = useRef(false);
  useEffect(() => {
    if (!asking && cancelledRef.current) { cancelledRef.current = false; rejectRef.current?.focus(); }
  }, [asking]);
  const meta = STATUS_META[item.status] || STATUS_META.pending;
  const actionable = item.status === 'claimed' || item.status === 'pending';
  const anonymous = !item.rawName;
  const display = item.rawName || 'Anonymous';

  return (
    <li id={rowId(item.id)} className={`dash-sup${busy ? ' is-busy' : ''}`} aria-busy={busy || undefined}>
      <span className="dash-sup__ava" aria-hidden="true">{anonymous ? '?' : display[0].toUpperCase()}</span>
      <div className="dash-sup__body">
        <div className="dash-sup__head">
          <strong className="dash-sup__name">{display}</strong>
          {anonymous && <span className="dash-tag">anonymous</span>}
          <span className={`chip dash-chip ${meta.cls}`}><span aria-hidden="true">{meta.mark}</span> {meta.label}</span>
        </div>
        <p className="dash-sup__meta">
          <span aria-hidden="true">☕</span> {pluralChai(item.chais)} · <strong>{formatINR(item.amount)}</strong> ·{' '}
          <time dateTime={item.createdAt} title={fullDateTime(item.createdAt)}>{relativeTime(item.createdAt)}</time>
        </p>
        {item.message && (
          <blockquote className="dash-sup__msg">
            {item.isPrivate && <span className="dash-tag dash-tag--private" title="Only you can see this message">private</span>}
            {item.message}
          </blockquote>
        )}
        {!item.message && item.isPrivate && <span className="dash-tag dash-tag--private">private message</span>}
      </div>
      {actionable && !compact && (
        <div className="dash-sup__actions">
          {asking ? (
            <div className="dash-sure" role="group" aria-label={`Reject support from ${display}`}>
              <span className="dash-sure__q">Sure?</span>
              <button type="button" className="btn btn--kulhad btn--sm" aria-disabled={busy || undefined} onClick={() => { if (busy) return; setAsking(false); onReject(item); }}>Yes, reject</button>
              <button type="button" className="btn btn--white btn--sm" autoFocus onClick={() => { cancelledRef.current = true; setAsking(false); }}>Cancel</button>
            </div>
          ) : (
            <>
              <button type="button" className="btn btn--sm dash-act" aria-disabled={busy || undefined} onClick={() => { if (!busy) onConfirm(item); }} aria-label={`Confirm ${formatINR(item.amount)} from ${display}`}>
                <Icon name="check" size={18} /> Confirm
              </button>
              <button type="button" ref={rejectRef} className="btn btn--white btn--sm dash-act" aria-disabled={busy || undefined} onClick={() => { if (!busy) setAsking(true); }} aria-label={`Reject support from ${display}`}>
                <Icon name="x" size={18} /> Reject
              </button>
            </>
          )}
        </div>
      )}
      {actionable && compact && item.status === 'claimed' && (
        <div className="dash-sup__actions">
          <button type="button" className="btn btn--sm dash-act" aria-disabled={busy || undefined} onClick={() => { if (!busy) onConfirm(item); }} aria-label={`Confirm ${formatINR(item.amount)} from ${display}`}>
            <Icon name="check" size={18} /> Confirm
          </button>
        </div>
      )}
    </li>
  );
}
