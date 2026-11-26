import { useCallback, useEffect, useRef, useState } from 'react';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import { api } from '@/lib/api.js';
import { formatINR } from '@/lib/upi.js';
import { fullDate, timeAgo, toIso } from './utils.js';

const PAGE = 20;

function Cups({ n }) {
  const shown = Math.min(Math.max(n, 1), 5);
  return (
    <span className="creator-cups" aria-hidden="true">
      {Array.from({ length: shown }, (_, i) => <span key={i} className="creator-cups__cup">☕</span>)}
      {n > 1 && <span className="creator-cups__x">×{n}</span>}
    </span>
  );
}

function SupportRow({ s }) {
  const n = Number(s.chais) || 1;
  return (
    <li className={`creator-support${s.isNew ? ' is-new' : ''}`} data-support-id={s.id} tabIndex={-1}>
      <Cups n={n} />
      <div className="creator-support__body">
        <p className="creator-support__line">
          <strong className="creator-support__name">{s.name || 'Someone'}</strong>
          <span> bought {n} chai</span>
          <span className="creator-support__amount"> · {formatINR(s.amount)}</span>
        </p>
        <p className="creator-support__meta">
          <time dateTime={toIso(s.createdAt)} title={fullDate(s.createdAt)}>{timeAgo(s.createdAt)}</time>
          {s.confirmed && (
            <span className="creator-confirmed" title="The creator confirmed receiving this chai">
              <span aria-hidden="true">✓</span> confirmed
            </span>
          )}
        </p>
        {s.message && <blockquote className="creator-bubble">{s.message}</blockquote>}
      </div>
    </li>
  );
}

function FeedSkeleton() {
  return (
    <ul className="creator-feed" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="creator-support creator-support--skeleton">
          <span className="skeleton creator-sk creator-sk--cups" />
          <div className="creator-support__body">
            <div className="skeleton creator-sk creator-sk--line creator-sk--half" />
            {i % 2 === 0 && <div className="skeleton creator-sk creator-sk--bubble" />}
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * Recent chai feed. `optimistic` = supports the viewer just made (prepended until the server list includes them).
 * Remounted per creator via key, so no stale state across handle changes.
 */
export default function SupportFeed({ handle, name, optimistic, onBuy }) {
  const [phase, setPhase] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [tick, setTick] = useState(0);
  const [more, setMore] = useState({ loading: false, error: null });
  const moreAc = useRef(null);
  const focusId = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    const ac = new AbortController();
    setPhase('loading');
    setError(null);
    api.creators
      .supports(handle, { limit: PAGE, offset: 0 }, ac.signal)
      .then((r) => {
        if (ac.signal.aborted) return;
        setItems(Array.isArray(r?.items) ? r.items : []);
        setTotal(Number(r?.total) || 0);
        setPhase('ready');
      })
      .catch((e) => {
        if (ac.signal.aborted || e?.name === 'AbortError') return;
        setError(e);
        setPhase('error');
      });
    return () => ac.abort();
  }, [handle, tick]);

  useEffect(() => () => moreAc.current?.abort(), []);

  const loadMore = useCallback(async () => {
    moreAc.current?.abort();
    const ac = new AbortController();
    moreAc.current = ac;
    setMore({ loading: true, error: null });
    try {
      const r = await api.creators.supports(handle, { limit: PAGE, offset: items.length }, ac.signal);
      if (ac.signal.aborted) return;
      const incoming = Array.isArray(r?.items) ? r.items : [];
      const seen = new Set(items.map((i) => i.id));
      const fresh = incoming.filter((i) => !seen.has(i.id));
      if (fresh.length) focusId.current = fresh[0].id;
      setItems((cur) => [...cur, ...fresh]);
      setTotal(Number(r?.total) || total);
      setMore({ loading: false, error: null });
      // Guard against an endless "load more" if the server returned nothing new.
      if (!fresh.length) setTotal(items.length);
    } catch (e) {
      if (ac.signal.aborted || e?.name === 'AbortError') return;
      setMore({ loading: false, error: e });
    }
  }, [handle, items, total]);

  // Keep keyboard focus in the list after "Load more" (the button may unmount).
  useEffect(() => {
    if (focusId.current == null) return;
    const id = String(focusId.current);
    focusId.current = null;
    const el = [...(listRef.current?.children || [])].find((li) => li.dataset.supportId === id);
    el?.focus({ preventScroll: false });
  }, [items]);

  const serverIds = new Set(items.map((i) => i.id));
  const extra = (optimistic || []).filter((o) => !serverIds.has(o.id));
  const shown = [...extra, ...items];
  const shownTotal = total + extra.length;
  const hasMore = items.length < total;

  return (
    <section className="card creator-feed-card" aria-labelledby="creator-feed-h" aria-busy={phase === 'loading'}>
      <div className="creator-feed-card__head">
        <h2 id="creator-feed-h" className="creator-h2">Recent chai</h2>
        {phase === 'ready' && shownTotal > 0 && <span className="chip chip--yellow">{shownTotal.toLocaleString('en-IN')}</span>}
      </div>

      {phase === 'loading' && <FeedSkeleton />}

      {phase === 'error' && (
        <div className="creator-inline-state" role="alert">
          <p><strong>Couldn’t load the chai feed.</strong> {error?.message}</p>
          <button type="button" className="btn btn--sm" onClick={() => setTick((t) => t + 1)}>Try again</button>
        </div>
      )}

      {phase === 'ready' && shown.length === 0 && (
        <div className="creator-empty">
          <ChaiCup size={112} />
          <p className="creator-empty__title">Be the first to buy {name} a chai!</p>
          <p className="muted">Every chai shows up here, with your message if you leave one.</p>
          <button type="button" className="btn btn--sm" onClick={onBuy}><span aria-hidden="true">☕</span> Buy a chai</button>
        </div>
      )}

      {phase !== 'loading' && shown.length > 0 && (
        <>
          <ul className="creator-feed" ref={listRef}>
            {shown.map((s) => <SupportRow key={s.id} s={s} />)}
          </ul>
          {more.error && (
            <p className="creator-feed__error" role="alert">Couldn’t load more: {more.error.message}</p>
          )}
          {hasMore && (
            <div className="creator-feed__more">
              <button type="button" className="btn btn--white btn--sm" onClick={loadMore} disabled={more.loading}>
                {more.loading ? 'Loading…' : more.error ? 'Try again' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function FeedCardSkeleton() {
  return (
    <div className="card creator-feed-card" aria-hidden="true">
      <div className="skeleton creator-sk creator-sk--h2" />
      <FeedSkeleton />
    </div>
  );
}
