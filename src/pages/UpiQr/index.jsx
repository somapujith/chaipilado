import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import { toast } from '@/components/ui/toast.jsx';
import { DEFAULT_STYLE, sanitizeStyle } from '@/lib/upiqr/index.js';
import PayForm from './PayForm.jsx';
import StylePanel from './StylePanel.jsx';
import Preview from './Preview.jsx';
import PosterTab from './PosterTab.jsx';
import RecentList from './RecentList.jsx';
import Tabs, { tabId, panelId } from './Tabs.jsx';
import { HowTo, Where, Embed, Faq, Cta } from './Sections.jsx';
import {
  EMPTY_FORM, DEFAULT_POSTER, MAX_RECENT, analyzeForm, makeRecent, readQueryPrefill, readStore,
  recentKey, useDebounced, useIsMobile, writeStore,
} from './hooks.js';
import './UpiQr.css';

const TABS = [
  { id: 'qr', label: 'QR code' },
  { id: 'poster', label: 'Printable poster' },
];

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

function loadInitial() {
  const store = readStore() || {};
  const f = store.form || {};
  const form = { pa: str(f.pa, 150), pn: str(f.pn, 99), am: str(f.am, 9), tn: str(f.tn, 80) };
  const fromLink = readQueryPrefill(typeof window !== 'undefined' ? window.location.search : '');
  const p = store.poster || {};
  const poster = {
    theme: ['chai', 'ink', 'plain'].includes(p.theme) ? p.theme : DEFAULT_POSTER.theme,
    headline: str(p.headline, 40),
    paper: p.paper === 'A4' ? 'A4' : 'A5',
  };
  let style;
  try {
    style = sanitizeStyle(store.style || DEFAULT_STYLE);
  } catch {
    style = sanitizeStyle(DEFAULT_STYLE);
  }
  const recent = (Array.isArray(store.recent) ? store.recent : [])
    .filter((r) => r && r.id && r.form && typeof r.form.pa === 'string' && r.style)
    .slice(0, MAX_RECENT);
  return { form: fromLink ? { ...EMPTY_FORM, ...form, ...fromLink } : { ...EMPTY_FORM, ...form }, style, poster, recent, fromLink: !!fromLink };
}

const TRUST = ['No signup', 'Works offline-ish', 'Free forever', 'Works with GPay, PhonePe, Paytm, BHIM'];

export default function UpiQr() {
  const [init] = useState(loadInitial);
  const [form, setForm] = useState(init.form);
  const [style, setStyle] = useState(init.style);
  const [poster, setPoster] = useState(init.poster);
  const [recent, setRecent] = useState(init.recent);
  const [lastImage, setLastImage] = useState(init.style.logo?.kind === 'image' ? init.style.logo.dataUrl : '');
  const [tab, setTab] = useState('qr');
  const [linkNotice, setLinkNotice] = useState(init.fromLink);
  const tabBase = useId();
  const previewRef = useRef(null);
  const mobile = useIsMobile();

  useEffect(() => {
    const prev = document.title;
    document.title = 'Free UPI QR code generator | ChaiPilaDo';
    return () => { document.title = prev; };
  }, []);

  const analysis = useMemo(() => analyzeForm(form), [form]);
  // A logo covers the centre, so error correction is forced to the strongest level.
  const effStyle = useMemo(() => (style.logo ? { ...style, ecl: 'H' } : style), [style]);

  const liveBundle = useMemo(() => ({ payload: analysis.payload, style: effStyle, poster }), [analysis.payload, effStyle, poster]);
  const snap = useDebounced(liveBundle, 120);

  // Persist (debounced) — everything stays in this browser.
  useEffect(() => {
    const t = setTimeout(() => writeStore({ v: 1, form, style, poster, recent }), 300);
    return () => clearTimeout(t);
  }, [form, style, poster, recent]);

  const patchStyle = useCallback((p) => setStyle((s) => sanitizeStyle({ ...s, ...p })), []);
  const applyPreset = useCallback((preset) => {
    if (!preset) return;
    setStyle((s) => {
      const next = sanitizeStyle(preset.style);
      return preset.style.logo ? next : { ...next, logo: s.logo, logoScale: s.logoScale, ecl: s.logo ? 'H' : next.ecl };
    });
  }, []);

  const saveRecent = useCallback(() => {
    if (!analysis.ready) return;
    const entry = makeRecent(form, style, poster);
    setRecent((list) => [entry, ...list.filter((r) => recentKey(r) !== recentKey(entry))].slice(0, MAX_RECENT));
  }, [analysis.ready, form, style, poster]);

  function restore(r) {
    setForm({ ...EMPTY_FORM, ...r.form });
    const s = sanitizeStyle(r.style);
    setStyle(s);
    if (s.logo?.kind === 'image') setLastImage(s.logo.dataUrl);
    if (r.poster) setPoster({ ...DEFAULT_POSTER, ...r.poster });
    setLinkNotice(false);
    toast('Restored. Scroll up to see it.', 'success');
    previewRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  }

  function reset() {
    setForm(EMPTY_FORM);
    setStyle(sanitizeStyle(DEFAULT_STYLE));
    setPoster(DEFAULT_POSTER);
    setLastImage('');
    setLinkNotice(false);
    toast('Back to a fresh start');
  }

  return (
    <div className="upiqr">
      <header className="upiqr-hero">
        <div className="container upiqr-hero__inner">
          <div className="upiqr-hero__text">
            <p className="eyebrow">Free tool</p>
            <h1>Free UPI QR code generator</h1>
            <p className="upiqr-hero__sub">
              Type your UPI ID, get a scan-ready QR for your shop, stall, invoice or Instagram bio. No sign-up. No fees. Nothing leaves your browser.
            </p>
            <p className="deva upiqr-hero__deva" lang="hi">अपना UPI QR बनाइए, बिल्कुल मुफ़्त</p>
            <ul className="upiqr-trust" aria-label="Why people use it">
              {TRUST.map((t) => (
                <li key={t} className="chip"><span aria-hidden="true">✓</span> {t}</li>
              ))}
            </ul>
          </div>
          <ChaiCup size={168} className="upiqr-hero__cup" />
        </div>
      </header>

      <div className="container upiqr-main" id="upiqr-tool">
        {linkNotice && (
          <p className="upiqr-notice card card--soft" role="status">
            Details filled in from the link you opened. Check them, then download.
          </p>
        )}

        <div className="upiqr-tool">
          <div className="upiqr-col upiqr-col--form">
            <div className="upiqr-order-1"><PayForm form={form} setForm={setForm} analysis={analysis} onReset={reset} /></div>
            <div className="upiqr-order-3"><StylePanel style={style} patch={patchStyle} applyPreset={applyPreset} lastImage={lastImage} setLastImage={setLastImage} /></div>
            <div className="upiqr-order-4">
              <RecentList
                items={recent}
                onRestore={restore}
                onDelete={(id) => setRecent((l) => l.filter((r) => r.id !== id))}
                onClear={() => setRecent([])}
              />
            </div>
          </div>

          <section className="upiqr-col upiqr-col--preview upiqr-order-2" ref={previewRef} aria-label="Live preview">
            <div className="card upiqr-previewcard">
              <Tabs idBase={tabBase} label="Preview type" tabs={TABS} value={tab} onChange={setTab} />
              <div role="tabpanel" id={panelId(tabBase, 'qr')} aria-labelledby={tabId(tabBase, 'qr')} hidden={tab !== 'qr'} className="upiqr-panel">
                {tab === 'qr' && <Preview analysis={analysis} form={form} snap={snap} style={effStyle} mobile={mobile} onUsed={saveRecent} />}
              </div>
              <div role="tabpanel" id={panelId(tabBase, 'poster')} aria-labelledby={tabId(tabBase, 'poster')} hidden={tab !== 'poster'} className="upiqr-panel">
                {tab === 'poster' && <PosterTab analysis={analysis} form={form} snap={snap} style={effStyle} poster={poster} setPoster={setPoster} onUsed={saveRecent} />}
              </div>
            </div>
          </section>
        </div>

        <HowTo />
        <Where />
        <Embed analysis={analysis} form={form} />
        <Faq />
        <Cta />
      </div>
    </div>
  );
}
