import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { SupportWidget } from '@/components/support/index.js';
import { api } from '@/lib/api.js';
import { useAuth } from '@/lib/auth.jsx';
import { useAsync } from '@/lib/useAsync.js';
import { formatINR } from '@/lib/upi.js';
import AboutCard from './AboutCard.jsx';
import CreatorHeader from './CreatorHeader.jsx';
import SupportFeed from './SupportFeed.jsx';
import { ErrorState, NotFoundState, PageSkeleton } from './States.jsx';
import { prefersReducedMotion, usePageMeta } from './utils.js';
import './Creator.css';

/** Route entry: normalises "@Handle" -> "handle" (replace) and keys the page by handle so state never leaks across creators. */
export default function CreatorRoute() {
  const { handle: raw = '' } = useParams();
  const { search, hash } = useLocation();
  const clean = raw.replace(/^@+/, '').toLowerCase();
  if (!clean) return <Navigate to="/explore" replace />;
  if (clean !== raw) return <Navigate to={`/${encodeURIComponent(clean)}${search}${hash}`} replace />;
  return <CreatorPage key={clean} handle={clean} />;
}

function CreatorPage({ handle }) {
  const { creator: me } = useAuth();
  const { data, error, loading, reload } = useAsync((signal) => api.creators.get(handle, signal), [handle]);
  const creator = data && data.handle?.toLowerCase() === handle ? data : null;

  const title = creator
    ? `${creator.name} is on ChaiPilaDo — Buy ${creator.name} a chai`
    : error?.status === 404 ? `No creator at /${handle} — ChaiPilaDo`
    : error ? 'Couldn’t load this page — ChaiPilaDo' : null;
  const description = creator
    ? `Support ${creator.name} with a chai on ChaiPilaDo. 0% fees, paid straight to their UPI.${creator.tagline ? ` ${creator.tagline}` : ''}`
    : null;
  usePageMeta(title, description);

  if (error) {
    return error.status === 404 ? <NotFoundState handle={handle} /> : <ErrorState error={error} onRetry={reload} />;
  }
  if (loading || !creator) return <PageSkeleton />;

  return <CreatorView creator={creator} isOwner={!!me && me.handle === creator.handle} />;
}

function OwnerBanner() {
  return (
    <div className="creator-owner" role="region" aria-label="Owner preview">
      <div className="container creator-owner__inner">
        <p className="creator-owner__text"><span aria-hidden="true">👀</span> This is how supporters see your page.</p>
        <div className="creator-owner__actions">
          <Link className="btn btn--dark btn--sm" to="/dashboard/page">Edit page</Link>
          <Link className="btn btn--white btn--sm" to="/dashboard">Dashboard</Link>
        </div>
      </div>
    </div>
  );
}

function CreatorView({ creator, isOwner }) {
  const asideRef = useRef(null);
  const [widgetVisible, setWidgetVisible] = useState(true);
  const [footerVisible, setFooterVisible] = useState(false);
  const [optimistic, setOptimistic] = useState([]);

  const scrollToWidget = useCallback(() => {
    const el = asideRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  }, []);

  // Mobile "Buy a chai" bar: shown only while the widget is off-screen (and the footer is not in view).
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') { setWidgetVisible(false); return undefined; }
    const observers = [];
    if (asideRef.current) {
      const io = new IntersectionObserver(([e]) => setWidgetVisible(e.isIntersecting));
      io.observe(asideRef.current);
      observers.push(io);
    }
    const footer = document.querySelector('.footer');
    if (footer) {
      const io = new IntersectionObserver(([e]) => setFooterVisible(e.isIntersecting));
      io.observe(footer);
      observers.push(io);
    }
    return () => observers.forEach((o) => o.disconnect());
  }, []);

  const handleSupported = useCallback((s) => {
    if (!s) return;
    const chais = Number(s.chais) || 1;
    const item = {
      id: s.id ?? `local-${Date.now()}`,
      name: (typeof s.name === 'string' && s.name.trim()) || 'Someone',
      message: s.isPrivate ? null : (typeof s.message === 'string' && s.message.trim()) || null,
      chais,
      amount: Number(s.amount) || chais * (Number(creator.chaiPrice) || 0),
      createdAt: s.createdAt || new Date().toISOString(),
      confirmed: false,
      isNew: true,
    };
    setOptimistic((cur) => [item, ...cur.filter((c) => c.id !== item.id)]);
  }, [creator.chaiPrice]);

  const showBar = !widgetVisible && !footerVisible;

  return (
    <div className={`creator-page${isOwner ? ' creator-page--owner' : ''}`}>
      {isOwner && <OwnerBanner />}
      <CreatorHeader creator={creator} />

      <div className="container creator-body">
        <aside ref={asideRef} className="creator-aside" id="creator-support" tabIndex={-1}>
          <SupportWidget creator={creator} onSupported={handleSupported} />
        </aside>
        <div className="creator-main">
          <AboutCard creator={creator} />
          <SupportFeed handle={creator.handle} name={creator.name} optimistic={optimistic} onBuy={scrollToWidget} />
        </div>
      </div>

      <div className={`creator-bar${showBar ? ' is-visible' : ''}`} aria-hidden={!showBar}>
        <button type="button" className="btn btn--lg btn--block" onClick={scrollToWidget} tabIndex={showBar ? 0 : -1}>
          <span aria-hidden="true">☕</span> Buy a chai
          {Number(creator.chaiPrice) > 0 && <span className="creator-bar__price"> · {formatINR(creator.chaiPrice)}</span>}
        </button>
      </div>
    </div>
  );
}
