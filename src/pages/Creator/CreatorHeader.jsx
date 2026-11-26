import Avatar from '@/components/ui/Avatar.jsx';
import { copyText } from '@/components/ui/toast.jsx';
import { COVER_THEMES } from '@/lib/constants.js';

function coverClass(cover) {
  return `cover--${COVER_THEMES.includes(cover) ? cover : 'marigold'}`;
}

function Stats({ stats }) {
  const chais = Number(stats?.chais) || 0;
  const supporters = Number(stats?.supporters) || 0;
  if (!chais && !supporters) {
    return <p className="creator-stats muted"><span aria-hidden="true">☕ </span>No chai yet. Be the first!</p>;
  }
  return (
    <p className="creator-stats">
      <span aria-hidden="true">☕ </span>
      <strong>{chais.toLocaleString('en-IN')}</strong> chai from{' '}
      <strong>{supporters.toLocaleString('en-IN')}</strong> {supporters === 1 ? 'supporter' : 'supporters'}
    </p>
  );
}

export function ShareRow({ creator }) {
  const url = `${window.location.origin}/${creator.handle}`;
  const text = `Buy ${creator.name} a chai on ChaiPilaDo`;
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  async function nativeShare() {
    try {
      await navigator.share({ title: `${creator.name} on ChaiPilaDo`, text, url });
    } catch {
      /* user dismissed the sheet, nothing to do */
    }
  }

  const ext = { target: '_blank', rel: 'noopener noreferrer' };
  return (
    <div className="creator-share" role="group" aria-label={`Share ${creator.name}'s page`}>
      <button type="button" className="btn btn--white btn--sm" onClick={() => copyText(url, 'Link copied. Share the chai!')}>
        <span aria-hidden="true">🔗</span> Copy link
      </button>
      <a className="btn btn--white btn--sm" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`} {...ext}>
        <span aria-hidden="true">💬</span> WhatsApp<span className="sr-only"> (opens in a new tab)</span>
      </a>
      <a className="btn btn--white btn--sm" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`} {...ext}>
        <span aria-hidden="true">𝕏</span> Post<span className="sr-only"> on X (opens in a new tab)</span>
      </a>
      {canNativeShare && (
        <button type="button" className="btn btn--white btn--sm" onClick={nativeShare}>
          <span aria-hidden="true">↗</span> Share
        </button>
      )}
    </div>
  );
}

export default function CreatorHeader({ creator }) {
  return (
    <header className="creator-header">
      <div className={`creator-cover ${coverClass(creator.cover)}`} aria-hidden="true" />
      <div className="container creator-header__inner">
        <Avatar avatar={creator.avatar} name={creator.name} size={120} className="creator-avatar" />
        <div className="creator-id">
          <div className="creator-id__main">
            <h1 className="creator-name">{creator.name}</h1>
            <p className="creator-handle muted">@{creator.handle}</p>
            {creator.tagline && <p className="creator-tagline">{creator.tagline}</p>}
            <div className="creator-chips">
              {creator.category && <span className="chip chip--yellow">{creator.category}</span>}
              {creator.isDemo && (
                <span className="chip" title="A sample page — no real payments">Demo creator</span>
              )}
            </div>
            <Stats stats={creator.stats} />
          </div>
          <ShareRow creator={creator} />
        </div>
      </div>
    </header>
  );
}

export function HeaderSkeleton() {
  return (
    <div className="creator-header" aria-hidden="true">
      <div className="creator-cover skeleton" />
      <div className="container creator-header__inner">
        <span className="creator-avatar creator-avatar--skeleton skeleton" />
        <div className="creator-id">
          <div className="creator-id__main">
            <div className="skeleton creator-sk creator-sk--title" />
            <div className="skeleton creator-sk creator-sk--line" />
            <div className="skeleton creator-sk creator-sk--chip" />
          </div>
        </div>
      </div>
    </div>
  );
}
