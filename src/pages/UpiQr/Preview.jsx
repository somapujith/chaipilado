import { useMemo, useState } from 'react';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import { toast, copyText } from '@/components/ui/toast.jsx';
import {
  renderSvg, renderPngBlob, downloadBlob, exportFilename, checkScannability,
} from '@/lib/upiqr/index.js';
import { formatINR } from '@/lib/upi.js';
import { svgDataUrl, canCopyImage, copyImage, printInIframe, qrPrintHtml, shareUrl } from './hooks.js';

const SAMPLE_TEXT = 'upi://pay?pa=yourname%40okaxis&pn=Your%20Name&cu=INR';
const LEVELS = {
  good: { chip: 'chip--green', label: 'Scan-ready' },
  risky: { chip: 'chip--yellow', label: 'Risky: test before printing' },
  bad: { chip: 'chip--red', label: "Won't scan reliably" },
};

function safe(fn, fallback) {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export default function Preview({ analysis, form, snap, style, mobile, onUsed }) {
  const [busy, setBusy] = useState('');
  const { ready, payload, pa } = analysis;

  // What we draw is debounced (snap); what we export is always the live value.
  const drawn = useMemo(() => {
    if (!ready || !snap.payload) return { url: '', error: '' };
    try {
      return { url: svgDataUrl(renderSvg(snap.payload, snap.style, { size: 560 })), error: '' };
    } catch {
      return { url: '', error: 'That is too much text for one QR code. Shorten the name or note.' };
    }
  }, [ready, snap.payload, snap.style]);

  const sampleUrl = useMemo(() => safe(() => svgDataUrl(renderSvg(SAMPLE_TEXT, { ...snap.style, logo: null, gradient: null }, { size: 360 })), ''), [snap.style]);
  const scan = useMemo(() => safe(() => checkScannability(snap.style), { ok: true, level: 'good', warnings: [] }), [snap.style]);
  const warnings = useMemo(() => {
    const w = [...(scan.warnings || [])];
    if (snap.payload.length > 260) w.push('Long text makes a dense code. A shorter note scans faster.');
    return w;
  }, [scan, snap.payload]);
  const level = LEVELS[scan.level] || LEVELS.good;

  const name = form.pn.trim();
  const fileName = (ext) => exportFilename({ payeeName: name, upiId: pa, ext });

  async function run(key, fn, okMsg) {
    if (!ready || busy) return;
    setBusy(key);
    try {
      await fn();
      onUsed?.();
      if (okMsg) toast(okMsg, 'success');
    } catch (e) {
      toast(e?.message ? `Could not do that: ${e.message}` : 'Something went wrong. Try again.', 'error');
    } finally {
      setBusy('');
    }
  }

  const downloadPng = () => run('png', async () => downloadBlob(await renderPngBlob(payload, style, { size: 1024 }), fileName('png')), 'PNG saved');
  const downloadSvg = () =>
    run('svg', async () => downloadBlob(new Blob([renderSvg(payload, style, { size: 1024 })], { type: 'image/svg+xml;charset=utf-8' }), fileName('svg')), 'SVG saved');
  const copyPng = () => run('copy', () => copyImage(renderPngBlob(payload, style, { size: 1024 })), 'QR image copied');
  const print = () => run('print', async () => printInIframe(qrPrintHtml(renderSvg(payload, style, { size: 800 }), { name, upiId: pa })));
  const share = () => {
    onUsed?.();
    copyText(shareUrl(form), 'Link copied. It opens this tool with your details filled in.');
  };

  const status = !ready
    ? analysis.vpa.valid
      ? analysis.amountError || analysis.buildError
      : 'Enter a valid UPI ID to see your QR code.'
    : drawn.error || 'QR code is ready.';

  const showSample = !ready || !drawn.url;
  const disabled = !ready || !drawn.url;

  return (
    <div className="upiqr-preview">
      <div className={`upiqr-stage${showSample ? ' upiqr-stage--empty' : ''}`}>
        {showSample ? (
          <>
            {sampleUrl && <img className="upiqr-stage__img upiqr-stage__img--dim" src={sampleUrl} alt="" aria-hidden="true" width="360" height="360" />}
            <div className="upiqr-stage__empty">
              <span className="upiqr-stage__cup"><ChaiCup size={84} /></span>
              <p className="upiqr-stage__msg">{drawn.error || (analysis.vpa.valid && (analysis.amountError || analysis.buildError)) || 'Enter a valid UPI ID'}</p>
              {!analysis.vpa.valid && !pa && <p className="upiqr-stage__sub muted">Your QR appears here, live.</p>}
            </div>
          </>
        ) : (
          <img className="upiqr-stage__img upiqr-stage__img--live" key={ready ? 'r' : 'e'} src={drawn.url} alt={`UPI payment QR code for ${pa}${name ? ` (${name})` : ''}`} width="560" height="560" />
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">{status}</p>

      <div className="upiqr-scan" role="status" aria-live="polite" aria-atomic="true">
        <div className="row">
          <span className={`chip ${level.chip}`}>{level.label}</span>
          <span className="muted upiqr-scan__note">Scannability check</span>
        </div>
        {warnings.length > 0 && (
          <ul className="upiqr-scan__list">
            {warnings.map((w) => <li key={w}>{w}</li>)}
          </ul>
        )}
      </div>

      <div className="upiqr-actions" role="group" aria-label="Export your QR code">
        <button type="button" className="btn btn--sm" onClick={downloadPng} disabled={disabled || busy === 'png'}>{busy === 'png' ? 'Making PNG…' : 'Download PNG'}</button>
        <button type="button" className="btn btn--sm btn--white" onClick={downloadSvg} disabled={disabled}>Download SVG</button>
        {canCopyImage() && (
          <button type="button" className="btn btn--sm btn--white" onClick={copyPng} disabled={disabled || busy === 'copy'}>Copy image</button>
        )}
        <button type="button" className="btn btn--sm btn--white" onClick={print} disabled={disabled}>Print</button>
        <button type="button" className="btn btn--sm btn--ghost" onClick={share} disabled={disabled}>Copy share link</button>
      </div>

      <div className="upiqr-code">
        <div className="upiqr-code__head">
          <span className="field__label" id="upiqr-code-label">Encoded UPI link</span>
          <button type="button" className="btn btn--sm btn--white" disabled={!ready} onClick={() => copyText(payload, 'UPI link copied')}>Copy</button>
        </div>
        <pre className="upiqr-code__box" tabIndex={0} role="region" aria-labelledby="upiqr-code-label"><code>{ready ? payload : 'upi://pay?pa=…'}</code></pre>
      </div>

      <div className="upiqr-test card card--soft">
        <strong>Test it</strong>
        {mobile ? (
          <>
            <p className="muted">Check how it looks inside your UPI app. Verify the name and amount, then cancel the payment.</p>
            {ready ? (
              <a className="btn btn--sm btn--dark" href={payload}>Open in UPI app</a>
            ) : (
              <span className="btn btn--sm btn--dark" aria-disabled="true">Open in UPI app</span>
            )}
          </>
        ) : (
          <p className="muted">Scan with your phone: open GPay, PhonePe, Paytm or BHIM, tap Scan, and point it at the code. You should see {name || 'your name'}{analysis.amount ? ` and ${formatINR(analysis.amount)}` : ''} before you pay.</p>
        )}
      </div>
    </div>
  );
}
