import { Link } from 'react-router-dom';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import { HANDLE_RE, RESERVED_HANDLES } from '@/lib/constants.js';
import { AboutSkeleton } from './AboutCard.jsx';
import { HeaderSkeleton } from './CreatorHeader.jsx';
import { FeedCardSkeleton } from './SupportFeed.jsx';

export function PageSkeleton() {
  return (
    <div className="creator-page" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading creator page…</span>
      <HeaderSkeleton />
      <div className="container creator-body">
        <aside className="creator-aside" aria-hidden="true">
          <div className="card creator-widget-sk">
            <div className="skeleton creator-sk creator-sk--h2" />
            <div className="skeleton creator-sk creator-sk--chips" />
            <div className="skeleton creator-sk creator-sk--input" />
            <div className="skeleton creator-sk creator-sk--btn" />
          </div>
        </aside>
        <div className="creator-main">
          <AboutSkeleton />
          <FeedCardSkeleton />
        </div>
      </div>
    </div>
  );
}

export function NotFoundState({ handle }) {
  const claimable = HANDLE_RE.test(handle) && !RESERVED_HANDLES.includes(handle);
  return (
    <div className="container creator-state">
      <ChaiCup size={140} />
      <h1 className="creator-state__title">No creator at /{handle}</h1>
      <p className="muted creator-state__text">
        This chai stall hasn’t opened yet, or the spelling is a little off.
      </p>
      <div className="creator-state__actions">
        <Link className="btn" to="/explore">Explore creators</Link>
        {claimable && (
          <Link className="btn btn--white" to={`/signup?handle=${encodeURIComponent(handle)}`}>
            Is this your name? Claim it
          </Link>
        )}
      </div>
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="container creator-state" role="alert">
      <ChaiCup size={120} steaming={false} />
      <h1 className="creator-state__title">The chai spilled</h1>
      <p className="muted creator-state__text">
        {error?.message || 'Something went wrong while loading this page.'}
      </p>
      <div className="creator-state__actions">
        <button type="button" className="btn" onClick={onRetry}>Try again</button>
        <Link className="btn btn--white" to="/explore">Explore creators</Link>
      </div>
    </div>
  );
}
