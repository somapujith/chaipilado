import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Field from '@/components/ui/Field.jsx';
import Button from '@/components/ui/Button.jsx';
import { passwordStrength, useBannerFocus } from '../helpers.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** `onSubmit({email,password})` resolves to `{errors?:{email?,password?}, banner?:string}` (or undefined on success). */
export default function AccountStep({ form, onBack, onSubmit }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState('');
  const formRef = useRef(null);
  const bannerRef = useBannerFocus(banner);
  const strength = passwordStrength(password);

  const clear = (k) => { setBanner(''); setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e)); };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const next = {};
    if (!EMAIL_RE.test(email.trim())) next.email = 'Enter a valid email, like asha@example.com.';
    if (password.length < 8) next.password = 'Use at least 8 characters.';
    if (!agree) next.agree = 'Please tick this to continue.';
    setErrors(next);
    setBanner('');
    if (Object.keys(next).length) {
      requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    setBusy(true);
    const res = await onSubmit({ email: email.trim(), password });
    setBusy(false);
    if (res) {
      setErrors(res.errors || {});
      setBanner(res.banner || '');
      requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
    }
  };

  const emailError = errors.email && (
    <>
      {errors.email}{' '}
      {errors.emailTaken && <Link to="/login">Log in instead</Link>}
    </>
  );

  return (
    <form ref={formRef} onSubmit={submit} noValidate>
      <p className="eyebrow onb-eyebrow">Step 2 of 5</p>
      <h1 className="onb-title" tabIndex={-1} data-step-heading>Create your account</h1>
      <p className="onb-lead">
        Claiming <strong>chaipilado.in/{form.handle}</strong>.{' '}
        <button type="button" className="onb-linkbtn" onClick={onBack}>Change</button>
      </p>
      <p className="onb-chips"><span className="chip chip--green">✓ No card. No fees. Ever.</span></p>

      {banner && <div className="onb-banner" role="alert" tabIndex={-1} ref={bannerRef}>{banner}</div>}

      <Field label="Email" hint="We use it only for logging in." error={emailError || undefined}>
        {(p) => (
          <input
            {...p}
            className="input"
            type="email"
            value={email}
            onChange={(e) => { clear('email'); setEmail(e.target.value); }}
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
          />
        )}
      </Field>

      <Field label="Password" hint="At least 8 characters." error={errors.password}>
        {(p) => (
          <>
            <div className="onb-pw">
              <input
                {...p}
                className="input"
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => { clear('password'); setPassword(e.target.value); }}
                autoComplete="new-password"
                autoCapitalize="none"
                spellCheck={false}
              />
              <button type="button" className="onb-pw__toggle" aria-pressed={show} onClick={() => setShow((s) => !s)}>
                {show ? 'Hide' : 'Show'}<span className="sr-only"> password</span>
              </button>
            </div>
            <div className="onb-meter-wrap" aria-live="polite">
              <div className="onb-meter" data-score={strength.score} aria-hidden="true"><span /><span /><span /><span /></div>
              <span className="onb-meter__label">
                {password ? <>Strength: <strong>{strength.label}</strong>{strength.tip ? ` · ${strength.tip}` : ''}</> : ''}
              </span>
            </div>
          </>
        )}
      </Field>

      <div className={`onb-agree${errors.agree ? ' has-error' : ''}`}>
        <label className="onb-check">
          <input
            type="checkbox"
            checked={agree}
            onChange={(e) => { setAgree(e.target.checked); clear('agree'); }}
            aria-invalid={errors.agree ? true : undefined}
            aria-describedby={errors.agree ? 'onb-agree-err' : undefined}
          />
          <span>
            I agree to the <a href="/terms" target="_blank" rel="noopener noreferrer">Terms<span className="sr-only"> (opens in a new tab)</span></a> and{' '}
            <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy<span className="sr-only"> (opens in a new tab)</span></a>.
          </span>
        </label>
        {errors.agree && <span id="onb-agree-err" className="field__error" role="alert">{errors.agree}</span>}
      </div>

      <div className="onb-actions">
        <Button variant="ghost" onClick={() => { if (!busy) onBack(); }} aria-disabled={busy || undefined}>Back</Button>
        <Button type="submit" size="lg" aria-disabled={busy || undefined}>{busy ? 'Creating…' : 'Create my account'}</Button>
      </div>
      <p className="onb-note">Already have an account? <Link to="/login">Log in</Link></p>
    </form>
  );
}
