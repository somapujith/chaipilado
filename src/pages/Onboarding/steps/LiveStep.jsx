import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '@/components/ui/Button.jsx';
import QrCode from '@/components/ui/QrCode.jsx';
import { copyText } from '@/components/ui/toast.jsx';
import { useAuth } from '@/lib/auth.jsx';
import { clearProgress, errorMessage, useBannerFocus } from '../helpers.js';

const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  x: `${(i * 37 + 6) % 96}%`,
  y: `${4 + ((i * 13) % 26)}%`,
  delay: `${((i * 0.17) % 1.4).toFixed(2)}s`,
  dur: `${(2.4 + ((i * 0.31) % 1.6)).toFixed(2)}s`,
  rot: `${((i * 53) % 90) - 45}deg`,
  size: `${1.1 + (i % 4) * 0.35}rem`,
  glyph: i % 3 === 0 ? '🫖' : '☕',
}));

export default function LiveStep() {
  const { creator, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState('');
  const bannerRef = useBannerFocus(banner);
  const shared = useRef(!!creator?.onboarding?.checklist?.shared);

  const url = `${window.location.origin}/${creator.handle}`;
  const shareText = `I’m now on ChaiPilaDo! Chai pila do ☕ ${url}`;

  const markShared = () => {
    if (shared.current) return;
    shared.current = true;
    updateProfile({ markShared: true }).catch(() => { shared.current = false; });
  };

  const copy = async () => {
    if (await copyText(url, 'Link copied. Now go share it!')) markShared();
  };

  const finish = async () => {
    if (busy) return;
    setBusy(true);
    setBanner('');
    try {
      await updateProfile({ onboardingCompleted: true });
      clearProgress();
      navigate('/dashboard');
    } catch (err) {
      setBanner(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="onb-confetti" aria-hidden="true">
        {CONFETTI.map((c, i) => (
          <span key={i} className="onb-confetti__cup" style={{ '--x': c.x, '--y': c.y, '--delay': c.delay, '--dur': c.dur, '--rot': c.rot, fontSize: c.size }}>{c.glyph}</span>
        ))}
      </div>

      <p className="eyebrow onb-eyebrow">Step 5 of 5</p>
      <h1 className="onb-title" tabIndex={-1} data-step-heading>Shabaash! You’re live 🎉</h1>
      <p className="onb-lead">Your page is up and the kettle is on. Share your link and let the chai come to you.</p>

      {banner && <div className="onb-banner" role="alert" tabIndex={-1} ref={bannerRef}>{banner}</div>}

      <div className="onb-live card">
        <p className="field__label" id="onb-url-label">Your page</p>
        <div className="onb-urlrow">
          <input className="input" readOnly value={url} aria-labelledby="onb-url-label" onFocus={(e) => e.target.select()} />
          <Button variant="dark" onClick={copy}>Copy link</Button>
        </div>
        <div className="onb-live__share">
          <div className="onb-live__qr">
            <QrCode value={url} size={132} centerMark label={`QR code for ${url}`} />
          </div>
          <div className="onb-share-btns">
            <p className="field__hint">Print it, pin it, put it in your bio.</p>
            <a className="btn btn--sm btn--white" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" onClick={markShared}>Share on WhatsApp</a>
            <a className="btn btn--sm btn--white" href={`https://x.com/intent/post?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" onClick={markShared}>Share on X</a>
          </div>
        </div>
      </div>

      <div className="onb-actions onb-actions--live">
        <Button size="lg" onClick={finish} aria-disabled={busy || undefined}>{busy ? 'One moment…' : 'Go to my dashboard'}</Button>
        <Link className="btn btn--white" to={`/${creator.handle}`}>View my page</Link>
      </div>
    </div>
  );
}
