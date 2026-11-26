import { useId, useMemo, useState } from 'react';
import { renderPosterSvg, renderPosterPng, downloadBlob, exportFilename } from '@/lib/upiqr/index.js';
import { toast } from '@/components/ui/toast.jsx';
import { RadioGroup } from './Controls.jsx';
import { svgDataUrl, printInIframe, posterPrintHtml } from './hooks.js';

const THEMES = [
  { value: 'chai', label: 'Chai', swatch: 'upiqr-theme--chai' },
  { value: 'ink', label: 'Ink', swatch: 'upiqr-theme--ink' },
  { value: 'plain', label: 'Plain', swatch: 'upiqr-theme--plain' },
];

export default function PosterTab({ analysis, form, snap, style, poster, setPoster, onUsed }) {
  const headId = useId();
  const [busy, setBusy] = useState('');
  const { ready, pa } = analysis;
  const name = form.pn.trim();

  const args = (src) => ({
    text: src.payload,
    style: src.style,
    payeeName: name,
    upiId: pa,
    amount: analysis.amount || undefined,
    headline: src.poster.headline.trim() || undefined,
    theme: src.poster.theme,
  });

  const preview = useMemo(() => {
    if (!ready || !snap.payload) return { url: '', error: '' };
    try {
      return { url: svgDataUrl(renderPosterSvg(args(snap))), error: '' };
    } catch {
      return { url: '', error: 'Could not draw the poster. Try a shorter name or note.' };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, snap, name, pa, analysis.amount]);

  const live = () => ({ payload: analysis.payload, style, poster });
  const liveSvg = () => renderPosterSvg(args(live()));
  const baseName = (ext) => exportFilename({ payeeName: name, upiId: pa, ext }).replace(/(\.[a-z0-9]+)$/i, '-poster$1');

  async function run(key, fn) {
    if (!ready || busy) return;
    setBusy(key);
    try {
      await fn();
      onUsed?.();
    } catch (e) {
      toast(e?.message ? `Could not do that: ${e.message}` : 'Something went wrong. Try again.', 'error');
    } finally {
      setBusy('');
    }
  }

  const downloadPng = () =>
    run('png', async () => {
      downloadBlob(await renderPosterPng(args(live()), { width: 1480 }), baseName('png'));
      toast('Poster PNG saved', 'success');
    });
  const downloadSvg = () =>
    run('svg', async () => {
      downloadBlob(new Blob([liveSvg()], { type: 'image/svg+xml;charset=utf-8' }), baseName('svg'));
      toast('Poster SVG saved', 'success');
    });
  const print = () => run('print', async () => printInIframe(posterPrintHtml(liveSvg(), poster.paper)));

  const set = (p) => setPoster((s) => ({ ...s, ...p }));

  return (
    <div className="upiqr-poster">
      <RadioGroup
        legend="Poster theme"
        value={poster.theme}
        onChange={(v) => set({ theme: v })}
        minWidth="5rem"
        options={THEMES.map((t) => ({ value: t.value, label: t.label, icon: <span className={`upiqr-theme ${t.swatch}`} aria-hidden="true" /> }))}
      />
      <div className="upiqr-split upiqr-split--tight">
        <div className="field">
          <label className="field__label" htmlFor={headId}>Headline</label>
          <input id={headId} className="input" value={poster.headline} maxLength={40} placeholder="Scan & Pay" onChange={(e) => set({ headline: e.target.value })} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor={`${headId}-paper`}>Print size</label>
          <select id={`${headId}-paper`} className="select" value={poster.paper} onChange={(e) => set({ paper: e.target.value })}>
            <option value="A5">A5 (counter standee)</option>
            <option value="A4">A4 (wall poster)</option>
          </select>
        </div>
      </div>

      <div className={`upiqr-poster__frame${preview.url ? '' : ' upiqr-poster__frame--empty'}`}>
        {preview.url ? (
          <img src={preview.url} alt={`Scan and pay poster for ${name || pa}`} className="upiqr-poster__img" />
        ) : (
          <p className="upiqr-poster__msg" role="status">{preview.error || 'Enter a valid UPI ID to preview your poster.'}</p>
        )}
      </div>

      <div className="upiqr-actions" role="group" aria-label="Export your poster">
        <button type="button" className="btn btn--sm" onClick={downloadPng} disabled={!preview.url || busy === 'png'}>{busy === 'png' ? 'Making PNG…' : 'Download poster PNG'}</button>
        <button type="button" className="btn btn--sm btn--white" onClick={downloadSvg} disabled={!preview.url}>Download SVG</button>
        <button type="button" className="btn btn--sm btn--white" onClick={print} disabled={!preview.url}>Print poster</button>
      </div>
      <p className="field__hint">Printing tip: choose "Actual size" and turn on background graphics so the colours come out.</p>
    </div>
  );
}
