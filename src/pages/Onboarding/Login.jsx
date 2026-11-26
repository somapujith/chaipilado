import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import Field from '@/components/ui/Field.jsx';
import Button from '@/components/ui/Button.jsx';
import Logo from '@/components/ui/Logo.jsx';
import { useAuth } from '@/lib/auth.jsx';
import { errorMessage, focusFirstInvalid, safeNext, useBannerFocus } from './helpers.js';
import './onboarding.css';

export default function Login() {
  const { creator, loading, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState('');
  const formRef = useRef(null);
  const bannerRef = useBannerFocus(banner);

  useEffect(() => { document.title = 'Log in · ChaiPilaDo'; }, []);

  if (!loading && creator) return <Navigate to={next || '/dashboard'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const id = identifier.trim().replace(/^@/, '');
    const next1 = {};
    if (!id) next1.identifier = 'Enter your email or handle.';
    if (!password) next1.password = 'Enter your password.';
    setErrors(next1);
    setBanner('');
    if (Object.keys(next1).length) { focusFirstInvalid(formRef); return; }
    setBusy(true);
    try {
      await login({ identifier: id, password });
      navigate(next || '/dashboard', { replace: true });
    } catch (err) {
      setBusy(false);
      if (err.status === 401 || err.code === 'invalid_credentials') {
        setBanner('That email/handle and password don’t match. Please check and try again.');
      } else if (err.fields) {
        setErrors(err.fields);
        setBanner('Please fix the highlighted fields.');
        focusFirstInvalid(formRef);
      } else {
        setBanner(errorMessage(err));
      }
    }
  };

  return (
    <div className="onb onb--login">
      <aside className="onb-rail onb-rail--login">
        <Logo />
        <div className="onb-rail__copy onb-rail__copy--login">
          <div>
            <p className="onb-rail__title">Wapas aa gaye? Chai ready hai.</p>
            <p className="onb-rail__body">Log in to see who bought you a chai today.</p>
          </div>
          <ChaiCup size={96} className="onb-rail__cup" />
        </div>
      </aside>

      <div className="onb-panel">
        <div className="onb-panel__inner">
          <form ref={formRef} className="onb-step" onSubmit={submit} noValidate>
            <h1 className="onb-title">Log in</h1>
            <p className="onb-lead">Welcome back! Use the email or handle you signed up with.</p>

            {banner && <div className="onb-banner" role="alert" tabIndex={-1} ref={bannerRef}>{banner}</div>}

            <Field label="Email or handle" error={errors.identifier}>
              {(p) => (
                <input
                  {...p}
                  className="input"
                  value={identifier}
                  onChange={(e) => { setIdentifier(e.target.value); setErrors((x) => ({ ...x, identifier: undefined })); }}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="you@example.com or yourhandle"
                />
              )}
            </Field>

            <Field label="Password" error={errors.password}>
              {(p) => (
                <div className="onb-pw">
                  <input
                    {...p}
                    className="input"
                    type={show ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setErrors((x) => ({ ...x, password: undefined })); }}
                    autoComplete="current-password"
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                  <button type="button" className="onb-pw__toggle" aria-pressed={show} onClick={() => setShow((s) => !s)}>
                    {show ? 'Hide' : 'Show'}<span className="sr-only"> password</span>
                  </button>
                </div>
              )}
            </Field>

            <div className="onb-actions">
              <Button type="submit" size="lg" block aria-disabled={busy || undefined}>{busy ? 'Logging in…' : 'Log in'}</Button>
            </div>

            <p className="onb-note">New here? <Link to="/signup">Start your page. It’s free.</Link></p>
            <p className="onb-note">Forgot your password? Password reset by email isn’t available yet, so please contact us.</p>
          </form>
        </div>
      </div>
    </div>
  );
}
