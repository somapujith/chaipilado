import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth.jsx';
import { api } from '@/lib/api.js';
import { useAsync } from '@/lib/useAsync.js';
import Avatar from '@/components/ui/Avatar.jsx';
import Icon from './Icons.jsx';
import { DashContext, getDashboardExit, setDashboardExit } from './ctx.js';
import Home from './Home.jsx';
import Supporters from './Supporters.jsx';
import PageEditor from './PageEditor.jsx';
import Payments from './Payments.jsx';
import Account from './Account.jsx';
import './Dashboard.css';

const TITLES = [
  ['/dashboard/supporters', 'Supporters'],
  ['/dashboard/page', 'My page'],
  ['/dashboard/upi', 'Payments & UPI'],
  ['/dashboard/account', 'Account'],
];

function titleFor(pathname) {
  const hit = TITLES.find(([p]) => pathname === p || pathname.startsWith(`${p}/`));
  return hit ? hit[1] : 'Home';
}

function ShellSkeleton() {
  return (
    <div className="dash" aria-busy="true">
      <p className="sr-only" role="status">Loading your dashboard</p>
      <aside className="dash-side" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => <div key={i} className="skeleton dash-skel-nav" />)}
      </aside>
      <div className="dash-main">
        <div className="skeleton dash-skel-title" />
        <div className="dash-stats">
          {Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton dash-skel-stat" />)}
        </div>
        <div className="skeleton dash-skel-chart" />
      </div>
    </div>
  );
}

function DashShell({ creator }) {
  const { pathname } = useLocation();
  const stats = useAsync((signal) => api.me.stats(signal), [creator.handle]);
  const statsRef = useRef(stats.data);
  statsRef.current = stats.data;
  const { setData, reload } = stats;

  const applyStats = useCallback((fn) => {
    if (statsRef.current) setData(fn(statsRef.current));
  }, [setData]);

  const ctx = useMemo(
    () => ({ creator, stats: { data: stats.data, error: stats.error, loading: stats.loading }, reloadStats: reload, applyStats }),
    [creator, stats.data, stats.error, stats.loading, reload, applyStats],
  );

  const awaiting = stats.data?.awaitingConfirmation || 0;
  useEffect(() => { setDashboardExit(null); }, []);
  const title = titleFor(pathname);
  useEffect(() => { document.title = `${title} · Dashboard · ChaiPilaDo`; }, [title]);

  const items = [
    { to: '/dashboard', end: true, label: 'Home', short: 'Home', icon: 'home' },
    { to: '/dashboard/supporters', label: 'Supporters', short: 'Supporters', icon: 'heart', badge: awaiting },
    { to: '/dashboard/page', label: 'My page', short: 'My page', icon: 'page' },
    { to: '/dashboard/upi', label: 'Payments & UPI', short: 'UPI', icon: 'rupee' },
    { to: '/dashboard/account', label: 'Account', short: 'Account', icon: 'user' },
  ];

  const renderLink = (it, cls) => (
    <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => `${cls}${isActive ? ' is-active' : ''}`}>
      <span className="dash-nav__icon"><Icon name={it.icon} />{it.badge > 0 && <span className="dash-badge" aria-hidden="true">{it.badge > 99 ? '99+' : it.badge}</span>}</span>
      <span className="dash-nav__label">{cls === 'dash-tab' ? it.short : it.label}</span>
      {it.badge > 0 && <span className="sr-only">, {it.badge} awaiting your confirmation</span>}
    </NavLink>
  );

  return (
    <DashContext.Provider value={ctx}>
      <div className="dash">
        <a className="skip-link" href="#dash-content" onClick={(e) => { e.preventDefault(); document.getElementById('dash-content')?.focus(); }}>Skip to dashboard content</a>
        <aside className="dash-side">
          <nav aria-label="Dashboard" className="dash-nav">
            {items.map((it) => renderLink(it, 'dash-nav__link'))}
          </nav>
          <div className="dash-side__ext">
            <Link className="dash-nav__link dash-nav__link--ext" to={`/${creator.handle}`} target="_blank" rel="noopener">
              <span className="dash-nav__icon"><Icon name="external" /></span>
              <span className="dash-nav__label">View my page</span>
              <span className="sr-only">(opens in a new tab)</span>
            </Link>
            <Link className="dash-nav__link dash-nav__link--ext" to="/tools/upi-qr">
              <span className="dash-nav__icon"><Icon name="qr" /></span>
              <span className="dash-nav__label">UPI QR tool</span>
            </Link>
          </div>
          <p className="dash-side__note"><strong>0% fee, forever.</strong> UPI goes straight to your bank. We never hold your money.</p>
        </aside>

        <div className="dash-main" id="dash-content" tabIndex={-1}>
          {!creator.onboarding?.completed && (
            <div className="dash-banner" role="status">
              <span className="dash-banner__text"><strong>Finish setting up your page</strong> so supporters can find you and pay you.</span>
              <Link className="btn btn--dark btn--sm" to="/signup">Continue setup</Link>
            </div>
          )}
          <header className="dash-top">
            <h1 className="dash-top__title">{title}</h1>
            <div className="dash-top__who">
              <Link className="btn btn--white btn--sm dash-top__view" to={`/${creator.handle}`} target="_blank" rel="noopener">
                View page <Icon name="external" size={16} />
              </Link>
              <Avatar avatar={creator.avatar} name={creator.name} size={40} />
              <span className="dash-top__name">
                <strong>{creator.name}</strong>
                <span className="muted">@{creator.handle}</span>
              </span>
            </div>
          </header>

          <Routes>
            <Route index element={<Home />} />
            <Route path="supporters" element={<Supporters />} />
            <Route path="page" element={<PageEditor />} />
            <Route path="upi" element={<Payments />} />
            <Route path="account" element={<Account />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </div>

        <nav className="dash-tabs" aria-label="Dashboard">
          {items.map((it) => renderLink(it, 'dash-tab'))}
        </nav>
      </div>
    </DashContext.Provider>
  );
}

export default function Dashboard() {
  const { creator, loading } = useAuth();
  if (loading) return <ShellSkeleton />;
  if (!creator) return <Navigate to={getDashboardExit() || '/login?next=/dashboard'} replace />;
  return <DashShell creator={creator} />;
}
