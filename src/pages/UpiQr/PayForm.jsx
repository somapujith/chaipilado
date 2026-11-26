import { useState } from 'react';
import Field from '@/components/ui/Field.jsx';
import { toast } from '@/components/ui/toast.jsx';
import { formatINR } from '@/lib/upi.js';
import { NAME_MAX, NOTE_MAX, cleanAmountInput, parseUpiLink, useDebounced } from './hooks.js';

const QUICK = [10, 20, 50, 100, 500];

export default function PayForm({ form, setForm, analysis, onReset }) {
  const [touched, setTouched] = useState(false);
  const typed = useDebounced(form.pa, 450);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Don't nag while someone is mid-way through typing: show errors after a pause or on blur.
  const shownVpa = touched || typed === form.pa ? analysis.vpa : { valid: true };
  const paError = form.pa.trim() && !shownVpa.valid ? shownVpa.reason : '';
  const unknownHandle = analysis.vpa.valid && !analysis.vpa.known;

  function onPaste(e) {
    const text = e.clipboardData?.getData('text')?.trim();
    if (!text) return;
    const parsed = parseUpiLink(text);
    if (parsed) {
      e.preventDefault();
      setForm((f) => ({ ...f, ...Object.fromEntries(Object.entries(parsed).filter(([, v]) => v)) }));
      setTouched(true);
      toast('Filled in from the UPI link you pasted', 'success');
    }
  }

  const amountNote = analysis.amount && analysis.amount !== form.am.trim() ? `Will be encoded as ${formatINR(analysis.amount)}` : null;
  const activeAmount = analysis.amount;

  return (
    <section className="card upiqr-card" aria-labelledby="upiqr-pay-h">
      <div className="upiqr-card__head">
        <h2 id="upiqr-pay-h" className="upiqr-card__title">Your payment details</h2>
        <button type="button" className="btn btn--sm btn--ghost" onClick={onReset}>Reset</button>
      </div>

      <Field label="UPI ID *" hint="Like yourname@okaxis or 98xxxxxx10@ybl" error={paError}>
        {(p) => (
          <>
            <input
              {...p}
              className="input"
              type="text"
              inputMode="email"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              maxLength={150}
              placeholder="yourname@okaxis"
              value={form.pa}
              onChange={(e) => set('pa', e.target.value.replace(/\s/g, ''))}
              onBlur={() => { setTouched(true); set('pa', form.pa.trim()); }}
              onPaste={onPaste}
            />
            <span className="upiqr-vstatus" role="status" aria-live="polite">
              {analysis.vpa.valid && !unknownHandle && <span className="upiqr-vstatus__ok">✓ Looks like a valid UPI ID</span>}
              {unknownHandle && (
                <span className="upiqr-vstatus__warn">
                  We don&apos;t recognise the bank handle &quot;@{analysis.vpa.psp}&quot;. New handles appear often, so we&apos;ll still make the QR. Double-check the spelling.
                </span>
              )}
            </span>
          </>
        )}
      </Field>

      <Field label="Payee name" hint={`Shown in the payer's UPI app (${form.pn.length}/${NAME_MAX}). Use your shop or full name.`}>
        {(p) => (
          <input {...p} className="input" type="text" autoComplete="name" maxLength={NAME_MAX} placeholder="Asha's Chai Stall" value={form.pn} onChange={(e) => set('pn', e.target.value)} />
        )}
      </Field>

      <Field label="Amount (optional)" hint={amountNote || 'Leave empty to let the payer enter the amount.'} error={analysis.amountError}>
        {(p) => (
          <>
            <div className="input-group">
              <span className="input-group__affix" aria-hidden="true">₹</span>
              <input
                {...p}
                className="input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Any amount"
                value={form.am}
                onChange={(e) => set('am', cleanAmountInput(e.target.value))}
              />
            </div>
            <div className="upiqr-quick" role="group" aria-label="Quick amounts">
              {QUICK.map((n) => (
                <button key={n} type="button" className="chip upiqr-chipbtn" aria-pressed={activeAmount === String(n)} onClick={() => set('am', String(n))}>
                  {formatINR(n)}
                </button>
              ))}
              <button type="button" className="chip upiqr-chipbtn" aria-pressed={!form.am.trim()} onClick={() => set('am', '')}>Any amount</button>
            </div>
          </>
        )}
      </Field>

      <Field label="Note (optional)" hint={`${form.tn.length}/${NOTE_MAX} · pre-fills the payment note, like "Chai" or "Invoice 104"`}>
        {(p) => (
          <input {...p} className="input" type="text" maxLength={NOTE_MAX} placeholder="Chai pila do" value={form.tn} onChange={(e) => set('tn', e.target.value)} />
        )}
      </Field>
    </section>
  );
}
