import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button.jsx';
import './info.css';

/** Tipped-over kulhad, a puddle of chai and a few drops. Decorative. */
function SpilledKulhad() {
  return (
    <svg className="info-nf__art" viewBox="0 0 320 210" role="img" aria-label="A kulhad of chai knocked over on its side, with the chai spilled in a puddle">
      {/* ground shadow + puddle */}
      <ellipse cx="170" cy="186" rx="150" ry="10" fill="var(--ink-200)" />
      <g className="info-nf__puddle">
        <path d="M150 168c14-10 36-6 52-10 22-6 40 2 64 0 28-2 38 12 24 22-14 12-44 10-70 12-28 2-48 6-66-2-14-6-18-14-4-22z" fill="var(--nf-chai)" stroke="var(--ink-900)" strokeWidth="3" strokeLinejoin="round" />
        <path d="M200 176c12-3 24-3 36 0" fill="none" stroke="var(--ink-900)" strokeWidth="2.5" strokeLinecap="round" opacity=".35" />
      </g>
      <ellipse className="info-nf__ripple" cx="228" cy="180" rx="22" ry="5" fill="none" stroke="var(--ink-900)" strokeWidth="2" opacity=".35" />
      {/* pour stream from the cup's mouth */}
      <path d="M150 128c14 4 22 14 24 32 .5 6 0 12-2 18" fill="none" stroke="var(--nf-chai)" strokeWidth="12" strokeLinecap="round" />
      {/* tipped cup (the ChaiCup shapes, rotated) */}
      <g transform="translate(112 138) scale(2.4) rotate(78) translate(-32 -41)">
        <path d="M14 26h36l-6 28q-.5 2-2.5 2H22.5q-2 0-2.5-2z" fill="var(--kulhad-500)" stroke="var(--ink-900)" strokeWidth="3" strokeLinejoin="round" />
        <ellipse cx="32" cy="26" rx="18" ry="4.5" fill="var(--ink-900)" stroke="var(--ink-900)" strokeWidth="3" />
        <path d="M32 50c-6-4.5-8-7-8-9.5a4 4 0 0 1 8-.8 4 4 0 0 1 8 .8c0 2.5-2 5-8 9.5z" fill="var(--ink-50)" stroke="var(--ink-900)" strokeWidth="1.5" strokeLinejoin="round" />
      </g>
      {/* splashes */}
      <g fill="var(--nf-chai)" stroke="var(--ink-900)" strokeWidth="2.5">
        <circle cx="262" cy="150" r="5" />
        <circle cx="284" cy="164" r="3.5" />
        <circle cx="240" cy="140" r="3" />
      </g>
      {/* confusion marks */}
      <g fontFamily="var(--font-display)" fontWeight="900" fill="var(--ink-900)">
        <text x="70" y="64" fontSize="44" transform="rotate(-14 70 64)">?</text>
        <text x="104" y="46" fontSize="26" transform="rotate(10 104 46)" fill="var(--kulhad-600)">?</text>
      </g>
    </svg>
  );
}

export default function NotFound() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');

  useEffect(() => { document.title = 'Page not found · ChaiPilaDo'; }, []);

  const submit = (e) => {
    e.preventDefault();
    const term = q.trim();
    navigate(term ? `/explore?q=${encodeURIComponent(term)}` : '/explore');
  };

  return (
    <div className="info-nf">
      <div className="container info-nf__inner">
        <div className="info-nf__copy">
          <p className="info-nf__code" aria-hidden="true">404</p>
          <p className="eyebrow"><span className="deva info-nf__deva" lang="hi">अरे!</span> Page not found</p>
          <h1 className="info-nf__title">Arre! Ye page nahi mila</h1>
          <p className="info-nf__text">The chai spilled and so did this link. The page you’re after may have moved, or the address has a typo. Look for a creator instead:</p>

          <form className="info-nf__search" role="search" onSubmit={submit}>
            <label htmlFor="nf-q" className="info-nf__label">Search creators</label>
            <div className="info-nf__row">
              <input id="nf-q" className="input" type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, topic or handle" autoComplete="off" maxLength={80} />
              <Button type="submit" variant="dark">Search</Button>
            </div>
          </form>

          <div className="row info-nf__actions">
            <Button to="/">Take me home</Button>
            <Button to="/explore" variant="white">Explore creators</Button>
          </div>
        </div>
        <div className="info-nf__figure">
          <SpilledKulhad />
        </div>
      </div>
    </div>
  );
}
