import { safeUrl } from './utils.js';

export default function AboutCard({ creator }) {
  const about = (creator.about || '').trim();
  const links = (Array.isArray(creator.links) ? creator.links : [])
    .map((l) => ({ label: String(l?.label || '').trim(), url: safeUrl(l?.url) }))
    .filter((l) => l.url);

  return (
    <section className="card creator-about" aria-labelledby="creator-about-h">
      <h2 id="creator-about-h" className="creator-h2">About {creator.name}</h2>
      {about ? (
        // Rendered strictly as text; line breaks come from CSS white-space.
        <p className="creator-about__text">{about}</p>
      ) : (
        <p className="creator-about__text muted">{creator.name} hasn’t written anything here yet. Maybe a chai will inspire them?</p>
      )}
      {links.length > 0 && (
        <ul className="creator-links" aria-label={`${creator.name}'s links`}>
          {links.map((l, i) => (
            <li key={`${l.url.href}-${i}`}>
              <a className="chip creator-link" href={l.url.href} target="_blank" rel="noopener noreferrer nofollow">
                <span className="creator-link__label">{l.label || l.url.hostname.replace(/^www\./, '')}</span>
                <span aria-hidden="true">↗</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AboutSkeleton() {
  return (
    <div className="card creator-about" aria-hidden="true">
      <div className="skeleton creator-sk creator-sk--h2" />
      <div className="skeleton creator-sk creator-sk--line" />
      <div className="skeleton creator-sk creator-sk--line" />
      <div className="skeleton creator-sk creator-sk--line creator-sk--short" />
    </div>
  );
}
