import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, ApiError } from '../../lib/api.js';
import { formatINR } from '../../lib/upi.js';
import ChaiCup from '../ui/ChaiCup.jsx';
import QrCode from '../ui/QrCode.jsx';
import Button from '../ui/Button.jsx';
import { copyText } from '../ui/toast.jsx';
import { chaiLabel, focusableIn, isMobileDevice } from './helpers.js';
import './support.css';

const EXIT_MS = 260; // a touch longer than --dur-base so the exit animation can finish

const RAIN = [
  { x: '6%', d: '0s', t: '2.1s', r: '-25deg' }, { x: '18%', d: '0.25s', t: '2.4s', r: '30deg' },
  { x: '30%', d: '0.1s', t: '1.9s', r: '-40deg' }, { x: '42%', d: '0.45s', t: '2.5s', r: '20deg' },
  { x: '54%', d: '0.05s', t: '2.2s', r: '-15deg' }, { x: '66%', d: '0.35s', t: '2s', r: '45deg' },
  { x: '78%', d: '0.2s', t: '2.4s', r: '-30deg' }, { x: '90%', d: '0.5s', t: '2.1s', r: '25deg' },
  { x: '12%', d: '0.7s', t: '2.3s', r: '35deg' }, { x: '48%', d: '0.8s', t: '2.2s', r: '-20deg' },
  { x: '72%', d: '0.65s', t: '2s', r: '15deg' }, { x: '34%', d: '0.9s', t: '2.4s', r: '-35deg' },
];

/**
 * UPI payment modal.
 *   <PayDialog open onClose={(reason) => void} creator={PublicCreator} result={createSupport response} onPaid={(support) => void} />
 * `onClose(reason)`: 'dismiss' (Esc / backdrop / ×), 'change' ("Change amount" — discard the pending result),
 * 'done' (finished). `onPaid` fires when the supporter taps "I've paid" (claim accepted) or finishes the demo flow.
 * Internal state (step, errors) lives here and survives close/reopen; it resets when `result.support.id` changes.
 */
export default function PayDialog({ open, onClose, creator, result, onPaid }) {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open) return undefined;
    const t = setTimeout(() => setMounted(false), EXIT_MS);
    return () => clearTimeout(t);
  }, [open]);

  const resultId = result?.support?.id ?? null;
  const [seenId, setSeenId] = useState(resultId);
  const [step, setStep] = useState('pay'); // 'pay' | 'done'
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState(null); // { message, expired }
  if (seenId !== resultId) {
    setSeenId(resultId);
    setStep('pay');
    setClaiming(false);
    setClaimError(null);
  }

  const claim = async () => {
    if (claiming || !result) return;
    setClaiming(true);
    setClaimError(null);
    try {
      if (!result.demo) await api.claimSupport(result.support.id, result.claimToken);
      setStep('done');
      onPaid?.({ ...result.support, status: 'claimed' });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setClaimError({ expired: true, message: 'This payment request has expired. Please start a new one.' });
      } else if (err instanceof ApiError && err.status === 429) {
        setClaimError({ message: 'Slow down a little — too many tries. Wait a few seconds and tap again.' });
      } else {
        setClaimError({ message: err?.message || "Couldn't reach the server. Check your connection and try again." });
      }
    } finally {
      setClaiming(false);
    }
  };

  if (!mounted || !result) return null;
  return createPortal(
    <DialogPanel
      closing={!open}
      step={step}
      claiming={claiming}
      claimError={claimError}
      onClaim={claim}
      onClose={onClose}
      creator={creator}
      result={result}
    />,
    document.body,
  );
}

function DialogPanel({ closing, step, claiming, claimError, onClaim, onClose, creator, result }) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef(null);
  const headingRef = useRef(null);
  const downOnBackdrop = useRef(false);
  const triggerRef = useRef(null);
  if (triggerRef.current === null && typeof document !== 'undefined') triggerRef.current = document.activeElement;

  const requestClose = useCallback((reason = 'dismiss') => {
    if (claiming) return;
    onClose?.(step === 'done' ? 'done' : reason);
  }, [claiming, onClose, step]);

  // Focus in on open, back to the trigger on close; lock body scroll while mounted.
  useEffect(() => {
    const trigger = triggerRef.current;
    panelRef.current?.focus({ preventScroll: true });
    const { overflow, paddingRight } = document.body.style;
    const gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      if (trigger && trigger.isConnected && typeof trigger.focus === 'function') trigger.focus({ preventScroll: true });
    };
  }, []);

  // After "I've paid" the button we were on disappears: move focus to the new heading.
  useEffect(() => {
    if (step === 'done') headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); requestClose('dismiss'); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [requestClose]);

  const trap = (e) => {
    if (e.key !== 'Tab') return;
    const items = focusableIn(panelRef.current);
    if (!items.length) { e.preventDefault(); panelRef.current?.focus(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panelRef.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  };

  return (
    <div
      className="support-overlay"
      data-state={closing ? 'closed' : 'open'}
      onMouseDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (downOnBackdrop.current && e.target === e.currentTarget) requestClose('dismiss'); downOnBackdrop.current = false; }}
    >
      <div
        ref={panelRef}
        className="support-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        onKeyDown={trap}
      >
        <button type="button" className="support-dialog__close" aria-label="Close" onClick={() => requestClose('dismiss')}>
          <span aria-hidden="true">×</span>
        </button>
        {step === 'done' ? (
          <DoneStep titleId={titleId} descId={descId} headingRef={headingRef} creator={creator} result={result} onDone={() => requestClose('done')} />
        ) : (
          <PayStep
            titleId={titleId}
            descId={descId}
            creator={creator}
            result={result}
            claiming={claiming}
            claimError={claimError}
            onClaim={onClaim}
            onChange={() => requestClose('change')}
          />
        )}
      </div>
    </div>
  );
}

function CopyButton({ text, label }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return undefined;
    const t = setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <button
      type="button"
      className="btn btn--white btn--sm support-copy"
      aria-label={`Copy ${label}`}
      onClick={async () => { if (await copyText(text, `${label} copied`)) setDone(true); }}
    >
      {done ? 'Copied ✓' : 'Copy'}
    </button>
  );
}

function AppButtons({ links, onLeave }) {
  const apps = [
    ['gpay', 'GPay'],
    ['phonepe', 'PhonePe'],
    ['paytm', 'Paytm'],
    ['any', 'Any UPI app'],
  ].filter(([k]) => links?.[k]);
  if (!apps.length) return null;
  return (
    <div className="support-apps">
      <div className="support-apps__grid">
        {apps.map(([k, label]) => (
          <a key={k} className={`btn ${k === 'any' ? 'btn--dark' : 'btn--white'}`} href={links[k]} onClick={onLeave}>{label}</a>
        ))}
      </div>
      <p className="support-apps__hint">Opens your UPI app. If nothing opens, scan the QR or copy the UPI ID below.</p>
    </div>
  );
}

function PayStep({ titleId, descId, creator, result, claiming, claimError, onClaim, onChange }) {
  const { support, upi, demo } = result;
  const amount = formatINR(support.amount);
  const [mobile] = useState(isMobileDevice);
  const [nudge, setNudge] = useState(false);
  const leftRef = useRef(false);

  // When the supporter comes back from their UPI app, gently point at "I've paid".
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible' && leftRef.current) { leftRef.current = false; setNudge(true); }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const qr = upi && (
    <div className="support-qr">
      <div className="support-qr__frame">
        <QrCode value={upi.uri} centerMark size={240} label={`UPI QR code to pay ${amount} to ${creator.name}`} />
      </div>
      <p className="support-qr__cap">Scan with any UPI app</p>
    </div>
  );
  const apps = upi && <AppButtons links={upi.links} onLeave={() => { leftRef.current = true; }} />;

  return (
    <div className="support-step">
      <p className="eyebrow support-step__eyebrow">Step 1 of 2 · Pay</p>
      <h2 id={titleId} className="support-amount">
        <span className="sr-only">Pay </span>{amount}
      </h2>
      <p id={descId} className="support-who">{chaiLabel(support.chais)} for {creator.name}</p>

      {demo || !upi ? (
        <>
          <div className="support-demo" role="note">
            <strong>This is a demo creator — no real money moves.</strong>
            <span>Your message has already been saved. Tap below to finish.</span>
          </div>
          <div className="support-actions">
            <Button size="lg" block aria-disabled={claiming} aria-busy={claiming || undefined} onClick={onClaim}>
              {claiming ? 'Sending…' : 'Send my message (demo)'}
            </Button>
            <Button variant="ghost" block onClick={onChange}>Change amount</Button>
          </div>
        </>
      ) : (
        <>
          {mobile ? (
            <>
              {apps}
              <details className="support-more">
                <summary>Show QR code instead</summary>
                {qr}
              </details>
            </>
          ) : (
            <>
              {qr}
              <details className="support-more">
                <summary>Pay from phone instead</summary>
                {apps}
              </details>
            </>
          )}

          <dl className="support-facts">
            <div className="support-facts__row">
              <dt>Pay to (UPI ID)</dt>
              <dd><code className="support-facts__val">{upi.pa}</code><CopyButton text={upi.pa} label="UPI ID" /></dd>
            </div>
            <div className="support-facts__row">
              <dt>Amount</dt>
              <dd><span className="support-facts__val">{amount}</span></dd>
            </div>
            {upi.tn && (
              <div className="support-facts__row">
                <dt>Note</dt>
                <dd><span className="support-facts__val">{upi.tn}</span><CopyButton text={upi.tn} label="note" /></dd>
              </div>
            )}
          </dl>

          <p className="support-micro">Pay in your UPI app, then come back and tap &lsquo;I&rsquo;ve paid&rsquo;. {creator.name} will confirm it.</p>

          {claimError && (
            <div className="support-alert" role="alert">
              <span>{claimError.message}</span>
              {claimError.expired
                ? <Button size="sm" variant="white" onClick={onChange}>Start again</Button>
                : <Button size="sm" variant="white" onClick={onClaim} aria-disabled={claiming}>{claiming ? 'Trying…' : 'Try again'}</Button>}
            </div>
          )}

          <div className="support-actions">
            <Button
              size="lg"
              block
              className={nudge ? 'support-nudge' : ''}
              aria-disabled={claiming}
              aria-busy={claiming || undefined}
              onClick={onClaim}
              onAnimationEnd={() => setNudge(false)}
            >
              {claiming ? 'Checking in…' : 'I’ve paid ✓'}
            </Button>
            <Button variant="ghost" block onClick={onChange}>Change amount</Button>
          </div>
        </>
      )}
    </div>
  );
}

function DoneStep({ titleId, descId, headingRef, creator, result, onDone }) {
  const [shared, setShared] = useState(false);
  const url = typeof window !== 'undefined' ? `${window.location.origin}/${creator.handle}` : `/${creator.handle}`;

  const share = async () => {
    const data = { title: `${creator.name} on ChaiPilaDo`, text: `Buy ${creator.name} a chai ☕`, url };
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try { await navigator.share(data); setShared(true); } catch { /* cancelled */ }
      return;
    }
    if (await copyText(url, 'Link copied!')) setShared(true);
  };

  return (
    <div className="support-step support-done">
      <div className="support-rain" aria-hidden="true">
        {RAIN.map((c, i) => (
          <span key={i} className="support-rain__cup" style={{ '--x': c.x, '--d': c.d, '--t': c.t, '--r': c.r }}>
            <ChaiCup size={32} steaming={false} />
          </span>
        ))}
      </div>
      <ChaiCup size={96} className="support-done__cup" />
      <p className="eyebrow support-step__eyebrow">Step 2 of 2 · Done</p>
      <h2 id={titleId} ref={headingRef} tabIndex={-1} className="support-done__title">Shabaash! Your chai is on its way ☕</h2>
      <p id={descId} className="support-who">
        {result.demo
          ? `Your message for ${creator.name} was saved. No real money moved — this is a demo page.`
          : `${creator.name} will confirm your ${formatINR(result.support.amount)} once it lands in their UPI account.`}
      </p>

      {creator.thankYou && (
        <figure className="support-quote">
          <blockquote>{creator.thankYou}</blockquote>
          <figcaption>— {creator.name}</figcaption>
        </figure>
      )}

      <div className="support-actions">
        <Button variant="white" size="lg" block onClick={share}>{shared ? 'Shared ✓' : 'Share this page'}</Button>
        <Button size="lg" block onClick={onDone}>Done</Button>
      </div>
    </div>
  );
}
