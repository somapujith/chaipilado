import { useMemo } from 'react';
import { renderSvg, buildUpiPayload } from '@/lib/upiqr/index.js';
import { formatINR } from '@/lib/upi.js';
import { svgDataUrl } from './hooks.js';

function Thumb({ entry }) {
  const url = useMemo(() => {
    try {
      const { pa, pn, am, tn } = entry.form;
      return svgDataUrl(renderSvg(buildUpiPayload({ pa, pn, am, tn }), entry.style, { size: 96 }));
    } catch {
      return '';
    }
  }, [entry]);
  return url ? <img src={url} alt="" width="48" height="48" className="upiqr-recent__thumb" /> : <span className="upiqr-recent__thumb" />;
}

export default function RecentList({ items, onRestore, onDelete, onClear }) {
  if (!items.length) return null;
  return (
    <section className="card card--soft upiqr-card" aria-labelledby="upiqr-recent-h">
      <div className="upiqr-card__head">
        <h2 id="upiqr-recent-h" className="upiqr-card__title">Recent QR codes</h2>
        <button type="button" className="btn btn--sm btn--ghost" onClick={onClear}>Clear all</button>
      </div>
      <p className="field__hint">Saved only in this browser when you export. Click one to bring it back.</p>
      <ul className="upiqr-recent">
        {items.map((r) => (
          <li key={r.id} className="upiqr-recent__item">
            <button type="button" className="upiqr-recent__main" onClick={() => onRestore(r)}>
              <Thumb entry={r} />
              <span className="upiqr-recent__text">
                <strong>{r.form.pn || r.form.pa}</strong>
                <span className="muted">{r.form.pn ? `${r.form.pa} · ` : ''}{r.form.am ? formatINR(r.form.am) : 'any amount'}</span>
              </span>
            </button>
            <button type="button" className="btn btn--sm btn--ghost upiqr-recent__del" onClick={() => onDelete(r.id)} aria-label={`Remove ${r.form.pn || r.form.pa} from recent`}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
