import { useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HANDLE_RE, RESERVED_HANDLES } from '@/lib/constants.js';
import { useAuth } from '@/lib/auth.jsx';

const sanitize = (raw) => raw.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24);

function describe(value, stripped) {
  if (!value) return { tone: 'idle', text: 'Pick your link: letters, numbers or _ (3–24 characters, start with a letter).' };
  if (stripped) return { tone: 'note', text: 'Only a–z, 0–9 and _ allowed. We tidied that up for you.' };
  if (!/^[a-z]/.test(value)) return { tone: 'bad', text: 'Your handle needs to start with a letter.' };
  if (value.length < 3) return { tone: 'bad', text: `A little longer please. ${3 - value.length} more character${3 - value.length > 1 ? 's' : ''}.` };
  if (RESERVED_HANDLES.includes(value)) return { tone: 'bad', text: `“${value}” is reserved. Try another one.` };
  if (!HANDLE_RE.test(value)) return { tone: 'bad', text: 'Use 3–24 letters, numbers or _.' };
  return { tone: 'good', text: `chaipilado.in/${value} looks good. Claim it!` };
}

/** "Claim your page" form, or dashboard/page links when signed in. `tone="light"` for dark-on-marigold; same for both bands. */
export default function ClaimForm({ size = 'lg' }) {
  const { creator, loading, signedIn } = useAuth();
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const id = useId();
  const [value, setValue] = useState('');
  const [stripped, setStripped] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (loading) return <div className={`home-claim home-claim--${size} home-claim--loading`} aria-hidden="true"><div className="home-claim__box skeleton" /></div>;

  if (signedIn) {
    return (
      <div className={`home-claim home-claim--${size}`}>
        <p className="home-claim__welcome">Welcome back{creator?.name ? `, ${creator.name.split(' ')[0]}` : ''}! Kulhad’s warm.</p>
        <div className="row home-claim__actions">
          <Link to="/dashboard" className="btn btn--dark btn--lg">Go to your dashboard</Link>
          <Link to={`/${creator.handle}`} className="btn btn--white btn--lg">View my page</Link>
        </div>
      </div>
    );
  }

  const info = describe(value, stripped);
  const valid = HANDLE_RE.test(value) && !RESERVED_HANDLES.includes(value);
  const showBad = submitted && !valid && value;

  const onChange = (e) => {
    const raw = e.target.value;
    const clean = sanitize(raw);
    setStripped(raw.toLowerCase().length > 0 && clean !== raw.toLowerCase().slice(0, 24));
    setValue(clean);
    setSubmitted(false);
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (!value) return navigate('/signup');
    if (!valid) {
      setSubmitted(true);
      inputRef.current?.focus();
      return;
    }
    navigate(`/signup?handle=${encodeURIComponent(value)}`);
  };

  const hintTone = showBad ? 'bad' : info.tone;

  return (
    <form className={`home-claim home-claim--${size}`} onSubmit={onSubmit} noValidate>
      <label htmlFor={`${id}-handle`} className="sr-only">Choose your ChaiPilaDo page handle</label>
      <div className={`home-claim__box${showBad ? ' is-bad' : ''}`}>
        <span className="home-claim__prefix" aria-hidden="true">chaipilado.in/</span>
        <input
          ref={inputRef}
          id={`${id}-handle`}
          className="home-claim__input"
          name="handle"
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={24}
          placeholder="yourname"
          value={value}
          onChange={onChange}
          aria-describedby={`${id}-hint`}
          aria-invalid={showBad ? 'true' : undefined}
        />
        <button type="submit" className="btn btn--dark home-claim__submit">Start my page</button>
      </div>
      <p id={`${id}-hint`} className={`home-claim__hint is-${hintTone}`} role="status" aria-live="polite">{info.text}</p>
      <p className="home-claim__free">
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="var(--cardamom-500)" stroke="var(--ink-900)" strokeWidth="2" /><path d="M6 10.5l2.7 2.7L14 7.5" fill="none" stroke="var(--white)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span><strong>It’s free!</strong> No bank onboarding, just your UPI ID.</span>
      </p>
    </form>
  );
}
