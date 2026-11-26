import { useRef, useState } from 'react';
import { api } from '@/lib/api.js';
import QrCode from '@/components/ui/QrCode.jsx';
import { copyText } from '@/components/ui/toast.jsx';
import Icon from './Icons.jsx';
import { pageUrl } from './helpers.js';

function downloadSvgFrom(container, filename) {
  const svg = container?.querySelector('svg');
  if (!svg) return;
  const clone = svg.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', '512');
  clone.setAttribute('height', '512');
  const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ShareCard({ creator, updateProfile }) {
  const url = pageUrl(creator.handle);
  const qrRef = useRef(null);
  const text = `Buy me a chai ☕ ${url}`;

  const markShared = () => {
    if (!creator.onboarding?.checklist?.shared) updateProfile({ markShared: true }).catch(() => {});
  };

  return (
    <section className="card dash-card" id="dash-share" aria-labelledby="dash-share-h" tabIndex={-1}>
      <h2 id="dash-share-h" className="dash-card__title">Share your page</h2>
      <p className="muted">Anyone with this link can buy you a chai. No sign-up needed for them.</p>

      <div className="dash-copy">
        <input className="input dash-copy__input" readOnly value={url} aria-label="Your page URL" onFocus={(e) => e.target.select()} />
        <button type="button" className="btn btn--sm" onClick={() => { copyText(url, 'Page link copied!'); markShared(); }}>
          <Icon name="copy" size={18} /> Copy
        </button>
      </div>

      <div className="dash-share">
        <div className="dash-qr" ref={qrRef}>
          <QrCode value={url} size={148} centerMark label={`QR code for ${url}`} />
        </div>
        <div className="dash-share__btns">
          <a className="btn btn--white btn--sm" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={markShared}>
            Share on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
          </a>
          <a className="btn btn--white btn--sm" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent('Buy me a chai ☕')}&url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" onClick={markShared}>
            Share on X<span className="sr-only"> (opens in a new tab)</span>
          </a>
          <button type="button" className="btn btn--white btn--sm" onClick={() => downloadSvgFrom(qrRef.current, `${creator.handle}-chaipilado-qr.svg`)}>
            <Icon name="download" size={18} /> Download QR (SVG)
          </button>
          <p className="muted dash-nomargin dash-small">Print it for your stall, stream or slides.</p>
        </div>
      </div>
    </section>
  );
}

const THEMES = [
  { id: 'yellow', label: 'Yellow' },
  { id: 'black', label: 'Black' },
  { id: 'white', label: 'White' },
];

export function EmbedCard({ creator }) {
  const [theme, setTheme] = useState('yellow');
  const [imgFailed, setImgFailed] = useState(false);
  const url = pageUrl(creator.handle);
  const src = api.buttonUrl(creator.handle, theme);
  const abs = `${window.location.origin}${src}`;
  const markdown = `[![Chai pila do](${abs})](${url})`;
  const html = `<a href="${url}" target="_blank" rel="noopener"><img src="${abs}" alt="Chai pila do" height="48"></a>`;

  return (
    <section className="card dash-card" aria-labelledby="dash-embed-h">
      <h2 id="dash-embed-h" className="dash-card__title">Embed a chai button</h2>
      <p className="muted">Drop it in your README, blog or website. It links straight to your page.</p>

      <div className="dash-themes" role="radiogroup" aria-label="Button theme">
        {THEMES.map((t) => (
          <label key={t.id} className={`dash-theme${theme === t.id ? ' is-on' : ''}`}>
            <input type="radio" name="dash-embed-theme" value={t.id} checked={theme === t.id} onChange={() => { setTheme(t.id); setImgFailed(false); }} />
            {t.label}
          </label>
        ))}
      </div>

      <div className="dash-embed-preview">
        {imgFailed ? (
          <span className="muted dash-small">Preview unavailable right now. The snippets below still work.</span>
        ) : (
          <img src={src} alt={`Chai pila do button, ${theme} theme`} height="48" onError={() => setImgFailed(true)} />
        )}
      </div>

      {[{ id: 'md', label: 'Markdown', code: markdown }, { id: 'html', label: 'HTML', code: html }].map((s) => (
        <div className="dash-snippet" key={s.id}>
          <div className="dash-snippet__head">
            <span className="field__label">{s.label}</span>
            <button type="button" className="btn btn--white btn--sm" onClick={() => copyText(s.code, `${s.label} copied!`)}>
              <Icon name="copy" size={16} /> Copy<span className="sr-only"> {s.label} snippet</span>
            </button>
          </div>
          <pre className="dash-code" role="region" tabIndex={0} aria-label={`${s.label} snippet`}><code>{s.code}</code></pre>
        </div>
      ))}
    </section>
  );
}
