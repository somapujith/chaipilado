import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import ChaiCup from '@/components/ui/ChaiCup.jsx';
import { useAuth } from '@/lib/auth.jsx';
import { MobileProgress, PreviewCard, Rail } from './Rail.jsx';
import ClaimStep from './steps/ClaimStep.jsx';
import AccountStep from './steps/AccountStep.jsx';
import StoryStep from './steps/StoryStep.jsx';
import UpiStep from './steps/UpiStep.jsx';
import LiveStep from './steps/LiveStep.jsx';
import {
  STEPS, blankForm, errorMessage, formFromCreator, loadProgress, resumeStep, sanitiseHandle, saveProgress,
} from './helpers.js';
import './onboarding.css';

export default function Signup() {
  const { creator, loading, signup } = useAuth();
  const [params] = useSearchParams();
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(1);
  const [dir, setDir] = useState('fwd');
  const [form, setForm] = useState(blankForm);
  const [serverError, setServerError] = useState({});
  const panelRef = useRef(null);
  const focusReady = useRef(false);

  // Decide the starting point once auth has finished loading.
  useEffect(() => {
    if (loading || ready) return;
    if (creator?.onboarding?.completed) return; // redirect is rendered below
    if (creator) {
      setForm(formFromCreator(creator));
      setStep(resumeStep(creator));
    } else {
      const saved = loadProgress();
      const fromLink = sanitiseHandle(params.get('handle') || '');
      const handle = fromLink || saved.handle || '';
      setForm({ ...blankForm(), handle, name: saved.name || '' });
      // Resume at the account step after a refresh (same handle in the URL, or no handle in the URL).
      const sameHandle = !fromLink || fromLink === saved.handle;
      setStep(sameHandle && handle && saved.name && saved.step === 2 ? 2 : 1);
    }
    setReady(true);
  }, [loading, ready, creator, params]);

  // A signed-in creator never goes back to steps 1-2; a signed-out visitor never sees 3+.
  const current = creator ? Math.max(step, 3) : Math.min(step, 2);

  // Remember progress (never the password, never anything sensitive).
  useEffect(() => {
    if (ready && !creator) saveProgress({ handle: form.handle, name: form.name, step: current });
  }, [ready, creator, form.handle, form.name, current]);

  // Move focus to the step heading whenever the step changes.
  useEffect(() => {
    if (!ready) return;
    if (!focusReady.current) { focusReady.current = true; return; }
    panelRef.current?.querySelector('[data-step-heading]')?.focus();
  }, [current, ready]);

  useEffect(() => {
    document.title = ready && !creator?.onboarding?.completed
      ? `Step ${current} of ${STEPS.length}: ${STEPS[current - 1].label} · Create your page · ChaiPilaDo`
      : 'Create your page · ChaiPilaDo';
  }, [ready, current, creator]);

  const update = useCallback((patch) => setForm((f) => ({ ...f, ...patch })), []);
  const goTo = useCallback((n) => {
    setDir(n >= current ? 'fwd' : 'back');
    setStep(n);
  }, [current]);
  const clearServerError = useCallback((key) => setServerError((e) => (e[key] ? { ...e, [key]: undefined } : e)), []);

  const handleSignup = async ({ email, password }) => {
    try {
      await signup({ email, password, handle: form.handle, name: form.name.trim() });
      setServerError({});
      goTo(3);
      return undefined;
    } catch (err) {
      const f = err.fields || {};
      if (f.handle || f.name) {
        setServerError({
          handle: f.handle ? (err.status === 409 ? 'Ouch, someone just grabbed that link. Please pick another.' : f.handle) : undefined,
          name: f.name,
        });
        goTo(1);
        return undefined;
      }
      if (f.email) {
        return { errors: { email: err.status === 409 ? 'An account with this email already exists.' : f.email, emailTaken: err.status === 409 } };
      }
      if (f.password) return { errors: { password: f.password } };
      return { banner: errorMessage(err) };
    }
  };

  if (!loading && creator?.onboarding?.completed) return <Navigate to="/dashboard" replace />;

  if (loading || !ready) {
    return (
      <div className="onb-loading" aria-busy="true" role="status">
        <span className="sr-only">Loading</span>
        <ChaiCup size={96} />
      </div>
    );
  }

  const next = () => goTo(current + 1);
  const back = () => goTo(current - 1);
  const stepProps = { form, update };

  let body;
  if (current === 1) body = <ClaimStep {...stepProps} serverError={serverError} clearServerError={clearServerError} onNext={next} />;
  else if (current === 2) body = <AccountStep form={form} onBack={back} onSubmit={handleSignup} />;
  else if (current === 3) body = <StoryStep {...stepProps} onNext={next} />;
  else if (current === 4) body = <UpiStep {...stepProps} onBack={back} onNext={next} />;
  else body = <LiveStep />;

  return (
    <div className="onb">
      <Rail step={current} form={form} />
      <div className="onb-panel" ref={panelRef}>
        <MobileProgress step={current} />
        <div className="onb-panel__inner">
          <p className="sr-only" role="status" aria-live="polite">
            Step {current} of {STEPS.length}: {STEPS[current - 1].label}
          </p>
          {current < 5 && (
            <details className="onb-previewbox">
              <summary>Preview your page</summary>
              <PreviewCard form={form} />
            </details>
          )}
          <div key={current} className={`onb-step${dir === 'back' ? ' onb-step--back' : ''}`}>
            {body}
          </div>
        </div>
      </div>
    </div>
  );
}
