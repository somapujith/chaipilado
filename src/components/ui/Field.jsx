import { useId } from 'react';

/**
 * Labelled form control with hint + error wiring.
 * <Field label="UPI ID" hint="…" error={errors.upiId}>{(p) => <input className="input" {...p} />}</Field>
 * `p` carries id, aria-invalid, aria-describedby.
 */
export default function Field({ label, hint, error, children, className = '' }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errId = `${id}-err`;
  const describedBy = [hint && hintId, error && errId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field${error ? ' field--error' : ''} ${className}`}>
      {label && <label className="field__label" htmlFor={id}>{label}</label>}
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {hint && !error && <span id={hintId} className="field__hint">{hint}</span>}
      {error && <span id={errId} className="field__error" role="alert">{error}</span>}
    </div>
  );
}
