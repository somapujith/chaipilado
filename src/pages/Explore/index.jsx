import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Avatar from '../../components/ui/Avatar.jsx';
import ChaiCup from '../../components/ui/ChaiCup.jsx';
import Button from '../../components/ui/Button.jsx';
import { api } from '../../lib/api.js';
import { useDebounced } from '../../lib/useAsync.js';
import { CATEGORIES } from '../../lib/constants.js';
import './Explore.css';

const PAGE_SIZE = 24;
const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'new', label: 'Newest first' },
  { value: 'top', label: 'Most chai received' },
];
const SORT_VALUES = SORTS.map((s) => s.value);
const nf = new Intl.NumberFormat('en-IN');

/* ------------------------------------------------------------------ */
/* Creator card — the whole card is a single link                      */
/* ------------------------------------------------------------------ */
function CreatorCard({ creator: c, spotlight = false, index }) {
  const stats = c.stats || { supporters: 0, chais: 0 };
  const avatar = <Avatar decorative avatar={c.avatar} name={c.name} size={spotlight ? 112 : 68} className="explore-card__avatar" />;
  return (
    <li className={`explore-grid__item${spotlight ? ' explore-grid__item--spot' : ''}`}>
      <Link to={`/${c.handle}`} className={`explore-card${spotlight ? ' explore-card--spot' : ''}`} data-i={index}>
        <div className={`explore-card__cover cover--${c.cover || 'marigold'}`}>
          {spotlight && avatar}
          {c.isDemo && <span className="chip explore-card__demo">Demo</span>}
        </div>
        <div className="explore-card__body">
          {!spotlight && avatar}
          <h3 className="explore-card__name">{c.name}</h3>
          <p className="explore-card__handle">@{c.handle}</p>
          {c.tagline && <p className="explore-card__tagline">{c.tagline}</p>}
          {spotlight && c.about && <p className="explore-card__about">{c.about}</p>}
          <div className="explore-card__meta">
            {c.category && <span className="chip chip--yellow">{c.category}</span>}
            {c.featured && <span className="chip chip--green">Featured</span>}
          </div>
          <p className="explore-card__stats">
            <span aria-hidden="true">☕ </span>
            <strong>{nf.format(stats.chais)}</strong> chai · <strong>{nf.format(stats.supporters)}</strong> {stats.supporters === 1 ? 'supporter' : 'supporters'}
          </p>
          <span className="explore-card__cta">Buy a chai <span aria-hidden="true">→</span></span>
        </div>
      </Link>
    </li>
  );
}

function SkeletonGrid() {
  return (
    <ul className="explore-grid" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i} className="explore-grid__item">
          <div className="explore-card explore-card--skeleton">
            <div className="explore-card__cover skeleton" />
            <div className="explore-card__body">
              <div className="skeleton explore-sk-avatar" />
              <div className="skeleton explore-sk-line explore-sk-line--name" />
              <div className="skeleton explore-sk-line" />
              <div className="skeleton explore-sk-line explore-sk-line--short" />
              <div className="skeleton explore-sk-pill" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function Explore() {
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') || '').trim();
  const rawCategory = params.get('category') || '';
  const category = CATEGORIES.includes(rawCategory) ? rawCategory : '';
  const rawSort = params.get('sort') || '';
  const sort = SORT_VALUES.includes(rawSort) ? rawSort : 'featured';

  /* ---- URL helpers ---- */
  const updateParams = useCallback((patch, { replace = false } = {}) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) {
        if (!v || (k === 'sort' && v === 'featured')) next.delete(k);
        else next.set(k, v);
      }
      return next;
    }, { replace });
  }, [setParams]);

  /* ---- search box <-> URL (debounced, back-button safe) ---- */
  const [text, setText] = useState(q);
  const debounced = useDebounced(text, 300);
  const lastWritten = useRef(q);

  useEffect(() => {
    const next = debounced.trim();
    if (next !== q) {
      lastWritten.current = next;
      updateParams({ q: next }, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  useEffect(() => {
    // URL changed from outside (back button, nav link): mirror it into the box.
    if (q !== lastWritten.current) setText(q);
    lastWritten.current = q;
  }, [q]);

  const flushSearch = (e) => {
    e.preventDefault();
    const next = text.trim();
    lastWritten.current = next;
    updateParams({ q: next }, { replace: true });
  };
  const clearSearch = () => {
    setText('');
    lastWritten.current = '';
    updateParams({ q: '' }, { replace: true });
    searchRef.current?.focus();
  };
  const searchRef = useRef(null);

  /* ---- data ---- */
  const [state, setState] = useState({ status: 'loading', items: [], total: 0, error: null });
  const [more, setMore] = useState({ loading: false, error: null });
  const [tick, setTick] = useState(0);
  const focusIndex = useRef(null);
  const gridRef = useRef(null);
  const moreAbort = useRef(null);

  useEffect(() => {
    document.title = q ? `“${q}” — Explore creators · ChaiPilaDo` : 'Explore creators · ChaiPilaDo';
  }, [q]);

  useEffect(() => {
    const ac = new AbortController();
    moreAbort.current?.abort();
    setState((s) => ({ ...s, status: 'loading', error: null }));
    setMore({ loading: false, error: null });
    api.creators
      .list({ query: q, category, sort, limit: PAGE_SIZE, offset: 0 }, ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        setState({ status: 'ready', items: res.items || [], total: res.total ?? (res.items || []).length, error: null });
      })
      .catch((error) => {
        if (ac.signal.aborted || error?.name === 'AbortError') return;
        setState({ status: 'error', items: [], total: 0, error });
      });
    return () => ac.abort();
  }, [q, category, sort, tick]);

  const loadMore = () => {
    const ac = new AbortController();
    moreAbort.current = ac;
    const offset = state.items.length;
    setMore({ loading: true, error: null });
    api.creators
      .list({ query: q, category, sort, limit: PAGE_SIZE, offset }, ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        focusIndex.current = offset;
        setState((s) => {
          const seen = new Set(s.items.map((i) => i.handle));
          const fresh = (res.items || []).filter((i) => !seen.has(i.handle));
          return { ...s, items: [...s.items, ...fresh], total: res.total ?? s.total };
        });
        setMore({ loading: false, error: null });
      })
      .catch((error) => {
        if (ac.signal.aborted || error?.name === 'AbortError') return;
        setMore({ loading: false, error });
      });
  };

  useEffect(() => {
    // Keep keyboard users oriented: after "Load more", focus the first newly added card.
    if (focusIndex.current == null) return;
    const el = gridRef.current?.querySelector(`[data-i="${focusIndex.current}"]`);
    focusIndex.current = null;
    el?.focus({ preventScroll: false });
  }, [state.items.length]);

  /* ---- category radio group ---- */
  const options = ['', ...CATEGORIES];
  const chipRefs = useRef([]);
  const onChipKey = (e, i) => {
    let ni = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ni = (i + 1) % options.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ni = (i - 1 + options.length) % options.length;
    else if (e.key === 'Home') ni = 0;
    else if (e.key === 'End') ni = options.length - 1;
    if (ni == null) return;
    e.preventDefault();
    updateParams({ category: options[ni] }, { replace: true });
    chipRefs.current[ni]?.focus();
  };
  useEffect(() => {
    const i = options.indexOf(category);
    chipRefs.current[i]?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  /* ---- derived ---- */
  const { status, items, total, error } = state;
  const filtered = Boolean(q || category);
  const useSpotlight = !filtered && sort === 'featured' && items.length >= 5;
  const hasMore = status === 'ready' && items.length < total;
  const clearFilters = () => {
    setText('');
    lastWritten.current = '';
    setParams({}, { replace: false });
  };

  let countText = '';
  if (status === 'loading') countText = 'Looking for creators…';
  else if (status === 'error') countText = 'Could not load creators.';
  else if (total === 0) countText = 'No creators found.';
  else {
    countText = `${nf.format(total)} ${total === 1 ? 'creator' : 'creators'}`;
    if (q) countText += ` matching “${q}”`;
    if (category) countText += ` in ${category}`;
  }

  return (
    <div className="explore">
      {/* ---------- header band ---------- */}
      <header className="explore-hero">
        <span className="explore-hero__watermark deva" aria-hidden="true">चाय</span>
        <div className="container explore-hero__inner">
          <div className="explore-hero__copy">
            <p className="eyebrow explore-hero__eyebrow"><span className="deva" lang="hi">चाय पिला दो</span> · Explore</p>
            <h1 className="explore-hero__title">Find a creator to buy a chai</h1>
            <p className="explore-hero__lede">Writers, coders, musicians, artists — all with their own UPI. Pick one and send a cup their way.</p>

            <form className="explore-search" role="search" onSubmit={flushSearch}>
              <label className="explore-search__label" htmlFor="explore-q">Search creators by name or topic</label>
              <div className="input-group explore-search__box">
                <span className="input-group__affix explore-search__icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
                </span>
                <input
                  ref={searchRef}
                  id="explore-q"
                  className="input explore-search__input"
                  type="search"
                  name="q"
                  autoComplete="off"
                  placeholder="Try “sitar”, “rust”, “paintings”…"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={80}
                />
                {text && (
                  <button type="button" className="explore-search__clear" onClick={clearSearch} aria-label="Clear search">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                  </button>
                )}
              </div>
            </form>
          </div>
          <ChaiCup size={168} className="explore-hero__cup" />
        </div>
      </header>

      {/* ---------- filters ---------- */}
      <div className="container explore-toolbar">
        <div className="explore-chips" role="radiogroup" aria-label="Filter by category">
          {options.map((opt, i) => {
            const checked = opt === category;
            return (
              <button
                key={opt || 'all'}
                ref={(el) => { chipRefs.current[i] = el; }}
                type="button"
                role="radio"
                aria-checked={checked}
                tabIndex={checked ? 0 : -1}
                className={`chip explore-chip${checked ? ' is-active' : ''}`}
                onClick={() => updateParams({ category: opt })}
                onKeyDown={(e) => onChipKey(e, i)}
              >
                {opt || 'All'}
              </button>
            );
          })}
        </div>
        <div className="explore-sort">
          <label htmlFor="explore-sort" className="explore-sort__label">Sort by</label>
          <select id="explore-sort" className="select explore-sort__select" value={sort} onChange={(e) => updateParams({ sort: e.target.value })}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
      </div>

      {/* ---------- results ---------- */}
      <section className="container explore-results" aria-labelledby="explore-results-h" aria-busy={status === 'loading'}>
        <h2 id="explore-results-h" className="sr-only">Creators</h2>
        <p className="explore-count" role="status" aria-live="polite">{countText}</p>

        {status === 'loading' && <SkeletonGrid />}

        {status === 'error' && (
          <div className="explore-state card" role="alert">
            <ChaiCup size={88} steaming={false} className="explore-state__cup explore-state__cup--tilt" />
            <div>
              <h3>Couldn’t load creators</h3>
              <p className="muted">{error?.message || 'Something went wrong on our side.'}</p>
              <Button variant="dark" onClick={() => setTick((t) => t + 1)}>Try again</Button>
            </div>
          </div>
        )}

        {status === 'ready' && items.length === 0 && (
          <div className="explore-state card">
            <ChaiCup size={104} className="explore-state__cup" />
            <div>
              <h3>
                {q ? <>No creators match “{q}”{category ? ` in ${category}` : ''}</> : <>No creators in {category} yet</>}
              </h3>
              <p className="muted">Try another word, or be the first: Start my page.</p>
              <div className="row">
                <Button to="/signup">Start my page</Button>
                {filtered && <Button variant="white" onClick={clearFilters}>Clear filters</Button>}
              </div>
            </div>
          </div>
        )}

        {status === 'ready' && items.length > 0 && (
          <>
            <ul className="explore-grid" ref={gridRef}>
              {items.map((c, i) => (
                <CreatorCard key={c.handle} creator={c} index={i} spotlight={useSpotlight && i === 0} />
              ))}
            </ul>
            {hasMore && (
              <div className="explore-more">
                <Button variant="white" size="lg" onClick={loadMore} disabled={more.loading} aria-disabled={more.loading}>
                  {more.loading ? 'Brewing more…' : 'Load more creators'}
                </Button>
                <p className="muted explore-more__note">Showing {nf.format(items.length)} of {nf.format(total)}</p>
                {more.error && (
                  <p className="explore-more__error" role="alert">
                    {more.error.message || 'Could not load more.'} Tap “Load more creators” to retry.
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* ---------- creator banner ---------- */}
      <aside className="container explore-cta-wrap" aria-labelledby="explore-cta-h">
        <div className="explore-cta">
          <div className="explore-cta__copy">
            <h2 id="explore-cta-h" className="explore-cta__title">Are you a creator?</h2>
            <p className="explore-cta__text">Start your page — it’s free. No platform fee, ever; chai goes straight to your UPI.</p>
          </div>
          <Button to="/signup" variant="dark" size="lg">Start my page</Button>
        </div>
      </aside>
    </div>
  );
}
