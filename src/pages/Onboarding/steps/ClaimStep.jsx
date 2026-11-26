import Field from '@/components/ui/Field.jsx';
import Button from '@/components/ui/Button.jsx';
import { LIMITS } from '@/lib/constants.js';
import { handleSuggestions, sanitiseHandle, useHandleAvailability } from '../helpers.js';

function StatusLine({ handle, status, reason, serverError, retry, onPick }) {
  if (serverError) return <span className="onb-status is-bad">{serverError}</span>;
  switch (status) {
    case 'checking':
      return <span className="onb-status"><span className="onb-spin" aria-hidden="true" /> Checking if it is free…</span>;
    case 'available':
      return <span className="onb-status is-ok">✓ chaipilado.in/{handle} is available. Lock it in!</span>;
    case 'taken':
      return (
        <span className="onb-status is-bad">
          Oh no, “{handle}” is already taken. Try one of these:
          <span className="onb-suggest">
            {handleSuggestions(handle).map((s) => (
              <button key={s} type="button" className="chip" onClick={() => onPick(s)}>{s}</button>
            ))}
          </span>
        </span>
      );
    case 'reserved':
    case 'invalid':
      return <span className="onb-status is-bad">{reason}</span>;
    case 'error':
      return (
        <span className="onb-status is-bad">
          Couldn’t check right now.{' '}
          <button type="button" className="onb-linkbtn" onClick={retry}>Try again</button>
        </span>
      );
    default:
      return <span className="onb-status">3–24 characters: letters, numbers and underscores.</span>;
  }
}

export default function ClaimStep({ form, update, serverError, clearServerError, onNext }) {
  const { status, reason, retry } = useHandleAvailability(form.handle);
  const handleErr = serverError?.handle;
  const nameErr = serverError?.name;
  const nameOk = form.name.trim().length > 0;
  const canContinue = status === 'available' && nameOk && !handleErr && !nameErr;
  const bad = !!handleErr || ['invalid', 'reserved', 'taken'].includes(status);

  const setHandle = (v) => { clearServerError('handle'); update({ handle: sanitiseHandle(v) }); };

  const submit = (e) => {
    e.preventDefault();
    if (canContinue) onNext();
  };

  return (
    <form onSubmit={submit} noValidate>
      <p className="eyebrow onb-eyebrow">Step 1 of 5</p>
      <h1 className="onb-title" tabIndex={-1} data-step-heading>Claim your chai link</h1>
      <p className="onb-lead">Pehle apna naam pakka karo. This is the link you will share with your fans.</p>

      <Field label="Your page link" hint={null}>
        {(p) => (
          <>
            <div className={`input-group onb-group${bad ? ' is-bad' : status === 'available' ? ' is-ok' : ''}`}>
              <span className="input-group__affix" aria-hidden="true">chaipilado.in/</span>
              <input
                {...p}
                className="input"
                value={form.handle}
                onChange={(e) => setHandle(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={40}
                placeholder="yourname"
                aria-invalid={bad || undefined}
                aria-describedby="onb-handle-status onb-handle-note"
              />
            </div>
            <div id="onb-handle-status" aria-live="polite">
              <StatusLine handle={form.handle} status={status} reason={reason} serverError={handleErr} retry={retry} onPick={setHandle} />
            </div>
          </>
        )}
      </Field>
      <p id="onb-handle-note" className="onb-note">
        Your page will live at <strong>chaipilado.in/{form.handle || 'yourname'}</strong>. It is a bit like a name tag, so we can’t change it later. Choose one you’ll love!
      </p>

      <Field label="Display name" hint={`What fans will see. ${form.name.length}/${LIMITS.name}`} error={nameErr}>
        {(p) => (
          <input
            {...p}
            className="input"
            value={form.name}
            onChange={(e) => { clearServerError('name'); update({ name: e.target.value.slice(0, LIMITS.name) }); }}
            maxLength={LIMITS.name}
            autoComplete="name"
            placeholder="Asha Verma"
          />
        )}
      </Field>

      <div className="onb-actions">
        <Button type="submit" size="lg" disabled={!canContinue}>Continue</Button>
      </div>
    </form>
  );
}
