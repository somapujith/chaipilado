import { useId, useState } from 'react';
import { api, ApiError } from '../../lib/api.js';
import { LIMITS, MAX_CHAIS } from '../../lib/constants.js';
import { formatINR } from '../../lib/upi.js';
import ChaiCup from '../ui/ChaiCup.jsx';
import Button from '../ui/Button.jsx';
import Field from '../ui/Field.jsx';
import ChaiCounter from './ChaiCounter.jsx';
import PayDialog from './PayDialog.jsx';
import './support.css';

const KNOWN_FIELDS = ['name', 'message', 'chais', 'isPrivate'];

/**
 * BMC-style "Buy {name} a chai" card.
 *   <SupportWidget creator={PublicCreator} onSupported={(support) => void} />
 * `onSupported` fires once the supporter taps "I've paid" (or finishes the demo flow); `support` is
 * `{ id, chais, amount, status:'claimed' }`.
 */
export default function SupportWidget({ creator, onSupported, className = '' }) {
  const titleId = useId();
  const [chais, setChais] = useState(1);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({}); // field errors from validation / ApiError.fields
  const [formError, setFormError] = useState(null);
  const [notReady, setNotReady] = useState(false);
  const [result, setResult] = useState(null); // createSupport response (kept so the dialog can be resumed)
  const [open, setOpen] = useState(false);
  const [paid, setPaid] = useState(false);
  const [thanks, setThanks] = useState(false);

  const price = Number(creator.chaiPrice) || 0;
  const total = Math.max(0, chais) * price;
  const firstName = creator.name;
  const isDemo = !!creator.isDemo;
  const chaisValid = Number.isInteger(chais) && chais >= 1 && chais <= MAX_CHAIS;
  const pending = result && !paid;

  const touch = () => { if (thanks) setThanks(false); };

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    if (!chaisValid) {
      setErrors({ chais: `Pick between 1 and ${MAX_CHAIS} chai.` });
      return;
    }
    setErrors({});
    setSubmitting(true);
    const payload = { chais, isPrivate };
    if (name.trim()) payload.name = name.trim();
    if (message.trim()) payload.message = message.trim();
    try {
      const res = await api.creators.createSupport(creator.handle, payload);
      setResult(res);
      setPaid(false);
      setThanks(false);
      setOpen(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.code === 'creator_not_ready') {
        setNotReady(true);
      } else if (err instanceof ApiError && err.status === 429) {
        setFormError('Slow down a little — too many tries in a short time. Give it a moment and try again.');
      } else if (err instanceof ApiError && err.fields) {
        const mapped = {};
        const rest = [];
        for (const [k, v] of Object.entries(err.fields)) (KNOWN_FIELDS.includes(k) ? mapped : rest)[k] = v;
        setErrors(mapped);
        setFormError(Object.keys(mapped).length && !Object.keys(rest).length ? null : err.message);
      } else {
        setFormError(err?.message || 'Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = (reason) => {
    setOpen(false);
    if (reason === 'change') { setResult(null); setPaid(false); }
  };

  const handlePaid = (support) => {
    // Hand the creator page enough to render an optimistic feed row (name/message/isPrivate).
    const enriched = { ...support, name: name.trim() || null, message: message.trim() || null, isPrivate };
    setPaid(true);
    setMessage('');
    setIsPrivate(false);
    setThanks(true);
    onSupported?.(enriched);
  };

  return (
    <section className={`support-card ${className}`} aria-labelledby={titleId}>
      <header className="support-card__head">
        <h2 id={titleId} className="support-card__title">Buy {firstName} a chai</h2>
        <p className="support-card__fee">
          <span className="badge-free" aria-hidden="true">0%</span>
          <span>
            {isDemo
              ? 'Demo creator — your message is saved, but no real money moves.'
              : `0% fee — 100% goes to ${firstName}'s UPI`}
          </span>
        </p>
      </header>

      {notReady ? (
        <div className="support-card__body support-empty">
          <ChaiCup size={72} steaming={false} />
          <p className="support-empty__title">{firstName} hasn&apos;t finished setting up payments yet</p>
          <p className="muted">The chai counter opens as soon as they add their UPI ID. Please check back soon.</p>
          <Button variant="white" size="sm" onClick={() => setNotReady(false)}>Check again</Button>
        </div>
      ) : (
        <form className="support-card__body support-form" onSubmit={submit} noValidate>
          <ChaiCounter value={chais} onChange={(n) => { setChais(n); touch(); if (errors.chais) setErrors((x) => ({ ...x, chais: undefined })); }} error={errors.chais} />

          <div className="support-total" aria-hidden="true">
            <span className="support-total__price">{formatINR(price)} per chai</span>
            <span className="support-total__sum" key={total}>{formatINR(total)}</span>
          </div>

          <Field label="Your name (optional)" error={errors.name}>
            {(p) => (
              <input
                {...p}
                className="input"
                type="text"
                name="name"
                autoComplete="nickname"
                maxLength={LIMITS.supporterName}
                placeholder="Your name or @handle"
                value={name}
                onChange={(e) => { setName(e.target.value); touch(); }}
              />
            )}
          </Field>

          <Field label="Message (optional)" hint="Say something nice 💛" error={errors.message}>
            {(p) => (
              <>
                <textarea
                  {...p}
                  className="textarea support-message"
                  name="message"
                  rows={3}
                  maxLength={LIMITS.message}
                  placeholder={`A word for ${firstName}…`}
                  value={message}
                  onChange={(e) => { setMessage(e.target.value); touch(); }}
                />
                <span
                  className={`support-charcount${message.length >= LIMITS.message - 20 ? ' is-near' : ''}`}
                  aria-live={message.length >= LIMITS.message - 20 ? 'polite' : 'off'}
                >
                  {message.length}/{LIMITS.message}
                </span>
              </>
            )}
          </Field>

          <label className="support-check">
            <input type="checkbox" checked={isPrivate} onChange={(e) => { setIsPrivate(e.target.checked); touch(); }} />
            <span>
              Make my message private
              <span className="support-check__hint">Only {firstName} will see it. It won&apos;t show on the public page.</span>
            </span>
          </label>

          {errors.isPrivate && <div className="field__error" role="alert">{errors.isPrivate}</div>}
          {formError && <div className="support-alert" role="alert">{formError}</div>}
          {thanks && <div className="support-thanks" role="status">Shabaash! Your chai is on its way ☕ — {firstName} will confirm it soon.</div>}

          <Button
            type="submit"
            size="lg"
            block
            aria-disabled={submitting || !chaisValid}
            aria-busy={submitting || undefined}
            onClick={(e) => { if (submitting || !chaisValid) { e.preventDefault(); if (!chaisValid) setErrors({ chais: `Pick between 1 and ${MAX_CHAIS} chai.` }); } }}
          >
            <span aria-live="polite" aria-atomic="true">
              {submitting ? 'Getting your UPI link…' : `Support ${formatINR(total)}`}
            </span>
          </Button>

          {pending && !open && (
            <div className="support-resume">
              <span>Payment of {formatINR(result.support.amount)} in progress.</span>
              <button type="button" className="support-link" onClick={() => setOpen(true)}>Resume payment</button>
            </div>
          )}

          <p className="support-fineprint">Pay straight from your UPI app. Nothing is charged here.</p>
        </form>
      )}

      <PayDialog open={open} onClose={handleClose} creator={creator} result={result} onPaid={handlePaid} />
    </section>
  );
}
