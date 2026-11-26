import { useEffect, useState } from 'react';
import './info.css';

export const LAST_UPDATED = { iso: '2026-11-27', label: '27 November 2026' };

/**
 * Shared shell for Terms + Privacy: title block, "template text" notice,
 * sticky table of contents (desktop) / collapsible (mobile), readable measure.
 * sections: [{ id, title, body: ReactNode }]
 */
export default function LegalPage({ docTitle, title, kicker, summary, sections }) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => { document.title = `${docTitle} · ChaiPilaDo`; }, [docTitle]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const visible = new Set();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target.id); else visible.delete(e.target.id);
      }
      const first = sections.find((s) => visible.has(s.id));
      if (first) setActive(first.id);
    }, { rootMargin: '-15% 0px -70% 0px' });
    sections.forEach((s) => { const el = document.getElementById(s.id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [sections]);

  const toc = (
    <ol className="info-toc__list">
      {sections.map((s) => (
        <li key={s.id}>
          <a href={`#${s.id}`} aria-current={active === s.id ? 'location' : undefined} onClick={() => setActive(s.id)}>{s.title}</a>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="info-legal">
      <header className="info-legal__head">
        <div className="container">
          <p className="eyebrow info-legal__kicker">{kicker}</p>
          <h1 className="info-legal__title">{title}</h1>
          <p className="info-legal__summary">{summary}</p>
          <p className="info-legal__date">Last updated: <time dateTime={LAST_UPDATED.iso}>{LAST_UPDATED.label}</time></p>
          <p className="info-legal__notice" role="note">
            <strong>Template text — have it reviewed by a lawyer before launch.</strong>
          </p>
        </div>
      </header>

      <div className="container info-legal__layout">
        <nav className="info-toc" aria-label="On this page">
          <details className="info-toc__mobile" onClick={(e) => { if (e.target.closest('a')) e.currentTarget.open = false; }}>
            <summary>On this page</summary>
            {toc}
          </details>
          <div className="info-toc__desktop">
            <p className="info-toc__title">On this page</p>
            {toc}
          </div>
        </nav>

        <article className="info-prose">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="info-prose__sec" aria-labelledby={`${s.id}-h`}>
              <h2 id={`${s.id}-h`}><span className="info-prose__num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span> {s.title}</h2>
              {s.body}
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}
