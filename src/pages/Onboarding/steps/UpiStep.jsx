import { useMemo, useRef, useState } from 'react';
import Field from '@/components/ui/Field.jsx';
import Button from '@/components/ui/Button.jsx';
import QrCode from '@/components/ui/QrCode.jsx';
import { useAuth } from '@/lib/auth.jsx';
import { MAX_CHAI_PRICE, MIN_CHAI_PRICE } from '@/lib/constants.js';
import { buildUpiUri, formatINR, validateVpa } from '@/lib/upi.js';
import { errorMessage, focusFirstInvalid, useBannerFocus } from '../helpers.js';

const PRESETS = [10, 20, 30, 50, 100];
const priceOk = (n) => Number.isInteger(n) && n >= MIN_CHAI_PRICE && n <= MAX_CHAI_PRICE;

export default function UpiStep({ form, update, onBack, onNext }) {
  const { updateProfile } = useAuth();
  const [touched, setTouched] = useState(false);
  const [custom, setCustom] = useState(!PRESETS.includes(form.chaiPrice));
  const [priceText, setPriceText] = useState(String(form.chaiPrice));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState('');
  const formRef = useRef(null);
  const bannerRef = useBannerFocus(banner);

  const upi = form.upiId.trim();
  const vpa = validateVpa(upi);
  const showVpaError = !vpa.valid && upi !== '' && (touched || upi.includes('@'));
  const customBad = custom && !priceOk(Number(priceText));
  const price = form.chaiPrice;
  const pricesValid = priceOk(price) && !customBad;

  const qrValue = useMemo(() => {
    if (!vpa.valid || !priceOk(price)) return null;
    try { return buildUpiUri({ pa: upi, pn: form.name || undefined, am: price, tn: 'Chai test' }); } catch { return null; }
  }, [vpa.valid, upi, price, form.name]);

  const toolHref = vpa.valid ? `/tools/upi-qr?pa=${encodeURIComponent(upi)}` : '/tools/upi-qr';

  const pickPreset = (v) => { setCustom(false); setPriceText(String(v)); update({ chaiPrice: v }); };
  const onCustomText = (v) => {
    const clean = v.replace(/[^\d]/g, '').slice(0, 4);
    setPriceText(clean);
    const n = Number(clean);
    if (priceOk(n)) update({ chaiPrice: n });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setTouched(true);
    if (!vpa.valid || !pricesValid) { focusFirstInvalid(formRef); return; }
    setBusy(true);
    setBanner('');
    setErrors({});
    try {
      await updateProfile({ upiId: upi, chaiPrice: price });
      onNext();
    } catch (err) {
      setErrors(err.fields || {});
      setBanner(err.fields ? '' : errorMessage(err));
      setBusy(false);
      if (err.fields) focusFirstInvalid(formRef);
    }
  };

  const upiError = errors.upiId || (showVpaError ? vpa.reason : undefined);

  return (
    <form ref={formRef} onSubmit={submit} noValidate>
      <p className="eyebrow onb-eyebrow">Step 4 of 5</p>
      <h1 className="onb-title" tabIndex={-1} data-step-heading>Where should chai go?</h1>
      <p className="onb-lead">Add the UPI ID where you want to receive money. Supporters pay it directly from their own UPI app.</p>

      {banner && <div className="onb-banner" role="alert" tabIndex={-1} ref={bannerRef}>{banner}</div>}

      <Field
        label="Your UPI ID"
        hint={vpa.valid ? undefined : 'Looks like yourname@okaxis or 98xxxxxx10@ybl'}
        error={upiError}
      >
        {(p) => (
          <>
            <input
              {...p}
              className="input"
              value={form.upiId}
              onChange={(e) => { setErrors((x) => ({ ...x, upiId: undefined })); update({ upiId: e.target.value.replace(/\s/g, '') }); }}
              onBlur={() => setTouched(true)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              inputMode="email"
              placeholder="yourname@okaxis"
              aria-invalid={upiError ? true : undefined}
            />
            {vpa.valid && !errors.upiId && (
              vpa.known
                ? <span className="onb-status is-ok" aria-live="polite">✓ Looks like a valid UPI ID.</span>
                : <span className="onb-status is-warn" aria-live="polite">“@{vpa.psp}” is an unrecognised bank handle. Double-check it, then carry on if it is right.</span>
            )}
          </>
        )}
      </Field>
      <details className="onb-help">
        <summary>Don’t know your UPI ID?</summary>
        <p>Open GPay or PhonePe, go to <strong>Profile → UPI ID</strong>. In Paytm, it is under <strong>Profile → UPI &amp; Payment Settings</strong>. It is the part that looks like name@bank.</p>
      </details>

      <fieldset className="onb-fieldset">
        <legend className="field__label">Price of one chai</legend>
        <div className="onb-prices">
          {PRESETS.map((v) => (
            <label key={v} className="onb-opt">
              <input type="radio" name="onb-price" className="sr-only" checked={!custom && price === v} onChange={() => pickPreset(v)} />
              <span className="onb-opt__face onb-opt__face--pill">{formatINR(v)}</span>
            </label>
          ))}
          <label className="onb-opt">
            <input type="radio" name="onb-price" className="sr-only" checked={custom} onChange={() => setCustom(true)} />
            <span className="onb-opt__face onb-opt__face--pill">Custom</span>
          </label>
        </div>
        {custom && (
          <div className="onb-custom">
            <label className="field__label" htmlFor="onb-custom-price">Custom price (₹{MIN_CHAI_PRICE} to ₹{MAX_CHAI_PRICE})</label>
            <div className="input-group onb-group">
              <span className="input-group__affix" aria-hidden="true">₹</span>
              <input
                id="onb-custom-price"
                className="input"
                inputMode="numeric"
                autoComplete="off"
                value={priceText}
                onChange={(e) => onCustomText(e.target.value)}
                aria-invalid={customBad || undefined}
                aria-describedby={customBad ? 'onb-custom-err' : undefined}
              />
            </div>
            {customBad && <span id="onb-custom-err" className="field__error" role="alert">Pick a whole number between ₹{MIN_CHAI_PRICE} and ₹{MAX_CHAI_PRICE}.</span>}
          </div>
        )}
        {errors.chaiPrice && <p className="field__error" role="alert">{errors.chaiPrice}</p>}
        <p className="field__hint">Fans can buy 1, 3, 5 or more chais at this price. You can change it any time.</p>
      </fieldset>

      <div className="onb-testqr card card--soft">
        <div className="onb-testqr__qr" aria-live="polite">
          {qrValue ? (
            <QrCode value={qrValue} size={148} label="Test UPI QR code for your UPI ID" />
          ) : (
            <span className="onb-testqr__ph">Your test QR appears here once the UPI ID looks right</span>
          )}
        </div>
        <div>
          <p className="onb-testqr__title">Test it on your own phone</p>
          <p className="field__hint">Scan it with your own phone to check it’s you. It should show your name and {formatINR(price)}. Don’t pay it unless you want to test it yourself!</p>
        </div>
      </div>

      <div className="onb-trust">
        <span aria-hidden="true">🤝</span>
        <p>Money goes straight from your supporter to this UPI ID. ChaiPilaDo never touches it and takes <strong>0%</strong>.</p>
      </div>
      <p className="onb-note">
        Need a QR for your shop? Try the{' '}
        <a href={toolHref} target="_blank" rel="noopener noreferrer">free UPI QR tool</a>.
      </p>

      <div className="onb-actions">
        <Button variant="ghost" onClick={() => { if (!busy) onBack(); }} aria-disabled={busy || undefined}>Back</Button>
        <Button type="submit" size="lg" aria-disabled={busy || (touched && (!vpa.valid || !pricesValid)) || undefined}>{busy ? 'Saving…' : 'Save and finish'}</Button>
      </div>
    </form>
  );
}
