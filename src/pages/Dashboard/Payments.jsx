import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '@/lib/api.js';
import { useAuth } from '@/lib/auth.jsx';
import { buildUpiUri, formatINR, maskVpa, validateVpa } from '@/lib/upi.js';
import { MAX_CHAI_PRICE, MIN_CHAI_PRICE } from '@/lib/constants.js';
import QrCode from '@/components/ui/QrCode.jsx';
import Field from '@/components/ui/Field.jsx';
import { toast } from '@/components/ui/toast.jsx';
import Icon from './Icons.jsx';
import { useDash } from './ctx.js';

const PRESETS = [10, 20, 30, 50, 100];

// Move focus to the first field flagged invalid once React has rendered the errors.
const focusInvalid = (root) => requestAnimationFrame(() => root.current?.querySelector('[aria-invalid="true"]')?.focus());

function UpiCard({ creator }) {
  const { updateProfile } = useAuth();
  const saved = creator.upiId || '';
  const [editing, setEditing] = useState(!saved);
  const [shown, setShown] = useState(false);
  const [vpa, setVpa] = useState(saved);
  const [serverErr, setServerErr] = useState('');
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);
  const changeRef = useRef(null);
  const moveRef = useRef(null); // where focus should land after the next view swap: 'input' | 'change'

  useEffect(() => {
    const where = moveRef.current;
    moveRef.current = null;
    if (where === 'change') changeRef.current?.focus();
    else if (where === 'input') formRef.current?.querySelector('input')?.focus();
  }, [editing]);

  const check = useMemo(() => validateVpa(vpa), [vpa]);
  const touched = vpa.trim().length > 0;
  const err = serverErr || (touched && !check.valid ? check.reason : '');
  const changed = vpa.trim() !== saved;

  const qrValue = useMemo(() => {
    if (!saved) return '';
    try { return buildUpiUri({ pa: saved, pn: creator.name, tn: 'ChaiPilaDo test' }); } catch { return ''; }
  }, [saved, creator.name]);

  const onSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!check.valid) { setServerErr(check.reason); focusInvalid(formRef); return; }
    if (!changed) return;
    setSaving(true);
    setServerErr('');
    try {
      await updateProfile({ upiId: vpa.trim() });
      toast('UPI ID saved. Chai can reach you now!', 'success');
      setEditing(false);
      setShown(false);
      // the card remounts (keyed by the saved ID) and the form goes away: park focus on the card heading
      setTimeout(() => { const h = document.getElementById('upi-h'); if (h) { h.tabIndex = -1; h.focus(); } }, 60);
    } catch (ex) {
      if (ex instanceof ApiError && ex.fields?.upiId) { setServerErr(ex.fields.upiId); focusInvalid(formRef); }
      else toast(ex.message || "Couldn't save your UPI ID.", 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card dash-card" aria-labelledby="upi-h">
      <h2 id="upi-h" className="dash-card__title">Your UPI ID</h2>

      {saved && !editing && (
        <div className="dash-upi-view">
          <div className="dash-upi-id">
            <code aria-hidden="true">{shown ? saved : maskVpa(saved)}</code>
            <span className="sr-only">{shown ? `UPI ID ${saved}` : 'UPI ID hidden'}</span>
            <button type="button" className="btn btn--white btn--sm" aria-pressed={shown} onClick={() => setShown((s) => !s)}>
              <Icon name={shown ? 'eyeOff' : 'eye'} size={18} /> {shown ? 'Hide' : 'Show'}
            </button>
            <button type="button" className="btn btn--white btn--sm" ref={changeRef} onClick={() => { moveRef.current = 'input'; setEditing(true); setVpa(saved); }}>Change</button>
          </div>
          <div className="dash-verify">
            <div className="dash-qr">{qrValue && <QrCode value={qrValue} size={180} label={`Test UPI QR code for ${maskVpa(saved)}`} />}</div>
            <div>
              <h3 className="dash-h3">Scan to verify it's you</h3>
              <p className="muted">Open any UPI app on another phone and scan this. The payee name it shows should be <strong>you</strong> and the UPI ID should be yours. Don't pay anything, just check and close.</p>
              <p className="muted dash-nomargin dash-small">Payee name sent: {creator.name}</p>
            </div>
          </div>
        </div>
      )}

      {(editing || !saved) && (
        <form ref={formRef} onSubmit={onSave} noValidate>
          {!saved && <p className="dash-callout">Add your UPI ID so supporters can pay you. Without it your page can't accept chai yet.</p>}
          <Field
            label="UPI ID"
            hint={check.valid && !check.known && touched ? "We don't recognise that bank handle. Double-check it matches your UPI app." : 'Looks like yourname@okaxis. Find it in your UPI app profile.'}
            error={err}
          >
            {(p) => (
              <input
                className="input"
                {...p}
                value={vpa}
                onChange={(ev) => { setVpa(ev.target.value); setServerErr(''); }}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                inputMode="email"
                placeholder="yourname@okaxis"
              />
            )}
          </Field>
          {touched && check.valid && !err && <p className="dash-ok" role="status"><Icon name="check" size={16} /> Valid UPI ID{check.known ? '' : ' format'}</p>}
          <div className="row">
            <button type="submit" className="btn btn--dark" aria-disabled={saving || !changed || !check.valid || undefined}>{saving ? 'Saving…' : 'Save UPI ID'}</button>
            {saved && <button type="button" className="btn btn--ghost" onClick={() => { moveRef.current = 'change'; setEditing(false); setVpa(saved); setServerErr(''); }}>Cancel</button>}
          </div>
        </form>
      )}
    </section>
  );
}

function PriceCard({ creator }) {
  const { updateProfile } = useAuth();
  const [price, setPrice] = useState(String(creator.chaiPrice));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const formRef = useRef(null);
  const n = Number(price);
  const valid = Number.isInteger(n) && n >= MIN_CHAI_PRICE && n <= MAX_CHAI_PRICE;
  const changed = n !== creator.chaiPrice;

  const onSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!valid) { setErr(`Pick a whole number from ${formatINR(MIN_CHAI_PRICE)} to ${formatINR(MAX_CHAI_PRICE)}.`); focusInvalid(formRef); return; }
    if (!changed) return;
    setSaving(true);
    try {
      await updateProfile({ chaiPrice: n });
      toast(`One chai is now ${formatINR(n)}`, 'success');
      setErr('');
    } catch (ex) {
      setErr(ex.fields?.chaiPrice || ex.message || "Couldn't save the price.");
      focusInvalid(formRef);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card dash-card" aria-labelledby="price-h">
      <h2 id="price-h" className="dash-card__title">Price of one chai</h2>
      <form ref={formRef} onSubmit={onSave} noValidate>
        <div className="dash-presets" role="group" aria-label="Price presets">
          {PRESETS.map((p) => (
            <button key={p} type="button" className="dash-preset" aria-pressed={n === p} onClick={() => { setPrice(String(p)); setErr(''); }}>{formatINR(p)}</button>
          ))}
        </div>
        <Field label="Or set your own" hint={`${formatINR(MIN_CHAI_PRICE)} to ${formatINR(MAX_CHAI_PRICE)}. A supporter buying 3 chais pays 3 × this.`} error={err}>
          {(p) => (
            <div className="input-group dash-price">
              <span className="input-group__affix">₹</span>
              <input className="input" {...p} type="number" inputMode="numeric" min={MIN_CHAI_PRICE} max={MAX_CHAI_PRICE} step="1" value={price} onChange={(ev) => { setPrice(ev.target.value); setErr(''); }} />
            </div>
          )}
        </Field>
        <button type="submit" className="btn btn--dark" aria-disabled={saving || !changed || undefined}>{saving ? 'Saving…' : 'Save price'}</button>
      </form>
    </section>
  );
}

export default function Payments() {
  const { creator } = useDash();
  return (
    <div className="dash-page dash-narrow">
      <section className="card card--yellow dash-card dash-honest" aria-labelledby="honest-h">
        <h2 id="honest-h" className="dash-card__title">ChaiPilaDo never touches your money</h2>
        <ul className="dash-honest__list">
          <li><strong>0% fee, forever.</strong> Every rupee a supporter sends is yours.</li>
          <li><strong>Direct to your bank.</strong> Supporters pay your UPI ID straight from their own UPI app. We only build the link and QR.</li>
          <li><strong>You are the judge.</strong> UPI gives us no callback, so you confirm each payment after checking your UPI app.</li>
        </ul>
      </section>

      <UpiCard key={creator.upiId || 'none'} creator={creator} />
      <PriceCard creator={creator} />

      <section className="card dash-card card--soft" aria-labelledby="tool-h">
        <h2 id="tool-h" className="dash-card__title">Want a printable "Scan &amp; Pay" poster?</h2>
        <p className="muted">Our free UPI QR tool makes styled QR codes and A5 posters for your stall, desk or stream.</p>
        <Link className="btn btn--white btn--sm" to="/tools/upi-qr"><Icon name="qr" size={18} /> Open the UPI QR tool</Link>
      </section>
    </div>
  );
}
