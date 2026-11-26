import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api.js';
import { useAuth } from '@/lib/auth.jsx';
import { formatINR } from '@/lib/upi.js';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import { useDash } from './ctx.js';
import EarningsChart from './EarningsChart.jsx';
import Checklist from './Checklist.jsx';
import { ShareCard, EmbedCard } from './ShareKit.jsx';
import SupportRow, { useModeration } from './SupportRow.jsx';

function StatSkeletons() {
  return (
    <div className="dash-stats" aria-busy="true" role="status">
      <span className="sr-only">Loading stats</span>
      {Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton dash-skel-stat" />)}
    </div>
  );
}

function Stats() {
  const { stats, reloadStats } = useDash();
  const s = stats.data;
  if (!s && stats.error) {
    return (
      <div className="card dash-state" role="alert">
        <h2 className="dash-state__title">Couldn't load your numbers</h2>
        <p>{stats.error.message}</p>
        <button type="button" className="btn btn--sm" onClick={reloadStats}>Try again</button>
      </div>
    );
  }
  if (!s) return <StatSkeletons />;
  const cards = [
    { label: 'Total received', value: formatINR(s.confirmedAmount), note: 'confirmed by you' },
    { label: 'Chai received', value: s.confirmedChais.toLocaleString('en-IN'), note: 'cups so far' },
    { label: 'Supporters', value: s.supporters.toLocaleString('en-IN'), note: 'lovely people' },
    { label: 'This month', value: formatINR(s.thisMonthAmount), note: 'confirmed' },
  ];
  return (
    <div className="dash-stats">
      {s.awaitingConfirmation > 0 && (
        <Link className="dash-stat dash-stat--alert" to="/dashboard/supporters?status=claimed">
          <span className="dash-stat__label">Awaiting your confirmation</span>
          <span className="dash-stat__value">{s.awaitingConfirmation}</span>
          <span className="dash-stat__note">Check your UPI app, then confirm →</span>
        </Link>
      )}
      {cards.map((c) => (
        <div key={c.label} className="dash-stat">
          <span className="dash-stat__label">{c.label}</span>
          <span className="dash-stat__value">{c.value}</span>
          <span className="dash-stat__note">{c.note}</span>
        </div>
      ))}
    </div>
  );
}

function EarningsCard() {
  const { stats, reloadStats } = useDash();
  const s = stats.data;
  const last30 = s?.last30 || [];
  const total = last30.reduce((n, d) => n + d.amount, 0);
  return (
    <section className="card dash-card" aria-labelledby="dash-earn-h">
      <div className="dash-card__head">
        <div>
          <h2 id="dash-earn-h" className="dash-card__title">Last 30 days</h2>
          <p className="muted dash-nomargin">Confirmed chai, per day</p>
        </div>
        {s && total > 0 && <strong className="dash-card__figure">{formatINR(total)}</strong>}
      </div>
      {!s && stats.error && (
        <div className="dash-state dash-state--inline" role="alert">
          <p>Couldn't load earnings. {stats.error.message}</p>
          <button type="button" className="btn btn--sm" onClick={reloadStats}>Try again</button>
        </div>
      )}
      {!s && !stats.error && <div className="skeleton dash-skel-chart" aria-busy="true" role="status"><span className="sr-only">Loading chart</span></div>}
      {s && total === 0 && (
        <div className="dash-state dash-state--inline">
          <ChaiCup size={72} />
          <p className="dash-state__title">No chai yet. Share your link!</p>
          <a className="btn btn--sm" href="#dash-share">Open share kit</a>
        </div>
      )}
      {s && total > 0 && <EarningsChart data={last30} />}
    </section>
  );
}

function useRecent() {
  const [state, setState] = useState({ items: [], loading: true, error: null });
  const load = useCallback((signal) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.all([
      api.me.supports({ status: 'claimed', limit: 5 }, signal),
      api.me.supports({ status: 'confirmed', limit: 5 }, signal),
    ])
      .then(([a, b]) => {
        if (signal?.aborted) return;
        const items = [...a.items, ...b.items].sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt)).slice(0, 5);
        setState({ items, loading: false, error: null });
      })
      .catch((error) => { if (!signal?.aborted && error?.name !== 'AbortError') setState({ items: [], loading: false, error }); });
  }, []);
  useEffect(() => {
    const ac = new AbortController();
    load(ac.signal);
    return () => ac.abort();
  }, [load]);
  return { ...state, setState, reload: () => load() };
}

function RecentCard() {
  const { items, loading, error, setState, reload } = useRecent();

  const update = useCallback((item, next) => {
    let index = -1;
    setState((s) => {
      index = s.items.findIndex((i) => i.id === item.id);
      if (index < 0) return s;
      return {
        ...s,
        items: next === 'rejected' ? s.items.filter((i) => i.id !== item.id) : s.items.map((i) => (i.id === item.id ? { ...i, status: next } : i)),
      };
    });
    return () => setState((s) => {
      if (next === 'rejected') {
        if (s.items.some((i) => i.id === item.id)) return s;
        const arr = s.items.slice();
        arr.splice(Math.min(Math.max(index, 0), arr.length), 0, item);
        return { ...s, items: arr };
      }
      return { ...s, items: s.items.map((i) => (i.id === item.id ? { ...i, status: item.status } : i)) };
    });
  }, [setState]);
  const mod = useModeration(update);

  return (
    <section className="card dash-card" aria-labelledby="dash-recent-h">
      <div className="dash-card__head">
        <h2 id="dash-recent-h" className="dash-card__title">Recent supporters</h2>
        <Link className="dash-link" to="/dashboard/supporters">See all</Link>
      </div>
      {loading && items.length === 0 && (
        <ul className="dash-list" aria-busy="true" aria-label="Loading recent supporters">
          {Array.from({ length: 3 }, (_, i) => <li key={i} className="skeleton dash-skel-row" />)}
        </ul>
      )}
      {error && (
        <div className="dash-state dash-state--inline" role="alert">
          <p>Couldn't load supporters. {error.message}</p>
          <button type="button" className="btn btn--sm" onClick={reload}>Try again</button>
        </div>
      )}
      {!loading && !error && items.length === 0 && (
        <div className="dash-state dash-state--inline">
          <p>Your supporters will show up here. Share your link to get the first chai.</p>
        </div>
      )}
      {items.length > 0 && (
        <ul className="dash-list dash-list--flat">
          {items.map((it) => (
            <SupportRow key={it.id} item={it} compact busy={mod.busy.has(it.id)} onConfirm={mod.confirm} onReject={mod.reject} />
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Home() {
  const { creator } = useDash();
  const { updateProfile } = useAuth();
  const first = (creator.name || creator.handle).split(' ')[0];

  return (
    <div className="dash-page">
      <p className="dash-greet">Namaste, {first} <span aria-hidden="true">👋</span></p>
      <Stats />
      <div className="dash-cols">
        <div className="dash-col dash-col--main">
          <div className="dash-o2"><EarningsCard /></div>
          <div className="dash-o3"><RecentCard /></div>
        </div>
        <div className="dash-col dash-col--side">
          <div className="dash-o1"><Checklist creator={creator} updateProfile={updateProfile} /></div>
          <div className="dash-o4"><ShareCard creator={creator} updateProfile={updateProfile} /></div>
          <div className="dash-o5"><EmbedCard creator={creator} /></div>
        </div>
      </div>
    </div>
  );
}
