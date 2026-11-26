import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '@/lib/api.js';
import { pageUrl } from './helpers.js';
import { copyText } from '@/components/ui/toast.jsx';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import { useDash } from './ctx.js';
import SupportRow, { useModeration } from './SupportRow.jsx';

const PAGE = 20;
const TABS = [
  { id: 'all', label: 'All', status: undefined },
  { id: 'claimed', label: 'Awaiting', status: 'claimed' },
  { id: 'confirmed', label: 'Confirmed', status: 'confirmed' },
  { id: 'rejected', label: 'Rejected', status: 'rejected' },
];

const EMPTY = {
  all: { title: 'No chai yet', body: 'Share your page link and your first supporter will show up here. Even one cutting chai counts.' },
  claimed: { title: 'Nothing waiting for you', body: "You're all caught up. New \"I've paid\" claims appear here for you to confirm." },
  confirmed: { title: 'No confirmed chai yet', body: 'Once you confirm a payment it moves here and counts towards your earnings.' },
  rejected: { title: 'No rejected supports', body: "Spam or payments that never arrived end up here. Hopefully it stays empty." },
};

export default function Supporters() {
  const { creator, stats } = useDash();
  const [params, setParams] = useSearchParams();
  const raw = params.get('status');
  const tab = TABS.find((t) => t.id === raw || (raw === 'awaiting' && t.id === 'claimed')) || TABS[0];
  const [state, setState] = useState({ items: [], total: 0, loading: true, error: null, more: false, moreError: null });
  const [loadingMore, setLoadingMore] = useState(false);
  const acRef = useRef(null);
  const tabRef = useRef(tab.id);
  tabRef.current = tab.id;
  const awaiting = stats.data?.awaitingConfirmation || 0;

  const loadFirst = useCallback(() => {
    acRef.current?.abort();
    const ac = new AbortController();
    acRef.current = ac;
    setState((s) => ({ ...s, loading: true, error: null }));
    api.me.supports({ status: tab.status, limit: PAGE, offset: 0 }, ac.signal)
      .then((res) => { if (!ac.signal.aborted) setState({ items: res.items, total: res.total, loading: false, error: null, more: false, moreError: null }); })
      .catch((error) => { if (!ac.signal.aborted && error?.name !== 'AbortError') setState((s) => ({ ...s, items: [], loading: false, error })); });
  }, [tab.status]);

  useEffect(() => {
    loadFirst();
    return () => acRef.current?.abort();
  }, [loadFirst]);

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    setState((s) => ({ ...s, moreError: null }));
    const forTab = tab.id;
    try {
      const res = await api.me.supports({ status: tab.status, limit: PAGE, offset: state.items.length });
      if (tabRef.current !== forTab) return;
      setState((s) => {
        const seen = new Set(s.items.map((i) => i.id));
        return { ...s, items: [...s.items, ...res.items.filter((i) => !seen.has(i.id))], total: res.total };
      });
    } catch (e) {
      setState((s) => ({ ...s, moreError: e }));
    } finally {
      setLoadingMore(false);
    }
  };

  // optimistic list update: change status in place on "All", drop the row on filtered tabs. Returns undo().
  const update = useCallback((item, next) => {
    const filtered = tabRef.current !== 'all';
    let index = -1;
    setState((s) => {
      index = s.items.findIndex((i) => i.id === item.id);
      if (index < 0) return s;
      const items = filtered ? s.items.filter((i) => i.id !== item.id) : s.items.map((i) => (i.id === item.id ? { ...i, status: next } : i));
      return { ...s, items, total: filtered ? Math.max(0, s.total - 1) : s.total };
    });
    return () => setState((s) => {
      if (filtered) {
        if (s.items.some((i) => i.id === item.id)) return s;
        const items = s.items.slice();
        items.splice(Math.min(Math.max(index, 0), items.length), 0, item);
        return { ...s, items, total: s.total + 1 };
      }
      return { ...s, items: s.items.map((i) => (i.id === item.id ? { ...i, status: item.status } : i)) };
    });
  }, []);

  const mod = useModeration(update);

  const setTab = (t) => {
    const next = new URLSearchParams(params);
    if (t.status) next.set('status', t.status); else next.delete('status');
    setParams(next, { replace: true });
  };

  const empty = EMPTY[tab.id];
  const { items, total, loading, error, moreError } = state;

  return (
    <div className="dash-page">
      <p className="dash-explain">
        <strong>UPI is direct to your account.</strong> When a supporter says they've paid, check your UPI app and tap <strong>Confirm</strong>. ChaiPilaDo never sees the money, so only you can verify it.
      </p>

      <div className="dash-tabsbar" role="group" aria-label="Filter supporters">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="dash-filter"
            aria-pressed={t.id === tab.id}
            onClick={() => setTab(t)}
          >
            {t.label}
            {t.id === 'claimed' && awaiting > 0 && <span className="dash-filter__n">{awaiting}</span>}
          </button>
        ))}
        <span className="dash-tabsbar__count muted" aria-live="polite">{!loading && !error ? `${total} ${total === 1 ? 'result' : 'results'}` : ''}</span>
      </div>

      {loading && items.length === 0 && (
        <ul className="dash-list" aria-busy="true" aria-label="Loading supporters">
          {Array.from({ length: 4 }, (_, i) => <li key={i} className="skeleton dash-skel-row" />)}
        </ul>
      )}

      {error && (
        <div className="card dash-state" role="alert">
          <h2 className="dash-state__title">Couldn't load supporters</h2>
          <p>{error.message}</p>
          <button type="button" className="btn btn--sm" onClick={loadFirst}>Try again</button>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="card dash-state">
          <ChaiCup size={72} />
          <h2 className="dash-state__title">{empty.title}</h2>
          <p>{empty.body}</p>
          {tab.id === 'all' && (
            <div className="row dash-state__row">
              <button type="button" className="btn btn--sm" onClick={() => copyText(pageUrl(creator.handle), 'Page link copied!')}>Copy my page link</button>
              <Link className="btn btn--white btn--sm" to="/dashboard">See share kit</Link>
            </div>
          )}
        </div>
      )}

      {!error && items.length > 0 && (
        <ul className="dash-list" aria-label={`${tab.label} supporters`}>
          {items.map((it) => (
            <SupportRow key={it.id} item={it} busy={mod.busy.has(it.id)} onConfirm={mod.confirm} onReject={mod.reject} />
          ))}
        </ul>
      )}

      {!error && items.length > 0 && items.length < total && (
        <div className="dash-more">
          {moreError && <p className="field__error" role="alert">{moreError.message}</p>}
          <button type="button" className="btn btn--white" aria-disabled={loadingMore || undefined} onClick={loadMore}>
            {loadingMore ? 'Loading…' : `Load more (${total - items.length} left)`}
          </button>
        </div>
      )}
    </div>
  );
}
